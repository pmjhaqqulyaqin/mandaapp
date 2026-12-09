import { useState, useCallback } from 'react';
import { authClient } from '../../lib/auth-client';
import { apiClient } from '../../lib/api';
import { invalidateApiCache } from '../../lib/apiCache';

// ─── Types ───
export interface UserItem {
  id: string;
  name: string;
  email: string;
  role: string;
  approvalStatus?: string;
  image?: string | null;
  banned?: boolean;
  banReason?: string | null;
  banExpires?: number | null;
  emailVerified: boolean;
  createdAt: string;
}

export interface EmployeeRegistrationItem {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  nipOptional?: string | null;
  phoneWa?: string | null;
  notes?: string | null;
  status: 'pending' | 'approved' | 'rejected';
  rejectionReason?: string | null;
  reviewedAt?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  userRole?: string | null;
  userImage?: string | null;
  userApprovalStatus?: string | null;
}

export interface UnlinkedEmployeeOption {
  id: string;
  name: string;
  nip: string;
  type: string;
  position?: string | null;
}

export interface SessionItem {
  id: string;
  token: string;
  userId: string;
  expiresAt: string;
  createdAt: string;
  updatedAt: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export interface AuditLogItem {
  id: string;
  userId: string | null;
  userName: string | null;
  userEmail: string | null;
  action: string;
  targetType: string | null;
  targetId: string | null;
  details: string | null;
  ipAddress: string | null;
  createdAt: string;
}

export interface RoleItem {
  id?: string;
  slug?: string;
  value: string;
  name?: string;
  label: string;
  description?: string | null;
  color?: string;
  isSystem?: boolean;
  isStaffRole?: boolean;
  isAssignableAsTugasTambahan?: boolean;
  isExclusive?: boolean;
  exclusivityMode?: 'strict' | 'guru_wali_only' | 'none';
  isAutoFromClass?: boolean;
  sortOrder?: number;
}

export const ROLE_COLOR_CLASSES: Record<string, string> = {
  red: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
  purple: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400',
  indigo: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400',
  blue: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  cyan: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-400',
  teal: 'bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-400',
  emerald: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400',
  amber: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
  orange: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400',
  sky: 'bg-sky-100 text-sky-700 dark:bg-sky-900/30 dark:text-sky-400',
  pink: 'bg-pink-100 text-pink-700 dark:bg-pink-900/30 dark:text-pink-400',
};

const DEFAULT_SLUG_COLORS: Record<string, string> = {
  admin: 'red',
  kepala_madrasah: 'purple',
  wakil_kepala: 'indigo',
  kepala_unit: 'blue',
  wali_kelas: 'cyan',
  pembina_ekstra: 'teal',
  guru: 'emerald',
  guru_bk: 'teal',
  guru_wali: 'indigo',
  kepala_tu: 'amber',
  pegawai_tu: 'orange',
  operator: 'sky',
  orang_tua: 'pink',
};

export function getRoleBadgeClass(color?: string, slug?: string): string {
  const key = color || (slug ? DEFAULT_SLUG_COLORS[slug] : undefined) || 'emerald';
  return ROLE_COLOR_CLASSES[key] || ROLE_COLOR_CLASSES.emerald;
}

// ─── List Users ───
export function useListUsers() {
  const [users, setUsers] = useState<UserItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);

