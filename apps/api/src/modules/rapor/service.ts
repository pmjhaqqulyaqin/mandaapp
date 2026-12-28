import { db } from "../../db";
import * as schema from "../../db/schema";
import { eq, and, sql, asc, inArray, or, isNull } from "drizzle-orm";
import { sanitizeCsvCell } from "../../utils/exportHelpers";
import { AcademicPeriodService } from "../academic-periods/service";
import { getStudentsByClassAndPeriod } from "../academic-periods/enrollmentSync";
import { RaporExportPayload } from "./raporExport";

export class RaporHttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function extractTingkatFromClassName(className?: string | null): string {
  const s = (className || "").trim().toUpperCase();
  if (/^XII(\b|[-_\s])/.test(s) || /^12(\b|[-_\s])/.test(s)) return "XII";
  if (/^XI(\b|[-_\s])/.test(s) || /^11(\b|[-_\s])/.test(s)) return "XI";
  if (/^X(\b|[-_\s])/.test(s) || /^10(\b|[-_\s])/.test(s)) return "X";
  return "ALL";
}

export async function getEmployeeByUserId(userId: string) {
  const [emp] = await db.select({
    id: schema.employees.id,
    name: schema.employees.name,
    nip: schema.employees.nip,
  })
    .from(schema.employees)
    .where(eq(schema.employees.userId, userId))
    .limit(1);
  return emp || null;
}

export async function verifyTeacherScope(params: {
  employeeId?: string | null;
  isAdmin: boolean;
  subjectId?: string;
  classId?: string;
  academicYearId?: string;
}) {
  if (params.isAdmin) return;
  if (!params.employeeId) {
    throw new RaporHttpError(403, "Akun Anda belum tertaut dengan data pegawai.");
  }

  const conds: any[] = [
    eq(schema.teachingSubjects.employeeId, params.employeeId),
    eq(schema.teachingSubjects.isActive, true),
  ];
  if (params.subjectId) conds.push(eq(schema.teachingSubjects.subjectId, params.subjectId));
  if (params.classId) conds.push(eq(schema.teachingSubjects.classId, params.classId));

  if (params.academicYearId) {
    const [ay] = await db.select({ tahunAjaran: schema.academicYears.tahunAjaran })
      .from(schema.academicYears)
      .where(eq(schema.academicYears.id, params.academicYearId))
      .limit(1);
    if (ay?.tahunAjaran) {
      conds.push(
        or(
          eq(schema.teachingSubjects.tahunAjaran, ay.tahunAjaran),
          isNull(schema.teachingSubjects.tahunAjaran)
        )
      );
    }
  }

  const [match] = await db.select({ id: schema.teachingSubjects.id })
    .from(schema.teachingSubjects)
    .where(and(...conds))
    .limit(1);

  if (!match) {
    throw new RaporHttpError(403, "Anda bukan pengampu mata pelajaran/kelas ini.");
  }
}

// ── Guru Teaching Assignments (dari teachingSubjects / jadwal) ──

export async function getMyTeachingAssignments(
  employeeId: string,
  semester?: string,
  academicYearId?: string
) {
  const conditions: any[] = [
    eq(schema.teachingSubjects.employeeId, employeeId),
    eq(schema.teachingSubjects.isActive, true),
  ];

  if (academicYearId) {
    const [ay] = await db.select({ tahunAjaran: schema.academicYears.tahunAjaran })
      .from(schema.academicYears)
      .where(eq(schema.academicYears.id, academicYearId))
      .limit(1);
    if (ay?.tahunAjaran) {
      conditions.push(eq(schema.teachingSubjects.tahunAjaran, ay.tahunAjaran));
    }
  }

  const allYearRows = await db.select({
    classId: schema.teachingSubjects.classId,
    className: schema.classes.name,
    subjectId: schema.teachingSubjects.subjectId,
    subjectName: schema.masterSubjects.nama,
    subjectKode: schema.masterSubjects.kode,
    semester: schema.teachingSubjects.semester,
    tahunAjaran: schema.teachingSubjects.tahunAjaran,
  })
    .from(schema.teachingSubjects)
    .leftJoin(schema.classes, eq(schema.teachingSubjects.classId, schema.classes.id))
    .leftJoin(schema.masterSubjects, eq(schema.teachingSubjects.subjectId, schema.masterSubjects.id))
    .where(and(...conditions));

  // Jika jadwal memiliki penanda semester spesifik dan cocok dengan semester terpilih, utamakan yg cocok
  let rows = allYearRows;
  if (semester) {
    const semMatched = allYearRows.filter(
      (r) => !r.semester || r.semester.toLowerCase() === semester.toLowerCase()
    );
    if (semMatched.length > 0) {
      rows = semMatched;
    }
  }

  const seen = new Set<string>();
  const unique: any[] = [];
  for (const row of rows) {
    const key = `${row.classId}::${row.subjectId}`;
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(row);
    }
  }

  const classMap = new Map<string, string>();
  const subjectMap = new Map<string, { nama: string; kode: string | null }>();
  for (const r of unique) {
    if (r.classId && r.className) classMap.set(r.classId, r.className);
    if (r.subjectId && r.subjectName) subjectMap.set(r.subjectId, { nama: r.subjectName, kode: r.subjectKode });
  }

  return {
    assignments: unique,
    classes: Array.from(classMap.entries()).map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name)),
    subjects: Array.from(subjectMap.entries()).map(([id, s]) => ({ id, nama: s.nama, kode: s.kode })).sort((a, b) => a.nama.localeCompare(b.nama)),
  };
}

