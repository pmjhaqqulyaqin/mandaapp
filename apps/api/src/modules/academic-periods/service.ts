import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "../../db";
import { academicYears, cardSettings, classPeriodConfigs, classes, distribusiJam, semesters, siteSettings, studentProfiles } from "../../db/schema";
import { deriveAcademicYearDefaults } from "../../db/academicPeriodMigration";
import { invalidateCache } from "../../middlewares/cache";

export const PERIOD_MANAGER_ROLES = [
  "admin",
  "kepala_madrasah",
  "wakil_kepala",
  "kepala_tu",
  "pegawai_tu",
  "operator",
];

export interface ActiveAcademicPeriodDTO {
  academicYearId: string | null;
  semesterId: string | null;
  tahunAjaran: string;
  kodeTahun: string;
  semester: "ganjil" | "genap";
  semesterLabel: "Ganjil" | "Genap";
  tanggalMulai: string | null;
  tanggalSelesai: string | null;
  isLocked: boolean;
}

export class AcademicPeriodError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = "AcademicPeriodError";
    this.statusCode = statusCode;
  }
}

export interface PeriodLockEvaluation {
  blocked: boolean;
  reason?: string;
}

/**
 * Pure lock-state evaluation helper (unit-testable without database).
 * - When `targetSemester` ('ganjil' | 'genap') is specified: blocks only if that semester row exists with `isLocked === true`.
 * - When `targetSemester` is omitted/empty (year-scoped modules like Kalender/Tugas Guru/Tarif Komite):
 *   blocks only if semesters exist and ALL of them are locked (`isLocked === true`).
 */
export function evaluatePeriodLockState(
  semestersForYear: Array<{ semester: string; label?: string; isLocked?: boolean }>,
  targetSemester?: string | null,
  tahunAjaranLabel?: string | null
): PeriodLockEvaluation {
  if (!Array.isArray(semestersForYear) || semestersForYear.length === 0) {
    return { blocked: false };
  }

  const yrSuffix = tahunAjaranLabel ? ` TA ${tahunAjaranLabel}` : "";
  const cleanSem = String(targetSemester || "").trim().toLowerCase();

  if (cleanSem === "ganjil" || cleanSem === "genap") {
    const matched = semestersForYear.find(
      (s) => String(s.semester || "").trim().toLowerCase() === cleanSem
    );
    if (matched?.isLocked) {
      const label = matched.label || (cleanSem === "genap" ? "Genap" : "Ganjil");
      return {
        blocked: true,
        reason: `Akses ditolak (Arsip Terkunci): Semester ${label}${yrSuffix} telah dikunci oleh administrator.`,
      };
    }
    return { blocked: false };
  }

  if (semestersForYear.every((s) => Boolean(s.isLocked))) {
    return {
      blocked: true,
      reason: `Akses ditolak (Arsip Terkunci): Seluruh semester pada${yrSuffix || " Tahun Ajaran ini"} telah dikunci sebagai arsip.`,
    };
  }

  return { blocked: false };
}

export class AcademicPeriodService {
  /**
   * Sinkronisasi dua arah ke site_settings (backward compatibility) dan card_settings.
   */
  static async syncLegacyTargets(tahunAjaran: string, semester: "ganjil" | "genap") {
    const semesterLabel = semester === "genap" ? "Genap" : "Ganjil";

    for (const item of [
      { key: "active_academic_year", value: tahunAjaran },
      { key: "active_semester", value: semesterLabel },
    ]) {
      const existing = await db
        .select({ key: siteSettings.key })
        .from(siteSettings)
        .where(eq(siteSettings.key, item.key))
        .limit(1);

      if (existing.length > 0) {
        await db
          .update(siteSettings)
          .set({ value: item.value, group: "identity", updatedAt: new Date() })
          .where(eq(siteSettings.key, item.key));
      } else {
        await db.insert(siteSettings).values({
          key: item.key,
          value: item.value,
          group: "identity",
          updatedAt: new Date(),
        });
      }
    }

    await db
      .update(cardSettings)
      .set({ academicYear: tahunAjaran })
      .where(sql`COALESCE(${cardSettings.useGlobalAcademicYear}, true) = true`);

    invalidateCache("settings");
  }

