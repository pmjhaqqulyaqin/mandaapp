import { NextFunction, Request, Response } from "express";
import { and, eq } from "drizzle-orm";
import { db } from "../../db";
import {
  employees,
  gwPenugasanGuruWali,
  kbkAuditAksesSensitif,
} from "../../db/schema";

export interface GuruWaliAccessProfile {
  userId: string;
  userRole: string;
  employeeId: string | null;
  employeeName: string | null;
  clientIp: string | null;
  isAdmin: boolean;
  isOperator: boolean;
  isKamad: boolean;
  isWakamad: boolean;
  isGuruBk: boolean;
  isGuruWali: boolean;
  canManagePenugasan: boolean; // Admin, Operator, Kamad, Wakamad (Decision #4)
  canManageMasterKatalog: boolean; // Guru BK, Admin, Operator (Decision #5)
  canViewAllAggregates: boolean; // Admin, Kamad, Wakamad, Guru BK
  assignedStudentIds: string[];
}

export async function resolveGuruWaliAccess(
  userId: string,
  userRole: string,
  clientIp: string | null = null
): Promise<GuruWaliAccessProfile> {
  const [empRow] = await db
    .select({
      id: employees.id,
      name: employees.name,
      tugasTambahan: employees.tugasTambahan,
    })
    .from(employees)
    .where(eq(employees.userId, userId))
    .limit(1);

  const tugasArr = Array.isArray(empRow?.tugasTambahan) ? empRow.tugasTambahan : [];
  const activeAssignments = empRow
    ? await db
        .select({ studentId: gwPenugasanGuruWali.studentId })
        .from(gwPenugasanGuruWali)
        .where(and(eq(gwPenugasanGuruWali.guruEmployeeId, empRow.id), eq(gwPenugasanGuruWali.status, "aktif")))
    : [];

  const assignedStudentIds = activeAssignments.map((a) => a.studentId);
  const isAdmin = userRole === "admin";
  const isOperator = userRole === "operator";
  const isKamad = userRole === "kepala_madrasah";
  const isWakamad = userRole === "wakil_kepala";
  const isGuruBk = userRole === "guru_bk";
  const isGuruWali =
    userRole === "guru_wali" || tugasArr.includes("guru_wali") || assignedStudentIds.length > 0;

  return {
    userId,
    userRole,
    employeeId: empRow?.id || null,
    employeeName: empRow?.name || null,
    clientIp,
    isAdmin,
    isOperator,
    isKamad,
    isWakamad,
    isGuruBk,
    isGuruWali,
    canManagePenugasan: isAdmin || isOperator || isKamad || isWakamad,
    canManageMasterKatalog: isGuruBk || isAdmin || isOperator,
    canViewAllAggregates: isAdmin || isKamad || isWakamad || isGuruBk,
    assignedStudentIds,
  };
}

export async function logGwAudit(
  access: { userId: string; userRole: string; clientIp: string | null },
  aksi: string,
  targetId?: string | null,
  studentId?: string | null,
  keterangan?: string
) {
  try {
    await db.insert(kbkAuditAksesSensitif).values({
      userId: access.userId,
      roleSaatAkses: access.userRole,
      modul: "guru_wali",
      aksi,
      targetId: targetId || null,
      studentId: studentId || null,
      ipAddress: access.clientIp || null,
      keterangan: keterangan || null,
    });
  } catch {
    // Non-blocking audit logger
  }
}

export class GwAccessError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 403) {
    super(message);
    this.statusCode = statusCode;
  }
}

/**
 * Guard: verifies access to an individual student's Guru Wali workspace.
 * - Admin / TU config personnel do NOT silently browse personal reflections unless reading coordination/reports;
 *   only the student's active Guru Wali, Kamad/Wakamad/BK for permitted coordination, or Admin for audit metadata passes.
 *   Note: For private Guru Wali journal & reflection reads/writes, restrict strictly to assigned Guru Wali + Kamad/Wakamad/BK supervision.
 */
export async function assertAssignedStudent(
  access: GuruWaliAccessProfile,
  studentId: string,
  options: { requireWriter?: boolean; allowSupervisorRead?: boolean } = {}
) {
  const { requireWriter = false, allowSupervisorRead = true } = options;
  const isAssigned = access.assignedStudentIds.includes(studentId);
  if (isAssigned) return;

  if (!requireWriter && allowSupervisorRead && (access.isKamad || access.isWakamad || access.isGuruBk)) {
    return;
  }

  await logGwAudit(
    access,
    "denied_scope_access",
    studentId,
    studentId,
    `Upaya akses tidak sah oleh ${access.userRole} (${access.userId})`
  );
  throw new GwAccessError(
    "Akses ditolak (HTTP 403): Siswa bukan murid dampingan Guru Wali Anda.",
    403
  );
}

export function attachGwAccess(
  req: Request,
  res: Response,
  next: NextFunction
) {
  resolveGuruWaliAccess(req.authUser!.id, req.authUser!.role, req.ip || null)
    .then((access) => {
      (req as any).gwAccess = access;
      next();
    })
    .catch((err) => res.status(500).json({ error: err?.message || "Gagal memverifikasi akses Guru Wali" }));
}

export function requirePenugasanManager(req: Request, res: Response, next: NextFunction) {
  const access: GuruWaliAccessProfile | undefined = (req as any).gwAccess;
  if (!access || !access.canManagePenugasan) {
    return res.status(403).json({ error: "Akses ditolak: hanya Admin, Operator, Kepala Madrasah, atau Wakamad." });
  }
  next();
}

export function requireMasterCatalogManager(req: Request, res: Response, next: NextFunction) {
  const access: GuruWaliAccessProfile | undefined = (req as any).gwAccess;
  if (!access || !access.canManageMasterKatalog) {
    return res.status(403).json({ error: "Akses ditolak: hanya Guru BK dan Admin/Operator yang dapat mengelola katalog PT, Jalur Seleksi, dan Beasiswa." });
  }
  next();
}
