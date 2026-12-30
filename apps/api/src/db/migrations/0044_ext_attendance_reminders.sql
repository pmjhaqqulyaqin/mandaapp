-- Migrasi 0044: Pengingat Peserta 2-Fase Presensi Kegiatan Eksternal (Awal Dibuka & Menjelang Berakhir)

ALTER TABLE "ext_attendance_settings"
  ADD COLUMN IF NOT EXISTS "enable_opening_reminder" boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "enable_closing_reminder" boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "closing_reminder_minutes" integer NOT NULL DEFAULT 15;

CREATE TABLE IF NOT EXISTS "ext_attendance_reminder_dispatches" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "event_id" uuid NOT NULL REFERENCES "ext_attendance_events"("id") ON DELETE CASCADE,
  "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "phase" varchar(30) NOT NULL,
  "sent_via" varchar(30) NOT NULL DEFAULT 'fcm_sse',
  "created_at" timestamptz DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS "uq_ext_att_reminder_event_user_phase"
ON "ext_attendance_reminder_dispatches" ("event_id", "user_id", "phase");

CREATE INDEX IF NOT EXISTS "idx_ext_att_reminder_event"
ON "ext_attendance_reminder_dispatches" ("event_id", "phase");
