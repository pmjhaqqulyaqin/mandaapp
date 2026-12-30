import { db } from "../../db";
import { ensureMutasiSchemaColumns } from "../../db/mutasiMigration";
import {
  auditLogs,
  classHomeroomAssignments,
  classes,
  distribusiJam,
  employeeMutationRecords,
  employees,
  gwPenugasanGuruWali,
  jurnalEntries,
  lkhEntries,
  teachingSubjects,
  user as userTable,
} from "../../db/schema";
import { eq, sql, ilike, and, isNull, ne, inArray } from "drizzle-orm";
import {
  adoptEmployeeOwnershipForUser,
  backfillEmployeeOwnershipForUser,
} from "./portability";
import logger from "../../lib/logger";
import {
  computeSwitchableRoles,
  getAllMasterRoles,
  getMasterRolesMap,
  normalizeAndValidateTugasTambahan,
  parseTugasTambahanArray,
  syncEmployeeAndUserRole,
} from "../users/roleSyncService";

/** Strip all non-alphanumeric chars for flexible NIP matching */
function normalizeNip(nip: string | null | undefined): string {
  if (!nip) return '';
  return nip.replace(/[^a-zA-Z0-9]/g, '').trim();
}

export class EmployeeService {
  static async getAllEmployees(filters?: { type?: string; includeArchived?: boolean }) {
    const runQuery = async () => {
      const conds: any[] = [];
      if (!filters?.includeArchived) {
        conds.push(isNull(employees.deletedAt));
      }
      if (filters?.type) {
        if (filters.type === "Guru") {
          conds.push(inArray(employees.type, ["Guru", "Guru BK", "BK"]));
        } else {
          conds.push(eq(employees.type, filters.type));
        }
      }
      return conds.length > 0
        ? db.select().from(employees).where(and(...conds))
        : db.select().from(employees);
    };

    let rows: typeof employees.$inferSelect[];
    try {
      rows = await runQuery();
    } catch (err: any) {
      if (err?.code === "42703" || /column .* does not exist/i.test(String(err?.message || ""))) {
        await ensureMutasiSchemaColumns();
        rows = await runQuery();
      } else {
        throw err;
      }
    }

    const [allClasses, roleMap] = await Promise.all([
      db.select({ id: classes.id, name: classes.name, homeroomTeacherId: classes.homeroomTeacherId }).from(classes),
      getMasterRolesMap(),
    ]);

    const homeroomByEmp = new Map<string, string[]>();
    for (const c of allClasses) {
      if (c.homeroomTeacherId) {
        const arr = homeroomByEmp.get(c.homeroomTeacherId) || [];
        arr.push(c.name);
        homeroomByEmp.set(c.homeroomTeacherId, arr);
      }
    }

    return rows.map((emp) => {
      const tugas = parseTugasTambahanArray(emp.tugasTambahan);
      const switchableRoles = computeSwitchableRoles(emp.type, tugas, roleMap);
      return {
        ...emp,
        tugasTambahan: tugas,
        homeroomClassNames: homeroomByEmp.get(emp.id) || [],
        switchableRoles,
        effectiveRole: switchableRoles[0] || "guru",
      };
    });
  }

  static async getEmployeeById(id: string) {
    const results = await db.select().from(employees).where(eq(employees.id, id));
    const emp = results[0];
    if (!emp) return null;
    const roleMap = await getMasterRolesMap();
    const homeroomClasses = await db
      .select({ name: classes.name })
      .from(classes)
      .where(eq(classes.homeroomTeacherId, emp.id));
    const tugas = parseTugasTambahanArray(emp.tugasTambahan);
    const switchableRoles = computeSwitchableRoles(emp.type, tugas, roleMap);
    return {
      ...emp,
      tugasTambahan: tugas,
      homeroomClassNames: homeroomClasses.map((c) => c.name),
      switchableRoles,
      effectiveRole: switchableRoles[0] || "guru",
    };
  }

  /** Find employee by NIP — tries exact match first, then normalized (stripped) match */
  static async findByNip(nip: string) {
    const trimmed = nip.trim();
    if (!trimmed) return null;

    // 1. Exact match
    const exact = await db.select().from(employees).where(eq(employees.nip, trimmed)).limit(1);
    if (exact.length > 0) return exact[0];

    // 2. Normalized match (strip dashes, spaces, dots)
    const normalized = normalizeNip(trimmed);
    if (!normalized) return null;
    const all = await db.select().from(employees);
    const found = all.find(e => normalizeNip(e.nip) === normalized);
    return found || null;
  }

