import { useState, useEffect, useRef, useMemo } from 'react';
import { apiClient } from '../../../lib/api';
import { downloadOrShareBlob } from '../../../lib/mobileUtils';
import { ActionSheet } from '../../../components/mobile/ActionSheet';
import { SemesterExportModal } from '../components/SemesterExportModal';
import {
  Download,
  Calendar,
  Search,
  CalendarRange,
  ChevronDown,
  FileSpreadsheet,
  UserX,
  UserCheck,
  CalendarDays,
  X,
  Info,
} from 'lucide-react';
import { toast } from 'sonner';
import * as XLSX from 'xlsx';

type RecapMode = 'monthly' | 'range';
type QuickStatusFilter = 'all' | 'has_alpa' | 'has_bolos';

interface RecapCalendarMeta {
  rangeStart: string;
  rangeEnd: string;
  todayWita: string;
  nowWitaTime: string;
  checkOutTime: string;
  afterCheckOutToday: boolean;
  workingDaysMode: 'mon_sat' | 'mon_fri';
  effectiveDates: string[];
  autoAlpaEligibleDates: string[];
  holidayDates: string[];
}

interface ReconciledRow {
  studentId: string;
  date: string | null;
  status: string | null;
  nama: string;
  nis: string;
  kelas: string;
  classId?: string | null;
  isAutoAlpa?: boolean;
  source?: 'koreksi_wali' | 'presensi' | 'perizinan' | 'auto_alpa' | null;
}

interface StudentRecapEntry {
  studentId: string;
  nama: string;
  nis: string;
  kelas: string;
  dates: Record<string, string>;
  sources: Record<string, string>;
  autoAlpaCount: number;
  stats: {
    Hadir: number;
    Terlambat: number;
    Alpa: number;
    Izin: number;
    Sakit: number;
    Bolos: number;
  };
}

const MONTH_NAMES_FULL_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const SHORT_DAY_NAMES_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

