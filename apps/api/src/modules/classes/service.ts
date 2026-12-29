import { db } from "../../db";
import {
  academicYears,
  attendanceRecords,
  classes,
  classHomeroomAssignments,
  classPeriodConfigs,
  classSlotAvailability,
  distribusiJam,
  employees,
  jurnalEntries,
  masterJurusan,
  masterTingkat,
  raporNilai,
  studentEnrollments,
  studentProfiles,
} from "../../db/schema";
import { and, asc, eq, inArray, ne, sql } from "drizzle-orm";
import { syncEmployeeAndUserRole, validateHomeroomCandidate } from "../users/roleSyncService";
import {
  getSystemActivePeriodKey,
  normalizeSemesterKey,
  upsertClassHomeroomForPeriod,
} from "../academic-periods/enrollmentSync";
import { AcademicPeriodService } from "../academic-periods/service";
import { inferTingkatAndJurusanFromClassName } from "../../db/kelasRombelMigration";
import {
  canDeleteClassRecord,
  ClassRombelValidationError,
  DEFAULT_CLASS_CAPACITY,
  resolveEffectiveClassQuota,
  resolvePeriodClassVisibility,
  shouldCountEnrollmentInClassOccupancy,
} from "./rombelHelpers";

export class ClassService {
  // ═══ Master Tingkat & Peminatan/Jurusan (Opsi A+) ══════════════════════════

  static async getMasters() {
    const [tingkatList, jurusanList] = await Promise.all([
      db.select().from(masterTingkat).orderBy(asc(masterTingkat.urutan), asc(masterTingkat.angka)),
      db.select().from(masterJurusan).orderBy(asc(masterJurusan.urutan), asc(masterJurusan.namaJurusan)),
    ]);
    return {
      tingkat: tingkatList,
      jurusan: jurusanList,
      defaultCapacity: DEFAULT_CLASS_CAPACITY,
      kurikulumOptions: ["Kurikulum Merdeka", "K13"],
    };
  }

  static async createJurusan(data: {
    kodeJurusan: string;
    namaJurusan: string;
    kurikulum?: string;
    deskripsi?: string;
    urutan?: number;
  }) {
    const kode = String(data.kodeJurusan || "").trim().toUpperCase();
    const nama = String(data.namaJurusan || "").trim();
    if (!kode || !nama) {
      throw new ClassRombelValidationError("Kode dan nama peminatan wajib diisi.", 400);
    }
    const [dup] = await db
      .select({ id: masterJurusan.id })
      .from(masterJurusan)
      .where(sql`UPPER(${masterJurusan.kodeJurusan}) = ${kode}`)
      .limit(1);
    if (dup) {
      throw new ClassRombelValidationError(`Kode peminatan "${kode}" sudah terdaftar.`, 400);
    }
    const [created] = await db
      .insert(masterJurusan)
      .values({
        kodeJurusan: kode,
        namaJurusan: nama,
        kurikulum: data.kurikulum || "Kurikulum Merdeka",
        deskripsi: data.deskripsi || null,
        urutan: data.urutan ?? 10,
        isActive: true,
      })
      .returning();
    return created;
  }

  static async updateJurusan(
    id: string,
    data: {
      kodeJurusan?: string;
      namaJurusan?: string;
      kurikulum?: string;
      deskripsi?: string | null;
      urutan?: number;
      isActive?: boolean;
    }
  ) {
    const payload: any = { updatedAt: new Date() };
    if (data.kodeJurusan !== undefined) {
      const kode = String(data.kodeJurusan).trim().toUpperCase();
      if (!kode) throw new ClassRombelValidationError("Kode peminatan tidak boleh kosong.", 400);
      const [dup] = await db
        .select({ id: masterJurusan.id })
        .from(masterJurusan)
        .where(and(sql`UPPER(${masterJurusan.kodeJurusan}) = ${kode}`, ne(masterJurusan.id, id)))
        .limit(1);
      if (dup) throw new ClassRombelValidationError(`Kode peminatan "${kode}" sudah digunakan.`, 400);
      payload.kodeJurusan = kode;
    }
    if (data.namaJurusan !== undefined) {
      const nama = String(data.namaJurusan).trim();
      if (!nama) throw new ClassRombelValidationError("Nama peminatan tidak boleh kosong.", 400);
      payload.namaJurusan = nama;
    }
    if (data.kurikulum !== undefined) payload.kurikulum = data.kurikulum;
    if (data.deskripsi !== undefined) payload.deskripsi = data.deskripsi;
    if (data.urutan !== undefined) payload.urutan = Number(data.urutan) || 1;
    if (data.isActive !== undefined) payload.isActive = Boolean(data.isActive);

    const [updated] = await db
      .update(masterJurusan)
      .set(payload)
      .where(eq(masterJurusan.id, id))
      .returning();
    return updated || null;
  }