  /**
   * Link a user account to an employee record via NIP.
   * Validates:
   * - Employee with that NIP exists
   * - Employee is not already linked to a DIFFERENT user
   * Returns the updated employee or throws an error.
   */
  static async linkUserToEmployee(nip: string, userId: string) {
    const employee = await this.findByNip(nip);
    if (!employee) {
      throw new Error("NIP_NOT_FOUND");
    }

    // Check if already linked to a different user
    if (employee.userId && employee.userId !== userId) {
      throw new Error("NIP_ALREADY_LINKED");
    }

    // Already linked to this user — ensure portability ownership is reconciled (idempotent)
    if (employee.userId === userId) {
      await adoptEmployeeOwnershipForUser(db, employee.id, userId);
      return employee;
    }

    const { linkedEmployee, adoptionSummary } = await db.transaction(async (tx) => {
      const [updated] = await tx
        .update(employees)
        .set({ userId, updatedAt: new Date() })
        .where(eq(employees.id, employee.id))
        .returning();

      const summary = await adoptEmployeeOwnershipForUser(tx, employee.id, userId);

      // Sync: if employee has a photo, also set it as user avatar
      if (employee.photoUrl) {
        await tx
          .update(userTable)
          .set({ image: employee.photoUrl, updatedAt: new Date() })
          .where(eq(userTable.id, userId));
      }

      await tx.insert(auditLogs).values({
        userId,
        action: "employee_relink_adoption",
        targetType: "employees",
        targetId: employee.id,
        details: JSON.stringify({ nip: employee.nip, adopted: summary }),
      });

      return { linkedEmployee: updated, adoptionSummary: summary };
    });

    logger.info(
      { userId, employeeId: employee.id, adoptionSummary },
      "Linked user to employee and reconciled employee-owned records."
    );

    // Sync user role immediately from employee type & tugas tambahan
    await syncEmployeeAndUserRole(employee.id);

    return linkedEmployee;
  }

  /** Unlink the current user's account from any employee record */
  static async unlinkUserFromEmployee(userId: string) {
    return db.transaction(async (tx) => {
      const linked = await tx
        .select()
        .from(employees)
        .where(eq(employees.userId, userId));

      for (const emp of linked) {
        await backfillEmployeeOwnershipForUser(tx, userId, emp.id);
      }

      const results = await tx
        .update(employees)
        .set({ userId: null, updatedAt: new Date() })
        .where(eq(employees.userId, userId))
        .returning();

      if (results.length > 0) {
        await tx.insert(auditLogs).values({
          userId,
          action: "employee_unlink",
          targetType: "employees",
          targetId: results[0].id,
          details: JSON.stringify({ nip: results[0].nip }),
        });
      }

      return results;
    });
  }

  /** Admin: Reset (unlink) an employee's user link by employee ID */
  static async resetEmployeeLink(employeeId: string) {
    const employee = await this.getEmployeeById(employeeId);
    if (!employee) {
      throw new Error("EMPLOYEE_NOT_FOUND");
    }
    if (!employee.userId) {
      throw new Error("EMPLOYEE_NOT_LINKED");
    }

    const previousUserId = employee.userId;
    return db.transaction(async (tx) => {
      await backfillEmployeeOwnershipForUser(tx, previousUserId, employeeId);

      const results = await tx
        .update(employees)
        .set({ userId: null, updatedAt: new Date() })
        .where(eq(employees.id, employeeId))
        .returning();

      await tx.insert(auditLogs).values({
        userId: previousUserId,
        action: "employee_link_reset",
        targetType: "employees",
        targetId: employeeId,
        details: JSON.stringify({ previousUserId, nip: employee.nip }),
      });

      return results[0];
    });
  }

  /** Update employee photo URL */
  static async updatePhoto(employeeId: string, photoUrl: string) {
    const results = await db.update(employees)
      .set({ photoUrl, updatedAt: new Date() })
      .where(eq(employees.id, employeeId))
      .returning();
    return results[0] || null;
  }

  /** Update user.image (better-auth user table) */
  static async updateUserImage(userId: string, imageUrl: string) {
    await db.update(userTable)
      .set({ image: imageUrl, updatedAt: new Date() })
      .where(eq(userTable.id, userId));
  }

  static async resolveEmployeeForUser(userId: string, userName: string, userEmail: string) {
    // 1. Exact match by userId
    const byUserId = await db.select().from(employees).where(eq(employees.userId, userId)).limit(1);
    if (byUserId.length > 0) return byUserId[0];

    // Fallback based on name has been removed to prevent auto-relinking after manual unlink.
    // Users must manually link their employee data via NIP in the profile.
    return null;
  }

  static async createEmployee(data: any) {
    const existing = data.nip
      ? (await db.select().from(employees).where(eq(employees.nip, data.nip)).limit(1))[0]
      : null;
    const homeroomRows = existing
      ? await db.select({ id: classes.id }).from(classes).where(eq(classes.homeroomTeacherId, existing.id)).limit(1)
      : [];

    const employeeType = data.type || existing?.type || "Guru";
    const { tugasTambahan } = await normalizeAndValidateTugasTambahan({
      employeeType,
      requestedTugas: data.tugasTambahan ?? existing?.tugasTambahan ?? [],
      isHomeroomTeacher: homeroomRows.length > 0,
      strict: true,
    });

    const payload = { ...data, type: employeeType, tugasTambahan };
    const results = await db.insert(employees)
      .values(payload)
      .onConflictDoUpdate({
        target: employees.nip,
        set: payload
      })
      .returning();

    const saved = results[0];
    if (saved) {
      await syncEmployeeAndUserRole(saved.id);
    }
    return this.getEmployeeById(saved.id);
  }

