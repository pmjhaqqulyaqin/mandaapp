import { Router } from "express";
import { eq, desc, and, gte, lte, sql, ilike, or, ne, inArray } from "drizzle-orm";
import { db } from "../../db";
import { classes, mutationRecords, studentEnrollments, studentProfiles } from "../../db/schema";
import { requireStaff } from "../auth/middleware";
import { KomiteService } from "../komite/service";
import {
  getSystemActivePeriodKey,
  normalizeSemesterKey,
  resolvePeriodByYearOrActive,
  upsertStudentEnrollmentForPeriod,
} from "../academic-periods/enrollmentSync";
import { AcademicPeriodError, AcademicPeriodService } from "../academic-periods/service";
import { mapStudentStatusToEnrollmentStatus } from "../../db/academicPeriodMigration";
import { ClassMemberService } from "../classes/memberService";
import { isStudentStatusMutatedOut } from "../classes/rombelHelpers";
import { resolveMutationPeriodForDate } from "./periodSync";

const router = Router();
router.use(requireStaff);

// Manual validation helper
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
    ...(body.reason !== undefined && { reason: body.reason }),
    ...(body.fromSchool !== undefined && { fromSchool: body.fromSchool }),
    ...(body.toSchool !== undefined && { toSchool: body.toSchool }),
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

  const academicYearId = typeof query.academicYearId === "string" && query.academicYearId.trim()
    ? query.academicYearId.trim()
    : undefined;
  const semester = typeof query.semester === "string" && query.semester.trim()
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

