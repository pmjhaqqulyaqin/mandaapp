-- Migration 0028: LKH Generator Module (Laporan Kinerja Harian Digital Terintegrasi)

-- 1. Additive fields on existing employees table (digital signature & phone)
ALTER TABLE "employees" ADD COLUMN IF NOT EXISTS "signature_url" text;
ALTER TABLE "employees" ADD COLUMN IF NOT EXISTS "phone" varchar(50);

-- 2. Non-teaching staff work schedules (rutin / piket / shift)
CREATE TABLE IF NOT EXISTS "lkh_work_schedules" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "employee_id" uuid REFERENCES "employees"("id") ON DELETE SET NULL,
  "day_of_week" integer NOT NULL,
  "schedule_type" varchar(20) NOT NULL DEFAULT 'rutin',
  "shift_name" varchar(100),
  "unit_kerja" varchar(100),
  "location" varchar(150),
  "start_time" varchar(10) NOT NULL,
  "end_time" varchar(10) NOT NULL,
  "activity_title" varchar(255) NOT NULL,
  "description" text,
  "color" varchar(20) DEFAULT '#059669',
  "is_active" boolean NOT NULL DEFAULT true,
  "client_uid" varchar(100) NOT NULL,
  "server_version" integer NOT NULL DEFAULT 1,
  "created_at" timestamp DEFAULT now(),
  "updated_at" timestamp DEFAULT now(),
  "deleted_at" timestamp
);

-- 3. Additional tasks & LKH day-pattern templates
CREATE TABLE IF NOT EXISTS "lkh_additional_tasks" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "employee_id" uuid REFERENCES "employees"("id") ON DELETE SET NULL,
  "kbm_tugas_id" uuid REFERENCES "tugas_tambahan"("id") ON DELETE SET NULL,
  "nama_tugas" varchar(255) NOT NULL,
  "jabatan_terkait" varchar(150),
  "kategori" varchar(100) NOT NULL DEFAULT 'Tugas Tambahan',
  "periode" varchar(100),
  "start_date" date,
  "end_date" date,
  "responsibility_desc" text,
  "default_output" varchar(255),
  "status" varchar(30) NOT NULL DEFAULT 'berjalan',
  "day_patterns" jsonb DEFAULT '[]',
  "client_uid" varchar(100) NOT NULL,
  "server_version" integer NOT NULL DEFAULT 1,
  "created_at" timestamp DEFAULT now(),
  "updated_at" timestamp DEFAULT now(),
  "deleted_at" timestamp
);

-- 4. Reusable report writing templates (global & personal)
CREATE TABLE IF NOT EXISTS "lkh_templates" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" text REFERENCES "user"("id") ON DELETE CASCADE,
  "is_global" boolean NOT NULL DEFAULT false,
  "scope_role" varchar(50),
  "title" varchar(255) NOT NULL,
  "category" varchar(100) NOT NULL DEFAULT 'KBM',
  "uraian_format" text NOT NULL,
  "example_output" varchar(255),
  "is_active" boolean NOT NULL DEFAULT true,
  "usage_count" integer NOT NULL DEFAULT 0,
  "client_uid" varchar(100) NOT NULL,
  "server_version" integer NOT NULL DEFAULT 1,
  "created_at" timestamp DEFAULT now(),
  "updated_at" timestamp DEFAULT now(),
  "deleted_at" timestamp
);

-- 5. Personal/unit agendas & LKH calendar overlays (extends global school_events)
CREATE TABLE IF NOT EXISTS "lkh_agendas" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "employee_id" uuid REFERENCES "employees"("id") ON DELETE SET NULL,
  "title" varchar(255) NOT NULL,
  "description" text,
  "event_date" date NOT NULL,
  "end_date" date,
  "start_time" varchar(10),
  "end_time" varchar(10),
  "location" varchar(150),
  "category" varchar(80) NOT NULL DEFAULT 'Kegiatan',
  "status" varchar(80) NOT NULL DEFAULT 'Terjadwal',
  "is_holiday" boolean NOT NULL DEFAULT false,
  "reminder_minutes" integer,
  "client_uid" varchar(100) NOT NULL,
  "server_version" integer NOT NULL DEFAULT 1,
  "created_at" timestamp DEFAULT now(),
  "updated_at" timestamp DEFAULT now(),
  "deleted_at" timestamp
);

