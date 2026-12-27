import React, { useState, useEffect } from 'react';
import { Button } from '@mandaapp/ui/src/components/Button';
import { Input } from '@mandaapp/ui/src/components/Input';
import { Modal } from '@mandaapp/ui/src/components/Modal';
import { Edit2, Trash2, Plus, CalendarOff, ShieldAlert, Check, HelpCircle, X, Save, Loader2 } from 'lucide-react';
import type { ClassItem } from './types';
import { DataTableToolbar } from '../../components/DataTableToolbar';
import { ResponsiveDataView } from '../../components/mobile/ResponsiveDataView';
import { ActionSheet } from '../../components/mobile/ActionSheet';
import { ConfirmSheet } from '../../components/mobile/ConfirmSheet';
import { apiClient } from '../../lib/api';
import { toast } from 'sonner';

type SlotStatus = 'available' | 'conditional' | 'unavailable';
const DAY_SHORT: Record<number, string> = { 1: 'Se', 2: 'Se', 3: 'Ra', 4: 'Ka', 5: 'Ju', 6: 'Sa' };

interface Props {
  classes: ClassItem[];
  teachers: any[];
  students: any[];
  loading: boolean;
  onRefresh: () => void;
  apiClient: any;
  isAdmin?: boolean;
  onViewDetails?: (grade: string) => void;
}

// Get grade level from class name (e.g., "XI IPA 1" → "XI")
const getGradeLevel = (name: string): string => {
  const n = name.trim().toUpperCase();
  if (n.startsWith('XII')) return 'XII';
  if (n.startsWith('XI')) return 'XI';
  if (n.startsWith('X')) return 'X';
  return name;
};

const GRADE_COLORS: Record<string, string> = {
  'X': 'from-blue-500 to-blue-600',
  'XI': 'from-emerald-500 to-emerald-600',
  'XII': 'from-amber-500 to-amber-600',
};

