import React, { useState, useEffect, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import {
  Users as UsersLucide, Lock, ScrollText, Monitor, SlidersHorizontal, UserCheck,
  CheckCircle2, XCircle, MessageCircle, Clock, Link2, RefreshCw,
} from 'lucide-react';
import { ModuleHeaderChips } from '../components/mobile/ModuleHeaderChips';
import { ConfirmSheet } from '../components/mobile/ConfirmSheet';
import { ALL_MENU_ITEMS } from '../layouts/menuConfig';
import { MasterRoleModal } from '../components/modals/MasterRoleModal';
import { useAuth } from '../contexts/AuthContext';
import {
  useListUsers,
  useUsersDropdown,
  useCreateUser,
  useSetUserRole,
  useSetUserPassword,
  useBanUser,
  useUnbanUser,
  useListUserSessions,
  useRemoveUser,
  useAuditLogs,
  useRoles,
  useRoleMenuPermissions,
  useUserMenuPermissions,
  useEmployeeRegistrations,
  getRoleBadgeClass,
  UserItem,
  SessionItem,
  RoleItem,
  EmployeeRegistrationItem,
  UnlinkedEmployeeOption,
} from '../hooks/api/useUsers';

// ─── Role label map (fallback; live names come from /users/roles) ───
const ROLE_LABELS: Record<string, string> = {
  admin: 'Super Admin',
  kepala_madrasah: 'Kepala Madrasah',
  wakil_kepala: 'Wakil Kepala',
  kepala_unit: 'Kepala Unit',
  wali_kelas: 'Wali Kelas',
  pembina_ekstra: 'Pembina Ekstra',
  guru: 'Guru',
  guru_bk: 'Guru BK',
  guru_wali: 'Guru Wali',
  kepala_tu: 'Kepala TU',
  pegawai_tu: 'Pegawai TU',
  operator: 'Operator',
  orang_tua: 'Orang Tua / Wali',
};

const ROLE_COLORS: Record<string, string> = {
  admin: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
  kepala_madrasah: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400',
  wakil_kepala: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400',
  kepala_unit: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  wali_kelas: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-400',
  pembina_ekstra: 'bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-400',
  guru: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400',
  guru_bk: 'bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-400',
  guru_wali: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400',
  kepala_tu: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
  pegawai_tu: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400',
  operator: 'bg-sky-100 text-sky-700 dark:bg-sky-900/30 dark:text-sky-400',
  orang_tua: 'bg-pink-100 text-pink-700 dark:bg-pink-900/30 dark:text-pink-400',
};

const ACTION_LABELS: Record<string, string> = {
  login: 'Login',
  create_user: 'Buat User',
  ban_user: 'Ban User',
  unban_user: 'Unban User',
  set_role: 'Ubah Role',
  reset_password: 'Reset Password',
  delete_user: 'Hapus User',
  revoke_session: 'Revoke Session',
  update_user: 'Update User',
};

// ─── Tabs ───
type Tab = 'users' | 'registrations' | 'audit' | 'sessions' | 'permissions';

const TAB_CONFIG = [
  { key: 'users' as Tab, label: 'Daftar Pengguna', icon: <UsersLucide size={13} /> },
  { key: 'registrations' as Tab, label: 'Persetujuan Akun', icon: <UserCheck size={13} /> },
  { key: 'permissions' as Tab, label: 'Hak Akses Menu', icon: <Lock size={13} /> },
  { key: 'audit' as Tab, label: 'Audit Log', icon: <ScrollText size={13} /> },
  { key: 'sessions' as Tab, label: 'Sessions Aktif', icon: <Monitor size={13} /> },
];

export const DashboardUsers = () => {
  // URL-driven tabs
  const location = useLocation();
  const navigate = useNavigate();
  const { pendingCount, fetchRegistrations } = useEmployeeRegistrations();
  const tabSegment = location.pathname.split('/').filter(Boolean).pop();
  const activeTab: Tab = (['permissions', 'audit', 'sessions', 'registrations'].includes(tabSegment || ''))
    ? tabSegment as Tab
    : 'users';

  useEffect(() => {
    fetchRegistrations();
  }, [fetchRegistrations, activeTab]);

  return (
    <div className="space-y-6">

      {/* ── Mobile Context Navigation (md:hidden) ── */}
      <div className="md:hidden">
        <ModuleHeaderChips
          title="Manajemen Users"
          icon={<UsersLucide size={18} />}
          tabs={TAB_CONFIG.map(tab => ({
            key: tab.key,
            label: tab.key === 'registrations' && pendingCount > 0 ? `${tab.label} (${pendingCount})` : tab.label,
            icon: tab.icon,
          }))}
          activeKey={activeTab}
          onSelect={(key) => navigate(key === 'users' ? '/dashboard/users' : `/dashboard/users/${key}`)}
        />
      </div>

      {/* ── Desktop Tab Switcher (hidden on mobile) ── */}
      <div className="hidden md:flex items-center gap-2 border-b border-border-light dark:border-border-dark pb-3 overflow-x-auto">
        {TAB_CONFIG.map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => navigate(tab.key === 'users' ? '/dashboard/users' : `/dashboard/users/${tab.key}`)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all shrink-0 ${
                isActive
                  ? 'bg-primary text-white shadow-sm'
                  : 'bg-white dark:bg-[#121D18] text-text-secondary hover:text-text-primary dark:hover:text-text-darkPrimary border border-border-light dark:border-border-dark'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
              {tab.key === 'registrations' && pendingCount > 0 && (
                <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                  isActive ? 'bg-white text-primary' : 'bg-amber-500 text-white'
                }`}>
                  {pendingCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {activeTab === 'users' && <UsersTab />}
      {activeTab === 'registrations' && <RegistrationsTab onPendingUpdated={fetchRegistrations} />}
      {activeTab === 'permissions' && <PermissionsTab />}
      {activeTab === 'audit' && <AuditTab />}
      {activeTab === 'sessions' && <SessionsTab />}
    </div>
  );
};

// ══════════════════════════════════════════
// TAB 1: DAFTAR PENGGUNA
// ══════════════════════════════════════════
function UsersTab() {
  const { user: currentUser } = useAuth();
  const isSuperAdminActor = currentUser?.role === 'admin';
  const { users, total, loading, fetchUsers } = useListUsers();
  const { roles, fetchRoles } = useRoles();
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [page, setPage] = useState(0);
  const pageSize = 20;

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditRoleModal, setShowEditRoleModal] = useState<UserItem | null>(null);
  const [showResetPwModal, setShowResetPwModal] = useState<UserItem | null>(null);
  const [showBanModal, setShowBanModal] = useState<UserItem | null>(null);
  const [showSessionsModal, setShowSessionsModal] = useState<UserItem | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<UserItem | null>(null);

  useEffect(() => {
    fetchRoles();
    const onRolesUpdated = () => fetchRoles();
    window.addEventListener('mandaapp:roles-updated', onRolesUpdated);
    return () => window.removeEventListener('mandaapp:roles-updated', onRolesUpdated);
  }, [fetchRoles]);

  const roleMap = new Map(roles.map((r) => [r.value, r]));
  const getRoleLabel = (slug: string) => roleMap.get(slug)?.label || ROLE_LABELS[slug] || slug || 'Belum Dipilih';
  const getRoleColor = (slug: string) => {
    const meta = roleMap.get(slug);
    return meta?.color ? getRoleBadgeClass(meta.color, slug) : (ROLE_COLORS[slug] || getRoleBadgeClass(undefined, slug));
  };

  const loadUsers = useCallback(() => {
    fetchUsers({
      limit: pageSize,
      offset: page * pageSize,
      ...(search ? { searchValue: search, searchField: 'name' } : {}),
      ...(roleFilter ? { filterField: 'role', filterValue: roleFilter } : {}),
    });
  }, [fetchUsers, page, search, roleFilter, pageSize]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const totalPages = Math.ceil(total / pageSize);

  return (
    <>
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
        <div className="flex gap-3 flex-1 w-full sm:w-auto">
          <div className="relative flex-1 max-w-xs">
            <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary" />
            <input
              type="text"
              placeholder="Cari nama pengguna..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(0); }}
              className="w-full pl-9 pr-4 py-2 rounded-lg border border-border-light dark:border-border-dark bg-white dark:bg-[#0a0a0a] text-text-primary dark:text-text-darkPrimary text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
          </div>
          <select
            value={roleFilter}
            onChange={(e) => { setRoleFilter(e.target.value); setPage(0); }}
            className="px-3 py-2 rounded-lg border border-border-light dark:border-border-dark bg-white dark:bg-[#0a0a0a] text-text-primary dark:text-text-darkPrimary text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
          >
            <option value="">Semua Role</option>
            {roles.map((r) => (
              <option key={r.value} value={r.value}>{r.label}</option>
            ))}
          </select>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-hover transition-colors shadow-sm"
        >
          <PlusIcon /> Tambah User
        </button>
      </div>

      {/* Mobile Cards (<md) & Desktop Table (>=md) */}
      <div className="bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-2xl overflow-hidden shadow-sm">
        <div className="md:hidden divide-y divide-[#DCE5E0]/70 dark:divide-[#273B31]">
          {loading ? (
            <div className="text-center py-10 text-sm text-[#4A6156] dark:text-[#9BB2A7]">Memuat pengguna...</div>
          ) : users.length === 0 ? (
            <div className="text-center py-10 text-sm text-[#4A6156] dark:text-[#9BB2A7]">Belum ada pengguna terdaftar.</div>
          ) : (
            users.map((u) => {
              const canManageRow = isSuperAdminActor || u.role !== 'admin';
              return (
              <div key={u.id} className="p-3.5 space-y-2.5">
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-[#D1FAE5] dark:bg-emerald-950/60 text-[#065F46] dark:text-emerald-300 flex items-center justify-center text-xs font-bold uppercase shrink-0">
                      {u.name?.charAt(0) || '?'}
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-[#101C16] dark:text-[#E8F1EC] truncate">{u.name}</p>
                      <p className="text-xs text-[#4A6156] dark:text-[#9BB2A7] truncate">{u.email}</p>
                    </div>
                  </div>
                  {u.banned ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400 shrink-0">
                      <span className="w-1.5 h-1.5 rounded-full bg-red-500"></span>
                      Banned
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#D1FAE5] text-[#065F46] dark:bg-emerald-900/30 dark:text-emerald-300 shrink-0">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#059669]"></span>
                      Active
                    </span>
                  )}
                </div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className={`inline-block px-2.5 py-0.5 rounded-full font-medium ${getRoleColor(u.role)}`}>
                      {getRoleLabel(u.role)}
                    </span>
                    {u.approvalStatus && u.approvalStatus !== 'approved' && (
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                        u.approvalStatus === 'rejected'
                          ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300'
                      }`}>
                        {u.approvalStatus === 'rejected' ? 'Ditolak' : 'Menunggu Approval'}
                      </span>
                    )}
                  </div>
                  <span className="text-[#4A6156] dark:text-[#9BB2A7]">
                    {u.createdAt ? new Date(u.createdAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '-'}
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1.5 pt-1">
                  <button type="button" disabled={!canManageRow} onClick={() => setShowEditRoleModal(u)} title={canManageRow ? 'Ubah Role' : 'Khusus Super Admin'} className="min-h-[40px] flex items-center justify-center rounded-xl border border-[#DCE5E0] dark:border-[#273B31] text-[#065F46] dark:text-emerald-300 hover:bg-[#EAF4EF] dark:hover:bg-[#182921] disabled:opacity-40 disabled:cursor-not-allowed"><ShieldIcon /></button>
                  <button type="button" disabled={!canManageRow} onClick={() => setShowResetPwModal(u)} title={canManageRow ? 'Reset Password' : 'Khusus Super Admin'} className="min-h-[40px] flex items-center justify-center rounded-xl border border-[#DCE5E0] dark:border-[#273B31] text-[#065F46] dark:text-emerald-300 hover:bg-[#EAF4EF] dark:hover:bg-[#182921] disabled:opacity-40 disabled:cursor-not-allowed"><KeyIcon /></button>
                  <button type="button" disabled={!canManageRow} onClick={() => setShowSessionsModal(u)} title={canManageRow ? 'Lihat Sessions' : 'Khusus Super Admin'} className="min-h-[40px] flex items-center justify-center rounded-xl border border-[#DCE5E0] dark:border-[#273B31] text-[#065F46] dark:text-emerald-300 hover:bg-[#EAF4EF] dark:hover:bg-[#182921] disabled:opacity-40 disabled:cursor-not-allowed"><MonitorIcon /></button>
                  <button type="button" disabled={!canManageRow} onClick={() => setShowBanModal(u)} title={canManageRow ? (u.banned ? 'Unban' : 'Ban') : 'Khusus Super Admin'} className={`min-h-[40px] flex items-center justify-center rounded-xl border border-[#DCE5E0] dark:border-[#273B31] ${u.banned ? 'text-green-600' : 'text-orange-600'} disabled:opacity-40 disabled:cursor-not-allowed`}>{u.banned ? <UnlockIcon /> : <BanIcon />}</button>
                  <button type="button" disabled={!canManageRow} onClick={() => setShowDeleteConfirm(u)} title={canManageRow ? 'Hapus' : 'Khusus Super Admin'} className="min-h-[40px] flex items-center justify-center rounded-xl border border-red-200 dark:border-red-900/50 text-red-600 disabled:opacity-40 disabled:cursor-not-allowed"><TrashIcon /></button>
                </div>
              </div>
              );
            })
          )}
        </div>
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border-light dark:border-border-dark bg-gray-50 dark:bg-[#111]">
                <th className="text-left px-4 py-3 font-semibold text-text-secondary">Pengguna</th>
                <th className="text-left px-4 py-3 font-semibold text-text-secondary">Email</th>
                <th className="text-left px-4 py-3 font-semibold text-text-secondary">Role</th>
                <th className="text-left px-4 py-3 font-semibold text-text-secondary">Status</th>
                <th className="text-left px-4 py-3 font-semibold text-text-secondary">Terdaftar</th>
                <th className="text-right px-4 py-3 font-semibold text-text-secondary">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="text-center py-12 text-text-secondary">
                    <div className="flex items-center justify-center gap-2">
                      <svg className="animate-spin h-5 w-5 text-primary" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Memuat...
                    </div>
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-12 text-text-secondary">
                    Belum ada pengguna terdaftar.
                  </td>
                </tr>
              ) : (
                users.map((u) => {
                  const canManageRow = isSuperAdminActor || u.role !== 'admin';
                  return (
                  <tr key={u.id} className="border-b border-border-light dark:border-border-dark hover:bg-gray-50 dark:hover:bg-[#111] transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-bold uppercase">
                          {u.name?.charAt(0) || '?'}
                        </div>
                        <span className="font-medium text-text-primary dark:text-text-darkPrimary">{u.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-text-secondary">{u.email}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-medium ${getRoleColor(u.role)}`}>
                          {getRoleLabel(u.role)}
                        </span>
                        {u.approvalStatus && u.approvalStatus !== 'approved' && (
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            u.approvalStatus === 'rejected'
                              ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300'
                          }`}>
                            {u.approvalStatus === 'rejected' ? 'Ditolak' : 'Pending'}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {u.banned ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400">
                          <span className="w-1.5 h-1.5 rounded-full bg-red-500"></span>
                          Banned
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
                          <span className="w-1.5 h-1.5 rounded-full bg-green-500"></span>
                          Active
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-text-secondary text-xs">
                      {u.createdAt ? new Date(u.createdAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '-'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <ActionButton disabled={!canManageRow} title={canManageRow ? 'Ubah Role' : 'Khusus Super Admin'} onClick={() => setShowEditRoleModal(u)}>
                          <ShieldIcon />
                        </ActionButton>
                        <ActionButton disabled={!canManageRow} title={canManageRow ? 'Reset Password' : 'Khusus Super Admin'} onClick={() => setShowResetPwModal(u)}>
                          <KeyIcon />
                        </ActionButton>
                        <ActionButton disabled={!canManageRow} title={canManageRow ? 'Lihat Sessions' : 'Khusus Super Admin'} onClick={() => setShowSessionsModal(u)}>
                          <MonitorIcon />
                        </ActionButton>
                        {u.banned ? (
                          <ActionButton disabled={!canManageRow} title={canManageRow ? 'Unban' : 'Khusus Super Admin'} onClick={() => setShowBanModal(u)} className="text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20">
                            <UnlockIcon />
                          </ActionButton>
                        ) : (
                          <ActionButton disabled={!canManageRow} title={canManageRow ? 'Ban' : 'Khusus Super Admin'} onClick={() => setShowBanModal(u)} className="text-orange-600 hover:bg-orange-50 dark:hover:bg-orange-900/20">
                            <BanIcon />
                          </ActionButton>
                        )}
                        <ActionButton disabled={!canManageRow} title={canManageRow ? 'Hapus' : 'Khusus Super Admin'} onClick={() => setShowDeleteConfirm(u)} className="text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20">
                          <TrashIcon />
                        </ActionButton>
                      </div>
                    </td>
                  </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-border-light dark:border-border-dark">
            <span className="text-xs text-text-secondary">
              Menampilkan {page * pageSize + 1}–{Math.min((page + 1) * pageSize, total)} dari {total} pengguna
            </span>
            <div className="flex gap-1">
              <button
                onClick={() => setPage(Math.max(0, page - 1))}
                disabled={page === 0}
                className="px-3 py-1 text-xs rounded-md border border-border-light dark:border-border-dark disabled:opacity-40 hover:bg-gray-50 dark:hover:bg-[#111] transition-colors"
              >
                ← Prev
              </button>
              <button
                onClick={() => setPage(Math.min(totalPages - 1, page + 1))}
                disabled={page >= totalPages - 1}
                className="px-3 py-1 text-xs rounded-md border border-border-light dark:border-border-dark disabled:opacity-40 hover:bg-gray-50 dark:hover:bg-[#111] transition-colors"
              >
                Next →
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modals */}
      {showCreateModal && (
        <CreateUserModal roles={roles} isSuperAdminActor={isSuperAdminActor} onClose={() => setShowCreateModal(false)} onSuccess={loadUsers} />
      )}
      {showEditRoleModal && (
        <EditRoleModal user={showEditRoleModal} roles={roles} isSuperAdminActor={isSuperAdminActor} onClose={() => setShowEditRoleModal(null)} onSuccess={loadUsers} />
      )}
      {showResetPwModal && (
        <ResetPasswordModal user={showResetPwModal} onClose={() => setShowResetPwModal(null)} />
      )}
      {showBanModal && (
        <BanModal user={showBanModal} onClose={() => setShowBanModal(null)} onSuccess={loadUsers} />
      )}
      {showSessionsModal && (
        <UserSessionsModal user={showSessionsModal} onClose={() => setShowSessionsModal(null)} />
      )}
      {showDeleteConfirm && (
        <DeleteConfirmModal user={showDeleteConfirm} onClose={() => setShowDeleteConfirm(null)} onSuccess={loadUsers} />
      )}
    </>
  );
}

// ══════════════════════════════════════════
// TAB 2: AUDIT LOG
// ══════════════════════════════════════════
function AuditTab() {
  const { logs, total, loading, fetchLogs } = useAuditLogs();
  const [actionFilter, setActionFilter] = useState('');
  const [page, setPage] = useState(0);
  const pageSize = 30;

  useEffect(() => {
    fetchLogs({
      limit: pageSize,
      offset: page * pageSize,
      ...(actionFilter ? { action: actionFilter } : {}),
    });
  }, [fetchLogs, page, actionFilter, pageSize]);

  const totalPages = Math.ceil(total / pageSize);

  return (
    <div className="bg-white dark:bg-[#0a0a0a] border border-border-light dark:border-border-dark rounded-xl overflow-hidden">
      <div className="px-4 py-3 border-b border-border-light dark:border-border-dark flex items-center gap-3">
        <select
          value={actionFilter}
          onChange={(e) => { setActionFilter(e.target.value); setPage(0); }}
          className="px-3 py-1.5 rounded-lg border border-border-light dark:border-border-dark bg-white dark:bg-[#111] text-text-primary dark:text-text-darkPrimary text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
        >
          <option value="">Semua Aktivitas</option>
          {Object.entries(ACTION_LABELS).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
      </div>
      {/* Mobile Cards (<md) */}
      <div className="md:hidden divide-y divide-[#DCE5E0]/70 dark:divide-[#273B31]">
        {loading ? (
          <div className="text-center py-10 text-sm text-[#4A6156] dark:text-[#9BB2A7]">Memuat...</div>
        ) : logs.length === 0 ? (
          <div className="text-center py-10 text-sm text-[#4A6156] dark:text-[#9BB2A7]">Belum ada aktivitas tercatat.</div>
        ) : (
          logs.map((log) => (
            <div key={log.id} className="p-3.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-sm text-[#101C16] dark:text-[#E8F1EC] truncate">
                  {log.userName || log.userEmail || '-'}
                </span>
                <span className="inline-block px-2 py-0.5 rounded-full text-[11px] font-medium bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 shrink-0">
                  {ACTION_LABELS[log.action] || log.action}
                </span>
              </div>
              <div className="text-xs text-[#4A6156] dark:text-[#9BB2A7]">
                {log.targetType ? `${log.targetType}: ${log.targetId || '-'}` : '-'}
              </div>
              {log.details && (
                <p className="text-xs text-[#4A6156] dark:text-[#9BB2A7] line-clamp-2">{log.details}</p>
              )}
              <div className="flex items-center justify-between text-[11px] text-[#4A6156] dark:text-[#9BB2A7]">
                <span>{log.createdAt ? new Date(log.createdAt).toLocaleString('id-ID') : '-'}</span>
                <span className="font-mono">{log.ipAddress || '-'}</span>
              </div>
            </div>
          ))
        )}
      </div>
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border-light dark:border-border-dark bg-gray-50 dark:bg-[#111]">
              <th className="text-left px-4 py-3 font-semibold text-text-secondary">Waktu</th>
              <th className="text-left px-4 py-3 font-semibold text-text-secondary">Pengguna</th>
              <th className="text-left px-4 py-3 font-semibold text-text-secondary">Aksi</th>
              <th className="text-left px-4 py-3 font-semibold text-text-secondary">Target</th>
              <th className="text-left px-4 py-3 font-semibold text-text-secondary">Detail</th>
              <th className="text-left px-4 py-3 font-semibold text-text-secondary">IP</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} className="text-center py-12 text-text-secondary">Memuat...</td>
              </tr>
            ) : logs.length === 0 ? (
              <tr>
                <td colSpan={6} className="text-center py-12 text-text-secondary">Belum ada aktivitas tercatat.</td>
              </tr>
            ) : (
              logs.map((log) => (
                <tr key={log.id} className="border-b border-border-light dark:border-border-dark hover:bg-gray-50 dark:hover:bg-[#111] transition-colors">
                  <td className="px-4 py-3 text-text-secondary text-xs whitespace-nowrap">
                    {log.createdAt ? new Date(log.createdAt).toLocaleString('id-ID') : '-'}
                  </td>
                  <td className="px-4 py-3 text-text-primary dark:text-text-darkPrimary">
                    {log.userName || log.userEmail || '-'}
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-block px-2 py-0.5 rounded text-xs font-medium bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400">
                      {ACTION_LABELS[log.action] || log.action}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-text-secondary text-xs">
                    {log.targetType ? `${log.targetType}: ${log.targetId || '-'}` : '-'}
                  </td>
                  <td className="px-4 py-3 text-text-secondary text-xs max-w-[200px] truncate">
                    {log.details || '-'}
                  </td>
                  <td className="px-4 py-3 text-text-secondary text-xs font-mono">
                    {log.ipAddress || '-'}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {totalPages > 1 && (
        <div className="flex items-center justify-between px-4 py-3 border-t border-border-light dark:border-border-dark">
          <span className="text-xs text-text-secondary">
            {page * pageSize + 1}–{Math.min((page + 1) * pageSize, total)} dari {total}
          </span>
          <div className="flex gap-1">
            <button onClick={() => setPage(Math.max(0, page - 1))} disabled={page === 0} className="px-3 py-1 text-xs rounded-md border border-border-light dark:border-border-dark disabled:opacity-40 hover:bg-gray-50 dark:hover:bg-[#111]">← Prev</button>
            <button onClick={() => setPage(Math.min(totalPages - 1, page + 1))} disabled={page >= totalPages - 1} className="px-3 py-1 text-xs rounded-md border border-border-light dark:border-border-dark disabled:opacity-40 hover:bg-gray-50 dark:hover:bg-[#111]">Next →</button>
          </div>
        </div>
      )}
    </div>
  );
}

// ══════════════════════════════════════════
// TAB 3: SESSIONS AKTIF
// ══════════════════════════════════════════
function SessionsTab() {
  const { user: currentUser } = useAuth();
  const isSuperAdminActor = currentUser?.role === 'admin';
  const { users, loading: usersLoading, fetchUsers } = useListUsers();
  const { sessions, loading: sessionsLoading, fetchSessions, revokeSession, revokeAllSessions } = useListUserSessions();
  const [selectedUser, setSelectedUser] = useState<string>('');
  const [confirmAction, setConfirmAction] = useState<{ type: 'single' | 'all'; sessionId?: string } | null>(null);
  const [revoking, setRevoking] = useState(false);

  const selectableUsers = users.filter((u) => isSuperAdminActor || u.role !== 'admin');

  useEffect(() => {
    fetchUsers({ limit: 100 });
  }, [fetchUsers]);

  useEffect(() => {
    if (selectedUser) fetchSessions(selectedUser);
  }, [selectedUser, fetchSessions]);

  const handleRevoke = (sessionId: string) => {
    setConfirmAction({ type: 'single', sessionId });
  };

  const handleRevokeAll = () => {
    if (!selectedUser) return;
    setConfirmAction({ type: 'all' });
  };

  const executeRevoke = async () => {
    if (!confirmAction) return;
    setRevoking(true);
    try {
      if (confirmAction.type === 'single' && confirmAction.sessionId) {
        await revokeSession(confirmAction.sessionId);
      } else if (confirmAction.type === 'all' && selectedUser) {
        await revokeAllSessions(selectedUser);
      }
      setConfirmAction(null);
      if (selectedUser) fetchSessions(selectedUser);
    } finally {
      setRevoking(false);
    }
  };

  return (
    <div className="bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-2xl overflow-hidden shadow-sm">
      <div className="px-4 py-3 border-b border-[#DCE5E0] dark:border-[#273B31] flex flex-wrap items-center gap-3">
        <select
          value={selectedUser}
          onChange={(e) => setSelectedUser(e.target.value)}
          className="px-3 min-h-[44px] sm:min-h-[38px] rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-[#0F1F18] dark:text-[#EDF4F0] text-base md:text-sm focus:outline-none focus:ring-2 focus:ring-[#059669]/30 min-w-[200px] flex-1 sm:flex-initial"
        >
          <option value="">Pilih pengguna...</option>
          {selectableUsers.map((u) => (
            <option key={u.id} value={u.id}>{u.name} ({u.email})</option>
          ))}
        </select>
        {selectedUser && sessions.length > 0 && (
          <button
            type="button"
            onClick={handleRevokeAll}
            className="px-3.5 min-h-[44px] sm:min-h-[38px] text-xs font-semibold text-red-600 border border-red-200 dark:border-red-800 rounded-xl hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
          >
            Revoke Semua
          </button>
        )}
      </div>
      {/* Mobile Cards (<md) */}
      <div className="md:hidden divide-y divide-[#DCE5E0]/70 dark:divide-[#273B31]">
        {!selectedUser ? (
          <div className="text-center py-10 text-sm text-[#4A6156] dark:text-[#9BB2A7]">Pilih pengguna untuk melihat sessions.</div>
        ) : sessionsLoading ? (
          <div className="text-center py-10 text-sm text-[#4A6156] dark:text-[#9BB2A7]">Memuat...</div>
        ) : sessions.length === 0 ? (
          <div className="text-center py-10 text-sm text-[#4A6156] dark:text-[#9BB2A7]">Tidak ada session aktif.</div>
        ) : (
          sessions.map((s) => (
            <div key={s.id} className="p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-mono font-semibold text-[#101C16] dark:text-[#E8F1EC]">{s.id?.slice(0, 12)}...</span>
                <span className="text-xs font-mono text-[#4A6156] dark:text-[#9BB2A7]">{s.ipAddress || '-'}</span>
              </div>
              <p className="text-xs text-[#4A6156] dark:text-[#9BB2A7] line-clamp-2">{s.userAgent || '-'}</p>
              <div className="flex items-center justify-between text-[11px] text-[#4A6156] dark:text-[#9BB2A7]">
                <span>Dibuat: {new Date(s.createdAt).toLocaleString('id-ID')}</span>
              </div>
              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-[11px] text-[#4A6156] dark:text-[#9BB2A7]">Exp: {new Date(s.expiresAt).toLocaleString('id-ID')}</span>
                <button
                  type="button"
                  onClick={() => handleRevoke(s.id)}
                  className="px-3 min-h-[40px] text-xs font-semibold text-red-600 border border-red-200 dark:border-red-800 rounded-xl hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                >
                  Revoke
                </button>
              </div>
            </div>
          ))
        )}
      </div>
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E]">
              <th className="text-left px-4 py-3 font-semibold text-[#4A6156] dark:text-[#9BB2A7]">Session ID</th>
              <th className="text-left px-4 py-3 font-semibold text-[#4A6156] dark:text-[#9BB2A7]">IP Address</th>
              <th className="text-left px-4 py-3 font-semibold text-[#4A6156] dark:text-[#9BB2A7]">User Agent</th>
              <th className="text-left px-4 py-3 font-semibold text-[#4A6156] dark:text-[#9BB2A7]">Dibuat</th>
              <th className="text-left px-4 py-3 font-semibold text-[#4A6156] dark:text-[#9BB2A7]">Kedaluwarsa</th>
              <th className="text-right px-4 py-3 font-semibold text-[#4A6156] dark:text-[#9BB2A7]">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {!selectedUser ? (
              <tr><td colSpan={6} className="text-center py-12 text-[#4A6156] dark:text-[#9BB2A7]">Pilih pengguna untuk melihat sessions.</td></tr>
            ) : sessionsLoading ? (
              <tr><td colSpan={6} className="text-center py-12 text-[#4A6156] dark:text-[#9BB2A7]">Memuat...</td></tr>
            ) : sessions.length === 0 ? (
              <tr><td colSpan={6} className="text-center py-12 text-[#4A6156] dark:text-[#9BB2A7]">Tidak ada session aktif.</td></tr>
            ) : (
              sessions.map((s) => (
                <tr key={s.id} className="border-b border-[#DCE5E0]/60 dark:border-[#273B31]/60 hover:bg-[#F2F6F4]/50 dark:hover:bg-[#182921]/40 transition-colors">
                  <td className="px-4 py-3 text-xs font-mono text-[#4A6156] dark:text-[#9BB2A7]">{s.id?.slice(0, 12)}...</td>
                  <td className="px-4 py-3 text-text-secondary text-xs font-mono">{s.ipAddress || '-'}</td>
                  <td className="px-4 py-3 text-text-secondary text-xs max-w-[200px] truncate">{s.userAgent || '-'}</td>
                  <td className="px-4 py-3 text-text-secondary text-xs">{new Date(s.createdAt).toLocaleString('id-ID')}</td>
                  <td className="px-4 py-3 text-text-secondary text-xs">{new Date(s.expiresAt).toLocaleString('id-ID')}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => handleRevoke(s.id)}
                      className="px-2.5 py-1 text-xs font-medium text-red-600 border border-red-200 dark:border-red-800 rounded-md hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                    >
                      Revoke
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <ConfirmSheet
        isOpen={!!confirmAction}
        onClose={() => !revoking && setConfirmAction(null)}
        onConfirm={executeRevoke}
        title={confirmAction?.type === 'all' ? 'Revoke Semua Session?' : 'Revoke Session Ini?'}
        message={
          confirmAction?.type === 'all'
            ? 'Semua sesi aktif milik pengguna ini akan dihentikan dan pengguna harus login ulang.'
            : 'Yakin ingin menghentikan sesi aktif ini?'
        }
        confirmLabel="Ya, Revoke"
        cancelLabel="Batal"
        variant="danger"
        isLoading={revoking}
      />
    </div>
  );
}

// ══════════════════════════════════════════
// MODALS
// ══════════════════════════════════════════

function ModalOverlay({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="mp-mobile-overlay-center fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white dark:bg-[#0a0a0a] border border-border-light dark:border-border-dark rounded-xl shadow-xl w-full max-w-md max-h-full overflow-y-auto p-6 animate-in fade-in zoom-in-95">
        {children}
      </div>
    </div>
  );
}

// ─── Create User ───
function CreateUserModal({ roles, isSuperAdminActor, onClose, onSuccess }: { roles: RoleItem[]; isSuperAdminActor: boolean; onClose: () => void; onSuccess: () => void }) {
  const { createUser, loading } = useCreateUser();
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'guru' });
  const [error, setError] = useState('');
  const assignableRoles = roles.filter((r) => isSuperAdminActor || r.value !== 'admin');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await createUser(form);
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Gagal membuat user');
    }
  };

  return (
    <ModalOverlay onClose={onClose}>
      <h2 className="text-lg font-heading font-bold text-text-primary dark:text-text-darkPrimary mb-4">Tambah Pengguna Baru</h2>
      {error && <div className="mb-3 p-2 text-xs bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-lg">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <FormField label="Nama Lengkap">
          <input type="text" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="modal-input" placeholder="Nama lengkap" />
        </FormField>
        <FormField label="Email">
          <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="modal-input" placeholder="email@sekolah.id" />
        </FormField>
        <FormField label="Password">
          <input type="password" required minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="modal-input" placeholder="Minimal 8 karakter" />
        </FormField>
        <FormField label="Role">
          <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="modal-input">
            {assignableRoles.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
          </select>
        </FormField>
        <div className="flex gap-2 justify-end pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-text-secondary rounded-lg hover:bg-gray-100 dark:hover:bg-[#111] transition-colors">Batal</button>
          <button type="submit" disabled={loading} className="px-4 py-2 text-sm text-white bg-primary rounded-lg hover:bg-primary-hover transition-colors disabled:opacity-50">
            {loading ? 'Menyimpan...' : 'Simpan'}
          </button>
        </div>
      </form>
    </ModalOverlay>
  );
}

// ─── Edit Role ───
function EditRoleModal({ user, roles, isSuperAdminActor, onClose, onSuccess }: { user: UserItem; roles: RoleItem[]; isSuperAdminActor: boolean; onClose: () => void; onSuccess: () => void }) {
  const { setRole, loading } = useSetUserRole();
  const [selectedRole, setSelectedRole] = useState(user.role);
  const [error, setError] = useState('');
  const assignableRoles = roles.filter((r) => isSuperAdminActor || r.value !== 'admin');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await setRole(user.id, selectedRole);
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Gagal mengubah role');
    }
  };

  return (
    <ModalOverlay onClose={onClose}>
      <h2 className="text-lg font-heading font-bold text-text-primary dark:text-text-darkPrimary mb-4">Ubah Role</h2>
      <p className="text-sm text-text-secondary mb-4">User: <strong>{user.name}</strong> ({user.email})</p>
      {error && <div className="mb-3 p-2 text-xs bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-lg">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <FormField label="Role Baru">
          <select value={selectedRole} onChange={(e) => setSelectedRole(e.target.value)} className="modal-input">
            {assignableRoles.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
          </select>
        </FormField>
        <div className="flex gap-2 justify-end pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-text-secondary rounded-lg hover:bg-gray-100 dark:hover:bg-[#111] transition-colors">Batal</button>
          <button type="submit" disabled={loading} className="px-4 py-2 text-sm text-white bg-primary rounded-lg hover:bg-primary-hover transition-colors disabled:opacity-50">
            {loading ? 'Menyimpan...' : 'Simpan Role'}
          </button>
        </div>
      </form>
    </ModalOverlay>
  );
}

// ─── Reset Password ───
function ResetPasswordModal({ user, onClose }: { user: UserItem; onClose: () => void }) {
  const { setPassword, loading } = useSetUserPassword();
  const [newPw, setNewPw] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await setPassword(user.id, newPw);
      setSuccess(true);
    } catch (err: any) {
      setError(err?.message || 'Gagal reset password');
    }
  };

  return (
    <ModalOverlay onClose={onClose}>
      <h2 className="text-lg font-heading font-bold text-text-primary dark:text-text-darkPrimary mb-4">Reset Password</h2>
      <p className="text-sm text-text-secondary mb-4">User: <strong>{user.name}</strong> ({user.email})</p>
      {error && <div className="mb-3 p-2 text-xs bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-lg">{error}</div>}
      {success ? (
        <div className="space-y-4">
          <div className="p-3 bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 text-sm rounded-lg">Password berhasil direset!</div>
          <div className="flex justify-end">
            <button onClick={onClose} className="px-4 py-2 text-sm text-white bg-primary rounded-lg hover:bg-primary-hover transition-colors">Tutup</button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <FormField label="Password Baru">
            <input type="password" required minLength={8} value={newPw} onChange={(e) => setNewPw(e.target.value)} className="modal-input" placeholder="Minimal 8 karakter" />
          </FormField>
          <div className="flex gap-2 justify-end pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-text-secondary rounded-lg hover:bg-gray-100 dark:hover:bg-[#111] transition-colors">Batal</button>
            <button type="submit" disabled={loading} className="px-4 py-2 text-sm text-white bg-primary rounded-lg hover:bg-primary-hover transition-colors disabled:opacity-50">
              {loading ? 'Menyimpan...' : 'Reset Password'}
            </button>
          </div>
        </form>
      )}
    </ModalOverlay>
  );
}

// ─── Ban / Unban ───
function BanModal({ user, onClose, onSuccess }: { user: UserItem; onClose: () => void; onSuccess: () => void }) {
  const { banUser, loading: banLoading } = useBanUser();
  const { unbanUser, loading: unbanLoading } = useUnbanUser();
  const [reason, setReason] = useState('');
  const [duration, setDuration] = useState('permanent');
  const [error, setError] = useState('');

  const isBanned = user.banned;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      if (isBanned) {
        await unbanUser(user.id);
      } else {
        const expiresIn = duration === 'permanent' ? undefined
          : duration === '1d' ? 86400
          : duration === '7d' ? 604800
          : duration === '30d' ? 2592000
          : undefined;
        await banUser(user.id, reason || undefined, expiresIn);
      }
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Gagal memproses');
    }
  };

  return (
    <ModalOverlay onClose={onClose}>
      <h2 className="text-lg font-heading font-bold text-text-primary dark:text-text-darkPrimary mb-4">
        {isBanned ? 'Unban Pengguna' : 'Ban Pengguna'}
      </h2>
      <p className="text-sm text-text-secondary mb-4">User: <strong>{user.name}</strong> ({user.email})</p>
      {error && <div className="mb-3 p-2 text-xs bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-lg">{error}</div>}

      {isBanned ? (
        <div className="space-y-4">
          <p className="text-sm text-text-primary dark:text-text-darkPrimary">
            Alasan ban: <em>{user.banReason || 'Tidak ada'}</em>
          </p>
          <p className="text-sm text-text-secondary">Yakin ingin membuka blokir pengguna ini?</p>
          <div className="flex gap-2 justify-end pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-text-secondary rounded-lg hover:bg-gray-100 dark:hover:bg-[#111] transition-colors">Batal</button>
            <button onClick={handleSubmit} disabled={unbanLoading} className="px-4 py-2 text-sm text-white bg-green-600 rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50">
              {unbanLoading ? 'Memproses...' : 'Unban'}
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <FormField label="Alasan Ban">
            <input type="text" value={reason} onChange={(e) => setReason(e.target.value)} className="modal-input" placeholder="Pelanggaran aturan, spam, dll" />
          </FormField>
          <FormField label="Durasi">
            <select value={duration} onChange={(e) => setDuration(e.target.value)} className="modal-input">
              <option value="permanent">Permanen</option>
              <option value="1d">1 Hari</option>
              <option value="7d">7 Hari</option>
              <option value="30d">30 Hari</option>
            </select>
          </FormField>
          <div className="flex gap-2 justify-end pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-text-secondary rounded-lg hover:bg-gray-100 dark:hover:bg-[#111] transition-colors">Batal</button>
            <button type="submit" disabled={banLoading} className="px-4 py-2 text-sm text-white bg-red-600 rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50">
              {banLoading ? 'Memproses...' : 'Ban User'}
            </button>
          </div>
        </form>
      )}
    </ModalOverlay>
  );
}

// ─── View Sessions for a specific user ───
function UserSessionsModal({ user, onClose }: { user: UserItem; onClose: () => void }) {
  const { sessions, loading, fetchSessions, revokeSession, revokeAllSessions } = useListUserSessions();

  useEffect(() => {
    fetchSessions(user.id);
  }, [fetchSessions, user.id]);

  const handleRevoke = async (sessionId: string) => {
    await revokeSession(sessionId);
    fetchSessions(user.id);
  };

  const handleRevokeAll = async () => {
    await revokeAllSessions(user.id);
    fetchSessions(user.id);
  };

  return (
    <ModalOverlay onClose={onClose}>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-heading font-bold text-text-primary dark:text-text-darkPrimary">Sessions: {user.name}</h2>
          {sessions.length > 0 && (
            <button onClick={handleRevokeAll} className="px-2.5 py-1 text-xs font-medium text-red-600 border border-red-200 dark:border-red-800 rounded-md hover:bg-red-50 dark:hover:bg-red-900/20">
              Revoke Semua
            </button>
          )}
        </div>
        {loading ? (
          <p className="text-sm text-text-secondary">Memuat...</p>
        ) : sessions.length === 0 ? (
          <p className="text-sm text-text-secondary">Tidak ada session aktif.</p>
        ) : (
          <div className="space-y-2 max-h-[300px] overflow-y-auto">
            {sessions.map((s) => (
              <div key={s.id} className="flex items-center justify-between p-3 rounded-lg bg-gray-50 dark:bg-[#111] text-xs">
                <div className="space-y-1">
                  <p className="text-text-primary dark:text-text-darkPrimary font-mono">{s.ipAddress || 'Unknown IP'}</p>
                  <p className="text-text-secondary truncate max-w-[250px]">{s.userAgent || 'Unknown'}</p>
                  <p className="text-text-secondary">Expires: {new Date(s.expiresAt).toLocaleString('id-ID')}</p>
                </div>
                <button onClick={() => handleRevoke(s.id)} className="px-2 py-1 text-red-600 border border-red-200 dark:border-red-800 rounded hover:bg-red-50 dark:hover:bg-red-900/20">
                  Revoke
                </button>
              </div>
            ))}
          </div>
        )}
        <div className="flex justify-end pt-2">
          <button onClick={onClose} className="px-4 py-2 text-sm text-text-secondary rounded-lg hover:bg-gray-100 dark:hover:bg-[#111] transition-colors">Tutup</button>
        </div>
      </div>
    </ModalOverlay>
  );
}

// ─── Delete Confirm ───
function DeleteConfirmModal({ user, onClose, onSuccess }: { user: UserItem; onClose: () => void; onSuccess: () => void }) {
  const { removeUser, loading } = useRemoveUser();
  const [error, setError] = useState('');

  const handleDelete = async () => {
    setError('');
    try {
      await removeUser(user.id);
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Gagal menghapus user');
    }
  };

  return (
    <ModalOverlay onClose={onClose}>
      <h2 className="text-lg font-heading font-bold text-red-600 mb-4">Hapus Pengguna</h2>
      <p className="text-sm text-text-primary dark:text-text-darkPrimary mb-2">
        Yakin ingin menghapus <strong>{user.name}</strong> ({user.email})?
      </p>
      <p className="text-xs text-text-secondary mb-4">Tindakan ini tidak dapat dibatalkan. Semua data yang terhubung dengan user ini mungkin terdampak.</p>
      {error && <div className="mb-3 p-2 text-xs bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-lg">{error}</div>}
      <div className="flex gap-2 justify-end">
        <button onClick={onClose} className="px-4 py-2 text-sm text-text-secondary rounded-lg hover:bg-gray-100 dark:hover:bg-[#111] transition-colors">Batal</button>
        <button onClick={handleDelete} disabled={loading} className="px-4 py-2 text-sm text-white bg-red-600 rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50">
          {loading ? 'Menghapus...' : 'Hapus Permanen'}
        </button>
      </div>
    </ModalOverlay>
  );
}

// ══════════════════════════════════════════
// HELPERS & ICONS
// ══════════════════════════════════════════

function FormField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <label className="text-sm font-medium text-text-primary dark:text-text-darkPrimary">{label}</label>
      {children}
      <style>{`
        .modal-input {
          width: 100%;
          padding: 0.5rem 0.75rem;
          border-radius: 0.5rem;
          border: 1px solid var(--border-light, #e5e7eb);
          background: white;
          font-size: 0.875rem;
          color: var(--text-primary, #111);
          outline: none;
          transition: box-shadow 0.15s;
        }
        .modal-input:focus {
          box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.15);
        }
        .dark .modal-input {
          border-color: var(--border-dark, #333);
          background: #111;
          color: var(--text-darkPrimary, #f5f5f5);
        }
      `}</style>
    </div>
  );
}

function ActionButton({ children, title, onClick, disabled = false, className = '' }: { children: React.ReactNode; title: string; onClick: () => void; disabled?: boolean; className?: string }) {
  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={`p-1.5 rounded-md text-text-secondary hover:bg-gray-100 dark:hover:bg-[#1a1a1a] transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${className}`}
    >
      {children}
    </button>
  );
}

// ══════════════════════════════════════════
// TAB 4: HAK AKSES MENU
// ══════════════════════════════════════════

const MENU_LABELS: Record<string, { label: string; description: string }> = Object.fromEntries(
  ALL_MENU_ITEMS.map((item) => [item.key, { label: item.label, description: item.desc }])
);
const MENU_ICONS: Record<string, React.ReactNode> = Object.fromEntries(
  ALL_MENU_ITEMS.map((item) => [item.key, item.icon])
);

function PermissionsTab() {
  const { user: currentUser } = useAuth();
  const isSuperAdminActor = currentUser?.role === 'admin';
  const { roles, fetchRoles } = useRoles();
  const { data, loading, saving, fetchPermissions, updatePermissions } = useRoleMenuPermissions();
  const { saving: userSaving, updateUserPermissions } = useUserMenuPermissions();
  const { users: allUsers, fetchUsers } = useUsersDropdown();
  const [selectedRole, setSelectedRole] = useState<string>('');
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [showMasterRoleModal, setShowMasterRoleModal] = useState(false);
  // Local optimistic state for instant toggle feedback
  const [localMenus, setLocalMenus] = useState<Record<string, string[]>>({});

  // ── User-level permissions state ──
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [userSearch, setUserSearch] = useState('');
  const [localUserMenus, setLocalUserMenus] = useState<Record<string, string[]>>({});
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  // Track which mode is active: 'role' or 'user'
  const [activeMode, setActiveMode] = useState<'role' | 'user'>('role');

  useEffect(() => {
    fetchRoles();
    fetchPermissions();
    fetchUsers();
    const onRolesUpdated = () => {
      fetchRoles();
      fetchPermissions();
    };
    window.addEventListener('mandaapp:roles-updated', onRolesUpdated);
    return () => window.removeEventListener('mandaapp:roles-updated', onRolesUpdated);
  }, [fetchRoles, fetchPermissions, fetchUsers]);

  // Sync server data into local state when data changes
  useEffect(() => {
    if (data?.permissions) {
      setLocalMenus(data.permissions);
    }
    if (data?.userPermissions) {
      setLocalUserMenus(data.userPermissions);
    }
  }, [data]);

  // Auto-select first non-admin role
  useEffect(() => {
    if (!selectedRole && roles.length > 0) {
      const firstNonAdmin = roles.find((r) => r.value !== 'admin');
      if (firstNonAdmin) setSelectedRole(firstNonAdmin.value);
    }
  }, [roles, selectedRole]);

  const currentMenus = localMenus[selectedRole] || [];
  const rawAllMenus = data?.allMenus || [];
  const orderedKnownMenus = ALL_MENU_ITEMS.map((item) => item.key).filter((k) => rawAllMenus.includes(k));
  const allMenus = [...orderedKnownMenus, ...rawAllMenus.filter((k) => !orderedKnownMenus.includes(k))];
  const isAdmin = selectedRole === 'admin';

  const handleToggle = async (menuKey: string) => {
    if (isAdmin) return;
    setSuccessMsg('');
    setErrorMsg('');

    const newMenus = currentMenus.includes(menuKey)
      ? currentMenus.filter((m) => m !== menuKey)
      : [...currentMenus, menuKey];

    // Optimistic update — instantly reflect in UI
    setLocalMenus((prev) => ({ ...prev, [selectedRole]: newMenus }));

    try {
      await updatePermissions(selectedRole, newMenus);
      setSuccessMsg('Hak akses berhasil disimpan!');
      setTimeout(() => setSuccessMsg(''), 2500);
    } catch (err: any) {
      // Revert on error
      setLocalMenus((prev) => ({ ...prev, [selectedRole]: currentMenus }));
      setErrorMsg(err?.message || 'Gagal menyimpan perubahan');
      setTimeout(() => setErrorMsg(''), 5000);
    }
  };

  // ── User-level permission handlers ──
  const selectedUser = allUsers.find(u => u.id === selectedUserId);
  const userCurrentMenus = localUserMenus[selectedUserId] || [];
  const hasUserOverride = selectedUserId ? !!localUserMenus[selectedUserId] : false;

  const handleUserToggle = async (menuKey: string) => {
    if (!selectedUserId) return;
    setSuccessMsg('');
    setErrorMsg('');

    const current = localUserMenus[selectedUserId] || [];
    const newMenus = current.includes(menuKey)
      ? current.filter((m) => m !== menuKey)
      : [...current, menuKey];

    // Optimistic
    setLocalUserMenus((prev) => ({ ...prev, [selectedUserId]: newMenus }));

    try {
      const result = await updateUserPermissions(selectedUserId, newMenus);
      if (result.userPermissions) setLocalUserMenus(result.userPermissions);
      setSuccessMsg('Hak akses pengguna berhasil disimpan!');
      setTimeout(() => setSuccessMsg(''), 2500);
    } catch (err: any) {
      setLocalUserMenus((prev) => ({ ...prev, [selectedUserId]: current }));
      setErrorMsg(err?.message || 'Gagal menyimpan perubahan');
      setTimeout(() => setErrorMsg(''), 5000);
    }
  };

  const handleRemoveUserOverride = async () => {
    if (!selectedUserId) return;
    setSuccessMsg('');
    setErrorMsg('');

    const backup = localUserMenus[selectedUserId];
    // Optimistic
    setLocalUserMenus((prev) => {
      const next = { ...prev };
      delete next[selectedUserId];
      return next;
    });

    try {
      const result = await updateUserPermissions(selectedUserId, null);
      if (result.userPermissions) setLocalUserMenus(result.userPermissions);
      setSuccessMsg('Override dihapus — pengguna kembali ke hak akses role.');
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch (err: any) {
      if (backup) setLocalUserMenus((prev) => ({ ...prev, [selectedUserId]: backup }));
      setErrorMsg(err?.message || 'Gagal menghapus override');
      setTimeout(() => setErrorMsg(''), 5000);
    }
  };

  const handleInitUserOverride = async () => {
    if (!selectedUserId || !selectedUser) return;
    // Initialize with the user's current role menus
    const roleMenus = localMenus[selectedUser.role] || [];
    setLocalUserMenus((prev) => ({ ...prev, [selectedUserId]: [...roleMenus] }));

    try {
      const result = await updateUserPermissions(selectedUserId, roleMenus);
      if (result.userPermissions) setLocalUserMenus(result.userPermissions);
      setSuccessMsg('Override aktif — sesuaikan menu yang diinginkan.');
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch (err: any) {
      setLocalUserMenus((prev) => {
        const next = { ...prev };
        delete next[selectedUserId];
        return next;
      });
      setErrorMsg(err?.message || 'Gagal mengaktifkan override');
      setTimeout(() => setErrorMsg(''), 5000);
    }
  };

  // Filtered users for dropdown search (non-Super Admin cannot override Super Admin accounts)
  const filteredUsers = allUsers.filter(u =>
    (isSuperAdminActor || u.role !== 'admin') &&
    (u.name?.toLowerCase().includes(userSearch.toLowerCase()) ||
    u.email?.toLowerCase().includes(userSearch.toLowerCase()))
  );

  // Count users with overrides
  const overrideCount = Object.keys(localUserMenus).length;

  if (loading && Object.keys(localMenus).length === 0) {
    return (
      <div className="bg-white dark:bg-[#0a0a0a] border border-border-light dark:border-border-dark rounded-xl p-12 text-center text-text-secondary">
        <svg className="animate-spin h-5 w-5 text-primary mx-auto mb-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
        </svg>
        Memuat konfigurasi...
      </div>
    );
  }

  // Active menu list for right panel
  const rightPanelMenus = activeMode === 'user' && selectedUserId
    ? (hasUserOverride ? userCurrentMenus : [])
    : currentMenus;

  const roleMetaMap = new Map(roles.map((r) => [r.value, r]));
  const rightPanelTitle = activeMode === 'user' && selectedUser
    ? selectedUser.name
    : (roleMetaMap.get(selectedRole)?.label || ROLE_LABELS[selectedRole] || selectedRole);

  const rightPanelSubtitle = activeMode === 'user'
    ? (hasUserOverride
        ? 'Hak akses individual aktif — role diabaikan untuk pengguna ini.'
        : 'Belum ada override. Klik "Aktifkan Override" untuk mulai.')
    : (isAdmin ? 'Super Admin memiliki akses ke semua menu (tidak dapat diubah).' : 'Aktifkan/nonaktifkan menu yang tersedia untuk role ini.');

  const canToggleRight = activeMode === 'user'
    ? (selectedUserId && hasUserOverride && (isSuperAdminActor || selectedUser?.role !== 'admin'))
    : !isAdmin;

  return (
    <div className="space-y-4">
      {/* Fixed-height feedback area — prevents layout shift */}
      <div className="h-10 flex items-center">
        {successMsg && (
          <div className="p-2 px-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg text-sm text-green-700 dark:text-green-400 flex items-center gap-2">
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5"/></svg>
            {successMsg}
          </div>
        )}
        {errorMsg && (
          <div className="p-2 px-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-sm text-red-600 dark:text-red-400">
            {errorMsg}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-4">
        {/* ══ Left Panel: Role selector + User selector ══ */}
        <div className="space-y-4">
          {/* Role selector */}
          <div className="bg-white dark:bg-[#0a0a0a] border border-border-light dark:border-border-dark rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-border-light dark:border-border-dark flex items-center justify-between gap-2">
              <h3 className="font-semibold text-sm text-text-primary dark:text-text-darkPrimary">Pilih Role</h3>
              <button
                type="button"
                onClick={() => setShowMasterRoleModal(true)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                title="Tambah / Edit nama / Hapus master jenis tugas tambahan"
              >
                <SlidersHorizontal size={13} /> Kelola Jenis
              </button>
            </div>
            <MasterRoleModal
              isOpen={showMasterRoleModal}
              onClose={() => setShowMasterRoleModal(false)}
              onRolesChanged={() => {
                fetchRoles();
                fetchPermissions();
              }}
            />
            <div className="p-2 space-y-1">
              {roles.map((r) => (
                <button
                  key={r.value}
                  onClick={() => { setSelectedRole(r.value); setActiveMode('role'); setSuccessMsg(''); setErrorMsg(''); }}
                  className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors duration-150 flex items-center justify-between ${
                    activeMode === 'role' && selectedRole === r.value
                      ? 'bg-primary/10 text-primary dark:bg-primary/20'
                      : 'text-text-secondary hover:bg-gray-50 dark:hover:bg-[#111] hover:text-text-primary dark:hover:text-text-darkPrimary'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full transition-colors duration-150 ${
                      activeMode === 'role' && selectedRole === r.value ? 'bg-primary' : 'bg-gray-300 dark:bg-gray-600'
                    }`} />
                    {r.label}
                  </span>
                  {r.value === 'admin' && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-800 text-text-secondary">Full</span>
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* ── User-level permissions selector ── */}
          <div className="bg-white dark:bg-[#0a0a0a] border-2 border-amber-200 dark:border-amber-800/50 rounded-xl overflow-visible">
            <div className="px-4 py-3 border-b border-amber-100 dark:border-amber-800/30 bg-amber-50/50 dark:bg-amber-900/10 rounded-t-[10px]">
              <div className="flex items-center gap-2">
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-amber-600 dark:text-amber-400">
                  <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>
                </svg>
                <h3 className="font-semibold text-sm text-amber-800 dark:text-amber-300">Hak Akses per Pengguna</h3>
                {overrideCount > 0 && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-200 dark:bg-amber-800 text-amber-800 dark:text-amber-200 font-bold">{overrideCount}</span>
                )}
              </div>
              <p className="text-[11px] text-amber-600 dark:text-amber-400/70 mt-1">Override hak akses role untuk pengguna tertentu</p>
            </div>

            <div className="p-3 space-y-2">
              {/* Custom dropdown with search */}
              <div className="relative">
                <button
                  onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                  className={`w-full text-left px-3 py-2.5 rounded-lg border text-sm transition-colors duration-150 flex items-center justify-between ${
                    activeMode === 'user' && selectedUserId
                      ? 'border-amber-300 dark:border-amber-700 bg-amber-50/50 dark:bg-amber-900/10'
                      : 'border-border-light dark:border-border-dark bg-white dark:bg-[#111]'
                  }`}
                >
                  <span className={selectedUser ? 'text-text-primary dark:text-text-darkPrimary font-medium' : 'text-text-secondary'}>
                    {selectedUser ? (
                      <span className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-400 flex items-center justify-center text-[10px] font-bold">
                          {selectedUser.name?.charAt(0) || '?'}
                        </span>
                        <span className="truncate">{selectedUser.name}</span>
                        {localUserMenus[selectedUser.id] && (
                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-200 dark:bg-amber-800 text-amber-800 dark:text-amber-200 font-bold shrink-0">OVERRIDE</span>
                        )}
                      </span>
                    ) : 'Pilih pengguna...'}
                  </span>
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={`transition-transform ${userDropdownOpen ? 'rotate-180' : ''}`}>
                    <path d="m6 9 6 6 6-6"/>
                  </svg>
                </button>

                {userDropdownOpen && (
                  <div className="absolute z-50 mt-1 w-full bg-white dark:bg-[#111] border border-border-light dark:border-border-dark rounded-lg shadow-xl max-h-[400px] flex flex-col overflow-hidden">
                    <div className="p-2 border-b border-border-light dark:border-border-dark shrink-0">
                      <input
                        type="text"
                        placeholder="Cari nama atau email..."
                        value={userSearch}
                        onChange={(e) => setUserSearch(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-md border border-border-light dark:border-border-dark bg-gray-50 dark:bg-[#0a0a0a] text-sm text-text-primary dark:text-text-darkPrimary placeholder-text-secondary focus:outline-none focus:ring-1 focus:ring-amber-400"
                        autoFocus
                      />
                    </div>
                    <div className="overflow-y-auto flex-1">
                      {filteredUsers.length === 0 ? (
                        <div className="px-3 py-4 text-center text-xs text-text-secondary">Tidak ditemukan</div>
                      ) : (
                        filteredUsers.map((u) => (
                          <button
                            key={u.id}
                            onClick={() => {
                              setSelectedUserId(u.id);
                              setActiveMode('user');
                              setUserDropdownOpen(false);
                              setUserSearch('');
                              setSuccessMsg('');
                              setErrorMsg('');
                            }}
                            className={`w-full text-left px-3 py-2 text-sm flex items-center gap-2 hover:bg-gray-50 dark:hover:bg-white/5 transition-colors ${
                              selectedUserId === u.id ? 'bg-amber-50 dark:bg-amber-900/10' : ''
                            }`}
                          >
                            <span className="w-6 h-6 rounded-full bg-gray-100 dark:bg-gray-800 text-text-secondary flex items-center justify-center text-[10px] font-bold shrink-0">
                              {u.name?.charAt(0) || '?'}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="font-medium text-text-primary dark:text-text-darkPrimary truncate flex items-center gap-1.5">
                                {u.name}
                                {localUserMenus[u.id] && (
                                  <span className="text-[8px] px-1 py-0.5 rounded bg-amber-200 dark:bg-amber-800 text-amber-800 dark:text-amber-200 font-bold shrink-0">OVR</span>
                                )}
                              </div>
                              <div className="text-[11px] text-text-secondary truncate">{u.email} · {ROLE_LABELS[u.role] || u.role}</div>
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Users with active overrides list */}
              {overrideCount > 0 && (
                <div className="space-y-1">
                  <p className="text-[10px] font-semibold text-amber-600 dark:text-amber-400 uppercase tracking-wider px-1">Override Aktif</p>
                  {Object.keys(localUserMenus).map(uid => {
                    const u = allUsers.find(usr => usr.id === uid);
                    if (!u) return null;
                    return (
                      <button
                        key={uid}
                        onClick={() => { setSelectedUserId(uid); setActiveMode('user'); setSuccessMsg(''); setErrorMsg(''); }}
                        className={`w-full text-left px-2.5 py-2 rounded-lg text-xs font-medium transition-colors duration-150 flex items-center gap-2 ${
                          activeMode === 'user' && selectedUserId === uid
                            ? 'bg-amber-100 dark:bg-amber-900/30 text-amber-800 dark:text-amber-300'
                            : 'text-text-secondary hover:bg-gray-50 dark:hover:bg-[#111]'
                        }`}
                      >
                        <span className="w-5 h-5 rounded-full bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-400 flex items-center justify-center text-[9px] font-bold shrink-0">
                          {u.name?.charAt(0) || '?'}
                        </span>
                        <span className="truncate">{u.name}</span>
                        <span className="text-[9px] px-1 py-0.5 rounded bg-amber-200/60 dark:bg-amber-800/40 text-amber-700 dark:text-amber-300 ml-auto shrink-0">
                          {localUserMenus[uid]?.length || 0} menu
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ══ Right Panel: Menu toggles ══ */}
        <div className="bg-white dark:bg-[#0a0a0a] border border-border-light dark:border-border-dark rounded-xl overflow-hidden">
          <div className={`px-4 py-3 border-b flex items-center justify-between ${
            activeMode === 'user'
              ? 'border-amber-100 dark:border-amber-800/30 bg-amber-50/30 dark:bg-amber-900/5'
              : 'border-border-light dark:border-border-dark'
          }`}>
            <div>
              <h3 className="font-semibold text-sm text-text-primary dark:text-text-darkPrimary flex items-center gap-2">
                Menu untuk: <span className={activeMode === 'user' ? 'text-amber-600 dark:text-amber-400' : 'text-primary'}>{rightPanelTitle}</span>
                {activeMode === 'user' && hasUserOverride && (
                  <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-amber-200 dark:bg-amber-800 text-amber-800 dark:text-amber-200 font-bold">INDIVIDUAL</span>
                )}
              </h3>
              <p className="text-xs text-text-secondary mt-0.5">
                {rightPanelSubtitle}
              </p>
            </div>
            {activeMode === 'user' && selectedUserId && (
              <div className="flex items-center gap-2 shrink-0">
                {hasUserOverride ? (
                  <button
                    onClick={handleRemoveUserOverride}
                    disabled={userSaving}
                    className="px-3 py-1.5 text-xs font-medium text-red-600 border border-red-200 dark:border-red-800 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors disabled:opacity-50"
                  >
                    Hapus Override
                  </button>
                ) : (
                  <button
                    onClick={handleInitUserOverride}
                    disabled={userSaving}
                    className="px-3 py-1.5 text-xs font-medium text-amber-700 dark:text-amber-400 border border-amber-300 dark:border-amber-700 rounded-lg hover:bg-amber-50 dark:hover:bg-amber-900/20 transition-colors disabled:opacity-50"
                  >
                    Aktifkan Override
                  </button>
                )}
              </div>
            )}
          </div>

          {activeMode === 'user' && selectedUserId && !hasUserOverride ? (
            <div className="p-8 text-center">
              <div className="w-12 h-12 rounded-full bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto mb-3">
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
              </div>
              <p className="text-sm font-medium text-text-primary dark:text-text-darkPrimary mb-1">
                Pengguna ini menggunakan hak akses role: <span className="text-primary font-semibold">{roleMetaMap.get(selectedUser?.role || '')?.label || ROLE_LABELS[selectedUser?.role || ''] || selectedUser?.role}</span>
              </p>
              <p className="text-xs text-text-secondary mb-4">
                Klik "Aktifkan Override" untuk menentukan hak akses khusus yang menggantikan hak akses role.
              </p>
            </div>
          ) : (
            <div className="p-4 grid gap-2">
              {allMenus.map((menuKey) => {
                const menuInfo = MENU_LABELS[menuKey] || { label: menuKey, description: '' };
                const isEnabled = activeMode === 'user'
                  ? userCurrentMenus.includes(menuKey)
                  : currentMenus.includes(menuKey);
                const isDisabled = activeMode === 'role' ? isAdmin : !canToggleRight;
                return (
                  <div
                    key={menuKey}
                    onClick={() => {
                      if (isDisabled) return;
                      if (activeMode === 'user') handleUserToggle(menuKey);
                      else handleToggle(menuKey);
                    }}
                    className={`flex items-center justify-between p-3 rounded-lg border border-border-light dark:border-border-dark select-none ${
                      isDisabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer hover:bg-gray-50 dark:hover:bg-[#111]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors duration-150 ${
                        isEnabled
                          ? (activeMode === 'user' ? 'bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400' : 'bg-primary/10 text-primary')
                          : 'bg-gray-100 dark:bg-gray-800 text-text-secondary'
                      }`}>
                        {MENU_ICONS[menuKey] || <MenuItemIcon menuKey={menuKey} />}
                      </div>
                      <div>
                        <div className="text-sm font-medium text-text-primary dark:text-text-darkPrimary">
                          {menuInfo.label}
                        </div>
                        <div className="text-xs text-text-secondary">
                          {menuInfo.description}
                        </div>
                      </div>
                    </div>
                    {/* Toggle switch */}
                    <div
                      className={`relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition-colors duration-150 ${
                        isEnabled
                          ? (activeMode === 'user' ? 'bg-amber-500' : 'bg-primary')
                          : 'bg-gray-300 dark:bg-gray-600'
                      } ${isDisabled ? 'cursor-not-allowed' : 'cursor-pointer'}`}
                    >
                      <span
                        className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform duration-150 ease-in-out ${
                          isEnabled ? 'translate-x-[22px]' : 'translate-x-[3px]'
                        }`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function MenuItemIcon({ menuKey }: { menuKey: string }) {
  const props = { width: 16, height: 16, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  switch (menuKey) {
    case 'overview': return <svg {...props} xmlns="http://www.w3.org/2000/svg"><rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/></svg>;
    case 'news': return <svg {...props} xmlns="http://www.w3.org/2000/svg"><path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2Zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2"/></svg>;
    case 'calendar': return <svg {...props} xmlns="http://www.w3.org/2000/svg"><path d="M8 2v4"/><path d="M16 2v4"/><path d="M3 10h18"/><rect width="18" height="18" x="3" y="4" rx="2"/></svg>;
    case 'student-card': return <svg {...props} xmlns="http://www.w3.org/2000/svg"><rect width="18" height="14" x="3" y="5" rx="2"/><path d="M7 15h0M2 9h20"/></svg>;
    case 'gallery': return <svg {...props} xmlns="http://www.w3.org/2000/svg"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>;
    case 'contacts': return <svg {...props} xmlns="http://www.w3.org/2000/svg"><rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>;
    case 'settings': return <svg {...props} xmlns="http://www.w3.org/2000/svg"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></svg>;
    case 'users': return <svg {...props} xmlns="http://www.w3.org/2000/svg"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>;
    default: return <svg {...props} xmlns="http://www.w3.org/2000/svg"><circle cx="12" cy="12" r="10"/></svg>;
  }
}

// ─── SVG Icons (inline to avoid dependency) ───
function SearchIcon({ className = '' }: { className?: string }) {
  return <svg className={className} xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>;
}
function UsersIcon() {
  return <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>;
}
function ClipboardIcon() {
  return <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect width="8" height="4" x="8" y="2" rx="1" ry="1"/></svg>;
}
function MonitorIcon() {
  return <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="20" height="14" x="2" y="3" rx="2"/><line x1="8" x2="16" y1="21" y2="21"/><line x1="12" x2="12" y1="17" y2="21"/></svg>;
}
function PlusIcon() {
  return <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"/><path d="M12 5v14"/></svg>;
}
function ShieldIcon() {
  return <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/></svg>;
}
function KeyIcon() {
  return <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m15.5 7.5 2.3 2.3a1 1 0 0 0 1.4 0l2.1-2.1a1 1 0 0 0 0-1.4L19 4"/><path d="m21 2-9.6 9.6"/><circle cx="7.5" cy="15.5" r="5.5"/></svg>;
}
function BanIcon() {
  return <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/></svg>;
}
function UnlockIcon() {
  return <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/></svg>;
}
function TrashIcon() {
  return <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>;
}
function LockIcon() {
  return <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>;
}

// ══════════════════════════════════════════
// TAB: PERSETUJUAN REGISTRASI PEGAWAI
// ══════════════════════════════════════════
function RegistrationsTab({ onPendingUpdated }: { onPendingUpdated?: () => void }) {
  const {
    registrations,
    unlinkedEmployees,
    adminWaInfo,
    loading,
    acting,
    fetchRegistrations,
    approveRegistration,
    rejectRegistration,
  } = useEmployeeRegistrations();
  const navigate = useNavigate();

  const [filterStatus, setFilterStatus] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [approveTarget, setApproveTarget] = useState<EmployeeRegistrationItem | null>(null);
  const [selectedEmpId, setSelectedEmpId] = useState<string>('');
  const [rejectTarget, setRejectTarget] = useState<EmployeeRegistrationItem | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  useEffect(() => {
    fetchRegistrations();
  }, [fetchRegistrations]);

  const openApproveModal = (reg: EmployeeRegistrationItem) => {
    setApproveTarget(reg);
    const matched = reg.nipOptional
      ? unlinkedEmployees.find((e: UnlinkedEmployeeOption) => e.nip?.trim() === reg.nipOptional?.trim())
      : undefined;
    setSelectedEmpId(matched?.id || '');
  };

  const handleConfirmApprove = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!approveTarget) return;
    try {
      const res = await approveRegistration(approveTarget.id, selectedEmpId || undefined);
      toast.success(
        res.emailSent
          ? `Akun ${approveTarget.fullName} disetujui (${res.roleLabel}) & notifikasi dikirim ke email!`
          : `Akun ${approveTarget.fullName} disetujui (${res.roleLabel}). Email SMTP belum terkonfigurasi.`
      );
      setApproveTarget(null);
      await fetchRegistrations();
      onPendingUpdated?.();
    } catch (err: any) {
      toast.error(err?.message || 'Gagal menyetujui registrasi');
    }
  };

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    try {
      await rejectRegistration(rejectTarget.id, rejectReason.trim() || undefined);
      toast.success(`Pengajuan ${rejectTarget.fullName} ditolak`);
      setRejectTarget(null);
      setRejectReason('');
      await fetchRegistrations();
      onPendingUpdated?.();
    } catch (err: any) {
      toast.error(err?.message || 'Gagal menolak registrasi');
    }
  };

  const filtered = registrations.filter((r) => filterStatus === 'all' || r.status === filterStatus);

  const buildApplicantWaUrl = (reg: EmployeeRegistrationItem) => {
    const digits = (reg.phoneWa || '').replace(/[^0-9]/g, '');
    if (!digits) return null;
    const normalized = digits.startsWith('0') ? `62${digits.slice(1)}` : digits;
    return `https://wa.me/${normalized}`;
  };

  return (
    <div className="space-y-4">
      {/* Info Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#F2F6F4] dark:bg-[#182921] border border-[#DCE5E0] dark:border-[#273B31] rounded-2xl p-4">
        <div className="space-y-1">
          <h3 className="text-sm font-bold text-[#0F1F18] dark:text-[#EDF4F0] flex items-center gap-2">
            <UserCheck size={16} className="text-primary" /> Persetujuan Registrasi Akun Pegawai (Google OAuth)
          </h3>
          <p className="text-xs text-[#4A6156] dark:text-[#9BB2A7]">
            Kontak WA Admin yang dikirim pada bukti registrasi pendaftar:{' '}
            {adminWaInfo.number ? (
              <strong className="text-[#0F1F18] dark:text-white">
                {adminWaInfo.number} ({adminWaInfo.source === 'admin_registration_wa' ? 'Khusus Admin Verifikator' : 'Fallback WA Sekolah'})
              </strong>
            ) : (
              <span className="text-amber-600 font-semibold">Belum diatur</span>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => navigate('/dashboard/settings')}
            className="px-3 py-2 rounded-xl text-xs font-semibold border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] text-[#0F1F18] dark:text-[#EDF4F0] hover:bg-gray-50"
          >
            Atur No. WA Admin
          </button>
          <button
            type="button"
            onClick={() => fetchRegistrations()}
            className="p-2 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] text-[#4A6156] hover:text-primary"
            title="Muat ulang"
          >
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* Filter Chips */}
      <div className="flex flex-wrap gap-2">
        {[
          { key: 'all' as const, label: 'Semua' },
          { key: 'pending' as const, label: 'Menunggu Approval' },
          { key: 'approved' as const, label: 'Disetujui' },
          { key: 'rejected' as const, label: 'Ditolak' },
        ].map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilterStatus(f.key)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
              filterStatus === f.key
                ? 'bg-primary text-white'
                : 'bg-white dark:bg-[#121D18] text-[#4A6156] dark:text-[#9BB2A7] border border-[#DCE5E0] dark:border-[#273B31]'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* List */}
      <div className="bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-2xl overflow-hidden shadow-sm">
        {loading ? (
          <div className="py-12 text-center text-sm text-[#4A6156]">Memuat daftar pengajuan...</div>
        ) : filtered.length === 0 ? (
          <div className="py-12 text-center text-sm text-[#4A6156]">Belum ada data pengajuan registrasi pada filter ini.</div>
        ) : (
          <div className="divide-y divide-[#DCE5E0]/70 dark:divide-[#273B31]">
            {filtered.map((reg) => {
              const waHref = buildApplicantWaUrl(reg);
              return (
                <div key={reg.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F2F6F4]/40 dark:hover:bg-[#182921]/30">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-[#D1FAE5] dark:bg-emerald-950/60 text-[#065F46] dark:text-emerald-300 flex items-center justify-center text-sm font-bold uppercase shrink-0">
                      {reg.fullName?.charAt(0) || '?'}
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-sm text-[#0F1F18] dark:text-[#EDF4F0]">{reg.fullName}</span>
                        {reg.status === 'pending' && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300">
                            <Clock size={11} /> Menunggu
                          </span>
                        )}
                        {reg.status === 'approved' && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
                            <CheckCircle2 size={11} /> Disetujui
                          </span>
                        )}
                        {reg.status === 'rejected' && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400">
                            <XCircle size={11} /> Ditolak
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#4A6156] dark:text-[#9BB2A7] break-all">{reg.email}</p>
                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#4A6156] dark:text-[#9BB2A7]">
                        {reg.nipOptional && <span className="font-mono">NIP: {reg.nipOptional}</span>}
                        {reg.phoneWa && (
                          waHref ? (
                            <a href={waHref} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-green-600 dark:text-green-400 font-semibold hover:underline">
                              <MessageCircle size={12} /> {reg.phoneWa}
                            </a>
                          ) : (
                            <span>WA: {reg.phoneWa}</span>
                          )
                        )}
                        {reg.createdAt && (
                          <span>Diajukan: {new Date(reg.createdAt).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}</span>
                        )}
                      </div>
                      {reg.rejectionReason && (
                        <p className="text-xs text-red-600 dark:text-red-400">Alasan: {reg.rejectionReason}</p>
                      )}
                    </div>
                  </div>

                  {reg.status !== 'approved' && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => openApproveModal(reg)}
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors"
                      >
                        <CheckCircle2 size={14} /> Setujui
                      </button>
                      {reg.status !== 'rejected' && (
                        <button
                          type="button"
                          onClick={() => { setRejectTarget(reg); setRejectReason(''); }}
                          className="px-3.5 py-2 rounded-xl border border-red-200 dark:border-red-900/50 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 text-xs font-bold flex items-center gap-1.5 transition-colors"
                        >
                          <XCircle size={14} /> Tolak
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Approve Modal */}
      {approveTarget && (
        <ModalOverlay onClose={() => !acting && setApproveTarget(null)}>
          <h2 className="text-lg font-heading font-bold text-text-primary dark:text-text-darkPrimary mb-2">
            Setujui Akun Pegawai
          </h2>
          <p className="text-xs text-text-secondary mb-4">
            Menyetujui <strong>{approveTarget.fullName}</strong> ({approveTarget.email}). Sistem akan mengaktifkan akun &amp; mengirim email pemberitahuan beserta nama pengguna dan password yang dibuat.
          </p>
          <form onSubmit={handleConfirmApprove} className="space-y-4">
            <FormField label="Tautkan ke Data Pegawai (Opsional)">
              <select
                value={selectedEmpId}
                onChange={(e) => setSelectedEmpId(e.target.value)}
                className="modal-input"
              >
                <option value="">-- Tidak ditautkan dulu (Role awal: Guru) --</option>
                {unlinkedEmployees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name} — {emp.type} (NIP: {emp.nip})
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-text-secondary mt-1 flex items-center gap-1">
                <Link2 size={11} /> Jika ditautkan, role akun otomatis mengikuti Jenis Pegawai &amp; Tugas Tambahan di Data Pegawai.
              </p>
            </FormField>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={acting}
                onClick={() => setApproveTarget(null)}
                className="px-4 py-2 text-sm text-text-secondary rounded-lg hover:bg-gray-100 dark:hover:bg-[#111]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={acting}
                className="px-4 py-2 text-sm text-white font-semibold bg-emerald-600 rounded-lg hover:bg-emerald-700 disabled:opacity-50"
              >
                {acting ? 'Memproses...' : 'Setujui & Kirim Email'}
              </button>
            </div>
          </form>
        </ModalOverlay>
      )}

      {/* Reject Modal */}
      {rejectTarget && (
        <ModalOverlay onClose={() => !acting && setRejectTarget(null)}>
          <h2 className="text-lg font-heading font-bold text-red-600 mb-2">Tolak Pengajuan Registrasi</h2>
          <p className="text-xs text-text-secondary mb-4">
            Pendaftar: <strong>{rejectTarget.fullName}</strong> ({rejectTarget.email})
          </p>
          <form onSubmit={handleConfirmReject} className="space-y-4">
            <FormField label="Alasan Penolakan (Opsional)">
              <textarea
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Contoh: Email belum terdaftar sebagai pegawai MAN 2 Lombok Timur."
                className="modal-input"
              />
            </FormField>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={acting}
                onClick={() => setRejectTarget(null)}
                className="px-4 py-2 text-sm text-text-secondary rounded-lg hover:bg-gray-100 dark:hover:bg-[#111]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={acting}
                className="px-4 py-2 text-sm text-white font-semibold bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-50"
              >
                {acting ? 'Memproses...' : 'Tolak Registrasi'}
              </button>
            </div>
          </form>
        </ModalOverlay>
      )}
    </div>
  );
}
