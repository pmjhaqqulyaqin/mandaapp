import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../../lib/api';
import { downloadOrShareBlob } from '../../../lib/mobileUtils';
import { useAcademicPeriod } from '../../../contexts/AcademicPeriodContext';
import { Button } from '@mandaapp/ui/src/components/Button';
import {
  Search,
  UserPlus,
  UserMinus,
  Trash2,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  Briefcase,
  X,
  Download,
  RefreshCw,
} from 'lucide-react';
import { ConfirmSheet } from '../../../components/mobile/ConfirmSheet';
import { toast } from 'sonner';

const TYPE_BADGES: Record<string, { label: string; cls: string }> = {
  masuk: { label: 'Mutasi Masuk', cls: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300' },
  keluar: { label: 'Mutasi Keluar', cls: 'bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300' },
  pensiun: { label: 'Pensiun', cls: 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300' },
  wafat: { label: 'Wafat', cls: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300' },
  mutasi_jabatan: { label: 'Mutasi Jabatan', cls: 'bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300' },
};

export const MutasiPegawai: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { viewingPeriod, isReadOnlyArchive } = useAcademicPeriod();
  const ayId = viewingPeriod?.academicYearId || '';
  const sem = viewingPeriod?.semester || '';

  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [modalMode, setModalMode] = useState<'masuk' | 'keluar' | null>(null);
  const [cancelId, setCancelId] = useState<string | null>(null);

  // Masuk form state
  const [masukNewMode, setMasukNewMode] = useState(true);
  const [masukForm, setMasukForm] = useState({
    employeeId: '',
    name: '',
    nip: '',
    employeeType: 'Guru',
    employmentStatus: 'GTT/Honorer',
    position: '',
    rank: '',
    grade: '',
    gender: 'Laki-laki',
    task: '',
    phone: '',
    tmtMasuk: new Date().toISOString().split('T')[0],
    skNumber: '',
    originInstitution: '',
    reason: '',
  });

  // Keluar / Pensiun / Jabatan form state
  const [keluarForm, setKeluarForm] = useState({
    employeeId: '',
    type: 'keluar' as 'keluar' | 'pensiun' | 'wafat' | 'mutasi_jabatan',
    effectiveDate: new Date().toISOString().split('T')[0],
    skNumber: '',
    destinationInstitution: '',
    newPosition: '',
    reason: '',
    handoverNotes: '',
    confirmWithReleaseDuties: false,
    autoReleaseDuties: true,
    deactivateUserAccount: true,
  });

  // Handle shortcut query param from Data Pegawai
  useEffect(() => {
    const empParam = searchParams.get('employeeId');
    if (empParam && !isReadOnlyArchive) {
      setKeluarForm((prev) => ({ ...prev, employeeId: empParam }));
      setModalMode('keluar');
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, isReadOnlyArchive, setSearchParams]);

  const { data: records = [], isLoading } = useQuery({
    queryKey: ['employee-mutations', ayId, sem, typeFilter, searchQuery],
    queryFn: () => {
      const p = new URLSearchParams();
      if (ayId) p.set('academicYearId', ayId);
      if (sem) p.set('semester', sem);
      if (typeFilter !== 'all') p.set('type', typeFilter);
      if (searchQuery) p.set('search', searchQuery);
      return apiClient<any[]>(`/mutations/employees?${p.toString()}`);
    },
  });

  const { data: employeesList = [] } = useQuery({
    queryKey: ['employees-for-mutasi'],
    queryFn: () => apiClient<any[]>('/employees?includeArchived=1'),
    enabled: modalMode !== null,
  });

  // Live Pre-Flight Active Duties Dependency Check
  const { data: activeDuties, isFetching: checkingDuties } = useQuery({
    queryKey: ['employee-active-duties', keluarForm.employeeId],
    queryFn: () => apiClient<any>(`/mutations/employees/${keluarForm.employeeId}/active-duties`),
    enabled: modalMode === 'keluar' && Boolean(keluarForm.employeeId),
  });

  const stats = useMemo(() => {
    return {
      masuk: records.filter((r) => r.type === 'masuk').length,
      keluar: records.filter((r) => r.type === 'keluar' || r.type === 'wafat').length,
      pensiun: records.filter((r) => r.type === 'pensiun').length,
      jabatan: records.filter((r) => r.type === 'mutasi_jabatan').length,
    };
  }, [records]);

  const periodPayload = {
    ...(ayId ? { academicYearId: ayId } : {}),
    ...(sem ? { semester: sem } : {}),
  };

  const submitMasuk = useMutation({
    mutationFn: () =>
      apiClient('/mutations/employees/masuk', {
        method: 'POST',
        data: {
          ...(masukNewMode
            ? {
                name: masukForm.name,
                nip: masukForm.nip,
                employeeType: masukForm.employeeType,
                employmentStatus: masukForm.employmentStatus,
                position: masukForm.position,
                rank: masukForm.rank,
                grade: masukForm.grade,
                gender: masukForm.gender,
                task: masukForm.task,
                phone: masukForm.phone,
              }
            : {
                employeeId: masukForm.employeeId,
              }),
          effectiveDate: masukForm.tmtMasuk,
          tmtMasuk: masukForm.tmtMasuk,
          skNumber: masukForm.skNumber,
          originInstitution: masukForm.originInstitution,
          reason: masukForm.reason,
          ...periodPayload,
        },
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['employee-mutations'] });
      queryClient.invalidateQueries({ queryKey: ['employees-for-mutasi'] });
      toast.success('Mutasi masuk pegawai berhasil disimpan.');
      setModalMode(null);
    },
    onError: (err: any) => toast.error(err?.message || 'Gagal mencatat mutasi masuk pegawai.'),
  });

  const submitKeluar = useMutation({
    mutationFn: () =>
      apiClient('/mutations/employees/keluar', {
        method: 'POST',
        data: {
          ...keluarForm,
          ...periodPayload,
        },
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['employee-mutations'] });
      queryClient.invalidateQueries({ queryKey: ['employees-for-mutasi'] });
      toast.success('Mutasi pegawai berhasil diproses.');
      setModalMode(null);
    },
    onError: (err: any) => toast.error(err?.message || 'Gagal memproses mutasi pegawai.'),
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => apiClient(`/mutations/employees/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['employee-mutations'] });
      toast.success('Catatan mutasi pegawai dibatalkan (soft-cancel).');
      setCancelId(null);
    },
    onError: (err: any) => toast.error(err?.message || 'Gagal membatalkan mutasi pegawai.'),
  });

  const handleExportExcel = async () => {
    if (records.length === 0) return;
    const XLSX = await import('xlsx');
    const rows = records.map((r, idx) => ({
      No: idx + 1,
      Nama: r.employee?.name || '-',
      'NIP / NUPTK / NPK': r.employee?.nip || '-',
      Jenis: TYPE_BADGES[r.type]?.label || r.type,
      'Status Kepegawaian': r.employee?.employmentStatus || '-',
      'TMT / Efektif': r.effectiveDate ? new Date(r.effectiveDate).toLocaleDateString('id-ID') : '-',
      'No. SK': r.skNumber || '-',
      'Asal / Tujuan Instansi': r.originInstitution || r.destinationInstitution || '-',
      'Alasan / Catatan Pengalihan': [r.reason, r.handoverNotes].filter(Boolean).join(' — ') || '-',
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Mutasi Pegawai');
    const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    const blob = new Blob([wbout], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    await downloadOrShareBlob(blob, `Mutasi_Pegawai_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  const isLeavingType = ['keluar', 'pensiun', 'wafat'].includes(keluarForm.type);
  const blockedByUnconfirmedDuties =
    isLeavingType && activeDuties?.hasActiveDuties && !keluarForm.confirmWithReleaseDuties;

  return (
    <div className="flex flex-col gap-4 animate-in fade-in duration-500 pb-20 md:pb-10">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Mutasi Masuk GTK', value: stats.masuk, cls: 'text-emerald-600 dark:text-emerald-400' },
          { label: 'Keluar / Pindah Tugas', value: stats.keluar, cls: 'text-rose-600 dark:text-rose-400' },
          { label: 'Pensiun', value: stats.pensiun, cls: 'text-amber-600 dark:text-amber-400' },
          { label: 'Mutasi Jabatan', value: stats.jabatan, cls: 'text-blue-600 dark:text-blue-400' },
        ].map((c, idx) => (
          <div key={idx} className="bg-white dark:bg-[#121D18] rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] p-4 shadow-sm">
            <p className="text-xs font-semibold text-[#4A6156] dark:text-[#9BB2A7]">{c.label}</p>
            <p className={`text-2xl font-bold mt-1 ${c.cls}`}>{c.value}</p>
          </div>
        ))}
      </div>

      {/* Toolbar */}
      <div className="bg-white dark:bg-[#121D18] rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] p-4 shadow-sm flex flex-col md:flex-row gap-3 justify-between">
        <div className="flex flex-1 gap-2 flex-wrap">
          <div className="flex-1 min-w-[200px] relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              className="w-full h-11 sm:h-10 pl-9 pr-4 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-sm outline-none"
              placeholder="Cari nama pegawai, NIP, atau No. SK..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="h-11 sm:h-10 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] px-3 text-sm outline-none"
          >
            <option value="all">Semua Jenis Mutasi</option>
            <option value="masuk">Mutasi Masuk</option>
            <option value="keluar">Mutasi Keluar</option>
            <option value="pensiun">Pensiun</option>
            <option value="mutasi_jabatan">Mutasi Jabatan</option>
            <option value="wafat">Wafat</option>
          </select>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={handleExportExcel} disabled={records.length === 0} className="min-h-[44px] sm:min-h-[40px] text-xs flex items-center gap-1.5">
            <Download size={15} /> Ekspor
          </Button>
          <Button
            disabled={isReadOnlyArchive}
            onClick={() => setModalMode('masuk')}
            className="min-h-[44px] sm:min-h-[40px] flex items-center gap-1.5 bg-[#059669] hover:bg-[#047857] text-white text-xs"
          >
            <UserPlus size={15} /> Pegawai Masuk
          </Button>
          <Button
            disabled={isReadOnlyArchive}
            onClick={() => setModalMode('keluar')}
            className="min-h-[44px] sm:min-h-[40px] flex items-center gap-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs"
          >
            <UserMinus size={15} /> Keluar / Pensiun
          </Button>
        </div>
      </div>

      {/* Table / Cards */}
      {isLoading ? (
        <div className="flex items-center justify-center h-64 bg-white dark:bg-[#121D18] rounded-2xl border border-[#DCE5E0] dark:border-[#273B31]">
          <Loader2 className="animate-spin text-primary" size={32} />
        </div>
      ) : records.length === 0 ? (
        <div className="py-16 text-center bg-white dark:bg-[#121D18] rounded-2xl border border-[#DCE5E0] dark:border-[#273B31]">
          <Briefcase size={44} className="mx-auto text-gray-300 dark:text-gray-600 mb-3" />
          <p className="text-sm font-semibold text-[#0F1F18] dark:text-[#EDF4F0]">Belum ada riwayat mutasi pegawai pada periode ini</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {records.map((r: any) => {
              const badge = TYPE_BADGES[r.type] || TYPE_BADGES.keluar;
              return (
                <div key={r.id} className="bg-white dark:bg-[#121D18] rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] p-4 space-y-2.5">
                  <div className="flex justify-between items-start gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#0F1F18] dark:text-[#EDF4F0] truncate">{r.employee?.name || '-'}</p>
                      <p className="text-xs font-mono text-[#4A6156] dark:text-[#9BB2A7]">{r.employee?.nip || '-'}</p>
                    </div>
                    <span className={`shrink-0 text-[10px] font-bold px-2.5 py-1 rounded-full ${badge.cls}`}>{badge.label}</span>
                  </div>
                  <div className="text-xs text-[#4A6156] dark:text-[#9BB2A7] space-y-1">
                    <p><strong className="text-[#0F1F18] dark:text-[#EDF4F0]">TMT:</strong> {r.effectiveDate ? new Date(r.effectiveDate).toLocaleDateString('id-ID') : '-'} • SK: {r.skNumber || '-'}</p>
                    <p><strong className="text-[#0F1F18] dark:text-[#EDF4F0]">Asal/Tujuan:</strong> {r.originInstitution || r.destinationInstitution || '-'}</p>
                    {r.handoverNotes && <p className="italic">Pengalihan: {r.handoverNotes}</p>}
                  </div>
                  {!isReadOnlyArchive && (
                    <div className="flex justify-end pt-2 border-t border-gray-100 dark:border-[#273B31]">
                      <button onClick={() => setCancelId(r.id)} className="h-10 px-3 text-xs font-semibold text-rose-600 bg-rose-50 dark:bg-rose-950/30 rounded-xl flex items-center gap-1">
                        <Trash2 size={14} /> Batalkan
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="hidden md:block bg-white dark:bg-[#121D18] rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left whitespace-nowrap">
                <thead>
                  <tr className="border-b border-gray-100 dark:border-[#273B31] text-[11px] uppercase tracking-wider text-[#4A6156] dark:text-[#9BB2A7] bg-[#F8FAF9] dark:bg-[#0A110E]">
                    <th className="py-3 px-4 font-semibold">Pegawai / GTK</th>
                    <th className="py-3 px-4 font-semibold">Jenis Mutasi</th>
                    <th className="py-3 px-4 font-semibold">TMT &amp; Nomor SK</th>
                    <th className="py-3 px-4 font-semibold">Instansi Asal/Tujuan</th>
                    <th className="py-3 px-4 font-semibold">Keterangan / Serah Terima</th>
                    <th className="py-3 px-4 font-semibold text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {records.map((r: any) => {
                    const badge = TYPE_BADGES[r.type] || TYPE_BADGES.keluar;
                    return (
                      <tr key={r.id} className="border-b border-gray-50 dark:border-[#1E352B]/60 hover:bg-gray-50/50 dark:hover:bg-[#0A110E]">
                        <td className="py-3 px-4">
                          <p className="text-sm font-bold text-[#0F1F18] dark:text-[#EDF4F0]">{r.employee?.name || '-'}</p>
                          <p className="text-xs text-[#4A6156] dark:text-[#9BB2A7] font-mono">
                            {r.employee?.nip || '-'} • {r.employee?.employmentStatus || r.employee?.type}
                          </p>
                        </td>
                        <td className="py-3 px-4">
                          <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${badge.cls}`}>{badge.label}</span>
                        </td>
                        <td className="py-3 px-4 text-xs">
                          <p className="font-semibold">{r.effectiveDate ? new Date(r.effectiveDate).toLocaleDateString('id-ID') : '-'}</p>
                          <p className="font-mono text-[#4A6156] dark:text-[#9BB2A7]">{r.skNumber || '-'}</p>
                        </td>
                        <td className="py-3 px-4 text-sm">{r.originInstitution || r.destinationInstitution || '-'}</td>
                        <td className="py-3 px-4 text-xs max-w-[260px] truncate" title={[r.reason, r.handoverNotes].filter(Boolean).join(' — ')}>
                          {[r.reason, r.handoverNotes].filter(Boolean).join(' — ') || '-'}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <button
                            disabled={isReadOnlyArchive}
                            onClick={() => setCancelId(r.id)}
                            className="p-2 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg disabled:opacity-40"
                            title="Batalkan Mutasi (Soft-Cancel)"
                          >
                            <Trash2 size={15} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Modal Mutasi Masuk Pegawai */}
      {modalMode === 'masuk' && (
        <div className="mp-mobile-overlay-center fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-[#121D18] w-full max-w-2xl rounded-3xl border border-[#DCE5E0] dark:border-[#273B31] shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
            <div className="p-4 sm:p-5 border-b border-gray-100 dark:border-[#273B31] flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#0F1F18] dark:text-[#EDF4F0]">Mutasi Masuk Pegawai (GTK)</h3>
              <button onClick={() => setModalMode(null)} className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-gray-100 dark:hover:bg-[#1E352B]">
                <X size={18} />
              </button>
            </div>
            <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-4">
              <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[#F2F6F4] dark:bg-[#0A110E] border border-[#DCE5E0] dark:border-[#273B31]">
                <button type="button" onClick={() => setMasukNewMode(true)} className={`min-h-[40px] rounded-xl text-xs font-bold ${masukNewMode ? 'bg-[#059669] text-white' : 'text-[#4A6156]'}`}>
                  Pegawai Pindahan Baru
                </button>
                <button type="button" onClick={() => setMasukNewMode(false)} className={`min-h-[40px] rounded-xl text-xs font-bold ${!masukNewMode ? 'bg-[#059669] text-white' : 'text-[#4A6156]'}`}>
                  Aktifkan Pegawai Eksisting
                </button>
              </div>

              {masukNewMode ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <label className="text-xs font-semibold">Nama Lengkap + Gelar *</label>
                    <input value={masukForm.name} onChange={(e) => setMasukForm({ ...masukForm, name: e.target.value })} className="mt-1 w-full h-11 px-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-sm" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold">NIP / NUPTK / NPK *</label>
                    <input value={masukForm.nip} onChange={(e) => setMasukForm({ ...masukForm, nip: e.target.value })} className="mt-1 w-full h-11 px-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-sm font-mono" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold">Jenis GTK</label>
                    <select value={masukForm.employeeType} onChange={(e) => setMasukForm({ ...masukForm, employeeType: e.target.value })} className="mt-1 w-full h-11 px-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-sm">
                      <option value="Guru">Guru</option>
                      <option value="Guru BK">Guru BK</option>
                      <option value="Tenaga Kependidikan">Tenaga Kependidikan</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold">Status Kepegawaian</label>
                    <select value={masukForm.employmentStatus} onChange={(e) => setMasukForm({ ...masukForm, employmentStatus: e.target.value })} className="mt-1 w-full h-11 px-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-sm">
                      <option value="PNS">PNS</option>
                      <option value="PPPK">PPPK</option>
                      <option value="GTY">GTY</option>
                      <option value="GTT/Honorer">GTT / Honorer</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold">Tugas / Mapel Utama</label>
                    <input value={masukForm.task} onChange={(e) => setMasukForm({ ...masukForm, task: e.target.value })} placeholder="Misal: Matematika" className="mt-1 w-full h-11 px-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-sm" />
                  </div>
                </div>
              ) : (
                <div>
                  <label className="text-xs font-semibold">Pilih Pegawai Eksisting *</label>
                  <select value={masukForm.employeeId} onChange={(e) => setMasukForm({ ...masukForm, employeeId: e.target.value })} className="mt-1 w-full h-11 px-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-sm">
                    <option value="">-- Pilih Pegawai --</option>
                    {employeesList.map((emp: any) => (
                      <option key={emp.id} value={emp.id}>{emp.name} ({emp.nip}) — {emp.status}</option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold">TMT Penempatan *</label>
                  <input type="date" value={masukForm.tmtMasuk} onChange={(e) => setMasukForm({ ...masukForm, tmtMasuk: e.target.value })} className="mt-1 w-full h-11 px-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-sm" />
                </div>
                <div>
                  <label className="text-xs font-semibold">No. SK Penempatan / Tugas</label>
                  <input value={masukForm.skNumber} onChange={(e) => setMasukForm({ ...masukForm, skNumber: e.target.value })} className="mt-1 w-full h-11 px-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-sm" />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold">Satuan Kerja / Instansi Asal</label>
                  <input value={masukForm.originInstitution} onChange={(e) => setMasukForm({ ...masukForm, originInstitution: e.target.value })} placeholder="Misal: MAN 1 Mataram / Kanwil Kemenag" className="mt-1 w-full h-11 px-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-sm" />
                </div>
              </div>
            </div>
            <div className="p-4 border-t border-gray-100 dark:border-[#273B31] flex justify-end gap-2">
              <Button variant="outline" onClick={() => setModalMode(null)} className="min-h-[44px]">Batal</Button>
              <Button onClick={() => submitMasuk.mutate()} disabled={submitMasuk.isPending} className="min-h-[44px] bg-[#059669] hover:bg-[#047857] text-white">
                {submitMasuk.isPending ? 'Menyimpan...' : 'Simpan Mutasi Masuk'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Mutasi Keluar / Pensiun / Jabatan Pegawai (with Dependency Warning!) */}
      {modalMode === 'keluar' && (
        <div className="mp-mobile-overlay-center fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-[#121D18] w-full max-w-2xl rounded-3xl border border-[#DCE5E0] dark:border-[#273B31] shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
            <div className="p-4 sm:p-5 border-b border-gray-100 dark:border-[#273B31] flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#0F1F18] dark:text-[#EDF4F0]">Mutasi Keluar / Pensiun / Jabatan GTK</h3>
              <button onClick={() => setModalMode(null)} className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-gray-100 dark:hover:bg-[#1E352B]">
                <X size={18} />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold">Pilih Pegawai (Guru / Tendik) *</label>
                  <select
                    value={keluarForm.employeeId}
                    onChange={(e) =>
                      setKeluarForm({ ...keluarForm, employeeId: e.target.value, confirmWithReleaseDuties: false })
                    }
                    className="mt-1 w-full h-11 px-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-sm"
                  >
                    <option value="">-- Pilih Pegawai --</option>
                    {employeesList.filter((e: any) => e.status === 'active').map((emp: any) => (
                      <option key={emp.id} value={emp.id}>{emp.name} ({emp.nip}) — {emp.type}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold">Jenis Mutasi *</label>
                  <select
                    value={keluarForm.type}
                    onChange={(e) => setKeluarForm({ ...keluarForm, type: e.target.value as any })}
                    className="mt-1 w-full h-11 px-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-sm"
                  >
                    <option value="keluar">Mutasi Keluar / Pindah Tugas</option>
                    <option value="pensiun">Pensiun / Purnabakti</option>
                    <option value="mutasi_jabatan">Promosi / Mutasi Jabatan Internal</option>
                    <option value="wafat">Wafat</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold">TMT Efektif *</label>
                  <input
                    type="date"
                    value={keluarForm.effectiveDate}
                    onChange={(e) => setKeluarForm({ ...keluarForm, effectiveDate: e.target.value })}
                    className="mt-1 w-full h-11 px-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-sm"
                  />
                </div>
              </div>

              {/* Active Duty Dependency Scanner Alert */}
              {keluarForm.employeeId && isLeavingType && (
                checkingDuties ? (
                  <div className="p-3 rounded-xl bg-gray-50 dark:bg-[#0A110E] text-xs flex items-center gap-2">
                    <RefreshCw size={14} className="animate-spin" /> Memeriksa keterikatan tugas aktif pegawai...
                  </div>
                ) : activeDuties?.hasActiveDuties ? (
                  <div className="p-4 rounded-2xl border border-amber-300 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-950/30 space-y-2.5 text-xs text-amber-900 dark:text-amber-100">
                    <div className="flex items-start gap-2 font-bold">
                      <AlertTriangle size={16} className="shrink-0 mt-0.5 text-amber-600" />
                      <span>Peringatan Dependensi Tugas Aktif ({activeDuties.totalActiveCount} penugasan ditemukan)</span>
                    </div>
                    <ul className="list-disc pl-5 space-y-1">
                      {activeDuties.items.map((it: any, idx: number) => (
                        <li key={idx}>
                          <strong>{it.label}:</strong> {it.details.join(', ')}
                        </li>
                      ))}
                    </ul>
                    <div className="pt-2 border-t border-amber-200 dark:border-amber-800/40 space-y-1.5">
                      <label className="flex items-center gap-2 cursor-pointer font-semibold">
                        <input
                          type="checkbox"
                          checked={keluarForm.autoReleaseDuties}
                          onChange={(e) => setKeluarForm({ ...keluarForm, autoReleaseDuties: e.target.checked })}
                        />
                        Otomatis lepas jabatan Wali Kelas &amp; nonaktifkan jadwal aktif pegawai ini
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer font-semibold">
                        <input
                          type="checkbox"
                          checked={keluarForm.deactivateUserAccount}
                          onChange={(e) => setKeluarForm({ ...keluarForm, deactivateUserAccount: e.target.checked })}
                        />
                        Nonaktifkan hak login akun pengguna terkait
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer font-bold text-rose-700 dark:text-rose-300">
                        <input
                          type="checkbox"
                          checked={keluarForm.confirmWithReleaseDuties}
                          onChange={(e) => setKeluarForm({ ...keluarForm, confirmWithReleaseDuties: e.target.checked })}
                        />
                        Saya mengerti tugas di atas harus dialihkan ke guru pengganti dan siap memproses mutasi
                      </label>
                    </div>
                  </div>
                ) : (
                  <div className="p-3 rounded-xl border border-emerald-200 dark:border-emerald-800/40 bg-emerald-50 dark:bg-emerald-950/20 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                    <CheckCircle2 size={15} /> Pegawai tidak memiliki tanggungan tugas aktif yang menghalangi mutasi.
                  </div>
                )
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold">Nomor SK Mutasi / Pensiun</label>
                  <input value={keluarForm.skNumber} onChange={(e) => setKeluarForm({ ...keluarForm, skNumber: e.target.value })} className="mt-1 w-full h-11 px-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-sm" />
                </div>
                {keluarForm.type === 'mutasi_jabatan' ? (
                  <div>
                    <label className="text-xs font-semibold">Jabatan Baru</label>
                    <input value={keluarForm.newPosition} onChange={(e) => setKeluarForm({ ...keluarForm, newPosition: e.target.value })} placeholder="Misal: Waka Kurikulum" className="mt-1 w-full h-11 px-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-sm" />
                  </div>
                ) : (
                  <div>
                    <label className="text-xs font-semibold">Instansi Tujuan (Bila Pindah)</label>
                    <input value={keluarForm.destinationInstitution} onChange={(e) => setKeluarForm({ ...keluarForm, destinationInstitution: e.target.value })} className="mt-1 w-full h-11 px-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-sm" />
                  </div>
                )}
                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold">Catatan Serah Terima / Pengganti (Opsional)</label>
                  <textarea rows={2} value={keluarForm.handoverNotes} onChange={(e) => setKeluarForm({ ...keluarForm, handoverNotes: e.target.value })} placeholder="Catat nama guru/tendik pengganti..." className="mt-1 w-full p-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-sm" />
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-gray-100 dark:border-[#273B31] flex justify-end gap-2">
              <Button variant="outline" onClick={() => setModalMode(null)} className="min-h-[44px]">Batal</Button>
              <Button
                onClick={() => submitKeluar.mutate()}
                disabled={submitKeluar.isPending || !keluarForm.employeeId || blockedByUnconfirmedDuties}
                className="min-h-[44px] bg-rose-600 hover:bg-rose-700 text-white"
              >
                {submitKeluar.isPending ? 'Memproses...' : 'Proses Mutasi Pegawai'}
              </Button>
            </div>
          </div>
        </div>
      )}

      <ConfirmSheet
        isOpen={!!cancelId}
        onClose={() => !cancelMutation.isPending && setCancelId(null)}
        onConfirm={() => {
          if (cancelId) cancelMutation.mutate(cancelId);
        }}
        title="Batalkan Catatan Mutasi Pegawai?"
        message="Catatan akan dibatalkan (soft-cancel tanpa menghapus riwayat permanen). Status pegawai akan dipulihkan ke Aktif bila pembatalan pada periode berjalan."
        confirmLabel="Ya, Batalkan Catatan"
        cancelLabel="Tutup"
        variant="warning"
        isLoading={cancelMutation.isPending}
      />
    </div>
  );
};