// ═══════════════════════════════════════════════════════════════
// e-Rapor Service — Nilai Sumatif Kurikulum Merdeka (KMA 450/2024)
// ═══════════════════════════════════════════════════════════════

export async function getConfig(academicYearId: string, semester: string, classId?: string, subjectId?: string) {
  const conditions = [
    eq(schema.raporConfig.academicYearId, academicYearId),
    eq(schema.raporConfig.semester, semester),
  ];

  if (classId && subjectId) {
    const specific = await db.select().from(schema.raporConfig)
      .where(and(...conditions, eq(schema.raporConfig.classId, classId), eq(schema.raporConfig.subjectId, subjectId)))
      .limit(1);
    if (specific.length > 0) return specific[0];
  }

  if (subjectId) {
    const subjDefault = await db.select().from(schema.raporConfig)
      .where(and(...conditions, sql`${schema.raporConfig.classId} IS NULL`, eq(schema.raporConfig.subjectId, subjectId)))
      .limit(1);
    if (subjDefault.length > 0) return subjDefault[0];
  }

  const global = await db.select().from(schema.raporConfig)
    .where(and(...conditions, sql`${schema.raporConfig.classId} IS NULL`, sql`${schema.raporConfig.subjectId} IS NULL`))
    .limit(1);

  if (global.length > 0) return global[0];

  return { bobotTp: 60, bobotSas: 40, kktp: 75 };
}

export async function upsertConfig(data: {
  academicYearId: string;
  semester: string;
  classId?: string | null;
  subjectId?: string | null;
  bobotTp: number;
  bobotSas: number;
  kktp: number;
}) {
  if (data.bobotTp < 0 || data.bobotSas < 0 || data.bobotTp + data.bobotSas !== 100) {
    throw new RaporHttpError(400, "Total bobot TP + SAS harus = 100%");
  }
  if (data.kktp < 0 || data.kktp > 100) {
    throw new RaporHttpError(400, "KKTP harus berada di rentang 0–100");
  }

  const conditions = [
    eq(schema.raporConfig.academicYearId, data.academicYearId),
    eq(schema.raporConfig.semester, data.semester),
  ];

  if (data.classId) {
    conditions.push(eq(schema.raporConfig.classId, data.classId));
  } else {
    conditions.push(sql`${schema.raporConfig.classId} IS NULL`);
  }

  if (data.subjectId) {
    conditions.push(eq(schema.raporConfig.subjectId, data.subjectId));
  } else {
    conditions.push(sql`${schema.raporConfig.subjectId} IS NULL`);
  }

  const existing = await db.select().from(schema.raporConfig).where(and(...conditions)).limit(1);

  if (existing.length > 0) {
    const [updated] = await db.update(schema.raporConfig)
      .set({
        bobotTp: data.bobotTp,
        bobotSas: data.bobotSas,
        kktp: data.kktp,
        updatedAt: new Date(),
      })
      .where(eq(schema.raporConfig.id, existing[0].id))
      .returning();
    return updated;
  } else {
    const [result] = await db.insert(schema.raporConfig)
      .values({
        academicYearId: data.academicYearId,
        semester: data.semester,
        classId: data.classId || null,
        subjectId: data.subjectId || null,
        bobotTp: data.bobotTp,
        bobotSas: data.bobotSas,
        kktp: data.kktp,
      })
      .returning();
    return result;
  }
}