  /**
   * Mengambil periode akademik aktif tunggal sistem (Tahun Ajaran + Semester).
   */
  static async getActivePeriod(): Promise<ActiveAcademicPeriodDTO> {
    const activeSemRows = await db
      .select({
        semesterId: semesters.id,
        academicYearId: semesters.academicYearId,
        semester: semesters.semester,
        semesterLabel: semesters.label,
        semStart: semesters.tanggalMulai,
        semEnd: semesters.tanggalSelesai,
        isLocked: semesters.isLocked,
        tahunAjaran: academicYears.tahunAjaran,
        kodeTahun: academicYears.kodeTahun,
        ayStart: academicYears.tanggalMulai,
        ayEnd: academicYears.tanggalSelesai,
      })
      .from(semesters)
      .innerJoin(academicYears, eq(semesters.academicYearId, academicYears.id))
      .where(eq(semesters.isActive, true))
      .limit(1);

    if (activeSemRows.length > 0) {
      const row = activeSemRows[0];
      const normalizedSem: "ganjil" | "genap" = row.semester === "genap" ? "genap" : "ganjil";
      return {
        academicYearId: row.academicYearId,
        semesterId: row.semesterId,
        tahunAjaran: row.tahunAjaran,
        kodeTahun: row.kodeTahun,
        semester: normalizedSem,
        semesterLabel: normalizedSem === "genap" ? "Genap" : "Ganjil",
        tanggalMulai: row.semStart || row.ayStart || null,
        tanggalSelesai: row.semEnd || row.ayEnd || null,
        isLocked: Boolean(row.isLocked),
      };
    }

    // Fallback ke active academicYears atau site_settings
    const [activeAy] = await db
      .select()
      .from(academicYears)
      .where(eq(academicYears.isActive, true))
      .limit(1);

    const settingRows = await db
      .select({ key: siteSettings.key, value: siteSettings.value })
      .from(siteSettings)
      .where(inArray(siteSettings.key, ["active_academic_year", "active_semester"]));

    const map: Record<string, string> = {};
    for (const r of settingRows) {
      if (r.key && r.value) map[r.key] = r.value;
    }

    const semKey: "ganjil" | "genap" = (map["active_semester"] || "").toLowerCase() === "genap" ? "genap" : "ganjil";
    const fallbackTahun = activeAy?.tahunAjaran || map["active_academic_year"] || "2026/2027";
    const defs = deriveAcademicYearDefaults(fallbackTahun, activeAy?.tanggalMulai, activeAy?.tanggalSelesai);

    return {
      academicYearId: activeAy?.id || null,
      semesterId: null,
      tahunAjaran: fallbackTahun,
      kodeTahun: activeAy?.kodeTahun || defs.kodeTahun,
      semester: semKey,
      semesterLabel: semKey === "genap" ? "Genap" : "Ganjil",
      tanggalMulai: semKey === "genap" ? defs.genapStart : defs.ganjilStart,
      tanggalSelesai: semKey === "genap" ? defs.genapEnd : defs.ganjilEnd,
      isLocked: false,
    };
  }

  /**
   * Daftar semua Tahun Ajaran beserta nested semester Ganjil & Genap + ringkasan metrik.
   */
  static async listAll() {
    const [years, allSems, classCountRows, activeStudentRows, kbmCounts] = await Promise.all([
      db.select().from(academicYears).orderBy(desc(academicYears.tahunAjaran), desc(academicYears.createdAt)),
      db.select().from(semesters).orderBy(asc(semesters.semester)),
      db.select({ id: classes.id }).from(classes),
      db
        .select({ id: studentProfiles.id })
        .from(studentProfiles)
        .where(sql`LOWER(COALESCE(${studentProfiles.status}, 'active')) IN ('active', 'aktif')`),
      db
        .select({
          academicYearId: distribusiJam.academicYearId,
          semester: distribusiJam.semester,
          count: sql<number>`COUNT(*)::int`,
        })
        .from(distribusiJam)
        .groupBy(distribusiJam.academicYearId, distribusiJam.semester),
    ]);

    const kbmCountMap = new Map<string, number>();
    for (const row of kbmCounts) {
      kbmCountMap.set(`${row.academicYearId}|${String(row.semester || "").toLowerCase()}`, Number(row.count || 0));
    }

    const semsByYear = new Map<string, any[]>();
    for (const s of allSems) {
      const list = semsByYear.get(s.academicYearId) || [];
      list.push({
        ...s,
        kbmDistribusiCount: kbmCountMap.get(`${s.academicYearId}|${s.semester.toLowerCase()}`) || 0,
      });
      semsByYear.set(s.academicYearId, list);
    }

    const items = years.map((y) => ({
      ...y,
      semesters: semsByYear.get(y.id) || [],
    }));

    const activePeriod = await this.getActivePeriod();

    let activePeriodClassesCount = classCountRows.length;
    if (activePeriod?.academicYearId && activePeriod?.semester) {
      const periodCfgRows = await db
        .select({ isActive: classPeriodConfigs.isActive })
        .from(classPeriodConfigs)
        .where(
          and(
            eq(classPeriodConfigs.academicYearId, activePeriod.academicYearId),
            eq(classPeriodConfigs.semester, activePeriod.semester)
          )
        );
      if (periodCfgRows.length > 0) {
        activePeriodClassesCount = periodCfgRows.filter((r) => r.isActive).length;
      }
    }

    return {
      items,
      activePeriod,
      stats: {
        totalClasses: activePeriodClassesCount,
        activeStudents: activeStudentRows.length,
        totalAcademicYears: years.length,
      },
    };
  }

