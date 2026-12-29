import { db } from "../../db";
import { academicYears, attendanceRecords, classes, jurnalStudentAttendance, komiteTagihanSiswa, mutationRecords, raporNilai, studentEnrollments, studentProfiles, identityRevisions, parentProfiles, educationHistory, physicalData, bukuIndukGrades, bukuIndukAttendance, bukuIndukExtracurriculars, bukuIndukP5, bukuIndukFinalStatus, bukuIndukClassMapels } from "../../db/schema";
import { eq, ilike, or, and, inArray, count, desc } from "drizzle-orm";
import { KomiteService } from "../komite/service";
import { mapStudentStatusToEnrollmentStatus } from "../../db/academicPeriodMigration";
import { ClassService } from "../classes/service";
import {
  ClassRombelValidationError,
  evaluateClassQuotaHardLimit,
  isStudentStatusActive,
  shouldDefaultStudentQueryToActivePeriod,
  shouldIncludeEnrollmentRowForPeriod,
} from "../classes/rombelHelpers";
import { syncMutationRecordFromStudentStatus } from "../mutation/periodSync";
import {
  deriveGraduationYearFromAcademicYear,
  getSystemActivePeriodKey,
  normalizeSemesterKey,
  upsertStudentEnrollmentForActivePeriod,
} from "../academic-periods/enrollmentSync";

const NON_ACTIVE_MUTASI_STATUSES = ["keluar", "mutasi", "pindah", "lulus", "graduated", "nonaktif", "tidak aktif"];

async function assertTargetClassQuotaForStudents(
  targetClassId: string | null | undefined,
  candidateStudentIds: string[],
  extraNewCount = 0
) {
  if (!targetClassId) return;
  const active = await getSystemActivePeriodKey();
  const clsMeta = await ClassService.getEffectiveClassCapacity(targetClassId, active);
  if (!clsMeta) return;

  let currentIds: string[] = [];
  if (active) {
    const enrollRows = await db
      .select({ studentId: studentEnrollments.studentId })
      .from(studentEnrollments)
      .where(
        and(
          eq(studentEnrollments.classId, targetClassId),
          eq(studentEnrollments.academicYearId, active.academicYearId),
          eq(studentEnrollments.semester, active.semester),
          eq(studentEnrollments.isActive, true)
        )
      );
    currentIds = enrollRows.map((r) => r.studentId);
  }
  if (currentIds.length === 0) {
    const fallbackRows = await db
      .select({ id: studentProfiles.id, status: studentProfiles.status })
      .from(studentProfiles)
      .where(eq(studentProfiles.classId, targetClassId));
    currentIds = fallbackRows
      .filter((s) => !NON_ACTIVE_MUTASI_STATUSES.includes(String(s.status || "active").toLowerCase()))
      .map((s) => s.id);
  }

  const currentSet = new Set(currentIds);
  const newMovingCount = candidateStudentIds.filter((sid) => !currentSet.has(sid)).length + extraNewCount;
  if (newMovingCount <= 0) return;

  const check = evaluateClassQuotaHardLimit({
    className: clsMeta.className,
    currentActiveCount: currentSet.size,
    addingCount: newMovingCount,
    kapasitas: clsMeta.kapasitas,
  });
  if (!check.allowed) {
    throw new ClassRombelValidationError(check.errorMessage || "Kuota rombel penuh.", 400, "QUOTA_EXCEEDED");
  }
}

