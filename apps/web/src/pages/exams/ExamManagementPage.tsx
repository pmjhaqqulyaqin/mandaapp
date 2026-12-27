import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { apiClient } from '../../lib/api';
import { toast } from 'sonner';
import { Breadcrumbs } from '@mandaapp/ui/src/components/Breadcrumbs';
import {
  ArrowLeft,
  Calendar,
  CalendarDays,
  Check,
  ChevronDown,
  ClipboardCheck,
  CreditCard,
  DoorOpen,
  FileSpreadsheet,
  FileText,
  LayoutGrid,
  ListChecks,
  Loader2,
  Plus,
  Search,
  Users,
  X,
} from 'lucide-react';

// Tabs
import { MasterUjianTab } from './tabs/MasterUjianTab';
import { JadwalUjianTab } from './tabs/JadwalUjianTab';
import { PengawasTab } from './tabs/PengawasTab';
import { RuangPesertaTab } from './tabs/RuangPesertaTab';
import { KartuIdTab } from './tabs/KartuIdTab';
import { BeritaAcaraTab } from './tabs/BeritaAcaraTab';
import { DaftarHadirTab } from './tabs/DaftarHadirTab';
import { FormatNilaiTab } from './tabs/FormatNilaiTab';

// Modals
import { CreateUjianModal } from './components/CreateUjianModal';

type TabKey = 'master' | 'jadwal' | 'pengawas' | 'ruang' | 'kartu' | 'ba' | 'dh' | 'nilai';

const TABS: { key: TabKey; label: string; icon: React.ComponentType<{ size?: number; className?: string }>; shortLabel: string }[] = [
  { key: 'master', label: 'Master Ujian', icon: ClipboardCheck, shortLabel: 'Master' },
  { key: 'jadwal', label: 'Jadwal Ujian', icon: Calendar, shortLabel: 'Jadwal' },
  { key: 'pengawas', label: 'Pengawas', icon: Users, shortLabel: 'Pengawas' },
  { key: 'ruang', label: 'Ruang & Peserta', icon: DoorOpen, shortLabel: 'Ruang' },
  { key: 'kartu', label: 'Kartu & ID', icon: CreditCard, shortLabel: 'Kartu' },
  { key: 'ba', label: 'Berita Acara', icon: FileText, shortLabel: 'Berita Acara' },
  { key: 'dh', label: 'Daftar Hadir', icon: ListChecks, shortLabel: 'Daftar Hadir' },
  { key: 'nilai', label: 'Format Nilai', icon: FileSpreadsheet, shortLabel: 'Format Nilai' },
];

