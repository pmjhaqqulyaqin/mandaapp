import { NextFunction, Request, Response } from "express";
import { and, eq, or } from "drizzle-orm";
import { db } from "../../db";
import {
  employees,
  kbkBkBinaanKelas,
  kbkPengaturan,
  kbkPetugasAkses,
  kbkPiketJadwal,
} from "../../db/schema";
import { witaDayOfWeek } from "./helpers";
import { resolveActiveHomeroomClassesForEmployee } from "../academic-periods/enrollmentSync";

export interface KbkAccessProfile {
  userId: string;
  userRole: string;
  employeeId: string | null;
  employeeName: string | null;
  clientIp: string | null;
  isAdmin: boolean;
  isKamad: boolean;
  isWakamadKesiswaan: boolean;
  isGuruBk: boolean;
  isGuruPiket: boolean;
  isPetugasKesiswaan: boolean;
  isPetugasPsikotes: boolean;
  isPetugasPt: boolean;
  isWaliKelas: boolean;
  isGuru: boolean;
  isScheduledPiketToday: boolean;
  ownedClassIds: string[];
  bkBinaanClassIds: string[];
  peranList: string[];
  canViewDashboard: boolean;
  canKoreksiAbsensi: boolean;
  canApproveKoreksiAbsensi: boolean;
  canManagePiket: boolean;
  canOperatePiket: boolean;
  canManagePerizinan: boolean;
  canManageDisiplin: boolean;
  canProposeSp: boolean;
  canIssueSpByBk: boolean;
  canSignSpKamad: boolean;
  canApproveSp: boolean;
  canViewBkSecret: boolean;
  canViewPsikotesRaw: boolean;
  canViewPsikotesSummary: boolean;
  canManagePt: boolean;
  canImportExcel: boolean;
  canManageSettings: boolean;
  canViewAuditSensitif: boolean;
}

