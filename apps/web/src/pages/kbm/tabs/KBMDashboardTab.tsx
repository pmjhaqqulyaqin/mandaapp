import { useState, useEffect, useMemo } from 'react';
import { apiClient } from '../../../lib/api';
import {
  Users,
  BookOpen,
  Clock,
  TrendingUp,
  ArrowRight,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  Search,
  X,
  MoreVertical,
  Copy,
  Printer,
  FileSpreadsheet,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { toast } from 'sonner';
import { DataTableToolbar } from '../../../components/DataTableToolbar';
import { ActionSheet, type ActionSheetItem } from '../../../components/mobile/ActionSheet';
import {
  copyKbmRowsToClipboard,
  exportKbmRowsToExcel,
  printKbmRows,
  type KbmExportColumn,
} from '../utils/kbmExport';

interface Props {
  academicYearId: string;
  semester: string;
  semesterLabel: string;
  onNavigate: (tab: any) => void;
}

interface JtmGuruRow {
  id: string;
  name: string;
  nip?: string | null;
  grade?: string | null;
  type?: string | null;
  jamMengajar: number;
  setaraTugas: number;
  totalJtm: number;
  status: 'overload' | 'tinggi' | 'normal';
}

type StatusFilter = 'all' | 'active' | 'tinggi' | 'overload';

const JTM_LIMIT = 40;
const PAGE_SIZE_OPTIONS = [10, 25, 50, 100];

const JTM_COLUMNS: KbmExportColumn<JtmGuruRow>[] = [
  { header: 'Nama Guru', key: 'name' },
  { header: 'NIP', key: 'nip', transform: (v) => v || '-' },
  { header: 'Jam Mengajar', key: 'jamMengajar', transform: (v) => String(v || 0) },
  { header: 'Setara Tugas', key: 'setaraTugas', transform: (v) => String(v || 0) },
  { header: 'Total JTM', key: 'totalJtm', transform: (v) => String(v || 0) },
  {
    header: 'Status',
    key: 'status',
    transform: (v) => (v === 'overload' ? 'Overload' : v === 'tinggi' ? 'Tinggi' : 'Normal'),
  },
];

function getProgressTone(guru: JtmGuruRow) {
  if (guru.status === 'overload') {
    return {
      bar: 'bg-red-500',
      text: 'text-red-600 dark:text-red-400',
      badge: 'bg-red-100 dark:bg-red-500/20 text-red-700 dark:text-red-300',
    };
  }
  if (guru.status === 'tinggi') {
    return {
      bar: 'bg-amber-500',
      text: 'text-amber-600 dark:text-amber-400',
      badge: 'bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300',
    };
  }
  if (guru.totalJtm > 0) {
    return {
      bar: 'bg-emerald-500',
      text: 'text-emerald-700 dark:text-emerald-300',
      badge: 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300',
    };
  }
  return {
    bar: 'bg-gray-300 dark:bg-gray-600',
    text: 'text-gray-500 dark:text-gray-400',
    badge: 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300',
  };
}

function StatusBadge({ guru }: { guru: JtmGuruRow }) {
  const tone = getProgressTone(guru);
  if (guru.status === 'overload') {
    return (
      <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap ${tone.badge}`}>
        <AlertTriangle size={12} />
        Overload
      </span>
    );
  }
  if (guru.status === 'tinggi') {
    return (
      <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap ${tone.badge}`}>
        <Clock size={12} />
        Tinggi
      </span>
    );
  }
  if (guru.totalJtm > 0) {
    return (
      <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap ${tone.badge}`}>
        <CheckCircle2 size={12} />
        Normal
      </span>
    );
  }
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap ${tone.badge}`}>
      — Belum
    </span>
  );
}