function formatDateCompactID(dateValue?: string): string {
  if (!dateValue) return '-';
  const parsed = new Date(dateValue);
  if (Number.isNaN(parsed.getTime())) return dateValue;
  return parsed.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

function getStatusBadgeInfo(status?: string) {
  if (status === 'aktif') {
    return {
      label: 'Status: Aktif',
      short: 'Aktif',
      glassClass: 'bg-white/20 border-white/30 text-white',
      pillClass: 'bg-[#D1FAE5] text-[#065F46] dark:bg-emerald-950/70 dark:text-emerald-300 border-emerald-500/30',
      dotClass: 'bg-emerald-400',
    };
  }
  if (status === 'draft') {
    return {
      label: 'Status: Draft',
      short: 'Draft',
      glassClass: 'bg-amber-400/25 border-amber-200/40 text-amber-50',
      pillClass: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border-amber-400/30',
      dotClass: 'bg-amber-400',
    };
  }
  return {
    label: 'Status: Selesai',
    short: 'Selesai',
    glassClass: 'bg-black/20 border-white/25 text-emerald-50',
    pillClass: 'bg-gray-100 text-gray-700 dark:bg-[#182921] dark:text-gray-300 border-gray-300/40 dark:border-[#273B31]',
    dotClass: 'bg-gray-400',
  };
}

export const ExamManagementPage = () => {
  const [ujianList, setUjianList] = useState<any[]>([]);
  const [selectedUjianId, setSelectedUjianId] = useState<string>('');
  const [selectedUjian, setSelectedUjian] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [pickerSheetOpen, setPickerSheetOpen] = useState(false);
  const [allTabsSheetOpen, setAllTabsSheetOpen] = useState(false);
  const [pickerSearch, setPickerSearch] = useState('');

  // Derive active tab from URL path (URL-driven tabs for sidebar & deep link navigation)
  const location = useLocation();
  const navigate = useNavigate();
  const tabSegment = location.pathname.split('/').filter(Boolean).pop();
  const activeTab: TabKey = (['jadwal', 'pengawas', 'ruang', 'kartu', 'ba', 'dh', 'nilai'].includes(tabSegment || ''))
    ? tabSegment as TabKey
    : 'master';

  const handleTabSelect = (key: TabKey) => {
    navigate(key === 'master' ? '/dashboard/exams' : `/dashboard/exams/${key}`);
  };

  const fetchUjianList = useCallback(async () => {
    try {
      const data = await apiClient<any[]>('/exams');
      setUjianList(data);
      setSelectedUjianId((prevId) => {
        if (prevId && data.some((u: any) => u.id === prevId)) return prevId;
        if (data.length > 0) {
          const active = data.find((u: any) => u.status === 'aktif') || data[0];
          return active.id;
        }
        return '';
      });
    } catch (err) {
      console.error('Failed to fetch ujian:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUjianList();
  }, [fetchUjianList]);

  useEffect(() => {
    if (selectedUjianId && ujianList.length > 0) {
      const found = ujianList.find((u) => u.id === selectedUjianId);
      setSelectedUjian(found || ujianList[0] || null);
    } else if (ujianList.length === 0) {
      setSelectedUjian(null);
    }
  }, [selectedUjianId, ujianList]);

  useEffect(() => {
    if (!pickerSheetOpen && !allTabsSheetOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPickerSheetOpen(false);
        setAllTabsSheetOpen(false);
      }
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = 'unset';
    };
  }, [pickerSheetOpen, allTabsSheetOpen]);

  const handleUjianCreated = (newUjian: any) => {
    fetchUjianList();
    if (newUjian?.id) setSelectedUjianId(newUjian.id);
    setCreateModalOpen(false);
    toast.success('Ujian berhasil dibuat!');
  };

  const handleSelectUjian = (id: string) => {
    setSelectedUjianId(id);
    setPickerSheetOpen(false);
    setPickerSearch('');
  };

  const filteredUjians = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    if (!q) return ujianList;
    return ujianList.filter((u) =>
      (u.namaUjian || '').toLowerCase().includes(q) ||
      (u.jenis || '').toLowerCase().includes(q) ||
      (u.tahunAjaran || '').toLowerCase().includes(q)
    );
  }, [ujianList, pickerSearch]);

  const refreshUjian = () => fetchUjianList();

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-3">
        <Loader2 className="animate-spin text-[#059669]" size={32} />
        <p className="text-xs font-medium text-text-secondary dark:text-text-darkSecondary">Memuat data Manajemen Ujian...</p>
      </div>
    );
  }

  const statusMeta = getStatusBadgeInfo(selectedUjian?.status);
  const periodeText = selectedUjian?.tanggalMulai
    ? `${formatDateCompactID(selectedUjian.tanggalMulai)} – ${formatDateCompactID(selectedUjian.tanggalSelesai)}`
    : 'Jadwal belum diatur';

  return (
    <div className="flex flex-col gap-3.5 md:gap-4">
      {/* Desktop Breadcrumbs */}
      <div className="hidden md:block">
        <Breadcrumbs items={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Manajemen Ujian' }]} />
      </div>

      {/* Hero Active Exam Switcher Card (Mobile & Responsive Tablet/Desktop Hero) */}
      <section
        aria-label="Agenda Ujian Aktif"
        className="rounded-3xl bg-gradient-to-br from-[#064E3B] via-[#059669] to-[#10B981] p-4 sm:p-5 text-white shadow-lg shadow-emerald-900/20 print:hidden"
      >
        <div className="flex items-center justify-between gap-2.5 flex-wrap">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              aria-label="Kembali ke dashboard"
              className="md:hidden w-10 h-10 rounded-xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center shrink-0 active:scale-95 transition-transform"
            >
              <ArrowLeft size={18} />
            </button>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-100/85">
                Manajemen Ujian
              </p>
              <span className={`mt-1 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${selectedUjian ? statusMeta.glassClass : 'bg-white/15 border-white/25 text-white'}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${selectedUjian ? statusMeta.dotClass : 'bg-white/60'}`} />
                {selectedUjian ? statusMeta.label : 'Belum Ada Agenda'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setCreateModalOpen(true)}
            className="min-h-[40px] px-3.5 py-2 rounded-full bg-white text-[#064E3B] hover:bg-emerald-50 font-bold text-xs flex items-center gap-1.5 shadow-sm active:scale-95 transition-all shrink-0 whitespace-nowrap"
          >
            <Plus size={15} />
            <span>Ujian Baru</span>
          </button>
        </div>

        <div className="mt-3 space-y-2">
          <h1 className="text-base sm:text-xl font-extrabold leading-snug tracking-tight text-white break-words">
            {selectedUjian ? selectedUjian.namaUjian : 'Mulai Kelola Agenda Ujian Madrasah'}
          </h1>

          {selectedUjian && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="px-2.5 py-1 rounded-xl bg-black/20 text-[11.5px] font-semibold text-emerald-50">
                {selectedUjian.jenis}
              </span>
              <span className="px-2.5 py-1 rounded-xl bg-black/20 text-[11.5px] font-semibold text-emerald-50">
                {selectedUjian.tahunAjaran} • {selectedUjian.semester}
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-black/20 text-[11.5px] font-semibold text-emerald-50 tabular-nums">
                <CalendarDays size={12} />
                {periodeText}
              </span>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setPickerSheetOpen(true)}
          className="mt-3.5 w-full min-h-[44px] px-3.5 py-2 rounded-2xl bg-white/15 hover:bg-white/20 border border-white/25 text-white text-xs font-bold flex items-center justify-between gap-2 active:scale-[0.99] transition-all"
        >
          <span className="truncate">
            {ujianList.length > 0
              ? `Ganti Ujian Aktif (${ujianList.length} agenda tersimpan)`
              : 'Belum ada agenda — ketuk untuk melihat'}
          </span>
          <ChevronDown size={17} className="shrink-0" />
        </button>
      </section>

      {/* Adaptive Pill Tabs + Quick "Semua 8 Tab" Grid Button */}
      <div className="flex items-center gap-2 print:hidden">
        <div
          className="flex-1 min-w-0 flex items-center gap-1.5 overflow-x-auto hide-scrollbar py-0.5 pr-1"
          role="tablist"
          aria-label="Navigasi modul Manajemen Ujian"
        >
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleTabSelect(tab.key)}
                className={`shrink-0 min-h-[42px] px-3.5 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 border transition-all active:scale-95 whitespace-nowrap ${
                  isActive
                    ? 'bg-[#059669] text-white border-[#059669] shadow-sm shadow-emerald-600/25'
                    : 'bg-white dark:bg-[#121D18] text-text-secondary dark:text-text-darkSecondary border-[#DCE5E0] dark:border-[#273B31] hover:bg-[#EAF4EF] dark:hover:bg-[#182921]'
                }`}
              >
                <Icon size={14} />
                <span className="md:hidden">{tab.shortLabel}</span>
                <span className="hidden md:inline">{tab.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setAllTabsSheetOpen(true)}
          aria-label="Lihat semua tab modul ujian"
          title="Pilih dari 8 modul ujian"
          className="w-[42px] h-[42px] rounded-2xl bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] text-[#059669] dark:text-emerald-400 flex items-center justify-center shrink-0 hover:bg-[#EAF4EF] dark:hover:bg-[#182921] active:scale-95 transition-all shadow-sm"
        >
          <LayoutGrid size={17} />
        </button>
      </div>

      {/* Tab Content Viewport */}
      {selectedUjian ? (
        activeTab === 'master' ? (
          <MasterUjianTab ujian={selectedUjian} onRefresh={refreshUjian} />
        ) : (
          <div className="bg-white dark:bg-[#121D18] rounded-3xl border border-[#DCE5E0] dark:border-[#273B31] shadow-sm overflow-hidden">
            <div className="p-3.5 sm:p-5">
              {activeTab === 'jadwal' && <JadwalUjianTab ujianId={selectedUjianId} />}
              {activeTab === 'pengawas' && <PengawasTab ujianId={selectedUjianId} />}
              {activeTab === 'ruang' && <RuangPesertaTab ujianId={selectedUjianId} />}
              {activeTab === 'kartu' && <KartuIdTab ujianId={selectedUjianId} ujian={selectedUjian} />}
              {activeTab === 'ba' && <BeritaAcaraTab ujianId={selectedUjianId} ujian={selectedUjian} />}
              {activeTab === 'dh' && <DaftarHadirTab ujianId={selectedUjianId} ujian={selectedUjian} />}
              {activeTab === 'nilai' && <FormatNilaiTab ujianId={selectedUjianId} ujian={selectedUjian} />}
            </div>
          </div>
        )
      ) : (
        <div className="bg-white dark:bg-[#121D18] rounded-3xl border border-[#DCE5E0] dark:border-[#273B31] p-8 sm:p-12 text-center shadow-sm">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-[#ECFDF5] dark:bg-emerald-950/50 flex items-center justify-center border border-[#A7F3D0] dark:border-emerald-800/40">
            <ClipboardCheck size={32} className="text-[#059669] dark:text-emerald-400" />
          </div>
          <h3 className="text-lg font-bold text-text-primary dark:text-text-darkPrimary mb-1">
            Belum Ada Agenda Ujian
          </h3>
          <p className="text-sm text-text-secondary dark:text-text-darkSecondary mb-5 max-w-md mx-auto">
            Buat agenda ujian pertama untuk mulai mengatur panitia, jadwal ujian, ruang peserta, pengawas, serta dokumen cetak.
          </p>
          <button
            type="button"
            onClick={() => setCreateModalOpen(true)}
            className="min-h-[46px] inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-[#065F46] to-[#059669] hover:brightness-105 text-white rounded-2xl text-sm font-bold transition-all active:scale-95 shadow-md shadow-emerald-600/25"
          >
            <Plus size={17} />
            Buat Ujian Baru
          </button>
        </div>
      )}

      {/* Bottom Sheet: Exam Switcher */}
      {pickerSheetOpen && (
        <div
          className="mp-mobile-overlay-sheet fixed inset-0 z-[2100] flex items-end sm:items-center justify-center p-0 sm:p-4 print:hidden"
          onClick={() => setPickerSheetOpen(false)}
        >
          <div className="fixed inset-0 bg-black/55 backdrop-blur-sm" aria-hidden="true" />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Pilih Agenda Ujian"
            data-mp-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 w-full max-w-lg bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[88dvh] animate-in slide-in-from-bottom-4 duration-200"
          >
            <div className="sm:hidden pt-2.5 pb-1 flex justify-center shrink-0" aria-hidden="true">
              <div className="h-1.5 w-11 rounded-full bg-gray-300 dark:bg-gray-700" />
            </div>

            <div className="px-4 pt-2 sm:pt-4 pb-3 border-b border-[#DCE5E0] dark:border-[#273B31] flex items-center justify-between gap-2 shrink-0">
              <div>
                <h2 className="text-base font-extrabold text-text-primary dark:text-text-darkPrimary">
                  Pilih Agenda Ujian
                </h2>
                <p className="text-xs text-text-secondary dark:text-text-darkSecondary">
                  {ujianList.length} agenda terdaftar
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPickerSheetOpen(false)}
                aria-label="Tutup pemilih ujian"
                className="w-10 h-10 rounded-xl bg-[#F2F6F4] dark:bg-[#182921] text-text-secondary flex items-center justify-center shrink-0"
              >
                <X size={18} />
              </button>
            </div>

            {ujianList.length > 2 && (
              <div className="px-4 pt-3 shrink-0">
                <div className="relative">
                  <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-secondary pointer-events-none" />
                  <input
                    type="search"
                    value={pickerSearch}
                    onChange={(e) => setPickerSearch(e.target.value)}
                    placeholder="Cari nama, jenis, atau tahun ujian..."
                    className="w-full min-h-[42px] pl-10 pr-3 rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F6FAF8] dark:bg-[#14221B] text-sm outline-none focus:border-[#059669]"
                  />
                </div>
              </div>
            )}

            <div className="p-4 overflow-y-auto space-y-2.5 flex-1">
              {filteredUjians.length === 0 ? (
                <div className="py-10 text-center text-sm text-text-secondary dark:text-text-darkSecondary">
                  {ujianList.length === 0
                    ? 'Belum ada agenda ujian. Buat ujian baru sekarang.'
                    : 'Tidak ada ujian yang sesuai pencarian.'}
                </div>
              ) : (
                filteredUjians.map((u) => {
                  const isSelected = u.id === selectedUjianId;
                  const meta = getStatusBadgeInfo(u.status);
                  return (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => handleSelectUjian(u.id)}
                      className={`w-full p-3.5 rounded-2xl border text-left transition-all flex items-start justify-between gap-3 active:scale-[0.99] ${
                        isSelected
                          ? 'bg-[#ECFDF5] dark:bg-emerald-950/40 border-[#059669] ring-1 ring-[#059669]/30'
                          : 'bg-[#F6FAF8] dark:bg-[#14221B] border-[#DCE5E0] dark:border-[#273B31] hover:border-[#059669]/50'
                      }`}
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-bold border ${meta.pillClass}`}>
                            {meta.short}
                          </span>
                          <span className="text-[11px] font-bold text-[#059669] dark:text-emerald-400">
                            {u.jenis}
                          </span>
                        </div>
                        <p className="text-sm font-bold text-text-primary dark:text-text-darkPrimary leading-snug break-words">
                          {u.namaUjian}
                        </p>
                        <p className="text-xs text-text-secondary dark:text-text-darkSecondary tabular-nums">
                          {u.tahunAjaran} • {u.semester}
                          {u.tanggalMulai ? ` • ${formatDateCompactID(u.tanggalMulai)}` : ''}
                        </p>
                      </div>
                      {isSelected && (
                        <div className="w-7 h-7 rounded-full bg-[#059669] text-white flex items-center justify-center shrink-0 mt-0.5">
                          <Check size={14} />
                        </div>
                      )}
                    </button>
                  );
                })
              )}
            </div>

            <div className="p-4 pt-3 border-t border-[#DCE5E0] dark:border-[#273B31] bg-[#F6FAF8] dark:bg-[#14221B] shrink-0 pb-safe">
              <button
                type="button"
                onClick={() => {
                  setPickerSheetOpen(false);
                  setCreateModalOpen(true);
                }}
                className="w-full min-h-[44px] rounded-2xl bg-gradient-to-r from-[#065F46] to-[#059669] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm active:scale-[0.99]"
              >
                <Plus size={16} />
                <span>Tambah Ujian Baru</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Sheet: All 8 Tabs Grid */}
      {allTabsSheetOpen && (
        <div
          className="mp-mobile-overlay-sheet fixed inset-0 z-[2100] flex items-end sm:items-center justify-center p-0 sm:p-4 print:hidden"
          onClick={() => setAllTabsSheetOpen(false)}
        >
          <div className="fixed inset-0 bg-black/55 backdrop-blur-sm" aria-hidden="true" />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Semua Modul Manajemen Ujian"
            data-mp-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 w-full max-w-md bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden animate-in slide-in-from-bottom-4 duration-200"
          >
            <div className="sm:hidden pt-2.5 pb-1 flex justify-center" aria-hidden="true">
              <div className="h-1.5 w-11 rounded-full bg-gray-300 dark:bg-gray-700" />
            </div>

            <div className="px-4 pt-2 sm:pt-4 pb-3 border-b border-[#DCE5E0] dark:border-[#273B31] flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-extrabold text-text-primary dark:text-text-darkPrimary">
                  Semua Modul Ujian ({TABS.length} Tab)
                </h2>
                <p className="text-xs text-text-secondary dark:text-text-darkSecondary">
                  Pilih modul kerja dengan cepat
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAllTabsSheetOpen(false)}
                aria-label="Tutup daftar modul ujian"
                className="w-10 h-10 rounded-xl bg-[#F2F6F4] dark:bg-[#182921] text-text-secondary flex items-center justify-center"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-4 grid grid-cols-2 gap-2.5 flex-1 min-h-0 overflow-y-auto">
              {TABS.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => {
                      handleTabSelect(tab.key);
                      setAllTabsSheetOpen(false);
                    }}
                    className={`min-h-[54px] p-3 rounded-2xl border flex items-center gap-2.5 text-left text-xs font-bold transition-all active:scale-95 ${
                      isActive
                        ? 'bg-[#059669] text-white border-[#059669] shadow-sm'
                        : 'bg-[#F6FAF8] dark:bg-[#14221B] text-text-primary dark:text-text-darkPrimary border-[#DCE5E0] dark:border-[#273B31] hover:border-[#059669]/50'
                    }`}
                  >
                    <Icon size={17} className="shrink-0" />
                    <span className="leading-snug">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Create Ujian Modal */}
      <CreateUjianModal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        onSuccess={handleUjianCreated}
      />
    </div>
  );
};