export class StudentService {
  // PERF-04: Optional pagination — if page/limit not provided, returns ALL (backward compatible)
  static async getAllStudents(
    classFilter?: string,
    classIdFilter?: string,
    statusFilter?: string,
    page?: number,
    limit?: number,
    allowedClassIds?: string[],
    periodFilter?: { academicYearId?: string; semester?: string; includeAll?: boolean; includeInactive?: boolean }
  ) {
    if (allowedClassIds !== undefined && allowedClassIds.length === 0) {
      if (page && limit) {
        const safePage = Math.max(1, page);
        const safeLimit = Math.min(200, Math.max(1, limit));
        return {
          data: [],
          pagination: { page: safePage, limit: safeLimit, total: 0, totalPages: 0 },
        };
      }
      return [];
    }

    const activeSys = await getSystemActivePeriodKey();
    let effectiveAcademicYearId = periodFilter?.academicYearId || undefined;
    let effectiveSemester = periodFilter?.semester;

    if (
      shouldDefaultStudentQueryToActivePeriod({
        academicYearId: effectiveAcademicYearId,
        statusFilter,
        includeAll: periodFilter?.includeAll,
      }) &&
      activeSys
    ) {
      effectiveAcademicYearId = activeSys.academicYearId;
      effectiveSemester = effectiveSemester || activeSys.semester;
    }

    // If querying academic period (explicit or defaulted to system active) & enrollment snapshot exists, serve snapshot class placement
    if (effectiveAcademicYearId) {
      const targetSem = effectiveSemester
        ? normalizeSemesterKey(effectiveSemester)
        : activeSys && effectiveAcademicYearId === activeSys.academicYearId
          ? activeSys.semester
          : "ganjil";
      const [hasSnapshot] = await db
        .select({ id: studentEnrollments.id })
        .from(studentEnrollments)
        .where(
          and(
            eq(studentEnrollments.academicYearId, effectiveAcademicYearId),
            eq(studentEnrollments.semester, targetSem)
          )
        )
        .limit(1);

      const isAskingSystemActive =
        !activeSys ||
        (effectiveAcademicYearId === activeSys.academicYearId && targetSem === activeSys.semester);

      if (hasSnapshot) {
        const enrollConds: any[] = [
          eq(studentEnrollments.academicYearId, effectiveAcademicYearId),
          eq(studentEnrollments.semester, targetSem),
          eq(studentEnrollments.isActive, true),
        ];
        if (classIdFilter) enrollConds.push(eq(studentEnrollments.classId, classIdFilter));
        if (allowedClassIds !== undefined) enrollConds.push(inArray(studentEnrollments.classId, allowedClassIds));
        if (classFilter) enrollConds.push(eq(classes.name, classFilter));

        const rows = await db
          .select({
            profile: studentProfiles,
            snapshotClassId: studentEnrollments.classId,
            snapshotClassName: classes.name,
            enrollmentStatus: studentEnrollments.enrollmentStatus,
          })
          .from(studentEnrollments)
          .innerJoin(studentProfiles, eq(studentEnrollments.studentId, studentProfiles.id))
          .leftJoin(classes, eq(studentEnrollments.classId, classes.id))
          .where(and(...enrollConds));

        const filteredRows = rows.filter((r) =>
          shouldIncludeEnrollmentRowForPeriod({
            enrollmentStatus: r.enrollmentStatus,
            studentStatus: r.profile.status,
            isActive: true,
            isSystemActivePeriod: isAskingSystemActive,
            includeInactive: periodFilter?.includeInactive,
            explicitStatusFilter: statusFilter,
          })
        );

        const mapped = filteredRows.map((r) => ({
          ...r.profile,
          classId: r.snapshotClassId,
          className: r.snapshotClassName || r.profile.className,
          enrollmentStatus: r.enrollmentStatus,
        }));

        if (page && limit) {
          const safePage = Math.max(1, page);
          const safeLimit = Math.min(200, Math.max(1, limit));
          const offset = (safePage - 1) * safeLimit;
          return {
            data: mapped.slice(offset, offset + safeLimit),
            pagination: {
              page: safePage,
              limit: safeLimit,
              total: mapped.length,
              totalPages: Math.ceil(mapped.length / safeLimit),
            },
          };
        }
        return mapped;
      }

      // If requesting a non-active historical/future period that has no enrollment snapshot, return empty cleanly
      if (!isAskingSystemActive) {
        if (page && limit) {
          const safePage = Math.max(1, page);
          const safeLimit = Math.min(200, Math.max(1, limit));
          return {
            data: [],
            pagination: { page: safePage, limit: safeLimit, total: 0, totalPages: 0 },
          };
        }
        return [];
      }
    }

    const conditions = [];
    if (classIdFilter) conditions.push(eq(studentProfiles.classId, classIdFilter));
    if (allowedClassIds !== undefined) conditions.push(inArray(studentProfiles.classId, allowedClassIds));
    if (classFilter) conditions.push(eq(studentProfiles.className, classFilter));
    if (statusFilter) conditions.push(eq(studentProfiles.status, statusFilter));

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    // If pagination params provided, return paginated response
    if (page && limit) {
      const safePage = Math.max(1, page);
      const safeLimit = Math.min(200, Math.max(1, limit));
      const offset = (safePage - 1) * safeLimit;

      const [data, totalResult] = await Promise.all([
        whereClause
          ? db.select().from(studentProfiles).where(whereClause).limit(safeLimit).offset(offset)
          : db.select().from(studentProfiles).limit(safeLimit).offset(offset),
        whereClause
          ? db.select({ count: count() }).from(studentProfiles).where(whereClause)
          : db.select({ count: count() }).from(studentProfiles),
      ]);

      return {
        data,
        pagination: {
          page: safePage,
          limit: safeLimit,
          total: totalResult[0]?.count || 0,
          totalPages: Math.ceil((totalResult[0]?.count || 0) / safeLimit),
        }
      };
    }

    // No pagination → return all (backward compatible)
    if (whereClause) {
      return db.select().from(studentProfiles).where(whereClause);
    }
    return db.select().from(studentProfiles);
  }

  static async getStudentById(id: string) {
    const results = await db.select().from(studentProfiles).where(eq(studentProfiles.id, id));
    return results[0] || null;
  }