export const KBMDashboardTab = ({ academicYearId, semester, semesterLabel, onNavigate }: Props) => {
  const [stats, setStats] = useState<any>(null);
  const [jtmSummary, setJtmSummary] = useState<JtmGuruRow[]>([]);
  const [loading, setLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [entriesPerPage, setEntriesPerPage] = useState<number>(10);
  const [showAll, setShowAll] = useState<boolean>(false);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [exportSheetOpen, setExportSheetOpen] = useState<boolean>(false);
  const [detailGuru, setDetailGuru] = useState<JtmGuruRow | null>(null);

  useEffect(() => {
    if (!academicYearId) return;
    setLoading(true);
    Promise.all([
      apiClient(`/kbm/dashboard?academicYearId=${academicYearId}&semester=${semester}`),
      apiClient(`/kbm/distribusi/summary?academicYearId=${academicYearId}&semester=${semester}`),
    ])
      .then(([dashData, jtmData]) => {
        setStats(dashData);
        setJtmSummary(Array.isArray(jtmData) ? jtmData : []);
        setCurrentPage(1);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [academicYearId, semester]);

  useEffect(() => {
    if (!detailGuru) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDetailGuru(null);
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = 'unset';
    };
  }, [detailGuru]);

  const filteredSummary = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return jtmSummary.filter((g) => {
      if (statusFilter === 'active' && g.totalJtm <= 0) return false;
      if (statusFilter === 'tinggi' && g.status !== 'tinggi') return false;
      if (statusFilter === 'overload' && g.status !== 'overload') return false;
      if (q) {
        return (
          (g.name || '').toLowerCase().includes(q) ||
          (g.nip || '').toLowerCase().includes(q) ||
          (g.grade || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [jtmSummary, searchQuery, statusFilter]);

  const effectivePerPage = showAll
    ? Math.max(1, filteredSummary.length)
    : Math.max(1, entriesPerPage);
  const totalPages = Math.max(1, Math.ceil(filteredSummary.length / effectivePerPage));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * effectivePerPage;
  const pageRows = filteredSummary.slice(startIdx, startIdx + effectivePerPage);

  if (!academicYearId) {
    return (
      <div className="flex items-center justify-center py-20 text-text-secondary">
        <p className="text-sm">Pilih Tahun Ajaran terlebih dahulu</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse py-2" aria-label="Memuat ringkasan KBM">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-20 rounded-2xl bg-[#F2F6F4] dark:bg-[#182921] border border-[#DCE5E0] dark:border-[#273B31]" />
          ))}
        </div>
        <div className="grid grid-cols-3 gap-2">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-16 rounded-2xl bg-[#F2F6F4] dark:bg-[#182921]" />
          ))}
        </div>
        <div className="h-64 rounded-2xl bg-[#F2F6F4] dark:bg-[#182921]" />
      </div>
    );
  }

  const statCards = [
    {
      label: 'Total Guru',
      value: stats?.totalGuru || 0,
      icon: <Users size={19} />,
      iconClass: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
    },
    {
      label: 'Total Kelas',
      value: stats?.totalKelas || 0,
      icon: <BookOpen size={19} />,
      iconClass: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
    },
    {
      label: 'Jam Mengajar',
      value: stats?.totalJamMengajar || 0,
      icon: <Clock size={19} />,
      iconClass: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
    },
    {
      label: 'Setara Tugas',
      value: stats?.totalSetaraTugas || 0,
      icon: <TrendingUp size={19} />,
      iconClass: 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300',
    },
  ];

  const overloadCount = jtmSummary.filter((g) => g.status === 'overload').length;
  const tinggiCount = jtmSummary.filter((g) => g.status === 'tinggi').length;
  const activeGuruCount = jtmSummary.filter((g) => g.totalJtm > 0).length;

  const toggleStatusFilter = (target: StatusFilter) => {
    setStatusFilter((prev) => (prev === target ? 'all' : target));
    setCurrentPage(1);
  };

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleEntriesChange = (nextSize: number) => {
    if (nextSize >= filteredSummary.length && !PAGE_SIZE_OPTIONS.includes(nextSize)) {
      setShowAll(true);
      setEntriesPerPage(nextSize);
    } else {
      setShowAll(false);
      setEntriesPerPage(nextSize);
    }
    setCurrentPage(1);
  };

  const exportSheetItems: ActionSheetItem[] = [
    {
      id: 'copy',
      label: 'Salin ke Clipboard (Tab)',
      description: `Salin ${filteredSummary.length} baris rekap sesuai filter aktif`,
      icon: <Copy size={17} />,
      onClick: async () => {
        const ok = await copyKbmRowsToClipboard(filteredSummary, JTM_COLUMNS);
        if (ok) toast.success(`${filteredSummary.length} data guru disalin ke clipboard`);
        else toast.error('Gagal menyalin data');
      },
    },
    {
      id: 'print',
      label: 'Cetak Rekap JTM',
      description: `Buka pratinjau cetak (${filteredSummary.length} guru)`,
      icon: <Printer size={17} />,
      onClick: () => {
        const ok = printKbmRows(filteredSummary, JTM_COLUMNS, `Rekap JTM Guru — ${semesterLabel || 'Semester'}`);
        if (!ok) toast.error('Pop-up cetak diblokir browser');
      },
    },
    {
      id: 'excel',
      label: 'Download Excel (.xlsx)',
      description: `Ekspor ${filteredSummary.length} baris ke spreadsheet`,
      icon: <FileSpreadsheet size={17} />,
      variant: 'primary',
      onClick: async () => {
        await exportKbmRowsToExcel(filteredSummary, JTM_COLUMNS, 'Rekap JTM Guru');
        toast.success('File Excel Rekap JTM disiapkan');
      },
    },
    ...PAGE_SIZE_OPTIONS.map((n) => ({
      id: `size-${n}`,
      label: `Tampilkan ${n} guru per halaman`,
      variant: (!showAll && entriesPerPage === n ? 'primary' : 'default') as 'primary' | 'default',
      onClick: () => {
        setShowAll(false);
        setEntriesPerPage(n);
        setCurrentPage(1);
      },
    })),
    {
      id: 'size-all',
      label: `Tampilkan Semua (${filteredSummary.length} guru)`,
      variant: (showAll ? 'primary' : 'default') as 'primary' | 'default',
      onClick: () => {
        setShowAll(true);
        setCurrentPage(1);
      },
    },
  ];

  return (
    <div className="space-y-4">
      {/* 4 Tactile KPI Cards (2x2 Mobile -> 4 Col Desktop) */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 md:gap-3">
        {statCards.map((card) => (
          <div
            key={card.label}
            className="rounded-2xl bg-[#F8FAF9] dark:bg-[#182921] border border-[#DCE5E0] dark:border-[#273B31] p-3 md:p-4 flex items-center gap-2.5 md:gap-3 min-w-0"
          >
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${card.iconClass}`}>
              {card.icon}
            </div>
            <div className="min-w-0">
              <p className="text-xl md:text-2xl font-black text-text-primary dark:text-text-darkPrimary tabular-nums leading-tight">
                {card.value}
              </p>
              <p className="text-[11.5px] text-text-secondary dark:text-text-darkSecondary font-semibold truncate mt-0.5">
                {card.label}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Interactive 3-Column Status Summary Pills (Tap to Filter Rekap Table) */}
      <div className="grid grid-cols-3 gap-2 md:gap-3">
        <button
          type="button"
          onClick={() => toggleStatusFilter('active')}
          aria-pressed={statusFilter === 'active'}
          className={`text-left rounded-2xl p-2.5 md:p-3 border transition-all active:scale-[0.98] bg-emerald-50 dark:bg-emerald-500/10 ${
            statusFilter === 'active'
              ? 'border-emerald-500 ring-2 ring-emerald-500/30'
              : 'border-emerald-200 dark:border-emerald-500/20'
          }`}
        >
          <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 size={15} className="shrink-0" />
            <span className="text-base md:text-lg font-black tabular-nums leading-none">{activeGuruCount}</span>
          </div>
          <p className="text-[11.5px] font-bold text-emerald-800 dark:text-emerald-200 mt-1 leading-tight">
            Guru Aktif
          </p>
          <p className="text-[10px] md:text-[11px] text-emerald-700/80 dark:text-emerald-300/75 leading-tight mt-0.5">
            Sudah mengajar
          </p>
        </button>

        <button
          type="button"
          onClick={() => toggleStatusFilter('tinggi')}
          aria-pressed={statusFilter === 'tinggi'}
          className={`text-left rounded-2xl p-2.5 md:p-3 border transition-all active:scale-[0.98] bg-amber-50 dark:bg-amber-500/10 ${
            statusFilter === 'tinggi'
              ? 'border-amber-500 ring-2 ring-amber-500/30'
              : 'border-amber-200 dark:border-amber-500/20'
          }`}
        >
          <div className="flex items-center gap-1.5 text-amber-700 dark:text-amber-300">
            <AlertCircle size={15} className="shrink-0" />
            <span className="text-base md:text-lg font-black tabular-nums leading-none">{tinggiCount}</span>
          </div>
          <p className="text-[11.5px] font-bold text-amber-800 dark:text-amber-200 mt-1 leading-tight">
            JTM Tinggi
          </p>
          <p className="text-[10px] md:text-[11px] text-amber-700/80 dark:text-amber-300/75 leading-tight mt-0.5">
            25–40 JP/mgg
          </p>
        </button>

        <button
          type="button"
          onClick={() => toggleStatusFilter('overload')}
          aria-pressed={statusFilter === 'overload'}
          className={`text-left rounded-2xl p-2.5 md:p-3 border transition-all active:scale-[0.98] bg-red-50 dark:bg-red-500/10 ${
            statusFilter === 'overload'
              ? 'border-red-500 ring-2 ring-red-500/30'
              : 'border-red-200 dark:border-red-500/20'
          }`}
        >
          <div className="flex items-center gap-1.5 text-red-700 dark:text-red-300">
            <AlertTriangle size={15} className="shrink-0" />
            <span className="text-base md:text-lg font-black tabular-nums leading-none">{overloadCount}</span>
          </div>
          <p className="text-[11.5px] font-bold text-red-800 dark:text-red-200 mt-1 leading-tight">
            Overload
          </p>
          <p className="text-[10px] md:text-[11px] text-red-700/80 dark:text-red-300/75 leading-tight mt-0.5">
            &gt; 40 JP/mgg
          </p>
        </button>
      </div>

      {/* Quick Actions (Balanced 2-col Mobile Thumb-Friendly, Inline Desktop) */}
      <div className="grid grid-cols-2 md:flex md:flex-wrap gap-2">
        <button
          type="button"
          onClick={() => onNavigate('distribusi')}
          className="min-h-[44px] flex items-center justify-center md:justify-start gap-2 px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-white text-xs font-bold shadow-sm hover:shadow-md transition-all active:scale-95"
        >
          <BookOpen size={15} className="shrink-0" />
          <span className="truncate">Distribusi Jam</span>
          <ArrowRight size={13} className="shrink-0 hidden sm:inline" />
        </button>
        <button
          type="button"
          onClick={() => onNavigate('tugas')}
          className="min-h-[44px] flex items-center justify-center md:justify-start gap-2 px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-purple-500 to-purple-600 text-white text-xs font-bold shadow-sm hover:shadow-md transition-all active:scale-95"
        >
          <Users size={15} className="shrink-0" />
          <span className="truncate">Tugas Tambahan</span>
          <ArrowRight size={13} className="shrink-0 hidden sm:inline" />
        </button>
      </div>

      {/* Rekap JTM Guru Section */}
      <section className="rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] p-3 md:p-4 space-y-3">
        <div className="flex items-start justify-between gap-2 flex-wrap">
          <div className="min-w-0">
            <h3 className="text-sm md:text-base font-extrabold text-text-primary dark:text-text-darkPrimary">
              Rekap JTM Guru — {semesterLabel || 'Semester'}
            </h3>
            <p className="text-xs text-text-secondary dark:text-text-darkSecondary mt-0.5 tabular-nums">
              {filteredSummary.length} dari {jtmSummary.length} guru
              {statusFilter !== 'all'
                ? ` • Filter: ${
                    statusFilter === 'active'
                      ? 'Guru Aktif'
                      : statusFilter === 'tinggi'
                      ? 'JTM Tinggi'
                      : 'Overload'
                  }`
                : ''}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {statusFilter !== 'all' && (
              <button
                type="button"
                onClick={() => {
                  setStatusFilter('all');
                  setCurrentPage(1);
                }}
                className="min-h-[40px] px-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#182921] text-xs font-bold text-text-primary dark:text-text-darkPrimary active:scale-95"
              >
                Reset
              </button>
            )}
            <button
              type="button"
              onClick={() => setExportSheetOpen(true)}
              className="md:hidden min-h-[40px] px-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#182921] text-xs font-bold text-text-primary dark:text-text-darkPrimary flex items-center gap-1.5 active:scale-95"
              aria-label="Menu ekspor dan jumlah baris"
            >
              <MoreVertical size={15} />
              <span>Ekspor &amp; {showAll ? 'Semua' : entriesPerPage}</span>
            </button>
          </div>
        </div>

        {/* Search Input (All Viewports) */}
        <div className="relative">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-secondary pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Cari nama guru, NIP, atau golongan..."
            className="w-full min-h-[44px] pl-10 pr-9 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#182921] text-sm text-text-primary dark:text-text-darkPrimary placeholder:text-text-secondary outline-none focus:border-emerald-500 focus:bg-white dark:focus:bg-[#121D18]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setCurrentPage(1);
              }}
              aria-label="Hapus pencarian guru"
              className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-text-secondary"
            >
              <X size={15} />
            </button>
          )}
        </div>

        {/* Desktop DataTableToolbar */}
        <div className="hidden md:block">
          <DataTableToolbar
            data={filteredSummary}
            columns={JTM_COLUMNS}
            fileName="Rekap_JTM_Guru"
            title={`Rekap JTM Guru — ${semesterLabel || 'Semester'}`}
            entriesPerPage={showAll ? filteredSummary.length : entriesPerPage}
            onEntriesPerPageChange={handleEntriesChange}
            totalEntries={filteredSummary.length}
          />
        </div>

        {/* Mobile Native Card List (Zero Horizontal Overflow, Full Data Accessible) */}
        <div className="md:hidden space-y-2.5">
          {pageRows.length === 0 ? (
            <div className="rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] p-6 text-center text-sm text-text-secondary">
              {jtmSummary.length === 0
                ? 'Belum ada data distribusi jam'
                : 'Tidak ada guru yang cocok dengan pencarian atau filter'}
            </div>
          ) : (
            pageRows.map((guru, idx) => {
              const isExpanded = !!expandedIds[guru.id];
              const pct = Math.min(100, Math.round((guru.totalJtm / JTM_LIMIT) * 100));
              const tone = getProgressTone(guru);
              return (
                <div
                  key={guru.id}
                  className="rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F8FAF9] dark:bg-[#16241E] overflow-hidden shadow-sm"
                >
                  <button
                    type="button"
                    onClick={() => toggleExpand(guru.id)}
                    aria-expanded={isExpanded}
                    className="w-full p-3 text-left flex flex-col gap-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-extrabold text-text-primary dark:text-text-darkPrimary leading-snug break-words">
                          {startIdx + idx + 1}. {guru.name}
                        </p>
                        {guru.nip && (
                          <p className="text-[11px] text-text-secondary dark:text-text-darkSecondary mt-0.5 tabular-nums">
                            NIP {guru.nip}{guru.grade ? ` • Gol. ${guru.grade}` : ''}
                          </p>
                        )}
                      </div>
                      <StatusBadge guru={guru} />
                    </div>

                    <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-white dark:bg-[#121D18] border border-[#DCE5E0]/70 dark:border-[#273B31] p-2">
                      <div>
                        <span className="block text-[10.5px] font-semibold text-text-secondary">Mengajar</span>
                        <span className="block text-sm font-extrabold text-text-primary dark:text-text-darkPrimary tabular-nums">
                          {guru.jamMengajar} JP
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10.5px] font-semibold text-text-secondary">Tugas</span>
                        <span className="block text-sm font-extrabold text-purple-600 dark:text-purple-400 tabular-nums">
                          {guru.setaraTugas} JP
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10.5px] font-semibold text-text-secondary">Total JTM</span>
                        <span className={`block text-sm font-black tabular-nums ${tone.text}`}>
                          {guru.totalJtm} JP
                        </span>
                      </div>
                    </div>

                    <div>
                      <div className="h-1.5 w-full rounded-full bg-[#DCE5E0] dark:bg-[#273B31] overflow-hidden">
                        <div className={`h-full rounded-full ${tone.bar}`} style={{ width: `${pct}%` }} />
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-text-secondary mt-1">
                        <span className="tabular-nums">{pct}% dari batas 40 JP</span>
                        <span className="font-bold text-primary inline-flex items-center gap-0.5">
                          {isExpanded ? 'Tutup' : 'Rincian'}
                          <ChevronDown size={13} className={`transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                        </span>
                      </div>
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="px-3 pb-3 pt-2 border-t border-[#DCE5E0]/70 dark:border-[#273B31] bg-white dark:bg-[#121D18] space-y-2 text-xs">
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <span className="text-text-secondary block">NIP / NIY</span>
                          <span className="font-bold text-text-primary dark:text-text-darkPrimary tabular-nums">
                            {guru.nip || '-'}
                          </span>
                        </div>
                        <div>
                          <span className="text-text-secondary block">Golongan / Jenis</span>
                          <span className="font-bold text-text-primary dark:text-text-darkPrimary">
                            {guru.grade || '-'} {guru.type ? `(${guru.type})` : ''}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setDetailGuru(guru)}
                        className="w-full min-h-[40px] rounded-xl bg-[#D1FAE5] dark:bg-emerald-950/60 text-[#065F46] dark:text-emerald-300 font-bold text-xs flex items-center justify-center gap-1.5 active:scale-[0.99]"
                      >
                        Buka Ringkasan Guru
                        <ArrowRight size={13} />
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto rounded-xl border border-[#DCE5E0] dark:border-[#273B31]">
          <table className="w-full text-[12.5px]">
            <thead>
              <tr className="bg-[#F8FAF9] dark:bg-[#16241E] text-left border-b border-[#DCE5E0] dark:border-[#273B31]">
                <th className="px-3 py-2.5 font-bold text-text-secondary w-12">No</th>
                <th className="px-3 py-2.5 font-bold text-text-secondary">Nama Guru</th>
                <th className="px-3 py-2.5 font-bold text-text-secondary text-center">NIP</th>
                <th className="px-3 py-2.5 font-bold text-text-secondary text-center">Mengajar</th>
                <th className="px-3 py-2.5 font-bold text-text-secondary text-center">Tugas</th>
                <th className="px-3 py-2.5 font-bold text-text-secondary text-center">Total</th>
                <th className="px-3 py-2.5 font-bold text-text-secondary text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE5E0]/60 dark:divide-[#273B31]">
              {pageRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3 py-10 text-center text-text-secondary">
                    {jtmSummary.length === 0
                      ? 'Belum ada data distribusi jam'
                      : 'Tidak ada guru yang cocok dengan pencarian atau filter'}
                  </td>
                </tr>
              ) : (
                pageRows.map((guru, i) => (
                  <tr
                    key={guru.id}
                    onClick={() => setDetailGuru(guru)}
                    className="cursor-pointer hover:bg-[#EAF4EF]/50 dark:hover:bg-[#182921] transition-colors"
                  >
                    <td className="px-3 py-2.5 text-text-secondary tabular-nums">{startIdx + i + 1}</td>
                    <td className="px-3 py-2.5 font-bold text-text-primary dark:text-text-darkPrimary">
                      <div>{guru.name}</div>
                      {guru.grade && <span className="text-[11px] font-medium text-text-secondary">Gol. {guru.grade}</span>}
                    </td>
                    <td className="px-3 py-2.5 text-center text-text-secondary tabular-nums">{guru.nip || '-'}</td>
                    <td className="px-3 py-2.5 text-center font-bold text-text-primary dark:text-text-darkPrimary tabular-nums">
                      {guru.jamMengajar}
                    </td>
                    <td className="px-3 py-2.5 text-center font-bold text-purple-600 dark:text-purple-400 tabular-nums">
                      {guru.setaraTugas}
                    </td>
                    <td className="px-3 py-2.5 text-center font-black text-text-primary dark:text-text-darkPrimary tabular-nums">
                      {guru.totalJtm}
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      <StatusBadge guru={guru} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Real Working Pagination */}
        {filteredSummary.length > 0 && (
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#DCE5E0]/70 dark:border-[#273B31] flex-wrap text-xs text-text-secondary">
            <span className="tabular-nums">
              Menampilkan {startIdx + 1}–{Math.min(startIdx + pageRows.length, filteredSummary.length)} dari {filteredSummary.length} guru (Hal {safePage}/{totalPages})
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="min-h-[38px] px-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#182921] font-bold text-text-primary dark:text-text-darkPrimary flex items-center gap-1 disabled:opacity-40 disabled:pointer-events-none active:scale-95"
              >
                <ChevronLeft size={14} />
                <span>Prev</span>
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="min-h-[38px] px-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#182921] font-bold text-text-primary dark:text-text-darkPrimary flex items-center gap-1 disabled:opacity-40 disabled:pointer-events-none active:scale-95"
              >
                <span>Next</span>
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Mobile Export & Entries ActionSheet */}
      <ActionSheet
        isOpen={exportSheetOpen}
        onClose={() => setExportSheetOpen(false)}
        title="Ekspor & Tampilan Tabel"
        subtitle={`${filteredSummary.length} data guru sesuai filter aktif`}
        items={exportSheetItems}
      />

      {/* Guru Detail Bottom Sheet */}
      {detailGuru && (
        <div
          className="mp-mobile-overlay-center fixed inset-0 z-[2100] flex items-end sm:items-center justify-center p-0 sm:p-4 print:hidden"
          onClick={() => setDetailGuru(null)}
        >
          <div className="fixed inset-0 bg-black/55 backdrop-blur-sm" aria-hidden="true" />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Detail JTM ${detailGuru.name}`}
            data-mp-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 w-full max-w-md bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden animate-in slide-in-from-bottom-4 duration-200"
          >
            <div className="sm:hidden pt-2.5 pb-1 flex justify-center" aria-hidden="true">
              <div className="h-1.5 w-11 rounded-full bg-gray-300 dark:bg-gray-700" />
            </div>

            <div className="px-4 pt-2 sm:pt-4 pb-3 border-b border-[#DCE5E0]/70 dark:border-[#273B31] flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-base font-bold text-text-primary dark:text-text-darkPrimary break-words">
                  {detailGuru.name}
                </h3>
                <p className="text-xs text-text-secondary mt-0.5 tabular-nums">
                  NIP {detailGuru.nip || '-'} {detailGuru.grade ? `• Gol. ${detailGuru.grade}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailGuru(null)}
                aria-label="Tutup ringkasan guru"
                className="w-10 h-10 rounded-xl flex items-center justify-center text-gray-500 hover:bg-gray-100 dark:hover:bg-[#182921] shrink-0"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-4 space-y-3.5 max-h-[68dvh] overflow-y-auto pb-safe">
              <div className="flex items-center justify-between gap-2">
                <StatusBadge guru={detailGuru} />
                <span className="text-xs text-text-secondary tabular-nums">
                  {Math.min(100, Math.round((detailGuru.totalJtm / JTM_LIMIT) * 100))}% dari batas 40 JP
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 rounded-2xl bg-[#F2F6F4] dark:bg-[#182921] p-3">
                <div>
                  <span className="text-[11px] text-text-secondary block">Mengajar</span>
                  <span className="text-base font-extrabold text-text-primary dark:text-text-darkPrimary tabular-nums">
                    {detailGuru.jamMengajar} JP
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-text-secondary block">Tugas</span>
                  <span className="text-base font-extrabold text-purple-600 dark:text-purple-400 tabular-nums">
                    {detailGuru.setaraTugas} JP
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-text-secondary block">Total JTM</span>
                  <span className={`text-base font-black tabular-nums ${getProgressTone(detailGuru).text}`}>
                    {detailGuru.totalJtm} JP
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-[#DCE5E0] dark:border-[#273B31] p-3 text-xs space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-text-secondary">Kategori Pegawai</span>
                  <span className="font-bold text-text-primary dark:text-text-darkPrimary">{detailGuru.type || 'Guru'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-text-secondary">Periode</span>
                  <span className="font-bold text-text-primary dark:text-text-darkPrimary">{semesterLabel || 'Semester Aktif'}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setDetailGuru(null);
                    onNavigate('distribusi');
                  }}
                  className="min-h-[44px] rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#182921] font-bold text-xs text-text-primary dark:text-text-darkPrimary active:scale-95"
                >
                  Distribusi Jam
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDetailGuru(null);
                    onNavigate('tugas');
                  }}
                  className="min-h-[44px] rounded-xl bg-primary text-white font-bold text-xs active:scale-95"
                >
                  Tugas Tambahan
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
