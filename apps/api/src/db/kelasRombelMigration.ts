import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "./index";
import {
  academicYears,
  classHomeroomAssignments,
  classPeriodConfigs,
  classes,
  masterJurusan,
  masterTingkat,
  mutationRecords,
  semesters,
  siteSettings,
  studentEnrollments,
  studentProfiles,
} from "./schema";
import { deriveAcademicYearDefaults, mapStudentStatusToEnrollmentStatus } from "./academicPeriodMigration";
import { isStudentStatusMutatedOut } from "../modules/classes/rombelHelpers";
import { resolveMutationPeriodForDate, syncMutationRecordFromStudentStatus } from "../modules/mutation/periodSync";
import { ensureMutasiArchitectureAndReconcileV3, ensureMutasiSchemaColumns } from "./mutasiMigration";
import logger from "../lib/logger";

export function inferTingkatAndJurusanFromClassName(className?: string | null): {
  tingkatKode: "X" | "XI" | "XII" | null;
  jurusanKode: "UMUM" | "IPA" | "IPS" | "AGAMA" | "BAHASA";
} {
  const upper = String(className || "").trim().toUpperCase();

  let tingkatKode: "X" | "XI" | "XII" | null = null;
  if (/^(XII|12)(\b|[-_\s.])/.test(upper) || upper === "XII" || upper === "12") {
    tingkatKode = "XII";
  } else if (/^(XI|11)(\b|[-_\s.])/.test(upper) || upper === "XI" || upper === "11") {
    tingkatKode = "XI";
  } else if (/^(X|10)(\b|[-_\s.])/.test(upper) || upper === "X" || upper === "10") {
    tingkatKode = "X";
  }

  let jurusanKode: "UMUM" | "IPA" | "IPS" | "AGAMA" | "BAHASA" = "UMUM";
  if (/\b(IPA|MIA|MIPA|SAINS)\b/.test(upper)) {
    jurusanKode = "IPA";
  } else if (/\b(IPS|IIS|SOSHUM|SOSIAL)\b/.test(upper)) {
    jurusanKode = "IPS";
  } else if (/\b(AGAMA|PK|IIK|KEAGAMAAN|MAK|TAHFIDZ)\b/.test(upper)) {
    jurusanKode = "AGAMA";
  } else if (/\b(BAHASA|IBB|SAS|SASTRA)\b/.test(upper)) {
    jurusanKode = "BAHASA";
  }

  return { tingkatKode, jurusanKode };
}

/**
 * Opsi A+ Auto-Migration & Idempotent Seed/Backfill untuk Master Tingkat, Peminatan,
 * Kapasitas 36 (Permendikbudristek 47/2023), Histori Pindah Tengah Semester (partial unique index),
 * dan jejak konversi PPDB pada `student_profiles`.
 */
