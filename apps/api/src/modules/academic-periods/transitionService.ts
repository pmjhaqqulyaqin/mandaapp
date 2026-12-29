import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "../../db";
import {
  academicYears,
  classes,
  classHomeroomAssignments,
  classPeriodConfigs,
  distribusiJam,
  employees,
  komiteTagihanSiswa,
  semesters,
  studentEnrollments,
  studentProfiles,
  tugasTambahan,
} from "../../db/schema";
import { mapStudentStatusToEnrollmentStatus } from "../../db/academicPeriodMigration";
import { KomiteService } from "../komite/service";
import { syncAllEmployeesRoles, validateHomeroomCandidate } from "../users/roleSyncService";
import {
  evaluateClassQuotaHardLimit,
  isEnrollmentEligibleForSemesterCopy,
  isStudentStatusActive,
  resolveEffectiveClassQuota,
} from "../classes/rombelHelpers";
import {
  deriveGraduationYearFromAcademicYear,
  getStudentsByClassAndPeriod,
  normalizeSemesterKey,
  suggestNextClassMapping,
} from "./enrollmentSync";
import { AcademicPeriodError, AcademicPeriodService } from "./service";

function classifyGradeLevel(className?: string | null): "X" | "XI" | "XII" | "OTHER" {
  const upper = String(className || "").trim().toUpperCase();
  if (/^XII(\b|[-_\s.])/.test(upper) || upper === "XII") return "XII";
  if (/^XI(\b|[-_\s.])/.test(upper) || upper === "XI") return "XI";
  if (/^X(\b|[-_\s.])/.test(upper) || upper === "X") return "X";
  return "OTHER";
}

function isStudentEligibleActive(status?: string | null): boolean {
  return isStudentStatusActive(status);
}

export class AcademicTransitionService {
  /**
   * Preview Mode 1: Ganjil -> Genap within an Academic Year
   */
  static async previewSemesterTransition(sourceSemesterId: string, targetSemesterId: string) {
    const [sourceSem] = await db.select().from(semesters).where(eq(semesters.id, sourceSemesterId)).limit(1);
    const [targetSem] = await db.select().from(semesters).where(eq(semesters.id, targetSemesterId)).limit(1);
    if (!sourceSem || !targetSem) {
      throw new AcademicPeriodError("Semester sumber atau tujuan tidak ditemukan.", 404);
    }
    if (sourceSem.id === targetSem.id) {
      throw new AcademicPeriodError("Semester sumber dan tujuan tidak boleh sama.", 400);
    }

    const [sourceAy] = await db.select().from(academicYears).where(eq(academicYears.id, sourceSem.academicYearId)).limit(1);
    const [targetAy] = await db.select().from(academicYears).where(eq(academicYears.id, targetSem.academicYearId)).limit(1);

    const srcSemKey = normalizeSemesterKey(sourceSem.semester);
    const dstSemKey = normalizeSemesterKey(targetSem.semester);

    const [
      srcEnrollments,
      dstEnrollments,
      srcHomerooms,
      dstHomerooms,
      srcConfigs,
      srcDistribusi,
      srcTugas,
      fallbackActiveStudents,
      fallbackHomeroomClasses,
    ] = await Promise.all([
      db
        .select({
          id: studentEnrollments.id,
          classId: studentEnrollments.classId,
          enrollmentStatus: studentEnrollments.enrollmentStatus,
          studentStatus: studentProfiles.status,
        })
        .from(studentEnrollments)
        .innerJoin(studentProfiles, eq(studentEnrollments.studentId, studentProfiles.id))
        .where(
          and(
            eq(studentEnrollments.academicYearId, sourceSem.academicYearId),
            eq(studentEnrollments.semester, srcSemKey),
            eq(studentEnrollments.isActive, true)
          )
        ),
      db
        .select({ id: studentEnrollments.id })
        .from(studentEnrollments)
        .where(
          and(
            eq(studentEnrollments.academicYearId, targetSem.academicYearId),
            eq(studentEnrollments.semester, dstSemKey),
            eq(studentEnrollments.isActive, true)
          )
        ),
      db
        .select({
          id: classHomeroomAssignments.id,
          classId: classHomeroomAssignments.classId,
          employeeId: classHomeroomAssignments.employeeId,
        })
        .from(classHomeroomAssignments)
        .where(
          and(
            eq(classHomeroomAssignments.academicYearId, sourceSem.academicYearId),
            eq(classHomeroomAssignments.semester, srcSemKey),
            eq(classHomeroomAssignments.isActive, true)
          )
        ),
      db
        .select({ id: classHomeroomAssignments.id })
        .from(classHomeroomAssignments)
        .where(
          and(
            eq(classHomeroomAssignments.academicYearId, targetSem.academicYearId),
            eq(classHomeroomAssignments.semester, dstSemKey),
            eq(classHomeroomAssignments.isActive, true)
          )
        ),
      db
        .select({ classId: classPeriodConfigs.classId, isActive: classPeriodConfigs.isActive })
        .from(classPeriodConfigs)
        .where(
          and(
            eq(classPeriodConfigs.academicYearId, sourceSem.academicYearId),
            eq(classPeriodConfigs.semester, srcSemKey)
          )
        ),
      db
        .select({ id: distribusiJam.id })
        .from(distribusiJam)
        .where(
          and(
            eq(distribusiJam.academicYearId, sourceSem.academicYearId),
            eq(distribusiJam.semester, srcSemKey)
          )
        ),
      db
        .select({ id: tugasTambahan.id })
        .from(tugasTambahan)
        .where(
          and(
            eq(tugasTambahan.academicYearId, sourceSem.academicYearId),
            eq(tugasTambahan.semester, srcSemKey)
          )
        ),
      db
        .select({ id: studentProfiles.id })
        .from(studentProfiles)
        .where(sql`${studentProfiles.classId} IS NOT NULL AND LOWER(COALESCE(${studentProfiles.status}, '')) IN ('active', 'aktif')`),
      db
        .select({ id: classes.id })
        .from(classes)
        .where(sql`${classes.homeroomTeacherId} IS NOT NULL`),
    ]);

    const hasCfg = srcConfigs.length > 0;
    const activeCfgSet = new Set(srcConfigs.filter((c) => c.isActive).map((c) => c.classId));

    const eligibleSrcEnrollCount = srcEnrollments.filter((r) => {
      if (!isStudentEligibleActive(r.studentStatus)) return false;
      const es = String(r.enrollmentStatus || "").toLowerCase();
      if (["pindah", "keluar", "lulus"].includes(es)) return false;
      if (hasCfg && r.classId && !activeCfgSet.has(r.classId)) return false;
      return true;
    }).length;

    const eligibleSrcHomCount = srcHomerooms.filter((h) => {
      if (!h.employeeId) return false;
      if (hasCfg && !activeCfgSet.has(h.classId)) return false;
      return true;
    }).length;

    return {
      source: {
        ...sourceSem,
        tahunAjaran: sourceAy?.tahunAjaran || "-",
        enrollmentCount: eligibleSrcEnrollCount || (srcEnrollments.length === 0 ? fallbackActiveStudents.length : 0),
        homeroomCount: eligibleSrcHomCount || (srcHomerooms.length === 0 ? fallbackHomeroomClasses.length : 0),
        kbmDistribusiCount: srcDistribusi.length,
        kbmTugasCount: srcTugas.length,
      },
      target: {
        ...targetSem,
        tahunAjaran: targetAy?.tahunAjaran || "-",
        existingEnrollmentCount: dstEnrollments.length,
        existingHomeroomCount: dstHomerooms.length,
      },
    };
  }

