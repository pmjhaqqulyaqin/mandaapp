-- Migrasi 0042: Skema Modul Data Mutasi Terpadu (Siswa & Pegawai GTK + Soft-Delete + Standar Dapodik/EMIS)
-- Bersifat idempoten dan aman dijalankan berulang kali saat deploy.

ALTER TABLE "employees" ADD COLUMN IF NOT EXISTS "employment_status" varchar(40) DEFAULT 'GTT/Honorer';
ALTER TABLE "employees" ADD COLUMN IF NOT EXISTS "tmt_masuk" date;
ALTER TABLE "employees" ADD COLUMN IF NOT EXISTS "sk_pengangkatan" varchar(150);
ALTER TABLE "employees" ADD COLUMN IF NOT EXISTS "deleted_at" timestamp;
CREATE INDEX IF NOT EXISTS "idx_employees_deleted_at" ON "employees" ("deleted_at");

ALTER TABLE "mutation_records" ADD COLUMN IF NOT EXISTS "academic_year_id" uuid;
ALTER TABLE "mutation_records" ADD COLUMN IF NOT EXISTS "semester" varchar(10);
ALTER TABLE "mutation_records" ADD COLUMN IF NOT EXISTS "reason_code" varchar(50);
ALTER TABLE "mutation_records" ADD COLUMN IF NOT EXISTS "destination_address" text;
ALTER TABLE "mutation_records" ADD COLUMN IF NOT EXISTS "destination_npsn" varchar(30);
ALTER TABLE "mutation_records" ADD COLUMN IF NOT EXISTS "emis_mutation_code" varchar(100);
ALTER TABLE "mutation_records" ADD COLUMN IF NOT EXISTS "eoffice_surat_keluar_id" uuid;
ALTER TABLE "mutation_records" ADD COLUMN IF NOT EXISTS "deleted_at" timestamp;
CREATE INDEX IF NOT EXISTS "idx_mutation_records_period" ON "mutation_records" ("academic_year_id", "semester");
CREATE INDEX IF NOT EXISTS "idx_mutation_records_deleted_at" ON "mutation_records" ("deleted_at");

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
  "academic_year_id" uuid REFERENCES "academic_years"("id") ON DELETE SET NULL,
  "semester" varchar(10),
  "status" varchar(20) DEFAULT 'aktif',
  "document_url" varchar(500),
  "deleted_at" timestamp,
  "created_by" text REFERENCES "user"("id") ON DELETE SET NULL,
  "created_at" timestamp DEFAULT now(),
  "updated_at" timestamp DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "idx_emp_mut_emp" ON "employee_mutation_records" ("employee_id");
CREATE INDEX IF NOT EXISTS "idx_emp_mut_period" ON "employee_mutation_records" ("academic_year_id", "semester");
