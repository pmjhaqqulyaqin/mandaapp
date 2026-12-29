import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { db } from './index';
import { academicYears, cardSettings, classHomeroomAssignments, classes, semesters, siteSettings, studentEnrollments, studentProfiles, ujian } from './schema';
import { ensureKelasRombelArchitecture } from './kelasRombelMigration';
import logger from '../lib/logger';

export function deriveAcademicYearDefaults(tahunAjaran: string, existingStart?: string | null, existingEnd?: string | null) {
  const match = String(tahunAjaran || '').match(/(\d{4})\s*\/\s*(\d{4})/);
  const nowYear = new Date().getFullYear();
  const y1 = match ? Number(match[1]) : nowYear;
  const y2 = match ? Number(match[2]) : y1 + 1;
  const normalizedYear = `${y1}/${y2}`;
  const kodeTahun = String(y1).slice(-2);

  const ayStart = existingStart ? String(existingStart).slice(0, 10) : `${y1}-07-01`;
  const ayEnd = existingEnd ? String(existingEnd).slice(0, 10) : `${y2}-06-30`;

  return {
    normalizedYear,
    kodeTahun,
    ayStart,
    ayEnd,
    ganjilStart: ayStart,
    ganjilEnd: `${y1}-12-31`,
    genapStart: `${y2}-01-01`,
    genapEnd: ayEnd,
  };
}

/**
 * Memastikan tabel master `semesters` tersedia & tersinkronisasi aman (Single Source of Truth)
 * tanpa menghapus atau merusak data transaksi yang sudah ada.
 */