// ── Tujuan Pembelajaran (TP) ───────────────────────────────────

export async function getTujuanPembelajaran(
  academicYearId: string,
  semester: string,
  subjectId: string,
  tingkat?: string
) {
  const baseConds = [
    eq(schema.raporTp.academicYearId, academicYearId),
    eq(schema.raporTp.semester, semester),
    eq(schema.raporTp.subjectId, subjectId),
    or(eq(schema.raporTp.isArchived, false), isNull(schema.raporTp.isArchived)),
  ];

  if (tingkat && tingkat !== "ALL") {
    const specific = await db.select().from(schema.raporTp)
      .where(and(...baseConds, eq(schema.raporTp.tingkat, tingkat)))
      .orderBy(asc(schema.raporTp.nomorTp));
    if (specific.length > 0) return specific;

    // Fallback ke TP global ('ALL') jika belum ada TP spesifik untuk tingkat ini
    return db.select().from(schema.raporTp)
      .where(and(...baseConds, or(eq(schema.raporTp.tingkat, "ALL"), isNull(schema.raporTp.tingkat))))
      .orderBy(asc(schema.raporTp.nomorTp));
  }

  return db.select().from(schema.raporTp)
    .where(and(...baseConds, or(eq(schema.raporTp.tingkat, "ALL"), isNull(schema.raporTp.tingkat))))
    .orderBy(asc(schema.raporTp.nomorTp));
}

export async function upsertTujuanPembelajaran(data: {
  academicYearId: string;
  semester: string;
  subjectId: string;
  tingkat?: string;
  items: Array<{ id?: string; nomorTp: number; judul: string; deskripsi?: string | null }>;
}) {
  const targetTingkat = data.tingkat || "ALL";

  return db.transaction(async (tx) => {
    const existingRows = await tx.select().from(schema.raporTp)
      .where(and(
        eq(schema.raporTp.academicYearId, data.academicYearId),
        eq(schema.raporTp.semester, data.semester),
        eq(schema.raporTp.subjectId, data.subjectId),
        or(eq(schema.raporTp.isArchived, false), isNull(schema.raporTp.isArchived)),
      ));

    const existingMap = new Map(existingRows.map((r) => [r.id, r]));
    const results: any[] = [];
    const oldToNewNomor = new Map<string, string>();

    // Identifikasi item yang berasal dari 'ALL' ketika menyimpan untuk tingkat spesifik
    // Jika masih berasal dari 'ALL', duplikasikan untuk targetTingkat agar tingkat lain tidak terdampak
    const normalizedItems = data.items.map((item, idx) => {
      const existing = item.id ? existingMap.get(item.id) : undefined;
      const isSameScope = existing && (existing.tingkat || "ALL") === targetTingkat;
      if (existing && isSameScope && existing.nomorTp !== idx + 1) {
        oldToNewNomor.set(String(existing.nomorTp), String(idx + 1));
      }
      return {
        ...item,
        finalNomor: idx + 1,
        updateExistingId: isSameScope ? item.id : undefined,
      };
    });

    // Hindari tabrakan UNIQUE index sementara selama reorder dengan menggeser nomor_tp ke +1000
    for (let i = 0; i < normalizedItems.length; i++) {
      const it = normalizedItems[i];
      if (it.updateExistingId) {
        await tx.update(schema.raporTp)
          .set({ nomorTp: 1000 + i, updatedAt: new Date() })
          .where(eq(schema.raporTp.id, it.updateExistingId));
      }
    }

    for (const it of normalizedItems) {
      if (it.updateExistingId) {
        const [updated] = await tx.update(schema.raporTp)
          .set({
            tingkat: targetTingkat,
            nomorTp: it.finalNomor,
            judul: it.judul.trim(),
            deskripsi: it.deskripsi || null,
            updatedAt: new Date(),
          })
          .where(eq(schema.raporTp.id, it.updateExistingId))
          .returning();
        results.push(updated);
      } else {
        const [inserted] = await tx.insert(schema.raporTp)
          .values({
            academicYearId: data.academicYearId,
            semester: data.semester,
            subjectId: data.subjectId,
            tingkat: targetTingkat,
            nomorTp: it.finalNomor,
            judul: it.judul.trim(),
            deskripsi: it.deskripsi || null,
            isArchived: false,
          })
          .returning();
        results.push(inserted);
      }
    }

    // Jika urutan nomor TP berubah, remap kunci JSONB nilai_tp agar nilai siswa tidak tertukar
    if (oldToNewNomor.size > 0) {
      const gradeRows = await tx.select({
        id: schema.raporNilai.id,
        classId: schema.raporNilai.classId,
        nilaiTp: schema.raporNilai.nilaiTp,
        className: schema.classes.name,
      })
        .from(schema.raporNilai)
        .leftJoin(schema.classes, eq(schema.raporNilai.classId, schema.classes.id))
        .where(and(
          eq(schema.raporNilai.academicYearId, data.academicYearId),
          eq(schema.raporNilai.semester, data.semester),
          eq(schema.raporNilai.subjectId, data.subjectId),
        ));

      for (const g of gradeRows) {
        if (targetTingkat !== "ALL" && extractTingkatFromClassName(g.className) !== targetTingkat) {
          continue;
        }
        const raw = (g.nilaiTp as Record<string, any>) || {};
        const nextTp: Record<string, any> = {};
        let touched = false;
        for (const [k, v] of Object.entries(raw)) {
          const newKey = oldToNewNomor.get(k);
          if (newKey) {
            nextTp[newKey] = v;
            touched = true;
          } else {
            nextTp[k] = v;
          }
        }
        if (touched) {
          await tx.update(schema.raporNilai)
            .set({ nilaiTp: nextTp, updatedAt: new Date() })
            .where(eq(schema.raporNilai.id, g.id));
        }
      }
    }

    return results;
  });
}