  static async getStudentCompleteData(id: string) {
    const student = await this.getStudentById(id);
    if (!student) return null;

    // Run all sub-queries in parallel for better performance
    const [parents, education, physical, grades, attendance, extracurriculars, p5, finalStatus, enrollmentsHistory] = await Promise.all([
      db.select().from(parentProfiles).where(eq(parentProfiles.studentId, id)),
      db.select().from(educationHistory).where(eq(educationHistory.studentId, id)),
      db.select().from(physicalData).where(eq(physicalData.studentId, id)),
      db.select().from(bukuIndukGrades).where(eq(bukuIndukGrades.studentId, id)),
      db.select().from(bukuIndukAttendance).where(eq(bukuIndukAttendance.studentId, id)),
      db.select().from(bukuIndukExtracurriculars).where(eq(bukuIndukExtracurriculars.studentId, id)),
      db.select().from(bukuIndukP5).where(eq(bukuIndukP5.studentId, id)),
      db.select().from(bukuIndukFinalStatus).where(eq(bukuIndukFinalStatus.studentId, id)),
      db
        .select({
          id: studentEnrollments.id,
          academicYearId: studentEnrollments.academicYearId,
          tahunAjaran: academicYears.tahunAjaran,
          semester: studentEnrollments.semester,
          classId: studentEnrollments.classId,
          className: classes.name,
          enrollmentStatus: studentEnrollments.enrollmentStatus,
          notes: studentEnrollments.notes,
        })
        .from(studentEnrollments)
        .leftJoin(academicYears, eq(studentEnrollments.academicYearId, academicYears.id))
        .leftJoin(classes, eq(studentEnrollments.classId, classes.id))
        .where(eq(studentEnrollments.studentId, id))
        .orderBy(desc(academicYears.tahunAjaran), desc(studentEnrollments.semester)),
    ]);

    return {
      ...student,
      parents,
      education,
      physical,
      grades,
      attendance,
      extracurriculars,
      p5,
      finalStatus,
      enrollmentsHistory,
    };
  }

  static async createStudent(data: any) {
    const payload = { ...data };
    if (payload.classId) {
      const [cls] = await db.select({ name: classes.name }).from(classes).where(eq(classes.id, payload.classId)).limit(1);
      if (cls && payload.className === undefined) payload.className = cls.name;
      if (!NON_ACTIVE_MUTASI_STATUSES.includes(String(payload.status || "active").toLowerCase())) {
        let existingId: string[] = [];
        if (payload.nisn) {
          const [ex] = await db.select({ id: studentProfiles.id }).from(studentProfiles).where(eq(studentProfiles.nisn, payload.nisn)).limit(1);
          if (ex) existingId = [ex.id];
        }
        await assertTargetClassQuotaForStudents(payload.classId, existingId, existingId.length === 0 ? 1 : 0);
      }
    }
    const results = await db.insert(studentProfiles)
      .values(payload)
      .onConflictDoUpdate({
        target: studentProfiles.nisn,
        set: payload
      })
      .returning();
    const saved = results[0];
    if (saved?.id && saved.classId) {
      await upsertStudentEnrollmentForActivePeriod({
        studentId: saved.id,
        classId: saved.classId,
        enrollmentStatus: mapStudentStatusToEnrollmentStatus(saved.status),
      }).catch(() => {});
    }
    return saved;
  }

  static async bulkCreateStudents(data: any[]) {
    // Check hard quota per target class before bulk insert
    const countsByClass = new Map<string, number>();
    for (const row of data) {
      if (row.classId && !NON_ACTIVE_MUTASI_STATUSES.includes(String(row.status || "active").toLowerCase())) {
        countsByClass.set(row.classId, (countsByClass.get(row.classId) || 0) + 1);
      }
    }
    for (const [cid, addCount] of countsByClass.entries()) {
      await assertTargetClassQuotaForStudents(cid, [], addCount);
    }

    // Gracefully ignore duplicates in bulk
    const results = await db.insert(studentProfiles)
      .values(data)
      .onConflictDoNothing({ target: studentProfiles.nisn })
      .returning();
    for (const saved of results) {
      if (saved?.classId) {
        await upsertStudentEnrollmentForActivePeriod({
          studentId: saved.id,
          classId: saved.classId,
          enrollmentStatus: mapStudentStatusToEnrollmentStatus(saved.status),
        }).catch(() => {});
      }
    }
    return results;
  }