  static async deleteJurusan(id: string) {
    const [used] = await db
      .select({ id: classes.id })
      .from(classes)
      .where(eq(classes.jurusanId, id))
      .limit(1);
    if (used) {
      throw new ClassRombelValidationError(
        "Peminatan masih digunakan oleh data rombel. Nonaktifkan saja bila tidak lagi dibuka.",
        409
      );
    }
    const [deleted] = await db.delete(masterJurusan).where(eq(masterJurusan.id, id)).returning();
    return deleted || null;
  }

  // ═══ Classes / Rombel CRUD + Periode Stats ═════════════════════════════════

  static async getEffectiveClassCapacity(
    classId: string,
    period?: { academicYearId: string; semester: string } | null
  ): Promise<{ classId: string; className: string; kapasitas: number } | null> {
    const [cls] = await db
      .select({ id: classes.id, name: classes.name, kapasitas: classes.kapasitas })
      .from(classes)
      .where(eq(classes.id, classId))
      .limit(1);
    if (!cls) return null;

    let periodCap: number | null = null;
    if (period?.academicYearId && period?.semester) {
      const [cfg] = await db
        .select({ kapasitas: classPeriodConfigs.kapasitas })
        .from(classPeriodConfigs)
        .where(
          and(
            eq(classPeriodConfigs.classId, classId),
            eq(classPeriodConfigs.academicYearId, period.academicYearId),
            eq(classPeriodConfigs.semester, normalizeSemesterKey(period.semester))
          )
        )
        .limit(1);
      periodCap = cfg?.kapasitas ?? null;
    }

    return {
      classId: cls.id,
      className: cls.name,
      kapasitas: resolveEffectiveClassQuota(cls.kapasitas, periodCap),
    };
  }

