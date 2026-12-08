import { Request, Response } from "express";
import { getAuditLogs, logAuditEvent } from "./service";
import { auth } from "../auth";
import { fromNodeHeaders } from "better-auth/node";
import { db } from "../../db";
import { user, employees, studentProfiles, auditLogs, pages, suratKeluars, suratMasuks, schoolEvents, nisActivityLogs, nisBatches, ppdbTesConfig, classSchedules, session, account, komitePetugasAkses, komitePengaturan, masterRoles, classes } from "../../db/schema";
import { and, eq } from "drizzle-orm";
import { SettingsService } from "../settings/service";
import {
  computeSwitchableRoles,
  getAllMasterRoles,
  getMasterRolesMap,
  isExclusiveRole,
  normalizeAndValidateTugasTambahan,
  parseTugasTambahanArray,
  syncEmployeeAndUserRole,
} from "./roleSyncService";
import { mapEmployeeTypeToBaseRole, slugifyRoleName } from "./roleConstants";

// All available menu keys
const ALL_MENU_KEYS = [
  "overview", "identity", "news", "calendar", "teacher-duties", "student-card", "students", "classes", "employees", "nis",
  "gallery", "contacts", "pages", "menus", "settings", "users", "updates", "e-office", "ptsp", "exams", "ppdb", "penilaian-pmb", "ijazah", "attendance", "jurnal", "lkh-generator", "kbm", "subjects", "alumni", "mutasi", "announcements", "downloads", "integrations", "rapor", "wa-settings", "komite"
];

const DEFAULT_CUSTOM_ROLE_MENUS = [
  "overview", "news", "calendar", "teacher-duties", "student-card", "attendance", "jurnal", "lkh-generator", "downloads"
];

const DEFAULT_ROLE_PERMISSIONS: Record<string, string[]> = {
  admin: ALL_MENU_KEYS,
  kepala_madrasah: ["overview", "identity", "news", "calendar", "teacher-duties", "student-card", "students", "classes", "employees", "gallery", "contacts", "e-office", "exams", "ppdb", "penilaian-pmb", "ijazah", "attendance", "jurnal", "lkh-generator", "kbm", "subjects", "alumni", "mutasi", "announcements", "downloads", "komite"],
  wakil_kepala: ["overview", "identity", "news", "calendar", "teacher-duties", "student-card", "students", "classes", "employees", "gallery", "contacts", "e-office", "exams", "ppdb", "penilaian-pmb", "ijazah", "attendance", "jurnal", "lkh-generator", "kbm", "subjects", "alumni", "mutasi", "announcements", "downloads"],
  kepala_unit: ["overview", "news", "calendar", "teacher-duties", "student-card", "gallery", "contacts", "exams", "penilaian-pmb", "attendance", "jurnal", "lkh-generator", "downloads"],
  wali_kelas: ["overview", "news", "calendar", "teacher-duties", "student-card", "students", "gallery", "penilaian-pmb", "ijazah", "attendance", "jurnal", "lkh-generator", "rapor", "downloads", "komite"],
  pembina_ekstra: ["overview", "news", "calendar", "teacher-duties", "student-card", "gallery", "penilaian-pmb", "attendance", "jurnal", "lkh-generator", "downloads"],
  guru: ["overview", "news", "calendar", "teacher-duties", "student-card", "exams", "penilaian-pmb", "attendance", "jurnal", "lkh-generator", "rapor", "downloads"],
  kepala_tu: ["overview", "identity", "news", "calendar", "teacher-duties", "student-card", "students", "classes", "employees", "gallery", "contacts", "e-office", "exams", "ppdb", "penilaian-pmb", "ijazah", "attendance", "jurnal", "lkh-generator", "kbm", "subjects", "alumni", "mutasi", "announcements", "downloads", "komite"],
  pegawai_tu: ["overview", "identity", "news", "calendar", "teacher-duties", "student-card", "students", "employees", "e-office", "ppdb", "penilaian-pmb", "ijazah", "attendance", "jurnal", "lkh-generator", "kbm", "subjects", "alumni", "mutasi", "announcements", "downloads"],
  operator: ["overview", "identity", "news", "calendar", "teacher-duties", "student-card", "students", "employees", "gallery", "e-office", "ppdb", "penilaian-pmb", "ijazah", "attendance", "jurnal", "lkh-generator", "kbm", "subjects", "alumni", "mutasi", "announcements", "downloads"],
  orang_tua: ["overview", "calendar", "student-card"],
};

export async function getAuditLogsHandler(req: Request, res: Response) {
  try {
    const {
      userId,
      action,
      startDate,
      endDate,
      limit,
      offset,
    } = req.query;

    const result = await getAuditLogs({
      userId: userId as string | undefined,
      action: action as string | undefined,
      startDate: startDate as string | undefined,
      endDate: endDate as string | undefined,
      limit: limit ? parseInt(limit as string, 10) : 50,
      offset: offset ? parseInt(offset as string, 10) : 0,
    });

    res.json(result);
  } catch (error) {
    console.error("Error fetching audit logs:", error);
    res.status(500).json({ error: "Gagal mengambil audit logs" });
  }
}

