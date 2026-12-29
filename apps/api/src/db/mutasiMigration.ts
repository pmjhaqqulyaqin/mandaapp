import { and, asc, desc, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import { db } from "./index";
import {
  bukuIndukFinalStatus,
  classes,
  employeeMutationRecords,
  employees,
  mutationRecords,
  semesters,
  siteSettings,
  studentEnrollments,
  studentProfiles,
} from "./schema";
import { mapStudentStatusToEnrollmentStatus } from "./academicPeriodMigration";
import { normalizeSemesterKey } from "../modules/academic-periods/enrollmentSync";
import { isStudentStatusMutatedOut } from "../modules/classes/rombelHelpers";
import {
  resolveExitReasonMetadata,
  resolveMutationPeriodForDate,
} from "../modules/mutation/periodSync";
import logger from "../lib/logger";

/**
 * DDL Idempoten Murni (tanpa ORM query): menjamin seluruh kolom & tabel mutasi + employees
 * tersedia SEBELUM migrasi role sync (`syncAllEmployeesRoles`) maupun modul lain berjalan.
 */
export async function ensureMutasiSchemaColumns() {
  // 1. Columns on employees
  await db.execute(sql`
    ALTER TABLE "employees" ADD COLUMN IF NOT EXISTS "employment_status" varchar(40) DEFAULT 'GTT/Honorer';
  `);
  await db.execute(sql`
    ALTER TABLE "employees" ADD COLUMN IF NOT EXISTS "tmt_masuk" date;
  `);
  await db.execute(sql`
    ALTER TABLE "employees" ADD COLUMN IF NOT EXISTS "sk_pengangkatan" varchar(150);
  `);
  await db.execute(sql`
    ALTER TABLE "employees" ADD COLUMN IF NOT EXISTS "deleted_at" timestamp;
  `);
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS "idx_employees_deleted_at" ON "employees" ("deleted_at");
  `);

  // 2. Columns on mutation_records (including academic period columns for safety)
  await db.execute(sql`
    ALTER TABLE "mutation_records" ADD COLUMN IF NOT EXISTS "academic_year_id" uuid;
  `);
  await db.execute(sql`
    ALTER TABLE "mutation_records" ADD COLUMN IF NOT EXISTS "semester" varchar(10);
  `);
  await db.execute(sql`
    ALTER TABLE "mutation_records" ADD COLUMN IF NOT EXISTS "reason_code" varchar(50);
  `);
  await db.execute(sql`
    ALTER TABLE "mutation_records" ADD COLUMN IF NOT EXISTS "destination_address" text;
  `);
  await db.execute(sql`
    ALTER TABLE "mutation_records" ADD COLUMN IF NOT EXISTS "destination_npsn" varchar(30);
  `);
  await db.execute(sql`
    ALTER TABLE "mutation_records" ADD COLUMN IF NOT EXISTS "emis_mutation_code" varchar(100);
  `);
  await db.execute(sql`
    ALTER TABLE "mutation_records" ADD COLUMN IF NOT EXISTS "eoffice_surat_keluar_id" uuid;
  `);
  await db.execute(sql`
    ALTER TABLE "mutation_records" ADD COLUMN IF NOT EXISTS "deleted_at" timestamp;
  `);
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS "idx_mutation_records_period" ON "mutation_records" ("academic_year_id", "semester");
  `);
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS "idx_mutation_records_deleted_at" ON "mutation_records" ("deleted_at");
  `);

  // Safely attach FKs if referenced tables already exist
  await db.execute(sql`
    DO $$ BEGIN
      IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'surat_keluars')
         AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'mutation_records_eoffice_surat_keluar_id_fkey') THEN
        ALTER TABLE "mutation_records"
          ADD CONSTRAINT "mutation_records_eoffice_surat_keluar_id_fkey"
          FOREIGN KEY ("eoffice_surat_keluar_id") REFERENCES "surat_keluars"("id") ON DELETE SET NULL;
      END IF;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$;
  `);

  // 3. Employee mutation records table (GTK)
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "employee_mutation_records" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "employee_id" uuid NOT NULL REFERENCES "employees"("id") ON DELETE CASCADE,
      "type" varchar(30) NOT NULL,
      "reason_code" varchar(50),
      "effective_date" date,
      "sk_number" varchar(120),
      "origin_institution" varchar(255),
      "destination_institution" varchar(255),
      "reason" text,
      "handover_notes" text,
      "academic_year_id" uuid,
      "semester" varchar(10),
      "status" varchar(20) DEFAULT 'aktif',
      "document_url" varchar(500),
      "deleted_at" timestamp,
      "created_by" text REFERENCES "user"("id") ON DELETE SET NULL,
      "created_at" timestamp DEFAULT now(),
      "updated_at" timestamp DEFAULT now()
    );
  `);
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS "idx_emp_mut_emp" ON "employee_mutation_records" ("employee_id");
  `);
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS "idx_emp_mut_period" ON "employee_mutation_records" ("academic_year_id", "semester");
  `);
}

