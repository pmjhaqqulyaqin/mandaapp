import { Router } from "express";
import { eq, desc, and, gte, lte, sql, ilike, or, ne, isNull } from "drizzle-orm";
import { db } from "../../db";
import {
  academicYears,
  bukuIndukFinalStatus,
  bukuIndukGrades,
  classes,
  educationHistory,
  mutationRecords,
  semesters,
  studentEnrollments,
  studentProfiles,
} from "../../db/schema";
import { requireStaff } from "../auth/middleware";
import { KomiteService } from "../komite/service";
import {
  getSystemActivePeriodKey,
  resolvePeriodByYearOrActive,
  upsertStudentEnrollmentForPeriod,
} from "../academic-periods/enrollmentSync";
import { AcademicPeriodError, AcademicPeriodService } from "../academic-periods/service";
import { mapStudentStatusToEnrollmentStatus } from "../../db/academicPeriodMigration";
import { inferTingkatAndJurusanFromClassName } from "../../db/kelasRombelMigration";
import { ClassMemberService } from "../classes/memberService";
import { ClassRombelValidationError, isStudentStatusMutatedOut } from "../classes/rombelHelpers";
import {
  DAPODIK_EXIT_REASON_OPTIONS,
  resolveExitReasonMetadata,
  resolveMutationPeriodForDate,
} from "./periodSync";
import {
  ensureEofficeSuratPindahNumber,
  generateSuratPindahBuffer,
  previewEofficeSuratPindahNumber,
} from "./suratPindahGenerator";
import {
  EMPLOYEE_MUTATION_REASON_OPTIONS,
  EmployeeMutationService,
} from "./employeeMutationService";

const router = Router();
router.use(requireStaff);

function validateMutationData(body: any, partial = false) {
  const validTypes = ["masuk", "keluar", "internal"];
  const validStatuses = ["aktif", "draft", "batal"];

  if (!partial && (!body.studentId || typeof body.studentId !== "string")) {
    throw new Error("studentId is required");
  }
  if (!partial && (!body.type || !validTypes.includes(body.type))) {
    throw new Error("type must be one of: masuk, keluar, internal");
  }
  if (body.type && !validTypes.includes(body.type)) {
    throw new Error("type must be one of: masuk, keluar, internal");
  }
  if (body.status && !validStatuses.includes(body.status)) {
    throw new Error("status must be one of: aktif, draft, batal");
  }

  return {
    ...(body.studentId && { studentId: body.studentId }),
    ...(body.type && { type: body.type }),
    ...(body.reasonCode !== undefined && { reasonCode: body.reasonCode }),
    ...(body.reason !== undefined && { reason: body.reason }),
    ...(body.fromSchool !== undefined && { fromSchool: body.fromSchool }),
    ...(body.toSchool !== undefined && { toSchool: body.toSchool }),
    ...(body.destinationAddress !== undefined && { destinationAddress: body.destinationAddress }),
    ...(body.destinationNpsn !== undefined && { destinationNpsn: body.destinationNpsn }),
    ...(body.emisMutationCode !== undefined && { emisMutationCode: body.emisMutationCode }),
    ...(body.fromClass !== undefined && { fromClass: body.fromClass }),
    ...(body.toClass !== undefined && { toClass: body.toClass }),
    ...(body.suratNumber !== undefined && { suratNumber: body.suratNumber }),
    ...(body.effectiveDate !== undefined && { effectiveDate: body.effectiveDate }),
    ...(body.status && { status: body.status }),
    ...(body.documentUrl !== undefined && { documentUrl: body.documentUrl }),
  };
}

async function resolveTargetPeriodFilter(query: any) {
  const includeAll = query.includeAll === "1" || query.includeAll === "true";
  if (includeAll) return null;

  const academicYearId =
    typeof query.academicYearId === "string" && query.academicYearId.trim()
      ? query.academicYearId.trim()
      : undefined;
  const semester =
    typeof query.semester === "string" && query.semester.trim()
      ? query.semester.trim()
      : undefined;

  if (academicYearId) {
    const resolved = await resolvePeriodByYearOrActive({ academicYearId, semester });
    if (resolved) return { academicYearId: resolved.academicYearId, semester: resolved.semester };
  }

  const active = await getSystemActivePeriodKey();
  if (!active) return null;
  return { academicYearId: active.academicYearId, semester: active.semester };
}