// Returns the dynamic list of master roles (built-in + custom)
export async function getRolesHandler(_req: Request, res: Response) {
  try {
    const roles = await getAllMasterRoles();
    res.json(
      roles.map((r) => ({
        ...r,
        value: r.slug,
        label: r.name,
      }))
    );
  } catch (error) {
    console.error("Error fetching master roles:", error);
    res.status(500).json({ error: "Gagal mengambil daftar role" });
  }
}

export async function createMasterRoleHandler(req: Request, res: Response) {
  try {
    const { name, slug: rawSlug, description, color, isExclusive, copyMenusFromRole } = req.body;
    const trimmedName = typeof name === "string" ? name.trim() : "";
    if (!trimmedName) {
      return res.status(400).json({ error: "Nama jenis tugas tambahan wajib diisi." });
    }

    const slug = slugifyRoleName(typeof rawSlug === "string" && rawSlug.trim() ? rawSlug : trimmedName);
    if (!slug || slug.length < 2) {
      return res.status(400).json({ error: "Kode slug role minimal 2 karakter huruf/angka." });
    }
    if (["admin", "student", "orang_tua", "user"].includes(slug)) {
      return res.status(400).json({ error: `Slug "${slug}" dicadangkan oleh sistem dan tidak boleh dibuat.` });
    }

    const existing = await db.select().from(masterRoles).where(eq(masterRoles.slug, slug)).limit(1);
    if (existing.length > 0) {
      return res.status(409).json({ error: `Jenis tugas tambahan dengan kode "${slug}" sudah ada.` });
    }

    const existingCount = (await getAllMasterRoles()).length;
    const [created] = await db
      .insert(masterRoles)
      .values({
        slug,
        name: trimmedName,
        description: typeof description === "string" && description.trim() ? description.trim() : null,
        color: typeof color === "string" && color.trim() ? color.trim() : "teal",
        isSystem: false,
        isStaffRole: true,
        isAssignableAsTugasTambahan: true,
        isExclusive: Boolean(isExclusive),
        isAutoFromClass: false,
        sortOrder: 20 + existingCount,
      })
      .returning();

    // Seed default role_menu_permissions entry
    const { permissions } = await loadPermissionsState();
    const baseMenus =
      copyMenusFromRole && Array.isArray(permissions[copyMenusFromRole])
        ? [...permissions[copyMenusFromRole]]
        : [...DEFAULT_CUSTOM_ROLE_MENUS];
    permissions[slug] = sanitizeMenuList(baseMenus);
    await SettingsService.upsert(ROLE_PERMISSIONS_KEY, JSON.stringify(permissions), ROLE_PERMISSIONS_GROUP);

    if (req.authUser) {
      await logAuditEvent({
        userId: req.authUser.id,
        action: "create_master_role",
        targetType: "role",
        targetId: slug,
        details: JSON.stringify({ name: trimmedName, isExclusive: Boolean(isExclusive) }),
        ipAddress: req.ip || undefined,
      });
    }

    res.status(201).json({ ...created, value: created.slug, label: created.name });
  } catch (error) {
    console.error("Error creating master role:", error);
    res.status(500).json({ error: "Gagal menambah jenis tugas tambahan." });
  }
}

export async function updateMasterRoleHandler(req: Request, res: Response) {
  try {
    const slug = req.params.slug;
    const [existing] = await db.select().from(masterRoles).where(eq(masterRoles.slug, slug)).limit(1);
    if (!existing) {
      return res.status(404).json({ error: "Jenis tugas tambahan tidak ditemukan." });
    }

    const { name, description, color, isExclusive } = req.body;
    const trimmedName = typeof name === "string" ? name.trim() : existing.name;
    if (!trimmedName) {
      return res.status(400).json({ error: "Nama tugas tambahan tidak boleh kosong." });
    }

    const updates: any = {
      name: trimmedName,
      updatedAt: new Date(),
    };
    if (description !== undefined) {
      updates.description = typeof description === "string" && description.trim() ? description.trim() : null;
    }
    if (color !== undefined && typeof color === "string" && color.trim()) {
      updates.color = color.trim();
    }

    // Only allow toggling exclusivity on custom roles (built-in rules stay intact)
    if (!existing.isSystem && typeof isExclusive === "boolean" && isExclusive !== existing.isExclusive) {
      if (isExclusive) {
        const allEmps = await db.select().from(employees);
        const conflict = allEmps.find((e) => {
          const list = parseTugasTambahanArray(e.tugasTambahan);
          return list.includes(slug) && (list.length > 1 || mapEmployeeTypeToBaseRole(e.type) === "kepala_madrasah");
        });
        if (conflict) {
          return res.status(400).json({
            error: `Tidak dapat mengubah menjadi Eksklusif karena ${conflict.name} saat ini merangkapnya dengan tugas tambahan lain.`,
          });
        }
      }
      updates.isExclusive = isExclusive;
    }

    const [updated] = await db
      .update(masterRoles)
      .set(updates)
      .where(eq(masterRoles.slug, slug))
      .returning();

    if (req.authUser) {
      await logAuditEvent({
        userId: req.authUser.id,
        action: "update_master_role",
        targetType: "role",
        targetId: slug,
        details: JSON.stringify({ name: trimmedName }),
        ipAddress: req.ip || undefined,
      });
    }

    res.json({ ...updated, value: updated.slug, label: updated.name });
  } catch (error) {
    console.error("Error updating master role:", error);
    res.status(500).json({ error: "Gagal mengubah jenis tugas tambahan." });
  }
}