  static async getAllClasses(periodFilter?: { academicYearId?: string; semester?: string; includeInactive?: boolean }) {
    const baseRows = await db
      .select({
        id: classes.id,
        name: classes.name,
        homeroomTeacherId: classes.homeroomTeacherId,
        homeroomTeacherName: employees.name,
        tingkatId: classes.tingkatId,
        tingkatAngka: masterTingkat.angka,
        tingkatKode: masterTingkat.kode,
        tingkatNama: masterTingkat.namaTingkat,
        fase: masterTingkat.fase,
        jurusanId: classes.jurusanId,
        jurusanKode: masterJurusan.kodeJurusan,
        jurusanNama: masterJurusan.namaJurusan,
        kapasitas: classes.kapasitas,
        kurikulum: classes.kurikulum,
        jenisRombel: classes.jenisRombel,
        isActive: classes.isActive,
        lunchBreakStart: classes.lunchBreakStart,
        lunchBreakEnd: classes.lunchBreakEnd,
        minLessonsPerDay: classes.minLessonsPerDay,
        maxLessonsPerDay: classes.maxLessonsPerDay,
        numTeachingDays: classes.numTeachingDays,
        createdAt: classes.createdAt,
        updatedAt: classes.updatedAt,
      })
      .from(classes)
      .leftJoin(employees, eq(classes.homeroomTeacherId, employees.id))
      .leftJoin(masterTingkat, eq(classes.tingkatId, masterTingkat.id))
      .leftJoin(masterJurusan, eq(classes.jurusanId, masterJurusan.id))
      .orderBy(asc(masterTingkat.urutan), asc(classes.name));

    const active = await getSystemActivePeriodKey();
    const targetAyId = periodFilter?.academicYearId || active?.academicYearId;
    const targetSem = periodFilter?.semester ? normalizeSemesterKey(periodFilter.semester) : active?.semester;
    const isSystemActivePeriod =
      !active || !targetAyId || (targetAyId === active.academicYearId && targetSem === active.semester);

    // Preload enrollment stats & period homerooms/configs if period resolved
    const periodMap = new Map<string, { employeeId: string | null; employeeName: string | null; isActive: boolean }>();
    const cfgMap = new Map<string, { kapasitas: number | null; kurikulum: string | null; isActive: boolean }>();
    const statsByClass = new Map<string, { total: number; male: number; female: number }>();
    let hasAnyPeriodConfigs = false;
    let hasAnyPeriodEnrollments = false;

    if (targetAyId && targetSem) {
      const [periodHoms, periodCfgs, enrollSnapCheck] = await Promise.all([
        db
          .select({
            classId: classHomeroomAssignments.classId,
            employeeId: classHomeroomAssignments.employeeId,
            employeeName: employees.name,
            isActive: classHomeroomAssignments.isActive,
          })
          .from(classHomeroomAssignments)
          .leftJoin(employees, eq(classHomeroomAssignments.employeeId, employees.id))
          .where(
            and(
              eq(classHomeroomAssignments.academicYearId, targetAyId),
              eq(classHomeroomAssignments.semester, targetSem)
            )
          ),
        db
          .select({
            classId: classPeriodConfigs.classId,
            kapasitas: classPeriodConfigs.kapasitas,
            kurikulum: classPeriodConfigs.kurikulum,
            isActive: classPeriodConfigs.isActive,
          })
          .from(classPeriodConfigs)
          .where(
            and(
              eq(classPeriodConfigs.academicYearId, targetAyId),
              eq(classPeriodConfigs.semester, targetSem)
            )
          ),
        db
          .select({ id: studentEnrollments.id })
          .from(studentEnrollments)
          .where(
            and(
              eq(studentEnrollments.academicYearId, targetAyId),
              eq(studentEnrollments.semester, targetSem)
            )
          )
          .limit(1),
      ]);

      hasAnyPeriodConfigs = periodCfgs.length > 0;
      hasAnyPeriodEnrollments = enrollSnapCheck.length > 0;

      for (const r of periodHoms) {
        periodMap.set(r.classId, { employeeId: r.employeeId, employeeName: r.employeeName, isActive: r.isActive });
      }
      for (const cfg of periodCfgs) {
        cfgMap.set(cfg.classId, { kapasitas: cfg.kapasitas, kurikulum: cfg.kurikulum, isActive: cfg.isActive });
      }

      if (hasAnyPeriodEnrollments) {
        const activeMembers = await db
          .select({
            classId: studentEnrollments.classId,
            gender: studentProfiles.gender,
            enrollmentStatus: studentEnrollments.enrollmentStatus,
            studentStatus: studentProfiles.status,
            isActive: studentEnrollments.isActive,
          })
          .from(studentEnrollments)
          .innerJoin(studentProfiles, eq(studentEnrollments.studentId, studentProfiles.id))
          .where(
            and(
              eq(studentEnrollments.academicYearId, targetAyId),
              eq(studentEnrollments.semester, targetSem),
              eq(studentEnrollments.isActive, true)
            )
          );

        for (const m of activeMembers) {
          if (!m.classId) continue;
          if (
            !shouldCountEnrollmentInClassOccupancy({
              enrollmentStatus: m.enrollmentStatus,
              studentStatus: m.studentStatus,
              isActive: m.isActive,
              isSystemActivePeriod,
            })
          ) {
            continue;
          }
          const cur = statsByClass.get(m.classId) || { total: 0, male: 0, female: 0 };
          cur.total++;
          if (/^p|perempuan|wanita|female/i.test(String(m.gender || "").trim())) cur.female++;
          else cur.male++;
          statsByClass.set(m.classId, cur);
        }
      } else if (isSystemActivePeriod) {
        // Fallback only for system active period when enrollment snapshot has not been created yet
        const fallbackActive = await db
          .select({ classId: studentProfiles.classId, gender: studentProfiles.gender, status: studentProfiles.status })
          .from(studentProfiles)
          .where(sql`${studentProfiles.classId} IS NOT NULL`);

        for (const s of fallbackActive) {
          if (!s.classId) continue;
          const st = String(s.status || "active").toLowerCase();
          if (!["active", "aktif"].includes(st)) continue;
          const cur = statsByClass.get(s.classId) || { total: 0, male: 0, female: 0 };
          cur.total++;
          if (/^p|perempuan|wanita|female/i.test(String(s.gender || "").trim())) cur.female++;
          else cur.male++;
          statsByClass.set(s.classId, cur);
        }
      }
    }

    const enriched = baseRows.map((cls) => {
      const assigned = periodMap.get(cls.id);
      const cfg = cfgMap.get(cls.id);
      const inferred = inferTingkatAndJurusanFromClassName(cls.name);
      const effectiveTingkatKode = cls.tingkatKode || inferred.tingkatKode || "-";
      const effectiveFase =
        cls.fase || (effectiveTingkatKode === "X" ? "E" : effectiveTingkatKode === "XI" || effectiveTingkatKode === "XII" ? "F" : "-");
      const effectiveCap = resolveEffectiveClassQuota(cls.kapasitas, cfg?.kapasitas);
      const counts = statsByClass.get(cls.id) || { total: 0, male: 0, female: 0 };

      const effectiveIsActive = resolvePeriodClassVisibility({
        classIsActive: cls.isActive,
        periodConfigIsActive: cfg ? cfg.isActive : null,
        hasAnyPeriodConfigs,
        hasAnyPeriodEnrollments,
        hasEnrollmentsInClass: counts.total > 0,
        isSystemActivePeriod,
      });

      let resolvedTeacherId: string | null = null;
      let resolvedTeacherName: string | null = null;
      if (assigned) {
        resolvedTeacherId = assigned.isActive ? assigned.employeeId : null;
        resolvedTeacherName = assigned.isActive ? assigned.employeeName : null;
      } else if (periodMap.size === 0 && !hasAnyPeriodConfigs && isSystemActivePeriod) {
        resolvedTeacherId = cls.homeroomTeacherId;
        resolvedTeacherName = cls.homeroomTeacherName;
      }

      return {
        ...cls,
        homeroomTeacherId: resolvedTeacherId,
        homeroomTeacherName: resolvedTeacherName,
        tingkatKode: effectiveTingkatKode,
        fase: effectiveFase,
        kapasitas: effectiveCap,
        kurikulum: cfg?.kurikulum || cls.kurikulum || "Kurikulum Merdeka",
        jenisRombel: cls.jenisRombel || "reguler",
        isActiveInPeriod: effectiveIsActive,
        activeStudentCount: counts.total,
        studentCount: counts.total,
        maleCount: counts.male,
        femaleCount: counts.female,
        remainingQuota: Math.max(0, effectiveCap - counts.total),
      };
    });

    return periodFilter?.includeInactive ? enriched : enriched.filter((c) => c.isActiveInPeriod);
  }