export async function deleteTujuanPembelajaran(id: string) {
  const [tp] = await db.select().from(schema.raporTp).where(eq(schema.raporTp.id, id)).limit(1);
  if (!tp) return;
  await AcademicPeriodService.assertSemesterUnlocked({
    academicYearId: tp.academicYearId,
    semester: tp.semester,
  });

  // Cek apakah TP ini sudah memiliki skor pada rapor_nilai
  const existingGrades = await db.select({ id: schema.raporNilai.id, nilaiTp: schema.raporNilai.nilaiTp })
    .from(schema.raporNilai)
    .where(and(
      eq(schema.raporNilai.academicYearId, tp.academicYearId),
      eq(schema.raporNilai.semester, tp.semester),
      eq(schema.raporNilai.subjectId, tp.subjectId),
    ));

  const keyStr = String(tp.nomorTp);
  const hasRecordedScores = existingGrades.some((g) => {
    const map = g.nilaiTp as Record<string, any> | null;
    return map && map[keyStr] !== null && map[keyStr] !== undefined;
  });

  if (hasRecordedScores) {
    // Soft-archive agar histori nilai TP tidak kehilangan konteks
    await db.update(schema.raporTp)
      .set({ isArchived: true, updatedAt: new Date() })
      .where(eq(schema.raporTp.id, id));
    return { archived: true };
  }

  await db.delete(schema.raporTp).where(eq(schema.raporTp.id, id));
  return { deleted: true };
}

// ── Nilai ──────────────────────────────────────────────────────