export async function deleteMasterRoleHandler(req: Request, res: Response) {
  try {
    const slug = req.params.slug;
    const [existing] = await db.select().from(masterRoles).where(eq(masterRoles.slug, slug)).limit(1);
    if (!existing) {
      return res.status(404).json({ error: "Jenis tugas tambahan tidak ditemukan." });
    }
    if (existing.isSystem) {
      return res.status(400).json({ error: "Role bawaan sistem tidak dapat dihapus, hanya namanya yang dapat diubah." });
    }

    // Detach from any employees & re-sync their linked users
    const allEmps = await db.select().from(employees);
    for (const emp of allEmps) {
      const list = parseTugasTambahanArray(emp.tugasTambahan);
      if (list.includes(slug)) {
        const nextList = list.filter((s) => s !== slug);
        await db
          .update(employees)
          .set({ tugasTambahan: nextList, updatedAt: new Date() })
          .where(eq(employees.id, emp.id));
        await syncEmployeeAndUserRole(emp.id);
      }
    }

    // Fallback any orphaned user directly holding deleted role
    await db
      .update(user)
      .set({ role: "guru", updatedAt: new Date() })
      .where(eq(user.role, slug));

    // Clean from role_menu_permissions
    const { permissions } = await loadPermissionsState();
    if (Object.prototype.hasOwnProperty.call(permissions, slug)) {
      delete permissions[slug];
      await SettingsService.upsert(ROLE_PERMISSIONS_KEY, JSON.stringify(permissions), ROLE_PERMISSIONS_GROUP);
    }

    await db.delete(masterRoles).where(eq(masterRoles.slug, slug));

    if (req.authUser) {
      await logAuditEvent({
        userId: req.authUser.id,
        action: "delete_master_role",
        targetType: "role",
        targetId: slug,
        details: JSON.stringify({ name: existing.name }),
        ipAddress: req.ip || undefined,
      });
    }

    res.json({ success: true });
  } catch (error) {
    console.error("Error deleting master role:", error);
    res.status(500).json({ error: "Gagal menghapus jenis tugas tambahan." });
  }
}

export async function adminSetUserRoleHandler(req: Request, res: Response) {
  try {
    const targetUserId = req.params.id;
    const { role } = req.body;
    if (!targetUserId || typeof role !== "string" || !role.trim()) {
      return res.status(400).json({ error: "User ID dan role baru wajib diisi." });
    }
    if (role === "student") {
      return res.status(400).json({ error: "Role Siswa telah dihapus dari sistem." });
    }

    const roleMap = await getMasterRolesMap();
    if (!roleMap.has(role)) {
      return res.status(400).json({ error: `Role "${role}" tidak ditemukan.` });
    }

    const [targetUser] = await db.select().from(user).where(eq(user.id, targetUserId)).limit(1);
    if (!targetUser) {
      return res.status(404).json({ error: "Pengguna tidak ditemukan." });
    }

    const [linkedEmp] = await db
      .select()
      .from(employees)
      .where(eq(employees.userId, targetUserId))
      .limit(1);

    // If linked employee and setting a non-admin staff role, keep employee record aligned cleanly
    if (linkedEmp && role !== "admin" && role !== "orang_tua") {
      const baseRole = mapEmployeeTypeToBaseRole(linkedEmp.type);
      const currentTugas = parseTugasTambahanArray(linkedEmp.tugasTambahan);
      const switchable = computeSwitchableRoles(linkedEmp.type, currentTugas, roleMap);

      if (!switchable.includes(role)) {
        const isHomeroom = currentTugas.includes("wali_kelas");
        if (role !== baseRole) {
          const nextTugas = isExclusiveRole(role, roleMap)
            ? [role]
            : [...currentTugas.filter((s) => !isExclusiveRole(s, roleMap)), role];
          const validated = await normalizeAndValidateTugasTambahan({
            employeeType: linkedEmp.type,
            requestedTugas: nextTugas,
            isHomeroomTeacher: isHomeroom,
            strict: true,
          });
          await db
            .update(employees)
            .set({ tugasTambahan: validated.tugasTambahan, updatedAt: new Date() })
            .where(eq(employees.id, linkedEmp.id));
        }
      }
    }

    await db
      .update(user)
      .set({ role, updatedAt: new Date() })
      .where(eq(user.id, targetUserId));

    // If downgraded from admin back to staff and linked employee has different computed role, re-sync
    if (linkedEmp && targetUser.role === "admin" && role !== "admin" && role !== "orang_tua") {
      await syncEmployeeAndUserRole(linkedEmp.id);
    }

    if (req.authUser) {
      await logAuditEvent({
        userId: req.authUser.id,
        action: "set_role",
        targetType: "user",
        targetId: targetUserId,
        details: JSON.stringify({ from: targetUser.role, to: role }),
        ipAddress: req.ip || undefined,
      });
    }

    res.json({ success: true, role });
  } catch (error: any) {
    console.error("Error setting user role:", error);
    const msg = error?.message || "Gagal mengubah role pengguna.";
    const isValidation = /maksimal|tidak dapat|tidak bisa|wali kelas|admin|eksklusif/i.test(msg);
    res.status(isValidation ? 400 : 500).json({ error: msg });
  }
}