  static async getClassById(id: string) {
    const results = await db.select().from(classes).where(eq(classes.id, id));
    return results[0] || null;
  }

  static async createClass(data: {
    name: string;
    homeroomTeacherId?: string | null;
    tingkatId?: string | null;
    jurusanId?: string | null;
    kapasitas?: number | null;
    kurikulum?: string | null;
    isActive?: boolean;
    academicYearId?: string;
    semester?: string;
  }) {
    const trimmedName = String(data.name || "").trim();
    if (!trimmedName) {
      throw new ClassRombelValidationError("Nama rombel wajib diisi.", 400);
    }

    const [dup] = await db
      .select({ id: classes.id })
      .from(classes)
      .where(sql`LOWER(TRIM(${classes.name})) = ${trimmedName.toLowerCase()}`)
      .limit(1);
    if (dup) {
      throw new ClassRombelValidationError(`Rombel dengan nama "${trimmedName}" sudah terdaftar.`, 400);
    }

    const teacherId = data.homeroomTeacherId || null;
    const active = await getSystemActivePeriodKey();
    const targetAyId = data.academicYearId || active?.academicYearId;
    const targetSem = data.semester ? normalizeSemesterKey(data.semester) : active?.semester;
    const isTargetingActivePeriod =
      !active || !targetAyId || (targetAyId === active.academicYearId && targetSem === active.semester);

    if (targetAyId && targetSem) {
      await AcademicPeriodService.assertSemesterUnlocked({ academicYearId: targetAyId, semester: targetSem });
    }
    if (teacherId) {
      await validateHomeroomCandidate(
        teacherId,
        undefined,
        targetAyId && targetSem ? { academicYearId: targetAyId, semester: targetSem } : undefined
      );
    }

    let resolvedTingkatId = data.tingkatId || null;
    let resolvedJurusanId = data.jurusanId || null;
    if (!resolvedTingkatId || !resolvedJurusanId) {
      const inferred = inferTingkatAndJurusanFromClassName(trimmedName);
      if (!resolvedTingkatId && inferred.tingkatKode) {
        const [t] = await db
          .select({ id: masterTingkat.id })
          .from(masterTingkat)
          .where(eq(masterTingkat.kode, inferred.tingkatKode))
          .limit(1);
        resolvedTingkatId = t?.id || null;
      }
      if (!resolvedJurusanId) {
        const [j] = await db
          .select({ id: masterJurusan.id })
          .from(masterJurusan)
          .where(eq(masterJurusan.kodeJurusan, inferred.jurusanKode))
          .limit(1);
        resolvedJurusanId = j?.id || null;
      }
    }

    const kapasitas = resolveEffectiveClassQuota(data.kapasitas);
    const kurikulum = data.kurikulum || "Kurikulum Merdeka";
    const isActive = data.isActive !== undefined ? Boolean(data.isActive) : true;

    const results = await db
      .insert(classes)
      .values({
        name: trimmedName,
        homeroomTeacherId: isTargetingActivePeriod ? teacherId : null,
        tingkatId: resolvedTingkatId,
        jurusanId: resolvedJurusanId,
        kapasitas,
        kurikulum,
        jenisRombel: "reguler",
        isActive,
      })
      .returning();
    const created = results[0];

    if (created && targetAyId && targetSem) {
      if (teacherId) {
        await upsertClassHomeroomForPeriod({
          classId: created.id,
          employeeId: teacherId,
          academicYearId: targetAyId,
          semester: targetSem,
        });
      }
      await db
        .insert(classPeriodConfigs)
        .values({
          classId: created.id,
          academicYearId: targetAyId,
          semester: targetSem,
          kapasitas,
          kurikulum,
          isActive,
        })
        .onConflictDoNothing();
    }

    if (created && isTargetingActivePeriod && teacherId) {
      await syncEmployeeAndUserRole(teacherId);
    }
    return created;
  }