  /**
   * Execute Mode 1: Transisi Semester (Ganjil -> Genap)
   */
  static async executeSemesterGanjilToGenap(input: {
    sourceSemesterId: string;
    targetSemesterId: string;
    copyEnrollments?: boolean;
    copyHomerooms?: boolean;
    copyKbm?: boolean;
    activateTargetSemester?: boolean;
    lockSourceSemester?: boolean;
    userId?: string | null;
  }) {
    const [sourceSem] = await db.select().from(semesters).where(eq(semesters.id, input.sourceSemesterId)).limit(1);
    const [targetSem] = await db.select().from(semesters).where(eq(semesters.id, input.targetSemesterId)).limit(1);
    if (!sourceSem || !targetSem) {
      throw new AcademicPeriodError("Semester sumber atau tujuan tidak ditemukan.", 404);
    }
    if (sourceSem.id === targetSem.id) {
      throw new AcademicPeriodError("Semester sumber dan tujuan harus berbeda.", 400);
    }
    if (targetSem.isLocked) {
      throw new AcademicPeriodError(`Semester tujuan (${targetSem.label}) sedang terkunci arsip. Buka kunci terlebih dahulu.`, 403);
    }
    if (input.lockSourceSemester && sourceSem.isActive && !input.activateTargetSemester) {
      throw new AcademicPeriodError("Tidak dapat mengunci semester sumber yang masih aktif tanpa mengaktifkan semester tujuan.", 400);
    }

    const srcKey = normalizeSemesterKey(sourceSem.semester);
    const dstKey = normalizeSemesterKey(targetSem.semester);
    const [targetAy] = await db.select().from(academicYears).where(eq(academicYears.id, targetSem.academicYearId)).limit(1);
    if (!targetAy) {
      throw new AcademicPeriodError("Tahun Ajaran tujuan tidak ditemukan.", 404);
    }

    const copyEnrollments = input.copyEnrollments !== false;
    const copyHomerooms = input.copyHomerooms !== false;
    const copyKbm = input.copyKbm !== false;

    const counts = await db.transaction(async (tx) => {
      let copiedEnrollments = 0;
      let copiedHomerooms = 0;
      let copiedDistribusi = 0;
      let copiedTugas = 0;

      // Sync class_period_configs from source -> target so inactive legacy rombels stay excluded in Genap
      const srcPeriodCfgs = await tx
        .select()
        .from(classPeriodConfigs)
        .where(
          and(
            eq(classPeriodConfigs.academicYearId, sourceSem.academicYearId),
            eq(classPeriodConfigs.semester, srcKey)
          )
        );
      for (const cfg of srcPeriodCfgs) {
        await tx
          .insert(classPeriodConfigs)
          .values({
            classId: cfg.classId,
            academicYearId: targetSem.academicYearId,
            semester: dstKey,
            kapasitas: cfg.kapasitas,
            kurikulum: cfg.kurikulum,
            isActive: cfg.isActive,
          })
          .onConflictDoNothing();
      }

      if (copyEnrollments) {
        const hasSrcCfg = srcPeriodCfgs.length > 0;
        const activeSrcClassSet = new Set(srcPeriodCfgs.filter((c) => c.isActive).map((c) => c.classId));

        const srcRows = await tx
          .select({
            studentId: studentEnrollments.studentId,
            classId: studentEnrollments.classId,
            enrollmentStatus: studentEnrollments.enrollmentStatus,
            isActive: studentEnrollments.isActive,
            studentStatus: studentProfiles.status,
          })
          .from(studentEnrollments)
          .innerJoin(studentProfiles, eq(studentEnrollments.studentId, studentProfiles.id))
          .where(
            and(
              eq(studentEnrollments.academicYearId, sourceSem.academicYearId),
              eq(studentEnrollments.semester, srcKey),
              eq(studentEnrollments.isActive, true)
            )
          );

        const sourceRecords =
          srcRows.length > 0
            ? srcRows
                .filter((r) =>
                  isEnrollmentEligibleForSemesterCopy({
                    enrollmentStatus: r.enrollmentStatus,
                    studentStatus: r.studentStatus,
                    isActive: r.isActive,
                    classIsActiveInPeriod: !hasSrcCfg || (r.classId ? activeSrcClassSet.has(r.classId) : false),
                  })
                )
                .map((r) => ({
                  studentId: r.studentId,
                  classId: r.classId,
                  enrollmentStatus: r.enrollmentStatus === "tinggal" ? "tinggal" : "aktif",
                }))
            : (
                await tx
                  .select({
                    id: studentProfiles.id,
                    classId: studentProfiles.classId,
                    status: studentProfiles.status,
                  })
                  .from(studentProfiles)
                  .where(sql`${studentProfiles.classId} IS NOT NULL`)
              )
                .filter((s) =>
                  isEnrollmentEligibleForSemesterCopy({
                    enrollmentStatus: mapStudentStatusToEnrollmentStatus(s.status),
                    studentStatus: s.status,
                    isActive: true,
                    classIsActiveInPeriod: !hasSrcCfg || (s.classId ? activeSrcClassSet.has(s.classId) : false),
                  })
                )
                .map((s) => ({
                  studentId: s.id,
                  classId: s.classId,
                  enrollmentStatus: mapStudentStatusToEnrollmentStatus(s.status),
                }));

        const existingDstRows = await tx
          .select({ studentId: studentEnrollments.studentId })
          .from(studentEnrollments)
          .where(
            and(
              eq(studentEnrollments.academicYearId, targetSem.academicYearId),
              eq(studentEnrollments.semester, dstKey),
              eq(studentEnrollments.isActive, true)
            )
          );
        const existingDstSet = new Set(existingDstRows.map((r) => r.studentId));
        const todayYmd = new Date().toISOString().slice(0, 10);

        for (const row of sourceRecords) {
          if (existingDstSet.has(row.studentId)) continue;
          const res = await tx
            .insert(studentEnrollments)
            .values({
              studentId: row.studentId,
              classId: row.classId,
              academicYearId: targetSem.academicYearId,
              semester: dstKey,
              enrollmentStatus: row.enrollmentStatus,
              isActive: true,
              tanggalMasuk: todayYmd,
            })
            .returning({ id: studentEnrollments.id });
          if (res.length > 0) {
            copiedEnrollments++;
            existingDstSet.add(row.studentId);
          }
        }
      }

      if (copyHomerooms) {
        const srcHoms = await tx
          .select()
          .from(classHomeroomAssignments)
          .where(
            and(
              eq(classHomeroomAssignments.academicYearId, sourceSem.academicYearId),
              eq(classHomeroomAssignments.semester, srcKey)
            )
          );

        const homRecords =
          srcHoms.length > 0
            ? srcHoms.map((h) => ({
                classId: h.classId,
                employeeId: h.employeeId,
                isActive: h.isActive,
              }))
            : (
                await tx
                  .select({ id: classes.id, homeroomTeacherId: classes.homeroomTeacherId })
                  .from(classes)
                  .where(sql`${classes.homeroomTeacherId} IS NOT NULL`)
              ).map((c) => ({
                classId: c.id,
                employeeId: c.homeroomTeacherId,
                isActive: Boolean(c.homeroomTeacherId),
              }));

        for (const h of homRecords) {
          const res = await tx
            .insert(classHomeroomAssignments)
            .values({
              classId: h.classId,
              employeeId: h.employeeId,
              academicYearId: targetSem.academicYearId,
              semester: dstKey,
              isActive: h.isActive,
            })
            .onConflictDoNothing()
            .returning({ id: classHomeroomAssignments.id });
          if (res.length > 0) copiedHomerooms++;

          if (input.activateTargetSemester && h.isActive && h.employeeId) {
            await tx
              .update(classes)
              .set({ homeroomTeacherId: h.employeeId, updatedAt: new Date() })
              .where(eq(classes.id, h.classId));
          }
        }
      }

      if (copyKbm) {
        const srcDist = await tx
          .select()
          .from(distribusiJam)
          .where(
            and(
              eq(distribusiJam.academicYearId, sourceSem.academicYearId),
              eq(distribusiJam.semester, srcKey)
            )
          );

        for (const d of srcDist) {
          const ins = await tx
            .insert(distribusiJam)
            .values({
              academicYearId: targetSem.academicYearId,
              semester: dstKey,
              guruId: d.guruId,
              kelasId: d.kelasId,
              subjectId: d.subjectId,
              jumlahJam: d.jumlahJam,
            })
            .onConflictDoNothing()
            .returning({ id: distribusiJam.id });
          if (ins.length > 0) copiedDistribusi++;
        }

        const existingDstTugas = await tx
          .select({ guruId: tugasTambahan.guruId, masterId: tugasTambahan.masterId })
          .from(tugasTambahan)
          .where(
            and(
              eq(tugasTambahan.academicYearId, targetSem.academicYearId),
              eq(tugasTambahan.semester, dstKey)
            )
          );
        const existingTugasKeys = new Set(existingDstTugas.map((t) => `${t.guruId}::${t.masterId}`));

        const srcTgs = await tx
          .select()
          .from(tugasTambahan)
          .where(
            and(
              eq(tugasTambahan.academicYearId, sourceSem.academicYearId),
              eq(tugasTambahan.semester, srcKey)
            )
          );

        for (const t of srcTgs) {
          if (existingTugasKeys.has(`${t.guruId}::${t.masterId}`)) continue;
          await tx.insert(tugasTambahan).values({
            academicYearId: targetSem.academicYearId,
            semester: dstKey,
            guruId: t.guruId,
            masterId: t.masterId,
            keterangan: t.keterangan,
            setaraJam: t.setaraJam,
          });
          copiedTugas++;
        }
      }

      if (input.activateTargetSemester) {
        await tx.update(academicYears).set({ isActive: false });
        await tx.update(academicYears).set({ isActive: true, updatedAt: new Date() }).where(eq(academicYears.id, targetAy.id));

        await tx.update(semesters).set({ isActive: false });
        await tx.update(semesters).set({ isActive: true, updatedAt: new Date() }).where(eq(semesters.id, targetSem.id));
      }

      if (input.lockSourceSemester) {
        await tx
          .update(semesters)
          .set({
            isLocked: true,
            lockedAt: new Date(),
            lockedBy: input.userId || null,
            updatedAt: new Date(),
          })
          .where(eq(semesters.id, sourceSem.id));
      }

      return { copiedEnrollments, copiedHomerooms, copiedDistribusi, copiedTugas };
    });

    if (input.activateTargetSemester) {
      await AcademicPeriodService.syncLegacyTargets(targetAy.tahunAjaran, dstKey);
      await syncAllEmployeesRoles().catch(() => {});
    }

    return {
      success: true,
      ...counts,
      targetPeriod: {
        academicYearId: targetAy.id,
        tahunAjaran: targetAy.tahunAjaran,
        semester: dstKey,
        semesterLabel: dstKey === "genap" ? "Genap" : "Ganjil",
      },
    };
  }

