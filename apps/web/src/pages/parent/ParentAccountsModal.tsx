import { useState, useEffect, useMemo } from 'react';
import { toast } from 'sonner';
import * as XLSX from 'xlsx';
import { useAuth } from '../../contexts/AuthContext';
import {
  X,
  KeyRound,
  Search,
  Sparkles,
  RefreshCw,
  Trash2,
  QrCode,
  Copy,
  Check,
  Download,
  Loader2,
  UserPlus,
  Users,
  ShieldAlert,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { apiClient } from '../../lib/api';
import { ConfirmSheet } from '../../components/mobile/ConfirmSheet';

interface ParentAccountRow {
  studentId: string;
  fullName: string;
  nis: string;
  nisn: string;
  classId: string | null;
  className: string;
  status: string;
  hasAccount: boolean;
  linkId: string | null;
  userId: string | null;
  parentName: string | null;
  parentEmail: string | null;
  initialPassword: string | null;
  passwordChanged: boolean;
  banned: boolean;
  linkCreatedAt: string | null;
  totalLinks: number;
}

interface ParentAccountsModalProps {
  isOpen: boolean;
  onClose: () => void;
  classes: Array<{ id: string; name: string }>;
  refreshSignal?: number;
  onOpenPrintQR: (
    students: Array<{
      id: string;
      fullName: string;
      nis?: string;
      nisn: string;
      className?: string;
    }>
  ) => void;
}

export const ParentAccountsModal = ({
  isOpen,
  onClose,
  classes,
  refreshSignal = 0,
  onOpenPrintQR,
}: ParentAccountsModalProps) => {
  const { user } = useAuth();
  const isWaliKelasScope = user?.role === 'wali_kelas';
  const [rows, setRows] = useState<ParentAccountRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedClassId, setSelectedClassId] = useState('');
  const [accountFilter, setAccountFilter] = useState<'all' | 'has' | 'missing'>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [busyAction, setBusyAction] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Reset password prompt state
  const [resetTarget, setResetTarget] = useState<ParentAccountRow | null>(null);
  const [customPw, setCustomPw] = useState('');
  const [resetLoading, setResetLoading] = useState(false);
  const [confirmAction, setConfirmAction] = useState<
    | { kind: 'bulkAll'; payload: { studentIds?: string[]; classId?: string; generateAllActive?: boolean } }
    | { kind: 'delete'; row: ParentAccountRow }
    | null
  >(null);

  const sortedClasses = useMemo(
    () => [...classes].sort((a, b) => a.name.localeCompare(b.name)),
    [classes]
  );

  const fetchAccounts = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (selectedClassId) params.set('classId', selectedClassId);
      const qs = params.toString();
      const data = await apiClient<ParentAccountRow[]>(
        `/parent-portal/admin/accounts${qs ? `?${qs}` : ''}`
      );
      setRows(Array.isArray(data) ? data : []);
    } catch (err: any) {
      toast.error(err?.message || 'Gagal memuat data akun orang tua.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isOpen || !isWaliKelasScope) return;
    if (sortedClasses.length === 1 && selectedClassId !== sortedClasses[0].id) {
      setSelectedClassId(sortedClasses[0].id);
    } else if (sortedClasses.length > 1 && selectedClassId && !sortedClasses.some((c) => c.id === selectedClassId)) {
      setSelectedClassId('');
    }
  }, [isOpen, isWaliKelasScope, sortedClasses, selectedClassId]);

  useEffect(() => {
    if (!isOpen) return;
    if (isWaliKelasScope && sortedClasses.length === 1 && !selectedClassId) return;
    fetchAccounts();
    setSelectedIds([]);
  }, [isOpen, selectedClassId, refreshSignal, isWaliKelasScope, sortedClasses.length]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      const matchSearch =
        !q ||
        r.fullName.toLowerCase().includes(q) ||
        r.nisn.toLowerCase().includes(q) ||
        r.nis.toLowerCase().includes(q) ||
        r.className.toLowerCase().includes(q);
      const matchAccount =
        accountFilter === 'all' ||
        (accountFilter === 'has' && r.hasAccount) ||
        (accountFilter === 'missing' && !r.hasAccount);
      return matchSearch && matchAccount;
    });
  }, [rows, search, accountFilter]);

  const stats = useMemo(() => {
    const total = rows.length;
    const active = rows.filter((r) => r.hasAccount).length;
    const missing = rows.filter(
      (r) => !r.hasAccount && r.nisn && !r.nisn.toUpperCase().startsWith('TEMP')
    ).length;
    const printable = rows.filter((r) => r.hasAccount && r.initialPassword).length;
    return { total, active, missing, printable };
  }, [rows]);

  const isNisnValid = (nisn?: string) =>
    Boolean(nisn && nisn.trim() && !nisn.trim().toUpperCase().startsWith('TEMP'));

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      toast.success('Disalin ke clipboard');
      setTimeout(() => setCopiedId((prev) => (prev === key ? null : prev)), 1500);
    } catch {
      toast.error('Gagal menyalin teks');
    }
  };

  const runBulkGenerate = async (payload: {
    studentIds?: string[];
    classId?: string;
    generateAllActive?: boolean;
  }) => {
    setBusyAction(true);
    try {
      const res = await apiClient<any>('/parent-portal/admin/generate-accounts', {
        method: 'POST',
        data: payload,
      });
      toast.success(
        res?.message || `${res?.createdCount || 0} akun orang tua berhasil dibuat.`
      );
      setSelectedIds([]);
      await fetchAccounts();
    } catch (err: any) {
      toast.error(err?.message || 'Gagal generate akun orang tua.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleBulkGenerate = async (payload: {
    studentIds?: string[];
    classId?: string;
    generateAllActive?: boolean;
  }) => {
    if (payload.generateAllActive) {
      setConfirmAction({ kind: 'bulkAll', payload });
      return;
    }
    await runBulkGenerate(payload);
  };

  const handleConfirmResetPassword = async (useAuto: boolean) => {
    if (!resetTarget) return;
    const trimmedCustom = customPw.trim();
    if (!useAuto && trimmedCustom.length < 8) {
      toast.error('Password custom minimal 8 karakter.');
      return;
    }

    setResetLoading(true);
    try {
      const res = await apiClient<any>('/parent-portal/admin/reset-password', {
        method: 'PUT',
        data: {
          linkId: resetTarget.linkId || undefined,
          studentId: resetTarget.studentId,
          ...(useAuto ? {} : { customPassword: trimmedCustom }),
        },
      });
      toast.success(
        `Password ${resetTarget.fullName} direset: ${res?.newPassword || '(tersimpan)'}`
      );
      setResetTarget(null);
      setCustomPw('');
      await fetchAccounts();
    } catch (err: any) {
      toast.error(err?.message || 'Gagal mereset password.');
    } finally {
      setResetLoading(false);
    }
  };

  const handleDeleteAccount = (row: ParentAccountRow) => {
    if (!row.linkId) return;
    setConfirmAction({ kind: 'delete', row });
  };

  const executeConfirmAction = async () => {
    if (!confirmAction) return;
    if (confirmAction.kind === 'bulkAll') {
      const payload = confirmAction.payload;
      setConfirmAction(null);
      await runBulkGenerate(payload);
      return;
    }
    const { row } = confirmAction;
    if (!row.linkId) return;
    setConfirmAction(null);
    setBusyAction(true);
    try {
      await apiClient(`/parent-portal/admin/account/${row.linkId}`, {
        method: 'DELETE',
      });
      toast.success(`Akun portal untuk ${row.fullName} berhasil dihapus.`);
      await fetchAccounts();
    } catch (err: any) {
      toast.error(err?.message || 'Gagal menghapus akun.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleExportExcel = () => {
    const exportData = filtered.map((r, idx) => ({
      No: idx + 1,
      Kelas: r.className,
      'Nama Siswa': r.fullName,
      NIS: r.nis,
      'Username (NISN)': r.nisn,
      'Password Awal': r.hasAccount
        ? r.initialPassword || '(Sudah diubah wali)'
        : '(Belum dibuat)',
      'Status Akun': r.banned
        ? 'Diblokir'
        : r.hasAccount
        ? 'Aktif'
        : 'Belum Ada',
    }));

    const ws = XLSX.utils.json_to_sheet(exportData);
    ws['!cols'] = [
      { wch: 5 },
      { wch: 14 },
      { wch: 30 },
      { wch: 14 },
      { wch: 16 },
      { wch: 22 },
      { wch: 14 },
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Akun Portal Ortu');
    const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    const blob = new Blob([wbout], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    import('@/lib/mobileUtils').then((m) =>
      m.downloadOrShareBlob(
        blob,
        `Akun_Portal_Orang_Tua_${new Date().toISOString().split('T')[0]}.xlsx`
      )
    );
  };

  if (!isOpen) return null;

  const selectedPrintStudents = rows
    .filter((r) => selectedIds.includes(r.studentId) && isNisnValid(r.nisn))
    .map((r) => ({
      id: r.studentId,
      fullName: r.fullName,
      nis: r.nis,
      nisn: r.nisn,
      className: r.className,
    }));

  return (
    <div
      className="mp-mobile-overlay-center fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-[#111] rounded-2xl w-full max-w-5xl max-h-full sm:max-h-[90vh] overflow-hidden border border-gray-200 dark:border-[#333] flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-gray-100 dark:border-[#222] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <KeyRound size={18} className="text-teal-600" />
              Manajemen Akun Portal Orang Tua (NISN)
            </h3>
            <p className="text-[11px] text-gray-500 mt-0.5">
              Wali murid login melalui <b>/portal-ortu/login</b> menggunakan Username <b>NISN</b> anak dan Password.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportExcel}
              disabled={filtered.length === 0}
              className="px-3 py-1.5 rounded-lg border border-gray-200 dark:border-[#333] text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#1d1d1d] disabled:opacity-40 inline-flex items-center gap-1.5"
            >
              <Download size={14} className="text-emerald-600" /> Excel
            </button>
            <button
              type="button"
              onClick={() =>
                selectedClassId
                  ? handleBulkGenerate({ classId: selectedClassId })
                  : handleBulkGenerate({ generateAllActive: true })
              }
              disabled={busyAction || loading}
              className="px-3.5 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold disabled:opacity-50 inline-flex items-center gap-1.5 transition-colors"
            >
              {busyAction ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
              {selectedClassId
                ? 'Generate Kelas Ini'
                : isWaliKelasScope
                  ? 'Generate Semua Kelas Binaan'
                  : 'Generate Semua Siswa Aktif'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-[#222] transition-colors"
            >
              <X size={18} className="text-gray-500" />
            </button>
          </div>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 px-5 py-3 bg-gray-50/70 dark:bg-white/[0.02] border-b border-gray-100 dark:border-[#222]">
          <div className="rounded-xl bg-white dark:bg-[#161616] border border-gray-200/80 dark:border-[#2a2a2a] px-3 py-2 flex items-center gap-2.5">
            <Users size={16} className="text-slate-500 shrink-0" />
            <div>
              <p className="text-[9.5px] uppercase font-bold text-gray-400">Total Siswa</p>
              <p className="text-sm font-extrabold text-gray-900 dark:text-white">{stats.total}</p>
            </div>
          </div>
          <div className="rounded-xl bg-white dark:bg-[#161616] border border-gray-200/80 dark:border-[#2a2a2a] px-3 py-2 flex items-center gap-2.5">
            <CheckCircle2 size={16} className="text-teal-600 shrink-0" />
            <div>
              <p className="text-[9.5px] uppercase font-bold text-gray-400">Akun Aktif</p>
              <p className="text-sm font-extrabold text-teal-700 dark:text-teal-400">{stats.active}</p>
            </div>
          </div>
          <div className="rounded-xl bg-white dark:bg-[#161616] border border-gray-200/80 dark:border-[#2a2a2a] px-3 py-2 flex items-center gap-2.5">
            <AlertCircle size={16} className="text-amber-500 shrink-0" />
            <div>
              <p className="text-[9.5px] uppercase font-bold text-gray-400">Belum Ada Akun</p>
              <p className="text-sm font-extrabold text-amber-600 dark:text-amber-400">{stats.missing}</p>
            </div>
          </div>
          <div className="rounded-xl bg-white dark:bg-[#161616] border border-gray-200/80 dark:border-[#2a2a2a] px-3 py-2 flex items-center gap-2.5">
            <KeyRound size={16} className="text-indigo-500 shrink-0" />
            <div>
              <p className="text-[9.5px] uppercase font-bold text-gray-400">Siap Cetak Kartu</p>
              <p className="text-sm font-extrabold text-indigo-600 dark:text-indigo-400">{stats.printable}</p>
            </div>
          </div>
        </div>

        {/* Filters & Selection Toolbar */}
        <div className="px-5 py-3 border-b border-gray-100 dark:border-[#222] flex flex-col sm:flex-row gap-2 items-stretch sm:items-center justify-between">
          <div className="flex flex-1 flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama, NIS, atau NISN..."
                className="w-full h-9 pl-8 pr-3 rounded-lg border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#0a0a0a] text-xs outline-none focus:ring-2 focus:ring-teal-500/30"
              />
            </div>
            <select
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="h-9 rounded-lg border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#0a0a0a] px-2.5 text-xs outline-none focus:ring-2 focus:ring-teal-500/30"
            >
              {!(isWaliKelasScope && sortedClasses.length <= 1) && (
                <option value="">{isWaliKelasScope ? 'Semua Kelas Binaan' : 'Semua Kelas'}</option>
              )}
              {sortedClasses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={accountFilter}
              onChange={(e) => setAccountFilter(e.target.value as any)}
              className="h-9 rounded-lg border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#0a0a0a] px-2.5 text-xs outline-none focus:ring-2 focus:ring-teal-500/30"
            >
              <option value="all">Semua Status</option>
              <option value="has">Sudah Punya Akun</option>
              <option value="missing">Belum Punya Akun</option>
            </select>
          </div>

          {selectedIds.length > 0 && (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleBulkGenerate({ studentIds: selectedIds })}
                disabled={busyAction}
                className="h-9 px-3 rounded-lg bg-teal-600 text-white text-xs font-bold hover:bg-teal-700 disabled:opacity-50 inline-flex items-center gap-1.5"
              >
                <UserPlus size={13} /> Buat Akun ({selectedIds.length})
              </button>
              <button
                type="button"
                onClick={() => onOpenPrintQR(selectedPrintStudents)}
                disabled={selectedPrintStudents.length === 0}
                className="h-9 px-3 rounded-lg border border-teal-200 bg-teal-50 text-teal-800 text-xs font-bold hover:bg-teal-100 disabled:opacity-50 inline-flex items-center gap-1.5"
              >
                <QrCode size={13} /> Cetak QR ({selectedPrintStudents.length})
              </button>
            </div>
          )}
        </div>

        {/* Table Body */}
        <div className="flex-1 overflow-auto">
          {loading ? (
            <div className="flex flex-col items-center justify-center h-56 gap-2">
              <Loader2 className="animate-spin text-teal-600" size={28} />
              <p className="text-xs text-gray-500">Memuat daftar akun orang tua...</p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 bg-gray-50 dark:bg-[#171717] border-b border-gray-200 dark:border-[#2a2a2a] text-[10px] uppercase tracking-wider text-gray-500 z-10">
                <tr>
                  <th className="py-2.5 px-3 w-8">
                    <input
                      type="checkbox"
                      className="accent-teal-700 w-3.5 h-3.5"
                      checked={
                        filtered.length > 0 &&
                        filtered.every((r) => selectedIds.includes(r.studentId))
                      }
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedIds(filtered.map((r) => r.studentId));
                        } else {
                          setSelectedIds([]);
                        }
                      }}
                    />
                  </th>
                  <th className="py-2.5 px-3">Siswa & Kelas</th>
                  <th className="py-2.5 px-3">Username (NISN)</th>
                  <th className="py-2.5 px-3">Password Awal</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-[#222] text-xs">
                {filtered.map((row) => {
                  const validNisn = isNisnValid(row.nisn);
                  return (
                    <tr
                      key={row.studentId}
                      className="hover:bg-gray-50/70 dark:hover:bg-white/[0.02] transition-colors"
                    >
                      <td className="py-2.5 px-3">
                        <input
                          type="checkbox"
                          className="accent-teal-700 w-3.5 h-3.5"
                          checked={selectedIds.includes(row.studentId)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedIds((prev) => [...prev, row.studentId]);
                            } else {
                              setSelectedIds((prev) => prev.filter((id) => id !== row.studentId));
                            }
                          }}
                        />
                      </td>
                      <td className="py-2.5 px-3">
                        <p className="font-bold text-gray-900 dark:text-white">{row.fullName}</p>
                        <p className="text-[10.5px] text-gray-500">
                          {row.className} • NIS: {row.nis || '-'}
                        </p>
                      </td>
                      <td className="py-2.5 px-3">
                        {validNisn ? (
                          <div className="inline-flex items-center gap-1.5">
                            <span className="font-mono font-bold text-gray-800 dark:text-gray-200">
                              {row.nisn}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopy(row.nisn, `u-${row.studentId}`)}
                              className="p-1 text-gray-400 hover:text-teal-600 rounded"
                              title="Salin NISN"
                            >
                              {copiedId === `u-${row.studentId}` ? (
                                <Check size={12} className="text-emerald-600" />
                              ) : (
                                <Copy size={12} />
                              )}
                            </button>
                          </div>
                        ) : (
                          <span className="text-[10.5px] text-red-500 font-semibold">
                            NISN kosong/TEMP
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        {!row.hasAccount ? (
                          <span className="text-gray-400">—</span>
                        ) : row.initialPassword ? (
                          <div className="inline-flex items-center gap-1.5 bg-teal-50 dark:bg-teal-900/20 border border-teal-100 dark:border-teal-800/40 rounded-md px-2 py-0.5">
                            <span className="font-mono font-bold text-teal-900 dark:text-teal-200">
                              {row.initialPassword}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                handleCopy(row.initialPassword!, `p-${row.studentId}`)
                              }
                              className="text-teal-600 hover:text-teal-800"
                              title="Salin Password"
                            >
                              {copiedId === `p-${row.studentId}` ? (
                                <Check size={12} className="text-emerald-600" />
                              ) : (
                                <Copy size={12} />
                              )}
                            </button>
                          </div>
                        ) : (
                          <span className="text-[10.5px] font-semibold text-emerald-600 dark:text-emerald-400">
                            Sudah diubah wali
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        {row.banned ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-50 text-red-600 dark:bg-red-900/20">
                            <ShieldAlert size={11} /> Diblokir
                          </span>
                        ) : row.hasAccount ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400">
                            Aktif
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 dark:bg-amber-900/20 dark:text-amber-400">
                            Belum Ada
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {!row.hasAccount ? (
                            <button
                              type="button"
                              disabled={!validNisn || busyAction}
                              onClick={() => handleBulkGenerate({ studentIds: [row.studentId] })}
                              className="px-2.5 py-1 rounded-lg bg-teal-700 text-white text-[11px] font-bold hover:bg-teal-800 disabled:opacity-40 inline-flex items-center gap-1"
                            >
                              <UserPlus size={12} /> Buat Akun
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setResetTarget(row);
                                  setCustomPw('');
                                }}
                                title="Reset Password"
                                className="px-2 py-1 rounded-lg border border-gray-200 dark:border-[#333] hover:bg-amber-50 hover:border-amber-200 hover:text-amber-700 text-gray-600 dark:text-gray-300 text-[11px] font-semibold inline-flex items-center gap-1"
                              >
                                <RefreshCw size={12} /> Reset PW
                              </button>
                              {validNisn && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onOpenPrintQR([
                                      {
                                        id: row.studentId,
                                        fullName: row.fullName,
                                        nis: row.nis,
                                        nisn: row.nisn,
                                        className: row.className,
                                      },
                                    ])
                                  }
                                  title="Cetak Kartu QR"
                                  className="p-1.5 rounded-lg border border-gray-200 dark:border-[#333] hover:bg-teal-50 hover:border-teal-200 hover:text-teal-700 text-gray-600 dark:text-gray-300"
                                >
                                  <QrCode size={13} />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleDeleteAccount(row)}
                                disabled={busyAction}
                                title="Hapus Akun Portal"
                                className="p-1.5 rounded-lg border border-gray-200 dark:border-[#333] hover:bg-red-50 hover:border-red-200 hover:text-red-600 text-gray-500"
                              >
                                <Trash2 size={13} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-xs text-gray-400">
                      Tidak ada data siswa yang sesuai filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Reset Password Sub-Dialog */}
      {resetTarget && (
        <div
          className="mp-mobile-overlay-confirm fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4"
          onClick={() => !resetLoading && setResetTarget(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#161616] border border-gray-200 dark:border-[#333] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h4 className="text-sm font-bold text-gray-900 dark:text-white mb-1">
              Reset Password Portal Orang Tua
            </h4>
            <p className="text-xs text-gray-500 mb-3">
              Siswa: <b>{resetTarget.fullName}</b> (NISN: <span className="font-mono">{resetTarget.nisn}</span>)
            </p>

            <div className="space-y-3">
              <button
                type="button"
                disabled={resetLoading}
                onClick={() => handleConfirmResetPassword(true)}
                className="w-full py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold disabled:opacity-50 flex items-center justify-center gap-1.5"
              >
                {resetLoading ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                Buat Password Baru Otomatis (8 Digit)
              </button>

              <div className="flex items-center gap-2">
                <div className="flex-1 h-px bg-gray-200 dark:bg-[#333]" />
                <span className="text-[10px] font-bold uppercase text-gray-400">atau custom</span>
                <div className="flex-1 h-px bg-gray-200 dark:bg-[#333]" />
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={customPw}
                  onChange={(e) => setCustomPw(e.target.value)}
                  placeholder="Password custom (min 8 karakter)"
                  className="flex-1 h-9 px-3 rounded-lg border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#0a0a0a] text-xs outline-none focus:ring-2 focus:ring-teal-500/30"
                />
                <button
                  type="button"
                  disabled={resetLoading || customPw.trim().length < 8}
                  onClick={() => handleConfirmResetPassword(false)}
                  className="px-3 h-9 rounded-lg bg-slate-800 dark:bg-slate-700 text-white text-xs font-bold hover:bg-slate-900 disabled:opacity-40"
                >
                  Simpan
                </button>
              </div>
            </div>

            <button
              type="button"
              disabled={resetLoading}
              onClick={() => setResetTarget(null)}
              className="mt-4 w-full py-2 rounded-lg border border-gray-200 dark:border-[#333] text-xs font-semibold text-gray-500 hover:bg-gray-50 dark:hover:bg-[#222]"
            >
              Batal
            </button>
          </div>
        </div>
      )}

      <ConfirmSheet
        isOpen={Boolean(confirmAction)}
        onClose={() => setConfirmAction(null)}
        onConfirm={executeConfirmAction}
        title={
          confirmAction?.kind === 'bulkAll'
            ? 'Generate Semua Akun Orang Tua'
            : 'Hapus Tautan Akun Orang Tua'
        }
        message={
          confirmAction?.kind === 'bulkAll'
            ? isWaliKelasScope
              ? 'Generate akun Portal Orang Tua untuk seluruh siswa aktif kelas binaan yang belum memiliki akun? Siswa yang sudah punya akun akan dilewati.'
              : 'Generate akun Portal Orang Tua untuk SEMUA siswa aktif yang belum memiliki akun? Siswa yang sudah punya akun akan dilewati.'
            : confirmAction?.kind === 'delete'
              ? `Hapus tautan akun Portal Orang Tua untuk "${confirmAction.row.fullName}" (NISN: ${confirmAction.row.nisn})?`
              : ''
        }
        confirmLabel={confirmAction?.kind === 'bulkAll' ? 'Ya, Generate' : 'Ya, Hapus'}
        variant={confirmAction?.kind === 'bulkAll' ? 'warning' : 'danger'}
      />
    </div>
  );
};