  static async updateClass(id: string, data: any) {
    const existing = await this.getClassById(id);
    if (!existing) return null;

    const active = await getSystemActivePeriodKey();
    const targetAyId = data.academicYearId || active?.academicYearId;
    const targetSem = data.semester ? normalizeSemesterKey(data.semester) : active?.semester;
    const isTargetingActivePeriod =
      !active || !targetAyId || (targetAyId === active.academicYearId && targetSem === active.semester);

    if (("homeroomTeacherId" in data || "kapasitas" in data || "isActiveInPeriod" in data) && targetAyId && targetSem) {
      await AcademicPeriodService.assertSemesterUnlocked({ academicYearId: targetAyId, semester: targetSem });
    }

    if (data.name !== undefined) {
      const nextName = String(data.name || "").trim();
      if (!nextName) throw new ClassRombelValidationError("Nama rombel tidak boleh kosong.", 400);
      const [dup] = await db
        .select({ id: classes.id })
        .from(classes)
        .where(and(sql`LOWER(TRIM(${classes.name})) = ${nextName.toLowerCase()}`, ne(classes.id, id)))
        .limit(1);
      if (dup) throw new ClassRombelValidationError(`Nama rombel "${nextName}" sudah digunakan kelas lain.`, 400);
    }

    if (data.kapasitas !== undefined && targetAyId && targetSem) {
      const nextCap = Number(data.kapasitas);
      if (!Number.isFinite(nextCap) || nextCap < 1) {
        throw new ClassRombelValidationError("Kapasitas rombel harus bernilai minimal 1 siswa.", 400);
      }
      const [cnt] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(studentEnrollments)
        .where(
          and(
            eq(studentEnrollments.classId, id),
            eq(studentEnrollments.academicYearId, targetAyId),
            eq(studentEnrollments.semester, targetSem),
            eq(studentEnrollments.isActive, true)
          )
        );
      if ((cnt?.count || 0) > nextCap) {
        throw new ClassRombelValidationError(
          `Kapasitas tidak dapat diturunkan menjadi ${nextCap} karena rombel saat ini sudah berisi ${cnt.count} siswa aktif.`,
          400
        );
      }
    }

    const { academicYearId: _ay, semester: _sem, isActiveInPeriod, ...rest } = data;
    const payload: any = { ...rest, updatedAt: new Date() };
    if (payload.name !== undefined) payload.name = String(payload.name).trim();
    if (payload.kapasitas !== undefined) payload.kapasitas = resolveEffectiveClassQuota(payload.kapasitas);

    let nextTeacherId: string | null | undefined = undefined;
    let prevTeacherId: string | null = existing.homeroomTeacherId;

    if ("homeroomTeacherId" in data) {
      nextTeacherId = data.homeroomTeacherId || null;
      if (targetAyId && targetSem) {
        const [curAssign] = await db
          .select({ employeeId: classHomeroomAssignments.employeeId })
          .from(classHomeroomAssignments)
          .where(
            and(
              eq(classHomeroomAssignments.classId, id),
              eq(classHomeroomAssignments.academicYearId, targetAyId),
              eq(classHomeroomAssignments.semester, targetSem)
            )
          )
          .limit(1);
        if (curAssign) prevTeacherId = curAssign.employeeId;
      }

      if (nextTeacherId && nextTeacherId !== prevTeacherId) {
        await validateHomeroomCandidate(
          nextTeacherId,
          id,
          targetAyId && targetSem ? { academicYearId: targetAyId, semester: targetSem } : undefined
        );
      }
      if (!isTargetingActivePeriod) {
        delete payload.homeroomTeacherId;
      } else {
        payload.homeroomTeacherId = nextTeacherId;
      }
    }

    const results = await db.update(classes).set(payload).where(eq(classes.id, id)).returning();
    const updated = results[0];

    if (isTargetingActivePeriod && payload.name && payload.name !== existing.name) {
      await db
        .update(studentProfiles)
        .set({ className: payload.name, updatedAt: new Date() })
        .where(eq(studentProfiles.classId, id));
    }

    if ("homeroomTeacherId" in data && targetAyId && targetSem) {
      await upsertClassHomeroomForPeriod({
        classId: id,
        employeeId: nextTeacherId ?? null,
        academicYearId: targetAyId,
        semester: targetSem,
      });
    }

    if (targetAyId && targetSem && (data.kapasitas !== undefined || data.kurikulum !== undefined || isActiveInPeriod !== undefined || data.isActive !== undefined)) {
      const nextPeriodActive = isActiveInPeriod !== undefined ? Boolean(isActiveInPeriod) : Boolean(updated.isActive);
      const [existingCfg] = await db
        .select({ id: classPeriodConfigs.id })
        .from(classPeriodConfigs)
        .where(
          and(
            eq(classPeriodConfigs.classId, id),
            eq(classPeriodConfigs.academicYearId, targetAyId),
            eq(classPeriodConfigs.semester, targetSem)
          )
        )
        .limit(1);

      if (existingCfg) {
        await db
          .update(classPeriodConfigs)
          .set({
            ...(data.kapasitas !== undefined ? { kapasitas: updated.kapasitas } : {}),
            ...(data.kurikulum !== undefined ? { kurikulum: updated.kurikulum } : {}),
            isActive: nextPeriodActive,
            updatedAt: new Date(),
          })
          .where(eq(classPeriodConfigs.id, existingCfg.id));
      } else {
        await db.insert(classPeriodConfigs).values({
          classId: id,
          academicYearId: targetAyId,
          semester: targetSem,
          kapasitas: updated.kapasitas,
          kurikulum: updated.kurikulum,
          isActive: nextPeriodActive,
        });
      }
    }

    if (isTargetingActivePeriod && "homeroomTeacherId" in data) {
      const idsToSync = new Set<string>();
      if (existing.homeroomTeacherId) idsToSync.add(existing.homeroomTeacherId);
      if (prevTeacherId) idsToSync.add(prevTeacherId);
      if (nextTeacherId) idsToSync.add(nextTeacherId);
      for (const empId of idsToSync) {
        await syncEmployeeAndUserRole(empId);
      }
    }

    return updated;
  }

