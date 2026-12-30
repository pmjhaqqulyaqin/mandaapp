import { isNotNull, sql } from "drizzle-orm";
import { db } from "./index";
import { employees } from "./schema";
import logger from "../lib/logger";
import { adoptEmployeeOwnershipForUser } from "../modules/employees/portability";

/**
 * Idempotent migration (0047):
 * - Ensures `employee_id` / `penguji_employee_id` columns & indexes exist on all employee-owned tables
 * - Converts `user_id` FK from NOT NULL / ON DELETE CASCADE -> NULLABLE / ON DELETE SET NULL
 * - Backfills `employee_id` from active `employees.user_id` links
 * - Reconciles any existing orphaned rows already marked with `employee_id` onto the currently linked `user_id`
 */
export async function ensureEmployeeOwnershipPortability(): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "lkh_templates"
      ADD COLUMN IF NOT EXISTS "employee_id" uuid REFERENCES "employees"("id") ON DELETE SET NULL;
  `);
  await db.execute(sql`
    ALTER TABLE "lkh_user_preferences"
      ADD COLUMN IF NOT EXISTS "employee_id" uuid REFERENCES "employees"("id") ON DELETE SET NULL;
  `);
  await db.execute(sql`
    ALTER TABLE "ppdb_tes_config"
      ADD COLUMN IF NOT EXISTS "penguji_employee_id" uuid REFERENCES "employees"("id") ON DELETE SET NULL;
  `);

  await db.execute(sql`
    DO $$
    DECLARE
      tbl text;
      fk_name text;
    BEGIN
      FOREACH tbl IN ARRAY ARRAY[
        'lkh_work_schedules',
        'lkh_additional_tasks',
        'lkh_templates',
        'lkh_agendas',
        'lkh_notes',
        'lkh_entries',
        'lkh_user_preferences',
        'komite_petugas_akses',
        'kbk_petugas_akses'
      ]
      LOOP
        IF EXISTS (
          SELECT 1 FROM information_schema.tables
          WHERE table_schema = 'public' AND table_name = tbl
        ) THEN
          IF EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = tbl AND column_name = 'user_id' AND is_nullable = 'NO'
          ) THEN
            EXECUTE format('ALTER TABLE %I ALTER COLUMN user_id DROP NOT NULL', tbl);
          END IF;

          FOR fk_name IN
            SELECT tc.constraint_name
            FROM information_schema.table_constraints tc
            JOIN information_schema.key_column_usage kcu
              ON tc.constraint_name = kcu.constraint_name AND tc.table_schema = kcu.table_schema
            WHERE tc.table_schema = 'public'
              AND tc.table_name = tbl
              AND tc.constraint_type = 'FOREIGN KEY'
              AND kcu.column_name = 'user_id'
          LOOP
            EXECUTE format('ALTER TABLE %I DROP CONSTRAINT IF EXISTS %I', tbl, fk_name);
          END LOOP;

          EXECUTE format(
            'ALTER TABLE %I ADD CONSTRAINT %I FOREIGN KEY (user_id) REFERENCES "user"(id) ON DELETE SET NULL',
            tbl,
            tbl || '_user_id_user_id_fk'
          );
        END IF;
      END LOOP;
    END $$;
  `);

  await db.execute(sql`
    DO $$
    DECLARE
      fk_name text;
    BEGIN
      IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'ppdb_tes_config') THEN
        FOR fk_name IN
          SELECT tc.constraint_name
          FROM information_schema.table_constraints tc
          JOIN information_schema.key_column_usage kcu
            ON tc.constraint_name = kcu.constraint_name AND tc.table_schema = kcu.table_schema
          WHERE tc.table_schema = 'public'
            AND tc.table_name = 'ppdb_tes_config'
            AND tc.constraint_type = 'FOREIGN KEY'
            AND kcu.column_name = 'penguji_id'
        LOOP
          EXECUTE format('ALTER TABLE "ppdb_tes_config" DROP CONSTRAINT IF EXISTS %I', fk_name);
        END LOOP;

        ALTER TABLE "ppdb_tes_config"
          ADD CONSTRAINT "ppdb_tes_config_penguji_id_user_id_fk"
          FOREIGN KEY ("penguji_id") REFERENCES "user"("id") ON DELETE SET NULL;
      END IF;
    END $$;
  `);

  await db.execute(sql`CREATE INDEX IF NOT EXISTS "idx_lkh_agendas_employee_date" ON "lkh_agendas" ("employee_id", "event_date");`);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS "idx_lkh_additional_tasks_employee" ON "lkh_additional_tasks" ("employee_id");`);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS "idx_lkh_work_schedules_employee" ON "lkh_work_schedules" ("employee_id", "day_of_week");`);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS "idx_lkh_notes_employee_date" ON "lkh_notes" ("employee_id", "note_date");`);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS "idx_lkh_templates_employee" ON "lkh_templates" ("employee_id");`);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS "idx_lkh_user_preferences_employee" ON "lkh_user_preferences" ("employee_id");`);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS "idx_komite_petugas_employee" ON "komite_petugas_akses" ("employee_id");`);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS "idx_kbk_petugas_employee" ON "kbk_petugas_akses" ("employee_id");`);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS "idx_ppdb_tes_config_penguji_employee" ON "ppdb_tes_config" ("penguji_employee_id");`);

  // One-time data backfill + existing relinked-account reconciliation
  await db.execute(sql`UPDATE "lkh_entries" t SET "employee_id" = e.id FROM "employees" e WHERE t."employee_id" IS NULL AND t."user_id" = e."user_id" AND e."user_id" IS NOT NULL;`);
  await db.execute(sql`UPDATE "lkh_agendas" t SET "employee_id" = e.id FROM "employees" e WHERE t."employee_id" IS NULL AND t."user_id" = e."user_id" AND e."user_id" IS NOT NULL;`);
  await db.execute(sql`UPDATE "lkh_additional_tasks" t SET "employee_id" = e.id FROM "employees" e WHERE t."employee_id" IS NULL AND t."user_id" = e."user_id" AND e."user_id" IS NOT NULL;`);
  await db.execute(sql`UPDATE "lkh_work_schedules" t SET "employee_id" = e.id FROM "employees" e WHERE t."employee_id" IS NULL AND t."user_id" = e."user_id" AND e."user_id" IS NOT NULL;`);
  await db.execute(sql`UPDATE "lkh_notes" t SET "employee_id" = e.id FROM "employees" e WHERE t."employee_id" IS NULL AND t."user_id" = e."user_id" AND e."user_id" IS NOT NULL;`);
  await db.execute(sql`UPDATE "lkh_templates" t SET "employee_id" = e.id FROM "employees" e WHERE t."employee_id" IS NULL AND t."is_global" = false AND t."user_id" = e."user_id" AND e."user_id" IS NOT NULL;`);
  await db.execute(sql`UPDATE "lkh_user_preferences" t SET "employee_id" = e.id FROM "employees" e WHERE t."employee_id" IS NULL AND t."user_id" = e."user_id" AND e."user_id" IS NOT NULL;`);
  await db.execute(sql`UPDATE "komite_petugas_akses" t SET "employee_id" = e.id FROM "employees" e WHERE t."employee_id" IS NULL AND t."user_id" = e."user_id" AND e."user_id" IS NOT NULL;`);
  await db.execute(sql`UPDATE "kbk_petugas_akses" t SET "employee_id" = e.id FROM "employees" e WHERE t."employee_id" IS NULL AND t."user_id" = e."user_id" AND e."user_id" IS NOT NULL;`);
  await db.execute(sql`UPDATE "ppdb_tes_config" t SET "penguji_employee_id" = e.id FROM "employees" e WHERE t."penguji_employee_id" IS NULL AND t."penguji_id" = e."user_id" AND e."user_id" IS NOT NULL;`);

  // Automatically restore/reconcile any employees who already switched accounts prior to this migration
  const linkedEmployees = await db
    .select({ id: employees.id, userId: employees.userId })
    .from(employees)
    .where(isNotNull(employees.userId));

  let reconciledEmployees = 0;
  for (const emp of linkedEmployees) {
    if (!emp.userId) continue;
    const summary = await adoptEmployeeOwnershipForUser(db, emp.id, emp.userId);
    const touched =
      summary.entries +
      summary.agendas +
      summary.tasks +
      summary.workSchedules +
      summary.notes +
      summary.templates +
      summary.komiteRoles +
      summary.kbkRoles +
      summary.ppdbTests +
      (summary.preferencesMigrated ? 1 : 0);
    if (touched > 0) reconciledEmployees += 1;
  }

  logger.info(
    { linkedEmployees: linkedEmployees.length, reconciledEmployees },
    "Employee ownership portability migration verified."
  );
}
