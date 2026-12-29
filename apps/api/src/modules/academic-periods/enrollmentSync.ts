import { and, desc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { db } from "../../db";
import {
  academicYears,
  classes,
  classHomeroomAssignments,
  employees,
  semesters,
  studentEnrollments,
  studentProfiles,
} from "../../db/schema";

export interface ActivePeriodKey {
  academicYearId: string;
  tahunAjaran: string;
  semester: "ganjil" | "genap";
}

export function normalizeSemesterKey(sem?: string | null): "ganjil" | "genap" {
  return String(sem || "").trim().toLowerCase() === "genap" ? "genap" : "ganjil";
}

/**
 * Pure helper (unit-testable without DB): resolves active homeroom class IDs for an employee.
 * - If a class has a row in `periodAssignments`, `assignment.employeeId` is authoritative for that class
 *   (so reassigning a class to another teacher or clearing it immediately overrides legacy `classes.homeroomTeacherId`).
 * - Otherwise falls back to legacy `classes.homeroomTeacherId`.
 */
export function computeEffectiveHomeroomClassesForEmployee(params: {
  employeeId: string;
  allClasses: Array<{ id: string; name: string; homeroomTeacherId: string | null }>;
  periodAssignments: Array<{ classId: string; employeeId: string | null; isActive?: boolean }>;
}): Array<{ id: string; name: string }> {
  const periodMap = new Map<string, { employeeId: string | null; isActive: boolean }>();
  for (const row of params.periodAssignments) {
    periodMap.set(row.classId, {
      employeeId: row.employeeId,
      isActive: row.isActive !== false,
    });
  }

  const matched: Array<{ id: string; name: string }> = [];
  for (const cls of params.allClasses) {
    const periodEntry = periodMap.get(cls.id);
    if (periodEntry !== undefined) {
      if (periodEntry.isActive && periodEntry.employeeId === params.employeeId) {
        matched.push({ id: cls.id, name: cls.name });
      }
    } else if (cls.homeroomTeacherId === params.employeeId) {
      matched.push({ id: cls.id, name: cls.name });
    }
  }
  return matched;
}

/**
 * Pure helper (unit-testable): suggests grade promotion target class name and matches existing class ID.
 * E.g. "X-1" -> "XI-1", "X IPA 1" -> "XI IPA 1", "XI SOSHUM 2" -> "XII SOSHUM 2".
 */
export function suggestNextClassMapping(
  sourceClassName: string,
  allClasses: Array<{ id: string; name: string }>
): { sourceLevel: "X" | "XI" | "XII" | "OTHER"; suggestedTargetClassId: string | null; suggestedTargetName: string | null } {
  const trimmed = (sourceClassName || "").trim();
  const upper = trimmed.toUpperCase();

  let sourceLevel: "X" | "XI" | "XII" | "OTHER" = "OTHER";
  let candidateName = "";

  if (/^XII(\b|[-_\s.])/.test(upper) || upper === "XII") {
    return { sourceLevel: "XII", suggestedTargetClassId: null, suggestedTargetName: null };
  } else if (/^XI(\b|[-_\s.])/.test(upper) || upper === "XI") {
    sourceLevel = "XI";
    candidateName = "XII" + trimmed.slice(2);
  } else if (/^X(\b|[-_\s.])/.test(upper) || upper === "X") {
    sourceLevel = "X";
    candidateName = "XI" + trimmed.slice(1);
  } else {
    return { sourceLevel: "OTHER", suggestedTargetClassId: null, suggestedTargetName: null };
  }

  const normalizeForCompare = (v: string) => v.trim().toLowerCase().replace(/\s+/g, " ");
  const targetNorm = normalizeForCompare(candidateName);
  const exact = allClasses.find((c) => normalizeForCompare(c.name) === targetNorm);
  if (exact) {
    return { sourceLevel, suggestedTargetClassId: exact.id, suggestedTargetName: exact.name };
  }

  // Try looser match ignoring separator dashes vs spaces
  const looseNorm = (v: string) => v.trim().toLowerCase().replace(/[-_\s]+/g, "");
  const looseExact = allClasses.find((c) => looseNorm(c.name) === looseNorm(candidateName));
  return {
    sourceLevel,
    suggestedTargetClassId: looseExact?.id || null,
    suggestedTargetName: looseExact?.name || candidateName,
  };
}

/**
 * Pure helper (unit-testable): derives calendar graduation year from academicYear string ("2026/2027" -> "2027").
 */
export function deriveGraduationYearFromAcademicYear(tahunAjaran?: string | null): string {
  const m = String(tahunAjaran || "").match(/(\d{4})\s*[\/\-]\s*(\d{4})/);
  if (m) return m[2];
  const single = String(tahunAjaran || "").match(/(\d{4})/);
  if (single) return single[1];
  return String(new Date().getFullYear());
}

export async function getSystemActivePeriodKey(txDb: any = db): Promise<ActivePeriodKey | null> {
  const [activeSem] = await txDb
    .select({
      academicYearId: semesters.academicYearId,
      semester: semesters.semester,
      tahunAjaran: academicYears.tahunAjaran,
    })
    .from(semesters)
    .innerJoin(academicYears, eq(semesters.academicYearId, academicYears.id))
    .where(eq(semesters.isActive, true))
    .limit(1);

  if (activeSem) {
    return {
      academicYearId: activeSem.academicYearId,
      tahunAjaran: activeSem.tahunAjaran,
      semester: normalizeSemesterKey(activeSem.semester),
    };
  }

  const [activeAy] = await txDb
    .select({ id: academicYears.id, tahunAjaran: academicYears.tahunAjaran })
    .from(academicYears)
    .where(eq(academicYears.isActive, true))
    .limit(1);

  if (!activeAy) return null;
  return {
    academicYearId: activeAy.id,
    tahunAjaran: activeAy.tahunAjaran,
    semester: "ganjil",
  };
}

export async function resolvePeriodByYearOrActive(params?: {
  academicYearId?: string | null;
  tahunAjaran?: string | null;
  semester?: string | null;
}, txDb: any = db): Promise<ActivePeriodKey | null> {
  if (!params?.academicYearId && !params?.tahunAjaran) {
    return getSystemActivePeriodKey(txDb);
  }

  let ayRow: { id: string; tahunAjaran: string } | undefined;
  if (params.academicYearId) {
    const [r] = await txDb
      .select({ id: academicYears.id, tahunAjaran: academicYears.tahunAjaran })
      .from(academicYears)
      .where(eq(academicYears.id, params.academicYearId))
      .limit(1);
    ayRow = r;
  } else if (params.tahunAjaran) {
    const [r] = await txDb
      .select({ id: academicYears.id, tahunAjaran: academicYears.tahunAjaran })
      .from(academicYears)
      .where(eq(academicYears.tahunAjaran, params.tahunAjaran.trim()))
      .limit(1);
    ayRow = r;
  }

  if (!ayRow) return getSystemActivePeriodKey(txDb);

  let semKey: "ganjil" | "genap" = "ganjil";
  if (params.semester) {
    semKey = normalizeSemesterKey(params.semester);
  } else {
    const [activeSemInYear] = await txDb
      .select({ semester: semesters.semester })
      .from(semesters)
      .where(and(eq(semesters.academicYearId, ayRow.id), eq(semesters.isActive, true)))
      .limit(1);
    if (activeSemInYear) {
      semKey = normalizeSemesterKey(activeSemInYear.semester);
    } else {
      const [latestEnrollment] = await txDb
        .select({ semester: studentEnrollments.semester })
        .from(studentEnrollments)
        .where(eq(studentEnrollments.academicYearId, ayRow.id))
        .orderBy(desc(studentEnrollments.semester))
        .limit(1);
      semKey = latestEnrollment ? normalizeSemesterKey(latestEnrollment.semester) : "ganjil";
    }
  }

  return {
    academicYearId: ayRow.id,
    tahunAjaran: ayRow.tahunAjaran,
    semester: semKey,
  };
}

export async function upsertStudentEnrollmentForPeriod(params: {
  studentId: string;
  classId: string | null;
  academicYearId: string;
  semester: string;
  enrollmentStatus?: string;
  tanggalMasuk?: string | null;
  tanggalKeluar?: string | null;
  transferReason?: string | null;
  notes?: string | null;
  txDb?: any;
}) {
  const executor = params.txDb || db;
  const semKey = normalizeSemesterKey(params.semester);
  const status = params.enrollmentStatus || "aktif";
  const shouldBeActive = !["pindah", "keluar"].includes(String(status).toLowerCase());
  const todayYmd = new Date().toISOString().slice(0, 10);

  const [existing] = await executor
    .select({ id: studentEnrollments.id })
    .from(studentEnrollments)
    .where(
      and(
        eq(studentEnrollments.studentId, params.studentId),
        eq(studentEnrollments.academicYearId, params.academicYearId),
        eq(studentEnrollments.semester, semKey),
        eq(studentEnrollments.isActive, true)
      )
    )
    .limit(1);

  if (existing) {
    const [updated] = await executor
      .update(studentEnrollments)
      .set({
        classId: params.classId,
        enrollmentStatus: status,
        isActive: shouldBeActive,
        ...(params.tanggalMasuk !== undefined ? { tanggalMasuk: params.tanggalMasuk } : {}),
        ...(params.tanggalKeluar !== undefined
          ? { tanggalKeluar: params.tanggalKeluar }
          : !shouldBeActive
          ? { tanggalKeluar: todayYmd }
          : {}),
        ...(params.transferReason !== undefined ? { transferReason: params.transferReason } : {}),
        ...(params.notes !== undefined ? { notes: params.notes } : {}),
        updatedAt: new Date(),
      })
      .where(eq(studentEnrollments.id, existing.id))
      .returning();
    return updated;
  }

  const [inserted] = await executor
    .insert(studentEnrollments)
    .values({
      studentId: params.studentId,
      classId: params.classId,
      academicYearId: params.academicYearId,
      semester: semKey,
      enrollmentStatus: status,
      isActive: shouldBeActive,
      tanggalMasuk: params.tanggalMasuk || todayYmd,
      tanggalKeluar: params.tanggalKeluar || (!shouldBeActive ? todayYmd : null),
      transferReason: params.transferReason || null,
      notes: params.notes || null,
    })
    .returning();
  return inserted;
}

/**
 * Records an intra-semester class transfer cleanly without overwriting historical records:
 * marks previous active enrollment row as `pindah` (`isActive = false`, `tanggalKeluar`)
 * and inserts a new active row in `toClassId` (`isActive = true`, `tanggalMasuk`).
 */
export async function transferStudentEnrollmentIntraPeriod(params: {
  studentId: string;
  fromClassId?: string | null;
  toClassId: string;
  academicYearId: string;
  semester: string;
  effectiveDate?: string | null;
  reason?: string | null;
  notes?: string | null;
  txDb?: any;
}) {
  const executor = params.txDb || db;
  const semKey = normalizeSemesterKey(params.semester);
  const dateYmd = (params.effectiveDate || new Date().toISOString().slice(0, 10)).slice(0, 10);

  const activeConds: any[] = [
    eq(studentEnrollments.studentId, params.studentId),
    eq(studentEnrollments.academicYearId, params.academicYearId),
    eq(studentEnrollments.semester, semKey),
    eq(studentEnrollments.isActive, true),
  ];

  const [prevActive] = await executor
    .select({ id: studentEnrollments.id, classId: studentEnrollments.classId })
    .from(studentEnrollments)
    .where(and(...activeConds))
    .limit(1);

  if (prevActive) {
    await executor
      .update(studentEnrollments)
      .set({
        enrollmentStatus: "pindah",
        isActive: false,
        tanggalKeluar: dateYmd,
        transferReason: params.reason || "Mutasi internal pindah rombel",
        updatedAt: new Date(),
      })
      .where(eq(studentEnrollments.id, prevActive.id));
  } else if (params.fromClassId) {
    await executor.insert(studentEnrollments).values({
      studentId: params.studentId,
      classId: params.fromClassId,
      academicYearId: params.academicYearId,
      semester: semKey,
      enrollmentStatus: "pindah",
      isActive: false,
      tanggalKeluar: dateYmd,
      transferReason: params.reason || "Mutasi internal pindah rombel",
      notes: "Riwayat otomatis sebelum pindah rombel",
    });
  }

  const [created] = await executor
    .insert(studentEnrollments)
    .values({
      studentId: params.studentId,
      classId: params.toClassId,
      academicYearId: params.academicYearId,
      semester: semKey,
      enrollmentStatus: "aktif",
      isActive: true,
      tanggalMasuk: dateYmd,
      notes: params.notes || (params.reason ? `Pindah dari rombel sebelumnya: ${params.reason}` : null),
    })
    .returning();

  return created;
}

export async function upsertStudentEnrollmentForActivePeriod(params: {
  studentId: string;
  classId: string | null;
  enrollmentStatus?: string;
  notes?: string | null;
  txDb?: any;
}) {
  const executor = params.txDb || db;
  const active = await getSystemActivePeriodKey(executor);
  if (!active) return null;
  return upsertStudentEnrollmentForPeriod({
    studentId: params.studentId,
    classId: params.classId,
    academicYearId: active.academicYearId,
    semester: active.semester,
    enrollmentStatus: params.enrollmentStatus,
    notes: params.notes,
    txDb: executor,
  });
}

export async function upsertClassHomeroomForPeriod(params: {
  classId: string;
  employeeId: string | null;
  academicYearId: string;
  semester: string;
  txDb?: any;
}) {
  const executor = params.txDb || db;
  const semKey = normalizeSemesterKey(params.semester);

  const [existing] = await executor
    .select({ id: classHomeroomAssignments.id })
    .from(classHomeroomAssignments)
    .where(
      and(
        eq(classHomeroomAssignments.classId, params.classId),
        eq(classHomeroomAssignments.academicYearId, params.academicYearId),
        eq(classHomeroomAssignments.semester, semKey)
      )
    )
    .limit(1);

  if (existing) {
    const [updated] = await executor
      .update(classHomeroomAssignments)
      .set({
        employeeId: params.employeeId,
        isActive: Boolean(params.employeeId),
        updatedAt: new Date(),
      })
      .where(eq(classHomeroomAssignments.id, existing.id))
      .returning();
    return updated;
  }

  const [inserted] = await executor
    .insert(classHomeroomAssignments)
    .values({
      classId: params.classId,
      employeeId: params.employeeId,
      academicYearId: params.academicYearId,
      semester: semKey,
      isActive: Boolean(params.employeeId),
    })
    .returning();
  return inserted;
}

export async function upsertClassHomeroomForActivePeriod(params: {
  classId: string;
  employeeId: string | null;
  txDb?: any;
}) {
  const executor = params.txDb || db;
  const active = await getSystemActivePeriodKey(executor);
  if (!active) return null;
  return upsertClassHomeroomForPeriod({
    classId: params.classId,
    employeeId: params.employeeId,
    academicYearId: active.academicYearId,
    semester: active.semester,
    txDb: executor,
  });
}

/**
 * Resolves homeroom class IDs and names for an employee strictly for the current system active period
 * (reading `class_homeroom_assignments` first, falling back to legacy `classes.homeroomTeacherId` only when unassigned).
 */
export async function resolveActiveHomeroomClassesForEmployee(
  employeeId: string
): Promise<Array<{ id: string; name: string }>> {
  const active = await getSystemActivePeriodKey();
  const allClasses = await db
    .select({ id: classes.id, name: classes.name, homeroomTeacherId: classes.homeroomTeacherId })
    .from(classes);

  if (!active) {
    return allClasses
      .filter((c) => c.homeroomTeacherId === employeeId)
      .map((c) => ({ id: c.id, name: c.name }));
  }

  const periodAssignments = await db
    .select({
      classId: classHomeroomAssignments.classId,
      employeeId: classHomeroomAssignments.employeeId,
      isActive: classHomeroomAssignments.isActive,
    })
    .from(classHomeroomAssignments)
    .where(
      and(
        eq(classHomeroomAssignments.academicYearId, active.academicYearId),
        eq(classHomeroomAssignments.semester, active.semester)
      )
    );

  return computeEffectiveHomeroomClassesForEmployee({
    employeeId,
    allClasses,
    periodAssignments,
  });
}

/**
 * Queries enrolled students in a class (or all classes) for a specific `(academicYearId, semester)`.
 * Falls back cleanly to `studentProfiles.classId` if no enrollment snapshot rows exist for that period yet.
 */
export async function getStudentsByClassAndPeriod(params: {
  academicYearId?: string | null;
  semester?: string | null;
  classId?: string | null;
  classIds?: string[];
  grade12Only?: boolean;
  includeTransferred?: boolean;
}) {
  const period = await resolvePeriodByYearOrActive({
    academicYearId: params.academicYearId,
    semester: params.semester,
  });

  if (period) {
    const [hasPeriodRows] = await db
      .select({ id: studentEnrollments.id })
      .from(studentEnrollments)
      .where(
        and(
          eq(studentEnrollments.academicYearId, period.academicYearId),
          eq(studentEnrollments.semester, period.semester)
        )
      )
      .limit(1);

    if (hasPeriodRows) {
      const conds: any[] = [
        eq(studentEnrollments.academicYearId, period.academicYearId),
        eq(studentEnrollments.semester, period.semester),
      ];
      if (!params.includeTransferred) {
        conds.push(eq(studentEnrollments.isActive, true));
      }
      if (params.classId) conds.push(eq(studentEnrollments.classId, params.classId));
      if (params.classIds !== undefined) {
        if (params.classIds.length === 0) return [];
        conds.push(inArray(studentEnrollments.classId, params.classIds));
      }
      if (params.grade12Only) {
        conds.push(sql`UPPER(TRIM(COALESCE(${classes.name}, ''))) LIKE 'XII%'`);
      }

      return db
        .select({
          id: studentProfiles.id,
          fullName: studentProfiles.fullName,
          nisn: studentProfiles.nisn,
          nis: studentProfiles.nis,
          gender: studentProfiles.gender,
          status: studentProfiles.status,
          graduationYear: studentProfiles.graduationYear,
          createdAt: studentProfiles.createdAt,
          classId: studentEnrollments.classId,
          className: classes.name,
          enrollmentStatus: studentEnrollments.enrollmentStatus,
          isActive: studentEnrollments.isActive,
          tanggalMasuk: studentEnrollments.tanggalMasuk,
          tanggalKeluar: studentEnrollments.tanggalKeluar,
        })
        .from(studentEnrollments)
        .innerJoin(studentProfiles, eq(studentEnrollments.studentId, studentProfiles.id))
        .leftJoin(classes, eq(studentEnrollments.classId, classes.id))
        .where(and(...conds))
        .orderBy(classes.name, studentProfiles.fullName);
    }
  }

  // Fallback for pre-Fase3 legacy periods with no enrollment snapshot yet
  const conds: any[] = [isNotNull(studentProfiles.classId)];
  if (!params.grade12Only) {
    conds.push(inArray(sql`LOWER(COALESCE(${studentProfiles.status}, ''))`, ["active", "aktif"]));
  } else {
    conds.push(sql`UPPER(TRIM(COALESCE(${classes.name}, ''))) LIKE 'XII%'`);
  }
  if (params.classId) conds.push(eq(studentProfiles.classId, params.classId));
  if (params.classIds !== undefined) {
    if (params.classIds.length === 0) return [];
    conds.push(inArray(studentProfiles.classId, params.classIds));
  }

  const fallbackRows = await db
    .select({
      id: studentProfiles.id,
      fullName: studentProfiles.fullName,
      nisn: studentProfiles.nisn,
      nis: studentProfiles.nis,
      gender: studentProfiles.gender,
      status: studentProfiles.status,
      graduationYear: studentProfiles.graduationYear,
      createdAt: studentProfiles.createdAt,
      classId: studentProfiles.classId,
      className: classes.name,
    })
    .from(studentProfiles)
    .leftJoin(classes, eq(studentProfiles.classId, classes.id))
    .where(and(...conds))
    .orderBy(classes.name, studentProfiles.fullName);

  return fallbackRows.map((r) => ({ ...r, enrollmentStatus: "aktif" }));
}