export async function ensureKelasRombelArchitecture() {
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "master_tingkat" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "angka" integer UNIQUE NOT NULL,
      "kode" varchar(10) UNIQUE NOT NULL,
      "nama_tingkat" varchar(60) NOT NULL,
      "fase" varchar(10) NOT NULL DEFAULT 'E',
      "urutan" integer NOT NULL DEFAULT 1,
      "is_active" boolean NOT NULL DEFAULT true,
      "created_at" timestamp DEFAULT now(),
      "updated_at" timestamp DEFAULT now()
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "master_jurusan" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "kode_jurusan" varchar(20) UNIQUE NOT NULL,
      "nama_jurusan" varchar(100) NOT NULL,
      "kurikulum" varchar(60) NOT NULL DEFAULT 'Kurikulum Merdeka',
      "deskripsi" text,
      "urutan" integer NOT NULL DEFAULT 1,
      "is_active" boolean NOT NULL DEFAULT true,
      "created_at" timestamp DEFAULT now(),
      "updated_at" timestamp DEFAULT now()
    );
  `);

  await db.execute(sql`
    ALTER TABLE "classes" ADD COLUMN IF NOT EXISTS "tingkat_id" uuid REFERENCES "master_tingkat"("id") ON DELETE SET NULL;
  `);
  await db.execute(sql`
    ALTER TABLE "classes" ADD COLUMN IF NOT EXISTS "jurusan_id" uuid REFERENCES "master_jurusan"("id") ON DELETE SET NULL;
  `);
  await db.execute(sql`
    ALTER TABLE "classes" ADD COLUMN IF NOT EXISTS "kapasitas" integer NOT NULL DEFAULT 36;
  `);
  await db.execute(sql`
    ALTER TABLE "classes" ADD COLUMN IF NOT EXISTS "kurikulum" varchar(60) NOT NULL DEFAULT 'Kurikulum Merdeka';
  `);
  await db.execute(sql`
    ALTER TABLE "classes" ADD COLUMN IF NOT EXISTS "jenis_rombel" varchar(30) NOT NULL DEFAULT 'reguler';
  `);
  await db.execute(sql`
    ALTER TABLE "classes" ADD COLUMN IF NOT EXISTS "is_active" boolean NOT NULL DEFAULT true;
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "class_period_configs" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "class_id" uuid NOT NULL REFERENCES "classes"("id") ON DELETE CASCADE,
      "academic_year_id" uuid NOT NULL REFERENCES "academic_years"("id") ON DELETE CASCADE,
      "semester" varchar(10) NOT NULL,
      "kapasitas" integer,
      "kurikulum" varchar(60),
      "is_active" boolean NOT NULL DEFAULT true,
      "notes" text,
      "created_at" timestamp DEFAULT now(),
      "updated_at" timestamp DEFAULT now()
    );
  `);
  await db.execute(sql`
    CREATE UNIQUE INDEX IF NOT EXISTS "idx_class_period_cfg_unique"
      ON "class_period_configs" ("class_id", "academic_year_id", "semester");
  `);

  await db.execute(sql`
    ALTER TABLE "student_profiles" ADD COLUMN IF NOT EXISTS "ppdb_pendaftar_id" uuid REFERENCES "ppdb_pendaftar"("id") ON DELETE SET NULL;
  `);

  await db.execute(sql`
    ALTER TABLE "student_enrollments" ADD COLUMN IF NOT EXISTS "is_active" boolean NOT NULL DEFAULT true;
  `);
  await db.execute(sql`
    ALTER TABLE "student_enrollments" ADD COLUMN IF NOT EXISTS "tanggal_masuk" date;
  `);
  await db.execute(sql`
    ALTER TABLE "student_enrollments" ADD COLUMN IF NOT EXISTS "tanggal_keluar" date;
  `);
  await db.execute(sql`
    ALTER TABLE "student_enrollments" ADD COLUMN IF NOT EXISTS "transfer_reason" text;
  `);

  // Normalize rows that were already marked pindah/keluar so partial unique index creates cleanly
  await db.execute(sql`
    UPDATE "student_enrollments"
    SET "is_active" = false
    WHERE LOWER(COALESCE("enrollment_status", '')) IN ('pindah', 'keluar')
      AND "is_active" = true;
  `);

  // Drop old single-row unique index & replace with partial unique index (1 active rombel per student per period)
  await db.execute(sql`DROP INDEX IF EXISTS "idx_enrollments_student_period";`);
  await db.execute(sql`
    CREATE UNIQUE INDEX IF NOT EXISTS "idx_enrollments_student_active_period"
      ON "student_enrollments" ("student_id", "academic_year_id", "semester")
      WHERE "is_active" = true;
  `);
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS "idx_enrollments_student_period_lookup"
      ON "student_enrollments" ("student_id", "academic_year_id", "semester");
  `);
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS "idx_enrollments_class_period_active"
      ON "student_enrollments" ("class_id", "academic_year_id", "semester", "is_active");
  `);

  await db.execute(sql`
    ALTER TABLE "mutation_records" ADD COLUMN IF NOT EXISTS "academic_year_id" uuid REFERENCES "academic_years"("id") ON DELETE SET NULL;
  `);
  await db.execute(sql`
    ALTER TABLE "mutation_records" ADD COLUMN IF NOT EXISTS "semester" varchar(10);
  `);
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS "idx_mutation_records_period"
      ON "mutation_records" ("academic_year_id", "semester");
  `);

  // Seed Master Tingkat & Jurusan + Backfill existing classes
  await db.transaction(async (tx) => {
    const tingkatSeeds = [
      { angka: 10, kode: "X", namaTingkat: "Kelas Sepuluh", fase: "E", urutan: 1 },
      { angka: 11, kode: "XI", namaTingkat: "Kelas Sebelas", fase: "F", urutan: 2 },
      { angka: 12, kode: "XII", namaTingkat: "Kelas Dua Belas", fase: "F", urutan: 3 },
    ];
    for (const seed of tingkatSeeds) {
      await tx.insert(masterTingkat).values(seed).onConflictDoNothing({ target: masterTingkat.kode });
    }

    const jurusanSeeds = [
      {
        kodeJurusan: "UMUM",
        namaJurusan: "Umum / Fase E",
        kurikulum: "Kurikulum Merdeka",
        deskripsi: "Kelompok belajar umum Fase E (Kelas X) atau paket reguler umum.",
        urutan: 1,
      },
      {
        kodeJurusan: "IPA",
        namaJurusan: "MIPA / Sains",
        kurikulum: "Kurikulum Merdeka",
        deskripsi: "Peminatan Paket Matematika & Ilmu Pengetahuan Alam (Fase F).",
        urutan: 2,
      },
      {
        kodeJurusan: "IPS",
        namaJurusan: "IPS / Sosial Humaniora",
        kurikulum: "Kurikulum Merdeka",
        deskripsi: "Peminatan Paket Ilmu Pengetahuan Sosial (Fase F).",
        urutan: 3,
      },
      {
        kodeJurusan: "AGAMA",
        namaJurusan: "Ilmu Keagamaan",
        kurikulum: "Kurikulum Merdeka",
        deskripsi: "Peminatan Paket Keagamaan Islam (Fase F).",
        urutan: 4,
      },
      {
        kodeJurusan: "BAHASA",
        namaJurusan: "Bahasa & Budaya",
        kurikulum: "Kurikulum Merdeka",
        deskripsi: "Peminatan Paket Bahasa & Sastra (Fase F).",
        urutan: 5,
      },
    ];
    for (const seed of jurusanSeeds) {
      await tx.insert(masterJurusan).values(seed).onConflictDoNothing({ target: masterJurusan.kodeJurusan });
    }

    const allTingkat = await tx.select().from(masterTingkat);
    const allJurusan = await tx.select().from(masterJurusan);
    const tingkatByKode = new Map(allTingkat.map((t) => [t.kode, t.id]));
    const jurusanByKode = new Map(allJurusan.map((j) => [j.kodeJurusan, j.id]));

    const clsRows = await tx
      .select({
        id: classes.id,
        name: classes.name,
        tingkatId: classes.tingkatId,
        jurusanId: classes.jurusanId,
      })
      .from(classes);

    for (const cls of clsRows) {
      if (cls.tingkatId && cls.jurusanId) continue;
      const inferred = inferTingkatAndJurusanFromClassName(cls.name);
      const nextTingkatId = cls.tingkatId || (inferred.tingkatKode ? tingkatByKode.get(inferred.tingkatKode) ?? null : null);
      const nextJurusanId = cls.jurusanId || (jurusanByKode.get(inferred.jurusanKode) ?? null);
      if (nextTingkatId !== cls.tingkatId || nextJurusanId !== cls.jurusanId) {
        await tx
          .update(classes)
          .set({
            tingkatId: nextTingkatId,
            jurusanId: nextJurusanId,
            updatedAt: new Date(),
          })
          .where(eq(classes.id, cls.id));
      }
    }
  });

  logger.info("Opsi A+ Kelas & Rombel master tables, partial index & backfill verified.");

  await reconcileAcademicPeriodRombels();
}

