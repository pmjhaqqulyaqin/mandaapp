import { sql } from 'drizzle-orm';
import { db } from './index';
import logger from '../lib/logger';

/**
 * Menjaga integritas skema Jurnal Mengajar dan e-Nilai (rapor) saat startup API.
 * Bersifat idempoten dan melengkapi migrasi 0037 apabila deploy.sh berjalan dengan `psql || true`.
 */
export async function ensureJurnalAndRaporIntegrity() {
  try {
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "rapor_config" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "academic_year_id" uuid NOT NULL REFERENCES "academic_years"("id"),
        "semester" varchar(10) NOT NULL,
        "class_id" uuid REFERENCES "classes"("id"),
        "subject_id" uuid REFERENCES "master_subjects"("id"),
        "bobot_tp" integer NOT NULL DEFAULT 60,
        "bobot_sas" integer NOT NULL DEFAULT 40,
        "kktp" integer NOT NULL DEFAULT 75,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
      );
    `);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "rapor_tp" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "academic_year_id" uuid NOT NULL REFERENCES "academic_years"("id"),
        "semester" varchar(10) NOT NULL,
        "subject_id" uuid NOT NULL REFERENCES "master_subjects"("id"),
        "tingkat" varchar(10) DEFAULT 'ALL',
        "nomor_tp" integer NOT NULL,
        "judul" varchar(255) NOT NULL,
        "deskripsi" text,
        "is_archived" boolean DEFAULT false,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
      );
    `);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "rapor_nilai" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "academic_year_id" uuid NOT NULL REFERENCES "academic_years"("id"),
        "semester" varchar(10) NOT NULL,
        "class_id" uuid NOT NULL REFERENCES "classes"("id"),
        "subject_id" uuid NOT NULL REFERENCES "master_subjects"("id"),
        "student_id" uuid NOT NULL REFERENCES "student_profiles"("id") ON DELETE CASCADE,
        "guru_id" uuid REFERENCES "employees"("id"),
        "nilai_tp" jsonb,
        "nilai_sas" integer,
        "rerata_tp" varchar(10),
        "nilai_akhir" varchar(10),
        "predikat" varchar(30),
        "catatan_formatif" text,
        "deskripsi_capaian" text,
        "is_locked" boolean DEFAULT false,
        "locked_at" timestamp,
        "locked_by" text REFERENCES "user"("id") ON DELETE SET NULL,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
      );
    `);

    await db.execute(sql`ALTER TABLE "teaching_subjects" ADD COLUMN IF NOT EXISTS "is_active" boolean DEFAULT true;`);
    await db.execute(sql`ALTER TABLE "rapor_tp" ADD COLUMN IF NOT EXISTS "tingkat" varchar(10) DEFAULT 'ALL';`);
    await db.execute(sql`UPDATE "rapor_tp" SET "tingkat" = 'ALL' WHERE "tingkat" IS NULL;`);
    await db.execute(sql`ALTER TABLE "rapor_tp" ADD COLUMN IF NOT EXISTS "is_archived" boolean DEFAULT false;`);
    await db.execute(sql`UPDATE "rapor_tp" SET "is_archived" = false WHERE "is_archived" IS NULL;`);
    await db.execute(sql`ALTER TABLE "rapor_nilai" ADD COLUMN IF NOT EXISTS "locked_at" timestamp;`);
    await db.execute(sql`ALTER TABLE "rapor_nilai" ADD COLUMN IF NOT EXISTS "locked_by" text;`);

    await db.execute(sql`
      UPDATE "jurnal_entries" je
      SET "subject_id" = ts."subject_id"
      FROM "teaching_subjects" ts
      WHERE je."teaching_subject_id" = ts."id"
        AND je."subject_id" IS NULL
        AND ts."subject_id" IS NOT NULL;
    `);

    await db.execute(sql`
      ALTER TABLE "rapor_config" DROP CONSTRAINT IF EXISTS "rapor_config_subject_id_fkey";
      ALTER TABLE "rapor_config" DROP CONSTRAINT IF EXISTS "rapor_config_subject_id_kbm_subjects_id_fk";
      ALTER TABLE "rapor_tp" DROP CONSTRAINT IF EXISTS "rapor_tp_subject_id_fkey";
      ALTER TABLE "rapor_tp" DROP CONSTRAINT IF EXISTS "rapor_tp_subject_id_kbm_subjects_id_fk";
      ALTER TABLE "rapor_nilai" DROP CONSTRAINT IF EXISTS "rapor_nilai_subject_id_fkey";
      ALTER TABLE "rapor_nilai" DROP CONSTRAINT IF EXISTS "rapor_nilai_subject_id_kbm_subjects_id_fk";
    `);

    await db.execute(sql`
      DO $$ BEGIN
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'kbm_subjects') THEN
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
            AND (
              EXISTS (SELECT 1 FROM "rapor_config" rc WHERE rc."subject_id" = ks."id")
              OR EXISTS (SELECT 1 FROM "rapor_tp" rt WHERE rt."subject_id" = ks."id")
              OR EXISTS (SELECT 1 FROM "rapor_nilai" rn WHERE rn."subject_id" = ks."id")
            );

          UPDATE "rapor_config" rc SET "subject_id" = ms."id"
          FROM "kbm_subjects" ks
          JOIN "master_subjects" ms ON LOWER(TRIM(ms."nama")) = LOWER(TRIM(ks."nama"))
          WHERE rc."subject_id" = ks."id"
            AND NOT EXISTS (SELECT 1 FROM "master_subjects" m2 WHERE m2."id" = rc."subject_id");

          UPDATE "rapor_tp" rt SET "subject_id" = ms."id"
          FROM "kbm_subjects" ks
          JOIN "master_subjects" ms ON LOWER(TRIM(ms."nama")) = LOWER(TRIM(ks."nama"))
          WHERE rt."subject_id" = ks."id"
            AND NOT EXISTS (SELECT 1 FROM "master_subjects" m2 WHERE m2."id" = rt."subject_id");

          UPDATE "rapor_nilai" rn SET "subject_id" = ms."id"
          FROM "kbm_subjects" ks
          JOIN "master_subjects" ms ON LOWER(TRIM(ms."nama")) = LOWER(TRIM(ks."nama"))
          WHERE rn."subject_id" = ks."id"
            AND NOT EXISTS (SELECT 1 FROM "master_subjects" m2 WHERE m2."id" = rn."subject_id");
        END IF;
      END $$;
    `);

    await db.execute(sql`
      DO $$ BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.table_constraints
          WHERE constraint_name = 'rapor_config_subject_id_master_subjects_id_fk' AND table_name = 'rapor_config'
        ) THEN
          ALTER TABLE "rapor_config" ADD CONSTRAINT "rapor_config_subject_id_master_subjects_id_fk"
            FOREIGN KEY ("subject_id") REFERENCES "public"."master_subjects"("id") ON DELETE no action ON UPDATE no action;
        END IF;
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.table_constraints
          WHERE constraint_name = 'rapor_tp_subject_id_master_subjects_id_fk' AND table_name = 'rapor_tp'
        ) THEN
          ALTER TABLE "rapor_tp" ADD CONSTRAINT "rapor_tp_subject_id_master_subjects_id_fk"
            FOREIGN KEY ("subject_id") REFERENCES "public"."master_subjects"("id") ON DELETE no action ON UPDATE no action;
        END IF;
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.table_constraints
          WHERE constraint_name = 'rapor_nilai_subject_id_master_subjects_id_fk' AND table_name = 'rapor_nilai'
        ) THEN
          ALTER TABLE "rapor_nilai" ADD CONSTRAINT "rapor_nilai_subject_id_master_subjects_id_fk"
            FOREIGN KEY ("subject_id") REFERENCES "public"."master_subjects"("id") ON DELETE no action ON UPDATE no action;
        END IF;
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.table_constraints
          WHERE constraint_name = 'rapor_nilai_locked_by_user_id_fk' AND table_name = 'rapor_nilai'
        ) THEN
          ALTER TABLE "rapor_nilai" ADD CONSTRAINT "rapor_nilai_locked_by_user_id_fk"
            FOREIGN KEY ("locked_by") REFERENCES "public"."user"("id") ON DELETE SET NULL;
        END IF;
      END $$;
    `);

    await db.execute(sql`
      WITH ranked_jurnal AS (
        SELECT "id", ROW_NUMBER() OVER (
          PARTITION BY "teaching_subject_id", "date"
          ORDER BY CASE "status" WHEN 'approved' THEN 1 WHEN 'submitted' THEN 2 WHEN 'rejected' THEN 3 ELSE 4 END,
                   "updated_at" DESC NULLS LAST, "created_at" DESC NULLS LAST, "id" DESC
        ) AS rn
        FROM "jurnal_entries" WHERE "teaching_subject_id" IS NOT NULL
      )
      UPDATE "jurnal_entries" je SET "teaching_subject_id" = NULL
      FROM ranked_jurnal r WHERE je."id" = r."id" AND r.rn > 1;
    `);

    await db.execute(sql`
      WITH ranked_att AS (
        SELECT "id", ROW_NUMBER() OVER (PARTITION BY "jurnal_entry_id", "student_id" ORDER BY "id" DESC) AS rn
        FROM "jurnal_student_attendance"
      )
      DELETE FROM "jurnal_student_attendance" a USING ranked_att r WHERE a."id" = r."id" AND r.rn > 1;
    `);

    await db.execute(sql`
      WITH ranked_nilai AS (
        SELECT "id", ROW_NUMBER() OVER (
          PARTITION BY "academic_year_id", "semester", "class_id", "subject_id", "student_id"
          ORDER BY COALESCE("is_locked", false) DESC, "updated_at" DESC NULLS LAST, "created_at" DESC NULLS LAST, "id" DESC
        ) AS rn FROM "rapor_nilai"
      )
      DELETE FROM "rapor_nilai" rn USING ranked_nilai r WHERE rn."id" = r."id" AND r.rn > 1;
    `);

    await db.execute(sql`
      WITH ranked_config AS (
        SELECT "id", ROW_NUMBER() OVER (
          PARTITION BY "academic_year_id", "semester", COALESCE("class_id"::text, 'ALL'), COALESCE("subject_id"::text, 'ALL')
          ORDER BY "updated_at" DESC NULLS LAST, "created_at" DESC NULLS LAST, "id" DESC
        ) AS rn FROM "rapor_config"
      )
      DELETE FROM "rapor_config" rc USING ranked_config r WHERE rc."id" = r."id" AND r.rn > 1;
    `);

    await db.execute(sql`
      WITH ranked_tp AS (
        SELECT "id", ROW_NUMBER() OVER (
          PARTITION BY "academic_year_id", "semester", "subject_id", COALESCE("tingkat", 'ALL'), "nomor_tp"
          ORDER BY "updated_at" DESC NULLS LAST, "created_at" DESC NULLS LAST, "id" DESC
        ) AS rn FROM "rapor_tp" WHERE COALESCE("is_archived", false) = false
      )
      UPDATE "rapor_tp" rt SET "is_archived" = true FROM ranked_tp r WHERE rt."id" = r."id" AND r.rn > 1;
    `);

    await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS "uq_jurnal_entries_subject_date" ON "jurnal_entries" ("teaching_subject_id", "date") WHERE "teaching_subject_id" IS NOT NULL;`);
    await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS "uq_jurnal_attendance_entry_student" ON "jurnal_student_attendance" ("jurnal_entry_id", "student_id");`);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS "idx_jurnal_entries_teacher_date" ON "jurnal_entries" ("teacher_id", "date");`);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS "idx_jurnal_entries_class_date" ON "jurnal_entries" ("class_id", "date");`);
    await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS "uq_rapor_nilai_student_scope" ON "rapor_nilai" ("academic_year_id", "semester", "class_id", "subject_id", "student_id");`);
    await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS "uq_rapor_config_scope" ON "rapor_config" ("academic_year_id", "semester", COALESCE("class_id"::text, 'ALL'), COALESCE("subject_id"::text, 'ALL'));`);
    await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS "uq_rapor_tp_active_scope" ON "rapor_tp" ("academic_year_id", "semester", "subject_id", COALESCE("tingkat", 'ALL'), "nomor_tp") WHERE COALESCE("is_archived", false) = false;`);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS "idx_rapor_tp_tingkat_lookup" ON "rapor_tp" ("academic_year_id", "semester", "subject_id", "tingkat");`);

    logger.info("Jurnal & e-Nilai (rapor) integrity verified.");
  } catch (err) {
    logger.error({ err }, "ensureJurnalAndRaporIntegrity failed");
  }
}