  static async deleteClass(id: string) {
    const existing = await this.getClassById(id);
    if (!existing) return null;

    const [enrollCnt, distCnt, jurnalCnt, attCnt, raporCnt] = await Promise.all([
      db.select({ count: sql<number>`count(*)::int` }).from(studentEnrollments).where(eq(studentEnrollments.classId, id)),
      db.select({ count: sql<number>`count(*)::int` }).from(distribusiJam).where(eq(distribusiJam.kelasId, id)),
      db.select({ count: sql<number>`count(*)::int` }).from(jurnalEntries).where(eq(jurnalEntries.classId, id)),
      db.select({ count: sql<number>`count(*)::int` }).from(attendanceRecords).where(eq(attendanceRecords.classId, id)),
      db.select({ count: sql<number>`count(*)::int` }).from(raporNilai).where(eq(raporNilai.classId, id)),
    ]);

    const check = canDeleteClassRecord({
      enrollments: enrollCnt[0]?.count || 0,
      distribusi: distCnt[0]?.count || 0,
      jurnal: jurnalCnt[0]?.count || 0,
      attendance: attCnt[0]?.count || 0,
      rapor: raporCnt[0]?.count || 0,
    });
    if (!check.allowed) {
      throw new ClassRombelValidationError(check.reason || "Rombel masih memiliki histori akademik.", 409);
    }

    const results = await db.delete(classes).where(eq(classes.id, id)).returning();
    const deleted = results[0];
    if (existing?.homeroomTeacherId) {
      await syncEmployeeAndUserRole(existing.homeroomTeacherId);
    }
    return deleted;
  }