async function buildUserRoleContext(userId: string) {
  const [dbUser] = await db
    .select({ id: user.id, role: user.role, name: user.name, email: user.email })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);

  if (!dbUser) return null;

  const [roleMap, empRows] = await Promise.all([
    getMasterRolesMap(),
    db.select().from(employees).where(eq(employees.userId, userId)).limit(1),
  ]);

  const emp = empRows[0] || null;
  let homeroomClassNames: string[] = [];
  let tugasTambahan: string[] = [];
  let switchableSlugs: string[] = dbUser.role ? [dbUser.role] : [];

  if (emp) {
    const classRows = await db
      .select({ name: classes.name })
      .from(classes)
      .where(eq(classes.homeroomTeacherId, emp.id));
    homeroomClassNames = classRows.map((c) => c.name);
    tugasTambahan = parseTugasTambahanArray(emp.tugasTambahan);

    if (dbUser.role === "admin") {
      switchableSlugs = ["admin"];
    } else {
      switchableSlugs = computeSwitchableRoles(emp.type, tugasTambahan, roleMap);
    }
  }

  const formatRoleMeta = (slug: string) => {
    const meta = roleMap.get(slug);
    return {
      slug,
      name: meta?.name || slug,
      color: meta?.color || "emerald",
      isAutoFromClass: Boolean(meta?.isAutoFromClass),
      isExclusive: Boolean(meta?.isExclusive),
    };
  };

  const activeSlug = dbUser.role || "";
  const activeMeta = activeSlug ? formatRoleMeta(activeSlug) : null;

  return {
    role: activeSlug,
    roleLabel: activeMeta?.name || activeSlug || "Belum Dipilih",
    roleColor: activeMeta?.color || "emerald",
    isLinkedEmployee: Boolean(emp),
    employeeId: emp?.id || null,
    employeeType: emp?.type || null,
    homeroomClassNames,
    tugasTambahan: tugasTambahan.map(formatRoleMeta),
    switchableRoles: switchableSlugs.filter((s) => s !== "student").map(formatRoleMeta),
    masterRoles: Array.from(roleMap.values()).map((r) => ({
      ...r,
      value: r.slug,
      label: r.name,
    })),
  };
}

export async function getRoleContextHandler(req: Request, res: Response) {
  try {
    if (!req.authUser) {
      return res.status(401).json({ error: "Tidak terautentikasi" });
    }
    const ctx = await buildUserRoleContext(req.authUser.id);
    if (!ctx) return res.status(404).json({ error: "Pengguna tidak ditemukan" });
    res.json(ctx);
  } catch (error) {
    console.error("Error fetching role context:", error);
    res.status(500).json({ error: "Gagal mengambil konteks role pengguna" });
  }
}

export async function switchActiveRoleHandler(req: Request, res: Response) {
  try {
    if (!req.authUser) {
      return res.status(401).json({ error: "Tidak terautentikasi" });
    }

    const { role } = req.body;
    if (typeof role !== "string" || !role.trim()) {
      return res.status(400).json({ error: "Role tujuan harus dipilih." });
    }

    const currentCtx = await buildUserRoleContext(req.authUser.id);
    if (!currentCtx) {
      return res.status(404).json({ error: "Pengguna tidak ditemukan" });
    }
    if (currentCtx.role === "admin") {
      return res.status(400).json({ error: "Super Admin tidak menggunakan pengalih peran tugas tambahan." });
    }

    const allowedSlugs = currentCtx.switchableRoles.map((r) => r.slug);
    if (!allowedSlugs.includes(role)) {
      return res.status(403).json({ error: "Anda tidak memiliki tugas tambahan/role tersebut untuk diaktifkan." });
    }

    if (currentCtx.role !== role) {
      await db
        .update(user)
        .set({ role, updatedAt: new Date() })
        .where(eq(user.id, req.authUser.id));

      await logAuditEvent({
        userId: req.authUser.id,
        action: "switch_active_role",
        targetType: "user",
        targetId: req.authUser.id,
        details: JSON.stringify({ from: currentCtx.role, to: role }),
        ipAddress: req.ip || undefined,
      });
    }

    const nextCtx = await buildUserRoleContext(req.authUser.id);
    res.json(nextCtx);
  } catch (error) {
    console.error("Error switching active role:", error);
    res.status(500).json({ error: "Gagal mengganti role aktif" });
  }
}

