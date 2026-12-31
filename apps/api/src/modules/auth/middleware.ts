import { Request, Response, NextFunction } from 'express';
import { auth } from './index';
import { fromNodeHeaders } from 'better-auth/node';
import { db } from '../../db';
import { user as userTable } from '../../db/schema';
import { eq } from 'drizzle-orm';

// Extend Express Request to carry authenticated user info
declare global {
  namespace Express {
    interface Request {
      authUser?: {
        id: string;
        role: string;
        approvalStatus: string;
        email: string;
        name: string;
      };
    }
  }
}

export type UserRole =
  | 'admin'
  | 'kepala_madrasah'
  | 'wakil_kepala'
  | 'kepala_unit'
  | 'wali_kelas'
  | 'pembina_ekstra'
  | 'guru'
  | 'guru_bk'
  | 'guru_wali'
  | 'kepala_tu'
  | 'pegawai_tu'
  | 'operator'
  | 'orang_tua'
  | (string & {});

/**
 * Authentication middleware — verifies session via better-auth
 * and reads live user.role, approvalStatus & banned directly from PostgreSQL.
 */
export function requireAuth(allowedRoles?: UserRole[]) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const session = await auth.api.getSession({
        headers: fromNodeHeaders(req.headers),
      });

      if (!session?.user) {
        return res.status(401).json({ error: 'Unauthorized. Silakan login terlebih dahulu.' });
      }

      const sessionUser = session.user as any;

      // Always read live role, approvalStatus & ban status from DB so Role Switcher, Data Pegawai sync & Approval take effect immediately
      const [dbUser] = await db
        .select({
          role: userTable.role,
          approvalStatus: userTable.approvalStatus,
          banned: userTable.banned,
          name: userTable.name,
          email: userTable.email,
        })
        .from(userTable)
        .where(eq(userTable.id, sessionUser.id))
        .limit(1);

      if (!dbUser) {
        return res.status(401).json({ error: 'Akun pengguna tidak ditemukan. Silakan login ulang.' });
      }

      const role = dbUser.role || '';
      const approvalStatus = dbUser.approvalStatus || (role ? 'approved' : 'pending');
      const isBanned = Boolean(dbUser.banned ?? sessionUser.banned);

      // Check if user is banned
      if (isBanned) {
        return res.status(403).json({ error: 'Akun Anda telah diblokir.' });
      }

      // Role-based access check (also blocks unapproved non-parent users from protected endpoints)
      if (allowedRoles && allowedRoles.length > 0) {
        if (role !== 'orang_tua' && approvalStatus !== 'approved') {
          return res.status(403).json({ error: 'Akun Anda menunggu persetujuan Admin.' });
        }
        if (!allowedRoles.includes(role as UserRole)) {
          return res.status(403).json({ error: 'Anda tidak memiliki akses ke resource ini.' });
        }
      }

      // Attach user info to request
      req.authUser = {
        id: sessionUser.id,
        role,
        approvalStatus,
        email: dbUser.email || sessionUser.email,
        name: dbUser.name || sessionUser.name,
      };

      next();
    } catch (error) {
      console.error('[AUTH MIDDLEWARE] Session verification failed:', error);
      return res.status(401).json({ error: 'Session tidak valid. Silakan login ulang.' });
    }
  };
}

/**
 * Shortcut: require admin role only
 */
export const requireAdmin = requireAuth(['admin']);

/**
 * Shortcut: shared leadership roles allowed to manage school-wide sub-features in shared modules
 */
export const ADMIN_AND_LEADERSHIP_ROLES: UserRole[] = [
  'admin',
  'kepala_madrasah',
  'wakil_kepala',
];

export const requireAdminOrLeadership = requireAuth(ADMIN_AND_LEADERSHIP_ROLES);

export function isAdminOrLeadershipRole(role?: string | null): boolean {
  return Boolean(role && ADMIN_AND_LEADERSHIP_ROLES.includes(role as UserRole));
}

/**
 * Shortcut: require any authenticated & approved staff role (supports built-in & custom master roles, excludes orang_tua/unassigned/pending)
 */
export async function requireStaff(req: Request, res: Response, next: NextFunction) {
  await requireAuth()(req, res, () => {
    const role = req.authUser?.role || '';
    const approvalStatus = req.authUser?.approvalStatus || 'pending';
    if (!role || role === 'orang_tua' || role === 'student' || approvalStatus !== 'approved') {
      return res.status(403).json({ error: 'Akun Anda belum disetujui Admin atau tidak memiliki akses staf.' });
    }
    next();
  });
}