export async function getNilai(params: {
  academicYearId: string;
  semester: string;
  classId: string;
  subjectId: string;
}) {
  const [clsInfo] = await db.select({ name: schema.classes.name })
    .from(schema.classes)
    .where(eq(schema.classes.id, params.classId))
    .limit(1);
  const tingkat = extractTingkatFromClassName(clsInfo?.name);

  const enrolledRoster = await getStudentsByClassAndPeriod({
    academicYearId: params.academicYearId,
    semester: params.semester,
    classId: params.classId,
  });

  const grades = await db.select().from(schema.raporNilai)
    .where(and(
      eq(schema.raporNilai.academicYearId, params.academicYearId),
      eq(schema.raporNilai.semester, params.semester),
      eq(schema.raporNilai.classId, params.classId),
      eq(schema.raporNilai.subjectId, params.subjectId),
    ));

  // Merge any student who already has recorded grade rows for this historical (period, class, subject)
  const rosterIds = new Set(enrolledRoster.map((s) => s.id));
  const missingGradeStudentIds = grades
    .map((g) => g.studentId)
    .filter((sid) => !rosterIds.has(sid));

  let extraStudents: typeof enrolledRoster = [];
  if (missingGradeStudentIds.length > 0) {
    const extraRows = await db.select({
      id: schema.studentProfiles.id,
      fullName: schema.studentProfiles.fullName,
      nisn: schema.studentProfiles.nisn,
      nis: schema.studentProfiles.nis,
      gender: schema.studentProfiles.gender,
      status: schema.studentProfiles.status,
      graduationYear: schema.studentProfiles.graduationYear,
      createdAt: schema.studentProfiles.createdAt,
      classId: schema.studentProfiles.classId,
      className: schema.studentProfiles.className,
    })
      .from(schema.studentProfiles)
      .where(inArray(schema.studentProfiles.id, missingGradeStudentIds));
    extraStudents = extraRows.map((r) => ({ ...r, className: clsInfo?.name || r.className || null, enrollmentStatus: "aktif" }));
  }

  const students = [...enrolledRoster, ...extraStudents].sort((a, b) =>
    (a.fullName || "").localeCompare(b.fullName || "", "id")
  );

  const tpList = await getTujuanPembelajaran(params.academicYearId, params.semester, params.subjectId, tingkat);
  const config: any = await getConfig(params.academicYearId, params.semester, params.classId, params.subjectId);

  const gradeMap = new Map(grades.map(g => [g.studentId, g]));
  const isClassLocked = grades.some((g) => Boolean(g.isLocked));

  const merged = students.map((s, idx) => {
    const grade = gradeMap.get(s.id);
    const rawTp = (grade?.nilaiTp as Record<string, any>) || {};
    const cleanTp: Record<string, number> = {};
    for (const [k, v] of Object.entries(rawTp)) {
      if (v !== null && v !== undefined && v !== '' && !isNaN(Number(v))) {
        cleanTp[k] = Number(v);
      }
    }

    return {
      no: idx + 1,
      studentId: s.id,
      fullName: s.fullName || 'Tanpa Nama',
      nisn: s.nisn,
      nis: s.nis,
      className: s.className || clsInfo?.name || '',
      gradeId: grade?.id || null,
      nilaiTp: cleanTp,
      nilaiSas: grade?.nilaiSas ?? null,
      rerataTp: grade?.rerataTp ?? null,
      nilaiAkhir: grade?.nilaiAkhir ?? null,
      predikat: grade?.predikat ?? null,
      catatanFormatif: grade?.catatanFormatif ?? null,
      deskripsiCapaian: grade?.deskripsiCapaian ?? null,
      isLocked: Boolean(grade?.isLocked || isClassLocked),
    };
  });

  return {
    students: merged,
    tpList,
    tingkat,
    isClassLocked,
    config: {
      bobotTp: config.bobotTp ?? 60,
      bobotSas: config.bobotSas ?? 40,
      kktp: config.kktp ?? 75,
    },
  };
}