  /**
   * Membuat Tahun Ajaran baru beserta 2 anak Semester (Ganjil & Genap).
   */
  static async createAcademicYear(input: {
    tahunAjaran: string;
    kodeTahun?: string;
    tanggalMulai?: string;
    tanggalSelesai?: string;
    ganjilStart?: string;
    ganjilEnd?: string;
    genapStart?: string;
    genapEnd?: string;
    isActive?: boolean;
    activeSemester?: "ganjil" | "genap";
  }) {
    const cleanTahun = String(input.tahunAjaran || "").trim().replace(/\s+/g, "");
    if (!cleanTahun || !/^\d{4}\/\d{4}$/.test(cleanTahun)) {
      throw new AcademicPeriodError("Format Tahun Ajaran harus YYYY/YYYY (contoh: 2026/2027).", 400);
    }

    const existing = await db
      .select({ id: academicYears.id })
      .from(academicYears)
      .where(eq(academicYears.tahunAjaran, cleanTahun))
      .limit(1);
    if (existing.length > 0) {
      throw new AcademicPeriodError(`Tahun Ajaran ${cleanTahun} sudah terdaftar.`, 400);
    }

    const defs = deriveAcademicYearDefaults(cleanTahun, input.tanggalMulai, input.tanggalSelesai);
    const kodeTahun = String(input.kodeTahun || defs.kodeTahun).trim().slice(0, 4);
    const activateNow = Boolean(input.isActive);
    const targetSemKey: "ganjil" | "genap" = input.activeSemester === "genap" ? "genap" : "ganjil";

    const created = await db.transaction(async (tx) => {
      if (activateNow) {
        await tx.update(academicYears).set({ isActive: false });
        await tx.update(semesters).set({ isActive: false });
      }

      const [ay] = await tx
        .insert(academicYears)
        .values({
          tahunAjaran: cleanTahun,
          kodeTahun,
          tanggalMulai: input.tanggalMulai || defs.ayStart,
          tanggalSelesai: input.tanggalSelesai || defs.ayEnd,
          isActive: activateNow,
          lastNisSequence: 0,
        })
        .returning();

      const insertedSems = await tx
        .insert(semesters)
        .values([
          {
            academicYearId: ay.id,
            semester: "ganjil",
            label: "Ganjil",
            tanggalMulai: input.ganjilStart || defs.ganjilStart,
            tanggalSelesai: input.ganjilEnd || defs.ganjilEnd,
            isActive: activateNow && targetSemKey === "ganjil",
            isLocked: false,
          },
          {
            academicYearId: ay.id,
            semester: "genap",
            label: "Genap",
            tanggalMulai: input.genapStart || defs.genapStart,
            tanggalSelesai: input.genapEnd || defs.genapEnd,
            isActive: activateNow && targetSemKey === "genap",
            isLocked: false,
          },
        ])
        .returning();

      return { ...ay, semesters: insertedSems };
    });

    if (activateNow) {
      await this.syncLegacyTargets(created.tahunAjaran, targetSemKey);
    }

    return created;
  }

