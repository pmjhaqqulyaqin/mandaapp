import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookTemplate,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ClipboardList,
  FileSpreadsheet,
  HelpCircle,
  History,
  LayoutGrid,
  Plus,
  Printer,
  Settings as SettingsIcon,
  Sparkles,
  StickyNote,
  X,
} from 'lucide-react';
import { computeMonthlyMetrics, useLkh } from '../../hooks/api/useLkh';
import { useAuth } from '../../contexts/AuthContext';

const MONTH_NAMES = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];
const DAY_HEADERS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

const SUBMENU_CARDS = [
  {
    key: 'buat',
    title: 'Generator',
    desc: 'Susun laporan harian bertahap',
    href: '/dashboard/lkh-generator/buat',
    icon: <Sparkles size={18} />,
    gradient: 'from-teal-500 to-emerald-600',
    shadow: 'shadow-emerald-500/20',
  },
  {
    key: 'agenda',
    title: 'Agenda',
    desc: 'Jadwal acara madrasah & pribadi',
    href: '/dashboard/lkh-generator/agenda',
    icon: <CalendarDays size={18} />,
    gradient: 'from-blue-500 to-indigo-600',
    shadow: 'shadow-blue-500/20',
  },
  {
    key: 'tugas',
    title: 'Tugas',
    desc: 'Jabatan, piket & jadwal kerja',
    href: '/dashboard/lkh-generator/tugas',
    icon: <ClipboardList size={18} />,
    gradient: 'from-violet-500 to-purple-600',
    shadow: 'shadow-violet-500/20',
  },
  {
    key: 'template',
    title: 'Template',
    desc: 'Kerangka uraian cepat',
    href: '/dashboard/lkh-generator/template',
    icon: <BookTemplate size={18} />,
    gradient: 'from-cyan-500 to-sky-600',
    shadow: 'shadow-cyan-500/20',
  },
  {
    key: 'catatan',
    title: 'Catatan',
    desc: 'Catat ide lalu konversi ke LKH',
    href: '/dashboard/lkh-generator/catatan',
    icon: <StickyNote size={18} />,
    gradient: 'from-amber-500 to-orange-500',
    shadow: 'shadow-amber-500/20',
  },
  {
    key: 'riwayat',
    title: 'Riwayat',
    desc: 'Cari, edit & cek sumber LKH',
    href: '/dashboard/lkh-generator/riwayat',
    icon: <History size={18} />,
    gradient: 'from-emerald-500 to-green-600',
    shadow: 'shadow-emerald-500/20',
  },
  {
    key: 'laporan',
    title: 'Ekspor',
    desc: 'Cetak PDF, Word (.doc) & Excel',
    href: '/dashboard/lkh-generator/laporan',
    icon: <FileSpreadsheet size={18} />,
    gradient: 'from-indigo-600 to-slate-800',
    shadow: 'shadow-indigo-500/20',
  },
  {
    key: 'pengaturan',
    title: 'Pengaturan',
    desc: 'Tanda tangan & hari kerja',
    href: '/dashboard/lkh-generator/pengaturan',
    icon: <SettingsIcon size={18} />,
    gradient: 'from-slate-600 to-slate-800',
    shadow: 'shadow-slate-500/20',
  },
  {
    key: 'bantuan',
    title: 'Bantuan',
    desc: 'Panduan & FAQ LKH',
    href: '/dashboard/lkh-generator/bantuan',
    icon: <HelpCircle size={18} />,
    gradient: 'from-teal-600 to-cyan-700',
    shadow: 'shadow-teal-500/20',
  },
];