export async function saveNilai(params: {
  academicYearId: string;
  semester: string;
  classId: string;
  subjectId: string;
  guruId?: string | null;
  bobotTp: number;
  bobotSas: number;
  kktp: number;
  rows: Array<{
    studentId: string;
    gradeId?: string | null;
    nilaiTp: Record<string, number | null | undefined>;
    nilaiSas: number | null | undefined;
    catatanFormatif?: string | null;
    deskripsiCapaian?: string | null;
  }>;
}) {
  if (params.bobotTp < 0 || params.bobotSas < 0 || params.bobotTp + params.bobotSas !== 100) {
    throw new RaporHttpError(400, "Total bobot TP + SAS harus = 100%");
  }
  if (params.kktp < 0 || params.kktp > 100) {
    throw new RaporHttpError(400, "KKTP harus di rentang 0–100");
  }

  const [clsInfo] = await db.select({ name: schema.classes.name })
    .from(schema.classes).where(eq(schema.classes.id, params.classId)).limit(1);
  const tingkat = extractTingkatFromClassName(clsInfo?.name);

  return db.transaction(async (tx) => {
    // 1. Cek kunci nilai tingkat kelas/mapel
    const [lockedRow] = await tx.select({ id: schema.raporNilai.id })
      .from(schema.raporNilai)
      .where(and(
        eq(schema.raporNilai.academicYearId, params.academicYearId),
        eq(schema.raporNilai.semester, params.semester),
        eq(schema.raporNilai.classId, params.classId),
        eq(schema.raporNilai.subjectId, params.subjectId),
        eq(schema.raporNilai.isLocked, true),
      ))
      .limit(1);

    if (lockedRow) {
      throw new RaporHttpError(423, 'Nilai kelas ini sedang dikunci. Klik "Buka Kunci Nilai" terlebih dahulu untuk mengubah.');
    }

    const tpList = await getTujuanPembelajaran(params.academicYearId, params.semester, params.subjectId, tingkat);
    const tpMap = new Map(tpList.map(tp => [String(tp.nomorTp), tp.judul]));

    const results: any[] = [];

    for (const row of params.rows) {
      const cleanNilaiTp: Record<string, number> = {};
      for (const [k, rawVal] of Object.entries(row.nilaiTp || {})) {
        if (rawVal === null || rawVal === undefined || String(rawVal) === "") continue;
        const num = Number(rawVal);
        if (!Number.isFinite(num) || num < 0 || num > 100) {
          throw new RaporHttpError(400, `Nilai TP ${k} tidak valid (${rawVal}). Skor wajib di antara 0–100.`);
        }
        cleanNilaiTp[k] = num;
      }

      let cleanSas: number | null = null;
      if (row.nilaiSas !== null && row.nilaiSas !== undefined && String(row.nilaiSas) !== "") {
        const sasNum = Number(row.nilaiSas);
        if (!Number.isFinite(sasNum) || sasNum < 0 || sasNum > 100) {
          throw new RaporHttpError(400, `Nilai SAS tidak valid (${row.nilaiSas}). Skor wajib di antara 0–100.`);
        }
        cleanSas = Math.round(sasNum);
      }

      const tpValues = Object.values(cleanNilaiTp);
      const hasTp = tpValues.length > 0;
      const hasSas = cleanSas !== null;
      const rerataTpNum = hasTp ? tpValues.reduce((a, b) => a + b, 0) / tpValues.length : null;

      let nilaiAkhirNum: number | null = null;
      let predikat: string | null = null;

      // Kebijakan #2: hanya hitung NA final jika kedua komponen terisi; jika parsial beri status "Belum Lengkap"
      if (hasTp && hasSas && rerataTpNum !== null) {
        nilaiAkhirNum = (rerataTpNum * (params.bobotTp / 100)) + (cleanSas! * (params.bobotSas / 100));
        if (nilaiAkhirNum >= 90) predikat = "Sangat Baik";
        else if (nilaiAkhirNum >= 80) predikat = "Baik";
        else if (nilaiAkhirNum >= params.kktp) predikat = "Cukup";
        else predikat = "Perlu Bimbingan";
      } else if (hasTp || hasSas) {
        predikat = "Belum Lengkap";
      }

      let deskripsi = row.deskripsiCapaian || null;
      if (!deskripsi && hasTp) {
        deskripsi = generateDescription(cleanNilaiTp, tpMap, params.kktp);
      }

      const gradeData = {
        academicYearId: params.academicYearId,
        semester: params.semester,
        classId: params.classId,
        subjectId: params.subjectId,
        studentId: row.studentId,
        guruId: params.guruId || null,
        nilaiTp: cleanNilaiTp,
        nilaiSas: cleanSas,
        rerataTp: rerataTpNum !== null ? rerataTpNum.toFixed(1) : null,
        nilaiAkhir: nilaiAkhirNum !== null ? nilaiAkhirNum.toFixed(1) : null,
        predikat,
        catatanFormatif: row.catatanFormatif || null,
        deskripsiCapaian: deskripsi,
        isLocked: false,
        updatedAt: new Date(),
      };

      const [upserted] = await tx
        .insert(schema.raporNilai)
        .values(gradeData as any)
        .onConflictDoUpdate({
          target: [
            schema.raporNilai.academicYearId,
            schema.raporNilai.semester,
            schema.raporNilai.classId,
            schema.raporNilai.subjectId,
            schema.raporNilai.studentId,
          ],
          set: {
            guruId: gradeData.guruId,
            nilaiTp: gradeData.nilaiTp,
            nilaiSas: gradeData.nilaiSas,
            rerataTp: gradeData.rerataTp,
            nilaiAkhir: gradeData.nilaiAkhir,
            predikat: gradeData.predikat,
            catatanFormatif: gradeData.catatanFormatif,
            deskripsiCapaian: gradeData.deskripsiCapaian,
            updatedAt: gradeData.updatedAt,
          },
        })
        .returning();

      results.push(upserted);
    }

    return results;
  });
}