  /**
   * Memperbarui metadata Tahun Ajaran & rentang tanggal semester Ganjil/Genap.
   */
  static async updateAcademicYear(
    id: string,
    input: {
      tahunAjaran?: string;
      kodeTahun?: string;
      tanggalMulai?: string;
      tanggalSelesai?: string;
      ganjilStart?: string;
      ganjilEnd?: string;
      genapStart?: string;
      genapEnd?: string;
    }
  ) {
    const [existing] = await db.select().from(academicYears).where(eq(academicYears.id, id)).limit(1);
    if (!existing) {
      throw new AcademicPeriodError("Tahun Ajaran tidak ditemukan.", 404);
    }

    const nextTahun = input.tahunAjaran !== undefined
      ? String(input.tahunAjaran).trim().replace(/\s+/g, "")
      : existing.tahunAjaran;

    if (!/^\d{4}\/\d{4}$/.test(nextTahun)) {
      throw new AcademicPeriodError("Format Tahun Ajaran harus YYYY/YYYY (contoh: 2026/2027).", 400);
    }

    if (nextTahun !== existing.tahunAjaran) {
      const dup = await db
        .select({ id: academicYears.id })
        .from(academicYears)
        .where(eq(academicYears.tahunAjaran, nextTahun))
        .limit(1);
      if (dup.length > 0 && dup[0].id !== id) {
        throw new AcademicPeriodError(`Tahun Ajaran ${nextTahun} sudah digunakan.`, 400);
      }
    }

    const nextKode = input.kodeTahun !== undefined ? String(input.kodeTahun).trim().slice(0, 4) : existing.kodeTahun;
    if (!nextKode) {
      throw new AcademicPeriodError("Kode Tahun NIS wajib diisi.", 400);
    }

    await db.transaction(async (tx) => {
      await tx
        .update(academicYears)
        .set({
          tahunAjaran: nextTahun,
          kodeTahun: nextKode,
          tanggalMulai: input.tanggalMulai || existing.tanggalMulai,
          tanggalSelesai: input.tanggalSelesai || existing.tanggalSelesai,
          updatedAt: new Date(),
        })
        .where(eq(academicYears.id, id));

      if (input.ganjilStart !== undefined || input.ganjilEnd !== undefined) {
        const updateGanjil: Record<string, any> = { updatedAt: new Date() };
        if (input.ganjilStart) updateGanjil.tanggalMulai = input.ganjilStart;
        if (input.ganjilEnd) updateGanjil.tanggalSelesai = input.ganjilEnd;
        await tx
          .update(semesters)
          .set(updateGanjil)
          .where(and(eq(semesters.academicYearId, id), eq(semesters.semester, "ganjil")));
      }

      if (input.genapStart !== undefined || input.genapEnd !== undefined) {
        const updateGenap: Record<string, any> = { updatedAt: new Date() };
        if (input.genapStart) updateGenap.tanggalMulai = input.genapStart;
        if (input.genapEnd) updateGenap.tanggalSelesai = input.genapEnd;
        await tx
          .update(semesters)
          .set(updateGenap)
          .where(and(eq(semesters.academicYearId, id), eq(semesters.semester, "genap")));
      }
    });

    const active = await this.getActivePeriod();
    if (active.academicYearId === id) {
      await this.syncLegacyTargets(nextTahun, active.semester);
    }

    const [updated] = await db.select().from(academicYears).where(eq(academicYears.id, id)).limit(1);
    const updatedSems = await db
      .select()
      .from(semesters)
      .where(eq(semesters.academicYearId, id))
      .orderBy(asc(semesters.semester));

    return { ...updated, semesters: updatedSems };
  }

