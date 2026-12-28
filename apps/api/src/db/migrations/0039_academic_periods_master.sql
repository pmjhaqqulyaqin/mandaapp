-- Migration 0039: Master Periode Akademik Terpusat (Fase 1 SIAKAD)
-- Aman, idempoten, dan tidak mengubah/menghapus data historis yang sudah ada.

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

CREATE UNIQUE INDEX IF NOT EXISTS "idx_semesters_ay_sem" ON "semesters" ("academic_year_id", "semester");
CREATE INDEX IF NOT EXISTS "idx_semesters_active" ON "semesters" ("is_active");

ALTER TABLE "card_settings"
  ADD COLUMN IF NOT EXISTS "use_global_academic_year" boolean DEFAULT true;

UPDATE "card_settings"
SET "use_global_academic_year" = true
WHERE "use_global_academic_year" IS NULL;

ALTER TABLE "ujian"
  ADD COLUMN IF NOT EXISTS "academic_year_id" uuid REFERENCES "academic_years"("id") ON DELETE SET NULL;

ALTER TABLE "ujian"
  ADD COLUMN IF NOT EXISTS "semester_id" uuid REFERENCES "semesters"("id") ON DELETE SET NULL;