  /**
   * Salin struktur keaktifan rombel, kapasitas, & (opsional) wali kelas dari periode sumber ke periode tujuan.
   */
  static async copyPeriodStructure(input: {
    sourceAcademicYearId: string;
    sourceSemester: string;
    targetAcademicYearId: string;
    targetSemester: string;
    copyHomerooms?: boolean;
  }) {
    const srcSem = normalizeSemesterKey(input.sourceSemester);
    const dstSem = normalizeSemesterKey(input.targetSemester);
    if (input.sourceAcademicYearId === input.targetAcademicYearId && srcSem === dstSem) {
      throw new ClassRombelValidationError("Periode sumber dan periode tujuan tidak boleh sama.", 400);
    }

    await AcademicPeriodService.assertSemesterUnlocked({
      academicYearId: input.targetAcademicYearId,
      semester: dstSem,
    });

    const [srcAy] = await db.select().from(academicYears).where(eq(academicYears.id, input.sourceAcademicYearId)).limit(1);
    const [dstAy] = await db.select().from(academicYears).where(eq(academicYears.id, input.targetAcademicYearId)).limit(1);
    if (!srcAy || !dstAy) {
      throw new ClassRombelValidationError("Periode sumber atau tujuan tidak ditemukan.", 404);
    }

    const activeSystem = await getSystemActivePeriodKey();
    const isTargetSystemActive =
      Boolean(activeSystem) &&
      activeSystem!.academicYearId === dstAy.id &&
      activeSystem!.semester === dstSem;

    const copyHomerooms = input.copyHomerooms !== false;

    const [allClasses, srcCfgs, srcHoms] = await Promise.all([
      db.select().from(classes),
      db
        .select()
        .from(classPeriodConfigs)
        .where(and(eq(classPeriodConfigs.academicYearId, srcAy.id), eq(classPeriodConfigs.semester, srcSem))),
      db
        .select()
        .from(classHomeroomAssignments)
        .where(
          and(
            eq(classHomeroomAssignments.academicYearId, srcAy.id),
            eq(classHomeroomAssignments.semester, srcSem)
          )
        ),
    ]);

    const srcCfgMap = new Map(srcCfgs.map((c) => [c.classId, c]));
    const srcHomMap = new Map(srcHoms.map((h) => [h.classId, h]));

    let copiedConfigs = 0;
    let copiedHomerooms = 0;

    await db.transaction(async (tx) => {
      for (const cls of allClasses) {
        const sc = srcCfgMap.get(cls.id);
        const cap = resolveEffectiveClassQuota(cls.kapasitas, sc?.kapasitas);
        const kur = sc?.kurikulum || cls.kurikulum || "Kurikulum Merdeka";
        const act = sc ? sc.isActive : cls.isActive;

        const [existingDstCfg] = await tx
          .select({ id: classPeriodConfigs.id })
          .from(classPeriodConfigs)
          .where(
            and(
              eq(classPeriodConfigs.classId, cls.id),
              eq(classPeriodConfigs.academicYearId, dstAy.id),
              eq(classPeriodConfigs.semester, dstSem)
            )
          )
          .limit(1);

        if (!existingDstCfg) {
          await tx.insert(classPeriodConfigs).values({
            classId: cls.id,
            academicYearId: dstAy.id,
            semester: dstSem,
            kapasitas: cap,
            kurikulum: kur,
            isActive: act,
          });
          copiedConfigs++;
        }

        if (copyHomerooms) {
          const sh = srcHomMap.get(cls.id);
          const empId = sh ? (sh.isActive ? sh.employeeId : null) : cls.homeroomTeacherId;
          if (!empId) continue;

          const [existingDstHom] = await tx
            .select({ id: classHomeroomAssignments.id, employeeId: classHomeroomAssignments.employeeId })
            .from(classHomeroomAssignments)
            .where(
              and(
                eq(classHomeroomAssignments.classId, cls.id),
                eq(classHomeroomAssignments.academicYearId, dstAy.id),
                eq(classHomeroomAssignments.semester, dstSem)
              )
            )
            .limit(1);

          if (!existingDstHom) {
            await tx.insert(classHomeroomAssignments).values({
              classId: cls.id,
              employeeId: empId,
              academicYearId: dstAy.id,
              semester: dstSem,
              isActive: true,
            });
            copiedHomerooms++;
            if (isTargetSystemActive) {
              await tx
                .update(classes)
                .set({ homeroomTeacherId: empId, updatedAt: new Date() })
                .where(eq(classes.id, cls.id));
            }
          }
        }
      }
    });

    if (isTargetSystemActive && copyHomerooms && copiedHomerooms > 0) {
      const { syncAllEmployeesRoles } = await import("../users/roleSyncService");
      await syncAllEmployeesRoles().catch(() => {});
    }

    return {
      success: true,
      copiedConfigs,
      copiedHomerooms,
      sourceLabel: `TA ${srcAy.tahunAjaran} • ${srcSem === "genap" ? "Genap" : "Ganjil"}`,
      targetLabel: `TA ${dstAy.tahunAjaran} • ${dstSem === "genap" ? "Genap" : "Ganjil"}`,
    };
  }