export async function lockNilai(params: {
  academicYearId: string;
  semester: string;
  classId: string;
  subjectId: string;
  locked: boolean;
  userId: string;
  guruId?: string | null;
}) {
  return db.transaction(async (tx) => {
    const activeStudents = await tx.select({ id: schema.studentProfiles.id })
      .from(schema.studentProfiles)
      .where(and(
        eq(schema.studentProfiles.classId, params.classId),
        eq(schema.studentProfiles.status, "active"),
      ));

    // Update seluruh baris eksisting pada scope kelas & mapel
    await tx.update(schema.raporNilai)
      .set({
        isLocked: params.locked,
        lockedAt: params.locked ? new Date() : null,
        lockedBy: params.locked ? params.userId : null,
        updatedAt: new Date(),
      })
      .where(and(
        eq(schema.raporNilai.academicYearId, params.academicYearId),
        eq(schema.raporNilai.semester, params.semester),
        eq(schema.raporNilai.classId, params.classId),
        eq(schema.raporNilai.subjectId, params.subjectId),
      ));

    // Saat mengunci, pastikan siswa aktif yang belum punya row juga terkunci agar konsisten
    if (params.locked && activeStudents.length > 0) {
      const existing = await tx.select({ studentId: schema.raporNilai.studentId })
        .from(schema.raporNilai)
        .where(and(
          eq(schema.raporNilai.academicYearId, params.academicYearId),
          eq(schema.raporNilai.semester, params.semester),
          eq(schema.raporNilai.classId, params.classId),
          eq(schema.raporNilai.subjectId, params.subjectId),
        ));
      const existingSet = new Set(existing.map((r) => r.studentId));
      const missing = activeStudents.filter((s) => !existingSet.has(s.id));
      if (missing.length > 0) {
        await tx.insert(schema.raporNilai).values(
          missing.map((s) => ({
            academicYearId: params.academicYearId,
            semester: params.semester,
            classId: params.classId,
            subjectId: params.subjectId,
            studentId: s.id,
            guruId: params.guruId || null,
            nilaiTp: {},
            isLocked: true,
            lockedAt: new Date(),
            lockedBy: params.userId,
          }))
        ).onConflictDoNothing();
      }
    }

    return { locked: params.locked };
  });
}

export async function generateDescriptions(params: {
  academicYearId: string;
  semester: string;
  classId: string;
  subjectId: string;
  kktp: number;
}) {
  const [clsInfo] = await db.select({ name: schema.classes.name })
    .from(schema.classes).where(eq(schema.classes.id, params.classId)).limit(1);
  const tingkat = extractTingkatFromClassName(clsInfo?.name);

  const grades = await db.select().from(schema.raporNilai)
    .where(and(
      eq(schema.raporNilai.academicYearId, params.academicYearId),
      eq(schema.raporNilai.semester, params.semester),
      eq(schema.raporNilai.classId, params.classId),
      eq(schema.raporNilai.subjectId, params.subjectId),
    ));

  if (grades.some((g) => Boolean(g.isLocked))) {
    throw new RaporHttpError(423, 'Nilai kelas ini sedang dikunci. Klik "Buka Kunci Nilai" terlebih dahulu sebelum memperbarui deskripsi.');
  }

  const tpList = await getTujuanPembelajaran(params.academicYearId, params.semester, params.subjectId, tingkat);
  const tpMap = new Map(tpList.map(tp => [String(tp.nomorTp), tp.judul]));

  let updatedCount = 0;
  for (const grade of grades) {
    const nilaiTp = (grade.nilaiTp as Record<string, number>) || {};
    const desc = generateDescription(nilaiTp, tpMap, params.kktp);
    if (desc) {
      await db.update(schema.raporNilai)
        .set({ deskripsiCapaian: desc, updatedAt: new Date() })
        .where(eq(schema.raporNilai.id, grade.id));
      updatedCount++;
    }
  }

  return { updatedCount };
}

function generateDescription(nilaiTp: Record<string, number>, tpMap: Map<string, string>, kktp: number): string {
  const entries = Object.entries(nilaiTp)
    .filter(([_, v]) => v !== null && v !== undefined && !isNaN(Number(v)))
    .map(([key, score]) => ({
      key,
      score: Number(score),
      title: tpMap.get(key) || `Tujuan Pembelajaran ${key}`,
    }));

  if (entries.length === 0) return '';

  entries.sort((a, b) => b.score - a.score);
  const maxTp = entries[0];
  const minTp = entries[entries.length - 1];

  if (minTp.score >= kktp) {
    return `Menunjukkan penguasaan yang sangat baik dalam ${maxTp.title}, serta capaian kompetensi ${minTp.title} telah tuntas mencapai kriteria ketercapaian dengan optimal.`;
  } else {
    return `Menunjukkan penguasaan yang baik dalam ${maxTp.title}; namun masih memerlukan bimbingan terarah dan tindak lanjut remedial dalam ${minTp.title}.`;
  }
}