// GET /api/mutations - List mutasi scoped to Academic Year & Semester
router.get("/", async (req, res) => {
  try {
    const { type, search, startDate, endDate } = req.query;
    const periodFilter = await resolveTargetPeriodFilter(req.query);

    const conditions: any[] = [ne(mutationRecords.status, "batal")];

    if (periodFilter) {
      conditions.push(eq(mutationRecords.academicYearId, periodFilter.academicYearId));
      conditions.push(eq(mutationRecords.semester, periodFilter.semester));
    }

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
        reason: mutationRecords.reason,
        fromSchool: mutationRecords.fromSchool,
        toSchool: mutationRecords.toSchool,
        fromClass: mutationRecords.fromClass,
        toClass: mutationRecords.toClass,
        suratNumber: mutationRecords.suratNumber,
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

    res.json(records);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/mutations/directory - Period-scoped mutated students list (Menu Data Mutasi -> Daftar Siswa)
router.get("/directory", async (req, res) => {
  try {
    const periodFilter = await resolveTargetPeriodFilter(req.query);
    const typeFilter = typeof req.query.type === "string" ? req.query.type.trim().toLowerCase() : "all";
    const search = typeof req.query.search === "string" ? req.query.search.trim().toLowerCase() : "";

    if (!periodFilter) {
      return res.json([]);
    }

    const activeSys = await getSystemActivePeriodKey();
    const isSystemActive =
      !activeSys ||
      (periodFilter.academicYearId === activeSys.academicYearId && periodFilter.semester === activeSys.semester);

    const recordConds: any[] = [
      ne(mutationRecords.status, "batal"),
      eq(mutationRecords.academicYearId, periodFilter.academicYearId),
      eq(mutationRecords.semester, periodFilter.semester),
    ];
    if (typeFilter && typeFilter !== "all") {
      recordConds.push(eq(mutationRecords.type, typeFilter));
    }

    const [recRows, enrollRows] = await Promise.all([
      db
        .select({
          recordId: mutationRecords.id,
          studentId: mutationRecords.studentId,
          type: mutationRecords.type,
          reason: mutationRecords.reason,
          fromSchool: mutationRecords.fromSchool,
          toSchool: mutationRecords.toSchool,
          fromClass: mutationRecords.fromClass,
          toClass: mutationRecords.toClass,
          suratNumber: mutationRecords.suratNumber,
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
        .orderBy(desc(mutationRecords.effectiveDate), desc(mutationRecords.createdAt)),
      db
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
          createdSource: studentProfiles.createdSource,
        })
        .from(studentEnrollments)
        .innerJoin(studentProfiles, eq(studentEnrollments.studentId, studentProfiles.id))
        .leftJoin(classes, eq(studentEnrollments.classId, classes.id))
        .where(
          and(
            eq(studentEnrollments.academicYearId, periodFilter.academicYearId),
            eq(studentEnrollments.semester, periodFilter.semester)
          )
        ),
    ]);

    const seenKeys = new Set<string>();
    const items: any[] = [];

    for (const r of recRows) {
      const dedupeKey = `${r.studentId}::${r.type}`;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);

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
        studentId: r.studentId,
        fullName: r.fullName,
        nis: r.nis,
        nisn: r.nisn,
        gender: r.gender,
        religion: r.religion,
        type: r.type,
        status: statusDisplay,
        studentStatus: r.studentStatus,
        className: r.fromClass || r.toClass || r.profileClassName || "-",
        fromClass: r.fromClass || r.profileClassName || "-",
        toClass: r.toClass || "-",
        fromSchool: r.fromSchool || null,
        toSchool: r.toSchool || null,
        reason: r.reason || null,
        suratNumber: r.suratNumber || null,
        effectiveDate: r.effectiveDate || null,
        academicYearId: periodFilter.academicYearId,
        semester: periodFilter.semester,
      });
    }

    // Track students who have an active enrollment in this period (to tell intra-semester class transfers apart from leaving)
    const activeEnrolledStudentIds = new Set(enrollRows.filter((e) => e.isActive).map((e) => e.studentId));

    if (typeFilter === "all" || typeFilter === "keluar") {
      for (const e of enrollRows) {
        const es = String(e.enrollmentStatus || "").toLowerCase();
        const isUnrecDeparted =
          es === "keluar" ||
          (es === "pindah" && !activeEnrolledStudentIds.has(e.studentId)) ||
          (isSystemActive && isStudentStatusMutatedOut(e.studentStatus) && !(String(e.studentStatus || "").toLowerCase() === "mutasi" && e.createdSource === "nis_module" && !e.classId));
        if (!isUnrecDeparted) continue;

        const dedupeKey = `${e.studentId}::keluar`;
        if (seenKeys.has(dedupeKey)) continue;
        seenKeys.add(dedupeKey);

        const statusDisplay = isStudentStatusMutatedOut(e.studentStatus) ? e.studentStatus : es === "pindah" ? "Mutasi" : "Keluar";
        items.push({
          id: `enroll-${e.studentId}`,
          studentId: e.studentId,
          fullName: e.fullName,
          nis: e.nis,
          nisn: e.nisn,
          gender: e.gender,
          religion: e.religion,
          type: "keluar",
          status: statusDisplay,
          studentStatus: e.studentStatus,
          className: e.className || "-",
          fromClass: e.className || "-",
          toClass: "-",
          fromSchool: null,
          toSchool: null,
          reason: e.transferReason || `Status ${statusDisplay}`,
          suratNumber: null,
          effectiveDate: e.tanggalKeluar || null,
          academicYearId: periodFilter.academicYearId,
          semester: periodFilter.semester,
        });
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
    const today = new Date();
    const firstDayOfMonth = new Date(today.getFullYear(), today.getMonth(), 1).toISOString().split("T")[0];

    const baseConds: any[] = [ne(mutationRecords.status, "batal")];
    if (periodFilter) {
      baseConds.push(eq(mutationRecords.academicYearId, periodFilter.academicYearId));
      baseConds.push(eq(mutationRecords.semester, periodFilter.semester));
    }

    const [counts, thisMonth] = await Promise.all([
      db
        .select({
          type: mutationRecords.type,
          count: sql<number>`count(*)::int`,
        })
        .from(mutationRecords)
        .where(and(...baseConds))
        .groupBy(mutationRecords.type),
      db
        .select({
          count: sql<number>`count(*)::int`,
        })
        .from(mutationRecords)
        .where(and(...baseConds, gte(mutationRecords.effectiveDate, firstDayOfMonth))),
    ]);

    res.json({
      totalMasuk: Number(counts.find((c) => c.type === "masuk")?.count || 0),
      totalKeluar: Number(counts.find((c) => c.type === "keluar")?.count || 0),
      totalInternal: Number(counts.find((c) => c.type === "internal")?.count || 0),
      totalBulanIni: Number(thisMonth[0]?.count || 0),
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/mutations/recent - 10 recent activities scoped by Academic Year & Semester
router.get("/recent", async (req, res) => {
  try {
    const periodFilter = await resolveTargetPeriodFilter(req.query);
    const conds: any[] = [ne(mutationRecords.status, "batal")];
    if (periodFilter) {
      conds.push(eq(mutationRecords.academicYearId, periodFilter.academicYearId));
      conds.push(eq(mutationRecords.semester, periodFilter.semester));
    }

    const records = await db
      .select({
        id: mutationRecords.id,
        type: mutationRecords.type,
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
      .orderBy(desc(mutationRecords.createdAt))
      .limit(10);

    res.json(records);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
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

    // For internal class transfer: resolve destination class first & enforce hard quota BEFORE inserting mutation record
    let resolvedInternalFromClassId: string | null = null;
    let resolvedInternalTargetClassId: string | null = req.body.toClassId || null;
    if (data.type === "internal") {
      const [stu] = await db
        .select({ classId: studentProfiles.classId })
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

    const [record] = await db
      .insert(mutationRecords)
      .values({
        ...data,
        academicYearId: targetPeriod.academicYearId,
        semester: targetPeriod.semester,
        createdBy: userId,
      })
      .returning();

    // Update student status & period enrollment based on mutation type
    if (data.type === "keluar") {
      const keluarStatus =
        typeof req.body.keluarStatus === "string" && isStudentStatusMutatedOut(req.body.keluarStatus)
          ? req.body.keluarStatus.trim()
          : "Keluar";

      const [stuRow] = await db
        .select({ classId: studentProfiles.classId })
        .from(studentProfiles)
        .where(eq(studentProfiles.id, data.studentId))
        .limit(1);

      if (isTargetSystemActive) {
        await db
          .update(studentProfiles)
          .set({ status: keluarStatus, updatedAt: new Date() })
          .where(eq(studentProfiles.id, data.studentId));
      }

      await upsertStudentEnrollmentForPeriod({
        studentId: data.studentId,
        classId: stuRow?.classId ?? null,
        academicYearId: targetPeriod.academicYearId,
        semester: targetPeriod.semester,
        enrollmentStatus: mapStudentStatusToEnrollmentStatus(keluarStatus),
        tanggalKeluar: data.effectiveDate || new Date().toISOString().slice(0, 10),
        transferReason: data.reason || `Mutasi Keluar (${keluarStatus})`,
      }).catch(() => {});

      await KomiteService.deactivateBillsOnStudentMutation(
        data.studentId,
        `Mutasi keluar (${data.effectiveDate || new Date().toISOString().slice(0, 10)}): ${data.reason || keluarStatus}`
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
    }

    res.status(201).json(record);
  } catch (error: any) {
    const status = error instanceof AcademicPeriodError ? error.statusCode : 400;
    res.status(status).json({ error: error.message });
  }
});

// PUT /api/mutations/:id
router.put("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const [existing] = await db
      .select({ academicYearId: mutationRecords.academicYearId, semester: mutationRecords.semester })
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

// DELETE /api/mutations/:id
router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const [existing] = await db
      .select({ academicYearId: mutationRecords.academicYearId, semester: mutationRecords.semester })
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

    const [record] = await db
      .delete(mutationRecords)
      .where(eq(mutationRecords.id, id))
      .returning();

    res.json({ message: "Record deleted", record });
  } catch (error: any) {
    const status = error instanceof AcademicPeriodError ? error.statusCode : 500;
    res.status(status).json({ error: error.message });
  }
});

export default router;