  /**
   * Mengaktifkan suatu Tahun Ajaran (dipanggil oleh endpoint tahun ajaran atau NIS legacy).
   */
  static async activateAcademicYear(id: string, preferredSemester: "ganjil" | "genap" = "ganjil") {
    const [year] = await db.select().from(academicYears).where(eq(academicYears.id, id)).limit(1);
    if (!year) {
      throw new AcademicPeriodError("Tahun Ajaran tidak ditemukan.", 404);
    }

    // Ensure child semesters exist
    const defs = deriveAcademicYearDefaults(year.tahunAjaran, year.tanggalMulai, year.tanggalSelesai);
    for (const def of [
      { semester: "ganjil", label: "Ganjil", start: defs.ganjilStart, end: defs.ganjilEnd },
      { semester: "genap", label: "Genap", start: defs.genapStart, end: defs.genapEnd },
    ]) {
      await db
        .insert(semesters)
        .values({
          academicYearId: year.id,
          semester: def.semester,
          label: def.label,
          tanggalMulai: def.start,
          tanggalSelesai: def.end,
          isActive: false,
          isLocked: false,
        })
        .onConflictDoNothing();
    }

    const [targetSem] = await db
      .select()
      .from(semesters)
      .where(and(eq(semesters.academicYearId, id), eq(semesters.semester, preferredSemester)))
      .limit(1);

    if (targetSem?.isLocked) {
      throw new AcademicPeriodError(
        `Semester ${targetSem.label} ${year.tahunAjaran} sedang dikunci (Arsip). Buka kunci terlebih dahulu.`,
        400
      );
    }

    await db.transaction(async (tx) => {
      await tx.update(academicYears).set({ isActive: false });
      await tx.update(academicYears).set({ isActive: true, updatedAt: new Date() }).where(eq(academicYears.id, id));

      await tx.update(semesters).set({ isActive: false });
      await tx
        .update(semesters)
        .set({ isActive: true, updatedAt: new Date() })
        .where(and(eq(semesters.academicYearId, id), eq(semesters.semester, preferredSemester)));
    });

    await this.syncLegacyTargets(year.tahunAjaran, preferredSemester);
    return this.getActivePeriod();
  }

  /**
   * Mengaktifkan satu Semester spesifik sekaligus mengaktifkan Tahun Ajaran induknya.
   */
  static async activateSemester(semesterId: string) {
    const [sem] = await db.select().from(semesters).where(eq(semesters.id, semesterId)).limit(1);
    if (!sem) {
      throw new AcademicPeriodError("Semester tidak ditemukan.", 404);
    }
    if (sem.isLocked) {
      throw new AcademicPeriodError(
        `Semester ${sem.label} sedang berstatus Dikunci (Arsip). Buka kunci terlebih dahulu sebelum mengaktifkannya.`,
        400
      );
    }

    const [year] = await db
      .select()
      .from(academicYears)
      .where(eq(academicYears.id, sem.academicYearId))
      .limit(1);
    if (!year) {
      throw new AcademicPeriodError("Tahun Ajaran induk tidak ditemukan.", 404);
    }

    await db.transaction(async (tx) => {
      await tx.update(academicYears).set({ isActive: false });
      await tx
        .update(academicYears)
        .set({ isActive: true, updatedAt: new Date() })
        .where(eq(academicYears.id, year.id));

      await tx.update(semesters).set({ isActive: false });
      await tx
        .update(semesters)
        .set({ isActive: true, updatedAt: new Date() })
        .where(eq(semesters.id, sem.id));
    });

    const semKey: "ganjil" | "genap" = sem.semester === "genap" ? "genap" : "ganjil";
    await this.syncLegacyTargets(year.tahunAjaran, semKey);
    return this.getActivePeriod();
  }

  /**
   * Mengunci atau membuka kunci arsip sebuah semester.
   */
  static async setSemesterLock(semesterId: string, isLocked: boolean, userId?: string | null) {
    const [sem] = await db.select().from(semesters).where(eq(semesters.id, semesterId)).limit(1);
    if (!sem) {
      throw new AcademicPeriodError("Semester tidak ditemukan.", 404);
    }

    if (isLocked && sem.isActive) {
      throw new AcademicPeriodError(
        "Semester yang sedang aktif berjalan tidak dapat dikunci. Aktifkan semester lain terlebih dahulu sebelum mengarsipkannya.",
        400
      );
    }

    const [updated] = await db
      .update(semesters)
      .set({
        isLocked,
        lockedAt: isLocked ? new Date() : null,
        lockedBy: isLocked ? (userId || null) : null,
        updatedAt: new Date(),
      })
      .where(eq(semesters.id, semesterId))
      .returning();

    return updated;
  }