// Allows a new user (non-admin) to select their own role (guru/orang_tua only)
const SELF_SELECTABLE_ROLES = ["guru", "orang_tua"];

export async function selectOwnRoleHandler(req: Request, res: Response) {
  try {
    // Verify the user's session
    const session = await auth.api.getSession({ headers: req.headers as any });
    if (!session?.user) {
      return res.status(401).json({ error: "Tidak terautentikasi" });
    }

    const { role } = req.body;
    if (!role || !SELF_SELECTABLE_ROLES.includes(role)) {
      return res.status(400).json({ error: "Role tidak valid. Pilih 'guru' atau 'orang_tua'." });
    }

    // Update the user's role
    await db.update(user)
      .set({ role })
      .where(eq(user.id, session.user.id));

    // Log the audit event
    await logAuditEvent({
      userId: session.user.id,
      action: "select_role",
      targetType: "user",
      targetId: session.user.id,
      details: JSON.stringify({ role }),
      ipAddress: req.ip || undefined,
    });

    res.json({ success: true, role });
  } catch (error) {
    console.error("Error selecting role:", error);
    res.status(500).json({ error: "Gagal menyimpan peran" });
  }
}

// Combined: set role + create credential password (for Google OAuth users)
const SETUP_SELECTABLE_ROLES = ["guru", "orang_tua"];

export async function getSetupStatusHandler(req: Request, res: Response) {
  try {
    const userId = req.authUser?.id;
    if (!userId) {
      return res.status(401).json({ error: "Tidak terautentikasi" });
    }

    const [dbUser] = await db
      .select({ id: user.id, role: user.role })
      .from(user)
      .where(eq(user.id, userId))
      .limit(1);

    const accounts = await db
      .select({
        providerId: account.providerId,
        password: account.password,
      })
      .from(account)
      .where(eq(account.userId, userId));

    const hasPassword = accounts.some(
      (a) => a.providerId === "credential" && Boolean(a.password)
    );

    const safeRole = dbUser?.role === "student" ? "" : (dbUser?.role || "");
    res.json({
      role: safeRole,
      hasPassword,
    });
  } catch (error) {
    console.error("Error fetching setup status:", error);
    res.status(500).json({ error: "Gagal memeriksa status akun" });
  }
}

export async function setupAccountHandler(req: Request, res: Response) {
  try {
    const headers = fromNodeHeaders(req.headers);
    const sessionData = await auth.api.getSession({ headers });
    const userId = req.authUser?.id || sessionData?.user?.id;
    if (!userId) {
      return res.status(401).json({ error: "Tidak terautentikasi" });
    }

    const { role, password } = req.body;

    // Fetch current DB user & credential account state
    const [dbUser] = await db
      .select({ id: user.id, role: user.role })
      .from(user)
      .where(eq(user.id, userId))
      .limit(1);

    const currentRole = dbUser?.role === "student" ? "" : (dbUser?.role || "");
    const isPrivilegedRole = Boolean(currentRole) && !SETUP_SELECTABLE_ROLES.includes(currentRole);

    // Preserve pre-assigned privileged staff/admin roles; otherwise validate selectable role
    let targetRole = currentRole;
    if (!isPrivilegedRole) {
      if (!role || !SETUP_SELECTABLE_ROLES.includes(role)) {
        return res.status(400).json({ error: "Role tidak valid. Pilih guru atau orang_tua." });
      }
      targetRole = role;
    }

    const [existingCred] = await db
      .select({ id: account.id, password: account.password })
      .from(account)
      .where(and(eq(account.userId, userId), eq(account.providerId, "credential")))
      .limit(1);

    const hasPassword = Boolean(existingCred?.password);

    // Password is required if user doesn't have a credential password yet
    if (!hasPassword && (!password || typeof password !== "string" || password.length < 8)) {
      return res.status(400).json({ error: "Password minimal 8 karakter." });
    }

    // 1. Update role if changed and allowed
    if (targetRole !== currentRole) {
      await db.update(user)
        .set({ role: targetRole })
        .where(eq(user.id, userId));
    }

    // 2. Set password if credential password hasn't been created yet
    let passwordSet = hasPassword;
    if (!hasPassword && password) {
      try {
        await auth.api.setPassword({
          body: { newPassword: password },
          headers,
        });
        passwordSet = true;
      } catch (pwErr: any) {
        const msg = String(pwErr?.message || pwErr?.body?.code || "");
        if (!msg.includes("PASSWORD_ALREADY_SET")) {
          throw pwErr;
        }
        passwordSet = true;
      }
    }

    // 3. Audit log
    await logAuditEvent({
      userId,
      action: "setup_account",
      targetType: "user",
      targetId: userId,
      details: JSON.stringify({ role: targetRole, hasPassword: passwordSet }),
      ipAddress: req.ip || undefined,
    });

    res.json({ success: true, role: targetRole, hasPassword: passwordSet });
  } catch (error) {
    console.error("Error setting up account:", error);
    res.status(500).json({ error: "Gagal menyiapkan akun" });
  }
}