/**
 * Pure helper (unit-testable): decides which effectiveDate (clamped to Ganjil bounds if needed)
 * should be stamped when reconciling a Ganjil departure record.
 */
export function resolveClampedGanjilExitDate(params: {
  explicitLeaveDate?: string | null;
  recordEffectiveDate?: string | null;
  enrollmentExitDate?: string | null;
  studentUpdatedAt?: Date | string | null;
  ganjilStart?: string | null;
  ganjilEnd?: string | null;
}): string {
  const clean = (v?: Date | string | null) => {
    if (!v) return "";
    const s = v instanceof Date ? v.toISOString().slice(0, 10) : String(v).slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : "";
  };
  const gStart = clean(params.ganjilStart) || "2026-07-01";
  const gEnd = clean(params.ganjilEnd) || "2026-12-31";
  const candidates = [
    clean(params.explicitLeaveDate),
    clean(params.recordEffectiveDate),
    clean(params.enrollmentExitDate),
    clean(params.studentUpdatedAt),
  ].filter(Boolean);

  for (const d of candidates) {
    if (d >= gStart && d <= gEnd) return d;
  }
  return candidates[0] && candidates[0] < gStart ? gStart : gEnd;
}

/**
 * Pure helper (unit-testable): checks whether a student profile + enrollment history represents a
 * real departed/mutated student (excluding Alumni 'Lulus' and unassigned 'nis_module' drafts).
 */
export function isDepartedStudentCandidate(params: {
  studentStatus?: string | null;
  createdSource?: string | null;
  classId?: string | null;
  hasFinalLeaveRecord?: boolean;
  enrollments: Array<{
    academicYearId: string;
    semester: string;
    enrollmentStatus?: string | null;
    isActive?: boolean | null;
  }>;
  activeAcademicYearId?: string | null;
}): boolean {
  const st = String(params.studentStatus || "active").trim().toLowerCase();
  if (st === "lulus" || st === "graduated") return false;

  const isMutOut = isStudentStatusMutatedOut(st);
  const isLegacyNonAktif =
    (st === "nonaktif" || st === "tidak aktif") &&
    (Boolean(params.hasFinalLeaveRecord) ||
      params.enrollments.some((e) => !params.activeAcademicYearId || e.academicYearId === params.activeAcademicYearId));
  const hasDepartedEnroll = params.enrollments.some(
    (e) =>
      ["keluar", "pindah", "do", "mutasi"].includes(String(e.enrollmentStatus || "").trim().toLowerCase()) &&
      e.isActive === false
  );

  if (!isMutOut && !isLegacyNonAktif && !hasDepartedEnroll) return false;

  // Exclude pure NIS incoming placeholders with no class assignment, no enrollment history, and no exit form
  if (
    st === "mutasi" &&
    params.createdSource === "nis_module" &&
    !params.classId &&
    params.enrollments.length === 0 &&
    !params.hasFinalLeaveRecord
  ) {
    return false;
  }

  return true;
}

async function upsertSystemMarker(tx: any, key: string, value = "true") {
  const [existing] = await tx
    .select({ key: siteSettings.key })
    .from(siteSettings)
    .where(eq(siteSettings.key, key))
    .limit(1);
  if (existing) {
    await tx
      .update(siteSettings)
      .set({ value, updatedAt: new Date() })
      .where(eq(siteSettings.key, key));
  } else {
    await tx
      .insert(siteSettings)
      .values({ key, value, group: "system", updatedAt: new Date() });
  }
}