  // ═══ Class Slot Availability (Waktu Kosong Kelas) ═════════════════════════

  static async getSlotAvailability(classId: string) {
    return db
      .select({
        id: classSlotAvailability.id,
        classId: classSlotAvailability.classId,
        dayOfWeek: classSlotAvailability.dayOfWeek,
        jamKe: classSlotAvailability.jamKe,
        status: classSlotAvailability.status,
        reason: classSlotAvailability.reason,
      })
      .from(classSlotAvailability)
      .where(eq(classSlotAvailability.classId, classId))
      .orderBy(classSlotAvailability.dayOfWeek, classSlotAvailability.jamKe);
  }

  static async bulkSetSlotAvailability(
    classId: string,
    slots: { dayOfWeek: number; jamKe: number; status: string; reason?: string }[]
  ) {
    await db.delete(classSlotAvailability).where(eq(classSlotAvailability.classId, classId));
    const nonDefault = slots.filter((s) => s.status !== "available");
    if (nonDefault.length === 0) return { count: 0, message: "Semua slot tersedia (default)" };
    const values = nonDefault.map((s) => ({
      classId,
      dayOfWeek: s.dayOfWeek,
      jamKe: s.jamKe,
      status: s.status,
      reason: s.reason || null,
    }));
    await db.insert(classSlotAvailability).values(values);
    return { count: nonDefault.length, message: `${nonDefault.length} slot constraint disimpan` };
  }

  static async setAllAvailable(classId: string) {
    const result = await db.delete(classSlotAvailability).where(eq(classSlotAvailability.classId, classId)).returning();
    return { cleared: result.length, message: `${result.length} constraint dihapus` };
  }
}