export async function getUsersDropdownHandler(_req: Request, res: Response) {
  try {
    const list = await db.select({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role
    }).from(user);
    res.json(list);
  } catch(error) {
    console.error(error);
    res.status(500).json({ error: "Gagal memuat pengguna" });
  }
}

// ─── Role Menu Permissions ───

const ROLE_PERMISSIONS_KEY = "role_menu_permissions";
const ROLE_KNOWN_MENUS_KEY = "role_menu_known_keys";
const USER_PERMISSIONS_KEY = "user_menu_permissions";
const ROLE_PERMISSIONS_GROUP = "permissions";

function sanitizeMenuList(menus: unknown): string[] {
  if (!Array.isArray(menus)) return [];
  const valid = new Set(ALL_MENU_KEYS);
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of menus) {
    if (typeof item === "string" && valid.has(item) && !seen.has(item)) {
      seen.add(item);
      result.push(item);
    }
  }
  return result;
}

function buildDefaultPermissionsCopy(): Record<string, string[]> {
  const copy: Record<string, string[]> = {};
  for (const [role, menus] of Object.entries(DEFAULT_ROLE_PERMISSIONS)) {
    copy[role] = [...menus];
  }
  return copy;
}

async function loadPermissionsState(): Promise<{
  permissions: Record<string, string[]>;
  userPermissions: Record<string, string[]>;
}> {
  const settings = await SettingsService.getAll();
  const roleSetting = settings.find((s) => s.key === ROLE_PERMISSIONS_KEY);
  const knownSetting = settings.find((s) => s.key === ROLE_KNOWN_MENUS_KEY);
  const userSetting = settings.find((s) => s.key === USER_PERMISSIONS_KEY);

  let permissions: Record<string, string[]>;
  if (roleSetting?.value) {
    let parsed: Record<string, unknown> = {};
    try {
      parsed = JSON.parse(roleSetting.value);
    } catch {
      parsed = {};
    }

    permissions = {};
    for (const [role, value] of Object.entries(parsed)) {
      permissions[role] = sanitizeMenuList(value);
    }

    // Track known menu keys so intentionally disabled existing menus are NEVER re-enabled on GET.
    // Only genuinely brand-new menu keys introduced in later releases are auto-enrolled once.
    let knownKeys: string[] | null = null;
    if (knownSetting?.value) {
      try {
        const parsedKnown = JSON.parse(knownSetting.value);
        if (Array.isArray(parsedKnown)) {
          knownKeys = parsedKnown.filter((k): k is string => typeof k === "string");
        }
      } catch {
        knownKeys = null;
      }
    }

    let roleConfigChanged = false;
    const allMaster = await getAllMasterRoles();
    for (const [role, defaultMenus] of Object.entries(DEFAULT_ROLE_PERMISSIONS)) {
      if (!Array.isArray(permissions[role])) {
        permissions[role] = [...defaultMenus];
        roleConfigChanged = true;
      } else if (knownKeys) {
        const knownSet = new Set(knownKeys);
        for (const menuKey of defaultMenus) {
          if (!knownSet.has(menuKey) && !permissions[role].includes(menuKey)) {
            permissions[role].push(menuKey);
            roleConfigChanged = true;
          }
        }
      }
    }
    for (const mr of allMaster) {
      if (!Array.isArray(permissions[mr.slug])) {
        permissions[mr.slug] = mr.isStaffRole ? [...DEFAULT_CUSTOM_ROLE_MENUS] : ["overview", "calendar"];
        roleConfigChanged = true;
      }
    }
    if (Object.prototype.hasOwnProperty.call(permissions, "student")) {
      delete permissions.student;
      roleConfigChanged = true;
    }

    if (!knownKeys || ALL_MENU_KEYS.some((k) => !knownKeys!.includes(k))) {
      await SettingsService.upsert(
        ROLE_KNOWN_MENUS_KEY,
        JSON.stringify(ALL_MENU_KEYS),
        ROLE_PERMISSIONS_GROUP
      );
    }
    if (roleConfigChanged) {
      permissions.admin = [...ALL_MENU_KEYS];
      await SettingsService.upsert(
        ROLE_PERMISSIONS_KEY,
        JSON.stringify(permissions),
        ROLE_PERMISSIONS_GROUP
      );
    }
  } else {
    permissions = buildDefaultPermissionsCopy();
    await SettingsService.upsert(
      ROLE_PERMISSIONS_KEY,
      JSON.stringify(permissions),
      ROLE_PERMISSIONS_GROUP
    );
    await SettingsService.upsert(
      ROLE_KNOWN_MENUS_KEY,
      JSON.stringify(ALL_MENU_KEYS),
      ROLE_PERMISSIONS_GROUP
    );
  }

  permissions.admin = [...ALL_MENU_KEYS];

  let userPermissions: Record<string, string[]> = {};
  if (userSetting?.value) {
    try {
      const parsedUsers = JSON.parse(userSetting.value);
      if (parsedUsers && typeof parsedUsers === "object") {
        for (const [uid, value] of Object.entries(parsedUsers)) {
          if (Array.isArray(value)) {
            userPermissions[uid] = sanitizeMenuList(value);
          }
        }
      }
    } catch {}
  }

  return { permissions, userPermissions };
}