/**
 * Auto-migration & Reconciliation v3 (`mutasi_period_reconciled_v3`):
 * Dijalankan langsung dari startup migration agar tidak pernah ter-skip oleh early-return `kelasRombelMigration`.
 * 1. Menjamin kolom Dapodik/EMIS & soft-delete + `employee_mutation_records` tersedia.
 * 2. Menormalkan `mutation_records` (`status IS NULL` -> `'aktif'`, `semester` huruf kecil).
 * 3. Mengembalikan mutasi keluar Ganjil yang tercatat nyasar di `Genap` (atau belum memiliki record di `mutation_records`),
 *    memperbaiki `student_enrollments` Ganjil menjadi `pindah`/`keluar` (`is_active = false`),
 *    dan membersihkan enrollment nyasar di `Genap` agar daftar siswa aktif `Genap` tetap akurat.
 */
export async function ensureMutasiArchitectureAndReconcileV3() {
  await ensureMutasiSchemaColumns();

  const [v3Marker] = await db
    .select({ value: siteSettings.value })
    .from(siteSettings)
    .where(eq(siteSettings.key, "mutasi_period_reconciled_v3"))
    .limit(1);

  if (v3Marker?.value === "true") {
    return;
  }

  await db.transaction(async (tx) => {
    // 0. Normalize existing status/semester values on mutation_records
    await tx.execute(sql`
      UPDATE "mutation_records"
      SET "status" = 'aktif', "updated_at" = now()
      WHERE "status" IS NULL;
    `);
    await tx.execute(sql`
      UPDATE "mutation_records"
      SET "semester" = LOWER(TRIM("semester")), "updated_at" = now()
      WHERE "semester" IS NOT NULL AND "semester" <> LOWER(TRIM("semester"));
    `);

    const [activeSem] = await tx
      .select({
        academicYearId: semesters.academicYearId,
        semester: semesters.semester,
        tanggalMulai: semesters.tanggalMulai,
        tanggalSelesai: semesters.tanggalSelesai,
      })
      .from(semesters)
      .where(eq(semesters.isActive, true))
      .limit(1);

    const ganjilSem = activeSem
      ? (
          await tx
            .select({
              academicYearId: semesters.academicYearId,
              semester: semesters.semester,
              tanggalMulai: semesters.tanggalMulai,
              tanggalSelesai: semesters.tanggalSelesai,
            })
            .from(semesters)
            .where(
              and(
                eq(semesters.academicYearId, activeSem.academicYearId),
                sql`LOWER(TRIM(${semesters.semester})) = 'ganjil'`
              )
            )
            .limit(1)
        )[0]
      : undefined;

    const activeSemKey = activeSem ? normalizeSemesterKey(activeSem.semester) : "ganjil";

    const [allEnrollments, allFinalStatuses, allStudents, classRows] = await Promise.all([
      tx
        .select({
          id: studentEnrollments.id,
          studentId: studentEnrollments.studentId,
          classId: studentEnrollments.classId,
          academicYearId: studentEnrollments.academicYearId,
          semester: studentEnrollments.semester,
          enrollmentStatus: studentEnrollments.enrollmentStatus,
          isActive: studentEnrollments.isActive,
          tanggalMasuk: studentEnrollments.tanggalMasuk,
          tanggalKeluar: studentEnrollments.tanggalKeluar,
        })
        .from(studentEnrollments),
      tx
        .select({
          studentId: bukuIndukFinalStatus.studentId,
          statusType: bukuIndukFinalStatus.statusType,
          leaveClass: bukuIndukFinalStatus.leaveClass,
          destinationSchool: bukuIndukFinalStatus.destinationSchool,
          leaveReason: bukuIndukFinalStatus.leaveReason,
          leaveDate: bukuIndukFinalStatus.leaveDate,
        })
        .from(bukuIndukFinalStatus),
      tx.select().from(studentProfiles),
      tx.select({ id: classes.id, name: classes.name }).from(classes),
    ]);

    const clsMap = new Map(classRows.map((c) => [c.id, c.name]));
    const enrollsByStudent = new Map<string, typeof allEnrollments>();
    for (const e of allEnrollments) {
      const list = enrollsByStudent.get(e.studentId) || [];
      list.push(e);
      enrollsByStudent.set(e.studentId, list);
    }
    const finalStatusByStudent = new Map<string, (typeof allFinalStatuses)[number]>();
    for (const fsRow of allFinalStatuses) {
      finalStatusByStudent.set(fsRow.studentId, fsRow);
    }

    // 1. Backfill period metadata for records missing academicYearId/semester
    const nullPeriodRecords = await tx
      .select()
      .from(mutationRecords)
      .where(sql`${mutationRecords.academicYearId} IS NULL OR ${mutationRecords.semester} IS NULL`);

    for (const rec of nullPeriodRecords) {
      const stuEnrolls = enrollsByStudent.get(rec.studentId) || [];
      const hasGanjilEnroll = Boolean(
        ganjilSem &&
          stuEnrolls.some(
            (e) => e.academicYearId === ganjilSem.academicYearId && normalizeSemesterKey(e.semester) === "ganjil"
          )
      );
      const hasActiveGenapEnroll = Boolean(
        activeSem &&
          activeSemKey === "genap" &&
          stuEnrolls.some(
            (e) =>
              e.academicYearId === activeSem.academicYearId &&
              normalizeSemesterKey(e.semester) === "genap" &&
              e.isActive
          )
      );

      let resolved = await resolveMutationPeriodForDate({
        effectiveDate: rec.effectiveDate,
        txDb: tx,
      });
      if (rec.type === "keluar" && activeSemKey === "genap" && ganjilSem && hasGanjilEnroll && !hasActiveGenapEnroll) {
        resolved = { academicYearId: ganjilSem.academicYearId, semester: "ganjil" };
      }
      if (resolved) {
        await tx
          .update(mutationRecords)
          .set({
            academicYearId: rec.academicYearId || resolved.academicYearId,
            semester: rec.semester ? normalizeSemesterKey(rec.semester) : resolved.semester,
            updatedAt: new Date(),
          })
          .where(eq(mutationRecords.id, rec.id));
      }
    }

    // 2. Fix misassigned `keluar` mutation records created on Genap while originating in Ganjil
    const allKeluar = await tx
      .select({
        rec: mutationRecords,
        studentStatus: studentProfiles.status,
      })
      .from(mutationRecords)
      .innerJoin(studentProfiles, eq(mutationRecords.studentId, studentProfiles.id))
      .where(
        and(
          eq(mutationRecords.type, "keluar"),
          sql`COALESCE(${mutationRecords.status}, 'aktif') <> 'batal'`,
          isNull(mutationRecords.deletedAt)
        )
      );

    let fixedArchiveCount = 0;
    const studentsWithKeluarRecord = new Set<string>();

    for (const row of allKeluar) {
      const { rec } = row;
      studentsWithKeluarRecord.add(rec.studentId);

      const stuEnrolls = enrollsByStudent.get(rec.studentId) || [];
      const ganjilEnroll = ganjilSem
        ? stuEnrolls.find(
            (e) => e.academicYearId === ganjilSem.academicYearId && normalizeSemesterKey(e.semester) === "ganjil"
          )
        : undefined;
      const genapEnroll =
        activeSem && activeSemKey === "genap"
          ? stuEnrolls.find(
              (e) => e.academicYearId === activeSem.academicYearId && normalizeSemesterKey(e.semester) === "genap"
            )
          : undefined;

      const resolvedByDate = rec.effectiveDate
        ? await resolveMutationPeriodForDate({ effectiveDate: rec.effectiveDate, txDb: tx })
        : null;

      const isReconciliationReason = /rekonsiliasi/i.test(String(rec.reason || ""));
      const shouldMoveGenapToGanjil =
        Boolean(activeSem && activeSemKey === "genap" && ganjilSem) &&
        rec.academicYearId === activeSem!.academicYearId &&
        normalizeSemesterKey(rec.semester) === "genap" &&
        (resolvedByDate?.semester === "ganjil" ||
          (Boolean(ganjilEnroll) && (!genapEnroll || isReconciliationReason)));

      let targetAyId = rec.academicYearId;
      let targetSem = normalizeSemesterKey(rec.semester);

      if (shouldMoveGenapToGanjil && ganjilSem) {
        targetAyId = ganjilSem.academicYearId;
        targetSem = "ganjil";

        const finalRec = finalStatusByStudent.get(rec.studentId);
        const clampedDate = resolveClampedGanjilExitDate({
          explicitLeaveDate: finalRec?.leaveDate ? String(finalRec.leaveDate) : null,
          recordEffectiveDate: rec.effectiveDate ? String(rec.effectiveDate) : null,
          enrollmentExitDate: ganjilEnroll?.tanggalKeluar ? String(ganjilEnroll.tanggalKeluar) : null,
          ganjilStart: ganjilSem.tanggalMulai,
          ganjilEnd: ganjilSem.tanggalSelesai,
        });

        await tx
          .update(mutationRecords)
          .set({
            academicYearId: targetAyId,
            semester: "ganjil",
            effectiveDate: clampedDate,
            fromClass: rec.fromClass || (ganjilEnroll?.classId ? clsMap.get(ganjilEnroll.classId) || null : null),
            updatedAt: new Date(),
          })
          .where(eq(mutationRecords.id, rec.id));

        const mappedStatus = mapStudentStatusToEnrollmentStatus(row.studentStatus);
        const enrollExitStatus = mappedStatus === "pindah" || mappedStatus === "keluar" ? mappedStatus : "keluar";
        await tx
          .update(studentEnrollments)
          .set({
            enrollmentStatus: enrollExitStatus,
            isActive: false,
            tanggalKeluar: sql`COALESCE(${studentEnrollments.tanggalKeluar}, ${clampedDate})`,
            transferReason: sql`COALESCE(${studentEnrollments.transferReason}, ${rec.reason || `Status ${row.studentStatus}`})`,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(studentEnrollments.studentId, rec.studentId),
              eq(studentEnrollments.academicYearId, targetAyId),
              sql`LOWER(TRIM(${studentEnrollments.semester})) = 'ganjil'`
            )
          );

        if (activeSem) {
          await tx
            .delete(studentEnrollments)
            .where(
              and(
                eq(studentEnrollments.studentId, rec.studentId),
                eq(studentEnrollments.academicYearId, activeSem.academicYearId),
                sql`LOWER(TRIM(${studentEnrollments.semester})) = 'genap'`
              )
            );
        }

        fixedArchiveCount++;
      } else if (targetAyId && targetSem) {
        const mappedStatus = mapStudentStatusToEnrollmentStatus(row.studentStatus);
        if (mappedStatus === "pindah" || mappedStatus === "keluar") {
          await tx
            .update(studentEnrollments)
            .set({
              enrollmentStatus: mappedStatus,
              isActive: false,
              tanggalKeluar: sql`COALESCE(${studentEnrollments.tanggalKeluar}, ${rec.effectiveDate || new Date().toISOString().slice(0, 10)})`,
              updatedAt: new Date(),
            })
            .where(
              and(
                eq(studentEnrollments.studentId, rec.studentId),
                eq(studentEnrollments.academicYearId, targetAyId),
                sql`LOWER(TRIM(${studentEnrollments.semester})) = ${targetSem}`,
                eq(studentEnrollments.isActive, true)
              )
            );
        }
      }
    }

    // 3. Ensure ALL departed students missing from `mutation_records` (including the 13 Ganjil students) are synced
    if (activeSem) {
      const fallbackPeriod = activeSemKey === "genap" && ganjilSem ? ganjilSem : activeSem;

      for (const stu of allStudents) {
        if (studentsWithKeluarRecord.has(stu.id)) continue;

        const stuEnrolls = enrollsByStudent.get(stu.id) || [];
        const finalRec = finalStatusByStudent.get(stu.id);
        const hasFinalLeaveRecord = Boolean(
          finalRec && ["pindah", "keluar"].includes(String(finalRec.statusType || "").trim().toLowerCase())
        );

        if (
          !isDepartedStudentCandidate({
            studentStatus: stu.status,
            createdSource: stu.createdSource,
            classId: stu.classId,
            hasFinalLeaveRecord,
            enrollments: stuEnrolls,
            activeAcademicYearId: activeSem.academicYearId,
          })
        ) {
          continue;
        }

        const ganjilEnroll = ganjilSem
          ? stuEnrolls.find(
              (e) => e.academicYearId === ganjilSem.academicYearId && normalizeSemesterKey(e.semester) === "ganjil"
            )
          : undefined;
        const genapEnroll =
          activeSemKey === "genap"
            ? stuEnrolls.find(
                (e) => e.academicYearId === activeSem.academicYearId && normalizeSemesterKey(e.semester) === "genap"
              )
            : undefined;

        let targetPeriod = {
          academicYearId: fallbackPeriod.academicYearId,
          semester: normalizeSemesterKey(fallbackPeriod.semester),
        };
        let effDate: string;

        if (activeSemKey === "genap" && ganjilSem && (ganjilEnroll || !genapEnroll?.isActive)) {
          targetPeriod = { academicYearId: ganjilSem.academicYearId, semester: "ganjil" };
          effDate = resolveClampedGanjilExitDate({
            explicitLeaveDate: finalRec?.leaveDate ? String(finalRec.leaveDate) : null,
            enrollmentExitDate: ganjilEnroll?.tanggalKeluar ? String(ganjilEnroll.tanggalKeluar) : null,
            studentUpdatedAt: stu.updatedAt,
            ganjilStart: ganjilSem.tanggalMulai,
            ganjilEnd: ganjilSem.tanggalSelesai,
          });
        } else {
          const rawExitDate =
            (finalRec?.leaveDate && String(finalRec.leaveDate).slice(0, 10)) ||
            (stu.updatedAt ? new Date(stu.updatedAt).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10));
          const resolved = await resolveMutationPeriodForDate({ effectiveDate: rawExitDate, txDb: tx });
          if (resolved) targetPeriod = resolved;
          effDate = rawExitDate;
        }

        const meta = resolveExitReasonMetadata({
          keluarStatus: hasFinalLeaveRecord ? finalRec?.statusType : stu.status,
          reasonText: finalRec?.leaveReason || null,
        });
        const fromClassName =
          (ganjilEnroll?.classId && clsMap.get(ganjilEnroll.classId)) ||
          finalRec?.leaveClass ||
          (stu.classId && clsMap.get(stu.classId)) ||
          stu.className ||
          null;

        await tx.insert(mutationRecords).values({
          studentId: stu.id,
          type: "keluar",
          reasonCode: meta.reasonCode,
          fromClass: fromClassName,
          toSchool: finalRec?.destinationSchool || null,
          reason: finalRec?.leaveReason || `Status ${stu.status || meta.studentStatus} (rekonsiliasi arsip)`,
          effectiveDate: effDate,
          status: "aktif",
          academicYearId: targetPeriod.academicYearId,
          semester: targetPeriod.semester,
        });

        const enrollExitStatus =
          mapStudentStatusToEnrollmentStatus(stu.status) === "pindah" ? "pindah" : "keluar";
        await tx
          .update(studentEnrollments)
          .set({
            enrollmentStatus: enrollExitStatus,
            isActive: false,
            tanggalKeluar: sql`COALESCE(${studentEnrollments.tanggalKeluar}, ${effDate})`,
            transferReason: sql`COALESCE(${studentEnrollments.transferReason}, ${finalRec?.leaveReason || `Status ${stu.status || "Mutasi"}`})`,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(studentEnrollments.studentId, stu.id),
              eq(studentEnrollments.academicYearId, targetPeriod.academicYearId),
              sql`LOWER(TRIM(${studentEnrollments.semester})) = ${targetPeriod.semester}`
            )
          );

        if (activeSemKey === "genap" && targetPeriod.semester === "ganjil") {
          await tx
            .delete(studentEnrollments)
            .where(
              and(
                eq(studentEnrollments.studentId, stu.id),
                eq(studentEnrollments.academicYearId, activeSem.academicYearId),
                sql`LOWER(TRIM(${studentEnrollments.semester})) = 'genap'`
              )
            );
        }

        studentsWithKeluarRecord.add(stu.id);
        fixedArchiveCount++;
      }
    }

    // 4. Backfill reasonCode on all existing mutation_records where NULL
    const missingCodes = await tx
      .select({
        id: mutationRecords.id,
        type: mutationRecords.type,
        reason: mutationRecords.reason,
        studentStatus: studentProfiles.status,
      })
      .from(mutationRecords)
      .leftJoin(studentProfiles, eq(mutationRecords.studentId, studentProfiles.id))
      .where(isNull(mutationRecords.reasonCode));

    for (const r of missingCodes) {
      let code = "MUTASI";
      if (r.type === "masuk") code = "MASUK_PINDAHAN";
      else if (r.type === "internal") code = "PINDAH_ROMBEL";
      else {
        code = resolveExitReasonMetadata({
          keluarStatus: r.studentStatus,
          reasonText: r.reason,
        }).reasonCode;
      }
      await tx
        .update(mutationRecords)
        .set({ reasonCode: code, updatedAt: new Date() })
        .where(eq(mutationRecords.id, r.id));
    }

    await upsertSystemMarker(tx, "mutasi_period_reconciled_v1", "true");
    await upsertSystemMarker(tx, "mutasi_period_reconciled_v2", "true");
    await upsertSystemMarker(tx, "mutasi_period_reconciled_v3", "true");

    logger.info(`Mutasi reconciliation v3 complete (${fixedArchiveCount} historical records restored/synced).`);
  });
}

// Backward-compatible export alias
export const ensureMutasiArchitectureAndReconcileV2 = ensureMutasiArchitectureAndReconcileV3;
