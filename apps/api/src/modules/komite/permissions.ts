import { NextFunction, Request, Response } from "express";
import { eq, and, or } from "drizzle-orm";
import { db } from "../../db";
import { employees, komitePengaturan, komitePetugasAkses } from "../../db/schema";
import { resolveActiveHomeroomClassesForEmployee } from "../academic-periods/enrollmentSync";

export interface KomiteAccessProfile {
  userId: string;
  userRole: string;
  employeeId: string | null;
  employeeName: string | null;
  signatureUrl: string | null;
  modulAktif: boolean;
  isAssignedOfficer: boolean;
  jabatanKomite: string | null; // bendahara_komite | kasir_komite | pengawas_komite
  isWaliKelas: boolean;
  isKamad: boolean;
  isWakamad: boolean;
  isAdmin: boolean;
  ownedClassIds: string[];
  hasGlobalScope: boolean;
  canViewKasBendahara: boolean;
  canManageBankQris: boolean;
  canViewDashboard: boolean;
  canManageTagihan: boolean;
  canKasir: boolean;
  canDiscount: boolean; // Kebijakan: hanya Bendahara / Kepala Madrasah
  canVerifyOnline: boolean;
  canConfirmSetoran: boolean;
  canArusKas: boolean;
  canKoreksi: boolean;
  canLaporan: boolean;
  canPengaturan: boolean;
  canToggleModul: boolean;
  canAssignPetugas: boolean;
  canWaliPay: boolean;
  canWaliSetor: boolean;
  canAccessWaliWorkspace: boolean;
  canExport: boolean;
}

/** Resolves effective Komite permissions for the authenticated user without inventing duplicate user tables. */
export async function resolveKomiteAccess(userId: string, userRole: string): Promise<KomiteAccessProfile> {
  const [cfgRow] = await db.select().from(komitePengaturan).limit(1);
  const modulAktif = cfgRow ? cfgRow.modulAktif : true;

  const [empRow] = await db
    .select({ id: employees.id, name: employees.name, signatureUrl: employees.signatureUrl })
    .from(employees)
    .where(eq(employees.userId, userId))
    .limit(1);

  const ownedClasses = empRow
    ? await resolveActiveHomeroomClassesForEmployee(empRow.id)
    : [];
  const ownedClassIds = ownedClasses.map((c) => c.id);

  const [officer] = await db
    .select()
    .from(komitePetugasAkses)
    .where(
      and(
        empRow
          ? or(eq(komitePetugasAkses.userId, userId), eq(komitePetugasAkses.employeeId, empRow.id))
          : eq(komitePetugasAkses.userId, userId),
        eq(komitePetugasAkses.isActive, true)
      )
    )
    .limit(1);

  const isAdmin = userRole === "admin";
  const isKamad = userRole === "kepala_madrasah";
  const isWakamad = userRole === "wakil_kepala";
  const isWaliKelas = userRole === "wali_kelas" || ownedClassIds.length > 0;
  const isAssignedOfficer = Boolean(officer);
  const jabatan = officer?.jabatanKomite || null;

  // Kebijakan bisnis: Diskon hanya boleh Bendahara Komite atau Kepala Madrasah (bukan kasir / wali / admin biasa)
  const allowDiscountByRole = isKamad || jabatan === "bendahara_komite";
  const canDiscount = Boolean(allowDiscountByRole && (officer?.canDiscount || jabatan === "bendahara_komite" || isKamad));

  const hasGlobalScope = Boolean(isAssignedOfficer || isKamad || isWakamad || isAdmin);
  const canViewKasBendahara = Boolean(jabatan === "bendahara_komite" || isKamad || isWakamad);
  const canManageBankQris = isAdmin;

  const canWaliPay = Boolean(isWaliKelas || jabatan === "bendahara_komite");
  const canWaliSetor = Boolean(isWaliKelas || jabatan === "bendahara_komite");
  const canConfirmSetoran = Boolean(officer?.canConfirmSetoran || jabatan === "bendahara_komite");

  return {
    userId,
    userRole,
    employeeId: empRow?.id || officer?.employeeId || null,
    employeeName: empRow?.name || null,
    signatureUrl: empRow?.signatureUrl || null,
    modulAktif,
    isAssignedOfficer,
    jabatanKomite: jabatan,
    isWaliKelas,
    isKamad,
    isWakamad,
    isAdmin,
    ownedClassIds,
    hasGlobalScope,
    canViewKasBendahara,
    canManageBankQris,
    canViewDashboard: Boolean(isAssignedOfficer || isKamad || isWakamad || isAdmin || isWaliKelas),
    canManageTagihan: Boolean(officer?.canManageTagihan || jabatan === "bendahara_komite"),
    canKasir: Boolean(officer?.canKasir || jabatan === "bendahara_komite" || jabatan === "kasir_komite"),
    canDiscount,
    canVerifyOnline: Boolean(officer?.canVerifyOnline || jabatan === "bendahara_komite" || jabatan === "kasir_komite"),
    canConfirmSetoran,
    canArusKas: Boolean(officer?.canArusKas || jabatan === "bendahara_komite"),
    canKoreksi: Boolean(officer?.canKoreksi || jabatan === "bendahara_komite"),
    canLaporan: Boolean(officer?.canLaporan || jabatan === "bendahara_komite" || isKamad || isWakamad || isWaliKelas),
    canPengaturan: Boolean(officer?.canPengaturan || jabatan === "bendahara_komite" || isAdmin || isKamad),
    canToggleModul: isAdmin,
    canAssignPetugas: isAdmin || jabatan === "bendahara_komite",
    canWaliPay,
    canWaliSetor,
    canAccessWaliWorkspace: Boolean(canWaliPay || canWaliSetor || canConfirmSetoran || hasGlobalScope),
    canExport: Boolean(jabatan === "bendahara_komite" || isKamad || officer?.canLaporan),
  };
}

export type KomiteCapability = keyof Pick<
  KomiteAccessProfile,
  | "hasGlobalScope"
  | "canViewKasBendahara"
  | "canManageBankQris"
  | "canViewDashboard"
  | "canManageTagihan"
  | "canKasir"
  | "canDiscount"
  | "canVerifyOnline"
  | "canConfirmSetoran"
  | "canArusKas"
  | "canKoreksi"
  | "canLaporan"
  | "canPengaturan"
  | "canToggleModul"
  | "canAssignPetugas"
  | "canWaliPay"
  | "canWaliSetor"
  | "canAccessWaliWorkspace"
  | "canExport"
>;

/** Middleware enforcing staff authentication, module activation, and specific Komite capability. */
export function requireKomiteCap(cap: KomiteCapability, opts?: { allowWhenDisabled?: boolean }) {
  return async (req: Request, res: Response, next: NextFunction) => {
    if (!req.authUser) {
      return res.status(401).json({ error: "Tidak terautentikasi." });
    }
    if (!req.authUser.role || req.authUser.role === "orang_tua") {
      return res.status(403).json({ error: "Akses modul Komite hanya untuk staf madrasah." });
    }

    const access = await resolveKomiteAccess(req.authUser.id, req.authUser.role);
    if (!access.modulAktif && !opts?.allowWhenDisabled && !access.isAdmin) {
      return res.status(403).json({ error: "Modul Komite sedang dinonaktifkan oleh Administrator." });
    }

    if (!access[cap]) {
      return res.status(403).json({ error: "Anda tidak memiliki kewenangan Komite untuk tindakan ini." });
    }

    (req as any).komiteAccess = access;
    return next();
  };
}