export async function getMyMenuPermissionsHandler(req: Request, res: Response) {
  try {
    if (!req.authUser) {
      return res.status(401).json({ error: "Tidak terautentikasi" });
    }

    const { id: userId, role } = req.authUser;
    const { permissions, userPermissions } = await loadPermissionsState();

    const hasUserOverride = Object.prototype.hasOwnProperty.call(userPermissions, userId);
    const defaultRoleMenus = role
      ? (role === "orang_tua" ? (permissions.orang_tua ?? []) : (permissions[role] ?? DEFAULT_CUSTOM_ROLE_MENUS))
      : ["overview"];
    const allowedMenus = [
      ...(hasUserOverride
        ? userPermissions[userId]
        : role === "admin"
          ? [...ALL_MENU_KEYS]
          : defaultRoleMenus),
    ];

    // Auto-include menu 'komite' jika modul Komite aktif & user ditunjuk sebagai petugas Komite
    try {
      const [komiteCfg] = await db.select({ modulAktif: komitePengaturan.modulAktif }).from(komitePengaturan).limit(1);
      const komiteOn = komiteCfg ? komiteCfg.modulAktif : true;
      if (komiteOn && !allowedMenus.includes("komite") && role && role !== "orang_tua") {
        const [petugas] = await db
          .select({ id: komitePetugasAkses.id })
          .from(komitePetugasAkses)
          .where(and(eq(komitePetugasAkses.userId, userId), eq(komitePetugasAkses.isActive, true)))
          .limit(1);
        if (petugas) allowedMenus.push("komite");
      } else if (!komiteOn && role !== "admin") {
        const idx = allowedMenus.indexOf("komite");
        if (idx >= 0) allowedMenus.splice(idx, 1);
      }
      if (!allowedMenus.includes("kesiswaan-bk") && ["admin", "kepala_madrasah", "wakil_kepala", "wali_kelas", "guru"].includes(role)) {
        allowedMenus.push("kesiswaan-bk");
      }
    } catch { /* table might not be migrated yet in early boot */ }

    res.json({
      allowedMenus,
      hasUserOverride,
      role,
    });
  } catch (error) {
    console.error("Error fetching current user menu permissions:", error);
    res.status(500).json({ error: "Gagal mengambil hak akses menu pengguna" });
  }
}

export async function getRoleMenuPermissionsHandler(_req: Request, res: Response) {
  try {
    const { permissions, userPermissions } = await loadPermissionsState();

    res.json({
      permissions,
      allMenus: ALL_MENU_KEYS,
      userPermissions,
    });
  } catch (error) {
    console.error("Error fetching role menu permissions:", error);
    res.status(500).json({ error: "Gagal mengambil konfigurasi hak akses menu" });
  }
}

export async function updateRoleMenuPermissionsHandler(req: Request, res: Response) {
  try {
    const { role, menus } = req.body;

    if (!role || !Array.isArray(menus)) {
      return res.status(400).json({ error: "Role dan menus harus disediakan" });
    }

    // Cannot modify admin permissions
    if (role === "admin") {
      return res.status(400).json({ error: "Tidak dapat mengubah izin untuk Super Admin" });
    }

    // Validate menu keys
    const invalidMenus = menus.filter((m: string) => !ALL_MENU_KEYS.includes(m));
    if (invalidMenus.length > 0) {
      return res.status(400).json({ error: `Menu tidak valid: ${invalidMenus.join(", ")}` });
    }

    const { permissions } = await loadPermissionsState();

    // Update the specific role
    permissions[role] = sanitizeMenuList(menus);
    // Admin is always complete
    permissions.admin = [...ALL_MENU_KEYS];

    // Save
    await SettingsService.upsert(
      ROLE_PERMISSIONS_KEY,
      JSON.stringify(permissions),
      ROLE_PERMISSIONS_GROUP
    );
    await SettingsService.upsert(
      ROLE_KNOWN_MENUS_KEY,
      JSON.stringify(ALL_MENU_KEYS),
      ROLE_PERMISSIONS_GROUP
    );

    // Audit log
    const session = await auth.api.getSession({ headers: req.headers as any });
    if (session?.user) {
      await logAuditEvent({
        userId: session.user.id,
        action: "update_role_permissions",
        targetType: "role",
        targetId: role,
        details: JSON.stringify({ menus: permissions[role] }),
        ipAddress: req.ip || undefined,
      });
    }

    res.json({ success: true, permissions });
  } catch (error) {
    console.error("Error updating role menu permissions:", error);
    res.status(500).json({ error: "Gagal menyimpan konfigurasi hak akses menu" });
  }
}