  /**
   * Preview Mode 2: Genap -> Tahun Ajaran Baru (EMIS 4.0 Sequence)
   */
  static async previewYearTransition(params: {
    sourceAcademicYearId: string;
    sourceSemester?: string;
    targetAcademicYearId?: string;
  }) {
    const [sourceAy] = await db
      .select()
      .from(academicYears)
      .where(eq(academicYears.id, params.sourceAcademicYearId))
      .limit(1);
    if (!sourceAy) {
      throw new AcademicPeriodError("Tahun Ajaran asal tidak ditemukan.", 404);
    }

    const srcSemKey = params.sourceSemester
      ? normalizeSemesterKey(params.sourceSemester)
      : "genap";

    // Check whether source semester has enrollments; fallback to ganjil or active studentProfiles cleanly
    const [hasSrcSemEnroll] = await db
      .select({ id: studentEnrollments.id })
      .from(studentEnrollments)
      .where(
        and(
          eq(studentEnrollments.academicYearId, sourceAy.id),
          eq(studentEnrollments.semester, srcSemKey)
        )
      )
      .limit(1);

    const effectiveSrcSemKey = hasSrcSemEnroll
      ? srcSemKey
      : "ganjil";

    const [roster, allClasses, srcPeriodCfgs, allEmployees, openBills] = await Promise.all([
      getStudentsByClassAndPeriod({
        academicYearId: sourceAy.id,
        semester: effectiveSrcSemKey,
      }),
      db.select().from(classes).orderBy(asc(classes.name)),
      db
        .select()
        .from(classPeriodConfigs)
        .where(
          and(
            eq(classPeriodConfigs.academicYearId, sourceAy.id),
            eq(classPeriodConfigs.semester, effectiveSrcSemKey)
          )
        ),
      db
        .select({
          id: employees.id,
          name: employees.name,
          nip: employees.nip,
          type: employees.type,
        })
        .from(employees)
        .orderBy(asc(employees.name)),
      db
        .select({
          studentId: komiteTagihanSiswa.studentId,
          sisaTagihan: komiteTagihanSiswa.sisaTagihan,
        })
        .from(komiteTagihanSiswa)
        .where(inArray(komiteTagihanSiswa.status, ["belum_lunas", "sebagian"])),
    ]);

    const openBillByStudent = new Map<string, { count: number; total: number }>();
    for (const b of openBills) {
      const cur = openBillByStudent.get(b.studentId) || { count: 0, total: 0 };
      cur.count += 1;
      cur.total += Number(b.sisaTagihan || 0);
      openBillByStudent.set(b.studentId, cur);
    }

    const grade12Students: Array<{
      id: string;
      fullName: string | null;
      nis: string | null;
      nisn: string | null;
      classId: string | null;
      className: string | null;
      status: string | null;
      openBillsCount: number;
      openBillsTotal: number;
    }> = [];

    const promotableByClass = new Map<
      string,
      {
        classId: string;
        className: string;
        level: "X" | "XI" | "OTHER";
        students: Array<{
          id: string;
          fullName: string | null;
          nis: string | null;
          nisn: string | null;
          status: string | null;
        }>;
      }
    >();

    const srcCfgActiveSet = new Set(srcPeriodCfgs.filter((c) => c.isActive).map((c) => c.classId));
    const hasSrcCfg = srcPeriodCfgs.length > 0;

    for (const stu of roster) {
      if (
        !isEnrollmentEligibleForSemesterCopy({
          enrollmentStatus: stu.enrollmentStatus,
          studentStatus: stu.status,
          isActive: true,
          classIsActiveInPeriod: !hasSrcCfg || (stu.classId ? srcCfgActiveSet.has(stu.classId) : false),
        })
      ) {
        continue;
      }
      if (!stu.classId) continue;
      const lvl = classifyGradeLevel(stu.className);
      if (lvl === "XII") {
        const billSummary = openBillByStudent.get(stu.id);
        grade12Students.push({
          id: stu.id,
          fullName: stu.fullName,
          nis: stu.nis,
          nisn: stu.nisn,
          classId: stu.classId,
          className: stu.className,
          status: stu.status,
          openBillsCount: billSummary?.count || 0,
          openBillsTotal: billSummary?.total || 0,
        });
      } else {
        let group = promotableByClass.get(stu.classId);
        if (!group) {
          group = {
            classId: stu.classId,
            className: stu.className || "-",
            level: lvl,
            students: [],
          };
          promotableByClass.set(stu.classId, group);
        }
        group.students.push({
          id: stu.id,
          fullName: stu.fullName,
          nis: stu.nis,
          nisn: stu.nisn,
          status: stu.status,
        });
      }
    }

    const promotionGroups = Array.from(promotableByClass.values())
      .sort((a, b) => a.className.localeCompare(b.className))
      .map((grp) => {
        const suggestion = suggestNextClassMapping(grp.className, allClasses);
        return {
          ...grp,
          suggestedTargetClassId: suggestion.suggestedTargetClassId,
          suggestedTargetName: suggestion.suggestedTargetName,
        };
      });

    // Current source homerooms & target homerooms if available
    const sourceHomeroomRows = await db
      .select()
      .from(classHomeroomAssignments)
      .where(
        and(
          eq(classHomeroomAssignments.academicYearId, sourceAy.id),
          eq(classHomeroomAssignments.semester, effectiveSrcSemKey)
        )
      );
    const sourceHomeroomMap = new Map(sourceHomeroomRows.map((h) => [h.classId, h]));

    let targetHomeroomMap = new Map<string, any>();
    let targetAy: typeof academicYears.$inferSelect | null = null;
    if (params.targetAcademicYearId) {
      const [tAy] = await db
        .select()
        .from(academicYears)
        .where(eq(academicYears.id, params.targetAcademicYearId))
        .limit(1);
      targetAy = tAy || null;
      if (targetAy) {
        const targetHoms = await db
          .select()
          .from(classHomeroomAssignments)
          .where(
            and(
              eq(classHomeroomAssignments.academicYearId, targetAy.id),
              eq(classHomeroomAssignments.semester, "ganjil")
            )
          );
        targetHomeroomMap = new Map(targetHoms.map((h) => [h.classId, h]));
      }
    }

    const effectiveSourceClasses = hasSrcCfg
      ? allClasses.filter((c) => srcCfgActiveSet.has(c.id))
      : allClasses;

    const homeroomPreview = effectiveSourceClasses.map((c) => {
      const srcAssign = sourceHomeroomMap.get(c.id);
      const dstAssign = targetHomeroomMap.get(c.id);
      return {
        classId: c.id,
        className: c.name,
        sourceEmployeeId: srcAssign ? (srcAssign.isActive ? srcAssign.employeeId : null) : c.homeroomTeacherId,
        targetEmployeeId: dstAssign ? (dstAssign.isActive ? dstAssign.employeeId : null) : null,
      };
    });

    const srcSems = await db.select().from(semesters).where(eq(semesters.academicYearId, sourceAy.id));

    return {
      sourceAcademicYear: sourceAy,
      sourceSemesterKey: effectiveSrcSemKey,
      sourceSemesters: srcSems,
      targetAcademicYear: targetAy,
      suggestedGraduationYear: deriveGraduationYearFromAcademicYear(sourceAy.tahunAjaran),
      grade12Students,
      promotionGroups,
      classes: effectiveSourceClasses.map((c) => ({ id: c.id, name: c.name })),
      employees: allEmployees,
      homerooms: homeroomPreview,
    };
  }