  /**
   * Sinkronisasi dari klien/API lama yang mengirim active_academic_year / active_semester ke /settings.
   */
  static async trySyncFromSettingsPayload(tahunAjaran?: string | null, semesterInput?: string | null) {
    const cleanTahun = String(tahunAjaran || "").trim().replace(/\s+/g, "");
    const semKey: "ganjil" | "genap" = String(semesterInput || "").toLowerCase() === "genap" ? "genap" : "ganjil";
    if (!cleanTahun) return null;

    const [matchedAy] = await db
      .select()
      .from(academicYears)
      .where(eq(academicYears.tahunAjaran, cleanTahun))
      .limit(1);

    if (!matchedAy) {
      throw new AcademicPeriodError(
        `Tahun Ajaran ${cleanTahun} belum terdaftar di Master Periode. Gunakan menu Data Master → Tahun Ajaran & Semester.`,
        400
      );
    }

    return this.activateAcademicYear(matchedAy.id, semKey);
  }

  /**
   * Memastikan semester target tidak dikunci (isLocked = false). Melempar HTTP 403 bila terkunci.
   */
  static async assertSemesterUnlocked(params: {
    academicYearId?: string | null;
    tahunAjaran?: string | null;
    semester?: string | null;
    semesterId?: string | null;
  }) {
    if (params.semesterId) {
      const [sem] = await db
        .select()
        .from(semesters)
        .where(eq(semesters.id, params.semesterId))
        .limit(1);
      if (!sem) return;
      const [year] = await db
        .select({ tahunAjaran: academicYears.tahunAjaran })
        .from(academicYears)
        .where(eq(academicYears.id, sem.academicYearId))
        .limit(1);
      const evalRes = evaluatePeriodLockState([sem], sem.semester, year?.tahunAjaran);
      if (evalRes.blocked) {
        throw new AcademicPeriodError(evalRes.reason!, 403);
      }
      return;
    }

    let resolvedYearId = params.academicYearId ? String(params.academicYearId).trim() : "";
    let resolvedTahun = params.tahunAjaran ? String(params.tahunAjaran).trim() : "";

    if (!resolvedYearId && resolvedTahun) {
      const [yr] = await db
        .select({ id: academicYears.id, tahunAjaran: academicYears.tahunAjaran })
        .from(academicYears)
        .where(eq(academicYears.tahunAjaran, resolvedTahun))
        .limit(1);
      if (yr) {
        resolvedYearId = yr.id;
        resolvedTahun = yr.tahunAjaran;
      }
    } else if (resolvedYearId && !resolvedTahun) {
      const [yr] = await db
        .select({ tahunAjaran: academicYears.tahunAjaran })
        .from(academicYears)
        .where(eq(academicYears.id, resolvedYearId))
        .limit(1);
      if (yr) resolvedTahun = yr.tahunAjaran;
    }

    if (!resolvedYearId) return;

    const semRows = await db
      .select({ semester: semesters.semester, label: semesters.label, isLocked: semesters.isLocked })
      .from(semesters)
      .where(eq(semesters.academicYearId, resolvedYearId));

    const semKey = String(params.semester || "").trim().toLowerCase();
    const evalRes = evaluatePeriodLockState(
      semRows,
      semKey === "ganjil" || semKey === "genap" ? semKey : undefined,
      resolvedTahun
    );
    if (evalRes.blocked) {
      throw new AcademicPeriodError(evalRes.reason!, 403);
    }
  }

  /**
   * Memastikan tahun ajaran (kalender / tugas guru / tarif komite) belum terkunci penuh.
   */
  static async assertAcademicYearWritable(academicYearIdOrTahunAjaran?: string | null) {
    const needle = String(academicYearIdOrTahunAjaran || "").trim();
    if (!needle) return;

    const [yrById] = await db
      .select({ id: academicYears.id, tahunAjaran: academicYears.tahunAjaran })
      .from(academicYears)
      .where(eq(academicYears.id, needle))
      .limit(1);

    const year = yrById
      ? yrById
      : (
          await db
            .select({ id: academicYears.id, tahunAjaran: academicYears.tahunAjaran })
            .from(academicYears)
            .where(eq(academicYears.tahunAjaran, needle))
            .limit(1)
        )[0];

    if (!year) return;

    const semRows = await db
      .select({ semester: semesters.semester, label: semesters.label, isLocked: semesters.isLocked })
      .from(semesters)
      .where(eq(semesters.academicYearId, year.id));

    const evalRes = evaluatePeriodLockState(semRows, null, year.tahunAjaran);
    if (evalRes.blocked) {
      throw new AcademicPeriodError(evalRes.reason!, 403);
    }
  }
}