  static async updateStudent(id: string, data: any, actorUserId?: string | null) {
    const {
      reasonCode,
      mutationReason,
      mutationToSchool,
      mutationEffectiveDate,
      mutationSuratNumber,
      ...restData
    } = data || {};
    const payload: any = { ...restData };
    if (payload.birthDate === "") payload.birthDate = null;
    if (payload.classId === "") payload.classId = null;

    if (payload.classId !== undefined) {
      if (payload.classId) {
        const [cls] = await db.select({ name: classes.name }).from(classes).where(eq(classes.id, payload.classId)).limit(1);
        if (cls && payload.className === undefined) payload.className = cls.name;
        const [curStu] = await db.select({ status: studentProfiles.status }).from(studentProfiles).where(eq(studentProfiles.id, id)).limit(1);
        const effStatus = payload.status !== undefined ? payload.status : curStu?.status;
        if (isStudentStatusActive(effStatus)) {
          await assertTargetClassQuotaForStudents(payload.classId, [id], 0);
        }
      } else if (payload.className === undefined) {
        payload.className = null;
      }
    }
    if (payload.status && String(payload.status).toLowerCase() === 'lulus' && payload.graduationYear === undefined) {
      const active = await getSystemActivePeriodKey();
      payload.graduationYear = deriveGraduationYearFromAcademicYear(active?.tahunAjaran);
    }

    const results = await db.update(studentProfiles).set(payload).where(eq(studentProfiles.id, id)).returning();
    const updated = results[0];
    if (updated && (payload.classId !== undefined || payload.status !== undefined)) {
      await upsertStudentEnrollmentForActivePeriod({
        studentId: id,
        classId: updated.classId ?? null,
        enrollmentStatus: mapStudentStatusToEnrollmentStatus(updated.status),
      }).catch(() => {});
    }
    if (updated && payload.status !== undefined) {
      await syncMutationRecordFromStudentStatus({
        studentId: id,
        nextStatus: updated.status,
        classId: updated.classId,
        className: updated.className,
        createdSource: updated.createdSource,
        reasonCode: reasonCode || undefined,
        reason: mutationReason || undefined,
        toSchool: mutationToSchool || undefined,
        effectiveDate: mutationEffectiveDate || undefined,
        suratNumber: mutationSuratNumber || undefined,
        preferEffectiveDatePeriod: Boolean(mutationEffectiveDate),
        userId: actorUserId || null,
      }).catch(() => {});
    }
    if (payload.status && !isStudentStatusActive(payload.status)) {
      await KomiteService.deactivateBillsOnStudentMutation(id, `Status siswa diubah ke ${payload.status}`).catch(() => {});
    }
    return updated;
  }

  /** Bulk update multiple students with the same data in a single query */
  static async bulkUpdateStudents(ids: string[], data: any, actorUserId?: string | null) {
    if (!ids.length) return [];
    const updateData: any = { ...data, updatedAt: new Date() };
    if (updateData.classId !== undefined) {
      if (updateData.classId) {
        const [cls] = await db.select({ name: classes.name }).from(classes).where(eq(classes.id, updateData.classId)).limit(1);
        if (cls && updateData.className === undefined) updateData.className = cls.name;
        if (!updateData.status || isStudentStatusActive(updateData.status)) {
          await assertTargetClassQuotaForStudents(updateData.classId, ids, 0);
        }
      } else if (updateData.className === undefined) {
        updateData.className = null;
      }
    }
    if (updateData.status && String(updateData.status).toLowerCase() === 'lulus' && updateData.graduationYear === undefined) {
      const active = await getSystemActivePeriodKey();
      updateData.graduationYear = deriveGraduationYearFromAcademicYear(active?.tahunAjaran);
    }

    const rows = await db.update(studentProfiles)
      .set(updateData)
      .where(inArray(studentProfiles.id, ids))
      .returning();

    if (updateData.classId !== undefined || updateData.status !== undefined) {
      for (const row of rows) {
        await upsertStudentEnrollmentForActivePeriod({
          studentId: row.id,
          classId: row.classId ?? null,
          enrollmentStatus: mapStudentStatusToEnrollmentStatus(row.status),
        }).catch(() => {});
        if (updateData.status !== undefined) {
          await syncMutationRecordFromStudentStatus({
            studentId: row.id,
            nextStatus: row.status,
            classId: row.classId,
            className: row.className,
            createdSource: row.createdSource,
            userId: actorUserId || null,
          }).catch(() => {});
        }
      }
    }
    if (updateData.status && !isStudentStatusActive(updateData.status)) {
      for (const sid of ids) {
        await KomiteService.deactivateBillsOnStudentMutation(sid, `Status massal diubah ke ${updateData.status}`).catch(() => {});
      }
    }
    return rows;
  }

