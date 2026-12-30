-- Migration 0048: Sinkronkan seluruh Foreign Key subject_id ke master_subjects
-- Memperbaiki:
--   1. ijazah_subject_mappings.subject_id -> master_subjects(id) ON DELETE CASCADE
--   2. ijazah_grades.subject_id -> master_subjects(id) ON DELETE CASCADE
--   3. distribusi_jam.subject_id -> master_subjects(id)

-- Lepas FK lama (ijazah_subjects / kbm_subjects) sebelum sinkronisasi ID
ALTER TABLE IF EXISTS "ijazah_subject_mappings" DROP CONSTRAINT IF EXISTS "ijazah_subject_mappings_subject_id_ijazah_subjects_id_fk";
ALTER TABLE IF EXISTS "ijazah_subject_mappings" DROP CONSTRAINT IF EXISTS "ijazah_subject_mappings_subject_id_fkey";
ALTER TABLE IF EXISTS "ijazah_grades" DROP CONSTRAINT IF EXISTS "ijazah_grades_subject_id_ijazah_subjects_id_fk";
ALTER TABLE IF EXISTS "ijazah_grades" DROP CONSTRAINT IF EXISTS "ijazah_grades_subject_id_fkey";
ALTER TABLE IF EXISTS "distribusi_jam" DROP CONSTRAINT IF EXISTS "distribusi_jam_subject_id_kbm_subjects_id_fk";
ALTER TABLE IF EXISTS "distribusi_jam" DROP CONSTRAINT IF EXISTS "distribusi_jam_subject_id_fkey";

-- Pastikan kolom tambahan pada master_subjects tersedia
ALTER TABLE IF EXISTS "master_subjects" ADD COLUMN IF NOT EXISTS "order_num" integer DEFAULT 0;

-- Migrasi & remapping data dari ijazah_subjects -> master_subjects
DO $$
DECLARE
  has_ijazah boolean;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'ijazah_subjects'
  ) INTO has_ijazah;

  IF has_ijazah THEN
    INSERT INTO "master_subjects" ("id", "kode", "nama", "short_name", "kelompok", "order_num", "is_active", "created_at", "updated_at")
    SELECT
      isub."id",
      'IJZ-' || UPPER(LEFT(REPLACE(isub."id"::text, '-', ''), 8)),
      isub."name",
      isub."short_name",
      COALESCE(NULLIF(TRIM(isub."group"), ''), 'Umum'),
      COALESCE(isub."order_num", 0),
      COALESCE(isub."is_active", true),
      COALESCE(isub."created_at", now()),
      now()
    FROM "ijazah_subjects" isub
    WHERE NOT EXISTS (SELECT 1 FROM "master_subjects" ms WHERE ms."id" = isub."id")
      AND NOT EXISTS (SELECT 1 FROM "master_subjects" ms WHERE LOWER(TRIM(ms."nama")) = LOWER(TRIM(isub."name")))
    ON CONFLICT DO NOTHING;

    -- Remap ijazah_subject_mappings.subject_id -> master_subjects.id
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'ijazah_subject_mappings') THEN
      UPDATE "ijazah_subject_mappings" m
      SET "subject_id" = ms."id", "updated_at" = now()
      FROM "ijazah_subjects" isub
      JOIN "master_subjects" ms ON LOWER(TRIM(ms."nama")) = LOWER(TRIM(isub."name"))
      WHERE m."subject_id" = isub."id"
        AND NOT EXISTS (SELECT 1 FROM "master_subjects" m2 WHERE m2."id" = m."subject_id");
    END IF;

    -- Remap ijazah_grades.subject_id -> master_subjects.id
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'ijazah_grades') THEN
      UPDATE "ijazah_grades" g
      SET "subject_id" = ms."id", "updated_at" = now()
      FROM "ijazah_subjects" isub
      JOIN "master_subjects" ms ON LOWER(TRIM(ms."nama")) = LOWER(TRIM(isub."name"))
      WHERE g."subject_id" = isub."id"
        AND NOT EXISTS (SELECT 1 FROM "master_subjects" m2 WHERE m2."id" = g."subject_id");
    END IF;
  END IF;
END $$;

-- Migrasi & remapping data dari kbm_subjects -> master_subjects untuk distribusi_jam
DO $$
DECLARE
  has_kbm boolean;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'kbm_subjects'
  ) INTO has_kbm;

  IF has_kbm THEN
    INSERT INTO "master_subjects" ("id", "kode", "nama", "is_active", "created_at", "updated_at")
    SELECT
      ks."id",
      CASE
        WHEN EXISTS (SELECT 1 FROM "master_subjects" ms WHERE ms."kode" = ks."kode")
        THEN LEFT(ks."kode", 10) || '-' || LEFT(ks."id"::text, 8)
        ELSE ks."kode"
      END,
      ks."nama",
      COALESCE(ks."is_active", true),
      COALESCE(ks."created_at", now()),
      now()
    FROM "kbm_subjects" ks
    WHERE NOT EXISTS (SELECT 1 FROM "master_subjects" ms WHERE ms."id" = ks."id")
      AND NOT EXISTS (SELECT 1 FROM "master_subjects" ms WHERE LOWER(TRIM(ms."nama")) = LOWER(TRIM(ks."nama")))
      AND EXISTS (SELECT 1 FROM "distribusi_jam" dj WHERE dj."subject_id" = ks."id")
    ON CONFLICT DO NOTHING;

    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'distribusi_jam') THEN
      UPDATE "distribusi_jam" dj
      SET "subject_id" = ms."id", "updated_at" = now()
      FROM "kbm_subjects" ks
      JOIN "master_subjects" ms ON LOWER(TRIM(ms."nama")) = LOWER(TRIM(ks."nama"))
      WHERE dj."subject_id" = ks."id"
        AND NOT EXISTS (SELECT 1 FROM "master_subjects" m2 WHERE m2."id" = dj."subject_id");
    END IF;
  END IF;
