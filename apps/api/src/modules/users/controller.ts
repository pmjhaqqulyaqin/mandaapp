import { Request, Response, NextFunction } from "express";
import { getAuditLogs, logAuditEvent } from "./service";
import { auth } from "../auth";
import { fromNodeHeaders } from "better-auth/node";
import { db } from "../../db";
import { user, employees, studentProfiles, parentLinks, auditLogs, pages, suratKeluars, suratMasuks, schoolEvents, nisActivityLogs, nisBatches, ppdbTesConfig, classSchedules, session, account, komitePetugasAkses, komitePengaturan, masterRoles, classes, employeeRegistrations, userMenuUsage } from "../../db/schema";
import { and, asc, desc, eq, ilike, isNull, or, sql } from "drizzle-orm";
import { detachEmployeeOwnershipBeforeUserDelete } from "../employees/portability";
import { SettingsService } from "../settings/service";
import { decryptPendingSecret, encryptPendingSecret } from "../../lib/crypto";
import {
  sendPegawaiRegistrationApprovedEmail,
  sendPegawaiRegistrationReceiptEmail,
  sendPegawaiRegistrationRejectedEmail,
} from "../../lib/mailer";
import {
  computeSwitchableRoles,
  getAllMasterRoles,
  getMasterRolesMap,
  getRoleExclusivityMode,
  normalizeAndValidateTugasTambahan,
  parseTugasTambahanArray,
  syncEmployeeAndUserRole,
} from "./roleSyncService";
import { mapEmployeeTypeToBaseRole, slugifyRoleName } from "./roleConstants";

import { resolveKbkAccess } from "../kesiswaan-bk/permissions";
import { resolveGuruWaliAccess } from "../guru-wali/permissions";
import { isGrade12ClassName } from "../../utils/homeroomScope";

// All available menu keys
const ALL_MENU_KEYS = [
  "overview", "academic-periods", "news", "calendar", "teacher-duties", "student-card", "students", "classes", "employees", "nis",
  "gallery", "contacts", "pages", "menus", "settings", "users", "updates", "e-office", "ptsp", "exams", "ppdb", "penilaian-pmb", "ijazah", "attendance", "presensi-kegiatan", "jurnal", "lkh-generator", "kbm", "subjects", "alumni", "mutasi", "announcements", "downloads", "integrations", "rapor", "wa-settings", "komite", "wali-kelas", "guru-piket", "bimbingan-konseling", "kesiswaan-bk", "guru-wali"
];

const DEFAULT_CUSTOM_ROLE_MENUS = [
  "overview", "news", "calendar", "teacher-duties", "student-card", "attendance", "presensi-kegiatan", "jurnal", "lkh-generator", "downloads"
];

const DEFAULT_ROLE_PERMISSIONS: Record<string, string[]> = {
  admin: ALL_MENU_KEYS,
  kepala_madrasah: ["overview", "academic-periods", "news", "calendar", "teacher-duties", "student-card", "students", "classes", "employees", "gallery", "contacts", "e-office", "exams", "ppdb", "penilaian-pmb", "ijazah", "attendance", "presensi-kegiatan", "jurnal", "lkh-generator", "kbm", "subjects", "alumni", "mutasi", "announcements", "downloads", "komite", "wali-kelas", "guru-piket", "bimbingan-konseling", "kesiswaan-bk", "guru-wali"],
  wakil_kepala: ["overview", "academic-periods", "news", "calendar", "teacher-duties", "student-card", "students", "classes", "employees", "gallery", "contacts", "e-office", "exams", "ppdb", "penilaian-pmb", "ijazah", "attendance", "presensi-kegiatan", "jurnal", "lkh-generator", "kbm", "subjects", "alumni", "mutasi", "announcements", "downloads", "wali-kelas", "guru-piket", "bimbingan-konseling", "kesiswaan-bk", "guru-wali"],
  kepala_unit: ["overview", "news", "calendar", "teacher-duties", "student-card", "gallery", "contacts", "exams", "penilaian-pmb", "attendance", "presensi-kegiatan", "jurnal", "lkh-generator", "downloads"],
  wali_kelas: ["overview", "news", "calendar", "teacher-duties", "student-card", "students", "gallery", "penilaian-pmb", "ijazah", "attendance", "presensi-kegiatan", "jurnal", "lkh-generator", "rapor", "downloads", "komite", "wali-kelas"],
  pembina_ekstra: ["overview", "news", "calendar", "teacher-duties", "student-card", "gallery", "penilaian-pmb", "attendance", "presensi-kegiatan", "jurnal", "lkh-generator", "downloads"],
  guru: ["overview", "news", "calendar", "teacher-duties", "student-card", "exams", "penilaian-pmb", "attendance", "presensi-kegiatan", "jurnal", "lkh-generator", "rapor", "downloads"],
  guru_bk: ["overview", "news", "calendar", "teacher-duties", "student-card", "students", "classes", "exams", "penilaian-pmb", "attendance", "presensi-kegiatan", "jurnal", "lkh-generator", "rapor", "downloads", "bimbingan-konseling", "kesiswaan-bk", "guru-wali"],
  guru_wali: ["overview", "news", "calendar", "teacher-duties", "student-card", "attendance", "presensi-kegiatan", "jurnal", "lkh-generator", "rapor", "downloads", "guru-wali"],
  kepala_tu: ["overview", "academic-periods", "news", "calendar", "teacher-duties", "student-card", "students", "classes", "employees", "gallery", "contacts", "e-office", "exams", "ppdb", "penilaian-pmb", "ijazah", "attendance", "presensi-kegiatan", "jurnal", "lkh-generator", "kbm", "subjects", "alumni", "mutasi", "announcements", "downloads", "komite"],
  pegawai_tu: ["overview", "academic-periods", "news", "calendar", "teacher-duties", "student-card", "students", "employees", "e-office", "ppdb", "penilaian-pmb", "ijazah", "attendance", "presensi-kegiatan", "jurnal", "lkh-generator", "kbm", "subjects", "alumni", "mutasi", "announcements", "downloads"],
  operator: ["overview", "academic-periods", "news", "calendar", "teacher-duties", "student-card", "students", "employees", "gallery", "e-office", "ppdb", "penilaian-pmb", "ijazah", "attendance", "presensi-kegiatan", "jurnal", "lkh-generator", "kbm", "subjects", "alumni", "mutasi", "announcements", "downloads", "guru-wali"],
  orang_tua: ["overview", "calendar", "student-card"],
};

