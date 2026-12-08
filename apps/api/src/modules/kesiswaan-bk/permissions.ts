import { NextFunction, Request, Response } from "express";
import { and, eq } from "drizzle-orm";
import { db } from "../../db";
import { classes, employees, kbkBkBinaanKelas, kbkPengaturan, kbkPetugasAkses } from "../../db/schema";

export interface KbkAccessProfile {
  userId: string;
  userRole: string;
  employeeId: string | null;
  employeeName: string | null;
  isAdmin: boolean;
  isKamad: boolean;
  isWakamadKesiswaan: boolean;
  isGuruBk: boolean;
  isPetugasKesiswaan: boolean;
  isPetugasPsikotes: boolean;
  isPetugasPt: boolean;
  isWaliKelas: boolean;
  isGuru: boolean;
  ownedClassIds: string[];
  bkBinaanClassIds: string[];
  canViewDashboard: boolean;
  canKoreksiAbsensi: boolean;
  canManagePiket: boolean;
  canManagePerizinan: boolean;
  canManageDisiplin: boolean;
  canApproveSp: boolean;
  canViewBkSecret: boolean;
  canViewPsikotesRaw: boolean;
  canViewPsikotesSummary: boolean;
  canManagePt: boolean;
  canImportExcel: boolean;
  canManageSettings: boolean;
}

export async function resolveKbkAccess(userId: string, userRole: string): Promise<KbkAccessProfile> {
  const [cfg] = await db.select().from(kbkPengaturan).limit(1);
  const [empRow] = await db
    .select({ id: employees.id, name: employees.name })
    .from(employees)
    .where(eq(employees.userId, userId))
    .limit(1);

  const ownedClasses = empRow
    ? await db.select({ id: classes.id }).from(classes).where(eq(classes.homeroomTeacherId, empRow.id))
    : [];
  const ownedClassIds = ownedClasses.map((c) => c.id);

  const bkClasses = empRow
    ? await db.select({ classId: kbkBkBinaanKelas.classId }).from(kbkBkBinaanKelas).where(eq(kbkBkBinaanKelas.employeeId, empRow.id))
    : [];
  const bkBinaanClassIds = bkClasses.map((c) => c.classId);

  const [officer] = await db
    .select()
    .from(kbkPetugasAkses)
    .where(and(eq(kbkPetugasAkses.userId, userId), eq(kbkPetugasAkses.isActive, true)))
    .limit(1);

  const peran = officer?.peranKesiswaan || null;
  const isAdmin = userRole === "admin";
  const isKamad = userRole === "kepala_madrasah";
  const isWakamadKesiswaan = peran === "wakamad_kesiswaan" || userRole === "wakil_kepala";
  const isGuruBk = peran === "guru_bk";
  const isPetugasKesiswaan = peran === "petugas_kesiswaan";
  const isPetugasPsikotes = peran === "petugas_psikotes";
  const isPetugasPt = peran === "petugas_pt";
  const isWaliKelas = userRole === "wali_kelas" || ownedClassIds.length > 0;
  const isGuru = userRole === "guru" || Boolean(empRow);

  const izinkanWaliMinat = cfg ? cfg.izinkanWaliLihatMinatPsikotes : true;

  return {
    userId,
    userRole,
    employeeId: empRow?.id || officer?.employeeId || null,
    employeeName: empRow?.name || null,
    isAdmin,
    isKamad,
    isWakamadKesiswaan,
    isGuruBk,
    isPetugasKesiswaan,
    isPetugasPsikotes,
    isPetugasPt,
    isWaliKelas,
    isGuru,
    ownedClassIds,
    bkBinaanClassIds,
    canViewDashboard: true,
    canKoreksiAbsensi: isWaliKelas || isWakamadKesiswaan || isAdmin,
    canManagePiket: isWakamadKesiswaan || isPetugasKesiswaan || isAdmin,
    canManagePerizinan: isWakamadKesiswaan || isPetugasKesiswaan || isWaliKelas || isGuru || isAdmin,
    canManageDisiplin: isWakamadKesiswaan || isPetugasKesiswaan || isWaliKelas || isGuruBk || isGuru || isAdmin,
    canApproveSp: isWakamadKesiswaan || isKamad || isAdmin,
    // STRICT CONFIDENTIALITY: Only Guru BK can read/write private counseling & home visit clinical notes
    canViewBkSecret: isGuruBk,
    canViewPsikotesRaw: isGuruBk || isPetugasPsikotes,
    canViewPsikotesSummary: isGuruBk || isPetugasPsikotes || isWakamadKesiswaan || isPetugasPt || isKamad || isAdmin || (isWaliKelas && izinkanWaliMinat),
    canManagePt: isPetugasPt || isWakamadKesiswaan || isPetugasKesiswaan || isGuruBk || isAdmin,
    canImportExcel: isGuruBk || isPetugasPsikotes || isPetugasPt || isWakamadKesiswaan || isPetugasKesiswaan || isAdmin,
    canManageSettings: isWakamadKesiswaan || isKamad || isAdmin,
  };
}

export function requireKbkCap(cap: keyof KbkAccessProfile) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.authUser) {
        return res.status(401).json({ error: "Unauthorized" });
      }
      const access = await resolveKbkAccess(req.authUser.id, req.authUser.role);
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
