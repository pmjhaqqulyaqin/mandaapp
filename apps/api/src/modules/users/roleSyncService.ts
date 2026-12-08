import { asc, eq } from "drizzle-orm";
import { db } from "../../db";
import { classes, employees, masterRoles, user as userTable } from "../../db/schema";
import {
  EXCLUSIVE_SYSTEM_ROLES,
  MAX_TUGAS_TAMBAHAN,
  SYSTEM_ROLE_SEEDS,
  mapEmployeeTypeToBaseRole,
} from "./roleConstants";

export interface MasterRoleRecord {
  id?: string;
  slug: string;
  name: string;
  description: string | null;
  color: string;
  isSystem: boolean;
  isStaffRole: boolean;
  isAssignableAsTugasTambahan: boolean;
  isExclusive: boolean;
  isAutoFromClass: boolean;
  sortOrder: number;
}

export async function getMasterRolesMap(): Promise<Map<string, MasterRoleRecord>> {
  const map = new Map<string, MasterRoleRecord>();
  try {
    const rows = await db.select().from(masterRoles).orderBy(asc(masterRoles.sortOrder), asc(masterRoles.name));
    if (rows.length > 0) {
      for (const r of rows) {
        map.set(r.slug, {
          id: r.id,
          slug: r.slug,
          name: r.name,
          description: r.description,
          color: r.color,
          isSystem: r.isSystem,
          isStaffRole: r.isStaffRole,
          isAssignableAsTugasTambahan: r.isAssignableAsTugasTambahan,
          isExclusive: r.isExclusive,
          isAutoFromClass: r.isAutoFromClass,
          sortOrder: r.sortOrder,
        });
      }
      return map;
    }
  } catch {
    // Table may not exist yet during very early boot
  }

  for (const seed of SYSTEM_ROLE_SEEDS) {
    map.set(seed.slug, { ...seed });
  }
  return map;
}

export async function getAllMasterRoles(): Promise<MasterRoleRecord[]> {
  const map = await getMasterRolesMap();
  return Array.from(map.values());
}

export function isExclusiveRole(slug: string, roleMap?: Map<string, MasterRoleRecord>): boolean {
  if (EXCLUSIVE_SYSTEM_ROLES.has(slug)) return true;
  return Boolean(roleMap?.get(slug)?.isExclusive);
}

export function parseTugasTambahanArray(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.filter((v): v is string => typeof v === "string" && v.trim().length > 0).map((v) => v.trim());
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith("[")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return parsed.filter((v): v is string => typeof v === "string" && v.trim().length > 0).map((v) => v.trim());
        }
      } catch {
        // fallback comma split
      }
    }
    return trimmed.split(/[,;|]/).map((s) => s.trim()).filter(Boolean);
  }
  return [];
}

/**
 * Validates & normalizes tugasTambahan according to MandaApp rules:
 * 1. Kepala Madrasah, Wakil Kepala, Kepala Unit (or any exclusive role) CANNOT double-up with other roles.
 * 2. Non-exclusive employees can have at most MAX_TUGAS_TAMBAHAN (3) additional tasks.
 * 3. 'admin', 'orang_tua', 'student' are NEVER permitted in tugasTambahan.
 * 4. wali_kelas is strictly synced from Kelas & Rombel (`isHomeroomTeacher`), never spoofed manually.
 */