function assertCanManageTargetUser(
  actorRole: string | undefined,
  targetRole: string | null | undefined,
  actionLabel = "mengelola akun Super Admin"
): string | null {
  if (targetRole === "admin" && actorRole !== "admin") {
    return `Akses ditolak: Anda tidak diperbolehkan ${actionLabel}. Hanya Super Admin yang dapat melakukannya.`;
  }
  return null;
}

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
    if (slug === "admin" && req.authUser?.role !== "admin") {
      return res.status(403).json({ error: "Hanya Super Admin yang dapat mengubah data role Super Admin." });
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
    if (slug === "admin" && req.authUser?.role !== "admin") {
      return res.status(403).json({ error: "Hanya Super Admin yang dapat mengubah data role Super Admin." });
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

    const escalationError = assertCanManageTargetUser(
      req.authUser?.role,
      targetUser.role,
      "mengubah role akun Super Admin"
    );
    if (escalationError) {
      return res.status(403).json({ error: escalationError });
    }
    if (role === "admin" && req.authUser?.role !== "admin") {
      return res.status(403).json({
        error: "Akses ditolak: Hanya Super Admin yang dapat menetapkan role Super Admin.",
      });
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
        if (role === baseRole && baseRole === "guru" && currentTugas.length > 0) {
          return res.status(400).json({
            error: `Pegawai memiliki tugas tambahan (${currentTugas.join(", ")}) sehingga role aktif memakai tugas tambahannya. Hapus tugas tambahan di Data Pegawai untuk mengembalikan ke role Guru.`,
          });
        }
        if (role !== baseRole) {
          const targetMode = getRoleExclusivityMode(role, roleMap);
          let nextTugas: string[];
          if (targetMode === "strict") {
            nextTugas = [role];
          } else if (targetMode === "guru_wali_only") {
            nextTugas = currentTugas.includes("guru_wali") ? [role, "guru_wali"] : [role];
          } else if (role === "guru_wali") {
            const existingLeadership = currentTugas.find(
              (s) => getRoleExclusivityMode(s, roleMap) === "guru_wali_only"
            );
            nextTugas = existingLeadership
              ? [existingLeadership, "guru_wali"]
              : [...currentTugas.filter((s) => getRoleExclusivityMode(s, roleMap) === "none"), "guru_wali"];
          } else {
            nextTugas = [
              ...currentTugas.filter((s) => getRoleExclusivityMode(s, roleMap) === "none"),
              role,
            ];
          }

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
      .set({ role, approvalStatus: "approved", updatedAt: new Date() })
      .where(eq(user.id, targetUserId));

    // Also resolve any pending registration record safely
    await db
      .update(employeeRegistrations)
      .set({
        status: "approved",
        pendingPasswordEnc: null,
        reviewedBy: req.authUser?.id || null,
        reviewedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(employeeRegistrations.userId, targetUserId));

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
    const isValidation = /maksimal|tidak dapat|tidak bisa|hanya dapat|hanya berlaku|wali kelas|admin|eksklusif|merangkap|struktural|mutlak|tugas tambahan/i.test(msg);
    res.status(isValidation ? 400 : 500).json({ error: msg });
  }
}

async function resolveRegistrationContact(applicantName?: string, applicantEmail?: string) {
  const allSettings = await SettingsService.getAll();
  const byKey = new Map(allSettings.map((s) => [s.key, s.value || ""]));
  const schoolName = byKey.get("school_name")?.trim() || "MAN 2 LOMBOK TIMUR";
  const rawAdminWa = (byKey.get("admin_registration_wa") || "").trim();
  const rawSchoolWa = (byKey.get("whatsapp_number") || "").trim();
  const chosenDisplay = rawAdminWa || rawSchoolWa || "";
  const digitsRaw = chosenDisplay.replace(/[^0-9]/g, "");
  const normalizedDigits = digitsRaw
    ? (digitsRaw.startsWith("0") ? `62${digitsRaw.slice(1)}` : digitsRaw)
    : "";

  const waText = applicantName || applicantEmail
    ? `Assalamu'alaikum Admin ${schoolName}, saya ${applicantName || "pegawai"} (${applicantEmail || "-"}) telah mengajukan registrasi akun pegawai di MANDALOTIM App dan memohon persetujuan aktivasi akun. Terima kasih.`
    : `Assalamu'alaikum Admin ${schoolName}, saya ingin mengonfirmasi persetujuan registrasi akun pegawai di MANDALOTIM App.`;

  const waUrl = normalizedDigits
    ? `https://wa.me/${normalizedDigits}?text=${encodeURIComponent(waText)}`
    : null;

  const appUrl = (
    process.env.APP_URL ||
    process.env.FRONTEND_URL ||
    (process.env.NODE_ENV === "production"
      ? "https://app.mandualotim.sch.id"
      : "http://localhost:5173")
  ).replace(/\/+$/, "");

  return {
    schoolName,
    adminWaDisplay: chosenDisplay || null,
    adminWaSource: rawAdminWa ? "admin_registration_wa" : (rawSchoolWa ? "whatsapp_number" : null),
    waUrl,
    appUrl,
  };
}

async function buildUserRoleContext(userId: string) {
  const [dbUser] = await db
    .select({
      id: user.id,
      role: user.role,
      approvalStatus: user.approvalStatus,
      name: user.name,
      email: user.email,
    })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);

  if (!dbUser) return null;

  const [roleMap, empRows, regContact] = await Promise.all([
    getMasterRolesMap(),
    db.select().from(employees).where(eq(employees.userId, userId)).limit(1),
    resolveRegistrationContact(dbUser.name, dbUser.email),
  ]);

  const emp = empRows[0] || null;
  let homeroomClassIds: string[] = [];
  let homeroomClassNames: string[] = [];
  let tugasTambahan: string[] = [];
  let switchableSlugs: string[] = dbUser.role ? [dbUser.role] : [];

  if (emp) {
    const classRows = await db
      .select({ id: classes.id, name: classes.name })
      .from(classes)
      .where(eq(classes.homeroomTeacherId, emp.id));
    homeroomClassIds = classRows.map((c) => c.id);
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
      exclusivityMode: meta?.exclusivityMode || "none",
    };
  };

  const activeSlug = dbUser.role || "";
  const activeMeta = activeSlug ? formatRoleMeta(activeSlug) : null;
  const approvalStatus = dbUser.approvalStatus || (activeSlug ? "approved" : "pending");

  return {
    role: activeSlug,
    approvalStatus,
    roleLabel: activeMeta?.name || activeSlug || (approvalStatus === "approved" ? "Belum Dipilih" : "Menunggu Persetujuan"),
    roleColor: activeMeta?.color || "emerald",
    isLinkedEmployee: Boolean(emp),
    employeeId: emp?.id || null,
    employeeType: emp?.type || null,
    homeroomClassIds,
    homeroomClassNames,
    tugasTambahan: tugasTambahan.map(formatRoleMeta),
    switchableRoles: switchableSlugs.filter((s) => s !== "student").map(formatRoleMeta),
    masterRoles: Array.from(roleMap.values()).map((r) => ({
      ...r,
      value: r.slug,
      label: r.name,
    })),
    adminWa: {
      number: regContact.adminWaDisplay,
      waUrl: regContact.waUrl,
    },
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

// Only pre-approved accounts may keep selecting own role via legacy endpoint; never auto-grant access to unapproved Google signups
const SELF_SELECTABLE_ROLES = ["guru"];

export async function selectOwnRoleHandler(req: Request, res: Response) {
  try {
    const session = await auth.api.getSession({ headers: req.headers as any });
    if (!session?.user) {
      return res.status(401).json({ error: "Tidak terautentikasi" });
    }

    const [dbUser] = await db
      .select({ id: user.id, role: user.role, approvalStatus: user.approvalStatus })
      .from(user)
      .where(eq(user.id, session.user.id))
      .limit(1);

    if (!dbUser || dbUser.approvalStatus !== "approved") {
      return res.status(403).json({
        error: "Akun baru harus mengajukan registrasi pegawai dan menunggu persetujuan Admin.",
      });
    }

    const { role } = req.body;
    if (!role || !SELF_SELECTABLE_ROLES.includes(role)) {
      return res.status(400).json({ error: "Role tidak valid." });
    }

    await db.update(user)
      .set({ role })
      .where(eq(user.id, session.user.id));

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

const SETUP_SELECTABLE_ROLES = ["guru"];

export async function getSetupStatusHandler(req: Request, res: Response) {
  try {
    const userId = req.authUser?.id;
    if (!userId) {
      return res.status(401).json({ error: "Tidak terautentikasi" });
    }

    const [dbUser] = await db
      .select({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        approvalStatus: user.approvalStatus,
      })
      .from(user)
      .where(eq(user.id, userId))
      .limit(1);

    if (!dbUser) {
      return res.status(404).json({ error: "Akun pengguna tidak ditemukan" });
    }

    const [accounts, regRows, contact] = await Promise.all([
      db
        .select({
          providerId: account.providerId,
          password: account.password,
        })
        .from(account)
        .where(eq(account.userId, userId)),
      db
        .select({
          id: employeeRegistrations.id,
          fullName: employeeRegistrations.fullName,
          email: employeeRegistrations.email,
          nipOptional: employeeRegistrations.nipOptional,
          phoneWa: employeeRegistrations.phoneWa,
          status: employeeRegistrations.status,
          rejectionReason: employeeRegistrations.rejectionReason,
          reviewedAt: employeeRegistrations.reviewedAt,
          createdAt: employeeRegistrations.createdAt,
        })
        .from(employeeRegistrations)
        .where(eq(employeeRegistrations.userId, userId))
        .limit(1),
      resolveRegistrationContact(dbUser.name, dbUser.email),
    ]);

    const hasPassword = accounts.some(
      (a) => a.providerId === "credential" && Boolean(a.password)
    );

    const safeRole = dbUser.role === "student" ? "" : (dbUser.role || "");
    const approvalStatus = dbUser.approvalStatus || (safeRole ? "approved" : "pending");

    res.json({
      role: safeRole,
      approvalStatus,
      hasPassword,
      registration: regRows[0] || null,
      adminWa: {
        number: contact.adminWaDisplay,
        waUrl: contact.waUrl,
      },
      schoolName: contact.schoolName,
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

    const { password } = req.body;

    // Fetch current DB user & credential account state
    const [dbUser] = await db
      .select({ id: user.id, role: user.role, approvalStatus: user.approvalStatus })
      .from(user)
      .where(eq(user.id, userId))
      .limit(1);

    if (!dbUser || dbUser.approvalStatus !== "approved" || !dbUser.role) {
      return res.status(403).json({
        error: "Akun belum disetujui Admin. Silakan ajukan registrasi pegawai terlebih dahulu.",
      });
    }

    const [existingCred] = await db
      .select({ id: account.id, password: account.password })
      .from(account)
      .where(and(eq(account.userId, userId), eq(account.providerId, "credential")))
      .limit(1);

    const hasPassword = Boolean(existingCred?.password);
    if (!hasPassword && (!password || typeof password !== "string" || password.length < 8)) {
      return res.status(400).json({ error: "Password minimal 8 karakter." });
    }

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

    await logAuditEvent({
      userId,
      action: "setup_account",
      targetType: "user",
      targetId: userId,
      details: JSON.stringify({ role: dbUser.role, hasPassword: passwordSet }),
      ipAddress: req.ip || undefined,
    });

    res.json({ success: true, role: dbUser.role, hasPassword: passwordSet });
  } catch (error) {
    console.error("Error setting up account:", error);
    res.status(500).json({ error: "Gagal menyiapkan akun" });
  }
}

export async function submitPegawaiRegistrationHandler(req: Request, res: Response) {
  try {
    const headers = fromNodeHeaders(req.headers);
    const sessionData = await auth.api.getSession({ headers });
    const userId = req.authUser?.id || sessionData?.user?.id;
    if (!userId) {
      return res.status(401).json({ error: "Tidak terautentikasi" });
    }

    const [dbUser] = await db
      .select({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        approvalStatus: user.approvalStatus,
      })
      .from(user)
      .where(eq(user.id, userId))
      .limit(1);

    if (!dbUser) {
      return res.status(404).json({ error: "Akun pengguna tidak ditemukan." });
    }
    if (dbUser.role === "orang_tua") {
      return res.status(403).json({ error: "Akun Orang Tua / Wali login melalui Portal Orang Tua." });
    }
    if (dbUser.approvalStatus === "approved" && dbUser.role) {
      return res.status(400).json({ error: "Akun Anda sudah disetujui dan aktif." });
    }

    const rawName = typeof req.body.fullName === "string" ? req.body.fullName.trim() : dbUser.name;
    const nipOptional = typeof req.body.nip === "string" ? req.body.nip.trim() : null;
    const phoneWa = typeof req.body.phoneWa === "string" ? req.body.phoneWa.trim() : null;
    const notes = typeof req.body.notes === "string" ? req.body.notes.trim() : null;
    const password = typeof req.body.password === "string" ? req.body.password : "";

    if (!rawName || rawName.length < 2) {
      return res.status(400).json({ error: "Nama lengkap wajib diisi (minimal 2 karakter)." });
    }

    const [existingCred] = await db
      .select({ id: account.id, password: account.password })
      .from(account)
      .where(and(eq(account.userId, userId), eq(account.providerId, "credential")))
      .limit(1);

    const hasPassword = Boolean(existingCred?.password);
    if (!hasPassword && (!password || password.length < 8)) {
      return res.status(400).json({ error: "Password wajib diisi (minimal 8 karakter)." });
    }
    if (password && password.length < 8) {
      return res.status(400).json({ error: "Password baru minimal 8 karakter." });
    }

    if (!hasPassword && password) {
      try {
        await auth.api.setPassword({
          body: { newPassword: password },
          headers,
        });
      } catch (pwErr: any) {
        const msg = String(pwErr?.message || pwErr?.body?.code || "");
        if (!msg.includes("PASSWORD_ALREADY_SET")) {
          throw pwErr;
        }
      }
    }

    const encryptedPw = password ? encryptPendingSecret(password) : null;

    await db
      .update(user)
      .set({
        name: rawName,
        role: "",
        approvalStatus: "pending",
        updatedAt: new Date(),
      })
      .where(eq(user.id, userId));

    const existingReg = await db
      .select()
      .from(employeeRegistrations)
      .where(eq(employeeRegistrations.userId, userId))
      .limit(1);

    let registration;
    if (existingReg.length > 0) {
      const [updated] = await db
        .update(employeeRegistrations)
        .set({
          fullName: rawName,
          email: dbUser.email,
          nipOptional: nipOptional || null,
          phoneWa: phoneWa || null,
          notes: notes || null,
          status: "pending",
          pendingPasswordEnc: encryptedPw || existingReg[0].pendingPasswordEnc,
          rejectionReason: null,
          reviewedBy: null,
          reviewedAt: null,
          updatedAt: new Date(),
        })
        .where(eq(employeeRegistrations.id, existingReg[0].id))
        .returning();
      registration = updated;
    } else {
      const [inserted] = await db
        .insert(employeeRegistrations)
        .values({
          userId,
          fullName: rawName,
          email: dbUser.email,
          nipOptional: nipOptional || null,
          phoneWa: phoneWa || null,
          notes: notes || null,
          status: "pending",
          pendingPasswordEnc: encryptedPw,
        })
        .returning();
      registration = inserted;
    }

    const contact = await resolveRegistrationContact(rawName, dbUser.email);
    const emailResult = await sendPegawaiRegistrationReceiptEmail({
      to: dbUser.email,
      fullName: rawName,
      nip: nipOptional,
      phoneWa,
      schoolName: contact.schoolName,
      adminWaDisplay: contact.adminWaDisplay,
      adminWaUrl: contact.waUrl,
      appUrl: contact.appUrl,
    });

    await logAuditEvent({
      userId,
      action: "submit_pegawai_registration",
      targetType: "employee_registration",
      targetId: registration.id,
      details: JSON.stringify({
        email: dbUser.email,
        nipOptional,
        emailSent: emailResult.sent,
      }),
      ipAddress: req.ip || undefined,
    });

    res.json({
      success: true,
      approvalStatus: "pending",
      emailSent: emailResult.sent,
      emailReason: emailResult.reason,
      registration: {
        id: registration.id,
        fullName: registration.fullName,
        email: registration.email,
        nipOptional: registration.nipOptional,
        phoneWa: registration.phoneWa,
        status: registration.status,
        createdAt: registration.createdAt,
      },
      adminWa: {
        number: contact.adminWaDisplay,
        waUrl: contact.waUrl,
      },
      schoolName: contact.schoolName,
    });
  } catch (error) {
    console.error("Error submitting pegawai registration:", error);
    res.status(500).json({ error: "Gagal mengajukan registrasi pegawai." });
  }
}

export async function cancelPegawaiRegistrationHandler(req: Request, res: Response) {
  try {
    const userId = req.authUser?.id;
    if (!userId) {
      return res.status(401).json({ error: "Tidak terautentikasi" });
    }

    const [dbUser] = await db
      .select({ id: user.id, role: user.role, approvalStatus: user.approvalStatus })
      .from(user)
      .where(eq(user.id, userId))
      .limit(1);

    if (!dbUser) {
      return res.json({ success: true, cleaned: false });
    }

    // Only delete temporary unsubmitted Google user row if strictly incomplete & unlinked
    const [existingReg, linkedEmp, linkedParent] = await Promise.all([
      db.select({ id: employeeRegistrations.id }).from(employeeRegistrations).where(eq(employeeRegistrations.userId, userId)).limit(1),
      db.select({ id: employees.id }).from(employees).where(eq(employees.userId, userId)).limit(1),
      db.select({ id: parentLinks.id }).from(parentLinks).where(eq(parentLinks.userId, userId)).limit(1),
    ]);

    const isSafeUnsubmittedTemp =
      dbUser.approvalStatus !== "approved" &&
      (!dbUser.role || dbUser.role === "student") &&
      existingReg.length === 0 &&
      linkedEmp.length === 0 &&
      linkedParent.length === 0;

    if (isSafeUnsubmittedTemp) {
      await db.delete(session).where(eq(session.userId, userId));
      await db.delete(account).where(eq(account.userId, userId));
      await db.delete(user).where(eq(user.id, userId));
      return res.json({ success: true, cleaned: true });
    }

    return res.json({ success: true, cleaned: false });
  } catch (error) {
    console.error("Error canceling registration:", error);
    res.status(500).json({ error: "Gagal membatalkan registrasi." });
  }
}

export async function getRegistrationsHandler(_req: Request, res: Response) {
  try {
    const [rows, unlinkedEmployees, contact] = await Promise.all([
      db
        .select({
          id: employeeRegistrations.id,
          userId: employeeRegistrations.userId,
          fullName: employeeRegistrations.fullName,
          email: employeeRegistrations.email,
          nipOptional: employeeRegistrations.nipOptional,
          phoneWa: employeeRegistrations.phoneWa,
          notes: employeeRegistrations.notes,
          status: employeeRegistrations.status,
          rejectionReason: employeeRegistrations.rejectionReason,
          reviewedAt: employeeRegistrations.reviewedAt,
          createdAt: employeeRegistrations.createdAt,
          updatedAt: employeeRegistrations.updatedAt,
          userRole: user.role,
          userImage: user.image,
          userApprovalStatus: user.approvalStatus,
        })
        .from(employeeRegistrations)
        .leftJoin(user, eq(employeeRegistrations.userId, user.id))
        .orderBy(desc(employeeRegistrations.createdAt)),
      db
        .select({
          id: employees.id,
          name: employees.name,
          nip: employees.nip,
          type: employees.type,
          position: employees.position,
        })
        .from(employees)
        .where(isNull(employees.userId)),
      resolveRegistrationContact(),
    ]);

    const sorted = [...rows].sort((a, b) => {
      if (a.status === "pending" && b.status !== "pending") return -1;
      if (a.status !== "pending" && b.status === "pending") return 1;
      return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
    });

    res.json({
      registrations: sorted,
      pendingCount: rows.filter((r) => r.status === "pending").length,
      unlinkedEmployees,
      adminWa: {
        number: contact.adminWaDisplay,
        source: contact.adminWaSource,
      },
    });
  } catch (error) {
    console.error("Error fetching registrations:", error);
    res.status(500).json({ error: "Gagal mengambil daftar pengajuan registrasi." });
  }
}

export async function approveRegistrationHandler(req: Request, res: Response) {
  try {
    const regId = req.params.id;
    const { employeeId } = req.body || {};

    const [reg] = await db
      .select()
      .from(employeeRegistrations)
      .where(eq(employeeRegistrations.id, regId))
      .limit(1);

    if (!reg) {
      return res.status(404).json({ error: "Data pengajuan registrasi tidak ditemukan." });
    }

    const [targetUser] = await db
      .select()
      .from(user)
      .where(eq(user.id, reg.userId))
      .limit(1);

    if (!targetUser) {
      return res.status(404).json({ error: "Akun pengguna pendaftar tidak ditemukan." });
    }

    const plainPassword = decryptPendingSecret(reg.pendingPasswordEnc);

    let linkedEmp: typeof employees.$inferSelect | null = null;
    if (employeeId) {
      const [empRow] = await db
        .select()
        .from(employees)
        .where(eq(employees.id, employeeId))
        .limit(1);
      if (!empRow) {
        return res.status(404).json({ error: "Data pegawai yang dipilih tidak ditemukan." });
      }
      if (empRow.userId && empRow.userId !== reg.userId) {
        return res.status(409).json({ error: `Pegawai ${empRow.name} sudah terhubung dengan akun lain.` });
      }
      linkedEmp = empRow;
    } else if (reg.nipOptional) {
      const [byNip] = await db
        .select()
        .from(employees)
        .where(eq(employees.nip, reg.nipOptional.trim()))
        .limit(1);
      if (byNip && !byNip.userId) {
        linkedEmp = byNip;
      }
    }

    let finalRole = "guru";
    await db
      .update(user)
      .set({
        approvalStatus: "approved",
        role: targetUser.role === "admin" ? "admin" : "guru",
        updatedAt: new Date(),
      })
      .where(eq(user.id, reg.userId));

    if (linkedEmp) {
      await db
        .update(employees)
        .set({
          userId: reg.userId,
          updatedAt: new Date(),
        })
        .where(eq(employees.id, linkedEmp.id));

      if (linkedEmp.photoUrl) {
        await db
          .update(user)
          .set({ image: linkedEmp.photoUrl, updatedAt: new Date() })
          .where(eq(user.id, reg.userId));
      }

      const synced = await syncEmployeeAndUserRole(linkedEmp.id);
      if (synced.activeRole) {
        finalRole = synced.activeRole;
      }
    }

    // Read actual final user role after sync
    const [refreshedUser] = await db
      .select({ role: user.role })
      .from(user)
      .where(eq(user.id, reg.userId))
      .limit(1);
    finalRole = refreshedUser?.role || finalRole;

    // Permanently wipe temporary encrypted password once approved
    await db
      .update(employeeRegistrations)
      .set({
        status: "approved",
        pendingPasswordEnc: null,
        reviewedBy: req.authUser?.id || null,
        reviewedAt: new Date(),
        rejectionReason: null,
        updatedAt: new Date(),
      })
      .where(eq(employeeRegistrations.id, reg.id));

    const [roleMap, contact] = await Promise.all([
      getMasterRolesMap(),
      resolveRegistrationContact(reg.fullName, reg.email),
    ]);
    const roleLabel = roleMap.get(finalRole)?.name || finalRole;

    const emailResult = await sendPegawaiRegistrationApprovedEmail({
      to: reg.email,
      fullName: reg.fullName,
      plainPassword,
      roleLabel,
      schoolName: contact.schoolName,
      loginUrl: `${contact.appUrl}/login`,
    });

    await logAuditEvent({
      userId: req.authUser?.id || reg.userId,
      action: "approve_pegawai_registration",
      targetType: "employee_registration",
      targetId: reg.id,
      details: JSON.stringify({
        approvedUserId: reg.userId,
        email: reg.email,
        assignedRole: finalRole,
        linkedEmployeeId: linkedEmp?.id || null,
        emailSent: emailResult.sent,
      }),
      ipAddress: req.ip || undefined,
    });

    res.json({
      success: true,
      emailSent: emailResult.sent,
      emailReason: emailResult.reason,
      assignedRole: finalRole,
      roleLabel,
      linkedEmployeeName: linkedEmp?.name || null,
    });
  } catch (error) {
    console.error("Error approving registration:", error);
    res.status(500).json({ error: "Gagal menyetujui pengajuan registrasi." });
  }
}

export async function rejectRegistrationHandler(req: Request, res: Response) {
  try {
    const regId = req.params.id;
    const reason = typeof req.body?.reason === "string" ? req.body.reason.trim() : null;

    const [reg] = await db
      .select()
      .from(employeeRegistrations)
      .where(eq(employeeRegistrations.id, regId))
      .limit(1);

    if (!reg) {
      return res.status(404).json({ error: "Data pengajuan registrasi tidak ditemukan." });
    }

    await db
      .update(user)
      .set({
        approvalStatus: "rejected",
        role: "",
        updatedAt: new Date(),
      })
      .where(eq(user.id, reg.userId));

    await db
      .update(employeeRegistrations)
      .set({
        status: "rejected",
        pendingPasswordEnc: null,
        rejectionReason: reason || null,
        reviewedBy: req.authUser?.id || null,
        reviewedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(employeeRegistrations.id, reg.id));

    const contact = await resolveRegistrationContact(reg.fullName, reg.email);
    const emailResult = await sendPegawaiRegistrationRejectedEmail({
      to: reg.email,
      fullName: reg.fullName,
      reason,
      schoolName: contact.schoolName,
      adminWaUrl: contact.waUrl,
      adminWaDisplay: contact.adminWaDisplay,
    });

    await logAuditEvent({
      userId: req.authUser?.id || reg.userId,
      action: "reject_pegawai_registration",
      targetType: "employee_registration",
      targetId: reg.id,
      details: JSON.stringify({ email: reg.email, reason, emailSent: emailResult.sent }),
      ipAddress: req.ip || undefined,
    });

    res.json({ success: true, emailSent: emailResult.sent });
  } catch (error) {
    console.error("Error rejecting registration:", error);
    res.status(500).json({ error: "Gagal menolak pengajuan registrasi." });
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

    const migratingFromLegacyIdentity = Boolean(
      (!knownKeys || !knownKeys.includes("academic-periods")) &&
      Object.values(parsed).some((list) => Array.isArray(list) && list.includes("identity"))
    );

    permissions = {};
    for (const [role, value] of Object.entries(parsed)) {
      const normalizedList = Array.isArray(value)
        ? value.map((k) => (migratingFromLegacyIdentity && k === "identity" ? "academic-periods" : k))
        : value;
      permissions[role] = sanitizeMenuList(normalizedList);
    }

    let roleConfigChanged = migratingFromLegacyIdentity;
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
        // One-time rollout for Decision #7: grant supervision keys to Kamad/Wakamad when introducing 'guru-wali'
        if (!knownSet.has("guru-wali") && (role === "kepala_madrasah" || role === "wakil_kepala")) {
          for (const supKey of ["wali-kelas", "guru-piket", "bimbingan-konseling", "kesiswaan-bk", "guru-wali"]) {
            if (!permissions[role].includes(supKey)) {
              permissions[role].push(supKey);
              roleConfigChanged = true;
            }
          }
        }
      }
    }
    for (const mr of allMaster) {
      if (!Array.isArray(permissions[mr.slug])) {
        permissions[mr.slug] = mr.isStaffRole ? [...DEFAULT_CUSTOM_ROLE_MENUS] : ["overview", "calendar"];
        roleConfigChanged = true;
      } else if (mr.isStaffRole && knownKeys && !knownKeys.includes("presensi-kegiatan")) {
        if (!permissions[mr.slug].includes("presensi-kegiatan")) {
          permissions[mr.slug].push("presensi-kegiatan");
          roleConfigChanged = true;
        }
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
            const migrated = value.map((k) => (k === "identity" ? "academic-periods" : k));
            userPermissions[uid] = sanitizeMenuList(migrated);
          }
        }
      }
    } catch {}
  }

  return { permissions, userPermissions };
}

export async function resolveAllowedMenusForUser(userId: string, role: string) {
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
      const [emp] = await db.select({ id: employees.id }).from(employees).where(eq(employees.userId, userId)).limit(1);
      const [petugas] = await db
        .select({ id: komitePetugasAkses.id })
        .from(komitePetugasAkses)
        .where(
          and(
            emp
              ? or(eq(komitePetugasAkses.userId, userId), eq(komitePetugasAkses.employeeId, emp.id))
              : eq(komitePetugasAkses.userId, userId),
            eq(komitePetugasAkses.isActive, true)
          )
        )
        .limit(1);
      if (petugas) {
        allowedMenus.push("komite");
      } else if (emp) {
        const [cls] = await db.select({ id: classes.id }).from(classes).where(eq(classes.homeroomTeacherId, emp.id)).limit(1);
        if (cls) allowedMenus.push("komite");
      }
    } else if (!komiteOn && role !== "admin") {
      const idx = allowedMenus.indexOf("komite");
      if (idx >= 0) allowedMenus.splice(idx, 1);
    }
    if (userId) {
      const kbkAccess = await resolveKbkAccess(userId, role);
      const addMenu = (k: string) => {
        if (!allowedMenus.includes(k)) allowedMenus.push(k);
      };
      if (kbkAccess.isWaliKelas || kbkAccess.isAdmin || kbkAccess.isWakamadKesiswaan || kbkAccess.isKamad) {
        addMenu("wali-kelas");
      }
      if (kbkAccess.canOperatePiket) {
        addMenu("guru-piket");
      }
      if (kbkAccess.isGuruBk || kbkAccess.isPetugasPsikotes || kbkAccess.isPetugasPt || kbkAccess.isAdmin || kbkAccess.isKamad) {
        addMenu("bimbingan-konseling");
      }
      if (kbkAccess.isWakamadKesiswaan || kbkAccess.isKamad || kbkAccess.isAdmin || kbkAccess.isPetugasKesiswaan || kbkAccess.isGuruBk) {
        addMenu("kesiswaan-bk");
      }
      const gwAccess = await resolveGuruWaliAccess(userId, role);
      if (gwAccess.userRole === "guru_wali" || gwAccess.canManagePenugasan || gwAccess.isGuruBk) {
        addMenu("guru-wali");
      }
      // Khusus role aktif wali_kelas: sembunyikan menu Pengolahan Ijazah jika bukan wali kelas XII
      if (role === "wali_kelas") {
        const ijazahIdx = allowedMenus.indexOf("ijazah");
        if (ijazahIdx >= 0) {
          const [empRow] = await db
            .select({ id: employees.id })
            .from(employees)
            .where(eq(employees.userId, userId))
            .limit(1);
          const homeroomRows = empRow
            ? await db
                .select({ name: classes.name })
                .from(classes)
                .where(eq(classes.homeroomTeacherId, empRow.id))
            : [];
          const hasGrade12Homeroom = homeroomRows.some((c) => isGrade12ClassName(c.name));
          if (!hasGrade12Homeroom) {
            allowedMenus.splice(ijazahIdx, 1);
          }
        }
      }
    }
  } catch { /* table might not be migrated yet in early boot */ }

  return { allowedMenus, hasUserOverride, role };
}

export function requireAnyMenuPermission(menuKeys: string[]) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const authUser = req.authUser;
      if (!authUser) {
        return res.status(401).json({ error: "Unauthorized. Silakan login terlebih dahulu." });
      }
      if (authUser.role === "admin") {
        return next();
      }
      const { allowedMenus } = await resolveAllowedMenusForUser(authUser.id, authUser.role);
      const hasAccess = menuKeys.some((key) => allowedMenus.includes(key));
      if (!hasAccess) {
        return res.status(403).json({ error: "Anda tidak memiliki hak akses untuk mengelola menu ini." });
      }
      return next();
    } catch (error) {
      console.error("Error verifying menu permission:", error);
      return res.status(500).json({ error: "Gagal memverifikasi hak akses menu." });
    }
  };
}