export const ClassMajorView: React.FC<Props> = ({ classes, teachers, students, onRefresh, apiClient: apiClientProp, isAdmin, onViewDetails }) => {
  const [isClassModalOpen, setIsClassModalOpen] = useState(false);
  const [classForm, setClassForm] = useState({ id: '', name: '', homeroomTeacherId: '' });
  const [isEditingClass, setIsEditingClass] = useState(false);
  const [saving, setSaving] = useState(false);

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

  // Load max jam from time slots
  useEffect(() => {
    apiClient<any[]>('/jurnal/time-slots').then(ts => {
      const allJams = ts.map((t: any) => t.jamKe);
      if (allJams.length > 0) setMaxJam(Math.max(...allJams));
    }).catch(() => {});
  }, []);

  // Group classes by grade level
  const gradeGroups = classes.reduce<Record<string, ClassItem[]>>((acc, cls) => {
    const level = getGradeLevel(cls.name);
    if (!acc[level]) acc[level] = [];
    acc[level].push(cls);
    return acc;
  }, {});

  // Count students per grade
  const studentCountByGrade = (grade: string) => {
    const classIds = (gradeGroups[grade] || []).map(c => c.id);
    return students.filter(s => classIds.includes(s.classId)).length;
  };

  // Count students per class
  const studentCountByClass = (classId: string) => {
    return students.filter(s => s.classId === classId).length;
  };

  // Handlers
  const openClassModal = (cls?: ClassItem) => {
    if (cls) { setIsEditingClass(true); setClassForm({ id: cls.id, name: cls.name, homeroomTeacherId: cls.homeroomTeacherId || '' }); }
    else { setIsEditingClass(false); setClassForm({ id: '', name: '', homeroomTeacherId: '' }); }
    setIsClassModalOpen(true);
  };

  const submitClass = async (e: React.FormEvent) => {
    e.preventDefault(); setSaving(true);
    const data: any = {
      name: classForm.name,
      homeroomTeacherId: classForm.homeroomTeacherId || null,
    };
    try {
      if (isEditingClass) await apiClientProp(`/classes/${classForm.id}`, { method: 'PUT', data });
      else await apiClientProp('/classes', { method: 'POST', data });
      toast.success(isEditingClass ? 'Kelas berhasil diperbarui' : 'Kelas berhasil ditambahkan');
      window.dispatchEvent(new CustomEvent('mandaapp:roles-updated'));
      setIsClassModalOpen(false); onRefresh();
    } catch (err: any) { toast.error('Gagal: ' + err.message); }
    finally { setSaving(false); }
  };

  const deleteClass = (id: string, name: string) => {
    if (!isAdmin) {
      toast.error('Fitur hapus dinonaktifkan untuk role Anda.');
      return;
    }
    const count = studentCountByClass(id);
    if (count > 0) {
      toast.error(`Tidak bisa hapus "${name}" karena masih memiliki ${count} siswa aktif.`);
      return;
    }
    setDeleteTarget({ id, name });
  };

  const confirmDeleteClass = async () => {
    if (!deleteTarget) return;
    setDeletingClass(true);
    try {
      await apiClientProp(`/classes/${deleteTarget.id}`, { method: 'DELETE' });
      toast.success(`Kelas "${deleteTarget.name}" dihapus`);
      window.dispatchEvent(new CustomEvent('mandaapp:roles-updated'));
      setDeleteTarget(null);
      onRefresh();
    } catch (err: any) {
      toast.error('Gagal: ' + err.message);
    } finally {
      setDeletingClass(false);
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
    setGridData(prev => {
      const next = new Map(prev);
      if (status === 'available') next.delete(`${day}-${jam}`);
      else next.set(`${day}-${jam}`, status);
      return next;
    });
    setGridDirty(true);
  };

  const handleBatchToggleDay = (day: number) => {
    setGridData(prev => {
      const next = new Map(prev);
      const jams = Array.from({ length: maxJam }, (_, i) => i + 1);
      const statuses = jams.map(j => next.get(`${day}-${j}`) || 'available');
      const allAvailable = statuses.every(s => s === 'available');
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
    setGridData(prev => {
      const next = new Map(prev);
      const days = [1, 2, 3, 4, 5, 6];
      const statuses = days.map(d => next.get(`${d}-${jam}`) || 'available');
      const allAvailable = statuses.every(s => s === 'available');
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

  const gradeOrder = ['X', 'XI', 'XII'];
  const sortedGrades = Object.keys(gradeGroups).sort((a, b) => gradeOrder.indexOf(a) - gradeOrder.indexOf(b));

  const days = [1, 2, 3, 4, 5, 6].map(d => ({ key: d, shortLabel: DAY_SHORT[d] }));
  const jams = Array.from({ length: maxJam }, (_, i) => i + 1);

  return (
    <div className="space-y-6">
      {/* Daftar Kelas */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <div className="w-1 h-5 bg-[#059669] rounded-full" />
            <h2 className="text-base font-bold text-[#0F1F18] dark:text-[#EDF4F0]">Daftar Tingkat</h2>
          </div>
          <Button size="sm" className="flex items-center gap-1.5" onClick={() => openClassModal()}>
            <Plus size={15} /> Tambah Kelas
          </Button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {sortedGrades.map(grade => {
            const classesInGrade = gradeGroups[grade];
            const count = studentCountByGrade(grade);
            const rombel = classesInGrade.length;
            const gradientClass = GRADE_COLORS[grade] || 'from-gray-500 to-gray-600';
            const labels: Record<string, string> = { 'X': 'Kelas Sepuluh', 'XI': 'Kelas Sebelas', 'XII': 'Kelas Dua Belas' };
            return (
              <div key={grade} className="bg-white dark:bg-[#121D18] rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] p-4 hover:shadow-md transition-all duration-300">
                <div className={`inline-flex items-center justify-center w-9 h-9 rounded-xl bg-gradient-to-br ${gradientClass} text-white font-bold text-xs mb-2.5`}>
                  {grade}
                </div>
                <h3 className="font-semibold text-[#0F1F18] dark:text-[#EDF4F0] text-sm leading-snug">{labels[grade] || `Kelas ${grade}`}</h3>
                <p className="text-xs text-[#4A6156] dark:text-[#9BB2A7] mt-1 flex items-center gap-1.5 tabular-nums">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>
                  {count} Total Siswa
                </p>
                <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-[#DCE5E0] dark:border-[#273B31]">
                  <span className="text-xs font-semibold text-[#059669] dark:text-[#34D399] uppercase tracking-wider tabular-nums">
                    {rombel} Rombel
                  </span>
                  <button
                    type="button"
                    className="min-h-[36px] px-2.5 rounded-lg text-xs text-[#059669] dark:text-[#34D399] font-semibold hover:bg-[#D1FAE5]/40 dark:hover:bg-[#182921] transition-colors"
                    onClick={() => onViewDetails?.(grade)}
                  >
                    Detail Kelas
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Detail Kelas List */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <div className="w-1 h-5 bg-[#059669] rounded-full" />
          <h2 className="text-base font-bold text-[#0F1F18] dark:text-[#EDF4F0]">Semua Kelas Terdaftar</h2>
        </div>

        <div className="bg-white dark:bg-[#121D18] rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] p-3.5 shadow-sm">
          <DataTableToolbar
            data={classes.map(cls => ({ ...cls, studentCount: studentCountByClass(cls.id), gradeLevel: getGradeLevel(cls.name) }))}
            columns={[
              { header: 'Nama Kelas', key: 'name' },
              { header: 'Wali Kelas', key: 'homeroomTeacherName', transform: (v) => v || '-' },
              { header: 'Jumlah Siswa', key: 'studentCount', transform: (v) => String(v) },
              { header: 'Tingkat', key: 'gradeLevel' },
            ]}
            fileName="Daftar_Kelas"
            title="Daftar Kelas"
            entriesPerPage={classes.length}
            onEntriesPerPageChange={() => {}}
            totalEntries={classes.length}
          />
        </div>

        <ResponsiveDataView
          data={classes}
          keyExtractor={(cls) => cls.id}
          onOpenActions={(cls) => setActionClass(cls)}
          itemLabel="kelas"
          emptyState={
            <div className="py-6 text-center text-sm text-[#4A6156] dark:text-[#9BB2A7]">
              Belum ada kelas terdaftar.
            </div>
          }
          columns={[
            {
              header: 'No',
              className: 'w-12 font-mono text-xs text-[#4A6156] dark:text-[#9BB2A7] tabular-nums',
              render: (_cls, idx) => idx + 1,
            },
            {
              header: 'Nama Kelas',
              className: 'font-semibold text-[#059669] dark:text-[#34D399]',
              render: (cls) => cls.name,
            },
            {
              header: 'Wali Kelas',
              className: 'text-xs text-[#4A6156] dark:text-[#9BB2A7]',
              render: (cls) => cls.homeroomTeacherName || '-',
            },
            {
              header: 'Jumlah Siswa',
              render: (cls) => {
                const count = studentCountByClass(cls.id);
                const maxStudents = Math.max(...classes.map(c => studentCountByClass(c.id)), 1);
                const pct = Math.round((count / maxStudents) * 100);
                return (
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-semibold text-[#0F1F18] dark:text-[#EDF4F0] min-w-[64px] tabular-nums">
                      {count} Siswa
                    </span>
                    <div className="flex-1 max-w-[120px] bg-[#F2F6F4] dark:bg-[#182921] rounded-full h-2 overflow-hidden">
                      <div className="bg-[#059669] h-2 rounded-full transition-all duration-500" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              },
            },
            {
              header: 'Aksi',
              align: 'right',
              render: (cls) => (
                <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    onClick={() => openClassModal(cls)}
                    className="h-9 w-9 inline-flex items-center justify-center rounded-lg hover:bg-blue-50 dark:hover:bg-blue-950/30 text-[#4A6156] hover:text-blue-600 transition-colors"
                    title="Edit Kelas"
                    aria-label="Edit Kelas"
                  >
                    <Edit2 size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => openWaktuKosong(cls)}
                    className="h-9 w-9 inline-flex items-center justify-center rounded-lg hover:bg-amber-50 dark:hover:bg-amber-950/30 text-[#4A6156] hover:text-amber-600 transition-colors"
                    title="Waktu Kosong"
                    aria-label="Waktu Kosong"
                  >
                    <CalendarOff size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => openPembatasan(cls)}
                    className="h-9 w-9 inline-flex items-center justify-center rounded-lg hover:bg-violet-50 dark:hover:bg-violet-950/30 text-[#4A6156] hover:text-violet-600 transition-colors"
                    title="Pembatasan"
                    aria-label="Pembatasan Kelas"
                  >
                    <ShieldAlert size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteClass(cls.id, cls.name)}
                    disabled={!isAdmin}
                    className={`h-9 w-9 inline-flex items-center justify-center rounded-lg transition-colors ${
                      isAdmin
                        ? 'hover:bg-red-50 dark:hover:bg-red-950/30 text-[#4A6156] hover:text-red-600'
                        : 'text-gray-300 dark:text-gray-600 cursor-not-allowed opacity-50'
                    }`}
                    title={isAdmin ? 'Hapus' : 'Akses Ditolak'}
                    aria-label="Hapus Kelas"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ),
            },
          ]}
          renderMobileCard={(cls) => {
            const count = studentCountByClass(cls.id);
            const maxStudents = Math.max(...classes.map(c => studentCountByClass(c.id)), 1);
            const pct = Math.round((count / maxStudents) * 100);
            return (
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-[#0F1F18] dark:text-[#EDF4F0]">{cls.name}</p>
                    <p className="text-xs text-[#4A6156] dark:text-[#9BB2A7] mt-0.5">
                      Wali: {cls.homeroomTeacherName || '-'}
                    </p>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#D1FAE5] dark:bg-[#182921] text-[#065F46] dark:text-[#A7F3D0] tabular-nums">
                    {count} Siswa
                  </span>
                </div>
                <div className="w-full bg-[#F2F6F4] dark:bg-[#182921] rounded-full h-1.5 overflow-hidden">
                  <div className="bg-[#059669] h-1.5 rounded-full transition-all duration-500" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          }}
        />
      </div>

      {/* Action Sheet */}
      <ActionSheet
        isOpen={!!actionClass}
        onClose={() => setActionClass(null)}
        title={actionClass?.name || 'Aksi Kelas'}
        subtitle={actionClass ? `Wali: ${actionClass.homeroomTeacherName || '-'} • ${studentCountByClass(actionClass.id)} siswa` : undefined}
        items={
          actionClass
            ? [
                {
                  id: 'edit',
                  label: 'Edit Kelas & Wali Kelas',
                  description: 'Ubah nama kelas atau penempatan wali kelas',
                  icon: <Edit2 size={18} />,
                  variant: 'primary',
                  onClick: () => openClassModal(actionClass),
                },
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
                  id: 'delete',
                  label: 'Hapus Kelas',
                  description: isAdmin ? 'Hapus rombel (jika belum ada siswa)' : 'Khusus Administrator',
                  icon: <Trash2 size={18} />,
                  variant: 'danger',
                  disabled: !isAdmin,
                  onClick: () => deleteClass(actionClass.id, actionClass.name),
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
        message={`Kelas "${deleteTarget?.name || ''}" akan dihapus permanen. Lanjutkan?`}
        confirmLabel="Ya, Hapus Kelas"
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

      {/* Class Modal */}
      <Modal isOpen={isClassModalOpen} onClose={() => setIsClassModalOpen(false)} title={isEditingClass ? "Edit Kelas" : "Tambah Kelas Baru"}>
        <form onSubmit={submitClass} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-[#0F1F18] dark:text-[#EDF4F0]">Nama Kelas+Jurusan *</label>
            <Input required placeholder="Contoh: XI IPA, X-4, XII IPS 1" value={classForm.name} onChange={e => setClassForm({ ...classForm, name: e.target.value })} />
            <p className="text-xs text-[#4A6156] dark:text-[#9BB2A7] mt-1">Tulis langsung nama kelas beserta jurusannya, misal: XI IPA, X-4, XII IPS 1</p>
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-[#0F1F18] dark:text-[#EDF4F0]">Wali Kelas (Opsional)</label>
            <select
              className="w-full min-h-[44px] sm:min-h-[40px] rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] px-3 text-base md:text-sm text-[#0F1F18] dark:text-[#EDF4F0] outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20"
              value={classForm.homeroomTeacherId}
              onChange={e => setClassForm({ ...classForm, homeroomTeacherId: e.target.value })}
            >
              <option value="">-- Kosongkan --</option>
              {teachers.map(t => {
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
                    {t.name}{blockedReason}
                  </option>
                );
              })}
            </select>
          </div>
          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-4 border-t border-[#DCE5E0] dark:border-[#273B31]">
            <Button type="button" variant="ghost" onClick={() => setIsClassModalOpen(false)}>Batal</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Menyimpan...' : 'Simpan Kelas'}</Button>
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
                onClick={() => { if (gridDirty) { setConfirmCloseGrid(true); return; } setWaktuKosongClass(null); }}
                className="h-10 w-10 inline-flex items-center justify-center rounded-xl text-[#4A6156] hover:bg-[#F2F6F4] dark:hover:bg-[#182921]"
                aria-label="Tutup"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-4 md:p-5 space-y-4 overflow-y-auto flex-1">
              {/* Action bar */}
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
                  {gridSaving ? <><Loader2 size={14} className="animate-spin inline" /> Menyimpan...</> : <><Save size={14} className="inline" /> Simpan</>}
                </button>
                {gridDirty && (
                  <span className="flex items-center gap-1.5 text-xs text-amber-600 dark:text-amber-400 font-medium animate-pulse">
                    <span className="w-2 h-2 rounded-full bg-amber-500" /> Belum disimpan
                  </span>
                )}
              </div>

              {/* Grid */}
              {gridLoading ? (
                <div className="py-10 text-center"><div className="h-6 w-6 mx-auto animate-spin rounded-full border-3 border-[#059669] border-t-transparent" /></div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-[#DCE5E0] dark:border-[#273B31]">
                  <table className="w-full border-collapse">
                    <thead>
                      <tr className="bg-[#F2F6F4] dark:bg-[#0A110E]">
                        <th className="px-2 py-2.5 text-center text-xs font-bold text-[#4A6156] dark:text-[#9BB2A7] w-14 border-r border-[#DCE5E0] dark:border-[#273B31]" />
                        {jams.map(jam => (
                          <th key={jam} onClick={() => handleBatchToggleJam(jam)} className="px-1 py-2.5 text-center text-xs font-bold text-[#4A6156] dark:text-[#9BB2A7] border-r border-[#DCE5E0]/50 dark:border-[#273B31]/60 min-w-[44px] cursor-pointer hover:bg-[#D1FAE5]/40 dark:hover:bg-[#182921] transition-all tabular-nums">
                            {jam}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {days.map((day, dayIdx) => (
                        <tr key={day.key} className={`border-t ${dayIdx === 0 ? 'border-[#DCE5E0] dark:border-[#273B31]' : 'border-[#DCE5E0]/50 dark:border-[#273B31]/50'}`}>
                          <td onClick={() => handleBatchToggleDay(day.key)} className={`px-2 py-1.5 text-center text-xs font-bold border-r border-[#DCE5E0] dark:border-[#273B31] select-none cursor-pointer hover:bg-[#D1FAE5]/40 dark:hover:bg-[#182921] transition-all ${day.key === 5 ? 'text-amber-600 dark:text-amber-400 bg-amber-50/30 dark:bg-amber-500/5' : 'text-[#4A6156] dark:text-[#9BB2A7]'}`}>
                            {day.shortLabel}
                          </td>
                          {jams.map(jam => {
                            const status = gridData.get(`${day.key}-${jam}`) || 'available';
                            const cfg = status === 'available'
                              ? { icon: <Check size={16} strokeWidth={3} />, bg: 'bg-emerald-50 dark:bg-emerald-500/15', border: 'border-emerald-200 dark:border-emerald-500/30', text: 'text-emerald-600 dark:text-emerald-400' }
                              : status === 'conditional'
                              ? { icon: <HelpCircle size={16} strokeWidth={2.5} />, bg: 'bg-amber-50 dark:bg-amber-500/15', border: 'border-amber-200 dark:border-amber-500/30', text: 'text-amber-600 dark:text-amber-400' }
                              : { icon: <X size={16} strokeWidth={3} />, bg: 'bg-red-50 dark:bg-red-500/15', border: 'border-red-200 dark:border-red-500/30', text: 'text-red-500 dark:text-red-400' };
                            return (
                              <td key={jam} onClick={() => handleCellChange(day.key, jam, status === 'available' ? 'conditional' : status === 'conditional' ? 'unavailable' : 'available')} className="px-0.5 py-0.5 text-center border-r border-[#DCE5E0]/40 dark:border-[#273B31]/40 cursor-pointer">
                                <div className={`flex items-center justify-center w-full h-10 rounded-lg border transition-all hover:scale-105 hover:shadow-sm active:scale-95 ${cfg.bg} ${cfg.border} ${cfg.text} text-sm`}>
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

              {/* Legend */}
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="text-[#4A6156] dark:text-[#9BB2A7]">Keterangan:</span>
                <div className="flex items-center gap-1.5">
                  <div className="flex items-center justify-center w-5 h-5 rounded border bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/30 text-emerald-600 dark:text-emerald-400"><Check size={12} strokeWidth={3} /></div>
                  <span className="text-[#4A6156] dark:text-[#9BB2A7] font-medium">Cocok</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="flex items-center justify-center w-5 h-5 rounded border bg-amber-50 dark:bg-amber-500/15 border-amber-200 dark:border-amber-500/30 text-amber-600 dark:text-amber-400"><HelpCircle size={12} strokeWidth={2.5} /></div>
                  <span className="text-[#4A6156] dark:text-[#9BB2A7] font-medium">Bersyarat</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="flex items-center justify-center w-5 h-5 rounded border bg-red-50 dark:bg-red-500/15 border-red-200 dark:border-red-500/30 text-red-500 dark:text-red-400"><X size={12} strokeWidth={3} /></div>
                  <span className="text-[#4A6156] dark:text-[#9BB2A7] font-medium">Tidak tersedia</span>
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-[#DCE5E0] dark:border-[#273B31] flex justify-end">
              <Button variant="outline" onClick={() => { if (gridDirty) { setConfirmCloseGrid(true); return; } setWaktuKosongClass(null); }}>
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
                <p className="text-xs text-[#4A6156] dark:text-[#9BB2A7] mt-0.5">Atur constraint penjadwalan untuk kelas ini.</p>
              </div>
              <button type="button" onClick={() => setPembatasanClass(null)} className="h-10 w-10 inline-flex items-center justify-center rounded-xl text-[#4A6156] hover:bg-[#F2F6F4] dark:hover:bg-[#182921]" aria-label="Tutup">
                <X size={20} />
              </button>
            </div>

            <div className="p-4 md:p-5 space-y-5 overflow-y-auto flex-1">
              {/* Lunch break interval */}
              <div className="space-y-2">
                <label className="text-sm font-medium text-[#0F1F18] dark:text-[#EDF4F0]">Istirahat Siang (Lunch)</label>
                <p className="text-xs text-[#4A6156] dark:text-[#9BB2A7]">Interval jam pelajaran untuk istirahat siang</p>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    value={pembatasanForm.lunchBreakStart ?? ''}
                    onChange={e => setPembatasanForm(f => ({ ...f, lunchBreakStart: e.target.value ? Number(e.target.value) : null }))}
                    placeholder="Dari jam ke-"
                    className="w-full min-h-[44px] sm:min-h-[40px] px-3 py-2 text-base md:text-sm rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-[#0F1F18] dark:text-[#EDF4F0] outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20"
                  />
                  <span className="text-[#4A6156] text-sm">—</span>
                  <input
                    type="number"
                    value={pembatasanForm.lunchBreakEnd ?? ''}
                    onChange={e => setPembatasanForm(f => ({ ...f, lunchBreakEnd: e.target.value ? Number(e.target.value) : null }))}
                    placeholder="Sampai jam ke-"
                    className="w-full min-h-[44px] sm:min-h-[40px] px-3 py-2 text-base md:text-sm rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-[#0F1F18] dark:text-[#EDF4F0] outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20"
                  />
                </div>
              </div>

              <div className="border-t border-[#DCE5E0] dark:border-[#273B31]" />

              {/* Min/Max lessons per day */}
              <div className="space-y-2">
                <label className="text-sm font-medium text-[#0F1F18] dark:text-[#EDF4F0]">Min / Maks Jumlah Pelajaran per Hari</label>
                <p className="text-xs text-[#4A6156] dark:text-[#9BB2A7]">Jumlah jam pelajaran per hari harus berada di rentang ini</p>
                <div className="flex items-center gap-2">
                  <div className="flex-1 space-y-1">
                    <span className="text-xs text-[#4A6156] dark:text-[#9BB2A7] font-medium">Min</span>
                    <input
                      type="number"
                      value={pembatasanForm.minLessonsPerDay ?? ''}
                      onChange={e => setPembatasanForm(f => ({ ...f, minLessonsPerDay: e.target.value ? Number(e.target.value) : null }))}
                      placeholder="0"
                      className="w-full min-h-[44px] sm:min-h-[40px] px-3 py-2 text-base md:text-sm rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-[#0F1F18] dark:text-[#EDF4F0] outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20"
                    />
                  </div>
                  <span className="text-[#4A6156] text-sm mt-5">—</span>
                  <div className="flex-1 space-y-1">
                    <span className="text-xs text-[#4A6156] dark:text-[#9BB2A7] font-medium">Maks</span>
                    <input
                      type="number"
                      value={pembatasanForm.maxLessonsPerDay ?? ''}
                      onChange={e => setPembatasanForm(f => ({ ...f, maxLessonsPerDay: e.target.value ? Number(e.target.value) : null }))}
                      placeholder={String(maxJam)}
                      className="w-full min-h-[44px] sm:min-h-[40px] px-3 py-2 text-base md:text-sm rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-[#0F1F18] dark:text-[#EDF4F0] outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20"
                    />
                  </div>
                </div>
              </div>

              <div className="border-t border-[#DCE5E0] dark:border-[#273B31]" />

              {/* Number of teaching days */}
              <div className="space-y-2">
                <label className="text-sm font-medium text-[#0F1F18] dark:text-[#EDF4F0]">Jumlah Hari Mengajar per Minggu</label>
                <p className="text-xs text-[#4A6156] dark:text-[#9BB2A7]">Tentukan jumlah hari aktif belajar dalam sepekan</p>
                <select
                  value={pembatasanForm.numTeachingDays ?? ''}
                  onChange={e => setPembatasanForm(f => ({ ...f, numTeachingDays: e.target.value ? Number(e.target.value) : null }))}
                  className="w-full min-h-[44px] sm:min-h-[40px] px-3 py-2 text-base md:text-sm rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-[#0F1F18] dark:text-[#EDF4F0] outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20"
                >
                  <option value="">— Tidak diatur —</option>
                  {[1, 2, 3, 4, 5, 6].map(d => (
                    <option key={d} value={d}>{d} hari</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="p-4 border-t border-[#DCE5E0] dark:border-[#273B31] flex flex-col-reverse sm:flex-row justify-end gap-2">
              <Button variant="outline" onClick={() => setPembatasanClass(null)}>Batal</Button>
              <Button onClick={handleSavePembatasan} disabled={pembatasanSaving}>
                {pembatasanSaving ? <><Loader2 size={14} className="animate-spin mr-2" /> Menyimpan...</> : <><Save size={14} className="mr-2" /> Simpan</>}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