/**
 * Migrasi Idempoten Satu-Kali (`period_rombel_reconciled_v1`):
 * Memisahkan secara bersih 15 rombel aktif TA 2026/2027 Ganjil (memiliki wali kelas)
 * dari rombel tahun ajaran sebelumnya (TA 2025/2026 Genap) beserta anggota & alumni `Lulus`-nya,
 * agar tiap Tahun Ajaran & Semester hanya menampilkan rombel miliknya sendiri.
 */
export async function reconcileAcademicPeriodRombels() {
  const [marker] = await db
    .select({ value: siteSettings.value })
    .from(siteSettings)
    .where(eq(siteSettings.key, "period_rombel_reconciled_v1"))
    .limit(1);

  if (marker?.value === "true") {
    await reconcileMutasiPeriodData();
    await ensureMutasiArchitectureAndReconcileV3();
    return;
  }

  await db.transaction(async (tx) => {
    const [activeSem] = await tx
      .select({
        semesterId: semesters.id,
        academicYearId: semesters.academicYearId,
        semester: semesters.semester,
        tahunAjaran: academicYears.tahunAjaran,
      })
      .from(semesters)
      .innerJoin(academicYears, eq(semesters.academicYearId, academicYears.id))
      .where(eq(semesters.isActive, true))
      .limit(1);

    if (!activeSem) return;

    const activeSemKey = activeSem.semester === "genap" ? "genap" : "ganjil";
    const allClasses = await tx
      .select({
        id: classes.id,
        name: classes.name,
        homeroomTeacherId: classes.homeroomTeacherId,
        kapasitas: classes.kapasitas,
        kurikulum: classes.kurikulum,
        isActive: classes.isActive,
      })
      .from(classes);

    if (allClasses.length === 0) {
      await tx
        .insert(siteSettings)
        .values({ key: "period_rombel_reconciled_v1", value: "true", group: "system", updatedAt: new Date() })
        .onConflictDoNothing();
      return;
    }

    const activeHoms = await tx
      .select({
        classId: classHomeroomAssignments.classId,
        employeeId: classHomeroomAssignments.employeeId,
        isActive: classHomeroomAssignments.isActive,
      })
      .from(classHomeroomAssignments)
      .where(
        and(
          eq(classHomeroomAssignments.academicYearId, activeSem.academicYearId),
          eq(classHomeroomAssignments.semester, activeSemKey),
          eq(classHomeroomAssignments.isActive, true)
        )
      );

    const homClassIdSet = new Set<string>();
    for (const h of activeHoms) {
      if (h.employeeId && h.isActive) homClassIdSet.add(h.classId);
    }
    if (homClassIdSet.size === 0) {
      for (const c of allClasses) {
        if (c.homeroomTeacherId) homClassIdSet.add(c.id);
      }
    }

    const hasSplitBetweenActiveAndLegacy =
      activeSem.tahunAjaran.replace(/\s+/g, "") === "2026/2027" &&
      activeSemKey === "ganjil" &&
      homClassIdSet.size > 0 &&
      homClassIdSet.size < allClasses.length;

    if (hasSplitBetweenActiveAndLegacy) {
      // 1. Ensure 2025/2026 Academic Year & Ganjil/Genap semesters exist
      let [prevAy] = await tx
        .select()
        .from(academicYears)
        .where(eq(academicYears.tahunAjaran, "2025/2026"))
        .limit(1);

      if (!prevAy) {
        const defs = deriveAcademicYearDefaults("2025/2026");
        const [insertedPrevAy] = await tx
          .insert(academicYears)
          .values({
            tahunAjaran: defs.normalizedYear,
            kodeTahun: defs.kodeTahun,
            tanggalMulai: defs.ayStart,
            tanggalSelesai: defs.ayEnd,
            isActive: false,
            lastNisSequence: 0,
          })
          .returning();
        prevAy = insertedPrevAy;

        await tx
          .insert(semesters)
          .values([
            {
              academicYearId: prevAy.id,
              semester: "ganjil",
              label: "Ganjil",
              tanggalMulai: defs.ganjilStart,
              tanggalSelesai: defs.ganjilEnd,
              isActive: false,
              isLocked: true,
            },
            {
              academicYearId: prevAy.id,
              semester: "genap",
              label: "Genap",
              tanggalMulai: defs.genapStart,
              tanggalSelesai: defs.genapEnd,
              isActive: false,
              isLocked: true,
            },
          ])
          .onConflictDoNothing();
      } else {
        const defs = deriveAcademicYearDefaults("2025/2026", prevAy.tanggalMulai, prevAy.tanggalSelesai);
        await tx
          .insert(semesters)
          .values([
            {
              academicYearId: prevAy.id,
              semester: "ganjil",
              label: "Ganjil",
              tanggalMulai: defs.ganjilStart,
              tanggalSelesai: defs.ganjilEnd,
              isActive: false,
              isLocked: true,
            },
            {
              academicYearId: prevAy.id,
              semester: "genap",
              label: "Genap",
              tanggalMulai: defs.genapStart,
              tanggalSelesai: defs.genapEnd,
              isActive: false,
              isLocked: true,
            },
          ])
          .onConflictDoNothing();
      }

      const legacyClassIds = allClasses.filter((c) => !homClassIdSet.has(c.id)).map((c) => c.id);
      const activeClassIds = allClasses.filter((c) => homClassIdSet.has(c.id)).map((c) => c.id);
      const legacyClassIdSet = new Set(legacyClassIds);

      // 2. Configure class_period_configs cleanly for BOTH 2026/2027 Ganjil & 2025/2026 Genap
      for (const cls of allClasses) {
        const isCurrentActive = homClassIdSet.has(cls.id);
        await tx
          .insert(classPeriodConfigs)
          .values({
            classId: cls.id,
            academicYearId: activeSem.academicYearId,
            semester: "ganjil",
            kapasitas: cls.kapasitas ?? 36,
            kurikulum: cls.kurikulum || "Kurikulum Merdeka",
            isActive: isCurrentActive,
          })
          .onConflictDoUpdate({
            target: [classPeriodConfigs.classId, classPeriodConfigs.academicYearId, classPeriodConfigs.semester],
            set: { isActive: isCurrentActive, updatedAt: new Date() },
          });

        await tx
          .insert(classPeriodConfigs)
          .values({
            classId: cls.id,
            academicYearId: prevAy.id,
            semester: "genap",
            kapasitas: cls.kapasitas ?? 36,
            kurikulum: cls.kurikulum || "Kurikulum Merdeka",
            isActive: !isCurrentActive,
          })
          .onConflictDoUpdate({
            target: [classPeriodConfigs.classId, classPeriodConfigs.academicYearId, classPeriodConfigs.semester],
            set: { isActive: !isCurrentActive, updatedAt: new Date() },
          });
      }

      // Ensure active period homeroom assignments only cover active classes
      if (legacyClassIds.length > 0) {
        await tx
          .delete(classHomeroomAssignments)
          .where(
            and(
              eq(classHomeroomAssignments.academicYearId, activeSem.academicYearId),
              eq(classHomeroomAssignments.semester, "ganjil"),
              inArray(classHomeroomAssignments.classId, legacyClassIds)
            )
          );
      }

      // 3. Move legacy-class enrollments & graduated/mutated alumni enrollments out of 2026/2027 Ganjil -> 2025/2026 Genap
      const currentEnrollRows = await tx
        .select({
          id: studentEnrollments.id,
          studentId: studentEnrollments.studentId,
          classId: studentEnrollments.classId,
          enrollmentStatus: studentEnrollments.enrollmentStatus,
          studentStatus: studentProfiles.status,
          tanggalMasuk: studentEnrollments.tanggalMasuk,
        })
        .from(studentEnrollments)
        .innerJoin(studentProfiles, eq(studentEnrollments.studentId, studentProfiles.id))
        .where(
          and(
            eq(studentEnrollments.academicYearId, activeSem.academicYearId),
            eq(studentEnrollments.semester, "ganjil")
          )
        );

      const idsToDeleteFromActive: string[] = [];
      for (const row of currentEnrollRows) {
        const mappedStatus = mapStudentStatusToEnrollmentStatus(row.studentStatus);
        const isInLegacyClass = row.classId ? legacyClassIdSet.has(row.classId) : false;
        const isGraduatedOrInactive = mappedStatus !== "aktif";

        if (isInLegacyClass || isGraduatedOrInactive) {
          idsToDeleteFromActive.push(row.id);

          if (isInLegacyClass) {
            const [existingPrev] = await tx
              .select({ id: studentEnrollments.id })
              .from(studentEnrollments)
              .where(
                and(
                  eq(studentEnrollments.studentId, row.studentId),
                  eq(studentEnrollments.academicYearId, prevAy.id),
                  eq(studentEnrollments.semester, "genap"),
                  eq(studentEnrollments.isActive, true)
                )
              )
              .limit(1);

            if (!existingPrev) {
              await tx.insert(studentEnrollments).values({
                studentId: row.studentId,
                classId: row.classId,
                academicYearId: prevAy.id,
                semester: "genap",
                enrollmentStatus: mappedStatus === "lulus" ? "lulus" : row.enrollmentStatus || mappedStatus,
                isActive: true,
                tanggalMasuk: row.tanggalMasuk || prevAy.tanggalMulai,
                notes: "Dipindahkan dari rekonsiliasi TA 2025/2026 Genap",
              });
            }
          }
        }
      }

      if (idsToDeleteFromActive.length > 0) {
        for (let i = 0; i < idsToDeleteFromActive.length; i += 200) {
          await tx
            .delete(studentEnrollments)
            .where(inArray(studentEnrollments.id, idsToDeleteFromActive.slice(i, i + 200)));
        }
      }

      logger.info(
        `Period rombel reconciliation complete: ${activeClassIds.length} active rombels in 2026/2027 Ganjil, ${legacyClassIds.length} legacy rombels & ${idsToDeleteFromActive.length} enrollments moved to 2025/2026 Genap.`
      );
    } else {
      // Ensure active period at least has baseline configs for active classes
      for (const cls of allClasses) {
        await tx
          .insert(classPeriodConfigs)
          .values({
            classId: cls.id,
            academicYearId: activeSem.academicYearId,
            semester: activeSemKey,
            kapasitas: cls.kapasitas ?? 36,
            kurikulum: cls.kurikulum || "Kurikulum Merdeka",
            isActive: cls.isActive,
          })
          .onConflictDoNothing();
      }
    }

    // Mark reconciled
    const [existingMarker] = await tx
      .select({ key: siteSettings.key })
      .from(siteSettings)
      .where(eq(siteSettings.key, "period_rombel_reconciled_v1"))
      .limit(1);

    if (existingMarker) {
      await tx
        .update(siteSettings)
        .set({ value: "true", updatedAt: new Date() })
        .where(eq(siteSettings.key, "period_rombel_reconciled_v1"));
    } else {
      await tx
        .insert(siteSettings)
        .values({ key: "period_rombel_reconciled_v1", value: "true", group: "system", updatedAt: new Date() });
    }
  });

  await reconcileMutasiPeriodData();
  await ensureMutasiArchitectureAndReconcileV3();
}