export function requireMenuPermission(menuKey: string) {
  return requireAnyMenuPermission([menuKey]);
}

export async function getMyMenuPermissionsHandler(req: Request, res: Response) {
  try {
    if (!req.authUser) {
      return res.status(401).json({ error: "Tidak terautentikasi" });
    }

    const result = await resolveAllowedMenusForUser(req.authUser.id, req.authUser.role);
    res.json(result);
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

    const [targetUser] = await db
      .select({ id: user.id, role: user.role })
      .from(user)
      .where(eq(user.id, targetUserId))
      .limit(1);
    if (!targetUser) {
      return res.status(404).json({ error: "Pengguna tidak ditemukan" });
    }
    const escalationError = assertCanManageTargetUser(
      req.authUser?.role,
      targetUser.role,
      "mengubah hak akses Super Admin"
    );
    if (escalationError) {
      return res.status(403).json({ error: escalationError });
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
  if (req.authUser?.id === targetId) {
    return res.status(400).json({ error: "Tidak dapat menghapus akun Anda sendiri." });
  }

  try {
    const [targetUser] = await db
      .select({ id: user.id, role: user.role, email: user.email, name: user.name })
      .from(user)
      .where(eq(user.id, targetId))
      .limit(1);
    if (!targetUser) {
      return res.status(404).json({ error: "Pengguna tidak ditemukan." });
    }
    const escalationError = assertCanManageTargetUser(
      req.authUser?.role,
      targetUser.role,
      "menghapus akun Super Admin"
    );
    if (escalationError) {
      return res.status(403).json({ error: escalationError });
    }

    // 0. Preserve all employee-owned data (LKH entries/agendas/tasks/schedules/notes/templates/preferences,
    // Komite/KBK officer assignments, PPDB examiner mappings) before deleting the user account
    await detachEmployeeOwnershipBeforeUserDelete(db, targetId);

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

    if (req.authUser) {
      await logAuditEvent({
        userId: req.authUser.id,
        action: "delete_user",
        targetType: "user",
        targetId,
        details: JSON.stringify({ email: targetUser.email, role: targetUser.role }),
        ipAddress: req.ip || undefined,
      });
    }

    res.json({ success: true });
  } catch (error: any) {
    console.error("Error deleting user:", error);
    res.status(500).json({ error: "Gagal menghapus pengguna karena masalah database. Detail: " + error.message });
  }
}

// ─── Staff-Accessible User Management CRUD (with Anti-Privilege-Escalation) ───

export async function listUsersHandler(req: Request, res: Response) {
  try {
    const rawLimit = parseInt(String(req.query.limit || "20"), 10);
    const rawOffset = parseInt(String(req.query.offset || "0"), 10);
    const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 1), 200) : 20;
    const offset = Number.isFinite(rawOffset) ? Math.max(rawOffset, 0) : 0;

    const searchValue = typeof req.query.searchValue === "string" ? req.query.searchValue.trim() : "";
    const searchField = typeof req.query.searchField === "string" ? req.query.searchField : "name";
    const filterField = typeof req.query.filterField === "string" ? req.query.filterField : "";
    const filterValue = typeof req.query.filterValue === "string" ? req.query.filterValue.trim() : "";
    const sortBy = typeof req.query.sortBy === "string" ? req.query.sortBy : "createdAt";
    const sortDirection = req.query.sortDirection === "asc" ? "asc" : "desc";

    const conditions: any[] = [];
    if (searchValue) {
      const pattern = `%${searchValue}%`;
      if (searchField === "email") {
        conditions.push(ilike(user.email, pattern));
      } else {
        conditions.push(or(ilike(user.name, pattern), ilike(user.email, pattern)));
      }
    }

    if (filterField && filterValue) {
      if (filterField === "role") {
        conditions.push(eq(user.role, filterValue));
      } else if (filterField === "approvalStatus") {
        conditions.push(eq(user.approvalStatus, filterValue));
      }
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const sortColumn =
      sortBy === "name"
        ? user.name
        : sortBy === "email"
          ? user.email
          : sortBy === "role"
            ? user.role
            : user.createdAt;
    const orderExpr = sortDirection === "asc" ? asc(sortColumn) : desc(sortColumn);

    const [{ count: totalRaw }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(user)
      .where(whereClause);

    const rows = await db
      .select({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        approvalStatus: user.approvalStatus,
        image: user.image,
        banned: user.banned,
        banReason: user.banReason,
        banExpires: user.banExpires,
        emailVerified: user.emailVerified,
        createdAt: user.createdAt,
      })
      .from(user)
      .where(whereClause)
      .orderBy(orderExpr)
      .limit(limit)
      .offset(offset);

    res.json({ users: rows, total: totalRaw || 0 });
  } catch (error) {
    console.error("Error listing users:", error);
    res.status(500).json({ error: "Gagal mengambil daftar pengguna." });
  }
}

export async function createUserHandler(req: Request, res: Response) {
  try {
    const rawEmail = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const rawPassword = typeof req.body?.password === "string" ? req.body.password : "";
    const rawName = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const rawRole = typeof req.body?.role === "string" ? req.body.role.trim() : "guru";

    if (!rawEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
      return res.status(400).json({ error: "Format email tidak valid." });
    }
    if (!rawName) {
      return res.status(400).json({ error: "Nama lengkap wajib diisi." });
    }
    if (!rawRole || rawRole === "student") {
      return res.status(400).json({ error: "Role tidak valid." });
    }
    if (rawRole === "admin" && req.authUser?.role !== "admin") {
      return res.status(403).json({
        error: "Akses ditolak: Hanya Super Admin yang dapat membuat akun Super Admin.",
      });
    }

    const roleMap = await getMasterRolesMap();
    if (!roleMap.has(rawRole)) {
      return res.status(400).json({ error: `Role "${rawRole}" tidak ditemukan.` });
    }

    const ctx = await auth.$context;
    const minLen = ctx.password.config.minPasswordLength ?? 8;
    const maxLen = ctx.password.config.maxPasswordLength ?? 128;
    if (rawPassword.length < minLen) {
      return res.status(400).json({ error: `Password minimal ${minLen} karakter.` });
    }
    if (rawPassword.length > maxLen) {
      return res.status(400).json({ error: `Password maksimal ${maxLen} karakter.` });
    }

    const [existing] = await db
      .select({ id: user.id })
      .from(user)
      .where(ilike(user.email, rawEmail))
      .limit(1);
    if (existing) {
      return res.status(409).json({ error: "Email sudah terdaftar. Gunakan email lain." });
    }

    const createdUser = await ctx.internalAdapter.createUser({
      email: rawEmail,
      name: rawName,
      role: rawRole,
      emailVerified: false,
      approvalStatus: "approved",
    } as any);

    if (!createdUser?.id) {
      return res.status(500).json({ error: "Gagal membuat pengguna baru." });
    }

    const hashedPassword = await ctx.password.hash(rawPassword);
    await ctx.internalAdapter.linkAccount({
      accountId: createdUser.id,
      providerId: "credential",
      password: hashedPassword,
      userId: createdUser.id,
    });

    await db
      .update(user)
      .set({ role: rawRole, approvalStatus: "approved", updatedAt: new Date() })
      .where(eq(user.id, createdUser.id));

    if (req.authUser) {
      await logAuditEvent({
        userId: req.authUser.id,
        action: "create_user",
        targetType: "user",
        targetId: createdUser.id,
        details: JSON.stringify({ email: rawEmail, name: rawName, role: rawRole }),
        ipAddress: req.ip || undefined,
      });
    }

    res.status(201).json({
      user: {
        id: createdUser.id,
        name: rawName,
        email: rawEmail,
        role: rawRole,
        approvalStatus: "approved",
        emailVerified: Boolean(createdUser.emailVerified),
        createdAt: createdUser.createdAt,
      },
    });
  } catch (error: any) {
    console.error("Error creating user:", error);
    res.status(500).json({ error: error?.message || "Gagal membuat akun pengguna." });
  }
}

export async function setUserPasswordHandler(req: Request, res: Response) {
  try {
    const targetUserId = req.params.id;
    const newPassword = typeof req.body?.newPassword === "string" ? req.body.newPassword : "";
    if (!targetUserId) {
      return res.status(400).json({ error: "User ID wajib diisi." });
    }

    const [targetUser] = await db
      .select({ id: user.id, role: user.role, email: user.email })
      .from(user)
      .where(eq(user.id, targetUserId))
      .limit(1);
    if (!targetUser) {
      return res.status(404).json({ error: "Pengguna tidak ditemukan." });
    }

    const escalationError = assertCanManageTargetUser(
      req.authUser?.role,
      targetUser.role,
      "mengubah password akun Super Admin"
    );
    if (escalationError) {
      return res.status(403).json({ error: escalationError });
    }

    const ctx = await auth.$context;
    const minLen = ctx.password.config.minPasswordLength ?? 8;
    const maxLen = ctx.password.config.maxPasswordLength ?? 128;
    if (newPassword.length < minLen) {
      return res.status(400).json({ error: `Password minimal ${minLen} karakter.` });
    }
    if (newPassword.length > maxLen) {
      return res.status(400).json({ error: `Password maksimal ${maxLen} karakter.` });
    }

    const hashedPassword = await ctx.password.hash(newPassword);
    const [credAccount] = await db
      .select({ id: account.id })
      .from(account)
      .where(and(eq(account.userId, targetUserId), eq(account.providerId, "credential")))
      .limit(1);

    if (credAccount) {
      await ctx.internalAdapter.updatePassword(targetUserId, hashedPassword);
    } else {
      await ctx.internalAdapter.linkAccount({
        accountId: targetUserId,
        providerId: "credential",
        password: hashedPassword,
        userId: targetUserId,
      });
    }

    if (req.authUser) {
      await logAuditEvent({
        userId: req.authUser.id,
        action: "set_user_password",
        targetType: "user",
        targetId: targetUserId,
        details: JSON.stringify({ email: targetUser.email }),
        ipAddress: req.ip || undefined,
      });
    }

    res.json({ success: true, status: true });
  } catch (error: any) {
    console.error("Error setting user password:", error);
    res.status(500).json({ error: error?.message || "Gagal mereset password pengguna." });
  }
}

export async function banUserHandler(req: Request, res: Response) {
  try {
    const targetUserId = req.params.id;
    if (!targetUserId) {
      return res.status(400).json({ error: "User ID wajib diisi." });
    }
    if (req.authUser?.id === targetUserId) {
      return res.status(400).json({ error: "Tidak dapat memblokir akun Anda sendiri." });
    }

    const [targetUser] = await db
      .select({ id: user.id, role: user.role, email: user.email })
      .from(user)
      .where(eq(user.id, targetUserId))
      .limit(1);
    if (!targetUser) {
      return res.status(404).json({ error: "Pengguna tidak ditemukan." });
    }

    const escalationError = assertCanManageTargetUser(
      req.authUser?.role,
      targetUser.role,
      "memblokir akun Super Admin"
    );
    if (escalationError) {
      return res.status(403).json({ error: escalationError });
    }

    const banReason =
      typeof req.body?.banReason === "string" && req.body.banReason.trim()
        ? req.body.banReason.trim()
        : "Pelanggaran aturan";
    const expiresSec = Number(req.body?.banExpiresIn);
    const banExpires =
      Number.isFinite(expiresSec) && expiresSec > 0
        ? new Date(Date.now() + expiresSec * 1000)
        : null;

    await db
      .update(user)
      .set({ banned: true, banReason, banExpires, updatedAt: new Date() })
      .where(eq(user.id, targetUserId));

    await db.delete(session).where(eq(session.userId, targetUserId));

    if (req.authUser) {
      await logAuditEvent({
        userId: req.authUser.id,
        action: "ban_user",
        targetType: "user",
        targetId: targetUserId,
        details: JSON.stringify({ banReason, banExpires }),
        ipAddress: req.ip || undefined,
      });
    }

    res.json({ success: true });
  } catch (error) {
    console.error("Error banning user:", error);
    res.status(500).json({ error: "Gagal memblokir pengguna." });
  }
}

export async function unbanUserHandler(req: Request, res: Response) {
  try {
    const targetUserId = req.params.id;
    if (!targetUserId) {
      return res.status(400).json({ error: "User ID wajib diisi." });
    }

    const [targetUser] = await db
      .select({ id: user.id, role: user.role })
      .from(user)
      .where(eq(user.id, targetUserId))
      .limit(1);
    if (!targetUser) {
      return res.status(404).json({ error: "Pengguna tidak ditemukan." });
    }

    const escalationError = assertCanManageTargetUser(
      req.authUser?.role,
      targetUser.role,
      "membuka blokir akun Super Admin"
    );
    if (escalationError) {
      return res.status(403).json({ error: escalationError });
    }

    await db
      .update(user)
      .set({ banned: false, banReason: null, banExpires: null, updatedAt: new Date() })
      .where(eq(user.id, targetUserId));

    if (req.authUser) {
      await logAuditEvent({
        userId: req.authUser.id,
        action: "unban_user",
        targetType: "user",
        targetId: targetUserId,
        ipAddress: req.ip || undefined,
      });
    }

    res.json({ success: true });
  } catch (error) {
    console.error("Error unbanning user:", error);
    res.status(500).json({ error: "Gagal membuka blokir pengguna." });
  }
}

export async function listUserSessionsHandler(req: Request, res: Response) {
  try {
    const targetUserId = req.params.id;
    if (!targetUserId) {
      return res.status(400).json({ error: "User ID wajib diisi." });
    }

    const [targetUser] = await db
      .select({ id: user.id, role: user.role })
      .from(user)
      .where(eq(user.id, targetUserId))
      .limit(1);
    if (!targetUser) {
      return res.status(404).json({ error: "Pengguna tidak ditemukan." });
    }

    const escalationError = assertCanManageTargetUser(
      req.authUser?.role,
      targetUser.role,
      "melihat sesi aktif Super Admin"
    );
    if (escalationError) {
      return res.status(403).json({ error: escalationError });
    }

    const rows = await db
      .select({
        id: session.id,
        userId: session.userId,
        expiresAt: session.expiresAt,
        createdAt: session.createdAt,
        updatedAt: session.updatedAt,
        ipAddress: session.ipAddress,
        userAgent: session.userAgent,
      })
      .from(session)
      .where(eq(session.userId, targetUserId))
      .orderBy(desc(session.createdAt));

    res.json({ sessions: rows });
  } catch (error) {
    console.error("Error listing user sessions:", error);
    res.status(500).json({ error: "Gagal memuat daftar sesi pengguna." });
  }
}

export async function revokeSessionByIdHandler(req: Request, res: Response) {
  try {
    const sessionId = req.params.sessionId;
    if (!sessionId) {
      return res.status(400).json({ error: "Session ID wajib diisi." });
    }

    const [targetSession] = await db
      .select({ id: session.id, userId: session.userId })
      .from(session)
      .where(eq(session.id, sessionId))
      .limit(1);
    if (!targetSession) {
      return res.status(404).json({ error: "Sesi tidak ditemukan." });
    }

    const [owner] = await db
      .select({ role: user.role })
      .from(user)
      .where(eq(user.id, targetSession.userId))
      .limit(1);

    const escalationError = assertCanManageTargetUser(
      req.authUser?.role,
      owner?.role,
      "mencabut sesi akun Super Admin"
    );
    if (escalationError) {
      return res.status(403).json({ error: escalationError });
    }

    await db.delete(session).where(eq(session.id, sessionId));

    if (req.authUser) {
      await logAuditEvent({
        userId: req.authUser.id,
        action: "revoke_session",
        targetType: "session",
        targetId: sessionId,
        details: JSON.stringify({ targetUserId: targetSession.userId }),
        ipAddress: req.ip || undefined,
      });
    }

    res.json({ success: true });
  } catch (error) {
    console.error("Error revoking session:", error);
    res.status(500).json({ error: "Gagal mencabut sesi." });
  }
}

export async function revokeAllUserSessionsHandler(req: Request, res: Response) {
  try {
    const targetUserId = req.params.id;
    if (!targetUserId) {
      return res.status(400).json({ error: "User ID wajib diisi." });
    }

    const [targetUser] = await db
      .select({ id: user.id, role: user.role })
      .from(user)
      .where(eq(user.id, targetUserId))
      .limit(1);
    if (!targetUser) {
      return res.status(404).json({ error: "Pengguna tidak ditemukan." });
    }

    const escalationError = assertCanManageTargetUser(
      req.authUser?.role,
      targetUser.role,
      "mencabut semua sesi akun Super Admin"
    );
    if (escalationError) {
      return res.status(403).json({ error: escalationError });
    }

    await db.delete(session).where(eq(session.userId, targetUserId));

    if (req.authUser) {
      await logAuditEvent({
        userId: req.authUser.id,
        action: "revoke_all_sessions",
        targetType: "user",
        targetId: targetUserId,
        ipAddress: req.ip || undefined,
      });
    }

    res.json({ success: true });
  } catch (error) {
    console.error("Error revoking all user sessions:", error);
    res.status(500).json({ error: "Gagal mencabut semua sesi pengguna." });
  }
}

// ─── User Menu Usage Tracking (untuk menu pintas dinamis berdasarkan frekuensi) ───

export async function getMyMenuUsageHandler(req: Request, res: Response) {
  try {
    const userId = req.authUser?.id;
    if (!userId) {
      return res.status(401).json({ error: "Unauthorized" });
    }
    const rows = await db
      .select({
        menuKey: userMenuUsage.menuKey,
        hitCount: userMenuUsage.hitCount,
        lastUsedAt: userMenuUsage.lastUsedAt,
      })
      .from(userMenuUsage)
      .where(eq(userMenuUsage.userId, userId))
      .orderBy(desc(userMenuUsage.hitCount), desc(userMenuUsage.lastUsedAt));

    res.json({ items: rows });
  } catch (error) {
    console.error("Error fetching user menu usage:", error);
    res.status(500).json({ error: "Gagal memuat statistik menu pintas" });
  }
}

export async function trackMyMenuUsageHandler(req: Request, res: Response) {
  try {
    const userId = req.authUser?.id;
    if (!userId) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const rawMenuKey = typeof req.body?.menuKey === "string" ? req.body.menuKey.trim() : "";
    if (!rawMenuKey || rawMenuKey === "overview" || !ALL_MENU_KEYS.includes(rawMenuKey)) {
      return res.status(400).json({ error: "menuKey tidak valid" });
    }

    const [upserted] = await db
      .insert(userMenuUsage)
      .values({
        userId,
        menuKey: rawMenuKey,
        hitCount: 1,
        lastUsedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [userMenuUsage.userId, userMenuUsage.menuKey],
        set: {
          hitCount: sql`${userMenuUsage.hitCount} + 1`,
          lastUsedAt: new Date(),
        },
      })
      .returning({
        menuKey: userMenuUsage.menuKey,
        hitCount: userMenuUsage.hitCount,
        lastUsedAt: userMenuUsage.lastUsedAt,
      });

    res.json({ ok: true, item: upserted });
  } catch (error) {
    console.error("Error tracking user menu usage:", error);
    res.status(500).json({ error: "Gagal mencatat penggunaan menu" });
  }
}