END $$;

-- Bersihkan baris duplikat sebelum memasang index/constraint kanonikal
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'ijazah_subject_mappings') THEN
    WITH ranked_map AS (
      SELECT "id", ROW_NUMBER() OVER (
        PARTITION BY "subject_id"
        ORDER BY "updated_at" DESC NULLS LAST, "created_at" DESC NULLS LAST, "id" DESC
      ) AS rn
      FROM "ijazah_subject_mappings"
    )
    DELETE FROM "ijazah_subject_mappings" m USING ranked_map r WHERE m."id" = r."id" AND r.rn > 1;

    DELETE FROM "ijazah_subject_mappings" m
    WHERE NOT EXISTS (SELECT 1 FROM "master_subjects" ms WHERE ms."id" = m."subject_id");
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'ijazah_grades') THEN
    WITH ranked_grades AS (
      SELECT "id", ROW_NUMBER() OVER (
        PARTITION BY "student_id", "subject_id"
        ORDER BY "updated_at" DESC NULLS LAST, "created_at" DESC NULLS LAST, "id" DESC
      ) AS rn
      FROM "ijazah_grades"
    )
    DELETE FROM "ijazah_grades" g USING ranked_grades r WHERE g."id" = r."id" AND r.rn > 1;

    DELETE FROM "ijazah_grades" g
    WHERE NOT EXISTS (SELECT 1 FROM "master_subjects" ms WHERE ms."id" = g."subject_id");
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'distribusi_jam') THEN
    WITH ranked_dj AS (
      SELECT "id", ROW_NUMBER() OVER (
        PARTITION BY "academic_year_id", "semester", "guru_id", "kelas_id", "subject_id"
        ORDER BY "updated_at" DESC NULLS LAST, "created_at" DESC NULLS LAST, "id" DESC
      ) AS rn
      FROM "distribusi_jam"
    )
    DELETE FROM "distribusi_jam" dj USING ranked_dj r WHERE dj."id" = r."id" AND r.rn > 1;

    DELETE FROM "distribusi_jam" dj
    WHERE NOT EXISTS (SELECT 1 FROM "master_subjects" ms WHERE ms."id" = dj."subject_id");
  END IF;
END $$;

-- Pasang Foreign Key baru ke master_subjects
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'ijazah_subject_mappings')
     AND NOT EXISTS (
       SELECT 1 FROM information_schema.table_constraints
       WHERE constraint_name = 'ijazah_subject_mappings_subject_id_master_subjects_id_fk' AND table_name = 'ijazah_subject_mappings'
     ) THEN
    ALTER TABLE "ijazah_subject_mappings"
      ADD CONSTRAINT "ijazah_subject_mappings_subject_id_master_subjects_id_fk"
      FOREIGN KEY ("subject_id") REFERENCES "public"."master_subjects"("id") ON DELETE cascade ON UPDATE no action;
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'ijazah_grades')
     AND NOT EXISTS (
       SELECT 1 FROM information_schema.table_constraints
       WHERE constraint_name = 'ijazah_grades_subject_id_master_subjects_id_fk' AND table_name = 'ijazah_grades'
     ) THEN
    ALTER TABLE "ijazah_grades"
      ADD CONSTRAINT "ijazah_grades_subject_id_master_subjects_id_fk"
      FOREIGN KEY ("subject_id") REFERENCES "public"."master_subjects"("id") ON DELETE cascade ON UPDATE no action;
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'distribusi_jam')
     AND NOT EXISTS (
       SELECT 1 FROM information_schema.table_constraints
       WHERE constraint_name = 'distribusi_jam_subject_id_master_subjects_id_fk' AND table_name = 'distribusi_jam'
     ) THEN
    ALTER TABLE "distribusi_jam"
      ADD CONSTRAINT "distribusi_jam_subject_id_master_subjects_id_fk"
      FOREIGN KEY ("subject_id") REFERENCES "public"."master_subjects"("id") ON DELETE no action ON UPDATE no action;
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS "uq_ijazah_subject_mappings_subject_id" ON "ijazah_subject_mappings" ("subject_id");
CREATE UNIQUE INDEX IF NOT EXISTS "uq_ijazah_grades_student_subject" ON "ijazah_grades" ("student_id", "subject_id");