  /**
   * Mode 2 - Step 1: Kelulusan Siswa Kelas XII
   */
  static async executeYearGraduate(input: {
    sourceAcademicYearId: string;
    sourceSemester?: string;
    graduationYear?: string;
    studentIds: string[];
    holdBackStudentIds?: string[];
    deactivateKomiteBills?: boolean;
  }) {
    const [sourceAy] = await db
      .select()
      .from(academicYears)
      .where(eq(academicYears.id, input.sourceAcademicYearId))
      .limit(1);
    if (!sourceAy) {
      throw new AcademicPeriodError("Tahun Ajaran sumber tidak ditemukan.", 404);
    }

    const srcSemKey = normalizeSemesterKey(input.sourceSemester || "genap");
    await AcademicPeriodService.assertSemesterUnlocked({
      academicYearId: sourceAy.id,
      semester: srcSemKey,
    });

    const gradYear = String(
      input.graduationYear || deriveGraduationYearFromAcademicYear(sourceAy.tahunAjaran)
    ).trim();

    const gradIds = Array.from(new Set(input.studentIds || [])).filter(Boolean);
    const holdIds = Array.from(new Set(input.holdBackStudentIds || [])).filter((id) => !gradIds.includes(id));

    const result = await db.transaction(async (tx) => {
      let graduatedCount = 0;
      let heldBackCount = 0;

      if (gradIds.length > 0) {
        const stuRows = await tx
          .select({ id: studentProfiles.id, classId: studentProfiles.classId })
          .from(studentProfiles)
          .where(inArray(studentProfiles.id, gradIds));

        await tx
          .update(studentProfiles)
          .set({
            status: "Lulus",
            graduationYear: gradYear,
            updatedAt: new Date(),
          })
          .where(inArray(studentProfiles.id, gradIds));

        for (const s of stuRows) {
          const updatedEnroll = await tx
            .update(studentEnrollments)
            .set({ enrollmentStatus: "lulus", isActive: true, updatedAt: new Date() })
            .where(
              and(
                eq(studentEnrollments.studentId, s.id),
                eq(studentEnrollments.academicYearId, sourceAy.id),
                eq(studentEnrollments.semester, srcSemKey),
                eq(studentEnrollments.isActive, true)
              )
            )
            .returning({ id: studentEnrollments.id });

          if (updatedEnroll.length === 0) {
            await tx.insert(studentEnrollments).values({
              studentId: s.id,
              classId: s.classId,
              academicYearId: sourceAy.id,
              semester: srcSemKey,
              enrollmentStatus: "lulus",
              isActive: true,
              notes: `Lulus Tahun ${gradYear}`,
            });
          }
          graduatedCount++;
        }
      }

      if (holdIds.length > 0) {
        for (const sid of holdIds) {
          await tx
            .update(studentEnrollments)
            .set({ enrollmentStatus: "tinggal", updatedAt: new Date() })
            .where(
              and(
                eq(studentEnrollments.studentId, sid),
                eq(studentEnrollments.academicYearId, sourceAy.id),
                eq(studentEnrollments.semester, srcSemKey)
              )
            );
          heldBackCount++;
        }
      }

      return { graduatedCount, heldBackCount };
    });

    let deactivatedBillsCount = 0;
    if (input.deactivateKomiteBills !== false && gradIds.length > 0) {
      for (const sid of gradIds) {
        const res = await KomiteService.deactivateBillsOnStudentMutation(
          sid,
          `Lulus / Alumni Tahun ${gradYear} (TA ${sourceAy.tahunAjaran})`
        ).catch(() => []);
        deactivatedBillsCount += Array.isArray(res) ? res.length : 0;
      }
    }

    return {
      success: true,
      graduationYear: gradYear,
      ...result,
      deactivatedBillsCount,
    };
  }

