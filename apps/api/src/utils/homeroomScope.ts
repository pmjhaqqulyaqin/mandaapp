import { Request } from "express";
import { eq } from "drizzle-orm";
import { db } from "../db";
import { classes, employees } from "../db/schema";

export interface WaliHomeroomScope {
  isWaliRole: boolean;
  employeeId: string | null;
  classIds: string[];
  classNames: string[];
}

/**
 * Resolves the active homeroom scope when the authenticated user's active role is `wali_kelas`.
 * Only returns classes explicitly assigned to the employee via `classes.homeroomTeacherId`.
 */
export async function resolveWaliHomeroomScope(req: Request): Promise<WaliHomeroomScope> {
  const role = req.authUser?.role || "";
  if (role !== "wali_kelas" || !req.authUser?.id) {
    return { isWaliRole: false, employeeId: null, classIds: [], classNames: [] };
  }

  const [emp] = await db
    .select({ id: employees.id })
    .from(employees)
    .where(eq(employees.userId, req.authUser.id))
    .limit(1);

  if (!emp) {
    return { isWaliRole: true, employeeId: null, classIds: [], classNames: [] };
  }

  const classRows = await db
    .select({ id: classes.id, name: classes.name })
    .from(classes)
    .where(eq(classes.homeroomTeacherId, emp.id));

  return {
    isWaliRole: true,
    employeeId: emp.id,
    classIds: classRows.map((c) => c.id),
    classNames: classRows.map((c) => c.name),
  };
}

/**
 * Matches Grade XII class names (e.g. "XII IPA-1", "XII SOSHUM-2", "XII-A", "XII").
 */
export function isGrade12ClassName(name: string): boolean {
  return /^XII(\s|-|$)/i.test((name || "").trim());
}
