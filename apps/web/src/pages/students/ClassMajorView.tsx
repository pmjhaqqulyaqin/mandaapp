import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Button } from '@mandaapp/ui/src/components/Button';
import { Input } from '@mandaapp/ui/src/components/Input';
import { Modal } from '@mandaapp/ui/src/components/Modal';
import {
  AlertTriangle,
  Archive,
  BookOpen,
  CalendarOff,
  Check,
  Copy,
  Edit2,
  HelpCircle,
  Layers,
  LayoutGrid,
  Loader2,
  Lock,
  Plus,
  Power,
  Save,
  Search,
  Settings2,
  ShieldAlert,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { ClassItem, ClassMastersResponse } from './types';
import { DataTableToolbar } from '../../components/DataTableToolbar';
import { ResponsiveDataView } from '../../components/mobile/ResponsiveDataView';
import { ActionSheet } from '../../components/mobile/ActionSheet';
import { ConfirmSheet } from '../../components/mobile/ConfirmSheet';
import { useAcademicPeriod } from '../../contexts/AcademicPeriodContext';
import { ClassMembersWorkspaceModal } from './ClassMembersWorkspaceModal';
import { NewStudentMappingTab } from './NewStudentMappingTab';
import { MasterTingkatJurusanTab } from './MasterTingkatJurusanTab';
import { toast } from 'sonner';

type SlotStatus = 'available' | 'conditional' | 'unavailable';
type ViewTab = 'rombel' | 'mapping' | 'master';
const DAY_SHORT: Record<number, string> = { 1: 'Se', 2: 'Se', 3: 'Ra', 4: 'Ka', 5: 'Ju', 6: 'Sa' };

interface Props {
  classes: ClassItem[];
  teachers: any[];
  students: any[];
  loading: boolean;
  onRefresh: () => void;
  apiClient: any;
  isAdmin?: boolean;
  onViewDetails?: (gradeOrClassName: string) => void;
  onOpenClassMapel?: (classId: string) => void;
  academicYearId?: string | null;
  semester?: string | null;
  periodLabel?: string;
  isReadOnly?: boolean;
}

const getGradeLevel = (name: string): string => {
  const n = (name || '').trim().toUpperCase();
  if (/^XII(\b|[-_\s.])/.test(n) || n === 'XII') return 'XII';
  if (/^XI(\b|[-_\s.])/.test(n) || n === 'XI') return 'XI';
  if (/^X(\b|[-_\s.])/.test(n) || n === 'X') return 'X';
  return name;
};

const isStudentCountableActive = (s: any): boolean => {
  const st = String(s.status || 'active').trim().toLowerCase();
  return st === 'active' || st === 'aktif';
};

const GRADE_COLORS: Record<string, string> = {
  X: 'from-blue-500 to-blue-600',
  XI: 'from-emerald-500 to-emerald-600',
  XII: 'from-amber-500 to-amber-600',
};

export const ClassMajorView: React.FC<Props> = ({
  classes,
  teachers,
  students,
  onRefresh,
  apiClient,
  isAdmin,
  onViewDetails,
  onOpenClassMapel,
  academicYearId: propAyId,
  semester: propSem,
  periodLabel: propPeriodLabel,
  isReadOnly: propReadOnly,
}) => {
  const { periods, viewingPeriod, isReadOnlyArchive } = useAcademicPeriod();
  const effectiveAyId = propAyId ?? viewingPeriod?.academicYearId ?? null;
  const effectiveSem = propSem ?? viewingPeriod?.semester ?? null;
  const effectivePeriodLabel =
    propPeriodLabel ||
    (viewingPeriod ? `TA ${viewingPeriod.tahunAjaran} • ${viewingPeriod.semesterLabel}` : 'Periode Aktif');
  const readOnly = propReadOnly ?? isReadOnlyArchive;

  const [subTab, setSubTab] = useState<ViewTab>('rombel');
  const [masters, setMasters] = useState<ClassMastersResponse>({
    tingkat: [],
    jurusan: [],
    defaultCapacity: 36,
    kurikulumOptions: ['Kurikulum Merdeka', 'K13'],
  });
  const [unassignedTotal, setUnassignedTotal] = useState<number>(0);

  // Filters on Tab 1
  const [searchQuery, setSearchQuery] = useState('');
  const [filterTingkat, setFilterTingkat] = useState<string>('');
  const [filterJurusan, setFilterJurusan] = useState<string>('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'inactive'>('active');

  // Add/Edit Rombel modal
  const [isClassModalOpen, setIsClassModalOpen] = useState(false);
  const [classForm, setClassForm] = useState({
    id: '',
    name: '',
    tingkatId: '',
    jurusanId: '',
    kapasitas: 36,
    kurikulum: 'Kurikulum Merdeka',
    homeroomTeacherId: '',
    isActiveInPeriod: true,
  });
  const [isEditingClass, setIsEditingClass] = useState(false);
  const [saving, setSaving] = useState(false);

  // Copy period structure modal
  const [copyModalOpen, setCopyModalOpen] = useState(false);
  const [copySourceSemId, setCopySourceSemId] = useState('');
  const [copyHomerooms, setCopyHomerooms] = useState(true);
  const [copyingPeriod, setCopyingPeriod] = useState(false);

  // Anggota Workspace Modal
  const [membersWorkspaceClass, setMembersWorkspaceClass] = useState<ClassItem | null>(null);

  // Waktu Kosong modal state
  const [waktuKosongClass, setWaktuKosongClass] = useState<ClassItem | null>(null);
  const [gridData, setGridData] = useState<Map<string, SlotStatus>>(new Map());
  const [gridLoading, setGridLoading] = useState(false);
  const [gridSaving, setGridSaving] = useState(false);
  const [gridDirty, setGridDirty] = useState(false);
  const [maxJam, setMaxJam] = useState(8);

  // Pembatasan modal state
  const [pembatasanClass, setPembatasanClass] = useState<ClassItem | null>(null);
  const [pembatasanForm, setPembatasanForm] = useState({
    lunchBreakStart: null as number | null,
    lunchBreakEnd: null as number | null,
    minLessonsPerDay: null as number | null,
    maxLessonsPerDay: null as number | null,
    numTeachingDays: null as number | null,
  });
  const [pembatasanSaving, setPembatasanSaving] = useState(false);

  // Action & Confirm Sheets
  const [actionClass, setActionClass] = useState<ClassItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const [deletingClass, setDeletingClass] = useState(false);
  const [confirmCloseGrid, setConfirmCloseGrid] = useState(false);

  const loadMasters = useCallback(() => {
    apiClient<ClassMastersResponse>('/classes/masters')
      .then((res) => {
        if (res) setMasters(res);
      })
      .catch(() => {});
  }, [apiClient]);

  const loadUnassignedSummary = useCallback(() => {
    const p = new URLSearchParams();
    if (effectiveAyId) p.set('academicYearId', effectiveAyId);
    if (effectiveSem) p.set('semester', effectiveSem);
    p.set('source', 'all');
    apiClient<any>(`/classes/unassigned-candidates?${p.toString()}`)
      .then((res) => {
        if (typeof res?.counts?.total === 'number') setUnassignedTotal(res.counts.total);
      })
      .catch(() => {});
  }, [apiClient, effectiveAyId, effectiveSem]);

  useEffect(() => {
    loadMasters();
  }, [loadMasters]);

  useEffect(() => {
    loadUnassignedSummary();
  }, [loadUnassignedSummary, classes]);

  useEffect(() => {
    apiClient<any[]>('/jurnal/time-slots')
      .then((ts) => {
        const allJams = ts.map((t: any) => t.jamKe);
        if (allJams.length > 0) setMaxJam(Math.max(...allJams));
      })
      .catch(() => {});
  }, [apiClient]);

  // Compute accurate counts (prefer backend period activeStudentCount, fallback to filtered active students)
  const getClassCount = useCallback(
    (cls: ClassItem) => {
      if (typeof cls.activeStudentCount === 'number') return cls.activeStudentCount;
      return students.filter((s) => s.classId === cls.id && isStudentCountableActive(s)).length;
    },
    [students]
  );

  const getClassCapacity = (cls: ClassItem) => cls.kapasitas ?? masters.defaultCapacity ?? 36;

  // Filtered classes list for Tab 1
  const filteredClasses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return classes.filter((cls) => {
      const tingkat = cls.tingkatKode || getGradeLevel(cls.name);
      if (filterTingkat && tingkat !== filterTingkat) return false;
      if (filterJurusan && cls.jurusanKode !== filterJurusan && cls.jurusanId !== filterJurusan) return false;
      const isAct = cls.isActiveInPeriod !== false;
      if (filterStatus === 'active' && !isAct) return false;
      if (filterStatus === 'inactive' && isAct) return false;
      if (q) {
        const hit =
          cls.name.toLowerCase().includes(q) ||
          String(cls.homeroomTeacherName || '').toLowerCase().includes(q) ||
          String(cls.jurusanNama || '').toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [classes, filterTingkat, filterJurusan, filterStatus, searchQuery]);

  // KPI metrics
  const kpiStats = useMemo(() => {
    const activeClasses = classes.filter((c) => c.isActiveInPeriod !== false);
    const totalMapped = activeClasses.reduce((sum, c) => sum + getClassCount(c), 0);
    const fullOrOverCount = activeClasses.filter((c) => getClassCount(c) >= getClassCapacity(c)).length;
    return {
      totalRombel: activeClasses.length,
      totalMapped,
      unassignedTotal,
      fullOrOverCount,
    };
  }, [classes, getClassCount, unassignedTotal]);

  // Grade summary cards
  const gradeCards = useMemo(() => {
    const gradeOrder = ['X', 'XI', 'XII'];
    const labels: Record<string, { title: string; fase: string }> = {
      X: { title: 'Kelas Sepuluh (X)', fase: 'Fase E • Umum' },
      XI: { title: 'Kelas Sebelas (XI)', fase: 'Fase F • Sistem Paket' },
      XII: { title: 'Kelas Dua Belas (XII)', fase: 'Fase F • Sistem Paket' },
    };

    return gradeOrder.map((code) => {
      const inGrade = classes.filter(
        (c) => (c.tingkatKode || getGradeLevel(c.name)) === code && c.isActiveInPeriod !== false
      );
      const studentTotal = inGrade.reduce((sum, c) => sum + getClassCount(c), 0);
      const capacityTotal = inGrade.reduce((sum, c) => sum + getClassCapacity(c), 0);
      const masterInfo = masters.tingkat.find((t) => t.kode === code);
      return {
        grade: code,
        title: masterInfo?.namaTingkat ? `${masterInfo.namaTingkat} (${code})` : labels[code].title,
        faseLabel: masterInfo ? `Fase ${masterInfo.fase}` : labels[code].fase,
        rombelCount: inGrade.length,
        studentTotal,
        capacityTotal,
      };
    });
  }, [classes, masters.tingkat, getClassCount]);

  // Handlers
  const openClassModal = (cls?: ClassItem) => {
    if (readOnly) {
      toast.error('Mode arsip hanya baca. Kembali ke periode aktif untuk menambah atau mengubah rombel.');
      return;
    }
    if (cls) {
      setIsEditingClass(true);
      const matchedTingkat =
        cls.tingkatId || masters.tingkat.find((t) => t.kode === (cls.tingkatKode || getGradeLevel(cls.name)))?.id || '';
      const matchedJurusan =
        cls.jurusanId || masters.jurusan.find((j) => j.kodeJurusan === 'UMUM')?.id || '';
      setClassForm({
        id: cls.id,
        name: cls.name,
        tingkatId: matchedTingkat,
        jurusanId: matchedJurusan,
        kapasitas: cls.kapasitas ?? masters.defaultCapacity ?? 36,
        kurikulum: cls.kurikulum || 'Kurikulum Merdeka',
        homeroomTeacherId: cls.homeroomTeacherId || '',
        isActiveInPeriod: cls.isActiveInPeriod !== false,
      });
    } else {
      setIsEditingClass(false);
      const defaultTingkat =
        (filterTingkat && masters.tingkat.find((t) => t.kode === filterTingkat)?.id) ||
        masters.tingkat[0]?.id ||
        '';
      const defaultJurusan = masters.jurusan.find((j) => j.kodeJurusan === 'UMUM')?.id || masters.jurusan[0]?.id || '';
      setClassForm({
        id: '',
        name: '',
        tingkatId: defaultTingkat,
        jurusanId: defaultJurusan,
        kapasitas: masters.defaultCapacity || 36,
        kurikulum: 'Kurikulum Merdeka',
        homeroomTeacherId: '',
        isActiveInPeriod: true,
      });
    }
    setIsClassModalOpen(true);
  };

  const submitClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    setSaving(true);
    const data: any = {
      name: classForm.name,
      tingkatId: classForm.tingkatId || null,
      jurusanId: classForm.jurusanId || null,
      kapasitas: Number(classForm.kapasitas) || 36,
      kurikulum: classForm.kurikulum || 'Kurikulum Merdeka',
      homeroomTeacherId: classForm.homeroomTeacherId || null,
      isActive: classForm.isActiveInPeriod,
      isActiveInPeriod: classForm.isActiveInPeriod,
      academicYearId: effectiveAyId || undefined,
      semester: effectiveSem || undefined,
    };
    try {
      if (isEditingClass) await apiClient(`/classes/${classForm.id}`, { method: 'PUT', data });
      else await apiClient('/classes', { method: 'POST', data });
      toast.success(isEditingClass ? 'Rombel berhasil diperbarui' : 'Rombel baru berhasil ditambahkan');
      window.dispatchEvent(new CustomEvent('mandaapp:roles-updated'));
      setIsClassModalOpen(false);
      onRefresh();
    } catch (err: any) {
      toast.error('Gagal: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const toggleClassPeriodActive = async (cls: ClassItem) => {
    if (readOnly) return;
    const nextState = cls.isActiveInPeriod === false;
    try {
      await apiClient(`/classes/${cls.id}`, {
        method: 'PUT',
        data: {
          isActive: nextState,
          isActiveInPeriod: nextState,
          academicYearId: effectiveAyId || undefined,
          semester: effectiveSem || undefined,
        },
      });
      toast.success(`Rombel "${cls.name}" ${nextState ? 'diaktifkan' : 'dinonaktifkan'} pada ${effectivePeriodLabel}.`);
      onRefresh();
    } catch (err: any) {
      toast.error(err.message || 'Gagal mengubah status rombel.');
    }
  };

  const deleteClass = (cls: ClassItem) => {
    if (readOnly) {
      toast.error('Mode arsip hanya baca.');
      return;
    }
    if (!isAdmin) {
      toast.error('Fitur hapus dinonaktifkan untuk role Anda.');
      return;
    }
    const count = getClassCount(cls);
    if (count > 0) {
      toast.error(`Tidak bisa hapus "${cls.name}" karena masih memiliki ${count} siswa aktif. Pindahkan siswa atau gunakan aksi Nonaktifkan.`);
      return;
    }
    setDeleteTarget({ id: cls.id, name: cls.name });
  };

  const confirmDeleteClass = async () => {
    if (!deleteTarget) return;
    setDeletingClass(true);
    try {
      await apiClient(`/classes/${deleteTarget.id}`, { method: 'DELETE' });
      toast.success(`Kelas "${deleteTarget.name}" dihapus`);
      window.dispatchEvent(new CustomEvent('mandaapp:roles-updated'));
      setDeleteTarget(null);
      onRefresh();
    } catch (err: any) {
      toast.error(err.message || 'Gagal menghapus rombel.');
    } finally {
      setDeletingClass(false);
    }
  };

  // Copy period structure handler
  const allSemesterOptions = useMemo(() => {
    const opts: Array<{ semesterId: string; academicYearId: string; semester: string; label: string }> = [];
    for (const ay of periods) {
      for (const s of ay.semesters || []) {
        if (s.academicYearId === effectiveAyId && s.semester === effectiveSem) continue;
        opts.push({
          semesterId: s.id,
          academicYearId: s.academicYearId,
          semester: s.semester,
          label: `TA ${ay.tahunAjaran} • ${s.label || s.semester}`,
        });
      }
    }
    return opts;
  }, [periods, effectiveAyId, effectiveSem]);

  const handleCopyPeriodStructure = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!copySourceSemId || !effectiveAyId || !effectiveSem) return;
    const src = allSemesterOptions.find((o) => o.semesterId === copySourceSemId);
    if (!src) return;

    setCopyingPeriod(true);
    try {
      const res = await apiClient<any>('/classes/copy-period', {
        method: 'POST',
        data: {
          sourceAcademicYearId: src.academicYearId,
          sourceSemester: src.semester,
          targetAcademicYearId: effectiveAyId,
          targetSemester: effectiveSem,
          copyHomerooms,
        },
      });
      toast.success(
        `Berhasil menyalin ${res?.copiedConfigs || 0} konfigurasi rombel & ${res?.copiedHomerooms || 0} wali kelas ke ${effectivePeriodLabel}.`
      );
      setCopyModalOpen(false);
      onRefresh();
      window.dispatchEvent(new CustomEvent('mandaapp:roles-updated'));
    } catch (err: any) {
      toast.error(err.message || 'Gagal menyalin struktur rombel.');
    } finally {
      setCopyingPeriod(false);
    }
  };

  // ═══ Waktu Kosong Handlers ═══════════════════════════════════════════════

  const openWaktuKosong = async (cls: ClassItem) => {
    setWaktuKosongClass(cls);
    setGridLoading(true);
    setGridDirty(false);
    try {
      const data = await apiClient<any[]>(`/classes/${cls.id}/slot-availability`);
      const map = new Map<string, SlotStatus>();
      for (const d of data) {
        map.set(`${d.dayOfWeek}-${d.jamKe}`, d.status as SlotStatus);
      }
      setGridData(map);
    } catch {
      setGridData(new Map());
    } finally {
      setGridLoading(false);
    }
  };

  const handleCellChange = (day: number, jam: number, status: SlotStatus) => {
    setGridData((prev) => {
      const next = new Map(prev);
      if (status === 'available') next.delete(`${day}-${jam}`);
      else next.set(`${day}-${jam}`, status);
      return next;
    });
    setGridDirty(true);
  };

  const handleBatchToggleDay = (day: number) => {
    setGridData((prev) => {
      const next = new Map(prev);
      const jams = Array.from({ length: maxJam }, (_, i) => i + 1);
      const statuses = jams.map((j) => next.get(`${day}-${j}`) || 'available');
      const allAvailable = statuses.every((s) => s === 'available');
      const newStatus: SlotStatus = allAvailable ? 'unavailable' : 'available';
      for (const jam of jams) {
        if (newStatus === 'available') next.delete(`${day}-${jam}`);
        else next.set(`${day}-${jam}`, newStatus);
      }
      return next;
    });
    setGridDirty(true);
  };

  const handleBatchToggleJam = (jam: number) => {
    setGridData((prev) => {
      const next = new Map(prev);
      const days = [1, 2, 3, 4, 5, 6];
      const statuses = days.map((d) => next.get(`${d}-${jam}`) || 'available');
      const allAvailable = statuses.every((s) => s === 'available');
      const newStatus: SlotStatus = allAvailable ? 'unavailable' : 'available';
      for (const day of days) {
        if (newStatus === 'available') next.delete(`${day}-${jam}`);
        else next.set(`${day}-${jam}`, newStatus);
      }
      return next;
    });
    setGridDirty(true);
  };

  const handleSetAll = () => {
    setGridData(new Map());
    setGridDirty(true);
  };

  const handleSaveAvailability = async () => {
    if (!waktuKosongClass) return;
    setGridSaving(true);
    try {
      const slots: { dayOfWeek: number; jamKe: number; status: string }[] = [];
      for (const [key, status] of gridData) {
        const [day, jam] = key.split('-').map(Number);
        slots.push({ dayOfWeek: day, jamKe: jam, status });
      }
      await apiClient(`/classes/${waktuKosongClass.id}/slot-availability/bulk`, {
        method: 'POST',
        data: { slots },
      });
      setGridDirty(false);
      toast.success('Waktu kosong disimpan');
    } catch (err: any) {
      toast.error(err.message || 'Gagal menyimpan');
    } finally {
      setGridSaving(false);
    }
  };

  // ═══ Pembatasan Handlers ═════════════════════════════════════════════════

  const openPembatasan = (cls: ClassItem) => {
    setPembatasanClass(cls);
    setPembatasanForm({
      lunchBreakStart: cls.lunchBreakStart ?? null,
      lunchBreakEnd: cls.lunchBreakEnd ?? null,
      minLessonsPerDay: cls.minLessonsPerDay ?? null,
      maxLessonsPerDay: cls.maxLessonsPerDay ?? null,
      numTeachingDays: cls.numTeachingDays ?? null,
    });
  };

  const handleSavePembatasan = async () => {
    if (!pembatasanClass) return;
    setPembatasanSaving(true);
    try {
      await apiClient(`/classes/${pembatasanClass.id}`, {
        method: 'PUT',
        data: pembatasanForm,
      });
      toast.success('Pembatasan disimpan');
      setPembatasanClass(null);
      onRefresh();
    } catch (err: any) {
      toast.error(err.message || 'Gagal menyimpan pembatasan');
    } finally {
      setPembatasanSaving(false);
    }
  };

  const days = [1, 2, 3, 4, 5, 6].map((d) => ({ key: d, shortLabel: DAY_SHORT[d] }));
  const jams = Array.from({ length: maxJam }, (_, i) => i + 1);

  return (
    <div className="space-y-5">
      {/* Top Action & Sub-Navigation Tabs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 hide-scrollbar">
          {[
            { id: 'rombel' as ViewTab, label: 'Rombel & Tingkat', icon: <LayoutGrid size={15} /> },
            {
              id: 'mapping' as ViewTab,
              label: 'Pemetaan Siswa Baru',
              badge: unassignedTotal > 0 ? unassignedTotal : undefined,
              icon: <UserPlus size={15} />,
            },
            { id: 'master' as ViewTab, label: 'Master Tingkat & Peminatan', icon: <Layers size={15} /> },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 whitespace-nowrap transition-all ${
                subTab === t.id
                  ? 'bg-[#059669] text-white shadow-xs'
                  : 'bg-white dark:bg-[#121D18] text-[#4A6156] dark:text-[#9BB2A7] border border-[#DCE5E0] dark:border-[#273B31] hover:border-[#059669]/50'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
              {t.badge !== undefined && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold tabular-nums ${
                    subTab === t.id
                      ? 'bg-white/20 text-white'
                      : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                  }`}
                >
                  {t.badge}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={readOnly || allSemesterOptions.length === 0}
            onClick={() => {
              setCopySourceSemId(allSemesterOptions[0]?.semesterId || '');
              setCopyModalOpen(true);
            }}
            className="flex items-center gap-1.5"
          >
            <Copy size={14} /> Salin Struktur
          </Button>
          <Button
            size="sm"
            disabled={readOnly}
            onClick={() => openClassModal()}
            className="flex items-center gap-1.5"
          >
            <Plus size={15} /> Tambah Rombel
          </Button>
        </div>
      </div>

      {subTab === 'rombel' && (
        <div className="space-y-5">
          {/* 4 KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            <div className="bg-white dark:bg-[#121D18] rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#4A6156] dark:text-[#9BB2A7]">
                Rombel Aktif
              </p>
              <p className="text-xl font-extrabold text-[#0F1F18] dark:text-[#EDF4F0] tabular-nums mt-0.5">
                {kpiStats.totalRombel}
              </p>
              <p className="text-[11px] text-[#4A6156] dark:text-[#9BB2A7] mt-0.5 truncate">{effectivePeriodLabel}</p>
            </div>

            <div className="bg-white dark:bg-[#121D18] rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#4A6156] dark:text-[#9BB2A7]">
                Siswa Terpetakan
              </p>
              <p className="text-xl font-extrabold text-[#059669] dark:text-[#34D399] tabular-nums mt-0.5">
                {kpiStats.totalMapped}
              </p>
              <p className="text-[11px] text-[#4A6156] dark:text-[#9BB2A7] mt-0.5">Aktif dalam rombel</p>
            </div>

            <button
              type="button"
              onClick={() => setSubTab('mapping')}
              className={`text-left rounded-2xl border p-3.5 transition-all ${
                kpiStats.unassignedTotal > 0
                  ? 'bg-amber-50/70 dark:bg-amber-950/20 border-amber-300 dark:border-amber-800/60 hover:border-amber-500'
                  : 'bg-white dark:bg-[#121D18] border-[#DCE5E0] dark:border-[#273B31]'
              }`}
            >
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#4A6156] dark:text-[#9BB2A7]">
                Belum Dapat Rombel
              </p>
              <p className="text-xl font-extrabold text-amber-600 dark:text-amber-400 tabular-nums mt-0.5">
                {kpiStats.unassignedTotal}
              </p>
              <p className="text-[11px] text-amber-700 dark:text-amber-300 font-semibold mt-0.5">
                {kpiStats.unassignedTotal > 0 ? 'Klik untuk petakan PPDB / NIS →' : 'Semua sudah terpetakan'}
              </p>
            </button>

            <div className="bg-white dark:bg-[#121D18] rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#4A6156] dark:text-[#9BB2A7]">
                Rombel Kapasitas Penuh
              </p>
              <p className="text-xl font-extrabold text-[#0F1F18] dark:text-[#EDF4F0] tabular-nums mt-0.5">
                {kpiStats.fullOrOverCount}
              </p>
              <p className="text-[11px] text-[#4A6156] dark:text-[#9BB2A7] mt-0.5">
                Batas keras {masters.defaultCapacity}/rombel
              </p>
            </div>
          </div>

          {/* Clickable Grade Cards (X, XI, XII) */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="w-1 h-5 bg-[#059669] rounded-full" />
                <h2 className="text-base font-bold text-[#0F1F18] dark:text-[#EDF4F0]">
                  Ringkasan Tingkat &amp; Fase Kurikulum
                </h2>
              </div>
              {filterTingkat && (
                <button
                  type="button"
                  onClick={() => setFilterTingkat('')}
                  className="text-xs font-semibold text-[#059669] dark:text-[#34D399] hover:underline"
                >
                  Tampilkan Semua Tingkat
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {gradeCards.map((card) => {
                const gradientClass = GRADE_COLORS[card.grade] || 'from-emerald-500 to-emerald-600';
                const isSelected = filterTingkat === card.grade;
                return (
                  <div
                    key={card.grade}
                    onClick={() => setFilterTingkat(isSelected ? '' : card.grade)}
                    className={`cursor-pointer bg-white dark:bg-[#121D18] rounded-2xl border p-4 transition-all duration-200 ${
                      isSelected
                        ? 'border-[#059669] ring-2 ring-[#059669]/20 shadow-sm'
                        : 'border-[#DCE5E0] dark:border-[#273B31] hover:border-[#059669]/50 hover:shadow-sm'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div
                        className={`inline-flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-br ${gradientClass} text-white font-extrabold text-sm`}
                      >
                        {card.grade}
                      </div>
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#F2F6F4] dark:bg-[#182921] text-[#059669] dark:text-[#34D399]">
                        {card.faseLabel}
                      </span>
                    </div>
                    <h3 className="font-bold text-[#0F1F18] dark:text-[#EDF4F0] text-sm mt-2.5">
                      {card.title}
                    </h3>
                    <p className="text-xs text-[#4A6156] dark:text-[#9BB2A7] mt-1 tabular-nums">
                      {card.studentTotal} dari {card.capacityTotal} kursi terisi
                    </p>
                    <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-[#DCE5E0] dark:border-[#273B31]">
                      <span className="text-xs font-bold text-[#059669] dark:text-[#34D399] uppercase tracking-wider tabular-nums">
                        {card.rombelCount} Rombel
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onViewDetails?.(card.grade);
                        }}
                        className="min-h-[34px] px-2.5 rounded-lg text-xs text-[#059669] dark:text-[#34D399] font-semibold hover:bg-[#D1FAE5]/40 dark:hover:bg-[#182921] transition-colors"
                      >
                        Lihat Siswa →
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Filter & Search Bar + Export Toolbar */}
          <div className="space-y-3">
            <div className="bg-white dark:bg-[#121D18] rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] p-3.5 shadow-sm space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                <div className="sm:col-span-5 relative">
                  <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#4A6156]" />
                  <input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari nama rombel, peminatan, atau wali kelas..."
                    className="w-full min-h-[42px] pl-9 pr-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-sm text-[#0F1F18] dark:text-[#EDF4F0] outline-none focus:border-[#059669]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <select
                    value={filterTingkat}
                    onChange={(e) => setFilterTingkat(e.target.value)}
                    className="w-full min-h-[42px] rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] px-3 text-xs font-semibold text-[#0F1F18] dark:text-[#EDF4F0]"
                  >
                    <option value="">Semua Tingkat</option>
                    {masters.tingkat.map((t) => (
                      <option key={t.id} value={t.kode}>
                        Tingkat {t.kode} (Fase {t.fase})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <select
                    value={filterJurusan}
                    onChange={(e) => setFilterJurusan(e.target.value)}
                    className="w-full min-h-[42px] rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] px-3 text-xs font-semibold text-[#0F1F18] dark:text-[#EDF4F0]"
                  >
                    <option value="">Semua Peminatan</option>
                    {masters.jurusan.map((j) => (
                      <option key={j.id} value={j.kodeJurusan}>
                        {j.kodeJurusan} — {j.namaJurusan}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <select
                    value={filterStatus}
                    onChange={(e) => setFilterStatus(e.target.value as any)}
                    className="w-full min-h-[42px] rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] px-3 text-xs font-semibold text-[#0F1F18] dark:text-[#EDF4F0]"
                  >
                    <option value="active">Aktif Periode Ini</option>
                    <option value="all">Semua Status</option>
                    <option value="inactive">Nonaktif / Arsip</option>
                  </select>
                </div>
              </div>

              <DataTableToolbar
                data={filteredClasses.map((cls) => ({
                  ...cls,
                  studentCount: getClassCount(cls),
                  kapasitasLabel: `${getClassCount(cls)}/${getClassCapacity(cls)}`,
                  gradeLevel: cls.tingkatKode || getGradeLevel(cls.name),
                  peminatanLabel: cls.jurusanNama || '-',
                }))}
                columns={[
                  { header: 'Nama Rombel', key: 'name' },
                  { header: 'Tingkat', key: 'gradeLevel' },
                  { header: 'Peminatan', key: 'peminatanLabel' },
                  { header: 'Wali Kelas', key: 'homeroomTeacherName', transform: (v) => v || '-' },
                  { header: 'Okupansi', key: 'kapasitasLabel' },
                ]}
                fileName={`Daftar_Rombel_${effectivePeriodLabel.replace(/\s+/g, '_')}`}
                title="Daftar Rombongan Belajar"
                entriesPerPage={filteredClasses.length}
                onEntriesPerPageChange={() => {}}
                totalEntries={filteredClasses.length}
              />
            </div>

            <ResponsiveDataView
              data={filteredClasses}
              keyExtractor={(cls) => cls.id}
              onOpenActions={(cls) => setActionClass(cls)}
              itemLabel="rombel"
              emptyState={
                <div className="py-8 text-center text-sm text-[#4A6156] dark:text-[#9BB2A7]">
                  Tidak ada rombel yang sesuai filter pada {effectivePeriodLabel}.
                </div>
              }
              columns={[
                {
                  header: 'No',
                  className: 'w-12 font-mono text-xs text-[#4A6156] dark:text-[#9BB2A7] tabular-nums',
                  render: (_cls, idx) => idx + 1,
                },
                {
                  header: 'Rombel & Tingkat',
                  render: (cls) => {
                    const grade = cls.tingkatKode || getGradeLevel(cls.name);
                    const fase = cls.fase || (grade === 'X' ? 'E' : grade === 'XI' || grade === 'XII' ? 'F' : '-');
                    return (
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setMembersWorkspaceClass(cls)}
                            className="font-bold text-[#059669] dark:text-[#34D399] hover:underline text-left"
                          >
                            {cls.name}
                          </button>
                          {cls.isActiveInPeriod === false && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-gray-200 dark:bg-gray-800 text-gray-600 dark:text-gray-400">
                              Nonaktif
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] text-[#4A6156] dark:text-[#9BB2A7]">
                          <span className="font-semibold">Tingkat {grade}</span>
                          <span>•</span>
                          <span>Fase {fase}</span>
                          {cls.jurusanNama && (
                            <>
                              <span>•</span>
                              <span>{cls.jurusanKode}</span>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  },
                },
                {
                  header: 'Wali Kelas',
                  className: 'text-xs text-[#0F1F18] dark:text-[#EDF4F0]',
                  render: (cls) => cls.homeroomTeacherName || <span className="text-[#4A6156] italic">Belum ditetapkan</span>,
                },
                {
                  header: 'Kuota & Okupansi',
                  render: (cls) => {
                    const count = getClassCount(cls);
                    const cap = getClassCapacity(cls);
                    const pct = Math.min(100, Math.round((count / Math.max(1, cap)) * 100));
                    const isFull = count >= cap;
                    const barColor = isFull ? 'bg-rose-500' : pct >= 85 ? 'bg-amber-500' : 'bg-[#059669]';
                    return (
                      <div className="min-w-[170px] space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                          <span className={`font-bold ${isFull ? 'text-rose-600 dark:text-rose-400' : 'text-[#0F1F18] dark:text-[#EDF4F0]'}`}>
                            {count} / {cap} Siswa
                          </span>
                          {(cls.maleCount !== undefined || cls.femaleCount !== undefined) && (
                            <span className="text-[11px] text-[#4A6156] dark:text-[#9BB2A7]">
                              {cls.maleCount || 0}L • {cls.femaleCount || 0}P
                            </span>
                          )}
                        </div>
                        <div className="w-full bg-[#F2F6F4] dark:bg-[#182921] rounded-full h-2 overflow-hidden">
                          <div className={`${barColor} h-2 rounded-full transition-all duration-300`} style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  },
                },
                {
                  header: 'Aksi',
                  align: 'right',
                  render: (cls) => (
                    <div className="flex justify-end items-center gap-1" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => setMembersWorkspaceClass(cls)}
                        className="h-9 px-2.5 inline-flex items-center gap-1.5 rounded-lg bg-[#EAF4EF] dark:bg-[#182921] text-[#059669] dark:text-[#34D399] hover:bg-[#D1FAE5] text-xs font-bold transition-colors"
                        title="Kelola Anggota Rombel"
                      >
                        <Users size={14} /> Anggota
                      </button>
                      <button
                        type="button"
                        disabled={readOnly}
                        onClick={() => openClassModal(cls)}
                        className="h-9 w-9 inline-flex items-center justify-center rounded-lg hover:bg-blue-50 dark:hover:bg-blue-950/30 text-[#4A6156] hover:text-blue-600 transition-colors disabled:opacity-40"
                        title="Edit Rombel & Kapasitas"
                      >
                        <Edit2 size={15} />
                      </button>
                      {onOpenClassMapel && (
                        <button
                          type="button"
                          onClick={() => onOpenClassMapel(cls.id)}
                          className="h-9 w-9 inline-flex items-center justify-center rounded-lg hover:bg-emerald-50 dark:hover:bg-emerald-950/30 text-[#4A6156] hover:text-[#059669] transition-colors"
                          title="Atur Mapel Buku Induk"
                        >
                          <BookOpen size={15} />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openWaktuKosong(cls)}
                        className="h-9 w-9 inline-flex items-center justify-center rounded-lg hover:bg-amber-50 dark:hover:bg-amber-950/30 text-[#4A6156] hover:text-amber-600 transition-colors"
                        title="Waktu Kosong"
                      >
                        <CalendarOff size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => openPembatasan(cls)}
                        className="h-9 w-9 inline-flex items-center justify-center rounded-lg hover:bg-violet-50 dark:hover:bg-violet-950/30 text-[#4A6156] hover:text-violet-600 transition-colors"
                        title="Pembatasan Jadwal"
                      >
                        <ShieldAlert size={15} />
                      </button>
                      <button
                        type="button"
                        disabled={!isAdmin || readOnly}
                        onClick={() => deleteClass(cls)}
                        className={`h-9 w-9 inline-flex items-center justify-center rounded-lg transition-colors ${
                          isAdmin && !readOnly
                            ? 'hover:bg-red-50 dark:hover:bg-red-950/30 text-[#4A6156] hover:text-red-600'
                            : 'text-gray-300 dark:text-gray-600 cursor-not-allowed opacity-50'
                        }`}
                        title={isAdmin ? 'Hapus Rombel' : 'Akses Ditolak'}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  ),
                },
              ]}
              renderMobileCard={(cls) => {
                const count = getClassCount(cls);
                const cap = getClassCapacity(cls);
                const pct = Math.min(100, Math.round((count / Math.max(1, cap)) * 100));
                const isFull = count >= cap;
                const grade = cls.tingkatKode || getGradeLevel(cls.name);
                const fase = cls.fase || (grade === 'X' ? 'E' : grade === 'XI' || grade === 'XII' ? 'F' : '-');
                return (
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="text-sm font-bold text-[#0F1F18] dark:text-[#EDF4F0]">{cls.name}</p>
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-[#F2F6F4] dark:bg-[#182921] text-[#059669] dark:text-[#34D399]">
                            {grade} • Fase {fase}
                          </span>
                        </div>
                        <p className="text-xs text-[#4A6156] dark:text-[#9BB2A7] mt-0.5 truncate">
                          Wali: {cls.homeroomTeacherName || 'Belum ditetapkan'}
                        </p>
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-bold tabular-nums shrink-0 ${
                          isFull
                            ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                            : 'bg-[#D1FAE5] dark:bg-[#182921] text-[#065F46] dark:text-[#A7F3D0]'
                        }`}
                      >
                        {count}/{cap}
                      </span>
                    </div>

                    <div className="w-full bg-[#F2F6F4] dark:bg-[#182921] rounded-full h-1.5 overflow-hidden">
                      <div
                        className={`${isFull ? 'bg-rose-500' : 'bg-[#059669]'} h-1.5 rounded-full transition-all duration-300`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="text-[11px] text-[#4A6156] dark:text-[#9BB2A7]">
                        {cls.jurusanNama || 'Sistem Paket'} • {cls.maleCount || 0}L / {cls.femaleCount || 0}P
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setMembersWorkspaceClass(cls);
                        }}
                        className="min-h-[36px] px-3 rounded-lg bg-[#EAF4EF] dark:bg-[#182921] text-[#059669] dark:text-[#34D399] text-xs font-bold inline-flex items-center gap-1"
                      >
                        <Users size={13} /> Kelola Anggota
                      </button>
                    </div>
                  </div>
                );
              }}
            />
          </div>
        </div>
      )}

      {subTab === 'mapping' && (
        <NewStudentMappingTab
          classes={classes}
          academicYearId={effectiveAyId}
          semester={effectiveSem}
          periodLabel={effectivePeriodLabel}
          isReadOnly={readOnly}
          apiClient={apiClient}
          onRefreshAll={() => {
            onRefresh();
            loadUnassignedSummary();
          }}
          onCountsUpdated={setUnassignedTotal}
        />
      )}

      {subTab === 'master' && (
        <MasterTingkatJurusanTab
          tingkatList={masters.tingkat}
          jurusanList={masters.jurusan}
          defaultCapacity={masters.defaultCapacity || 36}
          isReadOnly={readOnly}
          isAdmin={isAdmin}
          apiClient={apiClient}
          onRefreshMasters={() => {
            loadMasters();
            onRefresh();
          }}
        />
      )}

      {/* Workspace Anggota Rombel */}
      <ClassMembersWorkspaceModal
        isOpen={!!membersWorkspaceClass}
        onClose={() => setMembersWorkspaceClass(null)}
        targetClass={membersWorkspaceClass}
        allClasses={classes}
        academicYearId={effectiveAyId}
        semester={effectiveSem}
        periodLabel={effectivePeriodLabel}
        isReadOnly={readOnly}
        apiClient={apiClient}
        onUpdated={() => {
          onRefresh();
          loadUnassignedSummary();
        }}
      />

      {/* Action Sheet */}
      <ActionSheet
        isOpen={!!actionClass}
        onClose={() => setActionClass(null)}
        title={actionClass?.name || 'Aksi Rombel'}
        subtitle={
          actionClass
            ? `Wali: ${actionClass.homeroomTeacherName || '-'} • ${getClassCount(actionClass)}/${getClassCapacity(actionClass)} siswa`
            : undefined
        }
        items={
          actionClass
            ? [
                {
                  id: 'members',
                  label: 'Kelola Anggota Rombel',
                  description: 'Tambah siswa, PPDB Diterima, atau pindah kelas tengah semester',
                  icon: <Users size={18} />,
                  variant: 'primary',
                  onClick: () => setMembersWorkspaceClass(actionClass),
                },
                {
                  id: 'edit',
                  label: 'Edit Rombel, Kapasitas & Wali Kelas',
                  description: 'Ubah nama rombel, tingkat/peminatan, kuota maks, atau wali kelas',
                  icon: <Edit2 size={18} />,
                  disabled: readOnly,
                  onClick: () => openClassModal(actionClass),
                },
                ...(onOpenClassMapel
                  ? [
                      {
                        id: 'mapel',
                        label: 'Atur Mapel Buku Induk',
                        description: 'Sesuaikan daftar mata pelajaran paket rombel ini',
                        icon: <BookOpen size={18} />,
                        onClick: () => onOpenClassMapel(actionClass.id),
                      },
                    ]
                  : []),
                {
                  id: 'waktu-kosong',
                  label: 'Atur Waktu Kosong',
                  description: 'Kelola slot jadwal tersedia untuk kelas ini',
                  icon: <CalendarOff size={18} />,
                  onClick: () => openWaktuKosong(actionClass),
                },
                {
                  id: 'pembatasan',
                  label: 'Atur Pembatasan Jadwal',
                  description: 'Jam istirahat siang & beban pelajaran harian',
                  icon: <ShieldAlert size={18} />,
                  onClick: () => openPembatasan(actionClass),
                },
                {
                  id: 'toggle-active',
                  label: actionClass.isActiveInPeriod === false ? 'Aktifkan Rombel di Periode Ini' : 'Nonaktifkan / Arsipkan Rombel',
                  description: 'Tampilkan atau sembunyikan rombel tanpa menghapus riwayat',
                  icon: <Power size={18} />,
                  disabled: readOnly,
                  onClick: () => toggleClassPeriodActive(actionClass),
                },
                {
                  id: 'delete',
                  label: 'Hapus Permanen Rombel',
                  description: isAdmin ? 'Hanya jika rombel belum memiliki histori transaksi' : 'Khusus Administrator',
                  icon: <Trash2 size={18} />,
                  variant: 'danger',
                  disabled: !isAdmin || readOnly,
                  onClick: () => deleteClass(actionClass),
                },
              ]
            : []
        }
      />

      {/* Confirm Delete Class */}
      <ConfirmSheet
        isOpen={!!deleteTarget}
        onClose={() => !deletingClass && setDeleteTarget(null)}
        onConfirm={confirmDeleteClass}
        title="Hapus Kelas?"
        message={`Rombel "${deleteTarget?.name || ''}" akan dihapus permanen. Jika sudah memiliki riwayat nilai/absensi/jurnal, penghapusan akan diblokir demi keamanan arsip.`}
        confirmLabel="Ya, Hapus Rombel"
        cancelLabel="Batal"
        variant="danger"
        isLoading={deletingClass}
      />

      {/* Confirm Unsaved Waktu Kosong */}
      <ConfirmSheet
        isOpen={confirmCloseGrid}
        onClose={() => setConfirmCloseGrid(false)}
        onConfirm={() => {
          setConfirmCloseGrid(false);
          setGridDirty(false);
          setWaktuKosongClass(null);
        }}
        title="Tutup Tanpa Menyimpan?"
        message="Perubahan waktu kosong belum disimpan. Yakin ingin menutup tanpa menyimpan?"
        confirmLabel="Ya, Tutup"
        cancelLabel="Kembali Edit"
        variant="warning"
      />

      {/* Add / Edit Rombel Modal */}
      <Modal
        isOpen={isClassModalOpen}
        onClose={() => setIsClassModalOpen(false)}
        title={isEditingClass ? 'Edit Rombel & Pengaturan Kuota' : 'Tambah Rombel Baru'}
      >
        <form onSubmit={submitClass} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-[#0F1F18] dark:text-[#EDF4F0]">Nama Rombel *</label>
            <Input
              required
              placeholder="Contoh: X-1, XI IPA 1, XII IPS 2"
              value={classForm.name}
              onChange={(e) => setClassForm({ ...classForm, name: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-[#0F1F18] dark:text-[#EDF4F0]">Tingkat &amp; Fase *</label>
              <select
                required
                className="w-full min-h-[44px] sm:min-h-[40px] rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] px-3 text-sm text-[#0F1F18] dark:text-[#EDF4F0]"
                value={classForm.tingkatId}
                onChange={(e) => setClassForm({ ...classForm, tingkatId: e.target.value })}
              >
                <option value="">-- Pilih Tingkat --</option>
                {masters.tingkat.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.kode} ({t.namaTingkat} • Fase {t.fase})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-[#0F1F18] dark:text-[#EDF4F0]">Peminatan / Paket</label>
              <select
                className="w-full min-h-[44px] sm:min-h-[40px] rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] px-3 text-sm text-[#0F1F18] dark:text-[#EDF4F0]"
                value={classForm.jurusanId}
                onChange={(e) => setClassForm({ ...classForm, jurusanId: e.target.value })}
              >
                <option value="">-- Umum / Sesuai Tingkat --</option>
                {masters.jurusan.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.kodeJurusan} — {j.namaJurusan}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-[#0F1F18] dark:text-[#EDF4F0] flex items-center gap-1.5">
                <Lock size={13} className="text-[#059669]" /> Kapasitas Maks (Blokir Keras) *
              </label>
              <Input
                type="number"
                min={1}
                max={60}
                required
                value={classForm.kapasitas}
                onChange={(e) => setClassForm({ ...classForm, kapasitas: Number(e.target.value) || 36 })}
              />
              <p className="text-[11px] text-[#4A6156] dark:text-[#9BB2A7]">
                Standar Permendikbudristek 47/2023: maks. 36 siswa MA.
              </p>
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-[#0F1F18] dark:text-[#EDF4F0]">Kurikulum (Sistem Paket)</label>
              <select
                className="w-full min-h-[44px] sm:min-h-[40px] rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] px-3 text-sm text-[#0F1F18] dark:text-[#EDF4F0]"
                value={classForm.kurikulum}
                onChange={(e) => setClassForm({ ...classForm, kurikulum: e.target.value })}
              >
                <option value="Kurikulum Merdeka">Kurikulum Merdeka</option>
                <option value="K13">Kurikulum 2013 (K13)</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium text-[#0F1F18] dark:text-[#EDF4F0]">
              Wali Kelas ({effectivePeriodLabel})
            </label>
            <select
              className="w-full min-h-[44px] sm:min-h-[40px] rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] px-3 text-base md:text-sm text-[#0F1F18] dark:text-[#EDF4F0] outline-none focus:border-[#059669]"
              value={classForm.homeroomTeacherId}
              onChange={(e) => setClassForm({ ...classForm, homeroomTeacherId: e.target.value })}
            >
              <option value="">-- Kosongkan --</option>
              {teachers.map((t) => {
                const tugas: string[] = Array.isArray(t.tugasTambahan) ? t.tugasTambahan : [];
                const isKamad = t.type === 'Kepala Madrasah';
                const hasExcl = isKamad || tugas.some((s) => ['kepala_madrasah', 'wakil_kepala', 'kepala_unit'].includes(s));
                const manualCount = tugas.filter((s) => s !== 'wali_kelas').length;
                const isCurrent = t.id === classForm.homeroomTeacherId;
                const blockedReason = !isCurrent
                  ? hasExcl
                    ? ' (Tidak dapat rangkap)'
                    : manualCount >= 3
                    ? ' (Maks 3 tugas tambahan)'
                    : ''
                  : '';
                return (
                  <option key={t.id} value={t.id} disabled={Boolean(blockedReason)}>
                    {t.name}
                    {blockedReason}
                  </option>
                );
              })}
            </select>
          </div>

          <label className="flex items-center gap-2.5 p-3 rounded-xl bg-[#F2F6F4] dark:bg-[#0A110E] cursor-pointer text-xs font-semibold text-[#0F1F18] dark:text-[#EDF4F0]">
            <input
              type="checkbox"
              checked={classForm.isActiveInPeriod}
              onChange={(e) => setClassForm({ ...classForm, isActiveInPeriod: e.target.checked })}
              className="w-4 h-4 accent-[#059669]"
            />
            Rombel aktif dibuka pada periode {effectivePeriodLabel}
          </label>

          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-4 border-t border-[#DCE5E0] dark:border-[#273B31]">
            <Button type="button" variant="ghost" onClick={() => setIsClassModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Menyimpan...' : 'Simpan Rombel'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Salin Struktur Rombel Modal */}
      <Modal
        isOpen={copyModalOpen}
        onClose={() => setCopyModalOpen(false)}
        title="Salin Struktur Rombel dari Periode Lain"
      >
        <form onSubmit={handleCopyPeriodStructure} className="space-y-4">
          <div className="p-3 rounded-xl bg-[#EAF4EF] dark:bg-[#14231C] border border-emerald-200 dark:border-emerald-900/50 text-xs text-[#335144] dark:text-[#A3C0B2]">
            Menyalin status keaktifan rombel, kapasitas, kurikulum, dan (opsional) penugasan wali kelas dari periode sebelumnya ke{' '}
            <strong>{effectivePeriodLabel}</strong> tanpa menyalin ulang siswa yang sudah lulus.
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#0F1F18] dark:text-[#EDF4F0]">Pilih Periode Sumber *</label>
            <select
              required
              value={copySourceSemId}
              onChange={(e) => setCopySourceSemId(e.target.value)}
              className="w-full min-h-[44px] sm:min-h-[40px] rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] px-3 text-sm"
            >
              {allSemesterOptions.map((o) => (
                <option key={o.semesterId} value={o.semesterId}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>

          <label className="flex items-center gap-2.5 p-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] cursor-pointer text-xs font-semibold text-[#0F1F18] dark:text-[#EDF4F0]">
            <input
              type="checkbox"
              checked={copyHomerooms}
              onChange={(e) => setCopyHomerooms(e.target.checked)}
              className="w-4 h-4 accent-[#059669]"
            />
            Sertakan penugasan Wali Kelas dari periode sumber
          </label>

          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-3 border-t border-[#DCE5E0] dark:border-[#273B31]">
            <Button type="button" variant="ghost" onClick={() => setCopyModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" disabled={copyingPeriod || !copySourceSemId}>
              {copyingPeriod ? 'Menyalin...' : 'Salin Struktur Rombel'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* ═══ Modal: Waktu Kosong Kelas ═══════════════════════════════════════ */}
      {waktuKosongClass && (
        <div className="mp-mobile-overlay-center fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-[#121D18] rounded-t-3xl sm:rounded-2xl w-full max-w-2xl shadow-xl overflow-hidden border border-[#DCE5E0] dark:border-[#273B31] max-h-[90vh] flex flex-col">
            <div className="flex justify-between items-center p-4 md:p-5 border-b border-[#DCE5E0] dark:border-[#273B31]">
              <div>
                <h3 className="text-base font-bold text-[#0F1F18] dark:text-[#EDF4F0] flex items-center gap-2">
                  <CalendarOff size={18} className="text-amber-500" />
                  Waktu Kosong — {waktuKosongClass.name}
                </h3>
                <p className="text-xs text-[#4A6156] dark:text-[#9BB2A7] mt-0.5">
                  Atur slot waktu yang tersedia untuk kelas ini. Klik sel untuk toggle status.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (gridDirty) {
                    setConfirmCloseGrid(true);
                    return;
                  }
                  setWaktuKosongClass(null);
                }}
                className="h-10 w-10 inline-flex items-center justify-center rounded-xl text-[#4A6156] hover:bg-[#F2F6F4] dark:hover:bg-[#182921]"
                aria-label="Tutup"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-4 md:p-5 space-y-4 overflow-y-auto flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={handleSetAll}
                  className="min-h-[40px] px-3.5 py-2 text-xs font-semibold rounded-xl border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10 hover:bg-emerald-100 dark:hover:bg-emerald-500/20 transition-all"
                >
                  <Check size={14} className="inline mr-1" /> Set Semua
                </button>
                <button
                  type="button"
                  onClick={handleSaveAvailability}
                  disabled={gridSaving || !gridDirty}
                  className="flex items-center gap-1.5 min-h-[40px] px-4 py-2 text-xs font-semibold rounded-xl bg-[#059669] text-white hover:bg-[#047857] active:scale-95 disabled:opacity-40 transition-all"
                >
                  {gridSaving ? (
                    <>
                      <Loader2 size={14} className="animate-spin inline" /> Menyimpan...
                    </>
                  ) : (
                    <>
                      <Save size={14} className="inline" /> Simpan
                    </>
                  )}
                </button>
                {gridDirty && (
                  <span className="flex items-center gap-1.5 text-xs text-amber-600 dark:text-amber-400 font-medium animate-pulse">
                    <span className="w-2 h-2 rounded-full bg-amber-500" /> Belum disimpan
                  </span>
                )}
              </div>

              {gridLoading ? (
                <div className="py-10 text-center">
                  <div className="h-6 w-6 mx-auto animate-spin rounded-full border-3 border-[#059669] border-t-transparent" />
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-[#DCE5E0] dark:border-[#273B31]">
                  <table className="w-full border-collapse">
                    <thead>
                      <tr className="bg-[#F2F6F4] dark:bg-[#0A110E]">
                        <th className="px-2 py-2.5 text-center text-xs font-bold text-[#4A6156] dark:text-[#9BB2A7] w-14 border-r border-[#DCE5E0] dark:border-[#273B31]" />
                        {jams.map((jam) => (
                          <th
                            key={jam}
                            onClick={() => handleBatchToggleJam(jam)}
                            className="px-1 py-2.5 text-center text-xs font-bold text-[#4A6156] dark:text-[#9BB2A7] border-r border-[#DCE5E0]/50 dark:border-[#273B31]/60 min-w-[44px] cursor-pointer hover:bg-[#D1FAE5]/40 dark:hover:bg-[#182921] transition-all tabular-nums"
                          >
                            {jam}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {days.map((day, dayIdx) => (
                        <tr
                          key={day.key}
                          className={`border-t ${
                            dayIdx === 0
                              ? 'border-[#DCE5E0] dark:border-[#273B31]'
                              : 'border-[#DCE5E0]/50 dark:border-[#273B31]/50'
                          }`}
                        >
                          <td
                            onClick={() => handleBatchToggleDay(day.key)}
                            className={`px-2 py-1.5 text-center text-xs font-bold border-r border-[#DCE5E0] dark:border-[#273B31] select-none cursor-pointer hover:bg-[#D1FAE5]/40 dark:hover:bg-[#182921] transition-all ${
                              day.key === 5
                                ? 'text-amber-600 dark:text-amber-400 bg-amber-50/30 dark:bg-amber-500/5'
                                : 'text-[#4A6156] dark:text-[#9BB2A7]'
                            }`}
                          >
                            {day.shortLabel}
                          </td>
                          {jams.map((jam) => {
                            const status = gridData.get(`${day.key}-${jam}`) || 'available';
                            const cfg =
                              status === 'available'
                                ? {
                                    icon: <Check size={16} strokeWidth={3} />,
                                    bg: 'bg-emerald-50 dark:bg-emerald-500/15',
                                    border: 'border-emerald-200 dark:border-emerald-500/30',
                                    text: 'text-emerald-600 dark:text-emerald-400',
                                  }
                                : status === 'conditional'
                                ? {
                                    icon: <HelpCircle size={16} strokeWidth={2.5} />,
                                    bg: 'bg-amber-50 dark:bg-amber-500/15',
                                    border: 'border-amber-200 dark:border-amber-500/30',
                                    text: 'text-amber-600 dark:text-amber-400',
                                  }
                                : {
                                    icon: <X size={16} strokeWidth={3} />,
                                    bg: 'bg-red-50 dark:bg-red-500/15',
                                    border: 'border-red-200 dark:border-red-500/30',
                                    text: 'text-red-500 dark:text-red-400',
                                  };
                            return (
                              <td
                                key={jam}
                                onClick={() =>
                                  handleCellChange(
                                    day.key,
                                    jam,
                                    status === 'available'
                                      ? 'conditional'
                                      : status === 'conditional'
                                      ? 'unavailable'
                                      : 'available'
                                  )
                                }
                                className="px-0.5 py-0.5 text-center border-r border-[#DCE5E0]/40 dark:border-[#273B31]/40 cursor-pointer"
                              >
                                <div
                                  className={`flex items-center justify-center w-full h-10 rounded-lg border transition-all hover:scale-105 hover:shadow-sm active:scale-95 ${cfg.bg} ${cfg.border} ${cfg.text} text-sm`}
                                >
                                  {cfg.icon}
                                </div>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="text-[#4A6156] dark:text-[#9BB2A7]">Keterangan:</span>
                <div className="flex items-center gap-1.5">
                  <div className="flex items-center justify-center w-5 h-5 rounded border bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/30 text-emerald-600 dark:text-emerald-400">
                    <Check size={12} strokeWidth={3} />
                  </div>
                  <span className="text-[#4A6156] dark:text-[#9BB2A7] font-medium">Cocok</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="flex items-center justify-center w-5 h-5 rounded border bg-amber-50 dark:bg-amber-500/15 border-amber-200 dark:border-amber-500/30 text-amber-600 dark:text-amber-400">
                    <HelpCircle size={12} strokeWidth={2.5} />
                  </div>
                  <span className="text-[#4A6156] dark:text-[#9BB2A7] font-medium">Bersyarat</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="flex items-center justify-center w-5 h-5 rounded border bg-red-50 dark:bg-red-500/15 border-red-200 dark:border-red-500/30 text-red-500 dark:text-red-400">
                    <X size={12} strokeWidth={3} />
                  </div>
                  <span className="text-[#4A6156] dark:text-[#9BB2A7] font-medium">Tidak tersedia</span>
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-[#DCE5E0] dark:border-[#273B31] flex justify-end">
              <Button
                variant="outline"
                onClick={() => {
                  if (gridDirty) {
                    setConfirmCloseGrid(true);
                    return;
                  }
                  setWaktuKosongClass(null);
                }}
              >
                Tutup
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ═══ Modal: Pembatasan Kelas ═════════════════════════════════════════ */}
      {pembatasanClass && (
        <div className="mp-mobile-overlay-center fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-[#121D18] rounded-t-3xl sm:rounded-2xl w-full max-w-md shadow-xl overflow-hidden border border-[#DCE5E0] dark:border-[#273B31] max-h-[90vh] flex flex-col">
            <div className="flex justify-between items-center p-4 md:p-5 border-b border-[#DCE5E0] dark:border-[#273B31]">
              <div>
                <h3 className="text-base font-bold text-[#0F1F18] dark:text-[#EDF4F0] flex items-center gap-2">
                  <ShieldAlert size={18} className="text-violet-500" />
                  Pembatasan — {pembatasanClass.name}
                </h3>
                <p className="text-xs text-[#4A6156] dark:text-[#9BB2A7] mt-0.5">
                  Atur constraint penjadwalan untuk kelas ini.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPembatasanClass(null)}
                className="h-10 w-10 inline-flex items-center justify-center rounded-xl text-[#4A6156] hover:bg-[#F2F6F4] dark:hover:bg-[#182921]"
                aria-label="Tutup"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-4 md:p-5 space-y-5 overflow-y-auto flex-1">
              <div className="space-y-2">
                <label className="text-sm font-medium text-[#0F1F18] dark:text-[#EDF4F0]">Istirahat Siang (Lunch)</label>
                <p className="text-xs text-[#4A6156] dark:text-[#9BB2A7]">Interval jam pelajaran untuk istirahat siang</p>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    value={pembatasanForm.lunchBreakStart ?? ''}
                    onChange={(e) =>
                      setPembatasanForm((f) => ({ ...f, lunchBreakStart: e.target.value ? Number(e.target.value) : null }))
                    }
                    placeholder="Dari jam ke-"
                    className="w-full min-h-[44px] sm:min-h-[40px] px-3 py-2 text-base md:text-sm rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-[#0F1F18] dark:text-[#EDF4F0] outline-none focus:border-[#059669]"
                  />
                  <span className="text-[#4A6156] text-sm">—</span>
                  <input
                    type="number"
                    value={pembatasanForm.lunchBreakEnd ?? ''}
                    onChange={(e) =>
                      setPembatasanForm((f) => ({ ...f, lunchBreakEnd: e.target.value ? Number(e.target.value) : null }))
                    }
                    placeholder="Sampai jam ke-"
                    className="w-full min-h-[44px] sm:min-h-[40px] px-3 py-2 text-base md:text-sm rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-[#0F1F18] dark:text-[#EDF4F0] outline-none focus:border-[#059669]"
                  />
                </div>
              </div>

              <div className="border-t border-[#DCE5E0] dark:border-[#273B31]" />

              <div className="space-y-2">
                <label className="text-sm font-medium text-[#0F1F18] dark:text-[#EDF4F0]">
                  Min / Maks Jumlah Pelajaran per Hari
                </label>
                <p className="text-xs text-[#4A6156] dark:text-[#9BB2A7]">
                  Jumlah jam pelajaran per hari harus berada di rentang ini
                </p>
                <div className="flex items-center gap-2">
                  <div className="flex-1 space-y-1">
                    <span className="text-xs text-[#4A6156] dark:text-[#9BB2A7] font-medium">Min</span>
                    <input
                      type="number"
                      value={pembatasanForm.minLessonsPerDay ?? ''}
                      onChange={(e) =>
                        setPembatasanForm((f) => ({
                          ...f,
                          minLessonsPerDay: e.target.value ? Number(e.target.value) : null,
                        }))
                      }
                      placeholder="0"
                      className="w-full min-h-[44px] sm:min-h-[40px] px-3 py-2 text-base md:text-sm rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-[#0F1F18] dark:text-[#EDF4F0] outline-none focus:border-[#059669]"
                    />
                  </div>
                  <span className="text-[#4A6156] text-sm mt-5">—</span>
                  <div className="flex-1 space-y-1">
                    <span className="text-xs text-[#4A6156] dark:text-[#9BB2A7] font-medium">Maks</span>
                    <input
                      type="number"
                      value={pembatasanForm.maxLessonsPerDay ?? ''}
                      onChange={(e) =>
                        setPembatasanForm((f) => ({
                          ...f,
                          maxLessonsPerDay: e.target.value ? Number(e.target.value) : null,
                        }))
                      }
                      placeholder={String(maxJam)}
                      className="w-full min-h-[44px] sm:min-h-[40px] px-3 py-2 text-base md:text-sm rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-[#0F1F18] dark:text-[#EDF4F0] outline-none focus:border-[#059669]"
                    />
                  </div>
                </div>
              </div>

              <div className="border-t border-[#DCE5E0] dark:border-[#273B31]" />

              <div className="space-y-2">
                <label className="text-sm font-medium text-[#0F1F18] dark:text-[#EDF4F0]">
                  Jumlah Hari Mengajar per Minggu
                </label>
                <p className="text-xs text-[#4A6156] dark:text-[#9BB2A7]">
                  Tentukan jumlah hari aktif belajar dalam sepekan
                </p>
                <select
                  value={pembatasanForm.numTeachingDays ?? ''}
                  onChange={(e) =>
                    setPembatasanForm((f) => ({
                      ...f,
                      numTeachingDays: e.target.value ? Number(e.target.value) : null,
                    }))
                  }
                  className="w-full min-h-[44px] sm:min-h-[40px] px-3 py-2 text-base md:text-sm rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-[#0F1F18] dark:text-[#EDF4F0] outline-none focus:border-[#059669]"
                >
                  <option value="">— Tidak diatur —</option>
                  {[1, 2, 3, 4, 5, 6].map((d) => (
                    <option key={d} value={d}>
                      {d} hari
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="p-4 border-t border-[#DCE5E0] dark:border-[#273B31] flex flex-col-reverse sm:flex-row justify-end gap-2">
              <Button variant="outline" onClick={() => setPembatasanClass(null)}>
                Batal
              </Button>
              <Button onClick={handleSavePembatasan} disabled={pembatasanSaving}>
                {pembatasanSaving ? (
                  <>
                    <Loader2 size={14} className="animate-spin mr-2" /> Menyimpan...
                  </>
                ) : (
                  <>
                    <Save size={14} className="mr-2" /> Simpan
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
