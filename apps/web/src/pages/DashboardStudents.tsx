import { useState, useEffect, useMemo } from 'react';
import { toast } from 'sonner';
import { useNavigate, useLocation } from 'react-router-dom';
import { Button } from '@mandaapp/ui/src/components/Button';
import { Breadcrumbs } from '@mandaapp/ui/src/components/Breadcrumbs';
import { useAuth } from '../contexts/AuthContext';
import { useAcademicPeriod } from '../contexts/AcademicPeriodContext';
import { ArchiveModeBanner } from '../components/ArchiveModeBanner';
import { apiClient } from '../lib/api';
import * as XLSX from 'xlsx';
import {
  Users, Search, Settings2, RefreshCw, FileSpreadsheet, Download,
  UserPlus, Edit2, Trash2, Loader2,
  CheckCircle2, GraduationCap, AlertCircle, UserCog, ArrowUpRight, X, QrCode, Printer, Eye,
  ClipboardCheck, KeyRound, Plus
} from 'lucide-react';
import { DataTableToolbar } from '../components/DataTableToolbar';
import { ResponsiveDataView } from '../components/mobile/ResponsiveDataView';
import { ActionSheet } from '../components/mobile/ActionSheet';
import { ConfirmSheet } from '../components/mobile/ConfirmSheet';

// Sub-components
import { ClassMajorView } from './students/ClassMajorView';
import { PullNISModal } from './students/PullNISModal';
import { ImportExcelModal } from './students/ImportExcelModal';
import { AddStudentModal } from './students/AddStudentModal';
import { UpdateStatusModal } from './students/UpdateStatusModal';
import { BulkPromotionModal } from './students/BulkPromotionModal';
import { PrintQRPortal } from './parent/PrintQRPortal';
import { ParentAccountsModal } from './parent/ParentAccountsModal';
import { ClassMapelModal } from './students/ClassMapelModal';

type Tab = 'students' | 'classes';

// Avatar color from name hash
const avatarColor = (name: string) => {
  const colors = ['bg-blue-500','bg-emerald-500','bg-amber-500','bg-rose-500','bg-violet-500','bg-cyan-500','bg-orange-500','bg-teal-500'];
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return colors[Math.abs(hash) % colors.length];
};

const initials = (name: string) => {
  const parts = name.trim().split(/\s+/);
  return parts.length >= 2 ? (parts[0][0] + parts[1][0]).toUpperCase() : name.slice(0, 2).toUpperCase();
};

const getGradeLevel = (name: string): string => {
  const n = (name || '').trim().toUpperCase();
  if (n.startsWith('XII')) return 'XII';
  if (n.startsWith('XI')) return 'XI';
  if (n.startsWith('X')) return 'X';
  return name;
};