  static async bulkCreateEmployees(data: any[]) {
    const masterRoles = await getAllMasterRoles();
    const bySlug = new Map(masterRoles.map((r) => [r.slug.toLowerCase(), r.slug]));
    const byName = new Map(masterRoles.map((r) => [r.name.toLowerCase(), r.slug]));

    const prepared = await Promise.all(
      data.map(async (row) => {
        const rawList = parseTugasTambahanArray(row.tugasTambahan);
        const mappedSlugs = rawList
          .map((item) => bySlug.get(item.toLowerCase()) || byName.get(item.toLowerCase()) || "")
          .filter(Boolean);
        const { tugasTambahan } = await normalizeAndValidateTugasTambahan({
          employeeType: row.type || "Guru",
          requestedTugas: mappedSlugs,
          isHomeroomTeacher: false,
          strict: false,
        });
        return { ...row, tugasTambahan };
      })
    );

    // Avoid dropping existing teachers based on NIP
    const results = await db.insert(employees)
      .values(prepared)
      .onConflictDoNothing({ target: employees.nip })
      .returning();

    for (const row of results) {
      await syncEmployeeAndUserRole(row.id);
    }
    return results;
  }

  static async updateEmployee(id: string, data: any) {
    const existing = await db.select().from(employees).where(eq(employees.id, id)).limit(1);
    if (existing.length === 0) return null;
    const prev = existing[0];

    const payload: any = { ...data, updatedAt: new Date() };
    if (data.type !== undefined || data.tugasTambahan !== undefined) {
      const homeroomRows = await db
        .select({ id: classes.id })
        .from(classes)
        .where(eq(classes.homeroomTeacherId, id))
        .limit(1);

      const { tugasTambahan } = await normalizeAndValidateTugasTambahan({
        employeeType: data.type ?? prev.type,
        requestedTugas: data.tugasTambahan !== undefined ? data.tugasTambahan : prev.tugasTambahan,
        isHomeroomTeacher: homeroomRows.length > 0,
        strict: true,
      });
      payload.tugasTambahan = tugasTambahan;
    }

    const results = await db.update(employees).set(payload).where(eq(employees.id, id)).returning();
    const updated = results[0];
    if (updated) {
      await syncEmployeeAndUserRole(updated.id);
    }
    return updated ? this.getEmployeeById(updated.id) : null;
  }

  static async deleteEmployee(id: string) {
    const [existing] = await db.select().from(employees).where(eq(employees.id, id)).limit(1);
    if (!existing) return null;

    // Anti Hard-Delete: periksa jejak transaksi GTK sebelum menghapus fisik
    const [hasDist, hasTs, hasLkh, hasJurnal, hasHom, hasGw, hasMut] = await Promise.all([
      db.select({ id: distribusiJam.id }).from(distribusiJam).where(eq(distribusiJam.guruId, id)).limit(1),
      db.select({ id: teachingSubjects.id }).from(teachingSubjects).where(eq(teachingSubjects.employeeId, id)).limit(1),
      db.select({ id: lkhEntries.id }).from(lkhEntries).where(eq(lkhEntries.employeeId, id)).limit(1),
      db.select({ id: jurnalEntries.id }).from(jurnalEntries).where(eq(jurnalEntries.teacherId, id)).limit(1),
      db.select({ id: classHomeroomAssignments.id }).from(classHomeroomAssignments).where(eq(classHomeroomAssignments.employeeId, id)).limit(1),
      db.select({ id: gwPenugasanGuruWali.id }).from(gwPenugasanGuruWali).where(eq(gwPenugasanGuruWali.guruEmployeeId, id)).limit(1),
      db.select({ id: employeeMutationRecords.id }).from(employeeMutationRecords).where(eq(employeeMutationRecords.employeeId, id)).limit(1),
    ]);

    const hasHistory =
      hasDist.length > 0 ||
      hasTs.length > 0 ||
      hasLkh.length > 0 ||
      hasJurnal.length > 0 ||
      hasHom.length > 0 ||
      hasGw.length > 0 ||
      hasMut.length > 0;

    if (hasHistory) {
      const [archived] = await db
        .update(employees)
        .set({
          status: "non_aktif",
          deletedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(employees.id, id))
        .returning();
      return { ...archived, softArchived: true };
    }

    const results = await db.delete(employees).where(eq(employees.id, id)).returning();
    return results[0] ? { ...results[0], softArchived: false } : null;
  }
}