export async function resolveKbkAccess(
  userId: string,
  userRole: string,
  clientIp: string | null = null
): Promise<KbkAccessProfile> {
  const [cfg] = await db.select().from(kbkPengaturan).limit(1);
  const [empRow] = await db
    .select({ id: employees.id, name: employees.name, type: employees.type, tugasTambahan: employees.tugasTambahan })
    .from(employees)
    .where(eq(employees.userId, userId))
    .limit(1);

  const ownedClasses = empRow
    ? await resolveActiveHomeroomClassesForEmployee(empRow.id)
    : [];
  const ownedClassIds = ownedClasses.map((c) => c.id);

  const bkClasses = empRow
    ? await db
        .select({ classId: kbkBkBinaanKelas.classId })
        .from(kbkBkBinaanKelas)
        .where(eq(kbkBkBinaanKelas.employeeId, empRow.id))
    : [];
  const bkBinaanClassIds = bkClasses.map((c) => c.classId);

  const officerRows = await db
    .select()
    .from(kbkPetugasAkses)
    .where(
      and(
        empRow
          ? or(eq(kbkPetugasAkses.userId, userId), eq(kbkPetugasAkses.employeeId, empRow.id))
          : eq(kbkPetugasAkses.userId, userId),
        eq(kbkPetugasAkses.isActive, true)
      )
    );

  const peranList = officerRows.map((o) => o.peranKesiswaan);
  const peranSet = new Set(peranList);

  const todayDow = witaDayOfWeek();
  const scheduledPiketRows =
    empRow && todayDow >= 1 && todayDow <= 6
      ? await db
          .select({ id: kbkPiketJadwal.id })
          .from(kbkPiketJadwal)
          .where(
            and(
              eq(kbkPiketJadwal.employeeId, empRow.id),
              eq(kbkPiketJadwal.hariKe, todayDow),
              eq(kbkPiketJadwal.isActive, true)
            )
          )
      : [];
  const isScheduledPiketToday = scheduledPiketRows.length > 0;

  const isAdmin = userRole === "admin";
  const isKamad = userRole === "kepala_madrasah";
  const isWakamadKesiswaan = peranSet.has("wakamad_kesiswaan") || userRole === "wakil_kepala";
  const isGuruBk = peranSet.has("guru_bk") || userRole === "guru_bk";
  const isPetugasKesiswaan = peranSet.has("petugas_kesiswaan");
  const isPetugasPsikotes = peranSet.has("petugas_psikotes");
  const isPetugasPt = peranSet.has("petugas_pt");
  const isWaliKelas = userRole === "wali_kelas" || ownedClassIds.length > 0;
  const isGuru =
    userRole === "guru" ||
    isWaliKelas ||
    isGuruBk ||
    userRole === "guru_wali" ||
    empRow?.type === "Guru";
  const isGuruPiket = peranSet.has("guru_piket") || isScheduledPiketToday || userRole === "guru_piket";

  const izinkanWaliMinat = cfg ? cfg.izinkanWaliLihatMinatPsikotes : true;

  return {
    userId,
    userRole,
    employeeId: empRow?.id || officerRows[0]?.employeeId || null,
    employeeName: empRow?.name || null,
    clientIp,
    isAdmin,
    isKamad,
    isWakamadKesiswaan,
    isGuruBk,
    isGuruPiket,
    isPetugasKesiswaan,
    isPetugasPsikotes,
    isPetugasPt,
    isWaliKelas,
    isGuru,
    isScheduledPiketToday,
    ownedClassIds,
    bkBinaanClassIds,
    peranList,
    canViewDashboard: true,
    canKoreksiAbsensi: isWaliKelas || isWakamadKesiswaan || isAdmin,
    // Decision #6: > H+3 requires Wakamad or Guru BK (plus Kamad/Admin) approval
    canApproveKoreksiAbsensi: isWakamadKesiswaan || isGuruBk || isKamad || isAdmin,
    canManagePiket: isWakamadKesiswaan || isPetugasKesiswaan || isAdmin,
    canOperatePiket: isGuruPiket || isWakamadKesiswaan || isPetugasKesiswaan || isAdmin,
    canManagePerizinan: isWakamadKesiswaan || isPetugasKesiswaan || isGuruPiket || isWaliKelas || isGuru || isAdmin,
    canManageDisiplin: isWakamadKesiswaan || isPetugasKesiswaan || isGuruPiket || isWaliKelas || isGuru || isAdmin,
    // Berjenjang: Wali Kelas mengusulkan, Guru BK menyetujui/menerbitkan langsung, Kamad menandatangani, Wakamad cukup memantau
    canProposeSp: isWaliKelas || isGuruBk || isAdmin,
    canIssueSpByBk: isGuruBk || isAdmin,
    // Penandatangan SP oleh Kepala Madrasah (Admin fallback for admin maintenance)
    canSignSpKamad: isKamad || isAdmin,
    canApproveSp: isKamad || isAdmin,
    // STRICT CONFIDENTIALITY: Only Guru BK can read/write private counseling & home visit notes
    canViewBkSecret: isGuruBk,
    canViewPsikotesRaw: isGuruBk || isPetugasPsikotes,
    // Decision #10: Psikotes & Minat summary strictly for BK & Wali Kelas (+ Kamad/Admin/Petugas)
    canViewPsikotesSummary:
      isGuruBk ||
      isPetugasPsikotes ||
      isKamad ||
      isAdmin ||
      (isWaliKelas && izinkanWaliMinat),
    canManagePt: isPetugasPt || isGuruBk || isWakamadKesiswaan || isPetugasKesiswaan || isAdmin,
    canImportExcel: isGuruBk || isPetugasPsikotes || isPetugasPt || isWakamadKesiswaan || isPetugasKesiswaan || isAdmin,
    canManageSettings: isWakamadKesiswaan || isKamad || isAdmin,
    canViewAuditSensitif: isAdmin || isKamad,
  };
}

export function requireKbkCap(cap: keyof KbkAccessProfile) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.authUser) {
        return res.status(401).json({ error: "Unauthorized" });
      }
      const access = await resolveKbkAccess(req.authUser.id, req.authUser.role, req.ip || null);
      (req as any).kbkAccess = access;
      if (!access[cap]) {
        return res.status(403).json({
          error: "Akses ditolak: peran Anda tidak memiliki izin untuk fitur atau data sensitif ini.",
        });
      }
      next();
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || "Gagal memverifikasi hak akses Kesiswaan & BK" });
    }
  };
}