// ── Export Dataset & CSV ────────────────────────────────────────

export async function getNilaiExportPayload(
  params: {
    academicYearId: string;
    semester: string;
    classId: string;
    subjectId: string;
  },
  fallbackTeacher?: { name?: string | null; nip?: string | null }
): Promise<RaporExportPayload> {
  const [data, ayRows, clsRows, subjRows, schoolRows] = await Promise.all([
    getNilai(params),
    db.select().from(schema.academicYears).where(eq(schema.academicYears.id, params.academicYearId)).limit(1),
    db.select().from(schema.classes).where(eq(schema.classes.id, params.classId)).limit(1),
    db.select().from(schema.masterSubjects).where(eq(schema.masterSubjects.id, params.subjectId)).limit(1),
    db.select().from(schema.siteSettings).where(eq(schema.siteSettings.key, "school_name")).limit(1),
  ]);

  const tahunAjaran = ayRows[0]?.tahunAjaran || "-";
  const className = clsRows[0]?.name || "-";
  const subjectName = subjRows[0]?.nama || "-";
  const subjectKode = subjRows[0]?.kode || null;
  const schoolName = schoolRows[0]?.value || "MAN 2 Lombok Timur";

  // Cari nama guru pengampu jadwal kelas/mapel ini bila belum dari req actor
  let teacherName = fallbackTeacher?.name || "";
  let teacherNip = fallbackTeacher?.nip || null;
  if (!teacherName) {
    const [assigned] = await db.select({ name: schema.employees.name, nip: schema.employees.nip })
      .from(schema.teachingSubjects)
      .leftJoin(schema.employees, eq(schema.teachingSubjects.employeeId, schema.employees.id))
      .where(and(
        eq(schema.teachingSubjects.classId, params.classId),
        eq(schema.teachingSubjects.subjectId, params.subjectId),
        eq(schema.teachingSubjects.isActive, true),
      ))
      .limit(1);
    teacherName = assigned?.name || "-";
    teacherNip = assigned?.nip || null;
  }

  return {
    meta: {
      schoolName,
      tahunAjaran,
      semester: params.semester.toLowerCase() === "genap" ? "Genap" : "Ganjil",
      className,
      subjectName,
      subjectKode,
      teacherName: teacherName || "-",
      teacherNip,
      isLocked: data.isClassLocked,
    },
    tpList: data.tpList,
    config: data.config,
    students: data.students,
  };
}

export async function exportCsv(params: {
  academicYearId: string;
  semester: string;
  classId: string;
  subjectId: string;
}) {
  const data = await getNilai(params);
  const tpHeaders = data.tpList.map(tp => sanitizeCsvCell(`TP ${tp.nomorTp}`));

  const headerLine = [
    "No", "NISN", "NIS", "Nama Siswa",
    ...tpHeaders,
    "Rerata TP", "SAS", "NA Rapor", "Predikat", "Deskripsi"
  ].join(",");

  const lines = [headerLine];
  data.students.forEach((s, idx) => {
    const tpVals = data.tpList.map(tp => sanitizeCsvCell((s.nilaiTp as any)?.[String(tp.nomorTp)] ?? ""));
    const hasAny = Object.keys(s.nilaiTp || {}).length > 0 || s.nilaiSas !== null;
    const predikat = s.predikat || (hasAny ? "Belum Lengkap" : "");
    lines.push([
      idx + 1,
      sanitizeCsvCell(s.nisn || ""),
      sanitizeCsvCell(s.nis || ""),
      sanitizeCsvCell(s.fullName),
      ...tpVals,
      sanitizeCsvCell(s.rerataTp ?? ""),
      sanitizeCsvCell(s.nilaiSas ?? ""),
      sanitizeCsvCell(s.nilaiAkhir ?? ""),
      sanitizeCsvCell(predikat),
      sanitizeCsvCell(s.deskripsiCapaian || ""),
    ].join(","));
  });

  return lines.join("\n");
}