  static async saveStudentCompleteData(id: string, payload: any, actorUserId?: string | null) {
    let deactivationReason: string | null = null;
    let finalStatusMeta: { reason?: string | null; toSchool?: string | null; effectiveDate?: string | null } = {};
    const updatedStudent = await db.transaction(async (tx) => {
      // 1. Update Student Profile (only known columns)
      const raw = payload.student || {};
      const allowedFields = [
        'fullName', 'nis', 'nisn', 'nik', 'noKk', 'classId', 'className',
        'birthPlace', 'birthDate', 'gender', 'agama', 'kewarganegaraan',
        'anakKe', 'jumlahSaudara', 'bahasaSehariHari', 'golonganDarah',
        'tempatTinggal', 'jarakSekolahKm', 'address', 'photoUrl', 'status',
        'graduationYear', 'entryAcademicYearId', 'isNotable', 'createdSource'
      ];
      const studentData: any = {};
      for (const key of allowedFields) {
        if (raw[key] !== undefined) {
          // Sanitize empty strings for date/uuid columns
          if ((key === 'birthDate' || key === 'classId') && raw[key] === '') {
            studentData[key] = null;
          } else {
            studentData[key] = raw[key];
          }
        }
      }
      studentData.updatedAt = new Date();

      let updatedStudent = null;
      if (Object.keys(studentData).length > 1) { // > 1 because updatedAt is always present
        const results = await tx.update(studentProfiles).set(studentData).where(eq(studentProfiles.id, id)).returning();
        updatedStudent = results[0];
        if (studentData.status && NON_ACTIVE_MUTASI_STATUSES.includes(String(studentData.status).toLowerCase())) {
          deactivationReason = `Status siswa diubah ke ${studentData.status}`;
        }
      }

      // 2. Overwrite Parents
      if (payload.parents && Array.isArray(payload.parents)) {
        await tx.delete(parentProfiles).where(eq(parentProfiles.studentId, id));
        if (payload.parents.length > 0) {
          const parentsToInsert = payload.parents.map((p: any) => {
            const { id: _oldId, createdAt, updatedAt, ...rest } = p;
            // Sanitize empty strings to null for date columns
            if (rest.birthDate === '') rest.birthDate = null;
            // Normalize pendidikan ↔ educationLevel (keep both columns in sync)
            if (rest.pendidikan && !rest.educationLevel) rest.educationLevel = rest.pendidikan;
            if (rest.educationLevel && !rest.pendidikan) rest.pendidikan = rest.educationLevel;
            // Normalize pekerjaan ↔ occupation (keep both columns in sync)
            if (rest.pekerjaan && !rest.occupation) rest.occupation = rest.pekerjaan;
            if (rest.occupation && !rest.pekerjaan) rest.pekerjaan = rest.occupation;
            return { ...rest, studentId: id };
          });
          await tx.insert(parentProfiles).values(parentsToInsert);
        }
      }

      // 3. Overwrite Education History
      if (payload.education && Array.isArray(payload.education)) {
        await tx.delete(educationHistory).where(eq(educationHistory.studentId, id));
        if (payload.education.length > 0) {
          const eduToInsert = payload.education.map((e: any) => {
            const { id: _oldId, createdAt, updatedAt, ...rest } = e;
            if (rest.sttbDate === '') rest.sttbDate = null;
            if (rest.transferAcceptDate === '') rest.transferAcceptDate = null;
            return { ...rest, studentId: id };
          });
          await tx.insert(educationHistory).values(eduToInsert);
        }
      }

      // 4. Overwrite Physical Data
      if (payload.physical && Array.isArray(payload.physical)) {
        await tx.delete(physicalData).where(eq(physicalData.studentId, id));
        if (payload.physical.length > 0) {
          const physicalToInsert = payload.physical.map((p: any) => {
            const { id: _oldId, createdAt, updatedAt, ...rest } = p;
            return { ...rest, studentId: id };
          });
          await tx.insert(physicalData).values(physicalToInsert);
        }
      }

      // 5. Overwrite Buku Induk Grades
      if (payload.grades && Array.isArray(payload.grades)) {
        await tx.delete(bukuIndukGrades).where(eq(bukuIndukGrades.studentId, id));
        if (payload.grades.length > 0) {
          const gradesToInsert = payload.grades.map((g: any) => ({ ...g, studentId: id }));
          await tx.insert(bukuIndukGrades).values(gradesToInsert);
        }
      }

      // 6. Overwrite Buku Induk Attendance
      if (payload.attendance && Array.isArray(payload.attendance)) {
        await tx.delete(bukuIndukAttendance).where(eq(bukuIndukAttendance.studentId, id));
        if (payload.attendance.length > 0) {
          const attToInsert = payload.attendance.map((a: any) => ({ ...a, studentId: id }));
          await tx.insert(bukuIndukAttendance).values(attToInsert);
        }
      }

      // 7. Overwrite Buku Induk Extracurriculars
      if (payload.extracurriculars && Array.isArray(payload.extracurriculars)) {
        await tx.delete(bukuIndukExtracurriculars).where(eq(bukuIndukExtracurriculars.studentId, id));
        if (payload.extracurriculars.length > 0) {
          const extraToInsert = payload.extracurriculars.map((e: any) => ({ ...e, studentId: id }));
          await tx.insert(bukuIndukExtracurriculars).values(extraToInsert);
        }
      }

      // 8. Overwrite Buku Induk P5
      if (payload.p5 && Array.isArray(payload.p5)) {
        await tx.delete(bukuIndukP5).where(eq(bukuIndukP5.studentId, id));
        if (payload.p5.length > 0) {
          const p5ToInsert = payload.p5.map((p: any) => ({ ...p, studentId: id }));
          await tx.insert(bukuIndukP5).values(p5ToInsert);
        }
      }

      // 9. Overwrite Buku Induk Final Status
      if (payload.finalStatus && Array.isArray(payload.finalStatus)) {
        await tx.delete(bukuIndukFinalStatus).where(eq(bukuIndukFinalStatus.studentId, id));
        if (payload.finalStatus.length > 0) {
          const statusToInsert = payload.finalStatus[0]; // Assuming only 1 final status per student
          
          // Check for duplicate ijazah
          if (statusToInsert.statusType === 'Lulus' && statusToInsert.ijazahNumber) {
             const existingIjazah = await tx.select().from(bukuIndukFinalStatus).where(eq(bukuIndukFinalStatus.ijazahNumber, statusToInsert.ijazahNumber));
             if (existingIjazah.length > 0 && existingIjazah[0].studentId !== id) {
                throw new Error(`Nomor Ijazah ${statusToInsert.ijazahNumber} sudah digunakan oleh siswa lain.`);
             }
          }

           const recordToInsert = { ...statusToInsert, studentId: id };
          // Sanitize empty strings to null (prevents unique constraint violation on ijazahNumber)
          for (const key of Object.keys(recordToInsert)) {
            if (typeof recordToInsert[key] === 'string' && recordToInsert[key].trim() === '') {
              recordToInsert[key] = null;
            }
          }
          // Remove any 'id' from previous record to avoid conflict
          delete recordToInsert.id;
          await tx.insert(bukuIndukFinalStatus).values([recordToInsert]);
          
          // Auto update student status
          const newStatusMap: any = {
            'Lulus': 'Lulus',
            'Pindah': 'Pindah',
            'Keluar': 'Keluar'
          };
          const newStatus = newStatusMap[statusToInsert.statusType] || 'Tidak Aktif';
          await tx.update(studentProfiles).set({ status: newStatus }).where(eq(studentProfiles.id, id));
          finalStatusMeta = {
            reason: recordToInsert.leaveReason || null,
            toSchool: recordToInsert.destinationSchool || null,
            effectiveDate: recordToInsert.leaveDate ? String(recordToInsert.leaveDate).slice(0, 10) : null,
          };
          if (!isStudentStatusActive(newStatus)) {
            deactivationReason = `Status akhir siswa (${newStatus})`;
          }
        } else {
          // If deleted, revert to active (optional logic)
          await tx.update(studentProfiles).set({ status: 'active' }).where(eq(studentProfiles.id, id));
        }
      }

      return updatedStudent;
    });
    if (updatedStudent !== undefined && (payload.student?.classId !== undefined || payload.student?.status !== undefined || payload.finalStatus)) {
      const [curStu] = await db
        .select({
          classId: studentProfiles.classId,
          className: studentProfiles.className,
          status: studentProfiles.status,
          createdSource: studentProfiles.createdSource,
        })
        .from(studentProfiles)
        .where(eq(studentProfiles.id, id))
        .limit(1);
      if (curStu) {
        await upsertStudentEnrollmentForActivePeriod({
          studentId: id,
          classId: curStu.classId ?? null,
          enrollmentStatus: mapStudentStatusToEnrollmentStatus(curStu.status),
        }).catch(() => {});
        if (payload.student?.status !== undefined || payload.finalStatus) {
          await syncMutationRecordFromStudentStatus({
            studentId: id,
            nextStatus: curStu.status,
            classId: curStu.classId,
            className: curStu.className,
            createdSource: curStu.createdSource,
            reason: finalStatusMeta.reason,
            toSchool: finalStatusMeta.toSchool,
            effectiveDate: finalStatusMeta.effectiveDate,
            userId: actorUserId || null,
          }).catch(() => {});
        }
      }
    }
    if (deactivationReason) {
      await KomiteService.deactivateBillsOnStudentMutation(id, deactivationReason).catch(() => {});
    }
    return updatedStudent;
  }

