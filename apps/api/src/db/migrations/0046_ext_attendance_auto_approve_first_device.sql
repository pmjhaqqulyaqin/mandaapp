ALTER TABLE "ext_attendance_settings"
  ALTER COLUMN "auto_approve_first_device" SET DEFAULT true;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM "site_settings" WHERE "key" = 'ext_att_auto_approve_first_device_v1'
  ) THEN
    UPDATE "ext_attendance_settings" SET "auto_approve_first_device" = true;
    INSERT INTO "site_settings" ("key", "value", "group")
    VALUES ('ext_att_auto_approve_first_device_v1', 'done', 'system')
    ON CONFLICT ("key") DO NOTHING;
  END IF;
END $$;