  /**
   * Mode 2 - Step 2: Kenaikan Kelas X -> XI & XI -> XII (+ Tinggal Kelas)
   */
  static async executeYearPromote(input: {
    sourceAcademicYearId: string;
    sourceSemester?: string;
    targetAcademicYearId: string;
    targetSemester?: string;
    mappings: Array<{
      sourceClassId: string;
      targetClassId: string;
      excludeStudentIds?: string[];
    }>;
  }) {
    const [sourceAy] = await db.select().from(academicYears).where(eq(academicYears.id, input.sourceAcademicYearId)).limit(1);
    const [targetAy] = await db.select().from(academicYears).where(eq(academicYears.id, input.targetAcademicYearId)).limit(1);
    if (!sourceAy || !targetAy) {
      throw new AcademicPeriodError("Tahun Ajaran asal atau tujuan tidak ditemukan.", 404);
    }
    if (sourceAy.id === targetAy.id) {
      throw new AcademicPeriodError("Kenaikan kelas memerlukan Tahun Ajaran tujuan yang berbeda dari Tahun Ajaran asal.", 400);
    }

    const srcSemKey = normalizeSemesterKey(input.sourceSemester || "genap");
    const dstSemKey = normalizeSemesterKey(input.targetSemester || "ganjil");

    await AcademicPeriodService.assertSemesterUnlocked({
      academicYearId: targetAy.id,
      semester: dstSemKey,
    });

    const allClasses = await db.select({ id: classes.id, name: classes.name, kapasitas: classes.kapasitas }).from(classes);
    const classNameMap = new Map(allClasses.map((c) => [c.id, c.name]));
    const classBaseQuotaMap = new Map(allClasses.map((c) => [c.id, c.kapasitas]));

    const targetPeriodCfgs = await db
      .select({ classId: classPeriodConfigs.classId, kapasitas: classPeriodConfigs.kapasitas })
      .from(classPeriodConfigs)
      .where(
        and(
          eq(classPeriodConfigs.academicYearId, targetAy.id),
          eq(classPeriodConfigs.semester, dstSemKey)
        )
      );
    const periodQuotaMap = new Map(targetPeriodCfgs.map((cfg) => [cfg.classId, cfg.kapasitas]));

    const existingDstEnrollments = await db
      .select({ studentId: studentEnrollments.studentId, classId: studentEnrollments.classId })
      .from(studentEnrollments)
      .where(
        and(
          eq(studentEnrollments.academicYearId, targetAy.id),
          eq(studentEnrollments.semester, dstSemKey),
          eq(studentEnrollments.isActive, true)
        )
      );
    const dstCountByClass = new Map<string, Set<string>>();
    for (const r of existingDstEnrollments) {
      if (!r.classId) continue;
      if (!dstCountByClass.has(r.classId)) dstCountByClass.set(r.classId, new Set());
      dstCountByClass.get(r.classId)!.add(r.studentId);
    }

    const srcRoster = await getStudentsByClassAndPeriod({
      academicYearId: sourceAy.id,
      semester: srcSemKey,
    });

    // Enforce Hard Quota Limit (default 36, Permendikbudristek 47/2023) per target class before committing
    for (const mapping of input.mappings || []) {
      if (!mapping.sourceClassId || !mapping.targetClassId) continue;
      const targetClassName = classNameMap.get(mapping.targetClassId);
      if (!targetClassName) {
        throw new AcademicPeriodError("Kelas tujuan tidak valid.", 400);
      }
      const excludeSet = new Set(mapping.excludeStudentIds || []);
      const promotedFromClass = srcRoster.filter(
        (s) =>
          s.classId === mapping.sourceClassId &&
          isEnrollmentEligibleForSemesterCopy({
            enrollmentStatus: s.enrollmentStatus,
            studentStatus: s.status,
            isActive: true,
          }) &&
          !excludeSet.has(s.id)
      );
      if (promotedFromClass.length > 0) {
        const occupiedSet = dstCountByClass.get(mapping.targetClassId) || new Set<string>();
        const newAdds = promotedFromClass.filter((s) => !occupiedSet.has(s.id));
        const effectiveQuota = resolveEffectiveClassQuota(
          classBaseQuotaMap.get(mapping.targetClassId),
          periodQuotaMap.get(mapping.targetClassId)
        );
        const quotaCheck = evaluateClassQuotaHardLimit({
          className: targetClassName,
          currentActiveCount: occupiedSet.size,
          addingCount: newAdds.length,
          kapasitas: effectiveQuota,
        });
        if (!quotaCheck.allowed) {
          throw new AcademicPeriodError(quotaCheck.errorMessage || "Kuota rombel tujuan penuh.", 400);
        }
        for (const s of newAdds) occupiedSet.add(s.id);
        dstCountByClass.set(mapping.targetClassId, occupiedSet);
      }
    }

    const todayYmd = new Date().toISOString().slice(0, 10);

    const summary = await db.transaction(async (tx) => {
      let promotedCount = 0;
      let heldBackCount = 0;

      for (const mapping of input.mappings || []) {
        if (!mapping.sourceClassId || !mapping.targetClassId) continue;
        const targetClassName = classNameMap.get(mapping.targetClassId);
        if (!targetClassName) {
          throw new AcademicPeriodError("Kelas tujuan tidak valid.", 400);
        }
        const srcClassName = classNameMap.get(mapping.sourceClassId) || null;
        const excludeSet = new Set(mapping.excludeStudentIds || []);

        const classStudents = srcRoster.filter(
          (s) =>
            s.classId === mapping.sourceClassId &&
            isEnrollmentEligibleForSemesterCopy({
              enrollmentStatus: s.enrollmentStatus,
              studentStatus: s.status,
              isActive: true,
            })
        );

        for (const stu of classStudents) {
          const isHeldBack = excludeSet.has(stu.id);

          // Update snapshot periode lama
          const updOld = await tx
            .update(studentEnrollments)
            .set({
              enrollmentStatus: isHeldBack ? "tinggal" : "naik",
              isActive: true,
              updatedAt: new Date(),
            })
            .where(
              and(
                eq(studentEnrollments.studentId, stu.id),
                eq(studentEnrollments.academicYearId, sourceAy.id),
                eq(studentEnrollments.semester, srcSemKey),
                eq(studentEnrollments.isActive, true)
              )
            )
            .returning({ id: studentEnrollments.id });

          if (updOld.length === 0) {
            await tx.insert(studentEnrollments).values({
              studentId: stu.id,
              classId: mapping.sourceClassId,
              academicYearId: sourceAy.id,
              semester: srcSemKey,
              enrollmentStatus: isHeldBack ? "tinggal" : "naik",
              isActive: true,
            });
          }

          const destClassId = isHeldBack ? mapping.sourceClassId : mapping.targetClassId;
          const destClassName = isHeldBack ? srcClassName : targetClassName;
          const destEnrollStatus = isHeldBack ? "tinggal" : "aktif";

          // Insert or update destination enrollment (only active row for target period)
          const [existingDst] = await tx
            .select({ id: studentEnrollments.id })
            .from(studentEnrollments)
            .where(
              and(
                eq(studentEnrollments.studentId, stu.id),
                eq(studentEnrollments.academicYearId, targetAy.id),
                eq(studentEnrollments.semester, dstSemKey),
                eq(studentEnrollments.isActive, true)
              )
            )
            .limit(1);

          if (existingDst) {
            await tx
              .update(studentEnrollments)
              .set({
                classId: destClassId,
                enrollmentStatus: destEnrollStatus,
                updatedAt: new Date(),
              })
              .where(eq(studentEnrollments.id, existingDst.id));
          } else {
            await tx.insert(studentEnrollments).values({
              studentId: stu.id,
              classId: destClassId,
              academicYearId: targetAy.id,
              semester: dstSemKey,
              enrollmentStatus: destEnrollStatus,
              isActive: true,
              tanggalMasuk: todayYmd,
            });
          }

          // Update cache on student_profiles
          if (!isHeldBack) {
            await tx
              .update(studentProfiles)
              .set({
                classId: destClassId,
                className: destClassName,
                updatedAt: new Date(),
              })
              .where(eq(studentProfiles.id, stu.id));
            promotedCount++;
          } else {
            heldBackCount++;
          }
        }
      }

      return { promotedCount, heldBackCount };
    });

    return {
      success: true,
      targetAcademicYearId: targetAy.id,
      targetSemester: dstSemKey,
      ...summary,
    };
  }