function todayWitaYmd(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Makassar',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function parseYmd(ymd: string): { year: number; month: number; day: number } | null {
  const m = String(ymd || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  return { year: Number(m[1]), month: Number(m[2]), day: Number(m[3]) };
}

function formatYmd(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function addDaysYmd(ymd: string, delta: number): string {
  const p = parseYmd(ymd);
  if (!p) return ymd;
  const dt = new Date(Date.UTC(p.year, p.month - 1, p.day + delta));
  return formatYmd(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

function getDayOfWeekYmd(ymd: string): number {
  const p = parseYmd(ymd);
  if (!p) return 0;
  return new Date(Date.UTC(p.year, p.month - 1, p.day)).getUTCDay();
}

// Helper: generate array of dates between start and end cleanly in UTC-safe YYYY-MM-DD math
const getDatesInRange = (start: string, end: string): string[] => {
  const dates: string[] = [];
  if (!start || !end || start > end) return dates;
  let current = start;
  let guard = 0;
  while (current <= end && guard < 370) {
    dates.push(current);
    current = addDaysYmd(current, 1);
    guard++;
  }
  return dates;
};

// Helper: get Monday of current week in WITA
const getMondayWita = (): string => {
  const today = todayWitaYmd();
  const dow = getDayOfWeekYmd(today); // 0=Sun..6=Sat
  const offset = dow === 0 ? -6 : 1 - dow;
  return addDaysYmd(today, offset);
};

export const AttendanceRecapTab = () => {
  const initialToday = todayWitaYmd();
  const initialParts = parseYmd(initialToday) || { year: 2026, month: 1, day: 1 };

  const [mode, setMode] = useState<RecapMode>('monthly');

  // Monthly mode
  const [selectedMonth, setSelectedMonth] = useState<number>(initialParts.month);
  const [selectedYear, setSelectedYear] = useState<number>(initialParts.year);

  // Range mode
  const [startDate, setStartDate] = useState<string>(getMondayWita());
  const [endDate, setEndDate] = useState<string>(initialToday);

  const [selectedClass, setSelectedClass] = useState<string>('');
  const [classes, setClasses] = useState<any[]>([]);
  const [recapRows, setRecapRows] = useState<ReconciledRow[]>([]);
  const [calendarMeta, setCalendarMeta] = useState<RecapCalendarMeta | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [mobileExportSheetOpen, setMobileExportSheetOpen] = useState(false);
  const [semesterModalOpen, setSemesterModalOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement>(null);

  // Mobile interactive helpers
  const [searchQuery, setSearchQuery] = useState('');
  const [quickFilter, setQuickFilter] = useState<QuickStatusFilter>('all');
  const [expandedStudentId, setExpandedStudentId] = useState<string | null>(null);

  // Per-class summary for initial view (no class selected)
  const [classSummary, setClassSummary] = useState<any>(null);
  const [summaryLoading, setSummaryLoading] = useState(true);

  useEffect(() => {
    apiClient<any[]>('/classes')
      .then((data) => {
        setClasses(Array.isArray(data) ? data : []);
      })
      .catch((err) => console.error(err));

    // Fetch per-class attendance summary for today
    apiClient<any>('/attendance/today/belum-export')
      .then((data) => setClassSummary(data))
      .catch(() => {})
      .finally(() => setSummaryLoading(false));
  }, []);

  const fetchRecap = async () => {
    if (!selectedClass) return;
    setIsLoading(true);
    try {
      const classParam = selectedClass !== 'all' ? `&classId=${selectedClass}` : '';
      let url: string;
      if (mode === 'range') {
        url = `/attendance/recap/monthly?startDate=${startDate}&endDate=${endDate}${classParam}&includeMeta=true`;
      } else {
        url = `/attendance/recap/monthly?month=${selectedMonth}&year=${selectedYear}${classParam}&includeMeta=true`;
      }
      const res = await apiClient<ReconciledRow[] | { rows: ReconciledRow[]; meta?: RecapCalendarMeta }>(url);
      if (Array.isArray(res)) {
        setRecapRows(res);
        setCalendarMeta(null);
      } else {
        setRecapRows(Array.isArray(res?.rows) ? res.rows : []);
        setCalendarMeta(res?.meta || null);
      }
    } catch {
      toast.error('Gagal mengambil data rekap');
    } finally {
      setIsLoading(false);
    }
  };

  // Auto-fetch when user changes filters — skip if no class selected (initial state)
  useEffect(() => {
    if (selectedClass) {
      fetchRecap();
    }
  }, [selectedMonth, selectedYear, selectedClass, mode, startDate, endDate]);

  // Close desktop export menu on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent | TouchEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setShowExportMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, []);

  // Generate date columns based on mode (no UTC timezone shift)
  const dateColumns = useMemo(() => {
    const cols: { key: string; label: string; dayNum: string; dayName: string }[] = [];
    if (mode === 'monthly') {
      const daysInMonth = new Date(Date.UTC(selectedYear, selectedMonth, 0)).getUTCDate();
      for (let d = 1; d <= daysInMonth; d++) {
        const dateStr = formatYmd(selectedYear, selectedMonth, d);
        const dow = getDayOfWeekYmd(dateStr);
        cols.push({
          key: dateStr,
          label: String(d),
          dayNum: String(d),
          dayName: SHORT_DAY_NAMES_ID[dow] || '',
        });
      }
    } else {
      const dates = getDatesInRange(startDate, endDate);
      dates.forEach((date) => {
        const parts = parseYmd(date);
        const dayNum = parts ? String(parts.day) : date;
        const dow = getDayOfWeekYmd(date);
        const dayName = SHORT_DAY_NAMES_ID[dow] || '';
        cols.push({
          key: date,
          label: `${dayNum}\n${dayName}`,
          dayNum,
          dayName,
        });
      });
    }
    return cols;
  }, [mode, selectedMonth, selectedYear, startDate, endDate]);

  const holidayDateSet = useMemo(
    () => new Set(calendarMeta?.holidayDates || []),
    [calendarMeta]
  );

  // Map reconciled rows into per-student entries
  const studentsList = useMemo<StudentRecapEntry[]>(() => {
    const studentMap = new Map<string, StudentRecapEntry>();

    recapRows.forEach((record) => {
      if (!studentMap.has(record.studentId)) {
        studentMap.set(record.studentId, {
          studentId: record.studentId,
          nama: record.nama,
          nis: record.nis,
          kelas: record.kelas || 'Tanpa Kelas',
          dates: {},
          sources: {},
          autoAlpaCount: 0,
          stats: { Hadir: 0, Terlambat: 0, Alpa: 0, Izin: 0, Sakit: 0, Bolos: 0 },
        });
      }
      if (!record.status || !record.date) return;
      const stu = studentMap.get(record.studentId)!;
      stu.dates[record.date] = record.status;
      if (record.source) stu.sources[record.date] = record.source;
      if (record.isAutoAlpa) stu.autoAlpaCount++;

      const statusKey = record.status === 'Pulang' ? 'Hadir' : record.status;
      if (statusKey in stu.stats) {
        stu.stats[statusKey as keyof StudentRecapEntry['stats']]++;
      }
    });

    return Array.from(studentMap.values()).sort((a, b) =>
      a.nama.localeCompare(b.nama, 'id')
    );
  }, [recapRows]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return studentsList.filter((stu) => {
      if (quickFilter === 'has_alpa' && stu.stats.Alpa === 0) return false;
      if (quickFilter === 'has_bolos' && stu.stats.Bolos === 0) return false;
      if (!q) return true;
      return (
        stu.nama.toLowerCase().includes(q) ||
        stu.nis.toLowerCase().includes(q) ||
        stu.kelas.toLowerCase().includes(q)
      );
    });
  }, [studentsList, searchQuery, quickFilter]);

  const classTotals = useMemo(() => {
    return studentsList.reduce(
      (acc, stu) => ({
        Hadir: acc.Hadir + stu.stats.Hadir,
        Terlambat: acc.Terlambat + stu.stats.Terlambat,
        Sakit: acc.Sakit + stu.stats.Sakit,
        Izin: acc.Izin + stu.stats.Izin,
        Alpa: acc.Alpa + stu.stats.Alpa,
        Bolos: acc.Bolos + stu.stats.Bolos,
        autoAlpa: acc.autoAlpa + stu.autoAlpaCount,
      }),
      { Hadir: 0, Terlambat: 0, Sakit: 0, Izin: 0, Alpa: 0, Bolos: 0, autoAlpa: 0 }
    );
  }, [studentsList]);

  const studentsWithAlpaCount = useMemo(
    () => studentsList.filter((s) => s.stats.Alpa > 0).length,
    [studentsList]
  );

  const studentsWithBolosCount = useMemo(
    () => studentsList.filter((s) => s.stats.Bolos > 0).length,
    [studentsList]
  );

  const getStatusInitial = (status?: string) => {
    if (status === 'Hadir' || status === 'Pulang') return 'H';
    if (status === 'Terlambat') return 'T';
    if (status === 'Alpa') return 'A';
    if (status === 'Izin') return 'I';
    if (status === 'Sakit') return 'S';
    if (status === 'Bolos') return 'B';
    return '-';
  };

  const getStatusColor = (initial: string) => {
    switch (initial) {
      case 'H':
        return 'text-emerald-600 bg-emerald-50 dark:text-emerald-400 dark:bg-emerald-900/20';
      case 'T':
        return 'text-amber-600 bg-amber-50 dark:text-amber-400 dark:bg-amber-900/20';
      case 'A':
        return 'text-red-600 bg-red-50 dark:text-red-400 dark:bg-red-900/20';
      case 'I':
        return 'text-blue-600 bg-blue-50 dark:text-blue-400 dark:bg-blue-900/20';
      case 'S':
        return 'text-purple-600 bg-purple-50 dark:text-purple-400 dark:bg-purple-900/20';
      case 'B':
        return 'text-rose-600 bg-rose-50 dark:text-rose-400 dark:bg-rose-900/20';
      default:
        return 'text-gray-300 dark:text-gray-600';
    }
  };

  // Build sheet data for legacy Rekap Lengkap Excel
  const buildSheetData = (students: StudentRecapEntry[]) => {
    const headers = [
      'No',
      'NIS',
      'Nama Siswa',
      ...dateColumns.map((d) => d.label.replace('\n', ' ')),
      'H',
      'T',
      'S',
      'I',
      'A',
      'B',
    ];
    const rows = students.map((stu, idx) => [
      idx + 1,
      stu.nis,
      stu.nama,
      ...dateColumns.map((d) => getStatusInitial(stu.dates[d.key])),
      stu.stats.Hadir,
      stu.stats.Terlambat,
      stu.stats.Sakit,
      stu.stats.Izin,
      stu.stats.Alpa,
      stu.stats.Bolos,
    ]);
    return [headers, ...rows];
  };

  const handleExport = () => {
    const wb = XLSX.utils.book_new();
    const periodLabel = mode === 'monthly' ? `${selectedYear}_${selectedMonth}` : `${startDate}_${endDate}`;

    if (selectedClass === 'all') {
      const classGroups = new Map<string, StudentRecapEntry[]>();
      studentsList.forEach((stu) => {
        const kelas = stu.kelas || 'Tanpa Kelas';
        if (!classGroups.has(kelas)) classGroups.set(kelas, []);
        classGroups.get(kelas)!.push(stu);
      });

      const sortedClasses = Array.from(classGroups.entries()).sort((a, b) =>
        a[0].localeCompare(b[0], 'id')
      );

      const summaryHeaders = ['No', 'Kelas', 'Jumlah Siswa', 'Hadir', 'Terlambat', 'Sakit', 'Izin', 'Alpa', 'Bolos'];
      const summaryRows = sortedClasses.map(([kelas, students], idx) => {
        const totals = students.reduce(
          (acc, s) => ({
            H: acc.H + s.stats.Hadir,
            T: acc.T + s.stats.Terlambat,
            S: acc.S + s.stats.Sakit,
            I: acc.I + s.stats.Izin,
            A: acc.A + s.stats.Alpa,
            B: acc.B + s.stats.Bolos,
          }),
          { H: 0, T: 0, S: 0, I: 0, A: 0, B: 0 }
        );
        return [idx + 1, kelas, students.length, totals.H, totals.T, totals.S, totals.I, totals.A, totals.B];
      });
      const totalRow = [
        '',
        'TOTAL',
        studentsList.length,
        summaryRows.reduce((s, r) => s + (r[3] as number), 0),
        summaryRows.reduce((s, r) => s + (r[4] as number), 0),
        summaryRows.reduce((s, r) => s + (r[5] as number), 0),
        summaryRows.reduce((s, r) => s + (r[6] as number), 0),
        summaryRows.reduce((s, r) => s + (r[7] as number), 0),
        summaryRows.reduce((s, r) => s + (r[8] as number), 0),
      ];
      const summaryWs = XLSX.utils.aoa_to_sheet([summaryHeaders, ...summaryRows, totalRow]);
      XLSX.utils.book_append_sheet(wb, summaryWs, 'Ringkasan');

      sortedClasses.forEach(([kelas, students]) => {
        const sheetName = kelas.replace(/[\\/*?\[\]:]/g, '').slice(0, 31) || 'Kelas';
        const ws = XLSX.utils.aoa_to_sheet(buildSheetData(students));
        XLSX.utils.book_append_sheet(wb, ws, sheetName);
      });
    } else {
      const className = classes.find((c) => c.id === selectedClass)?.name || 'Kelas';
      const ws = XLSX.utils.aoa_to_sheet(buildSheetData(studentsList));
      XLSX.utils.book_append_sheet(wb, ws, className.replace(/[\\/*?\[\]:]/g, '').slice(0, 31) || 'Kelas');
    }

    const suffix =
      selectedClass === 'all'
        ? 'Semua_Kelas'
        : classes.find((c) => c.id === selectedClass)?.name || 'Kelas';
    const filename = `Rekap_Presensi_${suffix}_${periodLabel}.xlsx`;
    const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    const blob = new Blob([wbout], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    downloadOrShareBlob(blob, filename);
  };

  const handleExportBelumAbsen = async () => {
    setShowExportMenu(false);
    setMobileExportSheetOpen(false);
    setIsExporting(true);
    try {
      const exportData = await apiClient<{
        date: string;
        totalStudents: number;
        totalHadir: number;
        totalBelumAbsen: number;
        classSummary: {
          className: string;
          totalStudents: number;
          hadirCount: number;
          belumAbsenCount: number;
          absentStudents: { fullName: string; nis: string; className: string }[];
        }[];
      }>('/attendance/today/belum-export');

      const { classSummary } = exportData;
      const totalBelumAbsen = classSummary.reduce((sum, c) => sum + c.belumAbsenCount, 0);

      if (totalBelumAbsen === 0) {
        toast.info('Semua siswa sudah absen hari ini.');
        return;
      }

      const todayDate = new Date();
      const dateText = todayDate.toLocaleDateString('id-ID', {
        timeZone: 'Asia/Makassar',
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });

      const wb = XLSX.utils.book_new();
      const summaryHeaders = ['No', 'Kelas', 'Jumlah Siswa', 'Siswa Hadir', 'Siswa Tidak Hadir', 'Persentase Kehadiran'];
      const summaryRows = classSummary.map((cls, idx) => {
        const pct = cls.totalStudents > 0 ? `${((cls.hadirCount / cls.totalStudents) * 100).toFixed(1)}%` : '0%';
        return [idx + 1, cls.className, cls.totalStudents, cls.hadirCount, cls.belumAbsenCount, pct];
      });

      const totalStudents = classSummary.reduce((s, c) => s + c.totalStudents, 0);
      const totalHadir = classSummary.reduce((s, c) => s + c.hadirCount, 0);
      const totalPct = totalStudents > 0 ? `${((totalHadir / totalStudents) * 100).toFixed(1)}%` : '0%';
      const totalRow = ['', 'TOTAL', totalStudents, totalHadir, totalBelumAbsen, totalPct];

      const summaryData = [
        ['Laporan Siswa Belum Absen / Alpa'],
        [`Tanggal: ${dateText}`],
        [],
        summaryHeaders,
        ...summaryRows,
        [],
        totalRow,
      ];
      const summaryWs = XLSX.utils.aoa_to_sheet(summaryData);
      summaryWs['!merges'] = [
        { s: { r: 0, c: 0 }, e: { r: 0, c: 5 } },
        { s: { r: 1, c: 0 }, e: { r: 1, c: 5 } },
      ];
      summaryWs['!cols'] = [
        { wch: 5 },
        { wch: 20 },
        { wch: 14 },
        { wch: 14 },
        { wch: 18 },
        { wch: 22 },
      ];
      XLSX.utils.book_append_sheet(wb, summaryWs, 'Ringkasan');

      const classesWithAbsent = classSummary.filter((cls) => cls.belumAbsenCount > 0);
      classesWithAbsent.forEach((cls) => {
        const headers = ['No', 'NIS', 'Nama Siswa'];
        const rows = cls.absentStudents.map((stu, idx) => [idx + 1, stu.nis, stu.fullName]);
        const sheetData = [
          [`Siswa Belum Absen — ${cls.className}`],
          [`Tanggal: ${dateText}`],
          [`Jumlah siswa: ${cls.totalStudents} | Hadir: ${cls.hadirCount} | Tidak hadir: ${cls.belumAbsenCount}`],
          [],
          headers,
          ...rows,
        ];
        const ws = XLSX.utils.aoa_to_sheet(sheetData);
        ws['!merges'] = [
          { s: { r: 0, c: 0 }, e: { r: 0, c: 2 } },
          { s: { r: 1, c: 0 }, e: { r: 1, c: 2 } },
          { s: { r: 2, c: 0 }, e: { r: 2, c: 2 } },
        ];
        ws['!cols'] = [{ wch: 5 }, { wch: 14 }, { wch: 35 }];
        const sheetName = cls.className.replace(/[\\/*?\[\]:]/g, '').slice(0, 31) || 'Kelas';
        XLSX.utils.book_append_sheet(wb, ws, sheetName);
      });

      const dateLabel = todayWitaYmd();
      const filename = `Belum_Absen_${dateLabel}.xlsx`;
      const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
      const blob = new Blob([wbout], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      downloadOrShareBlob(blob, filename);
      toast.success(`Export berhasil! ${totalBelumAbsen} siswa belum absen dari ${classesWithAbsent.length} kelas.`);
    } catch (err) {
      toast.error('Gagal mengexport data belum absen');
      console.error(err);
    } finally {
      setIsExporting(false);
    }
  };

  // Quick range presets (WITA safe)
  const setThisWeek = () => {
    setStartDate(getMondayWita());
    setEndDate(todayWitaYmd());
  };

  const setLastWeek = () => {
    const monday = addDaysYmd(getMondayWita(), -7);
    const saturday = addDaysYmd(monday, 5);
    setStartDate(monday);
    setEndDate(saturday);
  };

  const periodSummaryText =
    mode === 'monthly'
      ? `${MONTH_NAMES_FULL_ID[selectedMonth - 1] || ''} ${selectedYear}`
      : `${startDate} s.d. ${endDate}`;

  const yearOptions = Array.from(
    new Set([initialParts.year - 1, initialParts.year, initialParts.year + 1])
  );

  const exportActionItems = [
    {
      id: 'rekap-lengkap',
      label: 'Rekap Lengkap',
      description:
        studentsList.length === 0
          ? 'Pilih kelas terlebih dahulu untuk ekspor periode aktif'
          : `Data periode ${periodSummaryText} (termasuk Auto-Alpa)`,
      icon: <FileSpreadsheet size={16} className="text-emerald-600 dark:text-emerald-400" />,
      disabled: studentsList.length === 0,
      onClick: handleExport,
    },
    {
      id: 'belum-absen',
      label: 'Belum Absen / Alpa (Hari Ini)',
      description: 'Daftar siswa belum scan hari ini per kelas',
      icon: <UserX size={16} className="text-red-600 dark:text-red-400" />,
      onClick: handleExportBelumAbsen,
    },
    {
      id: 'rekap-semester',
      label: 'Rekapitulasi Kehadiran Satu Semester',
      description: 'Rekap 6 bulan & total H, T, S, I, A, B (.xlsx siap cetak)',
      icon: <CalendarDays size={16} className="text-[#059669] dark:text-emerald-400" />,
      variant: 'primary' as const,
      onClick: () => setSemesterModalOpen(true),
    },
  ];

  return (
    <div className="space-y-3.5 md:space-y-4">
      {/* Mode Toggle + Filters */}
      <div className="bg-white dark:bg-[#121D18] rounded-2xl md:rounded-xl border border-[#DCE5E0] dark:border-[#273B31] p-3 md:p-3 space-y-3 shadow-sm md:shadow-none">
        {/* Mode toggle — full-width 2-col on mobile, compact inline on desktop */}
        <div className="grid grid-cols-2 md:inline-flex gap-1 p-1 md:p-0.5 bg-[#F2F6F4] dark:bg-[#0A110E] rounded-xl md:rounded-lg w-full md:w-fit border border-[#DCE5E0]/60 dark:border-[#273B31]">
          <button
            type="button"
            onClick={() => setMode('monthly')}
            className={`flex items-center justify-center gap-1.5 min-h-[40px] md:min-h-0 px-3 py-1.5 text-xs md:text-[11px] font-semibold rounded-lg md:rounded-md transition-all ${
              mode === 'monthly'
                ? 'bg-white dark:bg-[#182921] text-[#059669] dark:text-emerald-400 shadow-sm'
                : 'text-[#4A6156] dark:text-[#9BB2A7] hover:text-[#0F1F18] dark:hover:text-gray-200'
            }`}
          >
            <Calendar size={14} className="md:w-3 md:h-3" /> Bulanan
          </button>
          <button
            type="button"
            onClick={() => setMode('range')}
            className={`flex items-center justify-center gap-1.5 min-h-[40px] md:min-h-0 px-3 py-1.5 text-xs md:text-[11px] font-semibold rounded-lg md:rounded-md transition-all ${
              mode === 'range'
                ? 'bg-white dark:bg-[#182921] text-[#059669] dark:text-emerald-400 shadow-sm'
                : 'text-[#4A6156] dark:text-[#9BB2A7] hover:text-[#0F1F18] dark:hover:text-gray-200'
            }`}
          >
            <CalendarRange size={14} className="md:w-3 md:h-3" /> Rentang Tanggal
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5 md:gap-2">
          {/* Class selector — full width */}
          <div className="col-span-2">
            <label className="block text-[10px] font-bold text-[#4A6156] dark:text-[#9BB2A7] uppercase tracking-wider mb-1">
              Pilih Kelas
            </label>
            <select
              value={selectedClass}
              onChange={(e) => {
                setSelectedClass(e.target.value);
                setExpandedStudentId(null);
                setQuickFilter('all');
              }}
              className="w-full min-h-[44px] md:min-h-0 bg-[#F2F6F4] dark:bg-[#0A110E] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl md:rounded-lg px-3 md:px-2 py-2 md:py-1.5 text-base md:text-xs font-medium text-[#0F1F18] dark:text-[#EDF4F0] focus:ring-2 focus:ring-[#059669]/30 focus:border-[#059669] outline-none"
            >
              <option value="">-- Pilih Kelas --</option>
              <option value="all">Semua Kelas</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {mode === 'monthly' ? (
            <>
              <div>
                <label className="block text-[10px] font-bold text-[#4A6156] dark:text-[#9BB2A7] uppercase tracking-wider mb-1">
                  Bulan
                </label>
                <select
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(Number(e.target.value))}
                  className="w-full min-h-[44px] md:min-h-0 bg-[#F2F6F4] dark:bg-[#0A110E] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl md:rounded-lg px-3 md:px-2 py-2 md:py-1.5 text-base md:text-xs font-medium text-[#0F1F18] dark:text-[#EDF4F0] focus:ring-2 focus:ring-[#059669]/30 focus:border-[#059669] outline-none"
                >
                  {MONTH_NAMES_FULL_ID.map((mName, idx) => (
                    <option key={mName} value={idx + 1}>
                      {mName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-[#4A6156] dark:text-[#9BB2A7] uppercase tracking-wider mb-1">
                  Tahun
                </label>
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(Number(e.target.value))}
                  className="w-full min-h-[44px] md:min-h-0 bg-[#F2F6F4] dark:bg-[#0A110E] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl md:rounded-lg px-3 md:px-2 py-2 md:py-1.5 text-base md:text-xs font-medium text-[#0F1F18] dark:text-[#EDF4F0] focus:ring-2 focus:ring-[#059669]/30 focus:border-[#059669] outline-none"
                >
                  {yearOptions.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
            </>
          ) : (
            <>
              <div>
                <label className="block text-[10px] font-bold text-[#4A6156] dark:text-[#9BB2A7] uppercase tracking-wider mb-1">
                  Dari
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full min-h-[44px] md:min-h-0 bg-[#F2F6F4] dark:bg-[#0A110E] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl md:rounded-lg px-2.5 md:px-2 py-2 md:py-1.5 text-base md:text-xs font-medium text-[#0F1F18] dark:text-[#EDF4F0] focus:ring-2 focus:ring-[#059669]/30 focus:border-[#059669] outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-[#4A6156] dark:text-[#9BB2A7] uppercase tracking-wider mb-1">
                  Sampai
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full min-h-[44px] md:min-h-0 bg-[#F2F6F4] dark:bg-[#0A110E] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl md:rounded-lg px-2.5 md:px-2 py-2 md:py-1.5 text-base md:text-xs font-medium text-[#0F1F18] dark:text-[#EDF4F0] focus:ring-2 focus:ring-[#059669]/30 focus:border-[#059669] outline-none"
                />
              </div>
              <div className="col-span-2 flex gap-1.5">
                <button
                  type="button"
                  onClick={setThisWeek}
                  className="flex-1 min-h-[38px] md:min-h-0 px-2.5 py-1.5 bg-indigo-50 text-indigo-600 dark:bg-indigo-900/20 dark:text-indigo-400 rounded-xl md:rounded-lg text-xs md:text-[10px] font-bold hover:bg-indigo-100 transition active:scale-[0.98]"
                >
                  Minggu Ini
                </button>
                <button
                  type="button"
                  onClick={setLastWeek}
                  className="flex-1 min-h-[38px] md:min-h-0 px-2.5 py-1.5 bg-[#F2F6F4] text-[#4A6156] dark:bg-[#182921] dark:text-[#9BB2A7] rounded-xl md:rounded-lg text-xs md:text-[10px] font-bold hover:bg-gray-200 dark:hover:bg-[#1E332A] transition active:scale-[0.98]"
                >
                  Minggu Lalu
                </button>
              </div>
            </>
          )}

          {/* Action buttons */}
          <button
            type="button"
            onClick={() => {
              if (!selectedClass) {
                toast.info('Pilih kelas terlebih dahulu untuk memuat data');
                return;
              }
              fetchRecap();
            }}
            disabled={isLoading}
            className="min-h-[44px] md:min-h-0 px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl md:rounded-lg text-sm md:text-xs font-semibold transition-all active:scale-[0.98] flex items-center justify-center gap-1.5 disabled:opacity-60"
          >
            <Search size={15} className="md:w-3.5 md:h-3.5" /> Filter
          </button>

          {/* Mobile Export trigger (opens ActionSheet) */}
          <button
            type="button"
            onClick={() => setMobileExportSheetOpen(true)}
            disabled={isExporting}
            className="md:hidden min-h-[44px] w-full px-3 py-2 bg-[#059669] hover:bg-[#047857] text-white rounded-xl text-sm font-semibold transition-all active:scale-[0.98] flex items-center justify-center gap-1.5 disabled:opacity-60"
          >
            {isExporting ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-2 border-white/30 border-t-white" />
                Ekspor...
              </>
            ) : (
              <>
                <Download size={15} />
                Export
                <ChevronDown size={14} />
              </>
            )}
          </button>

          {/* Desktop Export dropdown (unchanged UX + new semester option) */}
          <div className="relative hidden md:block" ref={exportMenuRef}>
            <button
              type="button"
              onClick={() => setShowExportMenu(!showExportMenu)}
              disabled={isExporting}
              className="w-full px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1.5 disabled:opacity-60"
            >
              {isExporting ? (
                <>
                  <div className="animate-spin rounded-full h-3.5 w-3.5 border-2 border-white/30 border-t-white" />
                  Mengexport...
                </>
              ) : (
                <>
                  <Download size={14} />
                  Export
                  <ChevronDown
                    size={12}
                    className={`transition-transform duration-200 ${showExportMenu ? 'rotate-180' : ''}`}
                  />
                </>
              )}
            </button>
            {showExportMenu && (
              <div className="absolute right-0 top-full mt-1.5 w-72 bg-white dark:bg-[#1e1e1e] border border-gray-200 dark:border-[#333] rounded-xl shadow-2xl z-50 overflow-hidden">
                <div className="px-3 py-2 bg-gray-50 dark:bg-[#252525] border-b border-gray-100 dark:border-[#333]">
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                    Pilih Jenis Export
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowExportMenu(false);
                    handleExport();
                  }}
                  disabled={studentsList.length === 0}
                  className="w-full px-3 py-2.5 text-left hover:bg-gray-50 dark:hover:bg-[#252525] transition-colors flex items-center gap-3 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center flex-shrink-0">
                    <FileSpreadsheet size={15} className="text-emerald-600 dark:text-emerald-400" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-gray-900 dark:text-gray-100">
                      Rekap Lengkap
                    </div>
                    <div className="text-[10px] text-gray-500 dark:text-gray-400">
                      Semua data kehadiran siswa
                    </div>
                  </div>
                </button>
                <div className="mx-3 border-t border-gray-100 dark:border-[#333]" />
                <button
                  type="button"
                  onClick={handleExportBelumAbsen}
                  className="w-full px-3 py-2.5 text-left hover:bg-gray-50 dark:hover:bg-[#252525] transition-colors flex items-center gap-3"
                >
                  <div className="w-8 h-8 rounded-lg bg-red-100 dark:bg-red-900/30 flex items-center justify-center flex-shrink-0">
                    <UserX size={15} className="text-red-600 dark:text-red-400" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-gray-900 dark:text-gray-100">
                      Belum Absen / Alpa
                    </div>
                    <div className="text-[10px] text-gray-500 dark:text-gray-400">
                      Per kelas, semua kelas (hari ini)
                    </div>
                  </div>
                </button>
                <div className="mx-3 border-t border-gray-100 dark:border-[#333]" />
                <button
                  type="button"
                  onClick={() => {
                    setShowExportMenu(false);
                    setSemesterModalOpen(true);
                  }}
                  className="w-full px-3 py-2.5 text-left hover:bg-emerald-50/70 dark:hover:bg-emerald-900/10 transition-colors flex items-center gap-3"
                >
                  <div className="w-8 h-8 rounded-lg bg-teal-100 dark:bg-teal-900/30 flex items-center justify-center flex-shrink-0">
                    <CalendarDays size={15} className="text-[#059669] dark:text-emerald-400" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-gray-900 dark:text-gray-100">
                      Rekapitulasi Satu Semester
                    </div>
                    <div className="text-[10px] text-gray-500 dark:text-gray-400">
                      Rekap 6 bulan + kolom Total (.xlsx)
                    </div>
                  </div>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Search & Quick Status Filter (shown once a class is loaded) */}
        {selectedClass && !isLoading && studentsList.length > 0 && (
          <div className="pt-2 border-t border-[#DCE5E0]/70 dark:border-[#273B31] space-y-2 md:space-y-0 md:flex md:items-center md:justify-between md:gap-3">
            <div className="relative flex-1">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#4A6156] dark:text-[#9BB2A7] pointer-events-none"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama atau NIS siswa..."
                className="w-full min-h-[42px] md:min-h-[34px] pl-9 pr-8 py-1.5 rounded-xl md:rounded-lg border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-base md:text-xs text-[#0F1F18] dark:text-[#EDF4F0] placeholder:text-[#4A6156]/60 focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20 outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Hapus pencarian"
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full flex items-center justify-center text-gray-400 hover:text-gray-600"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar pb-0.5 md:pb-0">
              <button
                type="button"
                onClick={() => setQuickFilter('all')}
                className={`shrink-0 min-h-[36px] md:min-h-[30px] px-3 py-1 rounded-full text-xs md:text-[11px] font-semibold transition-all ${
                  quickFilter === 'all'
                    ? 'bg-[#059669] text-white shadow-sm'
                    : 'bg-[#F2F6F4] dark:bg-[#182921] text-[#4A6156] dark:text-[#9BB2A7]'
                }`}
              >
                Semua ({studentsList.length})
              </button>
              <button
                type="button"
                onClick={() => setQuickFilter('has_alpa')}
                className={`shrink-0 min-h-[36px] md:min-h-[30px] px-3 py-1 rounded-full text-xs md:text-[11px] font-semibold transition-all ${
                  quickFilter === 'has_alpa'
                    ? 'bg-red-600 text-white shadow-sm'
                    : 'bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-400 border border-red-200/70 dark:border-red-900/50'
                }`}
              >
                Ada Alpa ({studentsWithAlpaCount})
              </button>
              {studentsWithBolosCount > 0 && (
                <button
                  type="button"
                  onClick={() => setQuickFilter('has_bolos')}
                  className={`shrink-0 min-h-[36px] md:min-h-[30px] px-3 py-1 rounded-full text-xs md:text-[11px] font-semibold transition-all ${
                    quickFilter === 'has_bolos'
                      ? 'bg-rose-600 text-white shadow-sm'
                      : 'bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-400 border border-rose-200/70 dark:border-rose-900/50'
                  }`}
                >
                  Ada Bolos ({studentsWithBolosCount})
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Main Content Container */}
      <div className="bg-white dark:bg-[#121D18] md:bg-white md:dark:bg-[#1a1a1a] rounded-2xl md:rounded-xl border border-[#DCE5E0] dark:border-[#273B31] md:border-gray-200 md:dark:border-[#222] overflow-hidden">
        {isLoading ? (
          <div className="p-10 text-center text-[#4A6156] dark:text-[#9BB2A7]">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#059669] mx-auto mb-3" />
            <p className="text-xs font-medium">Memuat data rekap &amp; menghitung hari efektif...</p>
          </div>
        ) : !selectedClass ? (
          /* ── Per-class attendance summary grid (initial landing view) ── */
          summaryLoading ? (
            <div className="p-8 text-center text-gray-400">
              <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-[#059669] mx-auto mb-3" />
              <p className="text-xs">Memuat ringkasan...</p>
            </div>
          ) : classSummary?.classSummary?.length > 0 ? (
            <div className="p-3">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-1.5">
                  <UserCheck size={14} className="text-[#059669]" />
                  <h3 className="text-xs font-bold text-[#0F1F18] dark:text-[#EDF4F0]">
                    Kehadiran Hari Ini
                  </h3>
                </div>
                <div className="text-[11px] font-semibold text-[#4A6156] dark:text-[#9BB2A7] tabular-nums">
                  <span className="text-emerald-600 dark:text-emerald-400">{classSummary.totalHadir}</span>
                  <span className="mx-0.5">/</span>
                  <span>{classSummary.totalStudents}</span>
                  <span className="ml-1 text-emerald-600 dark:text-emerald-400">
                    ({classSummary.totalStudents > 0
                      ? Math.round((classSummary.totalHadir / classSummary.totalStudents) * 100)
                      : 0}
                    %)
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 min-[380px]:grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2 md:gap-1.5">
                {classSummary.classSummary.map((cls: any) => {
                  const pct = cls.totalStudents > 0 ? (cls.hadirCount / cls.totalStudents) * 100 : 0;
                  const borderColor =
                    pct >= 100 ? 'border-l-emerald-500' : pct >= 80 ? 'border-l-amber-400' : 'border-l-red-500';
                  const matchedClass = classes.find((c: any) => c.name === cls.className);

                  return (
                    <button
                      key={cls.className}
                      type="button"
                      onClick={() => {
                        if (matchedClass) setSelectedClass(matchedClass.id);
                      }}
                      className={`text-left border border-[#DCE5E0]/80 dark:border-[#273B31] border-l-[3px] ${borderColor} rounded-xl md:rounded-lg px-2.5 py-2 md:px-2 md:py-1.5 hover:bg-[#F2F6F4] dark:hover:bg-[#182921] active:scale-95 transition-all cursor-pointer min-h-[48px] md:min-h-0`}
                    >
                      <p className="text-[11px] md:text-[10px] font-bold text-[#0F1F18] dark:text-[#EDF4F0] truncate leading-tight">
                        {cls.className}
                      </p>
                      <div className="flex items-center gap-2 mt-1 md:mt-0.5 tabular-nums">
                        <span className="text-[10px] md:text-[9px] font-semibold text-emerald-600 dark:text-emerald-400">
                          H:{cls.hadirCount}
                        </span>
                        <span className="text-[10px] md:text-[9px] font-semibold text-red-500 dark:text-red-400">
                          Belum:{cls.belumAbsenCount}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              <p className="text-center text-[10px] md:text-[9px] text-[#4A6156] dark:text-[#9BB2A7] mt-3">
                Tap kelas untuk melihat rekap detail bulanan &amp; Auto-Alpa
              </p>
            </div>
          ) : (
            <div className="p-8 text-center text-gray-400">
              <Calendar size={28} className="mx-auto mb-2 opacity-50" />
              <p className="text-xs">Pilih kelas untuk melihat rekap.</p>
            </div>
          )
        ) : studentsList.length === 0 ? (
          <div className="p-12 text-center text-gray-400">
            <Calendar size={32} className="mx-auto mb-3 opacity-50" />
            <p className="text-sm">Tidak ada data siswa untuk kelas dan periode ini.</p>
          </div>
        ) : (
          <>
            {/* ════════════════════════════════════════════════════════════════
                MOBILE VIEW (<768px): Modern Card Layout — Zero Horizontal Scroll
               ════════════════════════════════════════════════════════════════ */}
            <div className="md:hidden p-3 space-y-3 bg-[#F2F6F4]/60 dark:bg-[#0A110E]/60">
              {/* Mobile Class Summary Header Card */}
              <div className="bg-white dark:bg-[#121D18] rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] p-3.5 shadow-sm space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#065F46] dark:text-emerald-400 truncate">
                      {selectedClass === 'all'
                        ? 'Semua Kelas'
                        : classes.find((c) => c.id === selectedClass)?.name || 'Rekap Kelas'}
                    </h3>
                    <p className="text-xs text-[#4A6156] dark:text-[#9BB2A7] mt-0.5 tabular-nums">
                      {periodSummaryText}
                      {calendarMeta ? ` • ${calendarMeta.effectiveDates.length} hari efektif` : ''}
                    </p>
                  </div>
                  <span className="shrink-0 px-2 py-0.5 rounded-full bg-[#EAF4EF] dark:bg-[#182921] text-[11px] font-bold text-[#065F46] dark:text-emerald-300 tabular-nums">
                    {filteredStudents.length} Siswa
                  </span>
                </div>

                {/* Class-level Totals Grid (all 6 separated statuses) */}
                <div className="grid grid-cols-3 gap-1.5 tabular-nums">
                  <div className="px-2 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-900/50 text-center">
                    <div className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400">Hadir (H)</div>
                    <div className="text-sm font-extrabold text-emerald-700 dark:text-emerald-300">{classTotals.Hadir}</div>
                  </div>
                  <div className="px-2 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-900/50 text-center">
                    <div className="text-[10px] font-bold text-amber-700 dark:text-amber-400">Telat (T)</div>
                    <div className="text-sm font-extrabold text-amber-700 dark:text-amber-300">{classTotals.Terlambat}</div>
                  </div>
                  <div className="px-2 py-1.5 rounded-xl bg-purple-50 dark:bg-purple-950/30 border border-purple-200/80 dark:border-purple-900/50 text-center">
                    <div className="text-[10px] font-bold text-purple-700 dark:text-purple-400">Sakit (S)</div>
                    <div className="text-sm font-extrabold text-purple-700 dark:text-purple-300">{classTotals.Sakit}</div>
                  </div>
                  <div className="px-2 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-900/50 text-center">
                    <div className="text-[10px] font-bold text-blue-700 dark:text-blue-400">Izin (I)</div>
                    <div className="text-sm font-extrabold text-blue-700 dark:text-blue-300">{classTotals.Izin}</div>
                  </div>
                  <div className="px-2 py-1.5 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200/80 dark:border-red-900/50 text-center">
                    <div className="text-[10px] font-bold text-red-700 dark:text-red-400">Alpa (A)</div>
                    <div className="text-sm font-extrabold text-red-700 dark:text-red-300">{classTotals.Alpa}</div>
                  </div>
                  <div className="px-2 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200/80 dark:border-rose-900/50 text-center">
                    <div className="text-[10px] font-bold text-rose-700 dark:text-rose-400">Bolos (B)</div>
                    <div className="text-sm font-extrabold text-rose-700 dark:text-rose-300">{classTotals.Bolos}</div>
                  </div>
                </div>

                {calendarMeta && !calendarMeta.afterCheckOutToday && (
                  <div className="flex items-start gap-1.5 text-[11px] text-[#4A6156] dark:text-[#9BB2A7] bg-[#F2F6F4] dark:bg-[#0A110E] rounded-lg px-2.5 py-1.5">
                    <Info size={13} className="shrink-0 mt-0.5 text-[#059669]" />
                    <span>
                      Auto-Alpa hari ini aktif setelah pukul <strong>{calendarMeta.checkOutTime} WITA</strong>.
                    </span>
                  </div>
                )}
              </div>

              {/* Mobile Student Cards */}
              {filteredStudents.length === 0 ? (
                <div className="bg-white dark:bg-[#121D18] rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] p-8 text-center">
                  <p className="text-xs text-[#4A6156] dark:text-[#9BB2A7]">
                    Tidak ada siswa yang cocok dengan filter pencarian.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {filteredStudents.map((stu) => {
                    const totalTracked =
                      stu.stats.Hadir +
                      stu.stats.Terlambat +
                      stu.stats.Sakit +
                      stu.stats.Izin +
                      stu.stats.Alpa +
                      stu.stats.Bolos;
                    const hadirPct =
                      totalTracked > 0
                        ? Math.round(((stu.stats.Hadir + stu.stats.Terlambat) / totalTracked) * 100)
                        : null;
                    const isExpanded = expandedStudentId === stu.studentId;

                    return (
                      <div
                        key={stu.studentId}
                        className="bg-white dark:bg-[#121D18] rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] shadow-sm overflow-hidden transition-all"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedStudentId(isExpanded ? null : stu.studentId)
                          }
                          className="w-full text-left p-3.5 active:bg-[#F2F6F4]/70 dark:active:bg-[#182921]/50 transition-colors"
                          aria-expanded={isExpanded}
                        >
                          {/* Row 1: Primary Name & Attendance % + Expand */}
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <h4 className="text-sm font-bold text-[#0F1F18] dark:text-[#EDF4F0] leading-snug break-words">
                                {stu.nama}
                              </h4>
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-0.5 text-xs text-[#4A6156] dark:text-[#9BB2A7] tabular-nums">
                                <span className="font-mono">NIS: {stu.nis}</span>
                                {selectedClass === 'all' && (
                                  <span className="px-1.5 py-0.5 rounded bg-[#EAF4EF] dark:bg-[#182921] text-[10px] font-semibold text-[#065F46] dark:text-emerald-300">
                                    {stu.kelas}
                                  </span>
                                )}
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                                    stu.stats.Bolos > 0
                                      ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-900'
                                      : 'bg-gray-50 dark:bg-[#0A110E] text-gray-500 dark:text-gray-400 border-gray-200 dark:border-[#273B31]'
                                  }`}
                                >
                                  B: {stu.stats.Bolos}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              {hadirPct !== null && (
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                                    hadirPct >= 85
                                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                                      : hadirPct >= 70
                                      ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                                      : 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300'
                                  }`}
                                >
                                  {hadirPct}%
                                </span>
                              )}
                              <ChevronDown
                                size={16}
                                className={`text-[#4A6156] dark:text-[#9BB2A7] transition-transform duration-200 ${
                                  isExpanded ? 'rotate-180' : ''
                                }`}
                              />
                            </div>
                          </div>

                          {/* Row 2: 5 Status Badges (H, T, S, I, A) */}
                          <div className="grid grid-cols-5 gap-1.5 mt-3 tabular-nums">
                            <div className="flex flex-col items-center justify-center py-1.5 px-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200/90 dark:border-emerald-900/60">
                              <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 leading-none">
                                H
                              </span>
                              <span className="text-sm font-extrabold text-emerald-700 dark:text-emerald-300 mt-1 leading-none">
                                {stu.stats.Hadir}
                              </span>
                            </div>

                            <div className="flex flex-col items-center justify-center py-1.5 px-1 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/90 dark:border-amber-900/60">
                              <span className="text-[10px] font-bold text-amber-700 dark:text-amber-400 leading-none">
                                T
                              </span>
                              <span className="text-sm font-extrabold text-amber-700 dark:text-amber-300 mt-1 leading-none">
                                {stu.stats.Terlambat}
                              </span>
                            </div>

                            <div className="flex flex-col items-center justify-center py-1.5 px-1 rounded-xl bg-purple-50 dark:bg-purple-950/30 border border-purple-200/90 dark:border-purple-900/60">
                              <span className="text-[10px] font-bold text-purple-700 dark:text-purple-400 leading-none">
                                S
                              </span>
                              <span className="text-sm font-extrabold text-purple-700 dark:text-purple-300 mt-1 leading-none">
                                {stu.stats.Sakit}
                              </span>
                            </div>

                            <div className="flex flex-col items-center justify-center py-1.5 px-1 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200/90 dark:border-blue-900/60">
                              <span className="text-[10px] font-bold text-blue-700 dark:text-blue-400 leading-none">
                                I
                              </span>
                              <span className="text-sm font-extrabold text-blue-700 dark:text-blue-300 mt-1 leading-none">
                                {stu.stats.Izin}
                              </span>
                            </div>

                            <div className="flex flex-col items-center justify-center py-1.5 px-1 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200/90 dark:border-red-900/60">
                              <span className="text-[10px] font-bold text-red-700 dark:text-red-400 leading-none">
                                A
                              </span>
                              <span className="text-sm font-extrabold text-red-700 dark:text-red-300 mt-1 leading-none">
                                {stu.stats.Alpa}
                              </span>
                            </div>
                          </div>
                        </button>

                        {/* Expandable Per-Date Attendance Grid */}
                        {isExpanded && (
                          <div className="px-3.5 pb-3.5 pt-2.5 border-t border-[#DCE5E0]/70 dark:border-[#273B31] bg-[#F2F6F4]/50 dark:bg-[#0A110E]/50 space-y-2">
                            <div className="flex items-center justify-between text-[11px] text-[#4A6156] dark:text-[#9BB2A7]">
                              <span className="font-semibold">Rincian Harian</span>
                              {stu.autoAlpaCount > 0 && (
                                <span className="text-red-600 dark:text-red-400 font-semibold">
                                  {stu.autoAlpaCount} Auto-Alpa
                                </span>
                              )}
                            </div>

                            <div className="grid grid-cols-6 min-[360px]:grid-cols-7 gap-1 tabular-nums">
                              {dateColumns.map((col) => {
                                const init = getStatusInitial(stu.dates[col.key]);
                                const isHol = holidayDateSet.has(col.key);
                                return (
                                  <div
                                    key={col.key}
                                    className={`flex flex-col items-center justify-center py-1 rounded-lg border text-center ${
                                      init !== '-'
                                        ? `${getStatusColor(init)} border-transparent`
                                        : isHol
                                        ? 'bg-gray-100 dark:bg-[#182921] text-gray-400 dark:text-gray-600 border-transparent'
                                        : 'bg-white dark:bg-[#121D18] text-gray-300 dark:text-gray-600 border-[#DCE5E0]/60 dark:border-[#273B31]'
                                    }`}
                                    title={`${col.key}${isHol ? ' (Libur)' : ''}: ${stu.dates[col.key] || '-'}`}
                                  >
                                    <span className="text-[9px] leading-none opacity-75">
                                      {col.dayNum}
                                    </span>
                                    <span className="text-[11px] font-bold leading-tight mt-0.5">
                                      {init !== '-' ? init : isHol ? 'L' : '·'}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Compact Mobile Legend */}
              <div className="text-[10px] text-center text-[#4A6156] dark:text-[#9BB2A7] pt-1">
                H = Hadir • T = Terlambat • S = Sakit • I = Izin • A = Alpa • B = Bolos
              </div>
            </div>

            {/* ════════════════════════════════════════════════════════════════
                DESKTOP VIEW (md+): Preserved Exact Desktop Table Design
               ════════════════════════════════════════════════════════════════ */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-gray-50 dark:bg-[#222] text-gray-500 uppercase tracking-wider">
                    <th className="p-2 font-semibold border-b border-gray-200 dark:border-[#333] sticky left-0 bg-gray-50 dark:bg-[#222] z-10 min-w-[150px]">
                      Siswa
                    </th>
                    {dateColumns.map((d) => (
                      <th
                        key={d.key}
                        className={`p-1 text-[10px] font-semibold border-b border-gray-200 dark:border-[#333] text-center min-w-[24px] ${
                          holidayDateSet.has(d.key) ? 'bg-gray-100/80 dark:bg-[#1a1a1a] text-gray-400' : ''
                        }`}
                      >
                        {d.label.includes('\n') ? (
                          <div className="flex flex-col leading-tight">
                            <span>{d.label.split('\n')[0]}</span>
                            <span className="text-[8px] text-gray-400 font-normal">
                              {d.label.split('\n')[1]}
                            </span>
                          </div>
                        ) : (
                          d.label
                        )}
                      </th>
                    ))}
                    <th className="p-1 text-[10px] font-bold border-b border-gray-200 dark:border-[#333] text-center text-emerald-600">
                      H
                    </th>
                    <th className="p-1 text-[10px] font-bold border-b border-gray-200 dark:border-[#333] text-center text-amber-600">
                      T
                    </th>
                    <th className="p-1 text-[10px] font-bold border-b border-gray-200 dark:border-[#333] text-center text-purple-600">
                      S
                    </th>
                    <th className="p-1 text-[10px] font-bold border-b border-gray-200 dark:border-[#333] text-center text-blue-600">
                      I
                    </th>
                    <th className="p-1 text-[10px] font-bold border-b border-gray-200 dark:border-[#333] text-center text-red-600">
                      A
                    </th>
                    <th className="p-1 text-[10px] font-bold border-b border-gray-200 dark:border-[#333] text-center text-rose-600">
                      B
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-[#222]">
                  {filteredStudents.map((stu) => (
                    <tr key={stu.studentId} className="hover:bg-gray-50 dark:hover:bg-[#1f1f1f]">
                      <td className="p-2 font-medium text-gray-900 dark:text-gray-100 sticky left-0 bg-white dark:bg-[#1a1a1a] z-10 shadow-[1px_0_0_0_rgba(0,0,0,0.05)] dark:shadow-[1px_0_0_0_rgba(255,255,255,0.05)]">
                        <div className="truncate w-36 text-xs">{stu.nama}</div>
                        <div className="text-[9px] text-gray-500 font-normal">
                          {stu.nis}
                          {selectedClass === 'all' ? ` • ${stu.kelas}` : ''}
                        </div>
                      </td>
                      {dateColumns.map((d) => {
                        const init = getStatusInitial(stu.dates[d.key]);
                        return (
                          <td key={d.key} className="p-1 text-center">
                            <div
                              className={`w-6 h-6 flex items-center justify-center rounded-md font-bold text-[10px] mx-auto ${getStatusColor(
                                init
                              )}`}
                            >
                              {init !== '-' ? init : ''}
                            </div>
                          </td>
                        );
                      })}
                      <td className="p-2 text-center font-bold text-emerald-600 bg-emerald-50/50 dark:bg-emerald-900/10">
                        {stu.stats.Hadir}
                      </td>
                      <td className="p-2 text-center font-bold text-amber-600 bg-amber-50/50 dark:bg-amber-900/10">
                        {stu.stats.Terlambat}
                      </td>
                      <td className="p-2 text-center font-bold text-purple-600 bg-purple-50/50 dark:bg-purple-900/10">
                        {stu.stats.Sakit}
                      </td>
                      <td className="p-2 text-center font-bold text-blue-600 bg-blue-50/50 dark:bg-blue-900/10">
                        {stu.stats.Izin}
                      </td>
                      <td className="p-2 text-center font-bold text-red-600 bg-red-50/50 dark:bg-red-900/10">
                        {stu.stats.Alpa}
                      </td>
                      <td className="p-2 text-center font-bold text-rose-600 bg-rose-50/50 dark:bg-rose-900/10">
                        {stu.stats.Bolos}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Mobile Export Bottom ActionSheet */}
      <ActionSheet
        isOpen={mobileExportSheetOpen}
        onClose={() => setMobileExportSheetOpen(false)}
        title="Pilih Jenis Export"
        subtitle="Ekspor laporan presensi siswa"
        items={exportActionItems}
      />

      {/* Semester Export Modal / Sheet */}
      <SemesterExportModal
        isOpen={semesterModalOpen}
        onClose={() => setSemesterModalOpen(false)}
        classes={classes}
        defaultClassId={selectedClass || 'all'}
      />
    </div>
  );
};
