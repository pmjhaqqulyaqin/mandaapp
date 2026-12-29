import { and, asc, eq } from "drizzle-orm";
import { db } from "../../db";
import { classes, classHomeroomAssignments, employees, masterRoles, user as userTable } from "../../db/schema";
import {
  computeEffectiveHomeroomClassesForEmployee,
  normalizeSemesterKey,
  resolveActiveHomeroomClassesForEmployee,
} from "../academic-periods/enrollmentSync";
import {
  MAX_TUGAS_TAMBAHAN,
  RoleExclusivityMode,
  SYSTEM_ROLE_SEEDS,
  isGuruWaliEligibleEmployeeType,
  mapEmployeeTypeToBaseRole,
  resolveExclusivityMode,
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
  exclusivityMode: RoleExclusivityMode;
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
          exclusivityMode: resolveExclusivityMode(r.slug, r.isExclusive),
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
    map.set(seed.slug, {
      ...seed,
      exclusivityMode: resolveExclusivityMode(seed.slug, seed.isExclusive),
    });
  }
  return map;
}

export async function getAllMasterRoles(): Promise<MasterRoleRecord[]> {
  const map = await getMasterRolesMap();
  return Array.from(map.values());
}

export function getRoleExclusivityMode(
  slug: string,
  roleMap?: Map<string, MasterRoleRecord>
): RoleExclusivityMode {
  return resolveExclusivityMode(slug, roleMap?.get(slug)?.isExclusive);
}