  /**
   * Mode 2 - Step 3: Penetapan Wali Kelas Periode Baru + Aktivasi Tahun Ajaran Baru + Optional Kunci Arsip
   */
  static async executeYearHomerooms(input: {
    targetAcademicYearId: string;
    targetSemester?: string;
    assignments: Array<{ classId: string; employeeId: string | null }>;
    activateTargetPeriod?: boolean;
    lockSourceSemesterId?: string | null;
    userId?: string | null;
  }) {
    const [targetAy] = await db
      .select()
      .from(academicYears)
      .where(eq(academicYears.id, input.targetAcademicYearId))
      .limit(1);
    if (!targetAy) {
      throw new AcademicPeriodError("Tahun Ajaran tujuan tidak ditemukan.", 404);
    }

    const dstSemKey = normalizeSemesterKey(input.targetSemester || "ganjil");
    const [targetSem] = await db
      .select()
      .from(semesters)
      .where(
        and(
          eq(semesters.academicYearId, targetAy.id),
          eq(semesters.semester, dstSemKey)
        )
      )
      .limit(1);

    if (!targetSem) {
      throw new AcademicPeriodError(`Semester ${dstSemKey} pada TA ${targetAy.tahunAjaran} belum tersedia.`, 404);
    }
    if (targetSem.isLocked) {
      throw new AcademicPeriodError(`Semester tujuan (${targetSem.label} ${targetAy.tahunAjaran}) terkunci arsip.`, 403);
    }

    // Validate homeroom candidates strictly against role exclusivity & max tugas limits
    const validAssignments = (input.assignments || []).filter((a) => Boolean(a.classId));
    for (const a of validAssignments) {
      if (a.employeeId) {
        try {
          await validateHomeroomCandidate(a.employeeId, a.classId, {
            academicYearId: targetAy.id,
            semester: dstSemKey,
          });
        } catch (err: any) {
          throw new AcademicPeriodError(err?.message || "Validasi kandidat Wali Kelas gagal.", 400);
        }
      }
    }

    const isActivating = input.activateTargetPeriod !== false;

    await db.transaction(async (tx) => {
      let updatedHomerooms = 0;

      for (const a of validAssignments) {
        const [existing] = await tx
          .select({ id: classHomeroomAssignments.id })
          .from(classHomeroomAssignments)
          .where(
            and(
              eq(classHomeroomAssignments.classId, a.classId),
              eq(classHomeroomAssignments.academicYearId, targetAy.id),
              eq(classHomeroomAssignments.semester, dstSemKey)
            )
          )
          .limit(1);

        if (existing) {
          await tx
            .update(classHomeroomAssignments)
            .set({
              employeeId: a.employeeId || null,
              isActive: Boolean(a.employeeId),
              updatedAt: new Date(),
            })
            .where(eq(classHomeroomAssignments.id, existing.id));
        } else {
          await tx.insert(classHomeroomAssignments).values({
            classId: a.classId,
            employeeId: a.employeeId || null,
            academicYearId: targetAy.id,
            semester: dstSemKey,
            isActive: Boolean(a.employeeId),
          });
        }

        if (isActivating) {
          await tx
            .update(classes)
            .set({
              homeroomTeacherId: a.employeeId || null,
              updatedAt: new Date(),
            })
            .where(eq(classes.id, a.classId));
        }

        // Ensure target period recognizes assigned class as active in class_period_configs
        await tx
          .insert(classPeriodConfigs)
          .values({
            classId: a.classId,
            academicYearId: targetAy.id,
            semester: dstSemKey,
            isActive: true,
          })
          .onConflictDoUpdate({
            target: [classPeriodConfigs.classId, classPeriodConfigs.academicYearId, classPeriodConfigs.semester],
            set: { isActive: true, updatedAt: new Date() },
          });
        updatedHomerooms++;
      }

      if (isActivating) {
        await tx.update(academicYears).set({ isActive: false });
        await tx.update(academicYears).set({ isActive: true, updatedAt: new Date() }).where(eq(academicYears.id, targetAy.id));

        await tx.update(semesters).set({ isActive: false });
        await tx.update(semesters).set({ isActive: true, updatedAt: new Date() }).where(eq(semesters.id, targetSem.id));
      }

      if (input.lockSourceSemesterId) {
        if (!isActivating) {
          const [src] = await tx
            .select({ isActive: semesters.isActive })
            .from(semesters)
            .where(eq(semesters.id, input.lockSourceSemesterId))
            .limit(1);
          if (src?.isActive) {
            throw new AcademicPeriodError("Semester sumber tidak boleh dikunci selama masih menjadi periode aktif sistem.", 400);
          }
        }
        if (input.lockSourceSemesterId !== targetSem.id) {
          await tx
            .update(semesters)
            .set({
              isLocked: true,
              lockedAt: new Date(),
              lockedBy: input.userId || null,
              updatedAt: new Date(),
            })
            .where(eq(semesters.id, input.lockSourceSemesterId));
        }
      }

      return { updatedHomerooms };
    });

    if (isActivating) {
      await AcademicPeriodService.syncLegacyTargets(targetAy.tahunAjaran, dstSemKey);
    }
    const syncedEmployeesCount = await syncAllEmployeesRoles().catch(() => 0);

    return {
      success: true,
      assignedClassesCount: validAssignments.length,
      activatedPeriod: isActivating
        ? {
            academicYearId: targetAy.id,
            tahunAjaran: targetAy.tahunAjaran,
            semester: dstSemKey,
            semesterLabel: dstSemKey === "genap" ? "Genap" : "Ganjil",
          }
        : null,
      syncedEmployeesCount,
    };
  }
}
