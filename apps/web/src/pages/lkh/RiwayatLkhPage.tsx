import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import {
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Edit3,
  Eye,
  FileCheck2,
  History,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { apiClient } from '../../lib/api';
import { useLkh } from '../../hooks/api/useLkh';
import type { LkhEntryRecord, LkhSourceType } from './types';

const BULAN_NAMES = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];
const HARI_LONG = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

const SOURCE_BADGE: Record<LkhSourceType, { label: string; cls: string }> = {
  agenda: { label: 'Agenda', cls: 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300' },
  jadwal: { label: 'Jadwal', cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300' },
  jurnal: { label: 'Jurnal', cls: 'bg-teal-100 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300' },
  tugas: { label: 'Tugas', cls: 'bg-violet-100 text-violet-800 dark:bg-violet-950/60 dark:text-violet-300' },
  template: { label: 'Template', cls: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-950/60 dark:text-cyan-300' },
  catatan: { label: 'Catatan', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300' },
  manual: { label: 'Manual', cls: 'bg-orange-100 text-orange-800 dark:bg-orange-950/60 dark:text-orange-300' },
};

const VERIFICATION_BADGE: Record<string, { label: string; cls: string }> = {
  none: { label: 'Belum Diajukan', cls: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
  submitted: { label: 'Menunggu Verifikasi', cls: 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300' },
  approved: { label: 'Disetujui Atasan', cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' },
  revision: { label: 'Perlu Revisi', cls: 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300' },
};

function formatLongDate(ymd: string): string {
  const d = new Date(`${ymd}T00:00:00`);
  if (isNaN(d.getTime())) return ymd;
  return `${HARI_LONG[d.getDay()]}, ${d.getDate()} ${BULAN_NAMES[d.getMonth()]} ${d.getFullYear()}`;
}

export const RiwayatLkhPage: React.FC = () => {
  const {
    userRole,
    bootstrap,
    entries,
    activeMonth,
    activeYear,
    setActiveMonthYear,
    updateEntry,
    deleteEntry,
    duplicateEntry,
    refreshAll,
  } = useLkh();

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'saved' | 'draft' | 'unsynced'>('all');
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [selectedDateJump, setSelectedDateJump] = useState<string>('');

  // Modals
  const [detailEntry, setDetailEntry] = useState<LkhEntryRecord | null>(null);
  const [editEntry, setEditEntry] = useState<LkhEntryRecord | null>(null);
  const [editKegiatan, setEditKegiatan] = useState('');
  const [editGroup, setEditGroup] = useState('');
  const [editUraian, setEditUraian] = useState('');
  const [editOutput, setEditOutput] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editStatus, setEditStatus] = useState<'draft' | 'saved'>('saved');
  const [savingEdit, setSavingEdit] = useState(false);

  const [dupEntry, setDupEntry] = useState<LkhEntryRecord | null>(null);
  const [dupDate, setDupDate] = useState(() => new Date().toISOString().slice(0, 10));

  const [delEntry, setDelEntry] = useState<LkhEntryRecord | null>(null);

  // Verification support when enabled globally by admin
  const verificationEnabled = Boolean(bootstrap?.globalLkhConfig?.verificationEnabled);
  const isVerifier = ['admin', 'kepala_madrasah', 'wakil_kepala', 'kepala_tu'].includes(userRole);
  const [submittingMonth, setSubmittingMonth] = useState(false);
  const [showVerifierPanel, setShowVerifierPanel] = useState(false);
  const [teamSubmissions, setTeamSubmissions] = useState<any[]>([]);
  const [loadingTeam, setLoadingTeam] = useState(false);

  const monthPrefix = `${activeYear}-${String(activeMonth + 1).padStart(2, '0')}`;

  const monthEntries = useMemo(() => {
    return entries.filter((e) => e.entryDate.startsWith(monthPrefix));
  }, [entries, monthPrefix]);

  const availableDates = useMemo(() => {
    return Array.from(new Set(monthEntries.map((e) => e.entryDate))).sort((a, b) => b.localeCompare(a));
  }, [monthEntries]);

  const filteredEntries = useMemo(() => {
    return monthEntries.filter((e) => {
      if (selectedDateJump && e.entryDate !== selectedDateJump) return false;
      if (statusFilter === 'saved' && e.status !== 'saved') return false;
      if (statusFilter === 'draft' && e.status !== 'draft') return false;
      if (statusFilter === 'unsynced' && e.syncStatus === 'synced') return false;
      if (sourceFilter !== 'all' && e.sourceType !== sourceFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          e.kegiatan.toLowerCase().includes(q) ||
          e.uraian.toLowerCase().includes(q) ||
          (e.outputText || '').toLowerCase().includes(q) ||
          (e.groupLabel || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [monthEntries, selectedDateJump, statusFilter, sourceFilter, searchQuery]);

  const groupedByDate = useMemo(() => {
    const map = new Map<string, LkhEntryRecord[]>();
    for (const item of filteredEntries) {
      const list = map.get(item.entryDate) || [];
      list.push(item);
      map.set(item.entryDate, list);
    }
    return Array.from(map.entries())
      .sort(([dA], [dB]) => dB.localeCompare(dA))
      .map(([date, list]) => ({
        date,
        items: list.sort((a, b) => a.sortOrder - b.sortOrder),
      }));
  }, [filteredEntries]);

  useEffect(() => {
    if (!showVerifierPanel || !verificationEnabled || !isVerifier || !navigator.onLine) return;
    let active = true;
    setLoadingTeam(true);
    apiClient<any[]>(`/lkh/verifications?month=${activeMonth + 1}&year=${activeYear}`)
      .then((res) => {
        if (active) setTeamSubmissions(Array.isArray(res) ? res : []);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingTeam(false);
      });
    return () => {
      active = false;
    };
  }, [showVerifierPanel, verificationEnabled, isVerifier, activeMonth, activeYear]);

  const openEditModal = (item: LkhEntryRecord) => {
    setEditEntry(item);
    setEditKegiatan(item.kegiatan);
    setEditGroup(item.groupLabel || '');
    setEditUraian(item.uraian);
    setEditOutput(item.outputText || '');
    setEditNotes(item.notes || '');
    setEditStatus(item.status);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editEntry || !editKegiatan.trim() || !editUraian.trim()) {
      toast.error('Kegiatan dan uraian pekerjaan wajib diisi');
      return;
    }
    setSavingEdit(true);
    try {
      await updateEntry(editEntry.clientUid, {
        kegiatan: editKegiatan.trim(),
        groupLabel: editGroup.trim() || null,
        uraian: editUraian.trim(),
        outputText: editOutput.trim() || null,
        notes: editNotes.trim() || null,
        status: editStatus,
      });
      toast.success('Entri LKH diperbarui');
      setEditEntry(null);
    } catch (err: any) {
      toast.error(err?.message || 'Gagal memperbarui entri');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleSubmitMonthVerification = async () => {
    if (!navigator.onLine) {
      toast.error('Pengajuan verifikasi atasan membutuhkan koneksi online.');
      return;
    }
    setSubmittingMonth(true);
    try {
      const res = await apiClient<{ submittedCount: number }>('/lkh/entries/submit-month', {
        method: 'POST',
        data: { month: activeMonth + 1, year: activeYear },
      });
      await refreshAll();
      toast.success(`${res.submittedCount} entri LKH bulan ${BULAN_NAMES[activeMonth]} diajukan untuk verifikasi.`);
    } catch (err: any) {
      toast.error(err?.message || 'Gagal mengajukan verifikasi bulan ini');
    } finally {
      setSubmittingMonth(false);
    }
  };

  const handleVerifyTeamEntry = async (entryId: string, decision: 'approved' | 'revision') => {
    const note =
      decision === 'revision'
        ? window.prompt('Catatan revisi untuk pegawai (opsional):') || 'Mohon lengkapi uraian'
        : undefined;
    try {
      await apiClient(`/lkh/entries/${entryId}/verify`, {
        method: 'POST',
        data: { status: decision, verificationNote: note },
      });
      setTeamSubmissions((prev) =>
        prev.map((row) => (row.id === entryId ? { ...row, verificationStatus: decision, verificationNote: note } : row))
      );
      toast.success(decision === 'approved' ? 'LKH disetujui' : 'Dikembalikan untuk revisi');
    } catch (err: any) {
      toast.error(err?.message || 'Gagal memverifikasi LKH');
    }
  };

  const shiftMonth = (delta: number) => {
    const d = new Date(activeYear, activeMonth + delta, 1);
    setSelectedDateJump('');
    setActiveMonthYear(d.getMonth(), d.getFullYear());
  };

  return (
    <div className="space-y-4">
      {/* Header & Filters */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#111916] p-4 shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <History size={19} className="text-indigo-600" />
              Riwayat Laporan Kinerja Harian
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Telusuri, edit, duplikasi ke tanggal lain, atau kelola draf dan laporan tersimpan per bulan.
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {verificationEnabled && (
              <button
                type="button"
                onClick={handleSubmitMonthVerification}
                disabled={submittingMonth}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/50 text-xs font-bold flex items-center gap-1.5"
              >
                <Send size={13} />
                {submittingMonth ? 'Mengajukan...' : 'Ajukan Verifikasi Bulan Ini'}
              </button>
            )}
            {verificationEnabled && isVerifier && (
              <button
                type="button"
                onClick={() => setShowVerifierPanel((v) => !v)}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/50 text-xs font-bold flex items-center gap-1.5"
              >
                <ShieldCheck size={14} />
                {showVerifierPanel ? 'Kembali ke Riwayat Saya' : 'Verifikasi LKH Pegawai'}
              </button>
            )}
            <Link
              to="/dashboard/lkh-generator/buat"
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs font-extrabold shadow-xs flex items-center gap-1.5"
            >
              <Plus size={14} />
              Buat LKH
            </Link>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="lg:col-span-5 flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
            >
              <ChevronLeft size={16} />
            </button>
            <select
              value={activeMonth}
              onChange={(e) => {
                setSelectedDateJump('');
                setActiveMonthYear(Number(e.target.value), activeYear);
              }}
              className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-bold"
            >
              {BULAN_NAMES.map((b, i) => (
                <option key={b} value={i}>{b}</option>
              ))}
            </select>
            <select
              value={activeYear}
              onChange={(e) => {
                setSelectedDateJump('');
                setActiveMonthYear(activeMonth, Number(e.target.value));
              }}
              className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-bold"
            >
              {[activeYear - 1, activeYear, activeYear + 1].map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          <div className="lg:col-span-7 flex flex-wrap items-center gap-2 justify-end">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-bold"
            >
              <option value="all">Semua Status ({monthEntries.length})</option>
              <option value="saved">Tersimpan</option>
              <option value="draft">Draft</option>
              <option value="unsynced">Belum Sinkron</option>
            </select>
            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-bold"
            >
              <option value="all">Semua Sumber</option>
              <option value="agenda">Agenda</option>
              <option value="jadwal">Jadwal</option>
              <option value="jurnal">Jurnal</option>
              <option value="tugas">Tugas</option>
              <option value="template">Template</option>
              <option value="catatan">Catatan</option>
              <option value="manual">Manual</option>
            </select>
            <div className="relative flex-1 sm:flex-none sm:w-52">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari uraian..."
                className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
              />
            </div>
          </div>
        </div>

        {/* Date Quick Navigator */}
        {availableDates.length > 0 && !showVerifierPanel && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 pt-1">
            <span className="text-[11px] font-bold text-slate-400 shrink-0 mr-1">Loncat Tanggal:</span>
            <button
              type="button"
              onClick={() => setSelectedDateJump('')}
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 border ${
                !selectedDateJump
                  ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900'
                  : 'bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
              }`}
            >
              Semua ({availableDates.length} hari)
            </button>
            {availableDates.map((dt) => (
              <button
                key={dt}
                type="button"
                onClick={() => setSelectedDateJump(selectedDateJump === dt ? '' : dt)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 border ${
                  selectedDateJump === dt
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                Tgl {Number(dt.slice(8, 10))}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Optional Supervisor Verification Queue */}
      {showVerifierPanel && verificationEnabled && isVerifier ? (
        <div className="rounded-2xl border border-indigo-200 dark:border-indigo-900/60 bg-white dark:bg-[#111916] p-4 shadow-sm space-y-3">
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldCheck size={17} className="text-indigo-600" />
            Antrian Verifikasi LKH Pegawai — {BULAN_NAMES[activeMonth]} {activeYear}
          </h3>
          {loadingTeam ? (
            <p className="text-xs text-slate-500 py-4">Memuat pengajuan LKH pegawai...</p>
          ) : teamSubmissions.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">Belum ada pengajuan LKH pegawai pada bulan ini.</p>
          ) : (
            <div className="space-y-2.5">
              {teamSubmissions.map((row) => (
                <div key={row.id} className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-extrabold text-slate-900 dark:text-white">{row.pegawaiName || 'Pegawai'}</span>
                      <span className="text-[11px] text-slate-500">• {row.entryDate}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${(VERIFICATION_BADGE[row.verificationStatus || 'submitted'] || VERIFICATION_BADGE.submitted).cls}`}>
                        {(VERIFICATION_BADGE[row.verificationStatus || 'submitted'] || VERIFICATION_BADGE.submitted).label}
                      </span>
                    </div>
                    <p className="text-xs font-bold text-slate-700 dark:text-slate-200">{row.kegiatan}</p>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{row.uraian}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleVerifyTeamEntry(row.id, 'approved')}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold"
                    >
                      Setujui
                    </button>
                    <button
                      type="button"
                      onClick={() => handleVerifyTeamEntry(row.id, 'revision')}
                      className="px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold"
                    >
                      Revisi
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : groupedByDate.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111916] p-8 text-center">
          <History className="mx-auto text-slate-300 dark:text-slate-600 mb-2" size={32} />
          <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
            Belum ada riwayat LKH pada {BULAN_NAMES[activeMonth]} {activeYear}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Mulai susun LKH harian secara otomatis dari jadwal, agenda, dan tugas di Generator LKH.
          </p>
          <Link
            to="/dashboard/lkh-generator/buat"
            className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold"
          >
            <Plus size={14} /> Buat Laporan Harian
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {groupedByDate.map((group) => (
            <div
              key={group.date}
              className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#111916] shadow-xs overflow-hidden"
            >
              <div className="px-4 py-2.5 bg-slate-50/80 dark:bg-slate-900/50 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <CalendarDays size={15} className="text-emerald-600" />
                  <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">
                    {formatLongDate(group.date)}
                  </h3>
                  <span className="px-2 py-0.5 rounded-full bg-slate-200/70 dark:bg-slate-800 text-[10px] font-bold text-slate-700 dark:text-slate-300">
                    {group.items.length} aktivitas
                  </span>
                </div>
                <Link
                  to={`/dashboard/lkh-generator/buat?date=${group.date}`}
                  className="text-xs font-bold text-emerald-700 dark:text-emerald-300 hover:underline flex items-center gap-1"
                >
                  <Plus size={13} /> Tambah di tanggal ini
                </Link>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {group.items.map((item, idx) => {
                  const srcMeta = SOURCE_BADGE[item.sourceType] || SOURCE_BADGE.manual;
                  const verMeta = item.verificationStatus && item.verificationStatus !== 'none'
                    ? VERIFICATION_BADGE[item.verificationStatus]
                    : null;
                  return (
                    <div key={item.clientUid} className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 hover:bg-slate-50/40 dark:hover:bg-slate-900/20">
                      <div className="space-y-1.5 min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[11px] font-extrabold text-slate-400">#{idx + 1}</span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${srcMeta.cls}`}>
                            {srcMeta.label}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                              item.status === 'saved'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                            }`}
                          >
                            {item.status === 'saved' ? 'Tersimpan' : 'Draft'}
                          </span>
                          {item.syncStatus !== 'synced' && (
                            <span className="px-2 py-0.5 rounded-full bg-orange-100 text-orange-800 text-[10px] font-bold">
                              Belum Sinkron
                            </span>
                          )}
                          {verMeta && (
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${verMeta.cls}`}>
                              {verMeta.label}
                            </span>
                          )}
                        </div>

                        <p className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">
                          {item.kegiatan}
                          {item.groupLabel ? <span className="font-normal text-slate-500"> ({item.groupLabel})</span> : null}
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-line">{item.uraian}</p>
                        {item.outputText && (
                          <p className="text-[11px] text-slate-500">
                            Output: <span className="font-semibold text-slate-700 dark:text-slate-200">{item.outputText}</span>
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => setDetailEntry(item)}
                          className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                          title="Detail laporan"
                        >
                          <Eye size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                          title="Edit entri"
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDupEntry(item);
                            setDupDate(new Date().toISOString().slice(0, 10));
                          }}
                          className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                          title="Duplikasi ke tanggal lain"
                        >
                          <Copy size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDelEntry(item)}
                          className="p-2 rounded-xl border border-rose-200 dark:border-rose-800/50 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                          title="Hapus entri"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Detail Modal */}
      {detailEntry && (
        <div className="mp-mobile-overlay-center fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#111916] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-y-auto max-h-full">
            <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                <FileCheck2 size={16} className="text-emerald-600" /> Detail Aktivitas LKH
              </h3>
              <button type="button" onClick={() => setDetailEntry(null)} className="text-slate-400 hover:text-slate-600">
                <X size={17} />
              </button>
            </div>
            <div className="p-4 space-y-2.5 text-xs">
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 dark:bg-slate-900 p-3">
                <div>
                  <span className="text-slate-400 block text-[10px] font-bold">TANGGAL</span>
                  <span className="font-bold text-slate-800 dark:text-white">{formatLongDate(detailEntry.entryDate)}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] font-bold">SUMBER & STATUS</span>
                  <span className="font-bold text-slate-800 dark:text-white">
                    {SOURCE_BADGE[detailEntry.sourceType]?.label || detailEntry.sourceType} •{' '}
                    {detailEntry.status === 'saved' ? 'Tersimpan' : 'Draft'}
                  </span>
                </div>
              </div>
              <div>
                <span className="text-[11px] font-bold text-slate-400">Kegiatan</span>
                <p className="font-extrabold text-slate-900 dark:text-white text-sm">{detailEntry.kegiatan}</p>
              </div>
              <div>
                <span className="text-[11px] font-bold text-slate-400">Uraian Pekerjaan</span>
                <p className="text-slate-700 dark:text-slate-200 whitespace-pre-line">{detailEntry.uraian}</p>
              </div>
              <div>
                <span className="text-[11px] font-bold text-slate-400">Hasil / Output</span>
                <p className="text-slate-700 dark:text-slate-200">{detailEntry.outputText || '-'}</p>
              </div>
              {detailEntry.notes && (
                <div>
                  <span className="text-[11px] font-bold text-slate-400">Catatan Tambahan</span>
                  <p className="text-slate-700 dark:text-slate-200">{detailEntry.notes}</p>
                </div>
              )}
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-400 flex justify-between flex-wrap gap-1">
                <span>Sinkronisasi: {detailEntry.syncStatus}</span>
                <span>Diperbarui: {new Date(detailEntry.updatedAt).toLocaleString('id-ID')}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editEntry && (
        <div className="mp-mobile-overlay-center fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#111916] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">Edit Aktivitas LKH ({editEntry.entryDate})</h3>
              <button type="button" onClick={() => setEditEntry(null)} className="text-slate-400 hover:text-slate-600">
                <X size={17} />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="p-4 space-y-3 overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">Kegiatan / Kategori *</label>
                  <input type="text" required value={editKegiatan} onChange={(e) => setEditKegiatan(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs" />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Status Laporan</label>
                  <select value={editStatus} onChange={(e) => setEditStatus(e.target.value as any)} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs">
                    <option value="saved">Tersimpan</option>
                    <option value="draft">Draft</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Uraian Pekerjaan *</label>
                <textarea rows={3} required value={editUraian} onChange={(e) => setEditUraian(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">Output / Hasil</label>
                  <input type="text" value={editOutput} onChange={(e) => setEditOutput(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs" />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Kelompok (Opsional)</label>
                  <input type="text" value={editGroup} onChange={(e) => setEditGroup(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Keterangan Tambahan</label>
                <input type="text" value={editNotes} onChange={(e) => setEditNotes(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs" />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button type="button" onClick={() => setEditEntry(null)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold">
                  Batal
                </button>
                <button type="submit" disabled={savingEdit} className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-extrabold">
                  {savingEdit ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Duplicate Modal */}
      {dupEntry && (
        <div className="mp-mobile-overlay-center fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#111916] border border-slate-200 dark:border-slate-800 shadow-2xl p-4 space-y-3">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">Duplikasi Aktivitas LKH</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Pilih tanggal tujuan untuk menyalin aktivitas <strong>"{dupEntry.kegiatan}"</strong> sebagai Draft baru:
            </p>
            <input
              type="date"
              value={dupDate}
              onChange={(e) => setDupDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
            />
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setDupEntry(null)} className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold">
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  await duplicateEntry(dupEntry, dupDate);
                  toast.success(`Aktivitas diduplikasi ke ${dupDate}`);
                  setDupEntry(null);
                }}
                className="px-3.5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-extrabold flex items-center gap-1"
              >
                <CheckCircle2 size={14} /> Duplikasi
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirm Modal */}
      {delEntry && (
        <div className="mp-mobile-overlay-confirm fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#111916] border border-slate-200 dark:border-slate-800 shadow-2xl p-4 space-y-3">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">Hapus Entri LKH?</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Aktivitas <strong>"{delEntry.kegiatan}"</strong> pada <strong>{delEntry.entryDate}</strong> akan dihapus. Sumber asli (Agenda/Jadwal/Tugas) tidak terpengaruh.
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDelEntry(null)} className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold">
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  await deleteEntry(delEntry.clientUid);
                  toast.success('Entri LKH dihapus');
                  setDelEntry(null);
                }}
                className="px-3.5 py-2 rounded-xl bg-rose-600 text-white text-xs font-extrabold"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