  static async deleteStudent(id: string) {
    const [existing] = await db.select().from(studentProfiles).where(eq(studentProfiles.id, id)).limit(1);
    if (!existing) return null;

    // Anti Hard-Delete: lindungi siswa yang sudah memiliki riwayat rombel/presensi/rapor/mutasi/komite
    const [hasEnroll, hasAtt, hasJurnalAtt, hasNilai, hasMut, hasKomite] = await Promise.all([
      db.select({ id: studentEnrollments.id }).from(studentEnrollments).where(eq(studentEnrollments.studentId, id)).limit(1),
      db.select({ id: attendanceRecords.id }).from(attendanceRecords).where(eq(attendanceRecords.studentId, id)).limit(1),
      db.select({ id: jurnalStudentAttendance.id }).from(jurnalStudentAttendance).where(eq(jurnalStudentAttendance.studentId, id)).limit(1),
      db.select({ id: raporNilai.id }).from(raporNilai).where(eq(raporNilai.studentId, id)).limit(1),
      db.select({ id: mutationRecords.id }).from(mutationRecords).where(eq(mutationRecords.studentId, id)).limit(1),
      db.select({ id: komiteTagihanSiswa.id }).from(komiteTagihanSiswa).where(eq(komiteTagihanSiswa.studentId, id)).limit(1),
    ]);

    const hasHistory =
      hasEnroll.length > 0 ||
      hasAtt.length > 0 ||
      hasJurnalAtt.length > 0 ||
      hasNilai.length > 0 ||
      hasMut.length > 0 ||
      hasKomite.length > 0;

    if (hasHistory) {
      const [archived] = await db
        .update(studentProfiles)
        .set({ status: "Nonaktif", updatedAt: new Date() })
        .where(eq(studentProfiles.id, id))
        .returning();
      await upsertStudentEnrollmentForActivePeriod({
        studentId: id,
        classId: existing.classId ?? null,
        enrollmentStatus: "keluar",
        notes: "Dinonaktifkan (soft-archive) dari Manajemen Siswa",
      }).catch(() => {});
      await KomiteService.deactivateBillsOnStudentMutation(id, "Siswa dinonaktifkan (soft-archive)").catch(() => {});
      return { ...archived, softArchived: true };
    }

    // Cascade delete any identity revisions first (hanya untuk entri baru tanpa riwayat transaksi)
    await db.delete(identityRevisions).where(eq(identityRevisions.studentProfileId, id));
    const results = await db.delete(studentProfiles).where(eq(studentProfiles.id, id)).returning();
    return results[0] ? { ...results[0], softArchived: false } : null;
  }

