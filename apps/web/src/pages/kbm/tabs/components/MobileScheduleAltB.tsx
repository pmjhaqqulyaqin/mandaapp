import React, { useState, useMemo, useEffect } from 'react';
import {
  AlertTriangle,
  Award,
  Check,
  ChevronDown,
  Clock,
  Download,
  FileSpreadsheet,
  MapPin,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { ConfirmSheet } from '../../../../components/mobile/ConfirmSheet';

export interface MobileJadwalSlot {
  id: string;
  guruId: string;
  guruName: string;
  kelasId: string;
  kelasName: string;
  subjectId: string;
  subjectKode: string;
  subjectNama: string;
  ruanganId: string | null;
  ruanganNama: string | null;
  dayOfWeek: number;
  jamKe: number;
}

interface MobileScheduleAltBProps {
  jadwal: MobileJadwalSlot[];
  classList: { id: string; name: string }[];
  gridClasses: { id: string; name: string }[];
  classLevels: string[];
  guruList: { id: string; name: string }[];
  viewMode: 'kelas' | 'guru';
  setViewMode: (mode: 'kelas' | 'guru') => void;
  selectedFilter: string;
  setSelectedFilter: (guruId: string) => void;
  classLevelFilter: string;
  setClassLevelFilter: (lvl: string) => void;
  canEdit: boolean;
  generating: boolean;
  syncing: boolean;
  importing: boolean;
  qualityScore: any;
  conflicts: any;
  onRefresh: () => void;
  onCheckQuality: () => void;
  onCheckConflicts: () => void;
  onOpenGenerate: () => void;
  onOpenSync: () => void;
  onOpenClear: () => void;
  onOpenVersions: () => void;
  onExport: (groupBy: string) => void;
  onExportGrid: () => void;
  onDownloadTemplate: () => void;
  onTriggerImport: () => void;
  onDeleteSlot: (id: string) => Promise<void> | void;
}

const DAY_NAMES: Record<number, string> = {
  1: 'Senin',
  2: 'Selasa',
  3: 'Rabu',
  4: 'Kamis',
  5: 'Jumat',
  6: 'Sabtu',
};

const DAY_SHORT: Record<number, string> = {
  1: 'Sen',
  2: 'Sel',
  3: 'Rab',
  4: 'Kam',
  5: 'Jum',
  6: 'Sab',
};

const BADGE_PALETTES = [
  'bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-500/20 dark:text-blue-200 dark:border-blue-500/30',
  'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-200 dark:border-emerald-500/30',
  'bg-purple-100 text-purple-800 border-purple-200 dark:bg-purple-500/20 dark:text-purple-200 dark:border-purple-500/30',
  'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-500/20 dark:text-amber-200 dark:border-amber-500/30',
  'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-500/20 dark:text-rose-200 dark:border-rose-500/30',
  'bg-cyan-100 text-cyan-800 border-cyan-200 dark:bg-cyan-500/20 dark:text-cyan-200 dark:border-cyan-500/30',
  'bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-500/20 dark:text-orange-200 dark:border-orange-500/30',
  'bg-indigo-100 text-indigo-800 border-indigo-200 dark:bg-indigo-500/20 dark:text-indigo-200 dark:border-indigo-500/30',
  'bg-teal-100 text-teal-800 border-teal-200 dark:bg-teal-500/20 dark:text-teal-200 dark:border-teal-500/30',
  'bg-pink-100 text-pink-800 border-pink-200 dark:bg-pink-500/20 dark:text-pink-200 dark:border-pink-500/30',
];

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

export const MobileScheduleAltB: React.FC<MobileScheduleAltBProps> = ({
  jadwal,
  gridClasses,
  classLevels,
  guruList,
  viewMode,
  setViewMode,
  selectedFilter,
  setSelectedFilter,
  classLevelFilter,
  setClassLevelFilter,
  canEdit,
  generating,
  syncing,
  importing,
  qualityScore,
  conflicts,
  onRefresh,
  onCheckQuality,
  onCheckConflicts,
  onOpenGenerate,
  onOpenSync,
  onOpenClear,
  onOpenVersions,
  onExport,
  onExportGrid,
  onDownloadTemplate,
  onTriggerImport,
  onDeleteSlot,
}) => {
  const [selectedDay, setSelectedDay] = useState<number>(1);
  const [selectedKelasId, setSelectedKelasId] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedSlotId, setExpandedSlotId] = useState<string | null>(null);
  const [pickerSheetOpen, setPickerSheetOpen] = useState(false);
  const [pickerSearch, setPickerSearch] = useState('');
  const [toolsSheetOpen, setToolsSheetOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<MobileJadwalSlot | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Pick first visible class automatically when switching levels or initializing
  useEffect(() => {
    if (viewMode !== 'kelas') return;
    if (selectedKelasId === 'ALL') return;
    const stillValid = gridClasses.some((c) => c.id === selectedKelasId);
    if (!stillValid) {
      setSelectedKelasId(gridClasses[0]?.id || 'ALL');
    }
  }, [gridClasses, selectedKelasId, viewMode]);

  useEffect(() => {
    if (!pickerSheetOpen && !toolsSheetOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPickerSheetOpen(false);
        setToolsSheetOpen(false);
      }
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = 'unset';
    };
  }, [pickerSheetOpen, toolsSheetOpen]);

  // Subject color badge mapping matching matrix order
  const subjectColorMap = useMemo(() => {
    const map = new Map<string, string>();
    const unique = [...new Set(jadwal.map((j) => j.subjectId))];
    unique.forEach((id, idx) => map.set(id, BADGE_PALETTES[idx % BADGE_PALETTES.length]));
    return map;
  }, [jadwal]);

  const filteredSlots = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return jadwal
      .filter((s) => {
        if (s.dayOfWeek !== selectedDay) return false;
        if (viewMode === 'kelas') {
          if (selectedKelasId && selectedKelasId !== 'ALL' && s.kelasId !== selectedKelasId) return false;
          if (classLevelFilter && !s.kelasName.toUpperCase().startsWith(classLevelFilter)) return false;
        } else {
          if (selectedFilter && s.guruId !== selectedFilter) return false;
        }
        if (q) {
          const hit =
            (s.subjectNama || '').toLowerCase().includes(q) ||
            (s.guruName || '').toLowerCase().includes(q) ||
            (s.kelasName || '').toLowerCase().includes(q) ||
            (s.ruanganNama || '').toLowerCase().includes(q);
          if (!hit) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.jamKe !== b.jamKe) return a.jamKe - b.jamKe;
        return (a.kelasName || '').localeCompare(b.kelasName || '');
      });
  }, [jadwal, selectedDay, viewMode, selectedKelasId, classLevelFilter, selectedFilter, searchQuery]);

  const selectedKelasObj = gridClasses.find((c) => c.id === selectedKelasId);
  const selectedGuruObj = guruList.find((g) => g.id === selectedFilter);
  const uniqueSubjectsCount = useMemo(() => new Set(jadwal.map((j) => j.subjectId)).size, [jadwal]);
  const activeDaysCount = useMemo(() => new Set(jadwal.map((j) => j.dayOfWeek)).size, [jadwal]);

  const activeTargetLabel =
    viewMode === 'kelas'
      ? selectedKelasId === 'ALL'
        ? classLevelFilter
          ? `Semua Kelas ${classLevelFilter} (${gridClasses.length})`
          : `Semua Kelas (${gridClasses.length})`
        : selectedKelasObj
        ? `Kelas ${selectedKelasObj.name}`
        : 'Semua Kelas'
      : selectedGuruObj
      ? selectedGuruObj.name
      : `Semua Guru (${guruList.length})`;

  const pickerFilteredClasses = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    if (!q) return gridClasses;
    return gridClasses.filter((c) => c.name.toLowerCase().includes(q));
  }, [gridClasses, pickerSearch]);

  const pickerFilteredGurus = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    if (!q) return guruList;
    return guruList.filter((g) => g.name.toLowerCase().includes(q));
  }, [guruList, pickerSearch]);

  const confirmDeleteSlot = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await onDeleteSlot(deleteTarget.id);
      setDeleteTarget(null);
      if (expandedSlotId === deleteTarget.id) setExpandedSlotId(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-3">
      {/* Control Card */}
      <section className="rounded-3xl bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] p-3.5 shadow-sm space-y-2.5">
        {/* Top Row: View Mode Switch + Refresh + Tools */}
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex p-1 rounded-xl bg-[#F2F6F4] dark:bg-[#14221B] border border-[#DCE5E0] dark:border-[#273B31]">
            <button
              type="button"
              onClick={() => {
                setViewMode('kelas');
                setSelectedFilter('');
                setExpandedSlotId(null);
              }}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-bold transition-all ${
                viewMode === 'kelas'
                  ? 'bg-[#059669] text-white shadow-sm'
                  : 'text-text-secondary dark:text-text-darkSecondary'
              }`}
            >
              Per Kelas
            </button>
            <button
              type="button"
              onClick={() => {
                setViewMode('guru');
                setSelectedFilter('');
                setExpandedSlotId(null);
              }}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-bold transition-all ${
                viewMode === 'guru'
                  ? 'bg-[#059669] text-white shadow-sm'
                  : 'text-text-secondary dark:text-text-darkSecondary'
              }`}
            >
              Per Guru
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onRefresh}
              aria-label="Muat ulang jadwal"
              className="w-9 h-9 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F6FAF8] dark:bg-[#14221B] text-text-secondary dark:text-text-darkSecondary flex items-center justify-center active:scale-95 transition-transform"
            >
              <RefreshCw size={15} />
            </button>
            <button
              type="button"
              onClick={() => setToolsSheetOpen(true)}
              className="min-h-[36px] px-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F6FAF8] dark:bg-[#14221B] text-xs font-bold text-text-primary dark:text-text-darkPrimary inline-flex items-center gap-1 active:scale-95 transition-transform"
            >
              <span>Alat</span>
              <ChevronDown size={14} />
            </button>
          </div>
        </div>

        {/* Bottom-Sheet Target Picker Trigger (Kelas / Guru) */}
        <button
          type="button"
          onClick={() => {
            setPickerSearch('');
            setPickerSheetOpen(true);
          }}
          className="w-full min-h-[46px] px-3.5 py-2 rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F6FAF8] dark:bg-[#14221B] flex items-center justify-between gap-2 text-left active:scale-[0.99] transition-all hover:border-[#059669]/60"
        >
          <div className="min-w-0 flex-1">
            <p className="text-[10.5px] font-bold uppercase tracking-wider text-text-secondary dark:text-text-darkSecondary">
              {viewMode === 'kelas' ? 'Filter Kelas Aktif' : 'Filter Guru Aktif'}
            </p>
            <p className="text-sm font-extrabold text-[#065F46] dark:text-emerald-300 truncate">
              {activeTargetLabel}
            </p>
          </div>
          <span className="shrink-0 inline-flex items-center gap-1 text-xs font-bold text-[#059669] dark:text-emerald-400">
            <span>Ganti</span>
            <ChevronDown size={15} />
          </span>
        </button>

        {/* 6-Day Segmented Strip (Always fits 320px-430px without horizontal scroll) */}
        <div
          role="tablist"
          aria-label="Pilih Hari Pelajaran"
          className="grid grid-cols-6 gap-1 p-1 rounded-2xl bg-[#F6FAF8] dark:bg-[#14221B] border border-[#DCE5E0] dark:border-[#273B31]"
        >
          {[1, 2, 3, 4, 5, 6].map((day) => {
            const isActive = selectedDay === day;
            return (
              <button
                key={day}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => {
                  setSelectedDay(day);
                  setExpandedSlotId(null);
                }}
                className={`min-h-[40px] py-1 rounded-xl text-[11.5px] font-bold transition-all ${
                  isActive
                    ? 'bg-white dark:bg-[#1E2E26] text-[#065F46] dark:text-emerald-300 shadow-sm border border-[#A7F3D0] dark:border-emerald-700/40'
                    : 'text-text-secondary dark:text-text-darkSecondary'
                }`}
              >
                {DAY_SHORT[day]}
              </button>
            );
          })}
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-secondary pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari mapel, guru, kelas, atau ruangan..."
            className="w-full min-h-[40px] pl-10 pr-8 rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F6FAF8] dark:bg-[#14221B] text-xs font-medium text-text-primary dark:text-text-darkPrimary outline-none focus:border-[#059669]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Hapus pencarian"
              className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg flex items-center justify-center text-text-secondary"
            >
              <X size={13} />
            </button>
          )}
        </div>
      </section>

      {/* Inline Quality or Conflict Alert on Mobile if triggered */}
      {conflicts?.hasConflicts && (
        <div className="p-3 rounded-2xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/40 text-xs text-red-700 dark:text-red-300">
          <strong>Konflik Ditemukan:</strong> {conflicts.guruConflicts?.length || 0} konflik guru &amp; {conflicts.kelasConflicts?.length || 0} konflik kelas.
        </div>
      )}
      {qualityScore && qualityScore.totalSlots > 0 && (
        <div className="p-3.5 rounded-2xl bg-violet-50 dark:bg-violet-950/30 border border-violet-200 dark:border-violet-800/40 flex items-center gap-3">
          <div className="text-xl font-black text-violet-600 dark:text-violet-300 tabular-nums">
            {qualityScore.percentage}%
          </div>
          <div className="text-xs text-violet-700 dark:text-violet-200 min-w-0">
            <div className="font-bold">Kualitas Jadwal</div>
            <div className="text-[11px] opacity-85">
              {qualityScore.violations?.length === 0
                ? 'Sempurna — bebas pelanggaran constraint'
                : `${qualityScore.violations?.length || 0} pelanggaran (penalti ${qualityScore.totalPenalty})`}
            </div>
          </div>
        </div>
      )}

      {/* Native Schedule Cards Container */}
      <section className="rounded-3xl bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] p-3.5 shadow-sm space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-extrabold uppercase tracking-wide text-[#065F46] dark:text-emerald-300">
            Jadwal {DAY_NAMES[selectedDay]}
          </h2>
          <span className="px-2.5 py-0.5 rounded-full bg-[#ECFDF5] dark:bg-emerald-950/50 border border-[#A7F3D0] dark:border-emerald-800/40 text-[#065F46] dark:text-emerald-300 text-[11px] font-bold tabular-nums">
            {filteredSlots.length} Slot
          </span>
        </div>

        {jadwal.length === 0 ? (
          <div className="py-10 px-4 text-center space-y-2">
            <Zap size={28} className="mx-auto text-emerald-500/40" />
            <p className="text-sm font-bold text-text-primary dark:text-text-darkPrimary">Belum ada jadwal</p>
            <p className="text-xs text-text-secondary dark:text-text-darkSecondary">
              {canEdit
                ? 'Buka menu Alat di atas lalu pilih Generate Jadwal untuk menyusun jadwal otomatis.'
                : 'Jadwal KBM semester ini belum dipublikasikan.'}
            </p>
          </div>
        ) : filteredSlots.length === 0 ? (
          <div className="py-8 px-4 text-center rounded-2xl bg-[#F6FAF8] dark:bg-[#14221B] border border-dashed border-[#DCE5E0] dark:border-[#273B31] space-y-2.5">
            <p className="text-xs font-semibold text-text-secondary dark:text-text-darkSecondary">
              Tidak ada jadwal pada hari <strong>{DAY_NAMES[selectedDay]}</strong> untuk filter saat ini.
            </p>
            <button
              type="button"
              onClick={() => {
                setViewMode('kelas');
                setSelectedFilter('');
                setClassLevelFilter('');
                setSelectedKelasId(gridClasses[0]?.id || 'ALL');
                setSearchQuery('');
              }}
              className="min-h-[36px] px-3.5 py-1.5 rounded-full bg-[#059669] text-white text-xs font-bold"
            >
              Reset Filter
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            {filteredSlots.map((slot) => {
              const badgePalette = subjectColorMap.get(slot.subjectId) || BADGE_PALETTES[0];
              const isExpanded = expandedSlotId === slot.id;
              return (
                <div
                  key={slot.id}
                  className="rounded-2xl bg-[#F6FAF8] dark:bg-[#14221B] border border-[#DCE5E0] dark:border-[#273B31] overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedSlotId(isExpanded ? null : slot.id)}
                    aria-expanded={isExpanded}
                    className="w-full p-3 text-left flex items-start gap-2.5 active:bg-[#EAF4EF]/60 dark:active:bg-[#1A2D24] transition-colors"
                  >
                    <span
                      className={`w-9 h-9 rounded-xl border text-xs font-extrabold flex items-center justify-center shrink-0 tabular-nums ${badgePalette}`}
                    >
                      {pad2(slot.jamKe)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13.5px] font-bold text-text-primary dark:text-text-darkPrimary leading-snug break-words">
                        {slot.subjectNama}
                      </p>
                      <p className="text-xs font-semibold text-text-secondary dark:text-text-darkSecondary mt-0.5 break-words">
                        {slot.guruName}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                        <span className="px-2 py-0.5 rounded-md bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] text-[11px] font-bold text-text-primary dark:text-text-darkPrimary">
                          {slot.kelasName}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] text-[11px] font-medium text-text-secondary dark:text-text-darkSecondary">
                          Jam ke-{slot.jamKe}
                        </span>
                        {slot.ruanganNama && (
                          <span className="px-2 py-0.5 rounded-md bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] text-[11px] font-medium text-[#059669] dark:text-emerald-400">
                            {slot.ruanganNama}
                          </span>
                        )}
                      </div>
                    </div>
                    <ChevronDown
                      size={16}
                      className={`shrink-0 text-text-secondary mt-0.5 transition-transform duration-150 ${
                        isExpanded ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {isExpanded && (
                    <div className="px-3 pb-3 pt-2.5 pl-[58px] border-t border-dashed border-[#DCE5E0] dark:border-[#273B31] space-y-2 text-xs">
                      <div className="text-text-secondary dark:text-text-darkSecondary flex flex-wrap gap-x-3 gap-y-1">
                        <span>
                          <strong>Kode:</strong> {slot.subjectKode || '-'}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin size={12} className="text-[#059669]" />
                          <span>{slot.ruanganNama || 'Ruang Kelas'}</span>
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setViewMode('guru');
                            setSelectedFilter(slot.guruId);
                            setExpandedSlotId(null);
                          }}
                          className="min-h-[34px] px-3 py-1 rounded-xl border border-[#059669] bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#065F46] dark:text-emerald-300 text-[11.5px] font-bold inline-flex items-center gap-1.5"
                        >
                          <Users size={12} />
                          <span>Semua Jam {slot.guruName}</span>
                        </button>

                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(slot)}
                            className="min-h-[34px] px-3 py-1 rounded-xl border border-red-200 dark:border-red-900/40 bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400 text-[11.5px] font-bold inline-flex items-center gap-1"
                          >
                            <Trash2 size={12} />
                            <span>Hapus Slot</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Bottom Sheet: Pilih Kelas atau Guru */}
      {pickerSheetOpen && (
        <div
          className="mp-mobile-overlay-sheet fixed inset-0 z-[2100] flex items-end justify-center print:hidden"
          onClick={() => setPickerSheetOpen(false)}
        >
          <div className="fixed inset-0 bg-black/55 backdrop-blur-sm" aria-hidden="true" />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={viewMode === 'kelas' ? 'Pilih Tingkat dan Kelas' : 'Pilih Guru Pengajar'}
            data-mp-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 w-full max-w-lg bg-white dark:bg-[#121D18] border-t border-[#DCE5E0] dark:border-[#273B31] rounded-t-3xl shadow-2xl overflow-hidden flex flex-col max-h-[86dvh] animate-in slide-in-from-bottom-4 duration-200"
          >
            <div className="pt-2.5 pb-1 flex justify-center shrink-0" aria-hidden="true">
              <div className="h-1.5 w-11 rounded-full bg-gray-300 dark:bg-gray-700" />
            </div>
            <div className="px-4 pt-1 pb-3 border-b border-[#DCE5E0] dark:border-[#273B31] flex items-center justify-between gap-2 shrink-0">
              <h3 className="text-base font-extrabold text-text-primary dark:text-text-darkPrimary">
                {viewMode === 'kelas' ? 'Pilih Tingkat & Kelas' : 'Pilih Guru Pengajar'}
              </h3>
              <button
                type="button"
                onClick={() => setPickerSheetOpen(false)}
                aria-label="Tutup pemilih"
                className="w-9 h-9 rounded-xl bg-[#F2F6F4] dark:bg-[#182921] text-text-secondary flex items-center justify-center"
              >
                <X size={17} />
              </button>
            </div>

            <div className="px-4 pt-3 space-y-2.5 shrink-0">
              {viewMode === 'kelas' && (
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setClassLevelFilter('')}
                    className={`min-h-[34px] px-3 rounded-full text-xs font-bold border ${
                      !classLevelFilter
                        ? 'bg-[#059669] text-white border-[#059669]'
                        : 'bg-[#F6FAF8] dark:bg-[#14221B] text-text-secondary border-[#DCE5E0] dark:border-[#273B31]'
                    }`}
                  >
                    Semua Jenjang
                  </button>
                  {classLevels.map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setClassLevelFilter(classLevelFilter === lvl ? '' : lvl)}
                      className={`min-h-[34px] px-3 rounded-full text-xs font-bold border ${
                        classLevelFilter === lvl
                          ? 'bg-[#059669] text-white border-[#059669]'
                          : 'bg-[#F6FAF8] dark:bg-[#14221B] text-text-secondary border-[#DCE5E0] dark:border-[#273B31]'
                      }`}
                    >
                      Kelas {lvl}
                    </button>
                  ))}
                </div>
              )}

              <div className="relative">
                <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-secondary pointer-events-none" />
                <input
                  type="search"
                  value={pickerSearch}
                  onChange={(e) => setPickerSearch(e.target.value)}
                  placeholder={viewMode === 'kelas' ? 'Cari kelas...' : 'Cari nama guru...'}
                  className="w-full min-h-[40px] pl-9 pr-3 rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F6FAF8] dark:bg-[#14221B] text-xs outline-none focus:border-[#059669]"
                />
              </div>
            </div>

            <div className="p-4 overflow-y-auto space-y-2 pb-safe">
              {viewMode === 'kelas' ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedKelasId('ALL');
                      setPickerSheetOpen(false);
                    }}
                    className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl border text-left text-xs font-bold flex items-center justify-between ${
                      selectedKelasId === 'ALL'
                        ? 'bg-[#ECFDF5] dark:bg-emerald-950/40 border-[#059669] text-[#065F46] dark:text-emerald-300'
                        : 'bg-[#F6FAF8] dark:bg-[#14221B] border-[#DCE5E0] dark:border-[#273B31]'
                    }`}
                  >
                    <span>Semua Kelas ({gridClasses.length} kelas)</span>
                    {selectedKelasId === 'ALL' && <Check size={16} />}
                  </button>
                  {pickerFilteredClasses.map((cls) => {
                    const isSel = selectedKelasId === cls.id;
                    return (
                      <button
                        key={cls.id}
                        type="button"
                        onClick={() => {
                          setSelectedKelasId(cls.id);
                          setPickerSheetOpen(false);
                        }}
                        className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl border text-left text-xs font-bold flex items-center justify-between ${
                          isSel
                            ? 'bg-[#ECFDF5] dark:bg-emerald-950/40 border-[#059669] text-[#065F46] dark:text-emerald-300'
                            : 'bg-[#F6FAF8] dark:bg-[#14221B] border-[#DCE5E0] dark:border-[#273B31]'
                        }`}
                      >
                        <span>Kelas {cls.name}</span>
                        {isSel && <Check size={16} />}
                      </button>
                    );
                  })}
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedFilter('');
                      setPickerSheetOpen(false);
                    }}
                    className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl border text-left text-xs font-bold flex items-center justify-between ${
                      !selectedFilter
                        ? 'bg-[#ECFDF5] dark:bg-emerald-950/40 border-[#059669] text-[#065F46] dark:text-emerald-300'
                        : 'bg-[#F6FAF8] dark:bg-[#14221B] border-[#DCE5E0] dark:border-[#273B31]'
                    }`}
                  >
                    <span>Semua Guru ({guruList.length} guru)</span>
                    {!selectedFilter && <Check size={16} />}
                  </button>
                  {pickerFilteredGurus.map((g) => {
                    const isSel = selectedFilter === g.id;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => {
                          setSelectedFilter(g.id);
                          setPickerSheetOpen(false);
                        }}
                        className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl border text-left text-xs font-bold flex items-center justify-between ${
                          isSel
                            ? 'bg-[#ECFDF5] dark:bg-emerald-950/40 border-[#059669] text-[#065F46] dark:text-emerald-300'
                            : 'bg-[#F6FAF8] dark:bg-[#14221B] border-[#DCE5E0] dark:border-[#273B31]'
                        }`}
                      >
                        <span className="truncate pr-2">{g.name}</span>
                        {isSel && <Check size={16} className="shrink-0" />}
                      </button>
                    );
                  })}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Bottom Sheet: Alat & Utilitas Jadwal */}
      {toolsSheetOpen && (
        <div
          className="mp-mobile-overlay-sheet fixed inset-0 z-[2100] flex items-end justify-center print:hidden"
          onClick={() => setToolsSheetOpen(false)}
        >
          <div className="fixed inset-0 bg-black/55 backdrop-blur-sm" aria-hidden="true" />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Alat dan Utilitas Jadwal"
            data-mp-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 w-full max-w-lg bg-white dark:bg-[#121D18] border-t border-[#DCE5E0] dark:border-[#273B31] rounded-t-3xl shadow-2xl overflow-hidden flex flex-col max-h-[86dvh] animate-in slide-in-from-bottom-4 duration-200"
          >
            <div className="pt-2.5 pb-1 flex justify-center shrink-0" aria-hidden="true">
              <div className="h-1.5 w-11 rounded-full bg-gray-300 dark:bg-gray-700" />
            </div>
            <div className="px-4 pt-1 pb-3 border-b border-[#DCE5E0] dark:border-[#273B31] flex items-center justify-between">
              <h3 className="text-base font-extrabold text-text-primary dark:text-text-darkPrimary">
                Alat &amp; Statistik Jadwal
              </h3>
              <button
                type="button"
                onClick={() => setToolsSheetOpen(false)}
                aria-label="Tutup menu alat"
                className="w-9 h-9 rounded-xl bg-[#F2F6F4] dark:bg-[#182921] text-text-secondary flex items-center justify-center"
              >
                <X size={17} />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-2 pb-safe">
              <div className="p-3 rounded-2xl bg-[#ECFDF5] dark:bg-emerald-950/40 border border-[#A7F3D0] dark:border-emerald-800/40 text-xs text-[#065F46] dark:text-emerald-200">
                Total: <strong>{jadwal.length} slot</strong> • Mapel: <strong>{uniqueSubjectsCount}</strong> • Hari: <strong>{activeDaysCount}</strong>
              </div>

              {jadwal.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setToolsSheetOpen(false);
                    onCheckQuality();
                  }}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl bg-[#F6FAF8] dark:bg-[#14221B] border border-[#DCE5E0] dark:border-[#273B31] text-xs font-bold flex items-center gap-2.5 text-left"
                >
                  <Award size={16} className="text-violet-600 shrink-0" />
                  <span>Cek Kualitas Jadwal</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setToolsSheetOpen(false);
                  onCheckConflicts();
                }}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl bg-[#F6FAF8] dark:bg-[#14221B] border border-[#DCE5E0] dark:border-[#273B31] text-xs font-bold flex items-center gap-2.5 text-left"
              >
                <AlertTriangle size={16} className="text-amber-600 shrink-0" />
                <span>Cek Konflik Guru &amp; Kelas</span>
              </button>

              {canEdit && (
                <>
                  <button
                    type="button"
                    disabled={generating}
                    onClick={() => {
                      setToolsSheetOpen(false);
                      onOpenGenerate();
                    }}
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/40 text-xs font-bold text-amber-800 dark:text-amber-300 flex items-center gap-2.5 text-left disabled:opacity-50"
                  >
                    <Sparkles size={16} className="shrink-0" />
                    <span>{generating ? 'Sedang Generate...' : 'Generate Jadwal Otomatis'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={syncing || jadwal.length === 0}
                    onClick={() => {
                      setToolsSheetOpen(false);
                      onOpenSync();
                    }}
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl bg-[#ECFDF5] dark:bg-emerald-950/40 border border-[#A7F3D0] dark:border-emerald-800/40 text-xs font-bold text-[#065F46] dark:text-emerald-300 flex items-center gap-2.5 text-left disabled:opacity-50"
                  >
                    <RefreshCw size={16} className="shrink-0" />
                    <span>{syncing ? 'Menyinkronkan...' : 'Sync ke Jurnal Mengajar'}</span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => {
                  setToolsSheetOpen(false);
                  onExport('kelas');
                }}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl bg-[#F6FAF8] dark:bg-[#14221B] border border-[#DCE5E0] dark:border-[#273B31] text-xs font-bold flex items-center gap-2.5 text-left"
              >
                <Download size={16} className="text-[#059669] shrink-0" />
                <span>Export Excel per Kelas</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setToolsSheetOpen(false);
                  onExport('guru');
                }}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl bg-[#F6FAF8] dark:bg-[#14221B] border border-[#DCE5E0] dark:border-[#273B31] text-xs font-bold flex items-center gap-2.5 text-left"
              >
                <Download size={16} className="text-[#059669] shrink-0" />
                <span>Export Excel per Guru</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setToolsSheetOpen(false);
                  onExportGrid();
                }}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl bg-[#F6FAF8] dark:bg-[#14221B] border border-[#DCE5E0] dark:border-[#273B31] text-xs font-bold flex items-center gap-2.5 text-left"
              >
                <FileSpreadsheet size={16} className="text-amber-600 shrink-0" />
                <span>Export Grid Kode Excel</span>
              </button>

              {canEdit && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setToolsSheetOpen(false);
                      onDownloadTemplate();
                    }}
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl bg-[#F6FAF8] dark:bg-[#14221B] border border-[#DCE5E0] dark:border-[#273B31] text-xs font-bold flex items-center gap-2.5 text-left"
                  >
                    <Download size={16} className="text-blue-600 shrink-0" />
                    <span>Download Template Excel</span>
                  </button>
                  <button
                    type="button"
                    disabled={importing}
                    onClick={() => {
                      setToolsSheetOpen(false);
                      onTriggerImport();
                    }}
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl bg-[#F6FAF8] dark:bg-[#14221B] border border-[#DCE5E0] dark:border-[#273B31] text-xs font-bold flex items-center gap-2.5 text-left disabled:opacity-50"
                  >
                    <Upload size={16} className="text-blue-600 shrink-0" />
                    <span>Import dari Excel</span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => {
                  setToolsSheetOpen(false);
                  onOpenVersions();
                }}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl bg-[#F6FAF8] dark:bg-[#14221B] border border-[#DCE5E0] dark:border-[#273B31] text-xs font-bold flex items-center gap-2.5 text-left"
              >
                <Clock size={16} className="text-text-secondary shrink-0" />
                <span>Riwayat Versi Jadwal</span>
              </button>

              {canEdit && (
                <button
                  type="button"
                  onClick={() => {
                    setToolsSheetOpen(false);
                    onOpenClear();
                  }}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/40 text-xs font-bold text-red-600 dark:text-red-400 flex items-center gap-2.5 text-left"
                >
                  <Trash2 size={16} className="shrink-0" />
                  <span>Hapus Semua Jadwal</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Safe Confirmation for Deleting a Slot */}
      <ConfirmSheet
        isOpen={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        onConfirm={confirmDeleteSlot}
        title="Hapus Slot Jadwal?"
        message={
          deleteTarget
            ? `Hapus "${deleteTarget.subjectNama}" (${deleteTarget.kelasName} • ${DAY_NAMES[deleteTarget.dayOfWeek]} Jam ke-${deleteTarget.jamKe})?`
            : ''
        }
        confirmLabel="Ya, Hapus"
        cancelLabel="Batal"
        variant="danger"
        isLoading={deleting}
      />
    </div>
  );
};
