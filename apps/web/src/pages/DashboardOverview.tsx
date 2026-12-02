import { useState, useEffect, Suspense, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { lazyWithRetry } from '../lib/lazyWithRetry';
import { apiClient } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { Breadcrumbs } from '@mandaapp/ui';
import { 
  Users, GraduationCap, UserCheck, Mail, MailOpen, Ticket,
  TrendingUp, Clock, BookOpen, CalendarDays,
  CheckCircle2, XCircle, Scan, Activity,
  ChevronLeft, ChevronRight, QrCode, NotebookPen, UserPlus
} from 'lucide-react';
import {
  SkeletonSummaryCards, SkeletonChart, SkeletonPieChart,
  SkeletonClassroomMonitor, SkeletonActivityFeed
} from '../components/DashboardSkeleton';

// Lazy-load heavy chart library — renders after data is ready
const LazyCharts = lazyWithRetry(() => import('./DashboardCharts'));

const COLORS = ['#059669', '#f59e0b', '#3b82f6', '#ef4444', '#8b5cf6'];

export const DashboardOverview = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  // Individual loading states — each section renders independently
  const [summary, setSummary] = useState<any>(null);
  const [summaryReady, setSummaryReady] = useState(false);

  const [weeklyStats, setWeeklyStats] = useState<any[]>([]);
  const [todayStats, setTodayStats] = useState<any>(null);
  const [chartsReady, setChartsReady] = useState(false);

  const [classroom, setClassroom] = useState<any>(null);
  const [classroomReady, setClassroomReady] = useState(false);
  const [monitorFilter, setMonitorFilter] = useState<'terisi' | 'kosong' | null>(null);
  const [selectedJamKe, setSelectedJamKe] = useState<number | null>(null);

  const [activities, setActivities] = useState<any[]>([]);
  const [activitiesReady, setActivitiesReady] = useState(false);

  const [events, setEvents] = useState<any[]>([]);
  const [eventsReady, setEventsReady] = useState(false);

  const [ikm, setIkm] = useState<any>(null);
  const [ikmReady, setIkmReady] = useState(false);

  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());

  // Fetch classroom monitor with optional jamKe override
  const fetchClassroom = useCallback((jamKe?: number | null) => {
    const url = jamKe ? `/analytics/classroom-monitor?jamKe=${jamKe}` : '/analytics/classroom-monitor';
    return apiClient<any>(url).then(d => { setClassroom(d); setClassroomReady(true); }).catch(() => setClassroomReady(true));
  }, []);

  // Progressive fetch — fire all requests, update UI as each resolves
  useEffect(() => {
    // Priority 1: Summary cards (fastest, most visible)
    apiClient<any>('/analytics/summary')
      .then(d => { setSummary(d); setSummaryReady(true); setLastUpdated(new Date()); })
      .catch(() => setSummaryReady(true));

    // Priority 2: Classroom monitor
    fetchClassroom(selectedJamKe);

    // Priority 3: Charts (heavier to render)
    Promise.allSettled([
      apiClient<any[]>('/attendance/weekly-stats'),
      apiClient<any>('/attendance/today/stats'),
    ]).then(([weekly, today]) => {
      if (weekly.status === 'fulfilled') setWeeklyStats((weekly.value || []).reverse());
      if (today.status === 'fulfilled') setTodayStats(today.value);
      setChartsReady(true);
    });

    // Priority 4: Activity feed
    apiClient<any[]>('/analytics/recent-activity?limit=10')
      .then(d => { setActivities(d || []); setActivitiesReady(true); })
      .catch(() => setActivitiesReady(true));

    // Priority 5: Events + IKM (least critical)
    apiClient<any[]>('/analytics/upcoming-events?limit=5')
      .then(d => { setEvents(d || []); setEventsReady(true); })
      .catch(() => setEventsReady(true));

    apiClient<any>('/analytics/ikm')
      .then(d => { setIkm(d); setIkmReady(true); })
      .catch(() => setIkmReady(true));

    // Auto-refresh every 5 minutes (full refresh is fine after initial load)
    const interval = setInterval(() => {
      apiClient<any>('/analytics/summary').then(d => { setSummary(d); setLastUpdated(new Date()); }).catch(() => {});
      fetchClassroom(selectedJamKe);
      apiClient<any[]>('/attendance/weekly-stats').then(d => setWeeklyStats((d || []).reverse())).catch(() => {});
      apiClient<any>('/attendance/today/stats').then(setTodayStats).catch(() => {});
      apiClient<any[]>('/analytics/recent-activity?limit=10').then(d => setActivities(d || [])).catch(() => {});
      apiClient<any[]>('/analytics/upcoming-events?limit=5').then(d => setEvents(d || [])).catch(() => {});
      apiClient<any>('/analytics/ikm').then(setIkm).catch(() => {});
    }, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  // Re-fetch classroom monitor when user changes selectedJamKe
  useEffect(() => {
    if (selectedJamKe !== null) {
      setMonitorFilter(null); // Reset filter when switching jam
      fetchClassroom(selectedJamKe);
    }
  }, [selectedJamKe, fetchClassroom]);

  const getGreeting = () => {
    const h = new Date().getHours();
    if (h < 11) return 'Selamat Pagi';
    if (h < 15) return 'Selamat Siang';
    if (h < 18) return 'Selamat Sore';
    return 'Selamat Malam';
  };

  const todayPieData = todayStats ? [
    { name: 'Hadir', value: todayStats.Hadir || 0 },
    { name: 'Terlambat', value: todayStats.Terlambat || 0 },
    { name: 'Izin/Sakit', value: (todayStats.Izin || 0) + (todayStats.Sakit || 0) },
    { name: 'Alpa', value: todayStats.Alpa || 0 },
  ].filter(d => d.value > 0) : [];

  const activityIcon = (type: string) => {
    switch(type) {
      case 'attendance': return <Scan size={14} className="text-emerald-500" />;
      case 'surat_masuk': return <MailOpen size={14} className="text-blue-500" />;
      case 'ptsp': return <Ticket size={14} className="text-violet-500" />;
      default: return <Activity size={14} className="text-gray-400" />;
    }
  };

  const getIKMGrade = (pct: number) => {
    if (pct >= 87.5) return { grade: 'A', label: 'Sangat Baik', color: '#10b981' };
    if (pct >= 62.5) return { grade: 'B', label: 'Baik', color: '#3b82f6' };
    if (pct >= 37.5) return { grade: 'C', label: 'Cukup', color: '#f59e0b' };
    return { grade: 'D', label: 'Kurang', color: '#ef4444' };
  };

  const ikmGrade = ikm ? getIKMGrade(ikm.indexPct || 0) : null;

  const quickActions = (() => {
    const role = user?.role || 'guru';
    if (role === 'student') {
      return [
        { label: 'Presensi', href: '/dashboard/attendance', icon: <QrCode size={20} /> },
        { label: 'Kartu Pelajar', href: '/dashboard/student-card', icon: <UserCheck size={20} /> },
        { label: 'Kalender', href: '/dashboard/calendar', icon: <CalendarDays size={20} /> },
      ];
    }
    if (role === 'guru' || role === 'wali_kelas') {
      return [
        { label: 'Isi Jurnal', href: '/dashboard/jurnal', icon: <NotebookPen size={20} /> },
        { label: 'Presensi', href: '/dashboard/attendance', icon: <QrCode size={20} /> },
        { label: 'e-Nilai', href: '/dashboard/rapor', icon: <BookOpen size={20} /> },
        { label: 'Data Siswa', href: '/dashboard/students', icon: <GraduationCap size={20} /> },
        { label: 'Jadwal KBM', href: '/dashboard/kbm', icon: <Clock size={20} /> },
      ];
    }
    return [
      { label: 'Scan QR', href: '/dashboard/attendance', icon: <QrCode size={20} /> },
      { label: 'Isi Jurnal', href: '/dashboard/jurnal', icon: <NotebookPen size={20} /> },
      { label: 'Data Siswa', href: '/dashboard/students', icon: <GraduationCap size={20} /> },
      { label: 'e-Office', href: '/dashboard/e-office', icon: <Mail size={20} /> },
      { label: 'PMB Baru', href: '/dashboard/ppdb', icon: <UserPlus size={20} /> },
      { label: 'PTSP', href: '/dashboard/services', icon: <Ticket size={20} /> },
    ];
  })();

  return (
    <div className="max-w-7xl mx-auto flex flex-col gap-3.5 md:gap-5">
      <Breadcrumbs
        items={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Overview' }]}
        onNavigate={(href) => navigate(href)}
      />

      {/* Manda Pocket Hero Banner */}
      <div className="bg-gradient-to-br from-[#065F46] via-[#059669] to-[#0D9488] rounded-3xl p-4 sm:p-6 text-white shadow-lg shadow-emerald-950/15 relative overflow-hidden">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 text-xs font-bold mb-2 backdrop-blur-sm">
              {new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' })}
            </span>
            <h1 className="text-lg sm:text-2xl font-extrabold leading-snug tracking-tight">
              {getGreeting()}, {user?.name || 'Pengguna'}!
            </h1>
            <p className="text-xs sm:text-sm text-white/85 mt-1 tabular-nums">
              {classroom ? `KBM ${classroom.dayName} • ` : ''}
              Diperbarui pukul {lastUpdated.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
            </p>
          </div>
          {summaryReady && (
            <div className="shrink-0 bg-white/15 backdrop-blur-sm rounded-2xl px-3.5 py-2.5 text-right">
              <div className="text-xl sm:text-2xl font-black tabular-nums leading-none">
                {summary?.persenKehadiran || 0}%
              </div>
              <div className="text-[11px] font-semibold text-white/90 mt-1">
                Kehadiran
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Horizontal Quick Action Strip (Manda Pocket Thumb Carousel) */}
      <div className="flex items-stretch gap-2.5 overflow-x-auto hide-scrollbar pb-0.5">
        {quickActions.map((qa) => (
          <button
            key={qa.href}
            type="button"
            onClick={() => navigate(qa.href)}
            className="shrink-0 min-w-[92px] sm:min-w-[110px] bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-2xl p-3 flex flex-col items-center justify-center gap-2 shadow-sm hover:border-emerald-400 active:scale-95 transition-all"
          >
            <div className="w-11 h-11 rounded-xl bg-[#D1FAE5] dark:bg-emerald-950/70 text-[#065F46] dark:text-emerald-300 flex items-center justify-center">
              {qa.icon}
            </div>
            <span className="text-xs font-bold text-text-primary dark:text-text-darkPrimary whitespace-nowrap">
              {qa.label}
            </span>
          </button>
        ))}
      </div>

      {/* Classroom Monitor — 320px Safe Equal 3-Column Grid */}
      {!classroomReady ? <SkeletonClassroomMonitor /> : (
        <div className="bg-white dark:bg-[#121D18] rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] shadow-sm p-4 sm:p-5 flex flex-col gap-3.5">
          {/* Header Row */}
          <div className="flex flex-wrap justify-between items-center gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#D1FAE5] dark:bg-emerald-950/70 text-[#065F46] dark:text-emerald-300 flex items-center justify-center shrink-0">
                <BookOpen size={20} />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-bold text-text-primary dark:text-text-darkPrimary leading-tight truncate">
                  Monitor Kelas
                </h3>
                <p className="text-xs font-medium text-text-secondary dark:text-text-darkSecondary flex items-center gap-1 mt-0.5">
                  <Clock size={12} />
                  Real-Time{classroom ? ` (${classroom.dayName})` : ''}
                </p>
              </div>
            </div>

            {classroom?.currentJamKe && (() => {
              const available = classroom.availableJamKe || [];
              const currentIdx = available.indexOf(classroom.currentJamKe);
              const isOverride = classroom.autoJamKe && classroom.currentJamKe !== classroom.autoJamKe;
              const canPrev = currentIdx > 0;
              const canNext = currentIdx < available.length - 1;
              return (
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    aria-label="Jam pelajaran sebelumnya"
                    onClick={() => {
                      if (canPrev) setSelectedJamKe(available[currentIdx - 1]);
                    }}
                    disabled={!canPrev}
                    className={`w-10 h-10 sm:w-9 sm:h-9 flex items-center justify-center rounded-xl border border-[#DCE5E0] dark:border-[#273B31] transition-all ${
                      canPrev
                        ? 'text-[#065F46] dark:text-emerald-300 bg-[#EAF4EF] dark:bg-[#182921] hover:bg-[#D1FAE5] active:scale-95 cursor-pointer'
                        : 'text-gray-300 dark:text-gray-600 cursor-not-allowed opacity-50'
                    }`}
                  >
                    <ChevronLeft size={18} />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (isOverride) {
                        setSelectedJamKe(null);
                        fetchClassroom(null);
                      }
                    }}
                    className={`flex items-center min-h-[40px] sm:min-h-[36px] px-3 rounded-xl border transition-all tabular-nums ${
                      isOverride
                        ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800/40 cursor-pointer'
                        : 'bg-[#D1FAE5]/70 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800/40'
                    }`}
                    title={isOverride ? 'Klik untuk kembali ke jam saat ini' : ''}
                  >
                    <span className={`text-xs font-bold mr-1 ${isOverride ? 'text-amber-700 dark:text-amber-300' : 'text-[#065F46] dark:text-emerald-300'}`}>
                      Jam ke-{classroom.currentJamKe}
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label="Jam pelajaran berikutnya"
                    onClick={() => {
                      if (canNext) setSelectedJamKe(available[currentIdx + 1]);
                    }}
                    disabled={!canNext}
                    className={`w-10 h-10 sm:w-9 sm:h-9 flex items-center justify-center rounded-xl border border-[#DCE5E0] dark:border-[#273B31] transition-all ${
                      canNext
                        ? 'text-[#065F46] dark:text-emerald-300 bg-[#EAF4EF] dark:bg-[#182921] hover:bg-[#D1FAE5] active:scale-95 cursor-pointer'
                        : 'text-gray-300 dark:text-gray-600 cursor-not-allowed opacity-50'
                    }`}
                  >
                    <ChevronRight size={18} />
                  </button>
                </div>
              );
            })()}
          </div>

          {/* Status Cards Row — Responsive 3 Columns, Zero Overflow at 320px */}
          {classroom && (
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              {/* Terisi */}
              <button
                type="button"
                onClick={() => setMonitorFilter(monitorFilter === 'terisi' ? null : 'terisi')}
                className={`min-w-0 flex flex-col items-center justify-center py-3 px-1.5 rounded-2xl border cursor-pointer transition-all active:scale-[0.98] ${
                  monitorFilter === 'terisi'
                    ? 'bg-emerald-600 border-emerald-500 ring-2 ring-emerald-300 dark:ring-emerald-700 shadow-md text-white'
                    : 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/40'
                }`}
              >
                <span className={`text-lg sm:text-xl font-black tabular-nums leading-none ${monitorFilter === 'terisi' ? 'text-white' : 'text-emerald-700 dark:text-emerald-300'}`}>
                  {classroom.totalTerisi}
                </span>
                <span className={`text-xs font-bold mt-1 ${monitorFilter === 'terisi' ? 'text-emerald-100' : 'text-emerald-700 dark:text-emerald-400'}`}>
                  Terisi
                </span>
              </button>

              {/* Kosong */}
              <button
                type="button"
                onClick={() => setMonitorFilter(monitorFilter === 'kosong' ? null : 'kosong')}
                className={`min-w-0 flex flex-col items-center justify-center py-3 px-1.5 rounded-2xl border cursor-pointer transition-all active:scale-[0.98] ${
                  monitorFilter === 'kosong'
                    ? 'bg-red-600 border-red-500 ring-2 ring-red-300 dark:ring-red-700 shadow-md text-white'
                    : 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-800/40'
                }`}
              >
                <span className={`text-lg sm:text-xl font-black tabular-nums leading-none ${monitorFilter === 'kosong' ? 'text-white' : 'text-red-700 dark:text-red-300'}`}>
                  {classroom.totalKosong}
                </span>
                <span className={`text-xs font-bold mt-1 ${monitorFilter === 'kosong' ? 'text-red-100' : 'text-red-700 dark:text-red-400'}`}>
                  Kosong
                </span>
              </button>

              {/* Total */}
              <div className="min-w-0 flex flex-col items-center justify-center py-3 px-1.5 rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#EAF4EF]/60 dark:bg-[#182921]">
                <span className="text-lg sm:text-xl font-black tabular-nums text-text-primary dark:text-text-darkPrimary leading-none">
                  {classroom.totalKelas}
                </span>
                <span className="text-xs font-bold text-text-secondary dark:text-text-darkSecondary mt-1">
                  Total
                </span>
              </div>
            </div>
          )}

          {/* Collapsible list — only shown when a filter badge is tapped */}
          {monitorFilter && classroom?.schedules?.length > 0 && (() => {
            const filtered = classroom.schedules.filter((s: any) =>
              monitorFilter === 'terisi' ? s.isFilled : !s.isFilled
            );
            if (filtered.length === 0) return (
              <div className="p-4 text-center text-text-secondary text-sm border-t border-[#DCE5E0] dark:border-[#273B31]">
                Tidak ada kelas {monitorFilter === 'terisi' ? 'terisi' : 'kosong'}
              </div>
            );
            return (
              <>
                {/* Mobile: Card list */}
                <div className="md:hidden space-y-2 max-h-[280px] overflow-y-auto border-t border-[#DCE5E0] dark:border-[#273B31] pt-3">
                  {filtered.map((s: any, i: number) => (
                    <div key={i} className={`flex items-center gap-3 p-3 rounded-2xl border transition-colors ${
                      s.isFilled ? 'border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4]/50 dark:bg-[#182921]' : 'border-red-200/80 dark:border-red-900/40 bg-red-50/60 dark:bg-red-950/20'
                    }`}>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-text-primary dark:text-text-darkPrimary truncate">{s.className}</p>
                        <p className="text-xs text-text-secondary dark:text-text-darkSecondary truncate">{s.subject} • {s.teacherName}</p>
                      </div>
                      {s.isFilled ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300 text-xs font-bold shrink-0">
                          <CheckCircle2 size={12} /> Terisi
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300 text-xs font-bold shrink-0 animate-pulse">
                          <XCircle size={12} /> Kosong
                        </span>
                      )}
                    </div>
                  ))}
                </div>
                {/* Desktop: Table */}
                <div className="hidden md:block overflow-x-auto max-h-[280px] overflow-y-auto border-t border-[#DCE5E0] dark:border-[#273B31] pt-1">
                  <table className="w-full text-sm">
                    <thead className="bg-[#EAF4EF]/80 dark:bg-[#182921] sticky top-0 z-10">
                      <tr>
                        <th className="p-2.5 text-left text-xs font-bold text-text-secondary">Kelas</th>
                        <th className="p-2.5 text-left text-xs font-bold text-text-secondary">Mata Pelajaran</th>
                        <th className="p-2.5 text-left text-xs font-bold text-text-secondary">Guru Pengajar</th>
                        <th className="p-2.5 text-center text-xs font-bold text-text-secondary">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DCE5E0]/70 dark:divide-[#273B31]">
                      {filtered.map((s: any, i: number) => (
                        <tr key={i} className={`transition-colors ${
                          s.isFilled ? 'hover:bg-[#F2F6F4]/70 dark:hover:bg-[#182921]/60' : 'bg-red-50/40 dark:bg-red-950/10 hover:bg-red-50 dark:hover:bg-red-950/20'
                        }`}>
                          <td className="p-2.5 font-bold text-text-primary dark:text-text-darkPrimary">{s.className}</td>
                          <td className="p-2.5 text-text-primary dark:text-text-darkPrimary">{s.subject || '-'}</td>
                          <td className="p-2.5 text-text-secondary dark:text-text-darkSecondary">{s.teacherName || '-'}</td>
                          <td className="p-2.5 text-center">
                            {s.isFilled ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300 text-xs font-bold">
                                <CheckCircle2 size={12} /> Terisi
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300 text-xs font-bold animate-pulse">
                                <XCircle size={12} /> Kosong
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            );
          })()}

          {!monitorFilter && classroom?.schedules?.length > 0 && (
            <div className="text-center text-xs text-text-secondary dark:text-text-darkSecondary">
              Ketuk <span className="font-bold text-emerald-700 dark:text-emerald-400">Terisi</span> atau <span className="font-bold text-red-600 dark:text-red-400">Kosong</span> untuk melihat rincian kelas
            </div>
          )}
        </div>
      )}

      {/* Summary Cards */}
      {!summaryReady ? <SkeletonSummaryCards /> : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3">
          {[
            { label: 'Siswa Aktif', value: summary?.totalSiswa || 0, icon: <GraduationCap size={18} />, color: 'text-[#065F46] bg-[#D1FAE5] dark:text-emerald-300 dark:bg-emerald-950/60' },
            { label: 'GTK', value: summary?.totalGTK || 0, icon: <Users size={18} />, color: 'text-blue-700 bg-blue-100 dark:text-blue-300 dark:bg-blue-950/50' },
            { label: 'Kehadiran', value: `${summary?.persenKehadiran || 0}%`, icon: <UserCheck size={18} />, color: 'text-emerald-700 bg-emerald-100 dark:text-emerald-300 dark:bg-emerald-950/50' },
            { label: 'Surat Masuk', value: summary?.suratMasuk || 0, icon: <MailOpen size={18} />, color: 'text-amber-700 bg-amber-100 dark:text-amber-300 dark:bg-amber-950/50' },
            { label: 'Surat Keluar', value: summary?.suratKeluar || 0, icon: <Mail size={18} />, color: 'text-cyan-700 bg-cyan-100 dark:text-cyan-300 dark:bg-cyan-950/50' },
            { label: 'Tiket Pending', value: summary?.tiketPending || 0, icon: <Ticket size={18} />, color: 'text-rose-700 bg-rose-100 dark:text-rose-300 dark:bg-rose-950/50' },
          ].map((card, i) => (
            <div key={i} className="bg-white dark:bg-[#121D18] rounded-2xl p-3.5 border border-[#DCE5E0] dark:border-[#273B31] shadow-sm min-w-0">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-bold text-text-secondary dark:text-text-darkSecondary truncate">{card.label}</span>
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${card.color}`}>{card.icon}</div>
              </div>
              <div className="text-xl font-black text-text-primary dark:text-text-darkPrimary tabular-nums">{card.value}</div>
            </div>
          ))}
        </div>
      )}

      {/* Charts — lazy loaded */}
      {!chartsReady ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-5">
          <div className="lg:col-span-2"><SkeletonChart /></div>
          <SkeletonPieChart />
        </div>
      ) : (
        <Suspense fallback={
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-5">
            <div className="lg:col-span-2"><SkeletonChart /></div>
            <SkeletonPieChart />
          </div>
        }>
          <LazyCharts weeklyStats={weeklyStats} todayPieData={todayPieData} colors={COLORS} />
        </Suspense>
      )}

      {/* Activity Feed */}
      {!activitiesReady ? <SkeletonActivityFeed /> : (
        <div className="bg-white dark:bg-[#121D18] rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-[#DCE5E0]/70 dark:border-[#273B31] bg-[#EAF4EF]/60 dark:bg-[#182921]">
            <h3 className="text-sm font-bold text-text-primary dark:text-text-darkPrimary flex items-center gap-2">
              <Clock size={16} className="text-amber-500" /> Aktivitas Terbaru
            </h3>
          </div>
          <div className="overflow-y-auto max-h-[260px] p-2.5">
            {activities.length === 0 ? (
              <div className="p-6 text-center text-text-secondary text-sm">Belum ada aktivitas</div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-1.5">
                {activities.map((act, i) => (
                  <div key={i} className="flex items-start gap-2.5 p-2.5 rounded-xl hover:bg-[#EAF4EF]/60 dark:hover:bg-[#182921] transition-colors">
                    <div className="mt-0.5 shrink-0">{activityIcon(act.type)}</div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-text-primary dark:text-text-darkPrimary truncate">{act.title}</p>
                      <p className="text-xs text-text-secondary dark:text-text-darkSecondary truncate">{act.detail}</p>
                    </div>
                    <span className="text-xs font-medium text-text-secondary tabular-nums whitespace-nowrap mt-0.5">
                      {act.time ? new Date(act.time).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : ''}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Row 4: IKM + Upcoming Events */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-5">
        {/* IKM Gauge */}
        <div className="bg-white dark:bg-[#121D18] rounded-2xl p-5 border border-[#DCE5E0] dark:border-[#273B31] shadow-sm text-center">
          <h3 className="text-sm font-bold text-text-primary dark:text-text-darkPrimary mb-4 flex items-center justify-center gap-2">
            <TrendingUp size={16} className="text-primary" /> Indeks Kepuasan (IKM)
          </h3>
          {!ikmReady ? (
            <div className="py-6"><div className="w-20 h-20 rounded-full border-4 border-gray-200 dark:border-gray-700 mx-auto animate-pulse" /></div>
          ) : ikm && ikm.totalResponden > 0 ? (
            <div>
              <div className="w-20 h-20 rounded-full border-4 flex items-center justify-center mx-auto mb-3"
                style={{ borderColor: ikmGrade?.color }}>
                <span className="text-2xl font-black" style={{ color: ikmGrade?.color }}>
                  {ikmGrade?.grade}
                </span>
              </div>
              <div className="text-2xl font-black tabular-nums" style={{ color: ikmGrade?.color }}>
                {ikm.indexPct}%
              </div>
              <p className="text-xs font-medium text-text-secondary mt-1">{ikmGrade?.label} • {ikm.totalResponden} responden</p>
              <p className="text-xs text-text-secondary mt-0.5 tabular-nums">Skor {ikm.skorRataRata}/4.00</p>
            </div>
          ) : (
            <div className="py-6 text-text-secondary text-sm">Belum ada data survey</div>
          )}
        </div>

        {/* Upcoming Events */}
        <div className="lg:col-span-2 bg-white dark:bg-[#121D18] rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-[#DCE5E0]/70 dark:border-[#273B31] bg-[#EAF4EF]/60 dark:bg-[#182921]">
            <h3 className="text-sm font-bold text-text-primary dark:text-text-darkPrimary flex items-center gap-2">
              <CalendarDays size={16} className="text-rose-500" /> Kegiatan Mendatang
            </h3>
          </div>
          <div className="p-3.5">
            {!eventsReady ? (
              <div className="space-y-2">
                {[1,2,3].map(i => (
                  <div key={i} className="flex items-start gap-3 p-3 rounded-2xl bg-[#EAF4EF]/50 dark:bg-[#182921] border border-[#DCE5E0] dark:border-[#273B31] animate-pulse">
                    <div className="w-11 h-11 rounded-xl bg-gray-200 dark:bg-gray-700" />
                    <div className="flex-1 space-y-1.5">
                      <div className="h-3.5 w-32 bg-gray-200 dark:bg-gray-700 rounded" />
                      <div className="h-3 w-24 bg-gray-200 dark:bg-gray-700 rounded" />
                    </div>
                  </div>
                ))}
              </div>
            ) : events.length === 0 ? (
              <div className="p-6 text-center text-text-secondary text-sm">Tidak ada kegiatan mendatang</div>
            ) : (
              <div className="space-y-2.5">
                {events.map((evt, i) => (
                  <div key={i} className="flex items-start gap-3 p-3 rounded-2xl bg-[#F2F6F4]/70 dark:bg-[#182921] border border-[#DCE5E0]/80 dark:border-[#273B31]">
                    <div className="w-11 h-11 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-300 flex flex-col items-center justify-center shrink-0">
                      <span className="text-[11px] font-bold leading-none uppercase">
                        {new Date(evt.startDate).toLocaleDateString('id-ID', { month: 'short' })}
                      </span>
                      <span className="text-sm font-black tabular-nums leading-none mt-0.5">
                        {new Date(evt.startDate).getDate()}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-text-primary dark:text-text-darkPrimary truncate">{evt.title}</p>
                      <p className="text-xs text-text-secondary dark:text-text-darkSecondary mt-0.5">
                        {new Date(evt.startDate).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' })}
                        {evt.endDate && evt.endDate !== evt.startDate ? ` — ${new Date(evt.endDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'long' })}` : ''}
                      </p>
                      {evt.category && (
                        <span className="inline-block mt-1.5 text-xs font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300">
                          {evt.category}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
