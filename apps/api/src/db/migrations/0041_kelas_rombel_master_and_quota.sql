-- Migration 0041: Kelas & Rombel Opsi A+ (Master Tingkat, Peminatan/Jurusan, Kapasitas 36, Histori Pindah Tengah Semester, Jembatan PPDB)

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

ALTER TABLE "classes" ADD COLUMN IF NOT EXISTS "tingkat_id" uuid REFERENCES "master_tingkat"("id") ON DELETE SET NULL;
ALTER TABLE "classes" ADD COLUMN IF NOT EXISTS "jurusan_id" uuid REFERENCES "master_jurusan"("id") ON DELETE SET NULL;
ALTER TABLE "classes" ADD COLUMN IF NOT EXISTS "kapasitas" integer NOT NULL DEFAULT 36;
ALTER TABLE "classes" ADD COLUMN IF NOT EXISTS "kurikulum" varchar(60) NOT NULL DEFAULT 'Kurikulum Merdeka';
ALTER TABLE "classes" ADD COLUMN IF NOT EXISTS "jenis_rombel" varchar(30) NOT NULL DEFAULT 'reguler';
ALTER TABLE "classes" ADD COLUMN IF NOT EXISTS "is_active" boolean NOT NULL DEFAULT true;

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

CREATE UNIQUE INDEX IF NOT EXISTS "idx_class_period_cfg_unique"
  ON "class_period_configs" ("class_id", "academic_year_id", "semester");

ALTER TABLE "student_profiles" ADD COLUMN IF NOT EXISTS "ppdb_pendaftar_id" uuid REFERENCES "ppdb_pendaftar"("id") ON DELETE SET NULL;

ALTER TABLE "student_enrollments" ADD COLUMN IF NOT EXISTS "is_active" boolean NOT NULL DEFAULT true;
ALTER TABLE "student_enrollments" ADD COLUMN IF NOT EXISTS "tanggal_masuk" date;
ALTER TABLE "student_enrollments" ADD COLUMN IF NOT EXISTS "tanggal_keluar" date;
ALTER TABLE "student_enrollments" ADD COLUMN IF NOT EXISTS "transfer_reason" text;

DROP INDEX IF EXISTS "idx_enrollments_student_period";
CREATE UNIQUE INDEX IF NOT EXISTS "idx_enrollments_student_active_period"
  ON "student_enrollments" ("student_id", "academic_year_id", "semester")
  WHERE "is_active" = true;
CREATE INDEX IF NOT EXISTS "idx_enrollments_student_period_lookup"
  ON "student_enrollments" ("student_id", "academic_year_id", "semester");
CREATE INDEX IF NOT EXISTS "idx_enrollments_class_period_active"
  ON "student_enrollments" ("class_id", "academic_year_id", "semester", "is_active");
