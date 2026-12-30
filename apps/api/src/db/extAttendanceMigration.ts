import fs from "fs";
import path from "path";
import { sql } from "drizzle-orm";
import { db } from "./index";
import logger from "../lib/logger";

export function getExtAttendancePrivateUploadDir(): string {
  const dir = path.join(process.cwd(), "private_uploads", "external-attendance");
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

/**
 * Idempotent startup schema creator for External Activity Attendance Module.
 * Mirrors 0043_external_attendance_module.sql cleanly and safely seeds default settings.
 */
export async function ensureExternalAttendanceTables(): Promise<void> {
  getExtAttendancePrivateUploadDir();

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "ext_attendance_settings" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "require_device_binding" boolean NOT NULL DEFAULT true,
      "auto_approve_first_device" boolean NOT NULL DEFAULT true,
      "allow_unregistered_menu_navigation" boolean NOT NULL DEFAULT true,
      "default_radius_meters" integer NOT NULL DEFAULT 100,
      "max_accuracy_meters" integer NOT NULL DEFAULT 50,
      "max_location_age_seconds" integer NOT NULL DEFAULT 30,
      "mock_location_policy" varchar(30) NOT NULL DEFAULT 'reject',
      "play_integrity_policy" varchar(40) NOT NULL DEFAULT 'require_device',
      "require_live_selfie" boolean NOT NULL DEFAULT true,
      "allow_manual_verification" boolean NOT NULL DEFAULT true,
      "photo_retention_days" integer NOT NULL DEFAULT 180,
      "liveness_enabled" boolean NOT NULL DEFAULT false,
      "notify_roles" jsonb NOT NULL DEFAULT '["admin","kepala_madrasah","wakil_kepala"]',
      "updated_by" text REFERENCES "user"("id") ON DELETE SET NULL,
      "updated_at" timestamp DEFAULT now()
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "ext_attendance_locations" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "name" varchar(180) NOT NULL,
      "address" text,
      "latitude" double precision NOT NULL,
      "longitude" double precision NOT NULL,
      "radius_meters" integer NOT NULL DEFAULT 100,
      "max_accuracy_meters" integer NOT NULL DEFAULT 50,
      "notes" text,
      "is_active" boolean NOT NULL DEFAULT true,
      "created_by" text REFERENCES "user"("id") ON DELETE SET NULL,
      "created_at" timestamp DEFAULT now(),
      "updated_at" timestamp DEFAULT now()
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "ext_attendance_events" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "title" varchar(220) NOT NULL,
      "description" text,
      "event_type" varchar(60) NOT NULL DEFAULT 'dinas',
      "organizer" varchar(160),
      "event_date" date NOT NULL,
      "start_time" varchar(10) NOT NULL,
      "end_time" varchar(10) NOT NULL,
      "checkin_open_at" timestamptz NOT NULL,
      "checkin_close_at" timestamptz NOT NULL,
      "timezone" varchar(50) NOT NULL DEFAULT 'Asia/Makassar',
      "location_id" uuid REFERENCES "ext_attendance_locations"("id") ON DELETE SET NULL,
      "location_name_snapshot" varchar(180) NOT NULL,
      "location_address_snapshot" text,
      "snapshot_lat" double precision NOT NULL,
      "snapshot_lng" double precision NOT NULL,
      "snapshot_radius_meters" integer NOT NULL DEFAULT 100,
      "max_accuracy_override" integer,
      "target_mode" varchar(30) NOT NULL DEFAULT 'selected',
      "attachment_url" text,
      "attachment_name" varchar(255),
      "status" varchar(30) NOT NULL DEFAULT 'active',
      "created_by" text REFERENCES "user"("id") ON DELETE SET NULL,
      "created_at" timestamp DEFAULT now(),
      "updated_at" timestamp DEFAULT now(),
      "deleted_at" timestamp
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "ext_attendance_participants" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "event_id" uuid NOT NULL REFERENCES "ext_attendance_events"("id") ON DELETE CASCADE,
      "employee_id" uuid NOT NULL REFERENCES "employees"("id") ON DELETE CASCADE,
      "user_id" text REFERENCES "user"("id") ON DELETE SET NULL,
      "is_required" boolean NOT NULL DEFAULT true,
      "created_at" timestamp DEFAULT now()
    );
  `);
  await db.execute(sql`
    CREATE UNIQUE INDEX IF NOT EXISTS "uq_ext_att_participants_event_emp"
    ON "ext_attendance_participants" ("event_id", "employee_id");
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "registered_devices" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
      "employee_id" uuid REFERENCES "employees"("id") ON DELETE SET NULL,
      "device_key_id" varchar(80) NOT NULL,
      "public_key_pem" text NOT NULL,
      "key_attestation_level" varchar(30) NOT NULL DEFAULT 'unknown',
      "attestation_verified" boolean NOT NULL DEFAULT false,
      "device_model" varchar(140),
      "device_manufacturer" varchar(100),
      "os_version" varchar(40),
      "sdk_int" integer,
      "app_version" varchar(40),
      "integrity_status_on_register" varchar(50),
      "registration_reason" text,
      "status" varchar(30) NOT NULL DEFAULT 'pending',
      "registered_at" timestamptz DEFAULT now(),
      "approved_by" text REFERENCES "user"("id") ON DELETE SET NULL,
      "approved_at" timestamptz,
      "last_used_at" timestamptz,
      "revoked_at" timestamptz,
      "revoked_by" text REFERENCES "user"("id") ON DELETE SET NULL,
      "revoke_reason" text
    );
  `);
  await db.execute(sql`
    CREATE UNIQUE INDEX IF NOT EXISTS "uq_registered_devices_active_user"
    ON "registered_devices" ("user_id") WHERE "status" = 'active';
  `);
  await db.execute(sql`
    CREATE UNIQUE INDEX IF NOT EXISTS "uq_registered_devices_active_key"
    ON "registered_devices" ("device_key_id") WHERE "status" IN ('active', 'pending');
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "device_binding_logs" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "user_id" text REFERENCES "user"("id") ON DELETE SET NULL,
      "action" varchar(50) NOT NULL,
      "old_device_id" uuid,
      "new_device_id" uuid,
      "old_key_masked" varchar(40),
      "new_key_masked" varchar(40),
      "reason" text NOT NULL,
      "actor_user_id" text REFERENCES "user"("id") ON DELETE SET NULL,
      "ip_address" varchar(80),
      "created_at" timestamptz DEFAULT now()
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "ext_attendance_challenges" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "nonce" varchar(96) UNIQUE NOT NULL,
      "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
      "event_id" uuid REFERENCES "ext_attendance_events"("id") ON DELETE CASCADE,
      "purpose" varchar(40) NOT NULL,
      "device_key_id" varchar(80),
      "expires_at" timestamptz NOT NULL,
      "used_at" timestamptz,
      "created_at" timestamptz DEFAULT now()
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "ext_attendance_photos" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "event_id" uuid NOT NULL REFERENCES "ext_attendance_events"("id") ON DELETE CASCADE,
      "employee_id" uuid NOT NULL REFERENCES "employees"("id") ON DELETE CASCADE,
      "user_id" text REFERENCES "user"("id") ON DELETE SET NULL,
      "file_name" varchar(255) NOT NULL,
      "stored_path" text NOT NULL,
      "sha256_hash" varchar(64) NOT NULL,
      "mime_type" varchar(60) NOT NULL DEFAULT 'image/jpeg',
      "file_size" integer NOT NULL DEFAULT 0,
      "captured_source" varchar(40) NOT NULL DEFAULT 'camerax_front',
      "purged_at" timestamptz,
      "created_at" timestamptz DEFAULT now()
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "ext_attendance_records" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "event_id" uuid NOT NULL REFERENCES "ext_attendance_events"("id") ON DELETE CASCADE,
      "employee_id" uuid NOT NULL REFERENCES "employees"("id") ON DELETE CASCADE,
      "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE SET NULL,
      "registered_device_id" uuid REFERENCES "registered_devices"("id") ON DELETE SET NULL,
      "attendance_mode" varchar(30) NOT NULL DEFAULT 'gps_native',
      "status" varchar(30) NOT NULL DEFAULT 'hadir',
      "idempotency_key" varchar(96) UNIQUE NOT NULL,
      "checked_in_at" timestamptz NOT NULL,
      "submitted_lat" double precision,
      "submitted_lng" double precision,
      "gps_accuracy_meters" double precision,
      "distance_meters" double precision,
      "location_captured_at" timestamptz,
      "is_mock_reported" boolean NOT NULL DEFAULT false,
      "integrity_verdict" varchar(60),
      "integrity_status" varchar(40) NOT NULL DEFAULT 'unverified',
      "photo_id" uuid REFERENCES "ext_attendance_photos"("id") ON DELETE SET NULL,
      "manual_request_id" uuid,
      "signature_verified" boolean NOT NULL DEFAULT false,
      "verified_by_user_id" text REFERENCES "user"("id") ON DELETE SET NULL,
      "verified_at" timestamptz,
      "verification_notes" text,
      "rejection_reason" text,
      "retained_until" timestamptz NOT NULL,
      "pii_purged_at" timestamptz,
      "created_at" timestamptz DEFAULT now(),
      "updated_at" timestamptz DEFAULT now()
    );
  `);
  await db.execute(sql`
    CREATE UNIQUE INDEX IF NOT EXISTS "uq_ext_att_records_valid_once"
    ON "ext_attendance_records" ("event_id", "employee_id") WHERE "status" = 'hadir';
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "ext_attendance_manual_requests" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "event_id" uuid NOT NULL REFERENCES "ext_attendance_events"("id") ON DELETE CASCADE,
      "employee_id" uuid NOT NULL REFERENCES "employees"("id") ON DELETE CASCADE,
      "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
      "technical_issue_type" varchar(50) NOT NULL,
      "reason" text NOT NULL,
      "evidence_photo_id" uuid REFERENCES "ext_attendance_photos"("id") ON DELETE SET NULL,
      "reported_lat" double precision,
      "reported_lng" double precision,
      "status" varchar(30) NOT NULL DEFAULT 'pending',
      "reviewed_by" text REFERENCES "user"("id") ON DELETE SET NULL,
      "reviewed_at" timestamptz,
      "review_notes" text,
      "created_at" timestamptz DEFAULT now(),
      "updated_at" timestamptz DEFAULT now()
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "attendance_security_logs" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "user_id" text REFERENCES "user"("id") ON DELETE SET NULL,
      "employee_id" uuid REFERENCES "employees"("id") ON DELETE SET NULL,
      "event_id" uuid REFERENCES "ext_attendance_events"("id") ON DELETE SET NULL,
      "registered_device_id" uuid REFERENCES "registered_devices"("id") ON DELETE SET NULL,
      "event_code" varchar(60) NOT NULL,
      "severity" varchar(20) NOT NULL DEFAULT 'warning',
      "outcome" varchar(40) NOT NULL,
      "details" jsonb DEFAULT '{}',
      "ip_address" varchar(80),
      "created_at" timestamptz DEFAULT now()
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "ext_attendance_notifications" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "event_id" uuid NOT NULL REFERENCES "ext_attendance_events"("id") ON DELETE CASCADE,
      "record_id" uuid REFERENCES "ext_attendance_records"("id") ON DELETE SET NULL,
      "actor_user_id" text REFERENCES "user"("id") ON DELETE SET NULL,
      "actor_name" varchar(180) NOT NULL,
      "event_title" varchar(220) NOT NULL,
      "notif_type" varchar(40) NOT NULL DEFAULT 'attendance_checkin',
      "message" text NOT NULL,
      "time_label_wita" varchar(30) NOT NULL,
      "fcm_sent_count" integer NOT NULL DEFAULT 0,
      "created_at" timestamptz DEFAULT now()
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "fcm_device_tokens" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
      "fcm_token" text UNIQUE NOT NULL,
      "platform" varchar(30) NOT NULL DEFAULT 'android',
      "app_version" varchar(40),
      "is_active" boolean NOT NULL DEFAULT true,
      "last_seen_at" timestamptz DEFAULT now(),
      "created_at" timestamptz DEFAULT now()
    );
  `);

  await db.execute(sql`CREATE INDEX IF NOT EXISTS "idx_ext_att_events_date_status" ON "ext_attendance_events" ("event_date", "status") WHERE "deleted_at" IS NULL;`);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS "idx_ext_att_records_event_status" ON "ext_attendance_records" ("event_id", "status");`);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS "idx_ext_att_records_retention" ON "ext_attendance_records" ("retained_until") WHERE "pii_purged_at" IS NULL;`);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS "idx_ext_att_sec_logs_event" ON "attendance_security_logs" ("event_id", "created_at" DESC);`);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS "idx_ext_att_challenges_exp" ON "ext_attendance_challenges" ("expires_at");`);

  // Pengingat peserta 2-fase (awal buka & menjelang tutup)
  await db.execute(sql`
    ALTER TABLE "ext_attendance_settings"
      ADD COLUMN IF NOT EXISTS "enable_opening_reminder" boolean NOT NULL DEFAULT true,
      ADD COLUMN IF NOT EXISTS "enable_closing_reminder" boolean NOT NULL DEFAULT true,
      ADD COLUMN IF NOT EXISTS "closing_reminder_minutes" integer NOT NULL DEFAULT 15;
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "ext_attendance_reminder_dispatches" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "event_id" uuid NOT NULL REFERENCES "ext_attendance_events"("id") ON DELETE CASCADE,
      "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
      "phase" varchar(30) NOT NULL,
      "sent_via" varchar(30) NOT NULL DEFAULT 'fcm_sse',
      "created_at" timestamptz DEFAULT now()
    );
  `);
  await db.execute(sql`
    CREATE UNIQUE INDEX IF NOT EXISTS "uq_ext_att_reminder_event_user_phase"
    ON "ext_attendance_reminder_dispatches" ("event_id", "user_id", "phase");
  `);
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS "idx_ext_att_reminder_event"
    ON "ext_attendance_reminder_dispatches" ("event_id", "phase");
  `);

  // Seed default singleton settings row if empty
  try {
    const cnt = await db.execute(sql`SELECT COUNT(*) AS c FROM "ext_attendance_settings";`);
    const rows = (cnt as any).rows || cnt;
    if (rows[0] && (Number(rows[0].c) === 0 || Number(rows[0].count) === 0)) {
      await db.execute(sql`
        INSERT INTO "ext_attendance_settings" (
          "require_device_binding", "auto_approve_first_device", "allow_unregistered_menu_navigation",
          "default_radius_meters", "max_accuracy_meters", "max_location_age_seconds",
          "mock_location_policy", "play_integrity_policy", "require_live_selfie",
          "allow_manual_verification", "photo_retention_days", "liveness_enabled", "notify_roles"
        ) VALUES (
          true, true, true,
          100, 50, 30,
          'reject', 'require_device', true,
          true, 180, false, '["admin","kepala_madrasah","wakil_kepala"]'::jsonb
        );
      `);
    }
  } catch (err) {
    logger.warn({ err }, "[ext-attendance] Seed default settings skipped/failed");
  }

  // Migrasi satu kali (idempoten): aktifkan auto_approve_first_device untuk GTK terhubung
  try {
    await db.execute(sql`
      ALTER TABLE "ext_attendance_settings"
        ALTER COLUMN "auto_approve_first_device" SET DEFAULT true;
    `);
    const migCheck = await db.execute(
      sql`SELECT "key" FROM "site_settings" WHERE "key" = 'ext_att_auto_approve_first_device_v1' LIMIT 1;`
    );
    const migRows = (migCheck as any).rows || migCheck;
    if (!migRows || migRows.length === 0) {
      await db.execute(sql`UPDATE "ext_attendance_settings" SET "auto_approve_first_device" = true;`);
      await db.execute(sql`
        INSERT INTO "site_settings" ("key", "value", "group")
        VALUES ('ext_att_auto_approve_first_device_v1', 'done', 'system')
        ON CONFLICT ("key") DO NOTHING;
      `);
    }
  } catch (err) {
    logger.warn({ err }, "[ext-attendance] Auto-approve migration check skipped");
  }

  logger.info("External Attendance tables ready.");
}