  const fetchUsers = useCallback(async (params?: {
    limit?: number;
    offset?: number;
    searchValue?: string;
    searchField?: 'email' | 'name';
    filterField?: string;
    filterValue?: string;
    sortBy?: string;
    sortDirection?: 'asc' | 'desc';
  }) => {
    setLoading(true);
    try {
      const { data, error } = await (authClient.admin as any).listUsers({
        query: {
          limit: params?.limit || 20,
          offset: params?.offset || 0,
          ...(params?.searchValue ? {
            searchValue: params.searchValue,
            searchField: params.searchField || 'name',
            searchOperator: 'contains',
          } : {}),
          ...(params?.filterField && params?.filterValue ? {
            filterField: params.filterField,
            filterValue: params.filterValue,
            filterOperator: 'eq',
          } : {}),
          sortBy: params?.sortBy || 'createdAt',
          sortDirection: params?.sortDirection || 'desc',
        },
      });
      if (error) throw new Error(error.message);
      setUsers(data?.users || []);
      setTotal(data?.total || 0);
    } catch (err) {
      console.error('Failed to fetch users:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  return { users, total, loading, fetchUsers };
}

export function useUsersDropdown() {
  const [users, setUsers] = useState<UserItem[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const result = await apiClient<UserItem[]>('/users/dropdown');
      if (Array.isArray(result)) {
        setUsers(result);
      }
    } catch (err) {
      console.error('Failed to fetch users dropdown:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  return { users, loading, fetchUsers };
}

// ─── Create User ───
export function useCreateUser() {
  const [loading, setLoading] = useState(false);

  const createUser = useCallback(async (params: {
    email: string;
    password: string;
    name: string;
    role: string;
  }) => {
    setLoading(true);
    try {
      const builtInRoles = new Set([
        'admin', 'kepala_madrasah', 'wakil_kepala', 'kepala_unit',
        'wali_kelas', 'pembina_ekstra', 'guru', 'guru_bk', 'kepala_tu',
        'pegawai_tu', 'operator', 'orang_tua',
      ]);
      const initialRole = builtInRoles.has(params.role) ? params.role : 'guru';
      const { data, error } = await (authClient.admin as any).createUser({
        email: params.email,
        password: params.password,
        name: params.name,
        role: initialRole,
      });
      if (error) throw new Error(error.message);

      if (!builtInRoles.has(params.role) && data?.user?.id) {
        await apiClient(`/users/${data.user.id}/role`, {
          method: 'PUT',
          body: JSON.stringify({ role: params.role }),
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return data;
    } finally {
      setLoading(false);
    }
  }, []);

  return { createUser, loading };
}

// ─── Set Role (uses API endpoint so both built-in & custom master roles work cleanly) ───
export function useSetUserRole() {
  const [loading, setLoading] = useState(false);

  const setRole = useCallback(async (userId: string, role: string) => {
    setLoading(true);
    try {
      const data = await apiClient<{ success: boolean; role: string; error?: string }>(`/users/${userId}/role`, {
        method: 'PUT',
        body: JSON.stringify({ role }),
        headers: { 'Content-Type': 'application/json' },
      });
      invalidateApiCache(/\/users\/(my-permissions|role-context|roles)/).catch(() => {});
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('mandaapp:roles-updated'));
        window.dispatchEvent(new CustomEvent('mandaapp:permissions-updated'));
      }
      return data;
    } finally {
      setLoading(false);
    }
  }, []);

  return { setRole, loading };
}

// ─── Master Roles CRUD ───
export function useMasterRolesAdmin() {
  const [saving, setSaving] = useState(false);

  const notifyRoleChange = () => {
    invalidateApiCache(/\/users\/(roles|role-permissions|my-permissions|role-context)/).catch(() => {});
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('mandaapp:roles-updated'));
      window.dispatchEvent(new CustomEvent('mandaapp:permissions-updated'));
    }
  };

  const createMasterRole = useCallback(async (payload: {
    name: string;
    description?: string;
    color?: string;
    isExclusive?: boolean;
    copyMenusFromRole?: string;
  }) => {
    setSaving(true);
    try {
      const res = await apiClient<RoleItem>('/users/roles', {
        method: 'POST',
        body: JSON.stringify(payload),
        headers: { 'Content-Type': 'application/json' },
      });
      notifyRoleChange();
      return res;
    } finally {
      setSaving(false);
    }
  }, []);

  const updateMasterRole = useCallback(async (slug: string, payload: {
    name: string;
    description?: string;
    color?: string;
    isExclusive?: boolean;
  }) => {
    setSaving(true);
    try {
      const res = await apiClient<RoleItem>(`/users/roles/${slug}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
        headers: { 'Content-Type': 'application/json' },
      });
      notifyRoleChange();
      return res;
    } finally {
      setSaving(false);
    }
  }, []);

  const deleteMasterRole = useCallback(async (slug: string) => {
    setSaving(true);
    try {
      await apiClient(`/users/roles/${slug}`, { method: 'DELETE' });
      notifyRoleChange();
    } finally {
      setSaving(false);
    }
  }, []);

  return { saving, createMasterRole, updateMasterRole, deleteMasterRole };
}

// ─── Set Password ───
export function useSetUserPassword() {
  const [loading, setLoading] = useState(false);

  const setPassword = useCallback(async (userId: string, newPassword: string) => {
    setLoading(true);
    try {
      const { data, error } = await (authClient.admin as any).setUserPassword({
        userId,
        newPassword,
      });
      if (error) throw new Error(error.message);
      return data;
    } finally {
      setLoading(false);
    }
  }, []);

  return { setPassword, loading };
}

// ─── Ban / Unban ───
export function useBanUser() {
  const [loading, setLoading] = useState(false);

  const banUser = useCallback(async (userId: string, banReason?: string, banExpiresIn?: number) => {
    setLoading(true);
    try {
      const { error } = await (authClient.admin as any).banUser({
        userId,
        ...(banReason ? { banReason } : {}),
        ...(banExpiresIn ? { banExpiresIn } : {}),
      });
      if (error) throw new Error(error.message);
    } finally {
      setLoading(false);
    }
  }, []);

  return { banUser, loading };
}

export function useUnbanUser() {
  const [loading, setLoading] = useState(false);

  const unbanUser = useCallback(async (userId: string) => {
    setLoading(true);
    try {
      const { error } = await (authClient.admin as any).unbanUser({ userId });
      if (error) throw new Error(error.message);
    } finally {
      setLoading(false);
    }
  }, []);

  return { unbanUser, loading };
}

// ─── Sessions ───
export function useListUserSessions() {
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchSessions = useCallback(async (userId: string) => {
    setLoading(true);
    try {
      const { data, error } = await (authClient.admin as any).listUserSessions({ userId });
      if (error) throw new Error(error.message);
      // BetterAuth may return { sessions: [...] } or a plain array
      const list = Array.isArray(data) ? data : Array.isArray(data?.sessions) ? data.sessions : [];
      setSessions(list);
    } catch (err) {
      console.error('Failed to fetch sessions:', err);
      setSessions([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const revokeSession = useCallback(async (sessionToken: string) => {
    try {
      const { error } = await (authClient.admin as any).revokeUserSession({ sessionToken });
      if (error) throw new Error(error.message);
    } catch (err) {
      console.error('Failed to revoke session:', err);
      throw err;
    }
  }, []);

  const revokeAllSessions = useCallback(async (userId: string) => {
    try {
      const { error } = await (authClient.admin as any).revokeUserSessions({ userId });
      if (error) throw new Error(error.message);
    } catch (err) {
      console.error('Failed to revoke all sessions:', err);
      throw err;
    }
  }, []);

  return { sessions, loading, fetchSessions, revokeSession, revokeAllSessions };
}

// ─── Remove User ───
export function useRemoveUser() {
  const [loading, setLoading] = useState(false);

  const removeUser = useCallback(async (userId: string) => {
    setLoading(true);
    try {
      const result = await apiClient<{ success: boolean; error?: string }>(`/users/${userId}`, { method: 'DELETE' });
      if (result && result.error) throw new Error(result.error);
    } catch (err: any) {
      console.error('Failed to remove user:', err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  return { removeUser, loading };
}

// ─── Audit Logs (custom API) ───
export function useAuditLogs() {
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);

  const fetchLogs = useCallback(async (params?: {
    userId?: string;
    action?: string;
    startDate?: string;
    endDate?: string;
    limit?: number;
    offset?: number;
  }) => {
    setLoading(true);
    try {
      const queryParams = new URLSearchParams();
      if (params?.userId) queryParams.set('userId', params.userId);
      if (params?.action) queryParams.set('action', params.action);
      if (params?.startDate) queryParams.set('startDate', params.startDate);
      if (params?.endDate) queryParams.set('endDate', params.endDate);
      if (params?.limit) queryParams.set('limit', String(params.limit));
      if (params?.offset) queryParams.set('offset', String(params.offset));

      const result = await apiClient<{ logs: AuditLogItem[]; total: number }>(
        `/users/audit-logs?${queryParams.toString()}`
      );
      setLogs(result.logs);
      setTotal(result.total);
    } catch (err) {
      console.error('Failed to fetch audit logs:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  return { logs, total, loading, fetchLogs };
}

// ─── Roles List ───
export function useRoles() {
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchRoles = useCallback(async () => {
    setLoading(true);
    try {
      const result = await apiClient<RoleItem[]>('/users/roles');
      setRoles(result);
    } catch (err) {
      console.error('Failed to fetch roles:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  return { roles, loading, fetchRoles };
}

// ─── Role Menu Permissions ───
export interface RoleMenuPermissions {
  permissions: Record<string, string[]>;
  allMenus: string[];
  userPermissions: Record<string, string[]>;
}

export function useRoleMenuPermissions() {
  const [data, setData] = useState<RoleMenuPermissions | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const fetchPermissions = useCallback(async () => {
    setLoading(true);
    try {
      const result = await apiClient<RoleMenuPermissions>('/users/role-permissions');
      setData(result);
    } catch (err) {
      console.error('Failed to fetch role permissions:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  const updatePermissions = useCallback(async (role: string, menus: string[]) => {
    setSaving(true);
    try {
      const result = await apiClient<{ success: boolean; permissions: Record<string, string[]> }>(
        '/users/role-permissions',
        {
          method: 'PUT',
          body: JSON.stringify({ role, menus }),
          headers: { 'Content-Type': 'application/json' },
        }
      );
      if (result.success && data) {
        setData({ ...data, permissions: result.permissions });
      }
      if (result.success) {
        invalidateApiCache(/\/users\/(my|role|user)-permissions/).catch(() => {});
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('mandaapp:permissions-updated'));
        }
      }
      return result;
    } finally {
      setSaving(false);
    }
  }, [data]);

  return { data, loading, saving, fetchPermissions, updatePermissions };
}

// ─── User-Level Menu Permissions ───
export function useUserMenuPermissions() {
  const [saving, setSaving] = useState(false);

  const updateUserPermissions = useCallback(async (userId: string, menus: string[] | null) => {
    setSaving(true);
    try {
      const result = await apiClient<{ success: boolean; userPermissions: Record<string, string[]> }>(
        '/users/user-permissions',
        {
          method: 'PUT',
          body: JSON.stringify({ userId, menus }),
          headers: { 'Content-Type': 'application/json' },
        }
      );
      if (result.success) {
        invalidateApiCache(/\/users\/(my|role|user)-permissions/).catch(() => {});
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('mandaapp:permissions-updated'));
        }
      }
      return result;
    } finally {
      setSaving(false);
    }
  }, []);

  return { saving, updateUserPermissions };
}

// ─── Employee Registration Approval ───
export function useEmployeeRegistrations() {
  const [registrations, setRegistrations] = useState<EmployeeRegistrationItem[]>([]);
  const [unlinkedEmployees, setUnlinkedEmployees] = useState<UnlinkedEmployeeOption[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [adminWaInfo, setAdminWaInfo] = useState<{ number: string | null; source: string | null }>({ number: null, source: null });
  const [loading, setLoading] = useState(false);
  const [acting, setActing] = useState(false);

  const fetchRegistrations = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient<{
        registrations: EmployeeRegistrationItem[];
        pendingCount: number;
        unlinkedEmployees: UnlinkedEmployeeOption[];
        adminWa?: { number: string | null; source: string | null };
      }>('/users/registrations');
      setRegistrations(Array.isArray(res?.registrations) ? res.registrations : []);
      setPendingCount(Number(res?.pendingCount || 0));
      setUnlinkedEmployees(Array.isArray(res?.unlinkedEmployees) ? res.unlinkedEmployees : []);
      if (res?.adminWa) setAdminWaInfo(res.adminWa);
    } catch (err) {
      console.error('Failed to fetch employee registrations:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  const approveRegistration = useCallback(async (id: string, employeeId?: string) => {
    setActing(true);
    try {
      const res = await apiClient<{
        success: boolean;
        emailSent: boolean;
        emailReason?: string;
        assignedRole: string;
        roleLabel: string;
        linkedEmployeeName?: string | null;
      }>(`/users/registrations/${id}/approve`, {
        method: 'POST',
        data: employeeId ? { employeeId } : {},
      });
      return res;
    } finally {
      setActing(false);
    }
  }, []);

  const rejectRegistration = useCallback(async (id: string, reason?: string) => {
    setActing(true);
    try {
      const res = await apiClient<{ success: boolean; emailSent: boolean }>(`/users/registrations/${id}/reject`, {
        method: 'POST',
        data: reason ? { reason } : {},
      });
      return res;
    } finally {
      setActing(false);
    }
  }, []);

  return {
    registrations,
    unlinkedEmployees,
    pendingCount,
    adminWaInfo,
    loading,
    acting,
    fetchRegistrations,
    approveRegistration,
    rejectRegistration,
  };
}
