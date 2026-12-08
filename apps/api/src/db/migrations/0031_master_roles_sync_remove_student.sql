-- Idempotent schema migration for Master Roles, Dynamic Employee Tugas Tambahan (0..3), and Removal of 'student' role

CREATE TABLE IF NOT EXISTS "master_roles" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "slug" varchar(64) NOT NULL UNIQUE,
  "name" varchar(100) NOT NULL,
  "description" varchar(255),
  "color" varchar(30) NOT NULL DEFAULT 'emerald',
  "is_system" boolean NOT NULL DEFAULT false,
  "is_staff_role" boolean NOT NULL DEFAULT true,
  "is_assignable_tugas_tambahan" boolean NOT NULL DEFAULT true,
  "is_exclusive" boolean NOT NULL DEFAULT false,
  "is_auto_from_class" boolean NOT NULL DEFAULT false,
  "sort_order" integer NOT NULL DEFAULT 0,
  "created_at" timestamp DEFAULT now(),
  "updated_at" timestamp DEFAULT now()
);

ALTER TABLE "user" ALTER COLUMN "role" TYPE varchar(64);
ALTER TABLE "user" ALTER COLUMN "role" SET DEFAULT '';

ALTER TABLE "employees" ADD COLUMN IF NOT EXISTS "tugas_tambahan" jsonb DEFAULT '[]'::jsonb;