// ─── User-Level Menu Permissions ───

export async function getUserMenuPermissionsHandler(_req: Request, res: Response) {
  try {
    const { userPermissions } = await loadPermissionsState();

    res.json({ userPermissions, allMenus: ALL_MENU_KEYS });
  } catch (error) {
    console.error("Error fetching user menu permissions:", error);
    res.status(500).json({ error: "Gagal mengambil konfigurasi hak akses per pengguna" });
  }
}

export async function updateUserMenuPermissionsHandler(req: Request, res: Response) {
  try {
    const { userId: targetUserId, menus } = req.body;

    if (!targetUserId) {
      return res.status(400).json({ error: "userId harus disediakan" });
    }

    // Get existing user permissions (sanitized)
    const { userPermissions } = await loadPermissionsState();

    if (menus === null || menus === undefined) {
      // Remove user override (revert to role-based)
      delete userPermissions[targetUserId];
    } else if (Array.isArray(menus)) {
      // Validate menu keys
      const invalidMenus = menus.filter((m: string) => !ALL_MENU_KEYS.includes(m));
      if (invalidMenus.length > 0) {
        return res.status(400).json({ error: `Menu tidak valid: ${invalidMenus.join(", ")}` });
      }
      userPermissions[targetUserId] = sanitizeMenuList(menus);
    } else {
      return res.status(400).json({ error: "menus harus berupa array atau null" });
    }

    // Save
    await SettingsService.upsert(
      USER_PERMISSIONS_KEY,
      JSON.stringify(userPermissions),
      ROLE_PERMISSIONS_GROUP
    );

    // Audit log
    const session = await auth.api.getSession({ headers: req.headers as any });
    if (session?.user) {
      await logAuditEvent({
        userId: session.user.id,
        action: "update_user_permissions",
        targetType: "user",
        targetId: targetUserId,
        details: JSON.stringify({ menus }),
        ipAddress: req.ip || undefined,
      });
    }

    res.json({ success: true, userPermissions });
  } catch (error) {
    console.error("Error updating user menu permissions:", error);
    res.status(500).json({ error: "Gagal menyimpan konfigurasi hak akses per pengguna" });
  }
}

export async function deleteUserHandler(req: Request, res: Response) {
  const targetId = req.params.id;
  if (!targetId) return res.status(400).json({ error: "Missing user ID" });

  try {
    // 1. Set NULL on nullable foreign keys
    await db.update(employees).set({ userId: null }).where(eq(employees.userId, targetId));
    await db.update(studentProfiles).set({ userId: null }).where(eq(studentProfiles.userId, targetId));
    await db.update(auditLogs).set({ userId: null }).where(eq(auditLogs.userId, targetId));
    await db.update(pages).set({ authorId: null }).where(eq(pages.authorId, targetId));
    await db.update(suratKeluars).set({ userIdPengambil: null }).where(eq(suratKeluars.userIdPengambil, targetId));
    await db.update(suratMasuks).set({ userIdPenerima: null }).where(eq(suratMasuks.userIdPenerima, targetId));
    await db.update(schoolEvents).set({ createdBy: null }).where(eq(schoolEvents.createdBy, targetId));
    await db.update(nisActivityLogs).set({ userId: null }).where(eq(nisActivityLogs.userId, targetId));
    await db.update(nisBatches).set({ operator: null }).where(eq(nisBatches.operator, targetId));
    await db.update(ppdbTesConfig).set({ pengujiId: null }).where(eq(ppdbTesConfig.pengujiId, targetId));

    // 2. Cascade delete on NOT NULL foreign keys
    await db.delete(classSchedules).where(eq(classSchedules.teacherId, targetId));

    // 3. Delete from BetterAuth explicitly to avoid leaving orphaned records 
    // if BetterAuth admin plugin is not hooked up to this endpoint.
    await db.delete(session).where(eq(session.userId, targetId));
    await db.delete(account).where(eq(account.userId, targetId));
    await db.delete(user).where(eq(user.id, targetId));

    // Or optionally use auth.api.removeUser if we can pass headers correctly
    // await auth.api.removeUser({ headers: req.headers as any, body: { userId: targetId } });

    res.json({ success: true });
  } catch (error: any) {
    console.error("Error deleting user:", error);
    res.status(500).json({ error: "Gagal menghapus pengguna karena masalah database. Detail: " + error.message });
  }
}