  static async createRevisionRequest(data: any) {
    const results = await db.insert(identityRevisions).values(data).returning();
    return results[0];
  }

  static async getRevisions() {
    return db.select().from(identityRevisions);
  }

  static async updateRevisionStatus(id: string, status: string) {
    const results = await db.update(identityRevisions).set({ status }).where(eq(identityRevisions.id, id)).returning();
    return results[0];
  }

  static async publicSearchStudent(fullName: string, birthPlace: string, birthDate: string) {
    const { ilike, and, sql } = require('drizzle-orm');
    
    // Use wildcards for forgiving string matching and SQL DATE() for robust date comparison
    const results = await db.select().from(studentProfiles).where(
      and(
        ilike(studentProfiles.fullName, `%${fullName.trim()}%`),
        ilike(studentProfiles.birthPlace, `%${birthPlace.trim()}%`),
        sql`DATE(${studentProfiles.birthDate}) = DATE(${birthDate})`
      )
    ).limit(1);
    
    return results[0] || null;
  }

  static async publicSearchByNisn(nisn: string) {
    const results = await db.select().from(studentProfiles).where(
      eq(studentProfiles.nisn, nisn.trim())
    ).limit(1);
    
    return results[0] || null;
  }

  static async searchStudentsAutocomplete(q: string) {
    const results = await db.select({
      id: studentProfiles.id,
      fullName: studentProfiles.fullName,
      nis: studentProfiles.nis,
      nisn: studentProfiles.nisn,
      className: studentProfiles.className
    })
    .from(studentProfiles)
    .where(
      or(
        ilike(studentProfiles.fullName, `%${q}%`),
        ilike(studentProfiles.nisn, `%${q}%`)
      )
    )
    .limit(10);
    
    return results;
  }

  static async getPublicAlumni() {
    const results = await db.select({
      id: studentProfiles.id,
      fullName: studentProfiles.fullName,
      nis: studentProfiles.nis,
      nisn: studentProfiles.nisn,
      className: studentProfiles.className,
      graduationYear: studentProfiles.graduationYear,
      isNotable: studentProfiles.isNotable,
      photoUrl: studentProfiles.photoUrl,
    })
    .from(studentProfiles)
    .where(eq(studentProfiles.status, 'Lulus'))
    .orderBy(studentProfiles.fullName);

    return results;
  }

  // --- Class Mapels (Buku Induk) ---
  static async getClassMapels(classId: string) {
    const result = await db.select().from(bukuIndukClassMapels).where(eq(bukuIndukClassMapels.classId, classId));
    if (result.length > 0) return result[0];
    return null;
  }

  static async updateClassMapels(classId: string, mapels: string[]) {
    const existing = await db.select().from(bukuIndukClassMapels).where(eq(bukuIndukClassMapels.classId, classId));
    if (existing.length > 0) {
      const updated = await db.update(bukuIndukClassMapels)
        .set({ mapels, updatedAt: new Date() })
        .where(eq(bukuIndukClassMapels.classId, classId))
        .returning();
      return updated[0];
    } else {
      const inserted = await db.insert(bukuIndukClassMapels)
        .values({ classId, mapels })
        .returning();
      return inserted[0];
    }
  }

  static async copyClassMapels(sourceClassId: string, targetClassId: string) {
    const source = await this.getClassMapels(sourceClassId);
    if (!source || !source.mapels) throw new Error("Kelas sumber tidak memiliki mapel.");
    
    return await this.updateClassMapels(targetClassId, source.mapels as string[]);
  }