export async function ensureAcademicPeriodsMaster() {
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "semesters" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "academic_year_id" uuid NOT NULL REFERENCES "academic_years"("id") ON DELETE CASCADE,
      "semester" varchar(10) NOT NULL,
      "label" varchar(20) NOT NULL,
      "tanggal_mulai" date,
      "tanggal_selesai" date,
      "is_active" boolean NOT NULL DEFAULT false,
      "is_locked" boolean NOT NULL DEFAULT false,
      "locked_at" timestamp,
      "locked_by" text REFERENCES "user"("id") ON DELETE SET NULL,
      "created_at" timestamp DEFAULT now(),
      "updated_at" timestamp DEFAULT now()
    );
  `);

  await db.execute(sql`
    CREATE UNIQUE INDEX IF NOT EXISTS "idx_semesters_ay_sem" ON "semesters" ("academic_year_id", "semester");
  `);
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS "idx_semesters_active" ON "semesters" ("is_active");
  `);

  await db.execute(sql`
    ALTER TABLE "card_settings" ADD COLUMN IF NOT EXISTS "use_global_academic_year" boolean DEFAULT true;
  `);
  await db.execute(sql`
    UPDATE "card_settings" SET "use_global_academic_year" = true WHERE "use_global_academic_year" IS NULL;
  `);

  await db.execute(sql`
    ALTER TABLE "ujian" ADD COLUMN IF NOT EXISTS "academic_year_id" uuid REFERENCES "academic_years"("id") ON DELETE SET NULL;
  `);
  await db.execute(sql`
    ALTER TABLE "ujian" ADD COLUMN IF NOT EXISTS "semester_id" uuid REFERENCES "semesters"("id") ON DELETE SET NULL;
  `);

  await db.transaction(async (tx) => {
    const settingRows = await tx
      .select({ key: siteSettings.key, value: siteSettings.value })
      .from(siteSettings)
      .where(inArray(siteSettings.key, ['active_academic_year', 'active_semester']));

    const settingsMap: Record<string, string> = {};
    for (const row of settingRows) {
      if (row.key && row.value) settingsMap[row.key] = row.value.trim();
    }

    let years = await tx.select().from(academicYears).orderBy(desc(academicYears.createdAt));
    const existingSems = await tx.select().from(semesters);
    const activeSemRows = existingSems.filter((s) => s.isActive);

    // Ensure every academic year has both ganjil & genap child rows
    const ensureSemestersForYear = async (ay: typeof academicYears.$inferSelect) => {
      const defs = deriveAcademicYearDefaults(ay.tahunAjaran, ay.tanggalMulai, ay.tanggalSelesai);
      for (const def of [
        { semester: 'ganjil', label: 'Ganjil', start: defs.ganjilStart, end: defs.ganjilEnd },
        { semester: 'genap', label: 'Genap', start: defs.genapStart, end: defs.genapEnd },
      ]) {
        await tx
          .insert(semesters)
          .values({
            academicYearId: ay.id,
            semester: def.semester,
            label: def.label,
            tanggalMulai: def.start,
            tanggalSelesai: def.end,
            isActive: false,
            isLocked: false,
          })
          .onConflictDoNothing();
      }
    };

    let targetActiveYear: typeof academicYears.$inferSelect | undefined;
    let targetActiveSemesterKey: 'ganjil' | 'genap' =
      (settingsMap['active_semester'] || '').toLowerCase() === 'genap' ? 'genap' : 'ganjil';

    if (activeSemRows.length === 0) {
      // First-time reconciliation: align academic_years + semesters from site_settings or active year
      const settingYear = (settingsMap['active_academic_year'] || '').replace(/\s+/g, '');
      if (settingYear) {
        targetActiveYear = years.find((y) => y.tahunAjaran.replace(/\s+/g, '') === settingYear);
        if (!targetActiveYear && /^\d{4}\/\d{4}$/.test(settingYear)) {
          const defs = deriveAcademicYearDefaults(settingYear);
          const [inserted] = await tx
            .insert(academicYears)
            .values({
              tahunAjaran: defs.normalizedYear,
              kodeTahun: defs.kodeTahun,
              tanggalMulai: defs.ayStart,
              tanggalSelesai: defs.ayEnd,
              isActive: true,
              lastNisSequence: 0,
            })
            .returning();
          targetActiveYear = inserted;
          years = [inserted, ...years];
        }
      }

      if (!targetActiveYear) {
        targetActiveYear = years.find((y) => y.isActive) || years[0];
      }

      if (!targetActiveYear) {
        const defs = deriveAcademicYearDefaults('2026/2027');
        const [inserted] = await tx
          .insert(academicYears)
          .values({
            tahunAjaran: defs.normalizedYear,
            kodeTahun: defs.kodeTahun,
            tanggalMulai: defs.ayStart,
            tanggalSelesai: defs.ayEnd,
            isActive: true,
            lastNisSequence: 0,
          })
          .returning();
        targetActiveYear = inserted;
        years = [inserted];
      }

      for (const ay of years) {
        await ensureSemestersForYear(ay);
      }

      await tx.update(academicYears).set({ isActive: false });
      await tx.update(academicYears).set({ isActive: true }).where(eq(academicYears.id, targetActiveYear.id));

      await tx.update(semesters).set({ isActive: false });
      await tx
        .update(semesters)
        .set({ isActive: true })
        .where(and(eq(semesters.academicYearId, targetActiveYear.id), eq(semesters.semester, targetActiveSemesterKey)));
    } else {
      // Subsequent restarts: preserve currently active semester & ensure invariants
      for (const ay of years) {
        await ensureSemestersForYear(ay);
      }

      const primarySem = activeSemRows[0];
      targetActiveSemesterKey = primarySem.semester === 'genap' ? 'genap' : 'ganjil';
      targetActiveYear = years.find((y) => y.id === primarySem.academicYearId) || years.find((y) => y.isActive) || years[0];

      if (activeSemRows.length > 1) {
        await tx.update(semesters).set({ isActive: false });
        await tx.update(semesters).set({ isActive: true }).where(eq(semesters.id, primarySem.id));
      }
      if (targetActiveYear) {
        const activeYearsCount = years.filter((y) => y.isActive).length;
        if (!targetActiveYear.isActive || activeYearsCount !== 1) {
          await tx.update(academicYears).set({ isActive: false });
          await tx.update(academicYears).set({ isActive: true }).where(eq(academicYears.id, targetActiveYear.id));
        }
      }
    }

    // Backfill ujian links to academic_year_id / semester_id when empty
    const allYears = await tx.select().from(academicYears);
    const allSems = await tx.select().from(semesters);
    const yearByLabel = new Map(allYears.map((y) => [y.tahunAjaran.replace(/\s+/g, ''), y]));
    const semByKey = new Map(allSems.map((s) => [`${s.academicYearId}|${s.semester.toLowerCase()}`, s]));

    const unlinkedUjians = await tx
      .select({ id: ujian.id, tahunAjaran: ujian.tahunAjaran, semester: ujian.semester })
      .from(ujian)
      .where(sql`${ujian.academicYearId} IS NULL OR ${ujian.semesterId} IS NULL`);

    for (const u of unlinkedUjians) {
      const matchedYear = yearByLabel.get((u.tahunAjaran || '').replace(/\s+/g, ''));
      if (!matchedYear) continue;
      const semKey = (u.semester || '').toLowerCase().includes('genap') ? 'genap' : 'ganjil';
      const matchedSem = semByKey.get(`${matchedYear.id}|${semKey}`);
      await tx
        .update(ujian)
        .set({
          academicYearId: matchedYear.id,
          semesterId: matchedSem?.id || null,
        })
        .where(eq(ujian.id, u.id));
    }

    // Sync site_settings & card_settings with active period
    if (targetActiveYear) {
      const activeSemLabel = targetActiveSemesterKey === 'genap' ? 'Genap' : 'Ganjil';
      for (const item of [
        { key: 'active_academic_year', value: targetActiveYear.tahunAjaran },
        { key: 'active_semester', value: activeSemLabel },
      ]) {
        const existing = await tx.select().from(siteSettings).where(eq(siteSettings.key, item.key)).limit(1);
        if (existing.length > 0) {
          if (existing[0].value !== item.value) {
            await tx
              .update(siteSettings)
              .set({ value: item.value, updatedAt: new Date() })
              .where(eq(siteSettings.key, item.key));
          }
        } else {
          await tx
            .insert(siteSettings)
            .values({ key: item.key, value: item.value, group: 'identity', updatedAt: new Date() });
        }
      }

      await tx
        .update(cardSettings)
        .set({ academicYear: targetActiveYear.tahunAjaran })
        .where(sql`COALESCE(${cardSettings.useGlobalAcademicYear}, true) = true`);
    }
  });

  logger.info('Academic periods master & semesters verified.');

  await ensureEnrollmentsAndHomeroomHistory();
}

