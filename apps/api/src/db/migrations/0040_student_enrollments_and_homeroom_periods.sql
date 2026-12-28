-- Migration 0040: Histori Anggota Rombel & Wali Kelas Per Periode (Fase 3 SIAKAD Opsi A)
-- Aman, idempoten, dan memelihara kompatibilitas student_profiles.class_id & classes.homeroom_teacher_id.

ALTER TABLE "student_profiles"
  ADD COLUMN IF NOT EXISTS "graduation_year" varchar(10);

ALTER TABLE "student_profiles"
  ADD COLUMN IF NOT EXISTS "entry_academic_year_id" uuid REFERENCES "academic_years"("id") ON DELETE SET NULL;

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

CREATE UNIQUE INDEX IF NOT EXISTS "idx_enrollments_student_period"
  ON "student_enrollments" ("student_id", "academic_year_id", "semester");

CREATE INDEX IF NOT EXISTS "idx_enrollments_class_period"
  ON "student_enrollments" ("class_id", "academic_year_id", "semester");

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

CREATE UNIQUE INDEX IF NOT EXISTS "idx_homeroom_class_period"
  ON "class_homeroom_assignments" ("class_id", "academic_year_id", "semester");

CREATE INDEX IF NOT EXISTS "idx_homeroom_employee_period"
  ON "class_homeroom_assignments" ("employee_id", "academic_year_id", "semester");
