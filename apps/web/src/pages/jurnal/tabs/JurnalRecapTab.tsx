import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../../contexts/AuthContext';
import { useAcademicPeriod } from '../../../contexts/AcademicPeriodContext';
import { useMyEmployee } from '../../../hooks/api/useEmployeeProfile';
import { useJurnalRecap } from '../../../hooks/api/useJurnal';
import { apiClient } from '../../../lib/api';
import { jurnalService } from '../../../lib/services/jurnal';
import {
  ArrowLeft, Clock, CheckCircle2, Users, FileText, FileSpreadsheet,
  ChevronDown, AlertTriangle, Loader2, SlidersHorizontal, CalendarOff
} from 'lucide-react';
import { toast } from 'sonner';

interface Props {
  onBack: () => void;
  defaultScope?: 'mine' | 'all';
}

function parseYmdLocal(ymd: string): Date {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function formatYmdLocal(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const JurnalRecapTab = ({ onBack, defaultScope }: Props) => {
  const { user } = useAuth();
  const { viewingPeriod } = useAcademicPeriod();
  const { data: myEmployee } = useMyEmployee();
  const role = user?.role || '';
  const isSupervisor = ['admin', 'kepala_madrasah', 'wakil_kepala'].includes(role);

  const todayStr = formatYmdLocal(new Date());
  const [mode, setMode] = useState<'daily' | 'weekly' | 'monthly' | 'semester' | 'custom'>('weekly');
  const [date, setDate] = useState(todayStr);
  const [customFrom, setCustomFrom] = useState(todayStr);
  const [customTo, setCustomTo] = useState(todayStr);
  const [scope, setScope] = useState<'mine' | 'all'>(defaultScope || (isSupervisor ? 'all' : 'mine'));

  // Filter lanjutan
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [selectedTeacherId, setSelectedTeacherId] = useState('');
  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('all');

  // Master data untuk filter & batas semester
  const [academicYearsList, setAcademicYearsList] = useState<any[]>([]);
  const [activePeriod, setActivePeriod] = useState<{ academicYearId?: string; semester?: string; tanggalMulai?: string; tanggalSelesai?: string } | null>(null);
  const [teachersList, setTeachersList] = useState<any[]>([]);
  const [classesList, setClassesList] = useState<any[]>([]);
  const [subjectsList, setSubjectsList] = useState<any[]>([]);

  const [expandedCard, setExpandedCard] = useState<string | null>(null);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportingExcel, setExportingExcel] = useState(false);

  const toggleCard = (card: string) => setExpandedCard(prev => prev === card ? null : card);

  // Sync default scope bila employee profile baru termuat
  useEffect(() => {
    if (defaultScope) setScope(defaultScope);
  }, [defaultScope]);

  // Fetch master data ringan untuk periode semester & dropdown filter
  useEffect(() => {
    apiClient<{ items?: any[]; activePeriod?: any }>('/academic-periods').then(res => {
      if (Array.isArray(res?.items)) setAcademicYearsList(res.items);
      if (res?.activePeriod) setActivePeriod(res.activePeriod);
    }).catch(() => {});

    apiClient<any[]>('/kbm/subjects?active=true').then(rows => {
      if (Array.isArray(rows)) setSubjectsList([...rows].sort((a, b) => (a.nama || '').localeCompare(b.nama || '')));
    }).catch(() => {});

    if (isSupervisor) {
      apiClient<any[]>('/employees').then(rows => {
        if (Array.isArray(rows)) setTeachersList([...rows].sort((a, b) => (a.name || '').localeCompare(b.name || '')));
      }).catch(() => {});
    }
  }, [isSupervisor]);

  useEffect(() => {
    const params = new URLSearchParams();
    if (viewingPeriod?.academicYearId) params.set('academicYearId', viewingPeriod.academicYearId);
    if (viewingPeriod?.semester) params.set('semester', viewingPeriod.semester);
    const qs = params.toString() ? `?${params.toString()}` : '';
    apiClient<any[]>(`/classes${qs}`).then(rows => {
      if (Array.isArray(rows)) setClassesList([...rows].sort((a, b) => (a.name || '').localeCompare(b.name || '')));
    }).catch(() => {});
  }, [viewingPeriod?.academicYearId, viewingPeriod?.semester]);

  const activeAY = useMemo(() => academicYearsList.find((a) => a.isActive), [academicYearsList]);

  const dateRange = useMemo(() => {
    const d = parseYmdLocal(date);
    if (mode === 'daily') {
      return { dateFrom: date, dateTo: date };
    }
    if (mode === 'weekly') {
      const dayOfWeek = d.getDay();
      const monday = new Date(d);
      monday.setDate(d.getDate() - (dayOfWeek === 0 ? 6 : dayOfWeek - 1));
      const saturday = new Date(monday);
      saturday.setDate(monday.getDate() + 5); // Senin–Sabtu sesuai KBM madrasah
      return { dateFrom: formatYmdLocal(monday), dateTo: formatYmdLocal(saturday) };
    }
    if (mode === 'monthly') {
      const y = d.getFullYear(), m = d.getMonth();
      const lastDay = new Date(y, m + 1, 0).getDate();
      return {
        dateFrom: `${y}-${String(m + 1).padStart(2, '0')}-01`,
        dateTo: `${y}-${String(m + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`,
      };
    }
    if (mode === 'semester') {
      const month = d.getMonth() + 1;
      const year = d.getFullYear();
      const activeSem = activePeriod?.semester || (month >= 7 ? 'ganjil' : 'genap');
      const isGanjil = activeSem === 'ganjil';
      let semStart = isGanjil ? `${year}-07-01` : `${year}-01-01`;
      let semEnd = isGanjil ? `${year}-12-31` : `${year}-06-30`;
      if (activePeriod?.tanggalMulai) {
        semStart = String(activePeriod.tanggalMulai).split('T')[0];
      } else if (activeAY?.tanggalMulai && isGanjil) {
        semStart = String(activeAY.tanggalMulai).split('T')[0];
      }
      if (activePeriod?.tanggalSelesai) {
        semEnd = String(activePeriod.tanggalSelesai).split('T')[0];
      } else if (activeAY?.tanggalSelesai && !isGanjil) {
        semEnd = String(activeAY.tanggalSelesai).split('T')[0];
      }
      const boundedEnd = semEnd > todayStr ? todayStr : semEnd;
      return { dateFrom: semStart <= boundedEnd ? semStart : boundedEnd, dateTo: boundedEnd };
    }
    // custom
    return {
      dateFrom: customFrom <= customTo ? customFrom : customTo,
      dateTo: customTo >= customFrom ? customTo : customFrom,
    };
  }, [mode, date, customFrom, customTo, activeAY, activePeriod, todayStr]);

  const filters = useMemo(() => {
    const f: Record<string, string> = {
      dateFrom: dateRange.dateFrom,
      dateTo: dateRange.dateTo,
    };
    if (scope === 'mine' && myEmployee?.id) {
      f.teacherId = myEmployee.id;
    } else if (scope === 'all' && selectedTeacherId) {
      f.teacherId = selectedTeacherId;
    }
    if (selectedClassId) f.classId = selectedClassId;
    if (selectedSubjectId) f.subjectId = selectedSubjectId;
    if (selectedStatus && selectedStatus !== 'all') f.status = selectedStatus;
    if (activeAY?.id) f.academicYearId = activeAY.id;
    if (mode === 'semester' && activePeriod?.semester) f.semester = activePeriod.semester;
    return f;
  }, [dateRange, scope, myEmployee?.id, selectedTeacherId, selectedClassId, selectedSubjectId, selectedStatus, activeAY?.id, activePeriod?.semester, mode]);

  const recap = useJurnalRecap(filters);

  const summary = recap.data?.summary || {};
  const totalScheduled: number = summary.totalScheduledSessions || 0;
  const filledSessions: number = summary.filledSessions || 0;
  const unfilledCount: number = summary.unfilledCount || 0;
  const approved: number = summary.approved || 0;
  const submitted: number = summary.submitted || 0;
  const draft: number = summary.draft || 0;
  const rejected: number = summary.rejected || 0;
  const avgAttendancePct: number | null = summary.avgAttendancePct ?? null;
  const excludedHolidaysCount: number = recap.data?.meta?.excludedHolidaysCount || 0;
  const unfilledSessions: any[] = recap.data?.unfilledSessions || [];

  // Gunakan agregat grafik resmi dari server (Sen–Min terjadwal vs terisi)
  const dailyBreakdown: Array<{ dayOfWeek: number; label: string; scheduled: number; filled: number; draft: number; unfilled: number }> = useMemo(() => {
    if (Array.isArray(recap.data?.dailyBreakdown) && recap.data.dailyBreakdown.length === 7) {
      return recap.data.dailyBreakdown;
    }
    const labels = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
    return [1, 2, 3, 4, 5, 6, 0].map((dow, idx) => ({
      dayOfWeek: dow,
      label: labels[idx],
      scheduled: 0,
      filled: 0,
      draft: 0,
      unfilled: 0,
    }));
  }, [recap.data?.dailyBreakdown]);

  const maxBucket = useMemo(() => {
    return Math.max(...dailyBreakdown.map(b => Math.max(b.scheduled || 0, b.filled || 0)), 1);
  }, [dailyBreakdown]);

  // Top subjects
  const subjectCounts: Record<string, number> = {};
  (recap.data?.entries || []).forEach((e: any) => {
    const key = e.subjectName || 'Lainnya';
    subjectCounts[key] = (subjectCounts[key] || 0) + 1;
  });
  const topSubjects = Object.entries(subjectCounts).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const maxSubjectCount = topSubjects.length > 0 ? topSubjects[0][1] : 1;

  const completionPct = totalScheduled > 0 ? Math.round((filledSessions / totalScheduled) * 100) : 0;

  const handleExportPdf = async () => {
    setExportingPdf(true);
    try {
      const fileName = await jurnalService.downloadRecapPdf(filters);
      toast.success(`PDF berhasil diunduh: ${fileName}`);
    } catch (err: any) {
      toast.error(err?.message || 'Gagal mengekspor laporan PDF');
    } finally {
      setExportingPdf(false);
    }
  };

  const handleExportExcel = async () => {
    setExportingExcel(true);
    try {
      const fileName = await jurnalService.downloadRecapExcel(filters);
      toast.success(`Excel berhasil diunduh: ${fileName}`);
    } catch (err: any) {
      toast.error(err?.message || 'Gagal mengekspor laporan Excel');
    } finally {
      setExportingExcel(false);
    }
  };

  return (
    <div className="pb-4 -mx-3 md:mx-0">
      {/* Header */}
      <div className="bg-white dark:bg-[#111] px-4 pt-3 pb-3 sticky top-0 z-40 border-b border-gray-100 dark:border-gray-800 md:rounded-t-xl">
        <div className="flex flex-wrap justify-between items-center gap-2">
          <div className="flex items-center gap-3">
            <button onClick={onBack} className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 active:scale-95">
              <ArrowLeft size={18} className="text-gray-600 dark:text-gray-400" />
            </button>
            <div>
              <h1 className="text-lg font-bold text-gray-800 dark:text-white leading-tight">Laporan &amp; Statistik</h1>
              <p className="text-[11px] text-gray-500 dark:text-gray-400">
                {scope === 'mine' ? 'Rekap Jadwal Mengajar Saya' : (recap.data?.meta?.teacherName || 'Semua Guru Madrasah')}
                {' • '}
                {dateRange.dateFrom === dateRange.dateTo ? dateRange.dateFrom : `${dateRange.dateFrom} s.d. ${dateRange.dateTo}`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowAdvanced(prev => !prev)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 border transition-all ${
              showAdvanced
                ? 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700'
                : 'bg-gray-50 dark:bg-gray-800 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700'
            }`}
          >
            <SlidersHorizontal size={13} />
            Filter
          </button>
        </div>
      </div>

      <div className="px-4 py-4 space-y-4">
        {/* Scope Switcher untuk Pimpinan/Admin */}
        {isSupervisor && (
          <div className="bg-white dark:bg-[#1a1a1a] rounded-xl p-1.5 shadow-sm border border-gray-100 dark:border-gray-800 grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => { setScope('mine'); setSelectedTeacherId(''); }}
              className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all ${
                scope === 'mine'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
              }`}
            >
              Jadwal Saya
            </button>
            <button
              type="button"
              onClick={() => setScope('all')}
              className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all ${
                scope === 'all'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
              }`}
            >
              Semua Guru Madrasah
            </button>
          </div>
        )}

        {/* Period Selector */}
        <div className="bg-white dark:bg-[#1a1a1a] rounded-xl p-2.5 shadow-sm border border-gray-100 dark:border-gray-800 space-y-2.5">
          <div className="grid grid-cols-5 gap-1.5">
            {([['daily', 'Hari'], ['weekly', 'Minggu'], ['monthly', 'Bulan'], ['semester', 'Smstr'], ['custom', 'Rentang']] as const).map(([key, label]) => (
              <button key={key} onClick={() => setMode(key)}
                className={`py-2 text-[11px] sm:text-xs rounded-lg font-semibold transition-all active:scale-95 ${
                  mode === key ? 'bg-emerald-600 text-white shadow-sm' : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400'
                }`}>{label}</button>
            ))}
          </div>

          {mode !== 'custom' && mode !== 'semester' && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-500 dark:text-gray-400 shrink-0">Acuan Tanggal:</span>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value || todayStr)}
                className="flex-1 bg-gray-50 dark:bg-[#111] border border-gray-200 dark:border-gray-700 rounded-lg px-2.5 py-1.5 text-xs text-gray-800 dark:text-white"
              />
            </div>
          )}

          {mode === 'custom' && (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] font-semibold text-gray-500 block mb-1">Dari Tanggal</label>
                <input
                  type="date"
                  value={customFrom}
                  onChange={(e) => setCustomFrom(e.target.value || todayStr)}
                  className="w-full bg-gray-50 dark:bg-[#111] border border-gray-200 dark:border-gray-700 rounded-lg px-2.5 py-1.5 text-xs text-gray-800 dark:text-white"
                />
              </div>
              <div>
                <label className="text-[10px] font-semibold text-gray-500 block mb-1">Sampai Tanggal</label>
                <input
                  type="date"
                  value={customTo}
                  onChange={(e) => setCustomTo(e.target.value || todayStr)}
                  className="w-full bg-gray-50 dark:bg-[#111] border border-gray-200 dark:border-gray-700 rounded-lg px-2.5 py-1.5 text-xs text-gray-800 dark:text-white"
                />
              </div>
            </div>
          )}
        </div>

        {/* Filter Lanjutan */}
        {showAdvanced && (
          <div className="bg-white dark:bg-[#1a1a1a] rounded-xl p-3.5 shadow-sm border border-gray-100 dark:border-gray-800 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5">
            {isSupervisor && scope === 'all' && (
              <div>
                <label className="text-[11px] font-semibold text-gray-500 block mb-1">Guru</label>
                <select
                  value={selectedTeacherId}
                  onChange={(e) => setSelectedTeacherId(e.target.value)}
                  className="w-full bg-gray-50 dark:bg-[#111] border border-gray-200 dark:border-gray-700 rounded-lg px-2.5 py-2 text-xs text-gray-800 dark:text-white"
                >
                  <option value="">Semua Guru</option>
                  {teachersList.map((t) => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className="text-[11px] font-semibold text-gray-500 block mb-1">Kelas</label>
              <select
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="w-full bg-gray-50 dark:bg-[#111] border border-gray-200 dark:border-gray-700 rounded-lg px-2.5 py-2 text-xs text-gray-800 dark:text-white"
              >
                <option value="">Semua Kelas</option>
                {classesList.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] font-semibold text-gray-500 block mb-1">Mata Pelajaran</label>
              <select
                value={selectedSubjectId}
                onChange={(e) => setSelectedSubjectId(e.target.value)}
                className="w-full bg-gray-50 dark:bg-[#111] border border-gray-200 dark:border-gray-700 rounded-lg px-2.5 py-2 text-xs text-gray-800 dark:text-white"
              >
                <option value="">Semua Mata Pelajaran</option>
                {subjectsList.map((s) => (
                  <option key={s.id} value={s.id}>{s.nama}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] font-semibold text-gray-500 block mb-1">Status Jurnal</label>
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="w-full bg-gray-50 dark:bg-[#111] border border-gray-200 dark:border-gray-700 rounded-lg px-2.5 py-2 text-xs text-gray-800 dark:text-white"
              >
                <option value="all">Semua Status</option>
                <option value="submitted">Submitted (Dikirim)</option>
                <option value="approved">Disetujui</option>
                <option value="draft">Draft</option>
                <option value="rejected">Ditolak</option>
              </select>
            </div>
          </div>
        )}

        {/* Info Hari Libur Dikecualikan */}
        {excludedHolidaysCount > 0 && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/50 text-xs text-amber-800 dark:text-amber-300">
            <CalendarOff size={14} className="shrink-0" />
            <span>{excludedHolidaysCount} hari libur kalender pendidikan pada periode ini otomatis dikecualikan dari hitungan sesi mengajar.</span>
          </div>
        )}

        {/* Completion Progress Bar */}
        <div className="bg-white dark:bg-[#1a1a1a] rounded-xl p-4 shadow-sm border border-gray-100 dark:border-gray-800">
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm font-semibold text-gray-700 dark:text-gray-300">Progres Pengisian Jurnal (Submitted)</p>
            <span className={`text-sm font-bold ${completionPct >= 80 ? 'text-emerald-600' : completionPct >= 50 ? 'text-amber-600' : 'text-red-500'}`}>
              {completionPct}%
            </span>
          </div>
          <div className="w-full bg-gray-100 dark:bg-gray-800 rounded-full h-2.5">
            <div
              className={`h-2.5 rounded-full transition-all duration-700 ${completionPct >= 80 ? 'bg-emerald-500' : completionPct >= 50 ? 'bg-amber-500' : 'bg-red-500'}`}
              style={{ width: `${completionPct}%` }}
            />
          </div>
          <p className="text-xs text-gray-400 dark:text-gray-500 mt-1.5">
            {filledSessions} dari {totalScheduled} sesi terjadwal sudah disubmit/disetujui
          </p>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 gap-3">
          <button onClick={() => toggleCard('sesi')} className="bg-white dark:bg-[#1a1a1a] rounded-xl p-4 shadow-sm border border-gray-100 dark:border-gray-800 text-left active:scale-[0.97] transition-all cursor-pointer relative">
            <div className="flex items-start justify-between">
              <div className="w-8 h-8 bg-blue-100 dark:bg-blue-900/30 rounded-lg flex items-center justify-center mb-2">
                <Clock size={14} className="text-blue-600 dark:text-blue-400" />
              </div>
              <ChevronDown size={14} className={`text-gray-400 transition-transform ${expandedCard === 'sesi' ? 'rotate-180' : ''}`} />
            </div>
            <p className="text-2xl font-bold text-gray-800 dark:text-white">{totalScheduled}</p>
            <p className="text-xs text-gray-500 dark:text-gray-400">Total Sesi Mengajar</p>
          </button>

          <button onClick={() => toggleCard('jurnal')} className="bg-white dark:bg-[#1a1a1a] rounded-xl p-4 shadow-sm border border-gray-100 dark:border-gray-800 text-left active:scale-[0.97] transition-all cursor-pointer relative">
            <div className="flex items-start justify-between">
              <div className="w-8 h-8 bg-emerald-100 dark:bg-emerald-900/30 rounded-lg flex items-center justify-center mb-2">
                <CheckCircle2 size={14} className="text-emerald-600 dark:text-emerald-400" />
              </div>
              <ChevronDown size={14} className={`text-gray-400 transition-transform ${expandedCard === 'jurnal' ? 'rotate-180' : ''}`} />
            </div>
            <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">{filledSessions}</p>
            <p className="text-xs text-gray-500 dark:text-gray-400">Jurnal Terisi (Submitted)</p>
          </button>

          <button onClick={() => toggleCard('belum')} className={`rounded-xl p-4 shadow-sm border text-left active:scale-[0.97] transition-all cursor-pointer relative ${
            unfilledCount > 0
              ? 'bg-red-50 dark:bg-red-900/10 border-red-200 dark:border-red-800'
              : 'bg-white dark:bg-[#1a1a1a] border-gray-100 dark:border-gray-800'
          }`}>
            <div className="flex items-start justify-between">
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center mb-2 ${
                unfilledCount > 0 ? 'bg-red-100 dark:bg-red-900/30' : 'bg-gray-100 dark:bg-gray-800'
              }`}>
                <AlertTriangle size={14} className={unfilledCount > 0 ? 'text-red-500 dark:text-red-400' : 'text-gray-400'} />
              </div>
              <ChevronDown size={14} className={`text-gray-400 transition-transform ${expandedCard === 'belum' ? 'rotate-180' : ''}`} />
            </div>
            <p className={`text-2xl font-bold ${unfilledCount > 0 ? 'text-red-600 dark:text-red-400' : 'text-gray-800 dark:text-white'}`}>{unfilledCount}</p>
            <p className="text-xs text-gray-500 dark:text-gray-400">Belum Mengisi</p>
          </button>

          <button onClick={() => toggleCard('kehadiran')} className="bg-white dark:bg-[#1a1a1a] rounded-xl p-4 shadow-sm border border-gray-100 dark:border-gray-800 text-left active:scale-[0.97] transition-all cursor-pointer relative">
            <div className="flex items-start justify-between">
              <div className="w-8 h-8 bg-purple-100 dark:bg-purple-900/30 rounded-lg flex items-center justify-center mb-2">
                <Users size={14} className="text-purple-500 dark:text-purple-400" />
              </div>
              <ChevronDown size={14} className={`text-gray-400 transition-transform ${expandedCard === 'kehadiran' ? 'rotate-180' : ''}`} />
            </div>
            <p className="text-2xl font-bold text-gray-800 dark:text-white">
              {avgAttendancePct !== null ? `${avgAttendancePct}%` : '—'}
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400">Rata-rata Kehadiran</p>
          </button>
        </div>

        {/* Status Breakdown */}
        {(approved > 0 || submitted > 0 || draft > 0 || rejected > 0) && (
          <div className="flex gap-2 flex-wrap">
            {approved > 0 && (
              <span className="px-2.5 py-1 text-[10px] font-semibold rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400">
                ✓ Disetujui: {approved}
              </span>
            )}
            {submitted > 0 && (
              <span className="px-2.5 py-1 text-[10px] font-semibold rounded-full bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400">
                ↑ Submitted: {submitted}
              </span>
            )}
            {draft > 0 && (
              <span className="px-2.5 py-1 text-[10px] font-semibold rounded-full bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400">
                ✎ Draft (belum dikirim): {draft}
              </span>
            )}
            {rejected > 0 && (
              <span className="px-2.5 py-1 text-[10px] font-semibold rounded-full bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400">
                ✕ Ditolak: {rejected}
              </span>
            )}
          </div>
        )}

        {/* Expanded Detail Panel */}
        {expandedCard && (
          <div className="bg-white dark:bg-[#1a1a1a] rounded-xl shadow-sm border border-gray-100 dark:border-gray-800 overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-100 dark:border-gray-800">
              <h3 className="font-semibold text-sm text-gray-800 dark:text-white">
                {expandedCard === 'sesi' && 'Detail Sesi Mengajar (Jadwal)'}
                {expandedCard === 'jurnal' && 'Daftar Entri Jurnal pada Filter Ini'}
                {expandedCard === 'belum' && 'Sesi Terjadwal yang Belum Submitted'}
                {expandedCard === 'kehadiran' && 'Detail Kehadiran Siswa per Sesi'}
              </h3>
            </div>
            <div className="max-h-64 overflow-y-auto divide-y divide-gray-50 dark:divide-gray-800">
              {expandedCard === 'sesi' && (() => {
                const entries = recap.data?.entries || [];
                if (entries.length === 0 && unfilledSessions.length === 0) return <p className="text-sm text-gray-400 text-center py-6">Belum ada sesi</p>;
                return (
                  <>
                    {entries.map((e: any, i: number) => (
                      <div key={`filled-${i}`} className="px-4 py-3 flex items-center justify-between">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-gray-800 dark:text-gray-200 truncate">{e.subjectName || '-'}</p>
                          <p className="text-xs text-gray-400">{e.teacherName || '-'} • {e.className || '-'} • {e.jamKe ? `Jam ke-${e.jamKe}` : '-'}</p>
                        </div>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 ml-2 bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400">
                          {e.status === 'approved' ? 'Disetujui' : e.status === 'submitted' ? 'Submitted' : e.status === 'draft' ? 'Draft' : 'Ditolak'}
                        </span>
                      </div>
                    ))}
                    {unfilledSessions.map((e: any, i: number) => (
                      <div key={`unfilled-${i}`} className="px-4 py-3 flex items-center justify-between bg-red-50/30 dark:bg-red-900/10">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-gray-800 dark:text-gray-200 truncate">{e.subjectName || '-'}</p>
                          <p className="text-xs text-gray-400">{e.teacherName || 'Guru'} • {e.className || '-'} • {e.jamKe ? `Jam ke-${e.jamKe}` : '-'}</p>
                        </div>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 ml-2 bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400">
                          {e.pendingStatus === 'draft' ? 'Draft' : e.pendingStatus === 'rejected' ? 'Ditolak' : 'Belum'}
                        </span>
                      </div>
                    ))}
                  </>
                );
              })()}

              {expandedCard === 'jurnal' && (() => {
                const allEntries = recap.data?.entries || [];
                if (allEntries.length === 0) return <p className="text-sm text-gray-400 text-center py-6">Belum ada jurnal</p>;
                return allEntries.map((e: any, i: number) => (
                  <div key={i} className="px-4 py-3 flex items-center justify-between">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-gray-800 dark:text-gray-200 truncate">{e.subjectName || '-'}</p>
                      <p className="text-xs text-gray-400">{e.teacherName || '-'} • {e.className || '-'} • {e.materiPembelajaran || '-'}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0 ml-2">
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                        e.status === 'approved' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
                        : e.status === 'submitted' ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'
                        : e.status === 'draft' ? 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400'
                        : 'bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400'
                      }`}>
                        {e.status === 'approved' ? 'Disetujui' : e.status === 'submitted' ? 'Submitted' : e.status === 'draft' ? 'Draft' : 'Ditolak'}
                      </span>
                      {e.date && (
                        <span className="text-xs text-gray-400">
                          {parseYmdLocal(String(e.date).split('T')[0]).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}
                        </span>
                      )}
                    </div>
                  </div>
                ));
              })()}

              {expandedCard === 'belum' && (() => {
                if (unfilledSessions.length === 0) {
                  return (
                    <div className="text-center py-8">
                      <CheckCircle2 size={32} className="mx-auto text-emerald-500 mb-2" />
                      <p className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">Semua sesi sudah diisi! 🎉</p>
                      <p className="text-xs text-gray-400 mt-1">Tidak ada jadwal yang tertinggal</p>
                    </div>
                  );
                }
                return unfilledSessions.map((e: any, i: number) => (
                  <div key={i} className="px-4 py-3 flex items-center justify-between bg-red-50/30 dark:bg-red-900/10">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-gray-800 dark:text-gray-200 truncate">{e.teacherName || 'Guru'} — {e.subjectName || '-'}</p>
                      <p className="text-xs text-gray-400">{e.className || '-'} • {e.jamKe ? `Jam ke-${e.jamKe}` : '-'}</p>
                    </div>
                    <div className="flex flex-col items-end gap-0.5 shrink-0 ml-2">
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400">
                        {e.pendingStatus === 'draft' ? 'Masih Draft' : e.pendingStatus === 'rejected' ? 'Ditolak' : 'Belum Diisi'}
                      </span>
                      {e.date && (
                        <span className="text-[10px] text-gray-400">
                          {parseYmdLocal(String(e.date).split('T')[0]).toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' })}
                        </span>
                      )}
                    </div>
                  </div>
                ));
              })()}

              {expandedCard === 'kehadiran' && (() => {
                const entries = (recap.data?.entries || []).filter((e: any) => (e.totalSiswa || 0) > 0);
                if (entries.length === 0) return <p className="text-sm text-gray-400 text-center py-6">Belum ada data kehadiran siswa</p>;
                return entries.map((e: any, i: number) => {
                  const hadir = e.jumlahHadir || 0;
                  const total = e.totalSiswa || 0;
                  const pct = total > 0 ? Math.round((hadir / total) * 100) : 0;
                  return (
                    <div key={i} className="px-4 py-3">
                      <div className="flex items-center justify-between mb-1">
                        <p className="text-sm font-medium text-gray-800 dark:text-gray-200 truncate">{e.subjectName || '-'} ({e.className || '-'})</p>
                        <span className="text-xs font-semibold text-gray-600 dark:text-gray-300 shrink-0 ml-2">{hadir}/{total} ({pct}%)</span>
                      </div>
                      <div className="w-full bg-gray-100 dark:bg-gray-800 rounded-full h-1.5">
                        <div className={`h-1.5 rounded-full transition-all ${pct >= 80 ? 'bg-emerald-500' : pct >= 50 ? 'bg-amber-500' : 'bg-red-500'}`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                });
              })()}
            </div>
          </div>
        )}

        {/* Bar Chart: Sesi Mengajar per Hari (Fixed CSS flex-col height & Terjadwal vs Terisi) */}
        <div className="bg-white dark:bg-[#1a1a1a] rounded-xl p-4 shadow-sm border border-gray-100 dark:border-gray-800">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h3 className="font-semibold text-base text-gray-800 dark:text-white">Sesi Mengajar per Hari</h3>
            <div className="flex items-center gap-3 text-[11px] text-gray-500 dark:text-gray-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" /> Terisi
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-rose-200 dark:bg-rose-900/50 border border-rose-300 dark:border-rose-700 inline-block" /> Terjadwal
              </span>
            </div>
          </div>

          {recap.isLoading ? (
            <div className="h-40 flex items-center justify-center text-xs text-gray-400 gap-2">
              <Loader2 size={16} className="animate-spin" /> Memuat grafik sesi...
            </div>
          ) : totalScheduled === 0 && (recap.data?.entries || []).length === 0 ? (
            <div className="h-40 flex flex-col items-center justify-center text-center bg-gray-50/70 dark:bg-[#141414] rounded-xl border border-dashed border-gray-200 dark:border-gray-800 px-4">
              <Clock size={22} className="text-gray-300 dark:text-gray-600 mb-1.5" />
              <p className="text-xs font-medium text-gray-500 dark:text-gray-400">Tidak ada jadwal atau sesi mengajar pada rentang tanggal ini.</p>
            </div>
          ) : (
            <div className="flex items-end justify-between h-40 gap-2 pt-4">
              {dailyBreakdown.map((b, i) => {
                const schedPct = b.scheduled > 0 ? Math.max((b.scheduled / maxBucket) * 100, 10) : 0;
                const filledPctOfSched = b.scheduled > 0
                  ? Math.min(Math.round((b.filled / b.scheduled) * 100), 100)
                  : 0;
                const isSunday = i === 6;

                return (
                  <div
                    key={b.dayOfWeek}
                    title={`${b.label}: ${b.filled} terisi dari ${b.scheduled} terjadwal`}
                    className="flex-1 h-full flex flex-col items-center justify-end gap-1.5"
                  >
                    <span className="text-[10px] text-gray-500 dark:text-gray-400 font-semibold leading-none">
                      {b.scheduled > 0 ? `${b.filled}/${b.scheduled}` : (b.filled > 0 ? String(b.filled) : '')}
                    </span>

                    <div className="w-full flex-1 flex items-end justify-center">
                      {b.scheduled > 0 ? (
                        <div
                          className="w-full max-w-[34px] rounded-t-lg bg-rose-100 dark:bg-rose-900/40 border border-rose-200 dark:border-rose-800/60 overflow-hidden flex flex-col justify-end transition-all duration-500"
                          style={{ height: `${schedPct}%` }}
                        >
                          {b.filled > 0 && (
                            <div
                              className="w-full bg-emerald-500 dark:bg-emerald-600 transition-all duration-500"
                              style={{ height: `${filledPctOfSched}%` }}
                            />
                          )}
                        </div>
                      ) : (
                        <div className={`w-full max-w-[34px] h-1.5 rounded-full ${isSunday ? 'bg-gray-100 dark:bg-gray-800' : 'bg-gray-200/70 dark:bg-gray-800'}`} />
                      )}
                    </div>

                    <span className={`text-xs font-medium ${isSunday ? 'text-gray-400 dark:text-gray-600' : 'text-gray-600 dark:text-gray-300'}`}>
                      {b.label}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Top Subjects */}
        {topSubjects.length > 0 && (
          <div className="bg-white dark:bg-[#1a1a1a] rounded-xl p-4 shadow-sm border border-gray-100 dark:border-gray-800">
            <h3 className="font-semibold text-base text-gray-800 dark:text-white mb-3">Materi Sering Diajarkan</h3>
            <div className="space-y-3">
              {topSubjects.map(([name, count], i) => (
                <div key={name} className="flex items-center gap-3">
                  <span className={`w-6 h-6 ${i === 0 ? 'bg-emerald-600' : i === 1 ? 'bg-emerald-500' : 'bg-emerald-400'} text-white rounded-full text-[10px] flex items-center justify-center font-bold`}>{i + 1}</span>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-gray-800 dark:text-gray-200">{name}</p>
                    <div className="w-full bg-gray-100 dark:bg-gray-800 rounded-full h-2 mt-1">
                      <div className="bg-emerald-500 dark:bg-emerald-600 h-2 rounded-full transition-all duration-500" style={{ width: `${(count / maxSubjectCount) * 100}%` }} />
                    </div>
                  </div>
                  <span className="text-xs font-medium text-gray-500 dark:text-gray-400">{count}x</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Export Buttons */}
        <div className="flex gap-3">
          <button
            type="button"
            onClick={handleExportPdf}
            disabled={exportingPdf || recap.isLoading}
            className="flex-1 py-3 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-xl text-sm font-semibold border border-red-200 dark:border-red-800 flex items-center justify-center gap-2 active:scale-95 disabled:opacity-60 transition-all"
          >
            {exportingPdf ? <Loader2 size={16} className="animate-spin" /> : <FileText size={16} />}
            {exportingPdf ? 'Membuat PDF...' : 'Ekspor PDF'}
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            disabled={exportingExcel || recap.isLoading}
            className="flex-1 py-3 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 rounded-xl text-sm font-semibold border border-emerald-200 dark:border-emerald-800 flex items-center justify-center gap-2 active:scale-95 disabled:opacity-60 transition-all"
          >
            {exportingExcel ? <Loader2 size={16} className="animate-spin" /> : <FileSpreadsheet size={16} />}
            {exportingExcel ? 'Membuat Excel...' : 'Ekspor Excel'}
          </button>
        </div>
      </div>
    </div>
  );
};