export function mapStudentStatusToEnrollmentStatus(studentStatus?: string | null): string {
  const s = String(studentStatus || '').trim().toLowerCase();
  if (s === 'lulus' || s === 'graduated') return 'lulus';
  if (s === 'pindah' || s === 'mutasi') return 'pindah';
  if (s === 'keluar' || s === 'do' || s === 'nonaktif' || s === 'tidak aktif') return 'keluar';
  return 'aktif';
}

/**
 * Fase 3 Opsi A Auto-Migration & Safe Backfill:
 * Membentuk tabel `student_enrollments` & `class_homeroom_assignments` + kolom kelulusan
 * serta melakukan backfill idempoten untuk periode aktif berjalan tanpa menimpa data lama.
 */
export async function ensureEnrollmentsAndHomeroomHistory() {
  await db.execute(sql`
    ALTER TABLE "student_profiles" ADD COLUMN IF NOT EXISTS "graduation_year" varchar(10);
  `);
  await db.execute(sql`
    ALTER TABLE "student_profiles" ADD COLUMN IF NOT EXISTS "entry_academic_year_id" uuid REFERENCES "academic_years"("id") ON DELETE SET NULL;
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "student_enrollments" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "student_id" uuid NOT NULL REFERENCES "student_profiles"("id") ON DELETE CASCADE,
      "class_id" uuid REFERENCES "classes"("id") ON DELETE SET NULL,
      "academic_year_id" uuid NOT NULL REFERENCES "academic_years"("id") ON DELETE CASCADE,
      "semester" varchar(10) NOT NULL,
      "enrollment_status" varchar(20) NOT NULL DEFAULT 'aktif',
      "notes" text,
      "created_at" timestamp DEFAULT now(),
      "updated_at" timestamp DEFAULT now()
    );
  `);
  await db.execute(sql`
    CREATE UNIQUE INDEX IF NOT EXISTS "idx_enrollments_student_period"
      ON "student_enrollments" ("student_id", "academic_year_id", "semester");
  `);
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS "idx_enrollments_class_period"
      ON "student_enrollments" ("class_id", "academic_year_id", "semester");
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "class_homeroom_assignments" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "class_id" uuid NOT NULL REFERENCES "classes"("id") ON DELETE CASCADE,
      "employee_id" uuid REFERENCES "employees"("id") ON DELETE SET NULL,
      "academic_year_id" uuid NOT NULL REFERENCES "academic_years"("id") ON DELETE CASCADE,
      "semester" varchar(10) NOT NULL,
      "is_active" boolean NOT NULL DEFAULT true,
      "created_at" timestamp DEFAULT now(),
      "updated_at" timestamp DEFAULT now()
    );
  `);
  await db.execute(sql`
    CREATE UNIQUE INDEX IF NOT EXISTS "idx_homeroom_class_period"
      ON "class_homeroom_assignments" ("class_id", "academic_year_id", "semester");
  `);
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS "idx_homeroom_employee_period"
      ON "class_homeroom_assignments" ("employee_id", "academic_year_id", "semester");
  `);

  await db.transaction(async (tx) => {
    const [activeSem] = await tx
      .select({ academicYearId: semesters.academicYearId, semester: semesters.semester })
      .from(semesters)
      .where(eq(semesters.isActive, true))
      .limit(1);

    let activeAyId = activeSem?.academicYearId || null;
    const activeSemKey = activeSem?.semester === 'genap' ? 'genap' : 'ganjil';

    if (!activeAyId) {
      const [activeAy] = await tx
        .select({ id: academicYears.id })
        .from(academicYears)
        .where(eq(academicYears.isActive, true))
        .limit(1);
      activeAyId = activeAy?.id || null;
    }

    if (!activeAyId) return;

    // Backfill homeroom teachers into class_homeroom_assignments ONLY when active period has 0 rows yet
    const existingHomRows = await tx
      .select({ id: classHomeroomAssignments.id })
      .from(classHomeroomAssignments)
      .where(
        and(
          eq(classHomeroomAssignments.academicYearId, activeAyId),
          eq(classHomeroomAssignments.semester, activeSemKey)
        )
      )
      .limit(1);

    if (existingHomRows.length === 0) {
      const clsRows = await tx
        .select({ id: classes.id, homeroomTeacherId: classes.homeroomTeacherId })
        .from(classes);

      for (const c of clsRows) {
        if (!c.homeroomTeacherId) continue;
        await tx
          .insert(classHomeroomAssignments)
          .values({
            classId: c.id,
            employeeId: c.homeroomTeacherId,
            academicYearId: activeAyId,
            semester: activeSemKey,
            isActive: true,
          })
          .onConflictDoNothing();
      }
    }

    // Backfill ONLY active students into student_enrollments when active period has 0 rows yet
    const existingEnrollRows = await tx
      .select({ id: studentEnrollments.id })
      .from(studentEnrollments)
      .where(
        and(
          eq(studentEnrollments.academicYearId, activeAyId),
          eq(studentEnrollments.semester, activeSemKey)
        )
      )
      .limit(1);

    if (existingEnrollRows.length === 0) {
      const stuRows = await tx
        .select({ id: studentProfiles.id, classId: studentProfiles.classId, status: studentProfiles.status })
        .from(studentProfiles);

      const enrollmentBatch = stuRows
        .filter((s) => {
          if (!s.classId) return false;
          const mapped = mapStudentStatusToEnrollmentStatus(s.status);
          return mapped === 'aktif';
        })
        .map((s) => ({
          studentId: s.id,
          classId: s.classId,
          academicYearId: activeAyId!,
          semester: activeSemKey,
          enrollmentStatus: 'aktif',
          isActive: true,
        }));

      if (enrollmentBatch.length > 0) {
        for (let i = 0; i < enrollmentBatch.length; i += 200) {
          await tx
            .insert(studentEnrollments)
            .values(enrollmentBatch.slice(i, i + 200))
            .onConflictDoNothing();
        }
      }
    }
  });

  logger.info('Fase 3 student_enrollments & class_homeroom_assignments verified.');

  await ensureKelasRombelArchitecture();
}