// Status badge
const StatusBadge = ({ status }: { status: string }) => {
  const s = (status || 'Aktif').toLowerCase();
  const cfg = s === 'aktif' || s === 'active' ? { dot: 'bg-emerald-500', text: 'text-emerald-700 dark:text-emerald-400', bg: 'bg-emerald-50 dark:bg-emerald-900/20', label: 'Aktif' }
    : s === 'lulus' ? { dot: 'bg-blue-500', text: 'text-blue-700 dark:text-blue-400', bg: 'bg-blue-50 dark:bg-blue-900/20', label: 'Lulus' }
    : s === 'mutasi' ? { dot: 'bg-red-500', text: 'text-red-700 dark:text-red-400', bg: 'bg-red-50 dark:bg-red-900/20', label: 'Mutasi' }
    : { dot: 'bg-gray-400', text: 'text-gray-600', bg: 'bg-gray-100 dark:bg-gray-800', label: status || 'Aktif' };
  return (
    <span className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full ${cfg.bg} ${cfg.text}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
};

const DEFAULT_ITEMS_PER_PAGE = 10;

export const DashboardStudents = () => {
  const { user } = useAuth();
  const canManagePrivileged = ['admin', 'kepala_madrasah', 'wakil_kepala'].includes(user?.role || '');
  const { viewingPeriod, isReadOnlyArchive } = useAcademicPeriod();
  const isWaliKelasScope = user?.role === 'wali_kelas';
  const ownedClassIdSet = useMemo(() => new Set(user?.homeroomClassIds || []), [user?.homeroomClassIds]);
  const navigate = useNavigate();
  const location = useLocation();
  const periodLabel = viewingPeriod ? `TA ${viewingPeriod.tahunAjaran} • ${viewingPeriod.semesterLabel}` : '';

  // Derive active tab from URL path segment
  const pathEndsWithClasses = location.pathname.endsWith('/classes');
  const activeTab: Tab = (!isWaliKelasScope && pathEndsWithClasses) ? 'classes' : 'students';

  const handleTabChange = (tab: Tab) => {
    navigate(tab === 'classes' ? '/dashboard/students/classes' : '/dashboard/students');
  };
  const [students, setStudents] = useState<any[]>([]);
  const [classesList, setClassesList] = useState<any[]>([]);
  const [teachers, setTeachers] = useState<any[]>([]);
  const [periodMutasiCount, setPeriodMutasiCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState(() => sessionStorage.getItem('sm_search') || '');
  const [filterClass, setFilterClass] = useState(() => sessionStorage.getItem('sm_class') || '');
  const [filterStatus, setFilterStatus] = useState(() => {
    const saved = sessionStorage.getItem('sm_status') || 'Aktif';
    return saved.toLowerCase() === 'mutasi' ? 'Aktif' : saved;
  });
  const [page, setPage] = useState(1);
  const [entriesPerPage, setEntriesPerPage] = useState(DEFAULT_ITEMS_PER_PAGE);
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);

  // Modals
  const [pullNISOpen, setPullNISOpen] = useState(false);
  const [importExcelOpen, setImportExcelOpen] = useState(false);
  const [addStudentOpen, setAddStudentOpen] = useState(false);
  const [editStudent, setEditStudent] = useState<any>(null);
  
  const [updateStatusOpen, setUpdateStatusOpen] = useState(false);
  const [statusStudent, setStatusStudent] = useState<any>(null);
  const [bulkPromotionOpen, setBulkPromotionOpen] = useState(false);
  const [isClassMapelModalOpen, setIsClassMapelModalOpen] = useState(false);
  const [initialMapelClassId, setInitialMapelClassId] = useState<string>('');
  const [qrPrintOpen, setQrPrintOpen] = useState(false);
  const [qrPrintStudents, setQrPrintStudents] = useState<any[]>([]);
  const [parentAccountsOpen, setParentAccountsOpen] = useState(() => {
    const params = new URLSearchParams(location.search);
    return params.get('openParentAccounts') === '1';
  });
  const [parentAccountsRefresh, setParentAccountsRefresh] = useState(0);
  const [actionStudent, setActionStudent] = useState<any>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Persist filters
  useEffect(() => { sessionStorage.setItem('sm_search', searchQuery); }, [searchQuery]);
  useEffect(() => { sessionStorage.setItem('sm_class', filterClass); }, [filterClass]);
  useEffect(() => { sessionStorage.setItem('sm_status', filterStatus); }, [filterStatus]);

  // Data fetching (period-aware via AcademicPeriodContext)
  const fetchAll = async () => {
    setLoading(true);
    try {
      const periodParams = new URLSearchParams();
      if (isWaliKelasScope) periodParams.set('homeroomOnly', '1');
      if (viewingPeriod?.academicYearId) periodParams.set('academicYearId', viewingPeriod.academicYearId);
      if (viewingPeriod?.semester) periodParams.set('semester', viewingPeriod.semester);
      const qStr = periodParams.toString() ? `?${periodParams.toString()}` : '';

      const classParams = new URLSearchParams(periodParams);
      classParams.set('includeInactive', '1');
      const classQStr = `?${classParams.toString()}`;

      const [s, c, t, mutStats] = await Promise.all([
        apiClient<any[]>(`/students${classQStr}`),
        apiClient<any[]>(`/classes${classQStr}`),
        isWaliKelasScope ? Promise.resolve([]) : apiClient<any[]>('/employees?type=Guru').catch(() => []),
        apiClient<{ totalKeluar?: number }>(`/mutations/stats${qStr}`).catch(() => ({ totalKeluar: 0 })),
      ]);
      const scopedStudents = isWaliKelasScope
        ? (Array.isArray(s) ? s.filter((row: any) => row.classId && ownedClassIdSet.has(row.classId)) : [])
        : (Array.isArray(s) ? s : []);
      const scopedClasses = isWaliKelasScope
        ? (Array.isArray(c) ? c.filter((cls: any) => ownedClassIdSet.has(cls.id)) : [])
        : (Array.isArray(c) ? c : []);
      setStudents(scopedStudents); setClassesList(scopedClasses); setTeachers(t);
      setPeriodMutasiCount(Number(mutStats?.totalKeluar || 0));
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchAll(); }, [user?.role, ownedClassIdSet, viewingPeriod?.academicYearId, viewingPeriod?.semester]);

  // Filtered & paginated students
  const filtered = useMemo(() => {
    return students.filter(s => {
      const q = searchQuery.toLowerCase();
      const matchSearch = !q || (s.fullName || '').toLowerCase().includes(q) || (s.nis || '').includes(q) || (s.nisn || '').includes(q);
      const matchClass = !filterClass || (() => {
        const cls = classesList.find(c => c.id === s.classId);
        const name = cls?.name || s.className || '';
        if (filterClass === 'X' || filterClass === 'XI' || filterClass === 'XII') {
          return (cls?.tingkatKode || getGradeLevel(name)) === filterClass;
        }
        return name === filterClass;
      })();
      const status = (s.status || 'active').toLowerCase();
      const filterLower = (filterStatus || '').toLowerCase();
      const matchStatus = !filterLower
        || (filterLower === 'aktif' && (status === 'aktif' || status === 'active'))
        || (filterLower === 'lulus' && status === 'lulus')
        || (filterLower === 'mutasi' && ['pindah', 'keluar', 'do', 'mutasi'].includes(status))
        || (filterLower === status);
      return matchSearch && matchClass && matchStatus;
    });
  }, [students, searchQuery, filterClass, filterStatus, classesList]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / entriesPerPage));
  const paginated = filtered.slice((page - 1) * entriesPerPage, page * entriesPerPage);
  useEffect(() => { setPage(1); }, [searchQuery, filterClass, filterStatus, entriesPerPage]);

  // Stats
  const stats = useMemo(() => {
    const activeCount = students.filter(s => {
      const st = String(s.status || 'active').toLowerCase();
      return st === 'aktif' || st === 'active';
    }).length;
    const lulusCount = students.filter(s => String(s.status || '').toLowerCase() === 'lulus').length;
    const mutasiInRoster = students.filter(s => ['pindah', 'keluar', 'do', 'mutasi'].includes(String(s.status || '').toLowerCase())).length;
    return {
      total: students.length,
      aktif: activeCount,
      lulus: lulusCount,
      mutasi: Math.max(periodMutasiCount, mutasiInRoster),
    };
  }, [students, periodMutasiCount]);

  // Handlers
  const handleDelete = (id: string, name: string) => {
    if (!canManagePrivileged) {
      toast.error('Fitur hapus dinonaktifkan untuk role Anda.');
      return;
    }
    setDeleteTarget({ id, name });
  };

  const confirmDeleteStudent = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiClient(`/students/${deleteTarget.id}`, { method: 'DELETE' });
      toast.success(`Data siswa ${deleteTarget.name} dihapus`);
      setDeleteTarget(null);
      fetchAll();
    } catch (err: any) {
      toast.error('Gagal: ' + err.message);
    } finally {
      setDeleting(false);
    }
  };

  const handlePrintBukuInduk = async (s: any) => {
    try {
      const { API_BASE_URL } = await import('../lib/api');
      const response = await fetch(`${API_BASE_URL}/students/${s.id}/buku-induk/pdf`, {
        method: 'GET',
        credentials: 'include',
      });
      if (!response.ok) {
        throw new Error(`Gagal mencetak Buku Induk: ${response.statusText}`);
      }
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Buku_Induk_${s.nis || s.id}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (error: any) {
      toast.error('Gagal mencetak Buku Induk: ' + (error.message || 'Error'));
    }
  };

  const handleEdit = (student: any) => {
    setEditStudent(student);
    setAddStudentOpen(true);
  };

  // Export Excel with active filters
  const handleExportExcel = () => {
    const data = filtered.map((s, idx) => {
      const cls = classesList.find(c => c.id === s.classId);
      const kelasLabel = cls ? cls.name : (s.className || '-');
      return {
        'No': idx + 1,
        'Nama Lengkap': s.fullName || '-',
        'NISN': s.nisn || '-',
        'NIS': s.nis || '-',
        'Kelas': kelasLabel,
        'Jenis Kelamin': s.gender || '-',
        'Tempat Lahir': s.birthPlace || '-',
        'Tanggal Lahir': s.birthDate ? new Date(s.birthDate).toLocaleDateString('id-ID') : '-',
        'Status': s.status || 'Aktif',
        'Alamat': s.address || '-',
      };
    });
    const ws = XLSX.utils.json_to_sheet(data);
    // Auto column width
    const colWidths = Object.keys(data[0] || {}).map(key => ({ wch: Math.max(key.length, ...data.map(r => String((r as any)[key]).length).slice(0, 50)) + 2 }));
    ws['!cols'] = colWidths;
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Data Siswa');
    const filterLabel = [filterClass && 'kelas', searchQuery && 'search'].filter(Boolean).join('_');
    const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    const blob = new Blob([wbout], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    import('@/lib/mobileUtils').then(m => m.downloadOrShareBlob(blob, `Data_Siswa${filterLabel ? '_' + filterLabel : ''}_${new Date().toISOString().split('T')[0]}.xlsx`));
  };

  const getClassLabel = (s: any) => {
    const cls = classesList.find(c => c.id === s.classId);
    return cls?.name || s.className || '-';
  };

  const activeClassesList = useMemo(() => {
    return classesList.filter(c => c.isActiveInPeriod !== false);
  }, [classesList]);

  const uniqueClassesForFilter = useMemo(() => {
    return activeClassesList.map(c => c.name).sort((a, b) => a.localeCompare(b));
  }, [activeClassesList]);

  useEffect(() => {
    if (!isWaliKelasScope) return;
    if (uniqueClassesForFilter.length === 1 && filterClass !== uniqueClassesForFilter[0]) {
      setFilterClass(uniqueClassesForFilter[0]);
    } else if (uniqueClassesForFilter.length > 1 && filterClass && !uniqueClassesForFilter.includes(filterClass)) {
      setFilterClass('');
    }
  }, [isWaliKelasScope, uniqueClassesForFilter, filterClass]);

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <Loader2 className="animate-spin text-primary" size={32} />
    </div>
  );

  return (
    <div className="flex flex-col gap-3.5 md:gap-5 pb-20 md:pb-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div>
          <Breadcrumbs
            items={[
              { label: 'Database', href: '/dashboard' },
              { label: activeTab === 'students' ? 'Data Siswa' : 'Kelas & Rombel' },
            ]}
            onNavigate={(href) => navigate(href)}
          />
          <h1 className="text-xl md:text-2xl font-bold text-[#0F1F18] dark:text-[#EDF4F0] mt-1 tracking-tight">
            {activeTab === 'students' ? 'Manajemen Data Siswa' : 'Manajemen Kelas & Rombel'}
          </h1>
          {periodLabel && (
            <p className="text-xs font-medium text-[#4A6156] dark:text-[#9BB2A7] mt-0.5">
              Menampilkan data periode: <strong className="text-[#059669] dark:text-[#34D399]">{periodLabel}</strong>
            </p>
          )}
        </div>
        {activeTab === 'students' && (
          <div className="flex flex-wrap items-center gap-2">
            {!isWaliKelasScope && (
              <>
                <Button
                  variant="tonal"
                  size="sm"
                  disabled={isReadOnlyArchive}
                  className="flex items-center gap-1.5"
                  onClick={() => setPullNISOpen(true)}
                >
                  <RefreshCw size={15} /> Pull dari NIS
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={isReadOnlyArchive}
                  className="flex items-center gap-1.5"
                  onClick={() => setImportExcelOpen(true)}
                >
                  <FileSpreadsheet size={15} /> Import Excel
                </Button>
                <Button
                  size="sm"
                  disabled={isReadOnlyArchive}
                  className="hidden md:inline-flex items-center gap-1.5"
                  onClick={() => { setEditStudent(null); setAddStudentOpen(true); }}
                >
                  <UserPlus size={15} /> Tambah Siswa
                </Button>
              </>
            )}
            <Button
              variant="outline"
              size="sm"
              className="flex items-center gap-1.5"
              onClick={() => setParentAccountsOpen(true)}
            >
              <KeyRound size={15} className="text-[#059669]" /> Akun Orang Tua
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="flex items-center gap-1.5"
              onClick={() => {
                const targets = filtered.filter(s => (!s.status || s.status.toLowerCase() === 'aktif' || s.status.toLowerCase() === 'active') && s.nisn);
                setQrPrintStudents(targets);
                setQrPrintOpen(true);
              }}
            >
              <QrCode size={15} /> Cetak QR Portal
            </Button>
          </div>
        )}
      </div>

      {/* Archive Mode Warning */}
      <ArchiveModeBanner />

      {/* Tab Content */}
      {activeTab === 'students' ? (
        <>
          {/* Stat / Quick Status Filter Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {[
              { icon: <Users size={18} className="text-blue-600 dark:text-blue-400" />, label: 'Total Siswa', value: stats.total, bg: 'bg-blue-500/10', mode: '', isMutasiLink: false },
              { icon: <CheckCircle2 size={18} className="text-[#059669] dark:text-[#34D399]" />, label: 'Aktif', value: stats.aktif, bg: 'bg-emerald-500/10', mode: 'Aktif', isMutasiLink: false },
              { icon: <GraduationCap size={18} className="text-amber-600 dark:text-amber-400" />, label: 'Lulus', value: stats.lulus, bg: 'bg-amber-500/10', mode: 'Lulus', isMutasiLink: false },
              { icon: <AlertCircle size={18} className="text-red-600 dark:text-red-400" />, label: 'Mutasi', value: stats.mutasi, bg: 'bg-red-500/10', mode: 'Mutasi', isMutasiLink: true },
            ].map(card => {
              const isSelected = !card.isMutasiLink && (filterStatus === card.mode || (card.mode === '' && filterStatus === 'Semua'));
              return (
                <button
                  key={card.label}
                  type="button"
                  onClick={() => {
                    if (card.isMutasiLink) {
                      navigate('/dashboard/mutasi/directory');
                      return;
                    }
                    setFilterStatus(card.mode);
                  }}
                  title={card.isMutasiLink ? 'Buka Menu Data Mutasi untuk melihat daftar & riwayat siswa mutasi' : undefined}
                  className={`text-left bg-white dark:bg-[#121D18] rounded-2xl border p-3.5 flex items-center gap-3 transition-all active:scale-[0.98] min-h-[60px] ${
                    isSelected
                      ? 'border-[#059669] bg-[#D1FAE5]/35 dark:bg-[#182921] ring-1 ring-[#059669]/40 shadow-sm'
                      : 'border-[#DCE5E0] dark:border-[#273B31] hover:border-[#059669]/50'
                  }`}
                >
                  <div className={`w-10 h-10 rounded-xl ${card.bg} flex items-center justify-center shrink-0`}>
                    {card.icon}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <p className="text-xs font-semibold uppercase tracking-wide text-[#4A6156] dark:text-[#9BB2A7] truncate">
                        {card.label}
                      </p>
                      {card.isMutasiLink && <ArrowUpRight size={13} className="text-red-500 shrink-0" />}
                    </div>
                    <p className="text-lg font-bold text-[#0F1F18] dark:text-[#EDF4F0] leading-tight tabular-nums">
                      {card.value.toLocaleString('id-ID')}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Filter Bar */}
          <div className="bg-white dark:bg-[#121D18] rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] p-3.5 shadow-sm">
            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
              <div className="flex-[3] min-w-0">
                <label className="text-xs font-semibold text-[#4A6156] dark:text-[#9BB2A7] mb-1.5 block">
                  Cari Nama, NIS, atau NISN
                </label>
                <div className="relative">
                  <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#4A6156] dark:text-[#9BB2A7]" />
                  <input
                    className="w-full min-h-[44px] sm:min-h-[40px] pl-9 pr-3.5 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-base md:text-sm text-[#0F1F18] dark:text-[#EDF4F0] outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20"
                    placeholder="Masukkan nama siswa atau nomor induk..."
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                  />
                </div>
              </div>
              <div className="flex-[2] min-w-0">
                <label className="text-xs font-semibold text-[#4A6156] dark:text-[#9BB2A7] mb-1.5 block">
                  Filter Kelas
                </label>
                <select
                  className="w-full min-h-[44px] sm:min-h-[40px] rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] px-3 text-base md:text-sm text-[#0F1F18] dark:text-[#EDF4F0] outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20"
                  value={filterClass}
                  onChange={e => setFilterClass(e.target.value)}
                >
                  {!(isWaliKelasScope && uniqueClassesForFilter.length <= 1) && (
                    <option value="">{isWaliKelasScope ? 'Semua Kelas Binaan' : 'Semua Kelas'}</option>
                  )}
                  {!isWaliKelasScope && (
                    <optgroup label="Filter Per Tingkat">
                      <option value="X">Semua Tingkat X (Fase E)</option>
                      <option value="XI">Semua Tingkat XI (Fase F)</option>
                      <option value="XII">Semua Tingkat XII (Fase F)</option>
                    </optgroup>
                  )}
                  <optgroup label="Filter Per Rombel">
                    {uniqueClassesForFilter.map(name => (
                      <option key={name} value={name}>{name}</option>
                    ))}
                  </optgroup>
                </select>
              </div>
              <div className="flex gap-2 shrink-0">
                <Button
                  variant="outline"
                  size="icon"
                  title="Export Excel (sesuai filter aktif)"
                  onClick={handleExportExcel}
                  className="h-11 w-11 sm:h-10 sm:w-10"
                >
                  <Download size={16} className="text-[#059669]" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5 flex-1 sm:flex-initial"
                  onClick={() => setIsClassMapelModalOpen(true)}
                >
                  <Settings2 size={15} /> Atur Mapel
                </Button>
              </div>
            </div>
          </div>

          {/* DataTable Toolbar */}
          <DataTableToolbar
            data={filtered}
            columns={[
              { header: 'NIS', key: 'nis', transform: (v) => v || '-' },
              { header: 'NISN', key: 'nisn', transform: (v) => v || '-' },
              { header: 'Nama Siswa', key: 'fullName', transform: (v) => v || '-' },
              { header: 'Kelas', key: 'classId', transform: (_, row) => getClassLabel(row) },
              { header: 'Jenis Kelamin', key: 'gender', transform: (v) => v || '-' },
              { header: 'Status', key: 'status', transform: (v) => v || 'Aktif' },
              { header: 'Data Mandiri', key: 'selfUpdateCompleted', transform: (v) => v ? '✔ Sudah' : '✘ Belum' },
            ]}
            fileName="Data_Siswa"
            title="Data Siswa"
            entriesPerPage={entriesPerPage}
            onEntriesPerPageChange={(n) => { setEntriesPerPage(n); setPage(1); }}
            totalEntries={filtered.length}
          />

          {/* Responsive Data View (Mobile Cards + Desktop Table) */}
          <ResponsiveDataView
            data={paginated}
            keyExtractor={(s) => s.id}
            selectable={!isWaliKelasScope}
            selectedKeys={selectedStudentIds}
            onToggleSelect={(key) => {
              const id = String(key);
              setSelectedStudentIds(prev =>
                prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
              );
            }}
            onToggleSelectAll={(checked) => {
              if (checked) {
                setSelectedStudentIds(prev => Array.from(new Set([...prev, ...paginated.map(s => s.id)])));
              } else {
                setSelectedStudentIds(prev => prev.filter(id => !paginated.some(s => s.id === id)));
              }
            }}
            onRowClick={(s) => navigate(`/dashboard/students/${s.id}`)}
            onOpenActions={(s) => setActionStudent(s)}
            page={page}
            totalPages={totalPages}
            totalItems={filtered.length}
            itemsPerPage={entriesPerPage}
            onPageChange={(nextPage) => setPage(nextPage)}
            itemLabel="siswa"
            emptyState={
              <div className="py-6 text-center space-y-2">
                <Users size={36} className="mx-auto text-[#4A6156]/50 dark:text-[#9BB2A7]/50" />
                <p className="text-sm font-medium text-[#0F1F18] dark:text-[#EDF4F0]">
                  {searchQuery || filterClass ? 'Tidak ada siswa yang sesuai filter.' : 'Belum ada data siswa.'}
                </p>
                {(searchQuery || (!isWaliKelasScope && filterClass) || filterStatus !== 'Aktif') && (
                  <Button
                    variant="tonal"
                    size="sm"
                    onClick={() => {
                      setSearchQuery('');
                      if (!(isWaliKelasScope && uniqueClassesForFilter.length <= 1)) {
                        setFilterClass('');
                      }
                      setFilterStatus('');
                    }}
                  >
                    Reset Filter
                  </Button>
                )}
              </div>
            }
            columns={[
              {
                header: 'No',
                className: 'w-12 text-[#4A6156] dark:text-[#9BB2A7] tabular-nums font-medium',
                render: (_s, idx) => (page - 1) * entriesPerPage + idx + 1,
              },
              {
                header: 'NIS',
                className: 'font-mono text-xs text-[#4A6156] dark:text-[#9BB2A7] tabular-nums',
                render: (s) => s.nis || '-',
              },
              {
                header: 'NISN',
                className: 'font-mono text-xs text-[#4A6156] dark:text-[#9BB2A7] tabular-nums',
                render: (s) => (s.nisn && !s.nisn.startsWith('TEMP') ? s.nisn : '-'),
              },
              {
                header: 'Nama Siswa',
                render: (s) => (
                  <div className="flex items-center gap-2.5">
                    <div className={`w-8 h-8 rounded-full ${avatarColor(s.fullName || '')} text-white text-xs font-bold flex items-center justify-center shrink-0`}>
                      {initials(s.fullName || '?')}
                    </div>
                    <span className="text-sm font-semibold text-[#059669] dark:text-[#34D399] hover:underline">
                      {s.fullName || '-'}
                    </span>
                  </div>
                ),
              },
              {
                header: 'Kelas',
                className: 'text-xs font-medium text-[#0F1F18] dark:text-[#EDF4F0]',
                render: (s) => getClassLabel(s),
              },
              {
                header: 'Data Mandiri',
                align: 'center',
                render: (s) =>
                  s.selfUpdateCompleted ? (
                    <span
                      className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400"
                      title={s.selfUpdateAt ? `Diisi pada: ${new Date(s.selfUpdateAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}` : 'Sudah mengisi data mandiri'}
                    >
                      <ClipboardCheck size={13} />
                      Sudah
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-orange-50 dark:bg-orange-900/20 text-orange-600 dark:text-orange-400">
                      <AlertCircle size={12} />
                      Belum
                    </span>
                  ),
              },
              {
                header: 'Status',
                render: (s) => <StatusBadge status={s.status} />,
              },
              {
                header: 'Aksi',
                align: 'center',
                render: (s) => (
                  <div className="flex items-center justify-center gap-1" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => navigate(`/dashboard/students/${s.id}`)}
                      className="h-9 w-9 inline-flex items-center justify-center rounded-lg hover:bg-[#F2F6F4] dark:hover:bg-[#182921] text-[#4A6156] hover:text-[#059669] transition-colors"
                      title="Lihat Detail"
                      aria-label="Lihat Detail Siswa"
                    >
                      <Eye size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePrintBukuInduk(s)}
                      className="h-9 w-9 inline-flex items-center justify-center rounded-lg hover:bg-[#F2F6F4] dark:hover:bg-[#182921] text-[#4A6156] hover:text-[#059669] transition-colors"
                      title="Cetak Buku Induk"
                      aria-label="Cetak Buku Induk"
                    >
                      <Printer size={15} />
                    </button>
                    {!isWaliKelasScope && (
                      <button
                        type="button"
                        onClick={() => { setStatusStudent(s); setUpdateStatusOpen(true); }}
                        className="h-9 w-9 inline-flex items-center justify-center rounded-lg hover:bg-[#F2F6F4] dark:hover:bg-[#182921] text-[#4A6156] hover:text-amber-600 transition-colors"
                        title="Ubah Status"
                        aria-label="Ubah Status Siswa"
                      >
                        <UserCog size={15} />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleEdit(s)}
                      className="h-9 w-9 inline-flex items-center justify-center rounded-lg hover:bg-[#F2F6F4] dark:hover:bg-[#182921] text-[#4A6156] hover:text-blue-600 transition-colors"
                      title="Edit"
                      aria-label="Edit Siswa"
                    >
                      <Edit2 size={15} />
                    </button>
                    {!isWaliKelasScope && (
                      <button
                        type="button"
                        onClick={() => handleDelete(s.id, s.fullName)}
                        disabled={!canManagePrivileged}
                        className={`h-9 w-9 inline-flex items-center justify-center rounded-lg transition-colors ${
                          canManagePrivileged
                            ? 'hover:bg-red-50 dark:hover:bg-red-950/30 text-[#4A6156] hover:text-red-600'
                            : 'text-gray-300 dark:text-gray-600 cursor-not-allowed opacity-50'
                        }`}
                        title={canManagePrivileged ? 'Hapus' : 'Khusus Admin / Pimpinan'}
                        aria-label="Hapus Siswa"
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                ),
              },
            ]}
            renderMobileCard={(s) => (
              <div className="flex items-start gap-3">
                <div className={`w-11 h-11 rounded-xl ${avatarColor(s.fullName || '')} text-white text-sm font-bold flex items-center justify-center shrink-0`}>
                  {initials(s.fullName || '?')}
                </div>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div>
                    <p className="text-sm font-semibold text-[#0F1F18] dark:text-[#EDF4F0] truncate">
                      {s.fullName || '-'}
                    </p>
                    <p className="text-xs text-[#4A6156] dark:text-[#9BB2A7] font-mono tabular-nums mt-0.5">
                      NIS {s.nis || '-'} • NISN {s.nisn && !s.nisn.startsWith('TEMP') ? s.nisn : '-'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#F2F6F4] dark:bg-[#182921] text-[#0F1F18] dark:text-[#EDF4F0] border border-[#DCE5E0] dark:border-[#273B31]">
                      {getClassLabel(s)}
                    </span>
                    <StatusBadge status={s.status} />
                    {s.selfUpdateCompleted ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400">
                        <ClipboardCheck size={12} /> Mandiri
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full bg-orange-50 dark:bg-orange-900/20 text-orange-600 dark:text-orange-400">
                        <AlertCircle size={12} /> Belum Mandiri
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )}
          />
        </>
      ) : !isWaliKelasScope ? (
        <ClassMajorView
          classes={classesList}
          teachers={teachers}
          students={students}
          loading={loading}
          onRefresh={fetchAll}
          apiClient={apiClient}
          isAdmin={canManagePrivileged}
          academicYearId={viewingPeriod?.academicYearId}
          semester={viewingPeriod?.semester}
          periodLabel={periodLabel}
          isReadOnly={isReadOnlyArchive}
          onOpenClassMapel={(classId) => {
            setInitialMapelClassId(classId);
            setIsClassMapelModalOpen(true);
          }}
          onViewDetails={(grade) => {
            setFilterClass(grade);
            handleTabChange('students');
          }}
        />
      ) : null}

      {/* Contextual Mobile FAB (+ Siswa) */}
      {!isWaliKelasScope && !isReadOnlyArchive && activeTab === 'students' && selectedStudentIds.length === 0 && (
        <button
          type="button"
          onClick={() => { setEditStudent(null); setAddStudentOpen(true); }}
          className="md:hidden fixed right-4 bottom-[86px] z-30 h-14 px-4 rounded-2xl bg-[#059669] hover:bg-[#047857] text-white shadow-lg shadow-emerald-900/25 flex items-center gap-2 font-semibold text-sm active:scale-95 transition-transform print:hidden"
          aria-label="Tambah Siswa"
        >
          <Plus size={18} /> Siswa
        </button>
      )}

      {/* Modals */}
      <PullNISModal isOpen={pullNISOpen} onClose={() => setPullNISOpen(false)}
        classes={activeClassesList} apiClient={apiClient} onSuccess={fetchAll} />
      <ImportExcelModal isOpen={importExcelOpen} onClose={() => setImportExcelOpen(false)}
        apiClient={apiClient} onSuccess={fetchAll} />
      <AddStudentModal isOpen={addStudentOpen} onClose={() => { setAddStudentOpen(false); setEditStudent(null); }}
        classes={activeClassesList} apiClient={apiClient} onSuccess={fetchAll} editStudent={editStudent} />
      <UpdateStatusModal isOpen={updateStatusOpen} onClose={() => { setUpdateStatusOpen(false); setStatusStudent(null); }}
        student={statusStudent} apiClient={apiClient} onSuccess={fetchAll} />
      <BulkPromotionModal isOpen={bulkPromotionOpen} onClose={() => { setBulkPromotionOpen(false); setSelectedStudentIds([]); }}
        selectedStudents={filtered.filter(s => selectedStudentIds.includes(s.id))} classes={activeClassesList}
        apiClient={apiClient} onSuccess={() => { fetchAll(); setSelectedStudentIds([]); }} />
      <ClassMapelModal
        isOpen={isClassMapelModalOpen}
        onClose={() => { setIsClassMapelModalOpen(false); setInitialMapelClassId(''); }}
        classes={activeClassesList}
        initialClassId={initialMapelClassId}
      />
      <PrintQRPortal
        isOpen={qrPrintOpen}
        onClose={() => setQrPrintOpen(false)}
        students={qrPrintStudents}
        onAccountsGenerated={() => setParentAccountsRefresh((n) => n + 1)}
      />
      <ParentAccountsModal
        isOpen={parentAccountsOpen}
        onClose={() => setParentAccountsOpen(false)}
        classes={activeClassesList}
        refreshSignal={parentAccountsRefresh}
        onOpenPrintQR={(targetStudents) => {
          setQrPrintStudents(targetStudents);
          setQrPrintOpen(true);
        }}
      />

      {/* Row / Card Action Sheet */}
      <ActionSheet
        isOpen={!!actionStudent}
        onClose={() => setActionStudent(null)}
        title={actionStudent?.fullName || 'Aksi Siswa'}
        subtitle={actionStudent ? `${getClassLabel(actionStudent)} • NIS ${actionStudent.nis || '-'}` : undefined}
        items={
          actionStudent
            ? [
                {
                  id: 'detail',
                  label: 'Lihat Detail Profil',
                  description: 'Buka biodata lengkap & riwayat siswa',
                  icon: <Eye size={18} />,
                  variant: 'primary',
                  onClick: () => navigate(`/dashboard/students/${actionStudent.id}`),
                },
                {
                  id: 'edit',
                  label: 'Edit Data Siswa',
                  description: isWaliKelasScope ? 'Perbarui biodata siswa kelas binaan' : 'Perbarui biodata atau penempatan kelas',
                  icon: <Edit2 size={18} />,
                  onClick: () => handleEdit(actionStudent),
                },
                ...(!isWaliKelasScope
                  ? [
                      {
                        id: 'status',
                        label: 'Ubah Status Siswa',
                        description: 'Aktif, Lulus, Pindah, atau Mutasi',
                        icon: <UserCog size={18} />,
                        onClick: () => {
                          setStatusStudent(actionStudent);
                          setUpdateStatusOpen(true);
                        },
                      },
                    ]
                  : []),
                {
                  id: 'buku-induk',
                  label: 'Cetak Buku Induk (PDF)',
                  description: 'Unduh lembar buku induk siswa',
                  icon: <Printer size={18} />,
                  onClick: () => handlePrintBukuInduk(actionStudent),
                },
                ...(!isWaliKelasScope
                  ? [
                      {
                        id: 'delete',
                        label: 'Hapus Siswa',
                        description: canManagePrivileged ? 'Hapus permanen data siswa ini' : 'Khusus Admin / Pimpinan',
                        icon: <Trash2 size={18} />,
                        variant: 'danger' as const,
                        disabled: !canManagePrivileged,
                        onClick: () => handleDelete(actionStudent.id, actionStudent.fullName),
                      },
                    ]
                  : []),
              ]
            : []
        }
      />

      {/* Confirm Delete Sheet */}
      <ConfirmSheet
        isOpen={!!deleteTarget}
        onClose={() => !deleting && setDeleteTarget(null)}
        onConfirm={confirmDeleteStudent}
        title="Hapus Data Siswa?"
        message={`Data siswa ${deleteTarget?.name || ''} beserta data terkait akan dihapus permanen. Lanjutkan?`}
        confirmLabel="Ya, Hapus Siswa"
        cancelLabel="Batal"
        variant="danger"
        isLoading={deleting}
      />

      {/* Floating Bulk Action Bar */}
      {!isWaliKelasScope && selectedStudentIds.length > 0 && activeTab === 'students' && (
        <div className="fixed bottom-[84px] md:bottom-6 left-1/2 -translate-x-1/2 bg-white dark:bg-[#121D18] shadow-xl border border-[#DCE5E0] dark:border-[#273B31] px-4 py-2.5 rounded-2xl md:rounded-full flex items-center gap-3 z-30 md:z-50 animate-in slide-in-from-bottom max-w-[calc(100vw-2rem)]">
          <div className="bg-[#D1FAE5] dark:bg-[#182921] text-[#059669] dark:text-[#34D399] font-bold w-9 h-9 rounded-full flex items-center justify-center text-sm tabular-nums shrink-0">
            {selectedStudentIds.length}
          </div>
          <span className="text-sm font-medium text-[#0F1F18] dark:text-[#EDF4F0] pr-1 hidden sm:inline whitespace-nowrap">
            Siswa Terpilih
          </span>
          <div className="w-px h-6 bg-[#DCE5E0] dark:bg-[#273B31] shrink-0" />
          <Button size="sm" onClick={() => setBulkPromotionOpen(true)} className="flex items-center gap-1.5 whitespace-nowrap">
            <ArrowUpRight size={14} /> Proses
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              const selected = students.filter(s => selectedStudentIds.includes(s.id) && s.nisn);
              setQrPrintStudents(selected);
              setQrPrintOpen(true);
            }}
            className="flex items-center gap-1.5 whitespace-nowrap"
          >
            <QrCode size={14} /> QR
          </Button>
          <button
            type="button"
            onClick={() => setSelectedStudentIds([])}
            className="h-9 w-9 inline-flex items-center justify-center hover:bg-[#F2F6F4] dark:hover:bg-[#182921] rounded-full transition-colors shrink-0"
            aria-label="Batalkan pilihan"
          >
            <X size={16} className="text-[#4A6156] dark:text-[#9BB2A7]" />
          </button>
        </div>
      )}
    </div>
  );
};
