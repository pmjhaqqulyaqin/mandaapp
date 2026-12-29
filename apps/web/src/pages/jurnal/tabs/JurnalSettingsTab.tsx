import { useState, useEffect, useRef, useMemo } from 'react';
import { useTeachingSubjects, useTimeSlots } from '../../../hooks/api/useJurnal';
import { useAcademicPeriod } from '../../../contexts/AcademicPeriodContext';
import { apiClient, API_BASE_URL } from '../../../lib/api';
import { toast } from 'sonner';
import { Plus, Pencil, Trash2, Upload, Download, X, Save, FileSpreadsheet, AlertTriangle } from 'lucide-react';
import { DataTableToolbar } from '../../../components/DataTableToolbar';
import { ResponsiveDataView } from '../../../components/mobile/ResponsiveDataView';
import { ConfirmSheet } from '../../../components/mobile/ConfirmSheet';

const MAX_JAM = 12;

const DAYS = ['', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export const JurnalSettingsTab = ({ readOnly = false }: { readOnly?: boolean }) => {
  const { viewingPeriod } = useAcademicPeriod();
  const { query, createMut, updateMut, deleteMut, bulkMut, importMut } = useTeachingSubjects();
  const timeSlots = useTimeSlots();
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState('');
  const [employees, setEmployees] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [form, setForm] = useState({ employeeId: '', classId: '', subjectId: '', dayOfWeek: 1, jamKe: '', waktuMulai: '', waktuSelesai: '' });
  const [filterDay, setFilterDay] = useState(0);
  const [importResult, setImportResult] = useState<{ imported: number; errors: string[]; total: number } | null>(null);
  const [importing, setImporting] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Build a time slot lookup map: "dayOfWeek-jamKe" -> {waktuMulai, waktuSelesai}
  const timeSlotsMap = useMemo(() => {
    const map = new Map<string, { waktuMulai: string; waktuSelesai: string }>();
    if (timeSlots.query.data) {
      for (const s of timeSlots.query.data) {
        map.set(`${s.dayOfWeek}-${s.jamKe}`, { waktuMulai: s.waktuMulai, waktuSelesai: s.waktuSelesai });
      }
    }
    return map;
  }, [timeSlots.query.data]);

  useEffect(() => {
    apiClient<any[]>('/employees').then(setEmployees).catch(() => {});
    apiClient<any[]>('/subjects').then(setSubjects).catch(() => {});
  }, []);

  useEffect(() => {
    const params = new URLSearchParams();
    if (viewingPeriod?.academicYearId) params.set('academicYearId', viewingPeriod.academicYearId);
    if (viewingPeriod?.semester) params.set('semester', viewingPeriod.semester);
    const qs = params.toString() ? `?${params.toString()}` : '';
    apiClient<any[]>(`/classes${qs}`).then(setClasses).catch(() => {});
  }, [viewingPeriod?.academicYearId, viewingPeriod?.semester]);

  const resetForm = () => { setForm({ employeeId: '', classId: '', subjectId: '', dayOfWeek: 1, jamKe: '', waktuMulai: '', waktuSelesai: '' }); setEditId(''); setShowForm(false); };

  // Parse jamKe string like "3", "1-2", "1-3" into {first, last}
  const parseJamRange = (jamKe: string): { first: number; last: number } | null => {
    const trimmed = jamKe.trim();
    if (!trimmed) return null;
    const match = trimmed.match(/^(\d+)(?:-(\d+))?$/);
    if (!match) return null;
    const first = parseInt(match[1]);
    const last = match[2] ? parseInt(match[2]) : first;
    if (first < 1 || last > MAX_JAM || first > last) return null;
    return { first, last };
  };

  const handleJamKeChange = (jamKe: string) => {
    const updated = { ...form, jamKe };
    const range = parseJamRange(jamKe);
    if (range) {
      const slotStart = timeSlotsMap.get(`${form.dayOfWeek}-${range.first}`);
      const slotEnd = timeSlotsMap.get(`${form.dayOfWeek}-${range.last}`);
      if (slotStart) updated.waktuMulai = slotStart.waktuMulai;
      if (slotEnd) updated.waktuSelesai = slotEnd.waktuSelesai;
    }
    setForm(updated);
  };

  const handleDayChange = (dayOfWeek: number) => {
    const updated = { ...form, dayOfWeek };
    const range = parseJamRange(form.jamKe);
    if (range) {
      const slotStart = timeSlotsMap.get(`${dayOfWeek}-${range.first}`);
      const slotEnd = timeSlotsMap.get(`${dayOfWeek}-${range.last}`);
      if (slotStart) updated.waktuMulai = slotStart.waktuMulai;
      if (slotEnd) updated.waktuSelesai = slotEnd.waktuSelesai;
    }
    setForm(updated);
  };

  const handleSave = async () => {
    if (!form.employeeId || !form.classId || !form.subjectId) { toast.error('Lengkapi data wajib'); return; }
    try {
      if (editId) {
        await updateMut.mutateAsync({ id: editId, data: form });
        toast.success('Jadwal diperbarui');
      } else {
        await createMut.mutateAsync(form);
        toast.success('Jadwal ditambahkan');
      }
      resetForm();
    } catch (err: any) { toast.error(err.message || 'Gagal menyimpan'); }
  };


  const handleEdit = (item: any) => {
    setForm({ employeeId: item.employeeId, classId: item.classId, subjectId: item.subjectId || '', dayOfWeek: item.dayOfWeek, jamKe: item.jamKe || '', waktuMulai: item.waktuMulai || '', waktuSelesai: item.waktuSelesai || '' });
    setEditId(item.id);
    setShowForm(true);
  };

  const handleDelete = (id: string) => {
    setDeleteTargetId(id);
  };

  const confirmDelete = async () => {
    if (!deleteTargetId) return;
    setDeleting(true);
    try {
      await deleteMut.mutateAsync(deleteTargetId);
      toast.success('Jadwal dihapus');
      setDeleteTargetId(null);
    } catch {
      toast.error('Gagal menghapus');
    } finally {
      setDeleting(false);
    }
  };

  const filtered = query.data?.filter((s: any) => !filterDay || s.dayOfWeek === filterDay) || [];

  const handleDownloadTemplate = () => {
    import('@/lib/mobileUtils').then(m => m.downloadFileFromUrl(`${API_BASE_URL}/jurnal/teaching-subjects/template`, `Template_Mapel_Jurnal.xlsx`));
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const result = await importMut.mutateAsync(fd);
      setImportResult(result);
      if (result.imported > 0) toast.success(`${result.imported} jadwal berhasil diimpor`);
      if (result.errors?.length > 0) toast.warning(`${result.errors.length} baris bermasalah`);
    } catch (err: any) {
      toast.error(err.message || 'Gagal mengimpor');
    }
    setImporting(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-2">
          <select value={filterDay} onChange={e => setFilterDay(Number(e.target.value))}
            className="bg-gray-50 dark:bg-[#1a1a1a] border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-1.5 text-xs">
            <option value={0}>Semua Hari</option>
            {DAYS.slice(1).map((d, i) => <option key={i + 1} value={i + 1}>{d}</option>)}
          </select>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button onClick={handleDownloadTemplate}
            className="flex items-center gap-1.5 px-3 py-1.5 border border-emerald-600 text-emerald-600 rounded-lg text-xs font-semibold hover:bg-emerald-50 dark:hover:bg-emerald-900/20 active:scale-95 transition-all">
            <Download size={14} /> Template Excel
          </button>
          <label className={`flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-semibold hover:bg-blue-700 active:scale-95 cursor-pointer transition-all ${importing || readOnly ? 'opacity-50 pointer-events-none' : ''}`}>
            <Upload size={14} /> {importing ? 'Mengimpor...' : 'Import Excel'}
            <input ref={fileInputRef} type="file" accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel" className="hidden" onChange={handleImport} disabled={importing || readOnly} />
          </label>
          <button onClick={() => { if (!readOnly) { resetForm(); setShowForm(true); } }} disabled={readOnly}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-semibold hover:bg-emerald-700 active:scale-95 disabled:opacity-50 disabled:pointer-events-none">
            <Plus size={14} /> Tambah
          </button>
        </div>
      </div>

      {/* Import Result Modal */}
      {importResult && (
        <div className="bg-white dark:bg-[#1a1a1a] rounded-xl border border-gray-200 dark:border-gray-700 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-gray-800 dark:text-white flex items-center gap-2">
              <FileSpreadsheet size={16} className="text-emerald-600" /> Hasil Import
            </h3>
            <button onClick={() => setImportResult(null)} className="text-gray-400 hover:text-gray-600"><X size={16} /></button>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="bg-gray-50 dark:bg-[#111] rounded-lg p-3 text-center">
              <p className="text-lg font-bold text-gray-800 dark:text-white">{importResult.total}</p>
              <p className="text-[10px] font-semibold text-gray-500">Total Baris</p>
            </div>
            <div className="bg-emerald-50 dark:bg-emerald-900/20 rounded-lg p-3 text-center">
              <p className="text-lg font-bold text-emerald-600">{importResult.imported}</p>
              <p className="text-[10px] font-semibold text-emerald-600">Berhasil</p>
            </div>
            <div className="bg-red-50 dark:bg-red-900/20 rounded-lg p-3 text-center">
              <p className="text-lg font-bold text-red-600">{importResult.errors.length}</p>
              <p className="text-[10px] font-semibold text-red-600">Error</p>
            </div>
          </div>
          {importResult.errors.length > 0 && (
            <div className="bg-red-50 dark:bg-red-900/10 rounded-lg p-3 max-h-40 overflow-y-auto">
              <p className="text-xs font-semibold text-red-700 dark:text-red-400 mb-1 flex items-center gap-1"><AlertTriangle size={12} /> Detail Error:</p>
              {importResult.errors.map((err, i) => (
                <p key={i} className="text-[11px] text-red-600 dark:text-red-400">• {err}</p>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Form Modal */}
      {showForm && (
        <div className="bg-white dark:bg-[#1a1a1a] rounded-xl border border-gray-200 dark:border-gray-700 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-gray-800 dark:text-white">{editId ? 'Edit' : 'Tambah'} Jadwal Mengajar</h3>
            <button onClick={resetForm} className="text-gray-400 hover:text-gray-600"><X size={16} /></button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] font-semibold text-gray-500 uppercase block mb-1">Guru *</label>
              <select value={form.employeeId} onChange={e => setForm(f => ({ ...f, employeeId: e.target.value }))}
                className="w-full bg-gray-50 dark:bg-[#111] border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-xs">
                <option value="">Pilih Guru</option>
                {employees.map((e: any) => <option key={e.id} value={e.id}>{e.name}</option>)}
              </select>
            </div>
            <div>
              <label className="text-[10px] font-semibold text-gray-500 uppercase block mb-1">Kelas *</label>
              <select value={form.classId} onChange={e => setForm(f => ({ ...f, classId: e.target.value }))}
                className="w-full bg-gray-50 dark:bg-[#111] border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-xs">
                <option value="">Pilih Kelas</option>
                {classes.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="text-[10px] font-semibold text-gray-500 uppercase block mb-1">Mata Pelajaran *</label>
              <select value={form.subjectId} onChange={e => setForm(f => ({ ...f, subjectId: e.target.value }))}
                className="w-full bg-gray-50 dark:bg-[#111] border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-xs">
                <option value="">Pilih Mata Pelajaran</option>
                {subjects.map((s: any) => <option key={s.id} value={s.id}>{s.nama}</option>)}
              </select>
            </div>
            <div>
              <label className="text-[10px] font-semibold text-gray-500 uppercase block mb-1">Hari *</label>
              <select value={form.dayOfWeek} onChange={e => handleDayChange(Number(e.target.value))}
                className="w-full bg-gray-50 dark:bg-[#111] border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-xs">
                {DAYS.slice(1).map((d, i) => <option key={i + 1} value={i + 1}>{d}</option>)}
              </select>
            </div>
            <div>
              <label className="text-[10px] font-semibold text-gray-500 uppercase block mb-1">Jam Ke</label>
              <input type="text" placeholder="1-2" value={form.jamKe} onChange={e => handleJamKeChange(e.target.value)}
                className="w-full bg-gray-50 dark:bg-[#111] border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-xs" />
            </div>
            {(form.waktuMulai || form.waktuSelesai) && (
              <div className="sm:col-span-2 flex items-center gap-3">
                <div className="flex-1">
                  <label className="text-[10px] font-semibold text-gray-500 uppercase block mb-1">Waktu Mulai</label>
                  <input type="time" value={form.waktuMulai} onChange={e => setForm(f => ({ ...f, waktuMulai: e.target.value }))}
                    className="w-full bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-700 rounded-lg px-3 py-2 text-xs font-mono" />
                </div>
                <div className="flex-1">
                  <label className="text-[10px] font-semibold text-gray-500 uppercase block mb-1">Waktu Selesai</label>
                  <input type="time" value={form.waktuSelesai} onChange={e => setForm(f => ({ ...f, waktuSelesai: e.target.value }))}
                    className="w-full bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-700 rounded-lg px-3 py-2 text-xs font-mono" />
                </div>
              </div>
            )}
          </div>
          <div className="flex gap-2 pt-1">
            <button onClick={resetForm} className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-xs font-semibold text-gray-600 hover:bg-gray-50 dark:hover:bg-[#222]">Batal</button>
            <button onClick={handleSave} disabled={createMut.isPending || updateMut.isPending}
              className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-xs font-semibold hover:bg-emerald-700 active:scale-95 flex items-center gap-1 disabled:opacity-50">
              <Save size={14} /> Simpan
            </button>
          </div>
        </div>
      )}

      {/* Table / Responsive View */}
      <div className="bg-white dark:bg-[#121D18] rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] p-3.5 shadow-sm">
        <DataTableToolbar
          data={filtered}
          columns={[
            { header: 'Guru', key: 'employeeName', transform: (v) => v || '-' },
            { header: 'Mata Pelajaran', key: 'subjectName', transform: (v) => v || '-' },
            { header: 'Kelas', key: 'className', transform: (v) => v || '-' },
            { header: 'Hari', key: 'dayOfWeek', transform: (v) => DAYS[v] || '-' },
            { header: 'Jam Ke', key: 'jamKe', transform: (v) => v || '-' },
            { header: 'Waktu Mulai', key: 'waktuMulai', transform: (v) => v || '-' },
            { header: 'Waktu Selesai', key: 'waktuSelesai', transform: (v) => v || '-' },
          ]}
          fileName="Jadwal_Mengajar"
          title="Jadwal Mengajar"
          entriesPerPage={filtered.length}
          onEntriesPerPageChange={() => {}}
          totalEntries={filtered.length}
        />
      </div>

      <ResponsiveDataView
        data={filtered}
        keyExtractor={(s) => s.id}
        loading={query.isLoading}
        itemLabel="jadwal"
        emptyState={
          <div className="py-6 text-center text-sm text-[#4A6156] dark:text-[#9BB2A7]">
            Belum ada jadwal mengajar
          </div>
        }
        columns={[
          {
            header: 'Guru',
            className: 'font-semibold text-[#0F1F18] dark:text-[#EDF4F0]',
            render: (s) => s.employeeName,
          },
          {
            header: 'Mapel',
            render: (s) => s.subjectName,
          },
          {
            header: 'Kelas',
            render: (s) => s.className,
          },
          {
            header: 'Hari',
            align: 'center',
            render: (s) => DAYS[s.dayOfWeek] || '-',
          },
          {
            header: 'Jam',
            align: 'center',
            render: (s) => (
              <div className="tabular-nums">
                <span className="font-medium">{s.jamKe || '-'}</span>
                {(s.waktuMulai || s.waktuSelesai) && (
                  <span className="text-xs text-[#4A6156] dark:text-[#9BB2A7] block font-mono">
                    {s.waktuMulai}–{s.waktuSelesai}
                  </span>
                )}
              </div>
            ),
          },
          {
            header: 'Aksi',
            align: 'center',
            render: (s) => readOnly ? (
              <span className="text-[11px] text-amber-600 font-semibold">Arsip</span>
            ) : (
              <div className="flex items-center justify-center gap-1">
                <button
                  type="button"
                  onClick={() => handleEdit(s)}
                  className="h-9 w-9 inline-flex items-center justify-center rounded-lg hover:bg-blue-50 dark:hover:bg-blue-950/30 text-blue-600 dark:text-blue-400"
                  title="Edit"
                  aria-label="Edit Jadwal"
                >
                  <Pencil size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(s.id)}
                  className="h-9 w-9 inline-flex items-center justify-center rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 text-red-600 dark:text-red-400"
                  title="Hapus"
                  aria-label="Hapus Jadwal"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ),
          },
        ]}
        renderMobileCard={(s) => (
          <div className="space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#0F1F18] dark:text-[#EDF4F0] truncate">
                  {s.subjectName} — {s.className}
                </p>
                <p className="text-xs text-[#4A6156] dark:text-[#9BB2A7] truncate mt-0.5">
                  {s.employeeName}
                </p>
              </div>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#D1FAE5] dark:bg-[#182921] text-[#065F46] dark:text-[#A7F3D0] shrink-0">
                {DAYS[s.dayOfWeek] || '-'}
              </span>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-[#DCE5E0]/60 dark:border-[#273B31]/60">
              <span className="text-xs font-mono text-[#4A6156] dark:text-[#9BB2A7] tabular-nums">
                Jam ke-{s.jamKe || '-'} {(s.waktuMulai || s.waktuSelesai) ? `(${s.waktuMulai}–${s.waktuSelesai})` : ''}
              </span>
              {!readOnly && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleEdit(s)}
                    className="h-9 w-9 inline-flex items-center justify-center rounded-lg hover:bg-blue-50 dark:hover:bg-blue-950/30 text-blue-600"
                    aria-label="Edit Jadwal"
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(s.id)}
                    className="h-9 w-9 inline-flex items-center justify-center rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 text-red-600"
                    aria-label="Hapus Jadwal"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      />

      <ConfirmSheet
        isOpen={!!deleteTargetId}
        onClose={() => !deleting && setDeleteTargetId(null)}
        onConfirm={confirmDelete}
        title="Hapus Jadwal Mengajar?"
        message="Yakin ingin menghapus jadwal mengajar ini?"
        confirmLabel="Ya, Hapus"
        cancelLabel="Batal"
        variant="danger"
        isLoading={deleting}
      />

      {/* Note: Kelola Waktu Pelajaran, Kode Guru, dan Kode Mapel telah dipindahkan ke Pembagian Tugas KBM > Pengaturan */}
    </div>
  );
};
