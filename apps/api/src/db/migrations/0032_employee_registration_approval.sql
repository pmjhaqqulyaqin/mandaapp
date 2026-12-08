-- Idempotent schema migration for Employee Google Registration & Admin Approval Workflow

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'user' AND column_name = 'approval_status'
  ) THEN
    ALTER TABLE "user" ADD COLUMN "approval_status" varchar(30);
    UPDATE "user"
    SET "approval_status" = CASE
      WHEN "role" IS NOT NULL AND "role" <> '' THEN 'approved'
      ELSE 'pending'
    END;
    ALTER TABLE "user" ALTER COLUMN "approval_status" SET DEFAULT 'pending';
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "employee_registrations" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" text NOT NULL UNIQUE REFERENCES "user"("id") ON DELETE CASCADE,
  "full_name" varchar(150) NOT NULL,
  "email" text NOT NULL,
  "nip_optional" varchar(50),
  "phone_wa" varchar(50),
  "notes" text,
  "status" varchar(30) NOT NULL DEFAULT 'pending',
  "pending_password_enc" text,
  "reviewed_by" text REFERENCES "user"("id") ON DELETE SET NULL,
  "reviewed_at" timestamp,
  "rejection_reason" text,
  "created_at" timestamp DEFAULT now(),
  "updated_at" timestamp DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "idx_employee_registrations_status" ON "employee_registrations"("status");