// GET /api/mutations/reason-codes - Standar alasan Dapodik/EMIS + preview E-Office SKet
router.get("/reason-codes", async (_req, res) => {
  try {
    const eofficePreview = await previewEofficeSuratPindahNumber();
    res.json({
      studentExitReasons: DAPODIK_EXIT_REASON_OPTIONS,
      employeeReasons: EMPLOYEE_MUTATION_REASON_OPTIONS,
      eofficePreview,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

function buildActiveMutationConds(periodFilter: { academicYearId: string; semester: string } | null) {
  const conds: any[] = [
    sql`COALESCE(${mutationRecords.status}, 'aktif') <> 'batal'`,
    isNull(mutationRecords.deletedAt),
  ];
  if (periodFilter) {
    conds.push(eq(mutationRecords.academicYearId, periodFilter.academicYearId));
    conds.push(sql`LOWER(TRIM(COALESCE(${mutationRecords.semester}, ''))) = ${periodFilter.semester.toLowerCase()}`);
  }
  return conds;
}

async function fetchEnrollmentExitFallbacks(
  periodFilter: { academicYearId: string; semester: string } | null,
  seenExitStudentIds: Set<string>
) {
  if (!periodFilter) return [];

  const enrollRows = await db
    .select({
      studentId: studentEnrollments.studentId,
      classId: studentEnrollments.classId,
      className: classes.name,
      enrollmentStatus: studentEnrollments.enrollmentStatus,
      isActive: studentEnrollments.isActive,
      tanggalKeluar: studentEnrollments.tanggalKeluar,
      transferReason: studentEnrollments.transferReason,
      fullName: studentProfiles.fullName,
      nis: studentProfiles.nis,
      nisn: studentProfiles.nisn,
      gender: studentProfiles.gender,
      religion: studentProfiles.agama,
      studentStatus: studentProfiles.status,
      updatedAt: studentProfiles.updatedAt,
    })
    .from(studentEnrollments)
    .innerJoin(studentProfiles, eq(studentEnrollments.studentId, studentProfiles.id))
    .leftJoin(classes, eq(studentEnrollments.classId, classes.id))
    .where(
      and(
        eq(studentEnrollments.academicYearId, periodFilter.academicYearId),
        sql`LOWER(TRIM(COALESCE(${studentEnrollments.semester}, ''))) = ${periodFilter.semester.toLowerCase()}`
      )
    );

  const activeEnrolledStudentIds = new Set(enrollRows.filter((e) => e.isActive).map((e) => e.studentId));
  const items: any[] = [];

  for (const e of enrollRows) {
    const es = String(e.enrollmentStatus || "").trim().toLowerCase();
    const isDepartedInEnrollment =
      es === "keluar" ||
      (es === "pindah" && !activeEnrolledStudentIds.has(e.studentId)) ||
      (!e.isActive && isStudentStatusMutatedOut(e.studentStatus) && !activeEnrolledStudentIds.has(e.studentId));
    if (!isDepartedInEnrollment) continue;
    if (seenExitStudentIds.has(e.studentId)) continue;
    seenExitStudentIds.add(e.studentId);

    const statusDisplay = isStudentStatusMutatedOut(e.studentStatus)
      ? e.studentStatus
      : es === "pindah"
        ? "Mutasi"
        : "Keluar";
    const effDate =
      e.tanggalKeluar ||
      (e.updatedAt ? new Date(e.updatedAt).toISOString().slice(0, 10) : null);

    items.push({
      id: `enroll-${e.studentId}`,
      mutationRecordId: null,
      studentId: e.studentId,
      fullName: e.fullName,
      nis: e.nis,
      nisn: e.nisn,
      gender: e.gender,
      religion: e.religion,
      type: "keluar",
      reasonCode: es === "pindah" ? "MUTASI" : "DIKELUARKAN_DO",
      status: statusDisplay,
      studentStatus: e.studentStatus,
      className: e.className || "-",
      fromClass: e.className || "-",
      toClass: "-",
      fromSchool: null,
      toSchool: null,
      reason: e.transferReason || `Status ${statusDisplay}`,
      suratNumber: null,
      effectiveDate: effDate,
      academicYearId: periodFilter.academicYearId,
      semester: periodFilter.semester,
    });
  }

  return items;
}

// GET /api/mutations - List mutasi scoped to Academic Year & Semester (soft-deleted excluded)
router.get("/", async (req, res) => {
  try {
    const { type, search, startDate, endDate } = req.query;
    const periodFilter = await resolveTargetPeriodFilter(req.query);

    const conditions = buildActiveMutationConds(periodFilter);

    if (type) {
      conditions.push(eq(mutationRecords.type, String(type)));
    }

    if (startDate) {
      conditions.push(gte(mutationRecords.effectiveDate, String(startDate)));
    }

    if (endDate) {
      conditions.push(lte(mutationRecords.effectiveDate, String(endDate)));
    }

    if (search) {
      const q = `%${search}%`;
      conditions.push(
        or(
          ilike(studentProfiles.fullName, q),
          ilike(studentProfiles.nisn, q),
          ilike(studentProfiles.nis, q)
        )
      );
    }

    const records = await db
      .select({
        id: mutationRecords.id,
        studentId: mutationRecords.studentId,
        type: mutationRecords.type,
        reasonCode: mutationRecords.reasonCode,
        reason: mutationRecords.reason,
        fromSchool: mutationRecords.fromSchool,
        toSchool: mutationRecords.toSchool,
        destinationAddress: mutationRecords.destinationAddress,
        destinationNpsn: mutationRecords.destinationNpsn,
        emisMutationCode: mutationRecords.emisMutationCode,
        fromClass: mutationRecords.fromClass,
        toClass: mutationRecords.toClass,
        suratNumber: mutationRecords.suratNumber,
        eofficeSuratKeluarId: mutationRecords.eofficeSuratKeluarId,
        effectiveDate: mutationRecords.effectiveDate,
        status: mutationRecords.status,
        academicYearId: mutationRecords.academicYearId,
        semester: mutationRecords.semester,
        createdAt: mutationRecords.createdAt,
        student: {
          id: studentProfiles.id,
          fullName: studentProfiles.fullName,
          nisn: studentProfiles.nisn,
          nis: studentProfiles.nis,
          className: studentProfiles.className,
          status: studentProfiles.status,
        },
      })
      .from(mutationRecords)
      .leftJoin(studentProfiles, eq(mutationRecords.studentId, studentProfiles.id))
      .where(and(...conditions))
      .orderBy(desc(mutationRecords.effectiveDate), desc(mutationRecords.createdAt));

    const reqType = type ? String(type).toLowerCase() : "";
    if (!reqType || reqType === "keluar") {
      const seenExit = new Set(records.filter((r) => r.type === "keluar").map((r) => r.studentId));
      const fallbacks = await fetchEnrollmentExitFallbacks(periodFilter, seenExit);
      const qSearch = search ? String(search).trim().toLowerCase() : "";
      for (const fb of fallbacks) {
        if (startDate && fb.effectiveDate && fb.effectiveDate < String(startDate)) continue;
        if (endDate && fb.effectiveDate && fb.effectiveDate > String(endDate)) continue;
        if (qSearch) {
          const matchesSearch =
            String(fb.fullName || "").toLowerCase().includes(qSearch) ||
            String(fb.nisn || "").toLowerCase().includes(qSearch) ||
            String(fb.nis || "").toLowerCase().includes(qSearch);
          if (!matchesSearch) continue;
        }
        records.push({
          id: fb.id,
          studentId: fb.studentId,
          type: "keluar",
          reasonCode: fb.reasonCode,
          reason: fb.reason,
          fromSchool: null,
          toSchool: null,
          destinationAddress: null,
          destinationNpsn: null,
          emisMutationCode: null,
          fromClass: fb.fromClass,
          toClass: null,
          suratNumber: null,
          eofficeSuratKeluarId: null,
          effectiveDate: fb.effectiveDate,
          status: "aktif",
          academicYearId: fb.academicYearId,
          semester: fb.semester,
          createdAt: null,
          student: {
            id: fb.studentId,
            fullName: fb.fullName,
            nisn: fb.nisn,
            nis: fb.nis,
            className: fb.fromClass,
            status: fb.studentStatus,
          },
        } as any);
      }
    }

    res.json(records);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/mutations/directory - Period-scoped mutated students list (supports both active & archive semesters)
router.get("/directory", async (req, res) => {
  try {
    const periodFilter = await resolveTargetPeriodFilter(req.query);
    const typeFilter = typeof req.query.type === "string" ? req.query.type.trim().toLowerCase() : "all";
    const search = typeof req.query.search === "string" ? req.query.search.trim().toLowerCase() : "";

    if (!periodFilter) {
      return res.json([]);
    }

    const recordConds = buildActiveMutationConds(periodFilter);
    if (typeFilter && typeFilter !== "all") {
      recordConds.push(eq(mutationRecords.type, typeFilter));
    }

    const recRows = await db
      .select({
        recordId: mutationRecords.id,
        studentId: mutationRecords.studentId,
        type: mutationRecords.type,
        reasonCode: mutationRecords.reasonCode,
        reason: mutationRecords.reason,
        fromSchool: mutationRecords.fromSchool,
        toSchool: mutationRecords.toSchool,
        destinationAddress: mutationRecords.destinationAddress,
        destinationNpsn: mutationRecords.destinationNpsn,
        emisMutationCode: mutationRecords.emisMutationCode,
        fromClass: mutationRecords.fromClass,
        toClass: mutationRecords.toClass,
        suratNumber: mutationRecords.suratNumber,
        eofficeSuratKeluarId: mutationRecords.eofficeSuratKeluarId,
        effectiveDate: mutationRecords.effectiveDate,
        recordStatus: mutationRecords.status,
        createdAt: mutationRecords.createdAt,
        fullName: studentProfiles.fullName,
        nis: studentProfiles.nis,
        nisn: studentProfiles.nisn,
        gender: studentProfiles.gender,
        religion: studentProfiles.agama,
        studentStatus: studentProfiles.status,
        profileClassName: studentProfiles.className,
      })
      .from(mutationRecords)
      .innerJoin(studentProfiles, eq(mutationRecords.studentId, studentProfiles.id))
      .where(and(...recordConds))
      .orderBy(desc(mutationRecords.effectiveDate), desc(mutationRecords.createdAt));

    const seenKeys = new Set<string>();
    const seenExitStudentIds = new Set<string>();
    const items: any[] = [];

    for (const r of recRows) {
      const dedupeKey = `${r.studentId}::${r.type}`;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);
      if (r.type === "keluar") seenExitStudentIds.add(r.studentId);

      const statusDisplay =
        r.type === "keluar"
          ? isStudentStatusMutatedOut(r.studentStatus)
            ? r.studentStatus
            : "Keluar"
          : r.type === "masuk"
            ? "Mutasi Masuk"
            : "Pindah Rombel";

      items.push({
        id: r.recordId,
        mutationRecordId: r.recordId,
        studentId: r.studentId,
        fullName: r.fullName,
        nis: r.nis,
        nisn: r.nisn,
        gender: r.gender,
        religion: r.religion,
        type: r.type,
        reasonCode: r.reasonCode,
        status: statusDisplay,
        studentStatus: r.studentStatus,
        className: r.fromClass || r.toClass || r.profileClassName || "-",
        fromClass: r.fromClass || r.profileClassName || "-",
        toClass: r.toClass || "-",
        fromSchool: r.fromSchool || null,
        toSchool: r.toSchool || null,
        destinationAddress: r.destinationAddress || null,
        destinationNpsn: r.destinationNpsn || null,
        emisMutationCode: r.emisMutationCode || null,
        reason: r.reason || null,
        suratNumber: r.suratNumber || null,
        eofficeSuratKeluarId: r.eofficeSuratKeluarId || null,
        effectiveDate: r.effectiveDate || null,
        academicYearId: periodFilter.academicYearId,
        semester: periodFilter.semester,
      });
    }

    if (typeFilter === "all" || typeFilter === "keluar") {
      const fallbackItems = await fetchEnrollmentExitFallbacks(periodFilter, seenExitStudentIds);
      for (const fb of fallbackItems) {
        items.push(fb);
      }
    }

    const filtered = search
      ? items.filter(
          (it) =>
            String(it.fullName || "").toLowerCase().includes(search) ||
            String(it.nis || "").toLowerCase().includes(search) ||
            String(it.nisn || "").toLowerCase().includes(search) ||
            String(it.className || "").toLowerCase().includes(search)
        )
      : items;

    res.json(filtered);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/mutations/stats - Dashboard stats scoped by Academic Year & Semester
router.get("/stats", async (req, res) => {
  try {
    const periodFilter = await resolveTargetPeriodFilter(req.query);
    const baseConds = buildActiveMutationConds(periodFilter);

    const [rows, semMeta] = await Promise.all([
      db
        .select({
          studentId: mutationRecords.studentId,
          type: mutationRecords.type,
          effectiveDate: mutationRecords.effectiveDate,
        })
        .from(mutationRecords)
        .where(and(...baseConds)),
      periodFilter
        ? db
            .select({
              isActive: semesters.isActive,
              tanggalMulai: semesters.tanggalMulai,
              tanggalSelesai: semesters.tanggalSelesai,
            })
            .from(semesters)
            .where(
              and(
                eq(semesters.academicYearId, periodFilter.academicYearId),
                sql`LOWER(TRIM(${semesters.semester})) = ${periodFilter.semester.toLowerCase()}`
              )
            )
            .limit(1)
        : Promise.resolve([]),
    ]);

    const seenExit = new Set(rows.filter((r) => r.type === "keluar").map((r) => r.studentId));
    const fallbackExits = await fetchEnrollmentExitFallbacks(periodFilter, seenExit);

    const allEvents = [
      ...rows.map((r) => ({ type: r.type, effectiveDate: r.effectiveDate ? String(r.effectiveDate).slice(0, 10) : "" })),
      ...fallbackExits.map((fb) => ({ type: "keluar", effectiveDate: fb.effectiveDate ? String(fb.effectiveDate).slice(0, 10) : "" })),
    ];

    let totalMasuk = 0;
    let totalKeluar = 0;
    let totalInternal = 0;
    for (const ev of allEvents) {
      if (ev.type === "masuk") totalMasuk++;
      else if (ev.type === "keluar") totalKeluar++;
      else if (ev.type === "internal") totalInternal++;
    }

    const witaToday = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Makassar",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
    const currentMonthKey = witaToday.slice(0, 7);

    const semRow = semMeta[0];
    let targetMonthKey = currentMonthKey;
    if (semRow && !semRow.isActive) {
      const latestEventDate = allEvents
        .map((e) => e.effectiveDate)
        .filter(Boolean)
        .sort()
        .pop();
      if (semRow.tanggalMulai && semRow.tanggalSelesai && witaToday >= semRow.tanggalMulai && witaToday <= semRow.tanggalSelesai) {
        targetMonthKey = currentMonthKey;
      } else if (latestEventDate) {
        targetMonthKey = latestEventDate.slice(0, 7);
      } else if (semRow.tanggalSelesai) {
        targetMonthKey = String(semRow.tanggalSelesai).slice(0, 7);
      }
    }

    const totalBulanIni = allEvents.filter((e) => e.effectiveDate.slice(0, 7) === targetMonthKey).length;

    res.json({
      totalMasuk,
      totalKeluar,
      totalInternal,
      totalBulanIni,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/mutations/recent - 10 recent activities scoped by Academic Year & Semester
router.get("/recent", async (req, res) => {
  try {
    const periodFilter = await resolveTargetPeriodFilter(req.query);
    const conds = buildActiveMutationConds(periodFilter);

    const records = await db
      .select({
        id: mutationRecords.id,
        studentId: mutationRecords.studentId,
        type: mutationRecords.type,
        reasonCode: mutationRecords.reasonCode,
        effectiveDate: mutationRecords.effectiveDate,
        status: mutationRecords.status,
        student: {
          id: studentProfiles.id,
          fullName: studentProfiles.fullName,
          nisn: studentProfiles.nisn,
        },
      })
      .from(mutationRecords)
      .leftJoin(studentProfiles, eq(mutationRecords.studentId, studentProfiles.id))
      .where(and(...conds))
      .orderBy(desc(mutationRecords.effectiveDate), desc(mutationRecords.createdAt))
      .limit(10);

    if (records.length < 10) {
      const seenExit = new Set(records.filter((r) => r.type === "keluar").map((r) => r.studentId));
      const fallbacks = await fetchEnrollmentExitFallbacks(periodFilter, seenExit);
      for (const fb of fallbacks) {
        if (records.length >= 10) break;
        records.push({
          id: fb.id,
          studentId: fb.studentId,
          type: "keluar",
          reasonCode: fb.reasonCode,
          effectiveDate: fb.effectiveDate,
          status: "aktif",
          student: {
            id: fb.studentId,
            fullName: fb.fullName,
            nisn: fb.nisn,
          },
        } as any);
      }
    }

    res.json(records);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/mutations/masuk-baru - Create brand-new transfer student + rombel quota check + optional conversion grades
router.post("/masuk-baru", async (req, res) => {
  try {
    const userId = req.authUser?.id || null;
    const {
      fullName,
      nisn,
      nik,
      nis,
      gender,
      agama,
      birthPlace,
      birthDate,
      address,
      fromSchool,
      fromClass,
      destinationNpsn,
      emisMutationCode,
      targetClassId,
      effectiveDate,
      suratNumber,
      reason,
      academicYearId,
      semester,
      conversionGrades,
    } = req.body || {};

    if (!fullName?.trim()) throw new Error("Nama lengkap siswa pindahan wajib diisi.");
    if (!nisn || !/^\d{10}$/.test(String(nisn).trim())) {
      throw new Error("NISN wajib diisi tepat 10 digit angka.");
    }
    if (!targetClassId) {
      throw new Error("Rombel tujuan wajib dipilih.");
    }

    const targetPeriod = await resolveMutationPeriodForDate({
      academicYearId: academicYearId || null,
      semester: semester || null,
      effectiveDate: effectiveDate || null,
    });
    if (!targetPeriod) throw new Error("Periode akademik aktif belum ditetapkan.");

    await AcademicPeriodService.assertSemesterUnlocked({
      academicYearId: targetPeriod.academicYearId,
      semester: targetPeriod.semester,
    });

    const cleanNisn = String(nisn).trim();
    const [existingStu] = await db
      .select({ id: studentProfiles.id, fullName: studentProfiles.fullName })
      .from(studentProfiles)
      .where(eq(studentProfiles.nisn, cleanNisn))
      .limit(1);

    let studentId = existingStu?.id || null;
    const effDate = (effectiveDate || new Date().toISOString().slice(0, 10)).slice(0, 10);

    if (!studentId) {
      const [created] = await db
        .insert(studentProfiles)
        .values({
          fullName: String(fullName).trim(),
          nisn: cleanNisn,
          nik: nik ? String(nik).trim() : null,
          nis: nis ? String(nis).trim() : null,
          gender: gender || null,
          agama: agama || null,
          birthPlace: birthPlace ? String(birthPlace).trim() : null,
          birthDate: birthDate || null,
          address: address ? String(address).trim() : null,
          status: "Aktif",
          entryAcademicYearId: targetPeriod.academicYearId,
          createdSource: "mutasi_masuk",
        })
        .returning();
      studentId = created.id;
    }

    const [dstCls] = await db
      .select({ id: classes.id, name: classes.name })
      .from(classes)
      .where(eq(classes.id, targetClassId))
      .limit(1);
    if (!dstCls) throw new Error("Rombel tujuan tidak ditemukan.");

    // Enforces Permendikbudristek 47/2023 hard quota check (<= 36 / kapasitas) & creates period enrollment
    await ClassMemberService.assignMembers(targetClassId, {
      studentIds: [studentId],
      academicYearId: targetPeriod.academicYearId,
      semester: targetPeriod.semester,
      transferExisting: true,
      effectiveDate: effDate,
      reason: reason || `Mutasi masuk dari ${fromSchool || "sekolah asal"}`,
    });

    // Save educationHistory transfer fields
    await db.insert(educationHistory).values({
      studentId,
      previousSchoolName: fromSchool || null,
      transferFromSchool: fromSchool || null,
      transferFromClass: fromClass || null,
      transferAcceptDate: effDate,
    });

    // Save optional conversion grades to Buku Induk
    if (Array.isArray(conversionGrades) && conversionGrades.length > 0) {
      const [ayRow] = await db
        .select({ tahunAjaran: academicYears.tahunAjaran })
        .from(academicYears)
        .where(eq(academicYears.id, targetPeriod.academicYearId))
        .limit(1);
      const validGrades = conversionGrades
        .filter((g: any) => g?.subjectName && g?.semester && String(g?.score ?? "").trim() !== "")
        .map((g: any) => ({
          studentId: studentId!,
          subjectName: String(g.subjectName).trim(),
          semester: Number(g.semester),
          academicYear: g.academicYear || ayRow?.tahunAjaran || null,
          classLevel: g.classLevel || null,
          score: String(g.score).trim(),
        }));
      if (validGrades.length > 0) {
        await db.insert(bukuIndukGrades).values(validGrades);
      }
    }

    const [mutRecord] = await db
      .insert(mutationRecords)
      .values({
        studentId,
        type: "masuk",
        reasonCode: "MASUK_PINDAHAN",
        fromSchool: fromSchool || null,
        fromClass: fromClass || null,
        toClass: dstCls.name,
        destinationNpsn: destinationNpsn || null,
        emisMutationCode: emisMutationCode || null,
        suratNumber: suratNumber || null,
        effectiveDate: effDate,
        reason: reason || "Mutasi masuk dari sekolah lain",
        status: "aktif",
        academicYearId: targetPeriod.academicYearId,
        semester: targetPeriod.semester,
        createdBy: userId,
      })
      .returning();

    res.status(201).json({
      record: mutRecord,
      studentId,
      assignedClassName: dstCls.name,
      conversionGradesCount: Array.isArray(conversionGrades) ? conversionGrades.length : 0,
    });
  } catch (error: any) {
    const status =
      error instanceof AcademicPeriodError
        ? error.statusCode
        : error instanceof ClassRombelValidationError
          ? error.statusCode
          : 400;
    res.status(status).json({ error: error.message });
  }
});

// ─── Mutasi Pegawai GTK Sub-Router (/api/mutations/employees/*) ─────────────
router.get("/employees", async (req, res) => {
  try {
    const includeAll = req.query.includeAll === "1" || req.query.includeAll === "true";
    const rows = await EmployeeMutationService.list({
      academicYearId: req.query.academicYearId as string | undefined,
      semester: req.query.semester as string | undefined,
      includeAll,
      type: req.query.type as string | undefined,
      search: req.query.search as string | undefined,
    });
    res.json(rows);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.get("/employees/:employeeId/active-duties", async (req, res) => {
  try {
    const duties = await EmployeeMutationService.getActiveDuties(req.params.employeeId);
    res.json(duties);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post("/employees/masuk", async (req, res) => {
  try {
    const record = await EmployeeMutationService.createMutasiMasuk(req.body, req.authUser?.id);
    res.status(201).json(record);
  } catch (error: any) {
    const status = error instanceof AcademicPeriodError ? error.statusCode : error?.statusCode || 400;
    res.status(status).json({ error: error.message });
  }
});

router.post("/employees/keluar", async (req, res) => {
  try {
    const result = await EmployeeMutationService.createMutasiKeluarOrJabatan(req.body, req.authUser?.id);
    res.status(201).json(result);
  } catch (error: any) {
    const status = error instanceof AcademicPeriodError ? error.statusCode : error?.statusCode || 400;
    if (error?.code === "ACTIVE_DUTIES_EXIST") {
      return res.status(409).json({
        error: error.message,
        code: error.code,
        duties: error.duties,
      });
    }
    res.status(status).json({ error: error.message });
  }
});

router.delete("/employees/:id", async (req, res) => {
  try {
    const cancelled = await EmployeeMutationService.softCancel(req.params.id);
    res.json({ message: "Mutasi pegawai dibatalkan (soft-cancel)", record: cancelled });
  } catch (error: any) {
    const status = error instanceof AcademicPeriodError ? error.statusCode : 400;
    res.status(status).json({ error: error.message });
  }
});

// GET /api/mutations/:id/surat-pindah?format=pdf|docx - Surat Keterangan Pindah (PMA 12/2026 + Auto E-Office SKet)
router.get("/:id/surat-pindah", async (req, res) => {
  try {
    const format = String(req.query.format || "pdf").toLowerCase() === "docx" ? "docx" : "pdf";
    const result = await generateSuratPindahBuffer({
      mutationId: req.params.id,
      format,
      actorUserId: req.authUser?.id || "",
    });
    if (req.query.dryRun === "1" || req.query.dryRun === "true") {
      return res.json({
        ok: true,
        filename: result.filename,
        nomorSurat: result.nomorSurat,
      });
    }
    res.setHeader("Content-Type", result.mimeType);
    res.setHeader("Content-Length", result.buffer.length.toString());
    res.setHeader("Content-Disposition", `attachment; filename="${result.filename}"`);
    res.setHeader("X-Surat-Number", result.nomorSurat);
    res.end(result.buffer);
  } catch (error: any) {
    res.status(400).json({ error: error.message || "Gagal membuat Surat Keterangan Pindah." });
  }
});

// POST /api/mutations
router.post("/", async (req, res) => {
  try {
    const data = validateMutationData(req.body);
    const userId = req.authUser?.id || null;

    const targetPeriod = await resolveMutationPeriodForDate({
      academicYearId: req.body.academicYearId || null,
      semester: req.body.semester || null,
      effectiveDate: data.effectiveDate || null,
    });
    if (!targetPeriod) {
      return res.status(400).json({ error: "Periode akademik aktif belum ditetapkan." });
    }

    await AcademicPeriodService.assertSemesterUnlocked({
      academicYearId: targetPeriod.academicYearId,
      semester: targetPeriod.semester,
    });

    const systemActive = await getSystemActivePeriodKey();
    const isTargetSystemActive =
      Boolean(systemActive) &&
      systemActive!.academicYearId === targetPeriod.academicYearId &&
      systemActive!.semester === targetPeriod.semester;

    // Internal class transfer: validate same grade level & quota BEFORE inserting mutation record, plus Rapor carry-over
    let resolvedInternalFromClassId: string | null = null;
    let resolvedInternalTargetClassId: string | null = req.body.toClassId || null;
    if (data.type === "internal") {
      const [stu] = await db
        .select({ classId: studentProfiles.classId, className: studentProfiles.className })
        .from(studentProfiles)
        .where(eq(studentProfiles.id, data.studentId))
        .limit(1);
      resolvedInternalFromClassId = stu?.classId || null;

      if (!resolvedInternalTargetClassId && data.toClass) {
        const [dstCls] = await db
          .select({ id: classes.id, name: classes.name })
          .from(classes)
          .where(sql`LOWER(TRIM(${classes.name})) = ${String(data.toClass).trim().toLowerCase()}`)
          .limit(1);
        resolvedInternalTargetClassId = dstCls?.id || null;
      }

      if (resolvedInternalFromClassId && resolvedInternalTargetClassId) {
        const [srcClsRow, dstClsRow] = await Promise.all([
          db.select({ name: classes.name }).from(classes).where(eq(classes.id, resolvedInternalFromClassId)).limit(1),
          db.select({ name: classes.name }).from(classes).where(eq(classes.id, resolvedInternalTargetClassId)).limit(1),
        ]);
        const srcMeta = inferTingkatAndJurusanFromClassName(srcClsRow[0]?.name || stu?.className);
        const dstMeta = inferTingkatAndJurusanFromClassName(dstClsRow[0]?.name || data.toClass);
        if (
          srcMeta.tingkatKode &&
          dstMeta.tingkatKode &&
          srcMeta.tingkatKode !== dstMeta.tingkatKode &&
          !req.body.confirmDifferentLevel
        ) {
          return res.status(400).json({
            error: `Mutasi internal pindah rombel semestinya pada tingkat yang sama (${srcMeta.tingkatKode}). Rombel tujuan berlokasi di tingkat ${dstMeta.tingkatKode}.`,
            code: "DIFFERENT_GRADE_LEVEL",
          });
        }
      }

      if (resolvedInternalTargetClassId) {
        await ClassMemberService.transferMembers(resolvedInternalFromClassId || "", {
          studentIds: [data.studentId],
          targetClassId: resolvedInternalTargetClassId,
          effectiveDate: data.effectiveDate,
          reason: data.reason,
          suratNumber: data.suratNumber,
          academicYearId: targetPeriod.academicYearId,
          semester: targetPeriod.semester,
          userId,
          skipMutationRecord: true,
        });
      }
    }

    let exitMeta: ReturnType<typeof resolveExitReasonMetadata> | null = null;
    if (data.type === "keluar") {
      exitMeta = resolveExitReasonMetadata({
        reasonCode: req.body.reasonCode || data.reasonCode,
        keluarStatus: req.body.keluarStatus,
        reasonText: data.reason,
      });
    }

    const reasonCodeToSave =
      data.type === "masuk"
        ? "MASUK_PINDAHAN"
        : data.type === "internal"
          ? "PINDAH_ROMBEL"
          : exitMeta?.reasonCode || "MUTASI";

    const [inserted] = await db
      .insert(mutationRecords)
      .values({
        ...data,
        reasonCode: reasonCodeToSave,
        academicYearId: targetPeriod.academicYearId,
        semester: targetPeriod.semester,
        createdBy: userId,
      })
      .returning();

    let finalRecord = inserted;

    if (data.type === "keluar" && exitMeta) {
      const [stuRow] = await db
        .select({
          classId: studentProfiles.classId,
          className: studentProfiles.className,
          fullName: studentProfiles.fullName,
          nisn: studentProfiles.nisn,
        })
        .from(studentProfiles)
        .where(eq(studentProfiles.id, data.studentId))
        .limit(1);

      // Wajib otomatis integrasi nomor surat E-Office (SKet / KKA Kesiswaan) untuk mutasi keluar
      if (exitMeta.requiresSuratPindah && userId) {
        const ensured = await ensureEofficeSuratPindahNumber({
          mutationRecordId: inserted.id,
          student: {
            fullName: stuRow?.fullName,
            nisn: stuRow?.nisn,
            className: data.fromClass || stuRow?.className,
          },
          toSchool: data.toSchool,
          userId,
        }).catch(() => ({ nomorSurat: null, eofficeSuratKeluarId: null }));
        if (ensured.nomorSurat) {
          finalRecord = {
            ...finalRecord,
            suratNumber: ensured.nomorSurat,
            eofficeSuratKeluarId: ensured.eofficeSuratKeluarId,
          };
        }
      }

      if (isTargetSystemActive) {
        await db
          .update(studentProfiles)
          .set({ status: exitMeta.studentStatus, updatedAt: new Date() })
          .where(eq(studentProfiles.id, data.studentId));
      }

      const effDate = (data.effectiveDate || new Date().toISOString().slice(0, 10)).slice(0, 10);
      await upsertStudentEnrollmentForPeriod({
        studentId: data.studentId,
        classId: stuRow?.classId ?? null,
        academicYearId: targetPeriod.academicYearId,
        semester: targetPeriod.semester,
        enrollmentStatus: mapStudentStatusToEnrollmentStatus(exitMeta.studentStatus),
        tanggalKeluar: effDate,
        transferReason: data.reason || `${exitMeta.label}`,
      }).catch(() => {});

      // Sync Buku Induk status akhir cleanly
      await db.delete(bukuIndukFinalStatus).where(eq(bukuIndukFinalStatus.studentId, data.studentId)).catch(() => {});
      await db
        .insert(bukuIndukFinalStatus)
        .values({
          studentId: data.studentId,
          statusType: exitMeta.requiresSuratPindah ? "Pindah" : "Keluar",
          leaveClass: data.fromClass || stuRow?.className || null,
          destinationSchool: data.toSchool || null,
          leaveReason: data.reason || exitMeta.label,
          leaveDate: effDate,
        })
        .catch(() => {});

      await KomiteService.deactivateBillsOnStudentMutation(
        data.studentId,
        `Mutasi keluar (${effDate}): ${data.reason || exitMeta.label}`
      ).catch(() => {});
    } else if (data.type === "masuk") {
      let targetClassId: string | null = req.body.toClassId || null;
      if (!targetClassId && data.toClass) {
        const [dstCls] = await db
          .select({ id: classes.id })
          .from(classes)
          .where(sql`LOWER(TRIM(${classes.name})) = ${String(data.toClass).trim().toLowerCase()}`)
          .limit(1);
        targetClassId = dstCls?.id || null;
      }

      if (targetClassId) {
        await ClassMemberService.assignMembers(targetClassId, {
          studentIds: [data.studentId],
          academicYearId: targetPeriod.academicYearId,
          semester: targetPeriod.semester,
          transferExisting: true,
          effectiveDate: data.effectiveDate,
          reason: data.reason || "Mutasi masuk",
        });
      } else {
        const [stuRow] = await db
          .select({ classId: studentProfiles.classId })
          .from(studentProfiles)
          .where(eq(studentProfiles.id, data.studentId))
          .limit(1);
        if (isTargetSystemActive) {
          await db
            .update(studentProfiles)
            .set({ status: "Aktif", updatedAt: new Date() })
            .where(eq(studentProfiles.id, data.studentId));
        }
        if (stuRow?.classId) {
          await upsertStudentEnrollmentForPeriod({
            studentId: data.studentId,
            classId: stuRow.classId,
            academicYearId: targetPeriod.academicYearId,
            semester: targetPeriod.semester,
            enrollmentStatus: "aktif",
            tanggalMasuk: data.effectiveDate || new Date().toISOString().slice(0, 10),
          }).catch(() => {});
        }
      }

      if (Array.isArray(req.body.conversionGrades) && req.body.conversionGrades.length > 0) {
        const validGrades = req.body.conversionGrades
          .filter((g: any) => g?.subjectName && g?.semester && String(g?.score ?? "").trim() !== "")
          .map((g: any) => ({
            studentId: data.studentId,
            subjectName: String(g.subjectName).trim(),
            semester: Number(g.semester),
            academicYear: g.academicYear || null,
            classLevel: g.classLevel || null,
            score: String(g.score).trim(),
          }));
        if (validGrades.length > 0) {
          await db.insert(bukuIndukGrades).values(validGrades).catch(() => {});
        }
      }
    }

    res.status(201).json(finalRecord);
  } catch (error: any) {
    const status =
      error instanceof AcademicPeriodError
        ? error.statusCode
        : error instanceof ClassRombelValidationError
          ? error.statusCode
          : 400;
    res.status(status).json({ error: error.message });
  }
});

// PUT /api/mutations/:id
router.put("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const [existing] = await db
      .select({
        academicYearId: mutationRecords.academicYearId,
        semester: mutationRecords.semester,
      })
      .from(mutationRecords)
      .where(eq(mutationRecords.id, id))
      .limit(1);
    if (!existing) return res.status(404).json({ error: "Record not found" });
    if (existing.academicYearId && existing.semester) {
      await AcademicPeriodService.assertSemesterUnlocked({
        academicYearId: existing.academicYearId,
        semester: existing.semester,
      });
    }

    const data = validateMutationData(req.body, true);

    const [record] = await db
      .update(mutationRecords)
      .set({
        ...data,
        updatedAt: sql`now()`,
      })
      .where(eq(mutationRecords.id, id))
      .returning();

    res.json(record);
  } catch (error: any) {
    const status = error instanceof AcademicPeriodError ? error.statusCode : 400;
    res.status(status).json({ error: error.message });
  }
});

// DELETE /api/mutations/:id - Anti Hard-Delete: Soft-Cancel & safe reactivation on active period
router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const [existing] = await db
      .select()
      .from(mutationRecords)
      .where(eq(mutationRecords.id, id))
      .limit(1);
    if (!existing) return res.status(404).json({ error: "Record not found" });
    if (existing.academicYearId && existing.semester) {
      await AcademicPeriodService.assertSemesterUnlocked({
        academicYearId: existing.academicYearId,
        semester: existing.semester,
      });
    }

    const [cancelled] = await db
      .update(mutationRecords)
      .set({ status: "batal", deletedAt: new Date(), updatedAt: new Date() })
      .where(eq(mutationRecords.id, id))
      .returning();

    const active = await getSystemActivePeriodKey();
    const isCurrentActive =
      Boolean(active) &&
      existing.academicYearId === active!.academicYearId &&
      existing.semester === active!.semester;

    if (isCurrentActive && existing.type === "keluar") {
      const [stu] = await db
        .select({ classId: studentProfiles.classId })
        .from(studentProfiles)
        .where(eq(studentProfiles.id, existing.studentId))
        .limit(1);
      await db
        .update(studentProfiles)
        .set({ status: "Aktif", updatedAt: new Date() })
        .where(eq(studentProfiles.id, existing.studentId));
      await upsertStudentEnrollmentForPeriod({
        studentId: existing.studentId,
        classId: stu?.classId ?? null,
        academicYearId: existing.academicYearId!,
        semester: existing.semester!,
        enrollmentStatus: "aktif",
      }).catch(() => {});
    }

    res.json({ message: "Catatan mutasi dibatalkan (soft-cancel)", record: cancelled });
  } catch (error: any) {
    const status = error instanceof AcademicPeriodError ? error.statusCode : 500;
    res.status(status).json({ error: error.message });
  }
});

export default router;