  // ─── Self-Service Methods (Public, no auth) ──────────────────────────────────

  /**
   * Search students by name for self-service update.
   * Returns id, fullName, nisn, nis, className, status.
   */
  static async selfUpdateSearchByName(name: string) {
    const results = await db.select({
      id: studentProfiles.id,
      fullName: studentProfiles.fullName,
      nisn: studentProfiles.nisn,
      nis: studentProfiles.nis,
      className: studentProfiles.className,
      status: studentProfiles.status,
      photoUrl: studentProfiles.photoUrl,
    })
    .from(studentProfiles)
    .where(ilike(studentProfiles.fullName, `%${name}%`))
    .orderBy(studentProfiles.fullName)
    .limit(20);
    return results;
  }

  /**
   * Get complete student data for self-update form (profile + parents + education + physical).
   * Excludes sensitive fields like classId reference; returns denormalized data.
   */
  static async selfUpdateGetCompleteData(id: string) {
    const student = await this.getStudentById(id);
    if (!student) return null;
    const parents = await db.select().from(parentProfiles).where(eq(parentProfiles.studentId, id));
    const education = await db.select().from(educationHistory).where(eq(educationHistory.studentId, id));
    const physical = await db.select().from(physicalData).where(eq(physicalData.studentId, id));
    return { ...student, parents, education, physical };
  }

  /**
   * Save student self-update data. Only whitelisted fields are allowed.
   * NISN, NIS, classId, status are protected and cannot be changed.
   */
  static async selfUpdateSaveData(id: string, payload: {
    student?: any;
    parents?: any[];
    education?: any[];
    physical?: any[];
  }) {
    return db.transaction(async (tx) => {
      // 1. Update student profile — whitelist only safe fields
      if (payload.student) {
        const raw = payload.student;

        // Validate NISN: must be exactly 10 digits
        if (raw.nisn !== undefined) {
          const nisnTrimmed = (raw.nisn || '').trim();
          if (!nisnTrimmed || !/^\d{10}$/.test(nisnTrimmed)) {
            throw new Error('NISN harus tepat 10 digit angka.');
          }
        }

        const ALLOWED_STUDENT_FIELDS = [
          'nisn', 'nik', 'noKk', 'birthPlace', 'birthDate', 'gender', 'agama',
          'kewarganegaraan', 'anakKe', 'jumlahSaudara', 'bahasaSehariHari',
          'golonganDarah', 'tempatTinggal', 'jarakSekolahKm', 'address',
        ];
        const studentData: any = {};
        for (const key of ALLOWED_STUDENT_FIELDS) {
          if (raw[key] !== undefined) {
            studentData[key] = (key === 'birthDate' && raw[key] === '') ? null : raw[key];
          }
        }
        if (Object.keys(studentData).length > 0) {
          studentData.updatedAt = new Date();
          studentData.selfUpdateCompleted = true;
          studentData.selfUpdateAt = new Date();
          await tx.update(studentProfiles).set(studentData).where(eq(studentProfiles.id, id));
        }
      } else {
        // Even if no student fields provided, mark self-update as completed
        await tx.update(studentProfiles).set({
          selfUpdateCompleted: true,
          selfUpdateAt: new Date(),
          updatedAt: new Date(),
        }).where(eq(studentProfiles.id, id));
      }

      // 2. Overwrite parents
      if (payload.parents && Array.isArray(payload.parents)) {
        await tx.delete(parentProfiles).where(eq(parentProfiles.studentId, id));
        if (payload.parents.length > 0) {
          const toInsert = payload.parents
            .filter((p: any) => p.name && p.name.trim() !== '')
            .map((p: any) => {
              const { id: _oldId, createdAt, updatedAt, ...rest } = p;
              if (rest.birthDate === '') rest.birthDate = null;
              return { ...rest, studentId: id };
            });
          if (toInsert.length > 0) await tx.insert(parentProfiles).values(toInsert);
        }
      }

      // 3. Overwrite education history
      if (payload.education && Array.isArray(payload.education)) {
        await tx.delete(educationHistory).where(eq(educationHistory.studentId, id));
        if (payload.education.length > 0) {
          const toInsert = payload.education.map((e: any) => ({
            ...e,
            studentId: id,
            sttbDate: e.sttbDate || null,
            transferAcceptDate: e.transferAcceptDate || null,
          }));
          await tx.insert(educationHistory).values(toInsert);
        }
      }

      // 4. Overwrite physical data
      if (payload.physical && Array.isArray(payload.physical)) {
        await tx.delete(physicalData).where(eq(physicalData.studentId, id));
        const toInsert = payload.physical
          .filter((p: any) => p.semester)
          .map((p: any) => ({ ...p, studentId: id }));
        if (toInsert.length > 0) await tx.insert(physicalData).values(toInsert);
      }
    });
  }
}