export function isExclusiveRole(slug: string, roleMap?: Map<string, MasterRoleRecord>): boolean {
  return getRoleExclusivityMode(slug, roleMap) !== "none";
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
 * 1. Kepala Madrasah & custom exclusive roles are strictly single-role (0 tugas tambahan).
 * 2. Wakil Kepala & Kepala Unit may ONLY co-occur with Guru Wali (max 2 items: `[primary, "guru_wali"]`).
 *    They CANNOT co-occur with Wali Kelas, Pembina Ekstra, custom roles, or each other.
 * 3. Guru Wali is restricted to employees with Jenis Pegawai Guru or Guru BK.
 * 4. Regular non-exclusive employees can hold at most MAX_TUGAS_TAMBAHAN (3) additional tasks.
 * 5. 'admin', 'orang_tua', 'student' are NEVER permitted in tugasTambahan.
 * 6. wali_kelas is strictly synced from Kelas & Rombel (`isHomeroomTeacher`), never spoofed manually.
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

  // Rule 1: Kepala Madrasah (from Jenis Pegawai) is strictly mutlak 1 role (0 Tugas Tambahan)
  if (getRoleExclusivityMode(baseRole, roleMap) === "strict") {
    if (params.strict && (uniqueCleaned.length > 0 || params.isHomeroomTeacher)) {
      const label = roleMap.get(baseRole)?.name || "Kepala Madrasah";
      throw new Error(`${label} bersifat mutlak 1 role dan tidak dapat dirangkap dengan tugas tambahan lain.`);
    }
    return { tugasTambahan: [], baseRole };
  }

  // Rule 2: Guru Wali requires Jenis Pegawai Guru or Guru BK
  let workingList = [...uniqueCleaned];
  if (workingList.includes("guru_wali") && !isGuruWaliEligibleEmployeeType(params.employeeType)) {
    if (params.strict) {
      throw new Error("Tugas tambahan Guru Wali hanya berlaku untuk pegawai dengan jenis Guru atau Guru BK.");
    }
    workingList = workingList.filter((s) => s !== "guru_wali");
  }

  // Rule 3: Strictly exclusive roles inside requested tasks (e.g. Kepala Madrasah or custom Exclusive role)
  const strictSelected = workingList.filter((s) => getRoleExclusivityMode(s, roleMap) === "strict");
  if (strictSelected.length > 0) {
    const primaryExcl = strictSelected[0];
    const exclName = roleMap.get(primaryExcl)?.name || primaryExcl;
    if (params.strict) {
      if (workingList.length > 1) {
        throw new Error(`${exclName} tidak bisa dirangkap dengan tugas tambahan lain.`);
      }
      if (params.isHomeroomTeacher) {
        throw new Error(`Pegawai ini aktif sebagai Wali Kelas. Lepas jabatan Wali Kelas di Kelas & Rombel terlebih dahulu sebelum memilih ${exclName}.`);
      }
    }
    return { tugasTambahan: [primaryExcl], baseRole };
  }

  // Rule 4: Wakil Kepala & Kepala Unit — Guru Wali is the ONLY allowed co-assignment
  const gwOnlySelected = workingList.filter((s) => getRoleExclusivityMode(s, roleMap) === "guru_wali_only");
  if (gwOnlySelected.length > 0) {
    const primaryLeadership = gwOnlySelected[0];
    const leadershipName = roleMap.get(primaryLeadership)?.name || primaryLeadership;
    if (params.strict) {
      if (gwOnlySelected.length > 1) {
        const names = gwOnlySelected.map((s) => roleMap.get(s)?.name || s).join(" dan ");
        throw new Error(`Pegawai tidak dapat merangkap dua jabatan struktural (${names}) sekaligus.`);
      }
      if (params.isHomeroomTeacher) {
        throw new Error(`Pegawai ini aktif sebagai Wali Kelas. Lepas jabatan Wali Kelas di Kelas & Rombel terlebih dahulu sebelum memilih ${leadershipName}.`);
      }
      const disallowed = workingList.filter((s) => s !== primaryLeadership && s !== "guru_wali");
      if (disallowed.length > 0) {
        const disallowedNames = disallowed.map((s) => roleMap.get(s)?.name || s).join(", ");
        throw new Error(`${leadershipName} hanya dapat dirangkap dengan Guru Wali, tidak dapat dirangkap dengan ${disallowedNames}.`);
      }
    }
    const normalizedPair = workingList.includes("guru_wali")
      ? [primaryLeadership, "guru_wali"]
      : [primaryLeadership];
    return { tugasTambahan: normalizedPair, baseRole };
  }

  // Rule 5: Regular roles combined with auto-synced wali_kelas from Kelas & Rombel (max 3)
  const finalTugas = params.isHomeroomTeacher
    ? ["wali_kelas", ...workingList]
    : [...workingList];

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
 * Computes which roles an employee may actively assume in Role Switcher:
 * - If strictly exclusive base role (`kepala_madrasah`): strictly `[baseRole]`.
 * - If 0 tugas tambahan: `[baseRole]`.
 * - If >=1 tugas tambahan and `baseRole === "guru"`: strictly `[...tugasTambahan]` (no `"guru"` switcher needed).
 * - If >=1 tugas tambahan and `baseRole !== "guru"` (e.g. `guru_bk`, `pegawai_tu`): `[...tugasTambahan, baseRole]`
 *   so Guru BK retains counseling access alongside extra roles like `guru_wali`.
 */
export function computeSwitchableRoles(
  employeeType: string,
  tugasTambahan: string[],
  roleMap?: Map<string, MasterRoleRecord>
): string[] {
  const baseRole = mapEmployeeTypeToBaseRole(employeeType);
  if (getRoleExclusivityMode(baseRole, roleMap) === "strict") {
    return [baseRole];
  }

  if (tugasTambahan.length === 0) {
    return [baseRole];
  }

  const result = [...tugasTambahan];
  if (baseRole !== "guru" && !result.includes(baseRole)) {
    result.push(baseRole);
  }
  return result;
}

/**
 * Validates whether a given employee can be assigned as Wali Kelas in Kelas & Rombel
 * for a given period (defaults to current system active period).
 */
export async function validateHomeroomCandidate(
  employeeId: string,
  excludingClassId?: string,
  targetPeriod?: { academicYearId: string; semester: string }
): Promise<void> {
  const [emp] = await db
    .select({
      id: employees.id,
      name: employees.name,
      type: employees.type,
      tugasTambahan: employees.tugasTambahan,
    })
    .from(employees)
    .where(eq(employees.id, employeeId))
    .limit(1);
  if (!emp) {
    throw new Error("Data pegawai Wali Kelas tidak ditemukan.");
  }

  const roleMap = await getMasterRolesMap();
  const baseRole = mapEmployeeTypeToBaseRole(emp.type);
  if (getRoleExclusivityMode(baseRole, roleMap) !== "none") {
    const label = roleMap.get(baseRole)?.name || emp.type;
    throw new Error(`${emp.name} berstatus ${label} yang tidak dapat dirangkap dengan Wali Kelas.`);
  }

  const currentTugas = parseTugasTambahanArray(emp.tugasTambahan);
  const exclSlug = currentTugas.find((s) => getRoleExclusivityMode(s, roleMap) !== "none");
  if (exclSlug) {
    const label = roleMap.get(exclSlug)?.name || exclSlug;
    const mode = getRoleExclusivityMode(exclSlug, roleMap);
    throw new Error(
      mode === "guru_wali_only"
        ? `${emp.name} memiliki tugas tambahan ${label} yang hanya dapat dirangkap dengan Guru Wali, tidak bisa dirangkap dengan Wali Kelas.`
        : `${emp.name} memiliki tugas tambahan ${label} yang tidak bisa dirangkap dengan Wali Kelas.`
    );
  }

  const manualNonWali = currentTugas.filter((s) => s !== "wali_kelas" && s !== baseRole);
  let existingClasses: Array<{ id: string; name: string }> = [];
  if (targetPeriod?.academicYearId && targetPeriod?.semester) {
    const [allClasses, periodAssignments] = await Promise.all([
      db.select({ id: classes.id, name: classes.name, homeroomTeacherId: classes.homeroomTeacherId }).from(classes),
      db
        .select({
          classId: classHomeroomAssignments.classId,
          employeeId: classHomeroomAssignments.employeeId,
          isActive: classHomeroomAssignments.isActive,
        })
        .from(classHomeroomAssignments)
        .where(
          and(
            eq(classHomeroomAssignments.academicYearId, targetPeriod.academicYearId),
            eq(classHomeroomAssignments.semester, normalizeSemesterKey(targetPeriod.semester))
          )
        ),
    ]);
    existingClasses = computeEffectiveHomeroomClassesForEmployee({
      employeeId,
      allClasses,
      periodAssignments,
    });
  } else {
    existingClasses = await resolveActiveHomeroomClassesForEmployee(employeeId);
  }
  const alreadyWaliElsewhere = existingClasses.some((c) => c.id !== excludingClassId);

  if (!alreadyWaliElsewhere && manualNonWali.length >= MAX_TUGAS_TAMBAHAN) {
    throw new Error(
      `${emp.name} sudah memiliki ${MAX_TUGAS_TAMBAHAN} tugas tambahan. Kurangi salah satu tugas tambahan di Data Pegawai terlebih dahulu sebelum menunjuknya sebagai Wali Kelas.`
    );
  }
}

/**
 * Single Source of Truth: Synchronizes an employee's `tugasTambahan` with active period homeroom assignments
 * (`class_homeroom_assignments`, fallback `classes.homeroomTeacherId`) and updates linked `user.role` cleanly.
 */
export async function syncEmployeeAndUserRole(employeeId: string): Promise<{
  tugasTambahan: string[];
  switchableRoles: string[];
  activeRole: string | null;
}> {
  const [emp] = await db
    .select({
      id: employees.id,
      type: employees.type,
      tugasTambahan: employees.tugasTambahan,
      userId: employees.userId,
    })
    .from(employees)
    .where(eq(employees.id, employeeId))
    .limit(1);
  if (!emp) {
    return { tugasTambahan: [], switchableRoles: [], activeRole: null };
  }

  const roleMap = await getMasterRolesMap();
  const homeroomRows = await resolveActiveHomeroomClassesForEmployee(emp.id);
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
