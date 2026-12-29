import { and, asc, desc, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import { db } from "./index";
import {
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
 * Auto-migration & Reconciliation v2 (`mutasi_period_reconciled_v2`):
 * 1. Menjamin kolom baru Dapodik/EMIS & soft-delete tersedia pada `mutation_records` & `employees`,
 *    serta membentuk tabel `employee_mutation_records`.
 * 2. Memperbaiki bug v1 ketika `reconcileMutasiPeriodData()` berjalan setelah semester berpindah ke Genap:
 *    memindahkan catatan mutasi `Ganjil` (berdasarkan `effectiveDate` & status pre-Genap) dari `Genap` ke `Ganjil`,
 *    mengupdate `student_enrollments` di `Ganjil` menjadi `pindah`/`keluar` (`is_active = false`),
 *    dan membersihkan enrollment aktif/non-aktif nyasar di `Genap` untuk siswa yang sudah mutasi di `Ganjil`.
 * 3. Mengisi `reason_code` default & `academic_year_id`/`semester` pada mutasi `internal` yang belum terisi.
 */
export async function ensureMutasiArchitectureAndReconcileV2() {
  await ensureMutasiSchemaColumns();

  const [v2Marker] = await db
    .select({ value: siteSettings.value })
    .from(siteSettings)
    .where(eq(siteSettings.key, "mutasi_period_reconciled_v2"))
    .limit(1);

  if (v2Marker?.value === "true") {
    return;
  }

  await db.transaction(async (tx) => {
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

    // 1. Backfill period metadata for internal/masuk records missing academicYearId/semester
    const nullPeriodRecords = await tx
      .select()
      .from(mutationRecords)
      .where(sql`${mutationRecords.academicYearId} IS NULL OR ${mutationRecords.semester} IS NULL`);

    for (const rec of nullPeriodRecords) {
      const resolved = await resolveMutationPeriodForDate({
        effectiveDate: rec.effectiveDate,
        txDb: tx,
      });
      if (resolved) {
        await tx
          .update(mutationRecords)
          .set({
            academicYearId: rec.academicYearId || resolved.academicYearId,
            semester: rec.semester || resolved.semester,
            updatedAt: new Date(),
          })
          .where(eq(mutationRecords.id, rec.id));
      }
    }

    // 2. Fix misassigned `keluar` mutation records created when server booted on Genap while effectiveDate falls in Ganjil
    const allKeluar = await tx
      .select({
        rec: mutationRecords,
        studentStatus: studentProfiles.status,
        classId: studentProfiles.classId,
        className: studentProfiles.className,
        createdSource: studentProfiles.createdSource,
      })
      .from(mutationRecords)
      .innerJoin(studentProfiles, eq(mutationRecords.studentId, studentProfiles.id))
      .where(and(eq(mutationRecords.type, "keluar"), ne(mutationRecords.status, "batal")));

    let fixedArchiveCount = 0;
    for (const row of allKeluar) {
      const { rec } = row;
      const resolvedByDate = rec.effectiveDate
        ? await resolveMutationPeriodForDate({ effectiveDate: rec.effectiveDate, txDb: tx })
        : null;

      let targetAyId = rec.academicYearId;
      let targetSem = rec.semester;

      if (
        resolvedByDate &&
        activeSem &&
        activeSem.semester === "genap" &&
        rec.academicYearId === activeSem.academicYearId &&
        rec.semester === "genap" &&
        resolvedByDate.semester === "ganjil"
      ) {
        // Record was wrongly stamped into Genap while its effectiveDate falls in Ganjil!
        targetAyId = resolvedByDate.academicYearId;
        targetSem = resolvedByDate.semester;

        await tx
          .update(mutationRecords)
          .set({
            academicYearId: targetAyId,
            semester: targetSem,
            updatedAt: new Date(),
          })
          .where(eq(mutationRecords.id, rec.id));

        // Ensure Ganjil enrollment is marked inactive/pindah|keluar
        const mappedStatus = mapStudentStatusToEnrollmentStatus(row.studentStatus);
        await tx
          .update(studentEnrollments)
          .set({
            enrollmentStatus: mappedStatus,
            isActive: false,
            tanggalKeluar: sql`COALESCE(${studentEnrollments.tanggalKeluar}, ${rec.effectiveDate || new Date().toISOString().slice(0, 10)})`,
            transferReason: sql`COALESCE(${studentEnrollments.transferReason}, ${rec.reason || `Status ${row.studentStatus}`})`,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(studentEnrollments.studentId, rec.studentId),
              eq(studentEnrollments.academicYearId, targetAyId),
              eq(studentEnrollments.semester, "ganjil")
            )
          );

        // Clean up any spurious Genap enrollment copied during pre-fix transition (only if auto-reconciled or active)
        await tx
          .delete(studentEnrollments)
          .where(
            and(
              eq(studentEnrollments.studentId, rec.studentId),
              eq(studentEnrollments.academicYearId, activeSem.academicYearId),
              eq(studentEnrollments.semester, "genap")
            )
          );

        fixedArchiveCount++;
      } else if (targetAyId && targetSem) {
        // Make sure enrollment in that record's own period also reflects departure if still marked 'aktif'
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
                eq(studentEnrollments.semester, targetSem),
                eq(studentEnrollments.isActive, true)
              )
            );
        }
      }
    }

    // 3. Also ensure any student who currently holds Mutasi/DO status and only has an enrollment in Ganjil (no Genap active, no mutation record yet) gets synced to Ganjil
    if (activeSem) {
      const [ganjilSem] = await tx
        .select({ academicYearId: semesters.academicYearId, semester: semesters.semester })
        .from(semesters)
        .where(and(eq(semesters.academicYearId, activeSem.academicYearId), eq(semesters.semester, "ganjil")))
        .limit(1);

      const fallbackPeriod = activeSem.semester === "genap" && ganjilSem ? ganjilSem : activeSem;
      const mutatedStudents = await tx.select().from(studentProfiles);
      const classRows = await tx.select({ id: classes.id, name: classes.name }).from(classes);
      const clsMap = new Map(classRows.map((c) => [c.id, c.name]));

      for (const stu of mutatedStudents) {
        if (!isStudentStatusMutatedOut(stu.status)) continue;
        if (String(stu.status || "").toLowerCase() === "mutasi" && stu.createdSource === "nis_module" && !stu.classId) continue;

        const existingRecs = await tx
          .select({ id: mutationRecords.id })
          .from(mutationRecords)
          .where(
            and(
              eq(mutationRecords.studentId, stu.id),
              eq(mutationRecords.type, "keluar"),
              ne(mutationRecords.status, "batal"),
              isNull(mutationRecords.deletedAt)
            )
          )
          .limit(1);

        if (existingRecs.length === 0) {
          const exitDate = stu.updatedAt
            ? new Date(stu.updatedAt).toISOString().slice(0, 10)
            : new Date().toISOString().slice(0, 10);
          const resolved = (await resolveMutationPeriodForDate({ effectiveDate: exitDate, txDb: tx })) || {
            academicYearId: fallbackPeriod.academicYearId,
            semester: fallbackPeriod.semester as "ganjil" | "genap",
          };
          const meta = resolveExitReasonMetadata({ keluarStatus: stu.status });
          await tx.insert(mutationRecords).values({
            studentId: stu.id,
            type: "keluar",
            reasonCode: meta.reasonCode,
            fromClass: (stu.classId && clsMap.get(stu.classId)) || stu.className || null,
            reason: `Status ${stu.status} (rekonsiliasi arsip)`,
            effectiveDate: exitDate,
            status: "aktif",
            academicYearId: resolved.academicYearId,
            semester: resolved.semester,
          });
          fixedArchiveCount++;
        }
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

    // Mark v2 reconciled
    const [existingMarker] = await tx
      .select({ key: siteSettings.key })
      .from(siteSettings)
      .where(eq(siteSettings.key, "mutasi_period_reconciled_v2"))
      .limit(1);

    if (existingMarker) {
      await tx
        .update(siteSettings)
        .set({ value: "true", updatedAt: new Date() })
        .where(eq(siteSettings.key, "mutasi_period_reconciled_v2"));
    } else {
      await tx
        .insert(siteSettings)
        .values({ key: "mutasi_period_reconciled_v2", value: "true", group: "system", updatedAt: new Date() });
    }

    logger.info(`Mutasi reconciliation v2 complete (${fixedArchiveCount} historical records restored/synced).`);
  });
}