export const DashboardLkhPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    bootstrap,
    entries,
    agendas,
    tasks,
    notes,
    activeMonth,
    activeYear,
    setActiveMonthYear,
  } = useLkh();

  const [selectedDateModal, setSelectedDateModal] = useState<string | null>(null);
  const [showMobileMenuGrid, setShowMobileMenuGrid] = useState(false);

  React.useEffect(() => {
    const closeOnNav = () => setSelectedDateModal(null);
    window.addEventListener('mandaapp:close-mobile-overlays', closeOnNav);
    return () => window.removeEventListener('mandaapp:close-mobile-overlays', closeOnNav);
  }, []);

  const metrics = useMemo(
    () => computeMonthlyMetrics(activeMonth, activeYear, entries, bootstrap, agendas, tasks),
    [activeMonth, activeYear, entries, bootstrap, agendas, tasks]
  );

  const greeting = (() => {
    const h = new Date().getHours();
    if (h < 11) return 'Selamat Pagi';
    if (h < 15) return 'Selamat Siang';
    if (h < 18) return 'Selamat Sore';
    return 'Selamat Malam';
  })();

  const handlePrevMonth = () => {
    if (activeMonth === 0) setActiveMonthYear(11, activeYear - 1);
    else setActiveMonthYear(activeMonth - 1, activeYear);
  };

  const handleNextMonth = () => {
    if (activeMonth === 11) setActiveMonthYear(0, activeYear + 1);
    else setActiveMonthYear(activeMonth + 1, activeYear);
  };

  // Calendar matrix days
  const firstDayWeekday = new Date(activeYear, activeMonth, 1).getDay();
  const totalDays = new Date(activeYear, activeMonth + 1, 0).getDate();
  const calendarCells = useMemo(() => {
    const cells: Array<{ day: number | null; dateStr: string | null }> = [];
    for (let i = 0; i < firstDayWeekday; i++) cells.push({ day: null, dateStr: null });
    const mStr = String(activeMonth + 1).padStart(2, '0');
    for (let d = 1; d <= totalDays; d++) {
      cells.push({
        day: d,
        dateStr: `${activeYear}-${mStr}-${String(d).padStart(2, '0')}`,
      });
    }
    return cells;
  }, [activeMonth, activeYear, firstDayWeekday, totalDays]);

  const modalDateEntries = selectedDateModal
    ? entries.filter((e) => e.entryDate === selectedDateModal)
    : [];
  const modalHolidayReason = selectedDateModal
    ? metrics.holidayLabels.get(selectedDateModal) || []
    : [];

  return (
    <div className="space-y-3 lg:space-y-4 pb-24 md:pb-6">
      {/* Desktop Hero Banner (preserved unchanged on desktop; hidden on mobile since banner status moved to top gradient card) */}
      <div className="hidden lg:block rounded-3xl bg-gradient-to-br from-[#0F766E] via-[#059669] to-[#1D4ED8] p-4 sm:p-6 text-white shadow-lg shadow-emerald-950/15 relative overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 text-[11px] font-bold backdrop-blur-sm mb-2">
              {new Date().toLocaleDateString('id-ID', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}
            </span>
            <h2 className="text-lg sm:text-2xl font-extrabold tracking-tight leading-snug">
              {greeting}, {bootstrap?.employee?.name || user?.name || 'Pegawai'}!
            </h2>
            <p className="text-xs sm:text-sm text-white/85 mt-1">
              {metrics.todayCount > 0
                ? `Hari ini tercatat ${metrics.todaySavedCount} aktivitas tersimpan & ${metrics.todayDraftCount} draft.`
                : 'Belum ada aktivitas LKH hari ini. Susun laporan Anda dengan cepat dari agenda, jadwal, atau tugas.'}
            </p>
          </div>

          <div className="flex flex-wrap sm:flex-col items-stretch sm:items-end gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/dashboard/lkh-generator/buat')}
              className="px-4 py-3 rounded-2xl bg-white text-[#065F46] font-extrabold text-xs sm:text-sm shadow-md hover:bg-emerald-50 active:scale-95 transition-all flex items-center justify-center gap-2 min-h-[44px]"
            >
              <Plus size={18} />
              <span>BUAT LAPORAN HARIAN</span>
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => navigate('/dashboard/lkh-generator/riwayat')}
                className="flex-1 sm:flex-none px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-all"
              >
                <History size={14} />
                <span>Riwayat</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('/dashboard/lkh-generator/laporan')}
                className="flex-1 sm:flex-none px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-all"
              >
                <Printer size={14} />
                <span>Cetak Bulan Ini</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* KPI Cards (Compact on mobile so Calendar appears prominently, full spacing on desktop) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 lg:gap-3.5">
        <div className="bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl lg:rounded-2xl px-3 py-2 lg:p-3.5 shadow-sm">
          <p className="text-[10.5px] lg:text-[11px] font-bold text-text-secondary dark:text-text-darkSecondary truncate">
            Aktivitas Hari Ini
          </p>
          <div className="flex items-center lg:items-end justify-between mt-1 lg:mt-1.5 gap-1">
            <span className="text-lg lg:text-2xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums leading-none">
              {metrics.todayCount}
            </span>
            <span className="text-[10px] lg:text-[11px] font-bold px-1.5 lg:px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 truncate">
              {metrics.todaySavedCount > 0 ? 'Sudah Mengisi' : 'Belum Final'}
            </span>
          </div>
        </div>

        <div className="bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl lg:rounded-2xl px-3 py-2 lg:p-3.5 shadow-sm">
          <p className="text-[10.5px] lg:text-[11px] font-bold text-text-secondary dark:text-text-darkSecondary truncate">
            Progress Bulanan
          </p>
          <div className="flex items-center lg:items-end justify-between mt-1 lg:mt-1.5 gap-1">
            <span className="text-lg lg:text-2xl font-black text-blue-600 dark:text-blue-400 tabular-nums leading-none">
              {metrics.progressPct}%
            </span>
            <span className="text-[10px] lg:text-[11px] font-bold text-text-secondary tabular-nums">
              {metrics.filledDays}/{metrics.targetActiveDays} hari
            </span>
          </div>
          <div className="w-full h-1 lg:h-1.5 rounded-full bg-gray-100 dark:bg-gray-800 mt-1.5 lg:mt-2 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-teal-500 to-blue-600 transition-all duration-300"
              style={{ width: `${metrics.progressPct}%` }}
            />
          </div>
        </div>

        <div className="bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl lg:rounded-2xl px-3 py-2 lg:p-3.5 shadow-sm">
          <p className="text-[10.5px] lg:text-[11px] font-bold text-text-secondary dark:text-text-darkSecondary truncate">
            Total LKH Bulan Ini
          </p>
          <div className="flex items-center lg:items-end justify-between mt-1 lg:mt-1.5 gap-1">
            <span className="text-lg lg:text-2xl font-black text-indigo-600 dark:text-indigo-400 tabular-nums leading-none">
              {metrics.totalMonthEntries}
            </span>
            <span className="text-[10px] lg:text-[11px] font-bold text-text-secondary truncate">
              {MONTH_NAMES[activeMonth]}
            </span>
          </div>
        </div>

        <div className="bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl lg:rounded-2xl px-3 py-2 lg:p-3.5 shadow-sm">
          <p className="text-[10.5px] lg:text-[11px] font-bold text-text-secondary dark:text-text-darkSecondary truncate">
            Tugas & Catatan Aktif
          </p>
          <div className="flex items-center lg:items-end justify-between mt-1 lg:mt-1.5 gap-1">
            <span className="text-lg lg:text-2xl font-black text-amber-600 dark:text-amber-400 tabular-nums leading-none">
              {metrics.pendingTasks.length}
            </span>
            <span className="text-[10px] lg:text-[11px] font-bold text-text-secondary truncate">
              {notes.filter((n) => !n.isConverted).length} catatan siap
            </span>
          </div>
        </div>
      </div>

      {/* Monthly Calendar + Mobile Collapsible Menu Below Calendar + Activity/Agenda/Task Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 lg:gap-4">
        {/* Monthly Calendar Widget (+ Collapsible Compact Mobile Menu Grid right underneath) */}
        <div className="lg:col-span-7 flex flex-col gap-3">
          <div className="bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-2xl p-3.5 lg:p-4 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-bold text-text-primary dark:text-text-darkPrimary">
                Kalender Aktivitas LKH
              </h3>
              <p className="text-xs text-text-secondary dark:text-text-darkSecondary">
                Ketuk tanggal untuk melihat detail atau mengisi LKH
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handlePrevMonth}
                className="w-9 h-9 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] flex items-center justify-center hover:bg-gray-50 dark:hover:bg-gray-800"
                aria-label="Bulan sebelumnya"
              >
                <ChevronLeft size={16} />
              </button>
              <span className="text-xs font-extrabold px-2.5 min-w-[110px] text-center">
                {MONTH_NAMES[activeMonth]} {activeYear}
              </span>
              <button
                type="button"
                onClick={handleNextMonth}
                className="w-9 h-9 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] flex items-center justify-center hover:bg-gray-50 dark:hover:bg-gray-800"
                aria-label="Bulan berikutnya"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center mb-1.5">
            {DAY_HEADERS.map((dh, idx) => (
              <div
                key={dh}
                className={`text-[10.5px] font-bold py-1 ${
                  idx === 0 ? 'text-rose-500' : 'text-text-secondary dark:text-text-darkSecondary'
                }`}
              >
                {dh}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {calendarCells.map((cell, idx) => {
              if (!cell.day || !cell.dateStr) {
                return <div key={`empty-${idx}`} className="h-10 sm:h-11" />;
              }
              const dow = new Date(`${cell.dateStr}T00:00:00`).getDay();
              const isSunday = dow === 0;
              const isHoliday = metrics.holidayDates.has(cell.dateStr);
              const isFilled = metrics.filledDates.has(cell.dateStr);
              const isDraft = metrics.draftDates.has(cell.dateStr);
              const isToday = cell.dateStr === metrics.todayStr;

              return (
                <button
                  key={cell.dateStr}
                  type="button"
                  onClick={() => setSelectedDateModal(cell.dateStr)}
                  className={`h-10 sm:h-11 rounded-xl flex flex-col items-center justify-center text-xs font-bold relative transition-all active:scale-95 border ${
                    isToday
                      ? 'ring-2 ring-emerald-500 border-emerald-500'
                      : 'border-transparent'
                  } ${
                    isFilled
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/40'
                      : isDraft
                      ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200'
                      : isHoliday || isSunday
                      ? 'bg-rose-50/70 dark:bg-rose-950/20 text-rose-500 dark:text-rose-400'
                      : 'hover:bg-gray-50 dark:hover:bg-[#182921] text-text-primary dark:text-text-darkPrimary'
                  }`}
                >
                  <span className="tabular-nums">{cell.day}</span>
                  {(isFilled || isDraft || isHoliday) && (
                    <span
                      className={`w-1.5 h-1.5 rounded-full mt-0.5 ${
                        isFilled ? 'bg-emerald-500' : isDraft ? 'bg-amber-500' : 'bg-rose-500'
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3 mt-3 pt-2.5 border-t border-[#DCE5E0] dark:border-[#273B31] text-[11px] font-semibold text-text-secondary">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Terisi
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Draft
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500" /> Libur / Minggu
            </span>
          </div>
          </div>

          {/* Mobile Default-Hidden Compact Menu Grid Toggle (placed directly below Calendar) */}
          <div className="lg:hidden bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-2xl shadow-sm overflow-hidden">
            <div className="px-3 py-2 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowMobileMenuGrid((prev) => !prev)}
                aria-expanded={showMobileMenuGrid}
                className="flex-1 flex items-center justify-between gap-2 text-left py-0.5 active:scale-[0.99] transition-transform"
              >
                <span className="inline-flex items-center gap-2 text-xs font-extrabold text-text-primary dark:text-text-darkPrimary">
                  <span className="w-6 h-6 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
                    <LayoutGrid size={13} />
                  </span>
                  <span>Menu Fitur LKH</span>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-text-secondary">
                    {SUBMENU_CARDS.length}
                  </span>
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                  <span>{showMobileMenuGrid ? 'Sembunyikan' : 'Lihat Menu'}</span>
                  {showMobileMenuGrid ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </span>
              </button>
            </div>

            {showMobileMenuGrid && (
              <div className="px-2.5 pb-3 pt-1.5 border-t border-[#DCE5E0]/70 dark:border-[#273B31] grid grid-cols-3 sm:grid-cols-4 gap-2">
                {SUBMENU_CARDS.map((card) => (
                  <button
                    key={card.key}
                    type="button"
                    onClick={() => navigate(card.href)}
                    className="rounded-xl border border-[#DCE5E0]/80 dark:border-[#273B31] bg-[#F8FAF9] dark:bg-[#182921] p-2 flex flex-col items-center text-center gap-1.5 hover:border-emerald-400 active:scale-95 transition-all"
                  >
                    <div
                      className={`w-8 h-8 rounded-xl bg-gradient-to-br ${card.gradient} text-white flex items-center justify-center shadow-sm ${card.shadow}`}
                    >
                      {card.icon}
                    </div>
                    <span className="text-[10.5px] font-extrabold text-text-primary dark:text-text-darkPrimary leading-tight truncate w-full">
                      {card.title}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Side: Upcoming Agendas, Pending Tasks & Recent Activities */}
        <div className="lg:col-span-5 flex flex-col gap-3.5">
          {/* Recent LKH */}
          <div className="bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-2xl p-4 shadow-sm">
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="text-sm font-bold text-text-primary dark:text-text-darkPrimary">
                Aktivitas Terakhir
              </h3>
              <button
                type="button"
                onClick={() => navigate('/dashboard/lkh-generator/riwayat')}
                className="text-xs font-bold text-emerald-600 hover:underline"
              >
                Lihat Semua
              </button>
            </div>
            {metrics.recentEntries.length === 0 ? (
              <p className="text-xs text-text-secondary py-4 text-center">
                Belum ada LKH yang dibuat. Klik "BUAT LAPORAN HARIAN" untuk memulai.
              </p>
            ) : (
              <div className="space-y-2">
                {metrics.recentEntries.slice(0, 4).map((item) => (
                  <div
                    key={item.clientUid}
                    className="p-2.5 rounded-xl bg-[#F2F6F4]/80 dark:bg-[#182921] border border-[#DCE5E0]/70 dark:border-[#273B31]"
                  >
                    <div className="flex items-center justify-between gap-2 mb-0.5">
                      <span className="text-[10.5px] font-bold text-emerald-700 dark:text-emerald-400">
                        {item.entryDate}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          item.status === 'saved'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {item.status === 'saved' ? 'Tersimpan' : 'Draft'}
                      </span>
                    </div>
                    <p className="text-xs font-bold text-text-primary dark:text-text-darkPrimary truncate">
                      {item.kegiatan}
                    </p>
                    <p className="text-[11px] text-text-secondary line-clamp-1">{item.uraian}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Upcoming Agendas & Pending Tasks */}
          <div className="bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-2xl p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-text-primary dark:text-text-darkPrimary">
                Agenda Terdekat
              </h3>
              <button
                type="button"
                onClick={() => navigate('/dashboard/lkh-generator/agenda')}
                className="text-xs font-bold text-blue-600 hover:underline"
              >
                Kelola
              </button>
            </div>
            {metrics.upcomingAgendas.length === 0 ? (
              <p className="text-xs text-text-secondary">Tidak ada agenda mendatang.</p>
            ) : (
              <div className="space-y-1.5">
                {metrics.upcomingAgendas.slice(0, 3).map((ag) => (
                  <div
                    key={ag.id}
                    className="flex items-center justify-between gap-2 text-xs p-2 rounded-xl bg-blue-50/60 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-900/30"
                  >
                    <span className="font-bold text-text-primary dark:text-text-darkPrimary truncate">
                      {ag.title}
                    </span>
                    <span className="text-[10.5px] font-bold text-blue-700 dark:text-blue-300 shrink-0">
                      {ag.date}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="pt-2 border-t border-[#DCE5E0] dark:border-[#273B31]">
              <div className="flex items-center justify-between mb-1.5">
                <h4 className="text-xs font-bold text-text-secondary uppercase tracking-wider">
                  Tugas Belum Selesai ({metrics.pendingTasks.length})
                </h4>
                <button
                  type="button"
                  onClick={() => navigate('/dashboard/lkh-generator/tugas')}
                  className="text-xs font-bold text-violet-600 hover:underline"
                >
                  Lihat Tugas
                </button>
              </div>
              {metrics.pendingTasks.length === 0 ? (
                <p className="text-xs text-text-secondary">Semua tugas aktif sudah selesai atau belum ditambahkan.</p>
              ) : (
                <div className="space-y-1">
                  {metrics.pendingTasks.slice(0, 3).map((t) => (
                    <div key={t.clientUid} className="flex items-center gap-2 text-xs">
                      <CheckCircle2 size={13} className="text-violet-500 shrink-0" />
                      <span className="truncate font-semibold text-text-primary dark:text-text-darkPrimary">
                        {t.namaTugas}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Sticky Thumb-Zone Compact CTA on Mobile Dashboard LKH (above persistent MandaApp bottom bar) */}
      <div className="md:hidden fixed bottom-[84px] left-4 right-4 z-30 pointer-events-none flex justify-center">
        <button
          type="button"
          onClick={() => navigate('/dashboard/lkh-generator/buat')}
          className="pointer-events-auto px-3.5 py-2 rounded-full bg-gradient-to-r from-teal-600 to-emerald-600 text-white font-extrabold text-[11px] shadow-lg shadow-emerald-900/25 flex items-center gap-1.5 active:scale-95 transition-all"
        >
          <Sparkles size={14} />
          <span>BUAT LAPORAN HARIAN</span>
        </button>
      </div>

      {/* Date Detail Modal (Floating Bounded Card above BottomNav on mobile) */}
      {selectedDateModal && (
        <div
          className="mp-mobile-overlay-center fixed inset-0 z-[110] bg-black/50 backdrop-blur-sm flex items-center justify-center p-3.5 sm:p-4"
          onClick={() => setSelectedDateModal(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Detail Aktivitas LKH Tanggal"
            data-mp-modal="true"
            className="bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-3xl w-full max-w-md max-h-full sm:max-h-[82vh] flex flex-col shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-[#DCE5E0] dark:border-[#273B31] flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <h3 className="text-sm font-extrabold text-text-primary dark:text-text-darkPrimary">
                  {new Date(`${selectedDateModal}T00:00:00`).toLocaleDateString('id-ID', {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })}
                </h3>
                {modalHolidayReason.length > 0 && (
                  <p className="text-xs font-semibold text-rose-600 mt-0.5">
                    Hari Libur: {modalHolidayReason.join(', ')}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSelectedDateModal(null)}
                className="w-9 h-9 rounded-xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center shrink-0"
                aria-label="Tutup detail tanggal"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-4 overflow-y-auto flex-1 min-h-0 space-y-2.5">
              {modalDateEntries.length === 0 ? (
                <p className="text-xs text-text-secondary text-center py-4">
                  Belum ada aktivitas LKH pada tanggal ini.
                </p>
              ) : (
                modalDateEntries.map((item) => (
                  <div
                    key={item.clientUid}
                    className="p-3 rounded-2xl bg-[#F2F6F4] dark:bg-[#182921] border border-[#DCE5E0] dark:border-[#273B31]"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-xs font-bold text-text-primary dark:text-text-darkPrimary">
                        {item.kegiatan}
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                        {item.sourceType}
                      </span>
                    </div>
                    <p className="text-xs text-text-secondary">{item.uraian}</p>
                  </div>
                ))
              )}
            </div>

            <div className="p-4 border-t border-[#DCE5E0] dark:border-[#273B31] flex gap-2 shrink-0 bg-[#F8FAF9] dark:bg-[#0F1814]">
              <button
                type="button"
                onClick={() => {
                  const target = selectedDateModal;
                  setSelectedDateModal(null);
                  navigate(`/dashboard/lkh-generator/buat?date=${target}`);
                }}
                className="flex-1 min-h-[42px] py-2.5 rounded-xl bg-emerald-600 text-white font-bold text-xs hover:bg-emerald-700 active:scale-[0.99] transition-all"
              >
                {modalDateEntries.length > 0 ? 'Edit / Tambah LKH Tanggal Ini' : 'Buat LKH Tanggal Ini'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