/**
 * Migrasi Idempoten Satu-Kali (`mutasi_period_reconciled_v1`):
 * 1. Mengisi kolom `academic_year_id` & `semester` pada `mutation_records` lama yang masih NULL.
 * 2. Menurunkan status keanggotaan rombel siswa berstatus Mutasi/DO/Pindah/Keluar pada semester aktif
 *    (`enrollment_status = 'pindah'|'keluar'`, `is_active = false`) agar TIDAK ikut ditransisikan,
 *    serta menyinkronkan catatan resminya ke `mutation_records` pada periode aktif (`2026/2027 Ganjil`).
 */
export async function reconcileMutasiPeriodData() {
  await ensureMutasiSchemaColumns();
  const [marker] = await db
    .select({ value: siteSettings.value })
    .from(siteSettings)
    .where(eq(siteSettings.key, "mutasi_period_reconciled_v1"))
    .limit(1);

  if (marker?.value === "true") {
    return;
  }

  await db.transaction(async (tx) => {
    const [activeSem] = await tx
      .select({
        academicYearId: semesters.academicYearId,
        semester: semesters.semester,
        tanggalMulai: semesters.tanggalMulai,
      })
      .from(semesters)
      .where(eq(semesters.isActive, true))
      .limit(1);

    const activeSemKey = activeSem?.semester === "genap" ? "genap" : "ganjil";

    // 1. Backfill period metadata on existing mutation_records
    const unlinkedRecords = await tx
      .select({
        id: mutationRecords.id,
        effectiveDate: mutationRecords.effectiveDate,
        academicYearId: mutationRecords.academicYearId,
        semester: mutationRecords.semester,
      })
      .from(mutationRecords)
      .where(sql`${mutationRecords.academicYearId} IS NULL OR ${mutationRecords.semester} IS NULL`);

    for (const rec of unlinkedRecords) {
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

    // 2. Reconcile active-period enrollments & mutation_records for mutated-out/DO students
    if (activeSem) {
      const mutatedStudents = await tx
        .select({
          id: studentProfiles.id,
          status: studentProfiles.status,
          classId: studentProfiles.classId,
          className: studentProfiles.className,
          createdSource: studentProfiles.createdSource,
          updatedAt: studentProfiles.updatedAt,
        })
        .from(studentProfiles);

      const allClassRows = await tx.select({ id: classes.id, name: classes.name }).from(classes);
      const classNameMap = new Map(allClassRows.map((c) => [c.id, c.name]));

      let reconciledCount = 0;
      for (const stu of mutatedStudents) {
        if (!isStudentStatusMutatedOut(stu.status)) continue;
        // Guard: keep unassigned incoming NIS entry candidates out of departure reconciliation
        if (String(stu.status || "").trim().toLowerCase() === "mutasi" && stu.createdSource === "nis_module" && !stu.classId) {
          continue;
        }

        const mappedEnrollStatus = mapStudentStatusToEnrollmentStatus(stu.status);
        const exitDate = stu.updatedAt
          ? new Date(stu.updatedAt).toISOString().slice(0, 10)
          : new Date().toISOString().slice(0, 10);

        await tx
          .update(studentEnrollments)
          .set({
            enrollmentStatus: mappedEnrollStatus,
            isActive: false,
            tanggalKeluar: sql`COALESCE(${studentEnrollments.tanggalKeluar}, ${exitDate})`,
            transferReason: sql`COALESCE(${studentEnrollments.transferReason}, ${`Status ${stu.status || "Mutasi"} (rekonsiliasi periode)`})`,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(studentEnrollments.studentId, stu.id),
              eq(studentEnrollments.academicYearId, activeSem.academicYearId),
              eq(studentEnrollments.semester, activeSemKey),
              eq(studentEnrollments.isActive, true)
            )
          );

        const resolvedClsName = (stu.classId && classNameMap.get(stu.classId)) || stu.className || null;
        await syncMutationRecordFromStudentStatus({
          studentId: stu.id,
          nextStatus: stu.status,
          classId: stu.classId,
          className: resolvedClsName,
          createdSource: stu.createdSource,
          effectiveDate: exitDate,
          preferEffectiveDatePeriod: true,
          txDb: tx,
        });
        reconciledCount++;
      }

      logger.info(`Mutasi period reconciliation complete: ${reconciledCount} mutated/DO students synced to ${activeSemKey}.`);
    }

    const [existingMutMarker] = await tx
      .select({ key: siteSettings.key })
      .from(siteSettings)
      .where(eq(siteSettings.key, "mutasi_period_reconciled_v1"))
      .limit(1);

    if (existingMutMarker) {
      await tx
        .update(siteSettings)
        .set({ value: "true", updatedAt: new Date() })
        .where(eq(siteSettings.key, "mutasi_period_reconciled_v1"));
    } else {
      await tx
        .insert(siteSettings)
        .values({ key: "mutasi_period_reconciled_v1", value: "true", group: "system", updatedAt: new Date() });
    }
  });
}