export async function normalizeAndValidateTugasTambahan(params: {
  employeeType: string;
  requestedTugas: unknown;
  isHomeroomTeacher: boolean;
  strict?: boolean;
}): Promise<{ tugasTambahan: string[]; baseRole: string }> {
  const roleMap = await getMasterRolesMap();
  const baseRole = mapEmployeeTypeToBaseRole(params.employeeType);
  const rawList = parseTugasTambahanArray(params.requestedTugas);

  const uniqueCleaned: string[] = [];
  for (const slug of rawList) {
    if (slug === "admin" || slug === "orang_tua" || slug === "student") {
      if (params.strict && slug === "admin") {
        throw new Error("Role Admin tidak boleh digunakan di Tugas Tambahan. Gunakan menu Manajemen Users.");
      }
      continue;
    }
    if (slug === baseRole) continue;
    const def = roleMap.get(slug);
    if (!def || !def.isAssignableAsTugasTambahan) {
      if (params.strict) {
        throw new Error(`Jenis tugas tambahan "${slug}" tidak valid atau tidak dapat ditugaskan.`);
      }
      continue;
    }
    if (def.isAutoFromClass && slug === "wali_kelas") {
      // Strictly controlled by Kelas & Rombel
      continue;
    }
    if (!uniqueCleaned.includes(slug)) {
      uniqueCleaned.push(slug);
    }
  }

  // Rule 1: Kepala Madrasah (from Jenis Pegawai) cannot have any Tugas Tambahan
  if (isExclusiveRole(baseRole, roleMap)) {
    if (params.strict && (uniqueCleaned.length > 0 || params.isHomeroomTeacher)) {
      const label = roleMap.get(baseRole)?.name || "Kepala Madrasah";
      throw new Error(`${label} tidak dapat ditambahkan atau dirangkap dengan tugas tambahan lain.`);
    }
    return { tugasTambahan: [], baseRole };
  }

  // Check exclusive roles inside requested tasks
  const exclusiveSelected = uniqueCleaned.filter((s) => isExclusiveRole(s, roleMap));
  if (exclusiveSelected.length > 0) {
    const primaryExcl = exclusiveSelected[0];
    const exclName = roleMap.get(primaryExcl)?.name || primaryExcl;
    if (params.strict) {
      if (uniqueCleaned.length > 1) {
        throw new Error(`${exclName} tidak bisa dirangkap dengan tugas tambahan lain.`);
      }
      if (params.isHomeroomTeacher) {
        throw new Error(`Pegawai ini aktif sebagai Wali Kelas. Lepas jabatan Wali Kelas di Kelas & Rombel terlebih dahulu sebelum memilih ${exclName}.`);
      }
    }
    return { tugasTambahan: [primaryExcl], baseRole };
  }

  // Combine with auto-synced wali_kelas from Kelas & Rombel
  const finalTugas = params.isHomeroomTeacher
    ? ["wali_kelas", ...uniqueCleaned]
    : [...uniqueCleaned];

  if (finalTugas.length > MAX_TUGAS_TAMBAHAN) {
    if (params.strict) {
      throw new Error(
        params.isHomeroomTeacher
          ? `Maksimal ${MAX_TUGAS_TAMBAHAN} tugas tambahan (sudah termasuk Wali Kelas dari Kelas & Rombel).`
          : `Maksimal ${MAX_TUGAS_TAMBAHAN} tugas tambahan per pegawai.`
      );
    }
    return { tugasTambahan: finalTugas.slice(0, MAX_TUGAS_TAMBAHAN), baseRole };
  }

  return { tugasTambahan: finalTugas, baseRole };
}

/**
 * Computes which roles an employee may actively assume in Opsi A Role Switcher.
 * - If exclusive (`kepala_madrasah`, `wakil_kepala`, `kepala_unit`): strictly 1 role.
 * - If 0 tugas tambahan: `[baseRole]`.
 * - If 1 tugas tambahan: `[tugasTambahan[0]]` (per rule: role follows tugas tambahan).
 * - If >1 tugas tambahan (2..3): `[...tugasTambahan, baseRole]` so user can switch between tugas tambahan & base teaching/staff role.
 */
export function computeSwitchableRoles(
  employeeType: string,
  tugasTambahan: string[],
  roleMap?: Map<string, MasterRoleRecord>
): string[] {
  const baseRole = mapEmployeeTypeToBaseRole(employeeType);
  if (isExclusiveRole(baseRole, roleMap)) {
    return [baseRole];
  }

  if (tugasTambahan.length === 0) {
    return [baseRole];
  }

  if (tugasTambahan.length === 1) {
    return [tugasTambahan[0]];
  }

  // >1 tugas tambahan: allow switching among all tugas tambahan + baseRole
  const result = [...tugasTambahan];
  if (!result.includes(baseRole)) {
    result.push(baseRole);
  }
  return result;
}

/**
 * Validates whether a given employee can be assigned as Wali Kelas in Kelas & Rombel.
 */