-- 6. Standalone manual work notes (with conversion tracking to LKH)
CREATE TABLE IF NOT EXISTS "lkh_notes" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "employee_id" uuid REFERENCES "employees"("id") ON DELETE SET NULL,
  "note_date" date NOT NULL,
  "title" varchar(255) NOT NULL,
  "content" text NOT NULL,
  "category" varchar(100) NOT NULL DEFAULT 'Tugas Lainnya',
  "output_hint" varchar(255),
  "is_converted" boolean NOT NULL DEFAULT false,
  "converted_lkh_id" uuid,
  "client_uid" varchar(100) NOT NULL,
  "server_version" integer NOT NULL DEFAULT 1,
  "created_at" timestamp DEFAULT now(),
  "updated_at" timestamp DEFAULT now(),
  "deleted_at" timestamp
);

-- 7. Daily LKH report items (core entries)
CREATE TABLE IF NOT EXISTS "lkh_entries" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "employee_id" uuid REFERENCES "employees"("id") ON DELETE SET NULL,
  "entry_date" date NOT NULL,
  "group_label" varchar(100),
  "kegiatan" varchar(255) NOT NULL,
  "uraian" text NOT NULL,
  "output_text" varchar(500),
  "notes" text,
  "sort_order" integer NOT NULL DEFAULT 0,
  "status" varchar(20) NOT NULL DEFAULT 'saved',
  "verification_status" varchar(20) NOT NULL DEFAULT 'none',
  "verified_by" text REFERENCES "user"("id") ON DELETE SET NULL,
  "verified_at" timestamp,
  "verification_note" text,
  "source_type" varchar(30) NOT NULL DEFAULT 'manual',
  "source_ref_key" varchar(255),
  "client_uid" varchar(100) NOT NULL,
  "server_version" integer NOT NULL DEFAULT 1,
  "created_at" timestamp DEFAULT now(),
  "updated_at" timestamp DEFAULT now(),
  "deleted_at" timestamp
);

-- 8. User LKH preferences
CREATE TABLE IF NOT EXISTS "lkh_user_preferences" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" text NOT NULL UNIQUE REFERENCES "user"("id") ON DELETE CASCADE,
  "working_days_mode" varchar(20) NOT NULL DEFAULT 'mon_sat',
  "default_report_place" varchar(150),
  "supervisor_name" varchar(150),
  "supervisor_nip" varchar(50),
  "unit_kerja" varchar(150),
  "signature_url" text,
  "custom_categories" jsonb DEFAULT '[]',
  "agenda_statuses" jsonb DEFAULT '[]',
  "updated_at" timestamp DEFAULT now()
);

-- Performance & offline sync idempotency indexes
CREATE INDEX IF NOT EXISTS "idx_lkh_entries_user_date" ON "lkh_entries" ("user_id", "entry_date");
CREATE INDEX IF NOT EXISTS "idx_lkh_entries_employee_date" ON "lkh_entries" ("employee_id", "entry_date");
CREATE UNIQUE INDEX IF NOT EXISTS "uq_lkh_entries_user_client_uid" ON "lkh_entries" ("user_id", "client_uid");
CREATE UNIQUE INDEX IF NOT EXISTS "uq_lkh_work_schedules_user_client_uid" ON "lkh_work_schedules" ("user_id", "client_uid");
CREATE UNIQUE INDEX IF NOT EXISTS "uq_lkh_additional_tasks_user_client_uid" ON "lkh_additional_tasks" ("user_id", "client_uid");
CREATE UNIQUE INDEX IF NOT EXISTS "uq_lkh_agendas_user_client_uid" ON "lkh_agendas" ("user_id", "client_uid");
CREATE UNIQUE INDEX IF NOT EXISTS "uq_lkh_notes_user_client_uid" ON "lkh_notes" ("user_id", "client_uid");
CREATE UNIQUE INDEX IF NOT EXISTS "uq_lkh_templates_client_uid" ON "lkh_templates" (COALESCE("user_id", '__global__'), "client_uid");
CREATE INDEX IF NOT EXISTS "idx_lkh_agendas_user_date" ON "lkh_agendas" ("user_id", "event_date");
CREATE INDEX IF NOT EXISTS "idx_lkh_notes_user_date" ON "lkh_notes" ("user_id", "note_date");
