import { sql, eq } from "drizzle-orm";
import { db } from "./index";
import { masterRoles, siteSettings } from "./schema";
import { SYSTEM_ROLE_SEEDS } from "../modules/users/roleConstants";
import { syncAllEmployeesRoles } from "../modules/users/roleSyncService";
import logger from "../lib/logger";

export async function ensureRoleAndEmployeeSyncMigration() {
  // 1. Create master_roles table
  await db.execute(sql`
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
  `);

  // 2. Seed built-in system roles (idempotent; preserves any admin-edited names/descriptions)
  for (const seed of SYSTEM_ROLE_SEEDS) {
    await db
      .insert(masterRoles)
      .values({
        slug: seed.slug,
        name: seed.name,
        description: seed.description,
        color: seed.color,
        isSystem: seed.isSystem,
        isStaffRole: seed.isStaffRole,
        isAssignableAsTugasTambahan: seed.isAssignableAsTugasTambahan,
        isExclusive: seed.isExclusive,
        isAutoFromClass: seed.isAutoFromClass,
        sortOrder: seed.sortOrder,
      })
      .onConflictDoNothing({ target: masterRoles.slug });
  }

  // Ensure built-in exclusivity & non-admin assignable flags stay enforced cleanly
  await db.execute(sql`
    UPDATE "master_roles"
    SET "is_assignable_tugas_tambahan" = false, "is_exclusive" = true
    WHERE "slug" = 'admin';
  `);
  await db.execute(sql`
    UPDATE "master_roles"
    SET "is_exclusive" = true
    WHERE "slug" IN ('kepala_madrasah', 'wakil_kepala', 'kepala_unit');
  `);
  // Refresh default descriptions only if untouched by Admin customizations
  await db.execute(sql`
    UPDATE "master_roles"
    SET "description" = 'Wakil Kepala Madrasah/Sekolah (hanya dapat dirangkap dengan Guru Wali)'
    WHERE "slug" = 'wakil_kepala' AND "description" = 'Wakil Kepala Madrasah/Sekolah (tidak bisa dirangkap)';
  `);
  await db.execute(sql`
    UPDATE "master_roles"
    SET "description" = 'Kepala unit/divisi layanan (hanya dapat dirangkap dengan Guru Wali)'
    WHERE "slug" = 'kepala_unit' AND "description" = 'Kepala unit/divisi layanan (tidak bisa dirangkap)';
  `);

  // 3. Widen user.role to varchar(64) and change default from 'student' to ''
  await db.execute(sql`
    ALTER TABLE "user" ALTER COLUMN "role" TYPE varchar(64);
  `);
  await db.execute(sql`
    ALTER TABLE "user" ALTER COLUMN "role" SET DEFAULT '';
  `);

  // 4. Add tugas_tambahan jsonb column on employees if missing
  await db.execute(sql`
    ALTER TABLE "employees" ADD COLUMN IF NOT EXISTS "tugas_tambahan" jsonb DEFAULT '[]'::jsonb;
  `);

  // 5. Safeguard & purge all accounts with role = 'student' (keeping student_profiles intact!)
  const existingStudentCheck = await db.execute(sql`
    SELECT COUNT(*)::int AS cnt FROM "user" WHERE "role" = 'student';
  `);
  const studentCheckRows = Array.isArray(existingStudentCheck)
    ? existingStudentCheck
    : (existingStudentCheck as any)?.rows;
  const studentAccountCount = Number(studentCheckRows?.[0]?.cnt || 0);

  if (studentAccountCount > 0) {
    await db.transaction(async (tx) => {
      // Safeguard: never delete an account actively linked to an employee or parent link
      await tx.execute(sql`
        UPDATE "user" u
        SET "role" = 'guru', "updated_at" = now()
        FROM "employees" e
        WHERE e."user_id" = u."id" AND u."role" = 'student';
      `);
      await tx.execute(sql`
        UPDATE "user" u
        SET "role" = 'orang_tua', "updated_at" = now()
        FROM "parent_links" p
        WHERE p."user_id" = u."id" AND u."role" = 'student';
      `);

      // Purge remaining pure student user accounts while leaving student_profiles untouched (user_id = NULL)
      await tx.execute(sql`
        DO $$
        DECLARE
          r RECORD;
          purge_count INTEGER;
        BEGIN
          CREATE TEMP TABLE IF NOT EXISTS _purge_student_users ON COMMIT DROP AS
            SELECT id FROM "user" WHERE role = 'student';

          SELECT COUNT(*) INTO purge_count FROM _purge_student_users;
          IF purge_count > 0 THEN
            -- Always preserve student_profiles rows (detach user_id only)
            UPDATE "student_profiles" SET "user_id" = NULL WHERE "user_id" IN (SELECT id FROM _purge_student_users);

            -- Dynamically handle every FK referencing public."user"(id)
            FOR r IN
              SELECT
                ns.nspname AS schema_name,
                cls.relname AS table_name,
                att.attname AS column_name,
                att.attnotnull AS is_not_null
              FROM pg_constraint con
              JOIN pg_class cls ON cls.oid = con.conrelid
              JOIN pg_namespace ns ON ns.oid = cls.relnamespace
              JOIN pg_attribute att ON att.attrelid = con.conrelid AND att.attnum = ANY(con.conkey)
              WHERE con.contype = 'f'
                AND con.confrelid = '"user"'::regclass
                AND array_length(con.conkey, 1) = 1
                AND NOT (ns.nspname = 'public' AND cls.relname = 'student_profiles')
            LOOP
              IF r.is_not_null THEN
                EXECUTE format(
                  'DELETE FROM %I.%I WHERE %I IN (SELECT id FROM _purge_student_users)',
                  r.schema_name, r.table_name, r.column_name
                );
              ELSE
                EXECUTE format(
                  'UPDATE %I.%I SET %I = NULL WHERE %I IN (SELECT id FROM _purge_student_users)',
                  r.schema_name, r.table_name, r.column_name, r.column_name
                );
              END IF;
            END LOOP;

            DELETE FROM "user" WHERE id IN (SELECT id FROM _purge_student_users);
          END IF;
        END $$;
      `);
    });
    logger.info({ purgedCandidateCount: studentAccountCount }, "Purged legacy 'student' user accounts while preserving student_profiles.");
  }

  // 6. Clean legacy 'student' entry from saved role_menu_permissions setting
  try {
    const [permRow] = await db
      .select()
      .from(siteSettings)
      .where(eq(siteSettings.key, "role_menu_permissions"))
      .limit(1);
    if (permRow?.value) {
      const parsed = JSON.parse(permRow.value);
      if (parsed && typeof parsed === "object" && Object.prototype.hasOwnProperty.call(parsed, "student")) {
        delete parsed.student;
        await db
          .update(siteSettings)
          .set({ value: JSON.stringify(parsed), updatedAt: new Date() })
          .where(eq(siteSettings.key, "role_menu_permissions"));
      }
    }
  } catch (err) {
    logger.warn({ err }, "Failed to clean 'student' from role_menu_permissions");
  }

  // 7. Synchronize all employees' tugas_tambahan (with classes.homeroom_teacher_id) and linked user.role
  const syncedCount = await syncAllEmployeesRoles();

  // 8. Employee Registration & Admin Approval columns/tables (mark existing active users approved cleanly)
  await db.execute(sql`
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
  `);

  await db.execute(sql`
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
  `);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS "idx_employee_registrations_status" ON "employee_registrations"("status");`);

  // Ensure any existing user with assigned role (and no pending/rejected registration) has approval_status = 'approved'
  await db.execute(sql`
    UPDATE "user" u
    SET "approval_status" = 'approved'
    WHERE (u."approval_status" IS NULL OR u."approval_status" = '')
      AND u."role" IS NOT NULL
      AND u."role" <> ''
      AND NOT EXISTS (
        SELECT 1 FROM "employee_registrations" er WHERE er."user_id" = u."id" AND er."status" <> 'approved'
      );
  `);

  logger.info({ syncedCount }, "Master roles, employee role sync, and approval migration ready.");
}