export async function validateHomeroomCandidate(employeeId: string, excludingClassId?: string): Promise<void> {
  const [emp] = await db.select().from(employees).where(eq(employees.id, employeeId)).limit(1);
  if (!emp) {
    throw new Error("Data pegawai Wali Kelas tidak ditemukan.");
  }

  const roleMap = await getMasterRolesMap();
  const baseRole = mapEmployeeTypeToBaseRole(emp.type);
  if (isExclusiveRole(baseRole, roleMap)) {
    const label = roleMap.get(baseRole)?.name || emp.type;
    throw new Error(`${emp.name} berstatus ${label} yang tidak dapat dirangkap dengan Wali Kelas.`);
  }

  const currentTugas = parseTugasTambahanArray(emp.tugasTambahan);
  const exclSlug = currentTugas.find((s) => isExclusiveRole(s, roleMap));
  if (exclSlug) {
    const label = roleMap.get(exclSlug)?.name || exclSlug;
    throw new Error(`${emp.name} memiliki tugas tambahan ${label} yang tidak bisa dirangkap dengan Wali Kelas.`);
  }

  const manualNonWali = currentTugas.filter((s) => s !== "wali_kelas" && s !== baseRole);
  const existingClasses = await db
    .select({ id: classes.id })
    .from(classes)
    .where(eq(classes.homeroomTeacherId, employeeId));
  const alreadyWaliElsewhere = existingClasses.some((c) => c.id !== excludingClassId);

  if (!alreadyWaliElsewhere && manualNonWali.length >= MAX_TUGAS_TAMBAHAN) {
    throw new Error(
      `${emp.name} sudah memiliki ${MAX_TUGAS_TAMBAHAN} tugas tambahan. Kurangi salah satu tugas tambahan di Data Pegawai terlebih dahulu sebelum menunjuknya sebagai Wali Kelas.`
    );
  }
}

/**
 * Single Source of Truth: Synchronizes an employee's `tugasTambahan` with `classes.homeroomTeacherId`
 * and updates linked `user.role` cleanly (while never downgrading an `admin` account).
 */
export async function syncEmployeeAndUserRole(employeeId: string): Promise<{
  tugasTambahan: string[];
  switchableRoles: string[];
  activeRole: string | null;
}> {
  const [emp] = await db.select().from(employees).where(eq(employees.id, employeeId)).limit(1);
  if (!emp) {
    return { tugasTambahan: [], switchableRoles: [], activeRole: null };
  }

  const roleMap = await getMasterRolesMap();
  const homeroomRows = await db
    .select({ id: classes.id })
    .from(classes)
    .where(eq(classes.homeroomTeacherId, emp.id))
    .limit(1);
  const isHomeroomTeacher = homeroomRows.length > 0;

  const { tugasTambahan } = await normalizeAndValidateTugasTambahan({
    employeeType: emp.type,
    requestedTugas: emp.tugasTambahan,
    isHomeroomTeacher,
    strict: false,
  });

  const prevArr = parseTugasTambahanArray(emp.tugasTambahan);
  const changedTugas =
    prevArr.length !== tugasTambahan.length ||
    prevArr.some((item, i) => item !== tugasTambahan[i]);

  if (changedTugas) {
    await db
      .update(employees)
      .set({ tugasTambahan, updatedAt: new Date() })
      .where(eq(employees.id, emp.id));
  }

  const switchableRoles = computeSwitchableRoles(emp.type, tugasTambahan, roleMap);
  let activeRole: string | null = switchableRoles[0] || null;

  if (emp.userId) {
    const [linkedUser] = await db
      .select({ id: userTable.id, role: userTable.role })
      .from(userTable)
      .where(eq(userTable.id, emp.userId))
      .limit(1);

    if (linkedUser) {
      // Rule 3: admin lives strictly in Manajemen Users and is never overwritten by Data Pegawai
      if (linkedUser.role === "admin") {
        activeRole = "admin";
      } else {
        const targetRole =
          linkedUser.role && switchableRoles.includes(linkedUser.role)
            ? linkedUser.role
            : switchableRoles[0];

        activeRole = targetRole;
        if (linkedUser.role !== targetRole) {
          await db
            .update(userTable)
            .set({ role: targetRole, updatedAt: new Date() })
            .where(eq(userTable.id, linkedUser.id));
        }
      }
    }
  }

  return { tugasTambahan, switchableRoles, activeRole };
}

export async function syncAllEmployeesRoles(): Promise<number> {
  const allEmps = await db.select({ id: employees.id }).from(employees);
  for (const emp of allEmps) {
    await syncEmployeeAndUserRole(emp.id);
  }
  return allEmps.length;
}
