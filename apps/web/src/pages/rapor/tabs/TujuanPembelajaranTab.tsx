import { useState, useEffect, useCallback } from 'react';
import { apiClient } from '../../../lib/api';
import { toast } from 'sonner';
import { Plus, Trash2, Save, Loader2, BookOpen, ChevronUp, ChevronDown } from 'lucide-react';
import { ConfirmSheet } from '../../../components/mobile/ConfirmSheet';

interface Props {
  academicYearId: string;
  semester: string;
  subjectId: string;
  classId?: string;
  subjectList: any[];
  classList?: any[];
  readOnly?: boolean;
}

interface TpItem {
  id?: string;
  nomorTp: number;
  judul: string;
  deskripsi: string;
}

function extractTingkatFromName(className?: string): string {
  const s = (className || '').trim().toUpperCase();
  if (/^XII(\b|[-_\s])/.test(s) || /^12(\b|[-_\s])/.test(s)) return 'XII';
  if (/^XI(\b|[-_\s])/.test(s) || /^11(\b|[-_\s])/.test(s)) return 'XI';
  if (/^X(\b|[-_\s])/.test(s) || /^10(\b|[-_\s])/.test(s)) return 'X';
  return 'ALL';
}

export const TujuanPembelajaranTab = ({ academicYearId, semester, subjectId, classId, subjectList, classList = [], readOnly = false }: Props) => {
  const selectedClassName = classList.find(c => c.id === classId)?.name || '';
  const [tingkat, setTingkat] = useState<string>(() => extractTingkatFromName(selectedClassName));
  const [items, setItems] = useState<TpItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteTargetIndex, setDeleteTargetIndex] = useState<number | null>(null);

  useEffect(() => {
    const derived = extractTingkatFromName(selectedClassName);
    if (selectedClassName && derived !== 'ALL') {
      setTingkat(derived);
    }
  }, [selectedClassName]);

  const subjectName = subjectList.find(s => s.id === subjectId)?.nama || '';

  const loadData = useCallback(() => {
    if (!academicYearId || !subjectId) return;
    setLoading(true);
    const qs = new URLSearchParams({ academicYearId, semester, subjectId, tingkat });
    apiClient<any[]>(`/rapor/tp?${qs.toString()}`)
      .then(data => {
        setItems((data || []).map((d: any) => ({
          id: d.id,
          nomorTp: d.nomorTp,
          judul: d.judul,
          deskripsi: d.deskripsi || '',
        })));
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [academicYearId, semester, subjectId, tingkat]);

  useEffect(() => { loadData(); }, [loadData]);

  const addItem = () => {
    const nextNo = items.length > 0 ? Math.max(...items.map(i => i.nomorTp)) + 1 : 1;
    setItems(prev => [...prev, { nomorTp: nextNo, judul: '', deskripsi: '' }]);
  };

  const moveItem = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= items.length) return;
    setItems(prev => {
      const next = [...prev];
      const temp = next[index];
      next[index] = next[target];
      next[target] = temp;
      return next;
    });
  };

  const confirmRemoveItem = async () => {
    if (deleteTargetIndex === null) return;
    const item = items[deleteTargetIndex];
    if (item?.id) {
      try {
        const res = await apiClient<any>(`/rapor/tp/${item.id}`, { method: 'DELETE' });
        toast.success(res?.archived ? 'TP diarsipkan karena sudah memiliki nilai siswa' : 'TP berhasil dihapus');
      } catch (err: any) {
        toast.error(err.message || 'Gagal menghapus TP');
        setDeleteTargetIndex(null);
        return;
      }
    }
    setItems(prev => prev.filter((_, i) => i !== deleteTargetIndex));
    setDeleteTargetIndex(null);
  };

  const updateItem = (index: number, field: keyof TpItem, value: any) => {
    setItems(prev => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const handleSave = async () => {
    if (!academicYearId || !subjectId) return;
    if (items.some(i => !i.judul.trim())) {
      toast.error('Semua judul TP harus diisi');
      return;
    }
    setSaving(true);
    try {
      await apiClient('/rapor/tp', {
        method: 'POST',
        data: {
          academicYearId, semester, subjectId, tingkat,
          items: items.map((i, idx) => ({
            id: i.id,
            nomorTp: idx + 1,
            judul: i.judul.trim(),
            deskripsi: i.deskripsi?.trim() || null,
          })),
        },
      });
      toast.success(`Tujuan Pembelajaran tingkat ${tingkat === 'ALL' ? 'Semua' : tingkat} berhasil disimpan!`);
      loadData();
    } catch (err: any) {
      toast.error(err.message || 'Gagal menyimpan');
    } finally {
      setSaving(false);
    }
  };

  if (!academicYearId || !subjectId) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <div className="w-16 h-16 rounded-2xl bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center mb-4">
          <BookOpen size={28} className="text-blue-500" />
        </div>
        <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1">Pilih Mata Pelajaran</h3>
        <p className="text-xs text-gray-500 dark:text-gray-400 max-w-sm">
          Silakan pilih Tahun Ajaran dan Mata Pelajaran untuk mengelola Tujuan Pembelajaran (TP).
        </p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <Loader2 size={28} className="animate-spin text-blue-500 mb-3" />
        <p className="text-xs text-gray-500">Memuat data TP...</p>
      </div>
    );
  }

  return (
    <div className="space-y-4 max-w-3xl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-gray-800 dark:text-gray-200">
            Tujuan Pembelajaran: {subjectName || 'Pilih Mapel'}
          </h3>
          <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
            TP dapat dibedakan per tingkat kelas agar kelas X, XI, dan XII tidak saling menimpa.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={tingkat}
            onChange={(e) => setTingkat(e.target.value)}
            className="px-2.5 py-2 text-xs font-semibold rounded-lg border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#1a1a1a] text-gray-700 dark:text-gray-200"
          >
            <option value="ALL">Umum (Semua Tingkat)</option>
            <option value="X">Tingkat X (Fase E)</option>
            <option value="XI">Tingkat XI (Fase F)</option>
            <option value="XII">Tingkat XII (Fase F)</option>
          </select>

          <button
            onClick={addItem}
            disabled={readOnly}
            className="flex items-center gap-1.5 px-3 py-2 text-[11px] font-medium rounded-lg bg-blue-600 hover:bg-blue-700 text-white shadow-sm transition disabled:opacity-50 disabled:pointer-events-none"
          >
            <Plus size={14} />
            Tambah TP
          </button>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="text-center py-12 text-gray-400 text-xs border-2 border-dashed border-gray-200 dark:border-[#333] rounded-xl">
          Belum ada Tujuan Pembelajaran untuk tingkat ini. Klik "Tambah TP" untuk menambahkan.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item, idx) => (
            <div key={item.id || `new-${idx}`} className="bg-white dark:bg-[#111] border border-gray-200 dark:border-[#222] rounded-xl p-4 shadow-sm">
              <div className="flex items-start gap-2.5 sm:gap-3">
                <div className="flex flex-col items-center gap-1 pt-0.5">
                  <button
                    type="button"
                    onClick={() => moveItem(idx, -1)}
                    disabled={readOnly || idx === 0}
                    className="p-0.5 rounded hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-400 disabled:opacity-30"
                    title="Geser Naik"
                  >
                    <ChevronUp size={14} />
                  </button>
                  <span className="w-7 h-7 rounded-full bg-emerald-600 text-white text-xs font-bold flex items-center justify-center">
                    {idx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => moveItem(idx, 1)}
                    disabled={readOnly || idx === items.length - 1}
                    className="p-0.5 rounded hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-400 disabled:opacity-30"
                    title="Geser Turun"
                  >
                    <ChevronDown size={14} />
                  </button>
                </div>
                <div className="flex-1 space-y-2">
                  <input
                    type="text"
                    value={item.judul}
                    disabled={readOnly}
                    onChange={e => updateItem(idx, 'judul', e.target.value)}
                    placeholder={`Judul Tujuan Pembelajaran ${idx + 1}`}
                    className="w-full px-3 py-2 text-xs font-medium text-gray-800 dark:text-gray-200 bg-gray-50 dark:bg-[#0d0d0d] rounded-lg border border-gray-200 dark:border-[#333] focus:bg-white dark:focus:bg-[#111] focus:outline-none focus:ring-1 focus:ring-emerald-500 disabled:opacity-60"
                  />
                  <textarea
                    value={item.deskripsi}
                    disabled={readOnly}
                    onChange={e => updateItem(idx, 'deskripsi', e.target.value)}
                    placeholder="Deskripsi / Cakupan Materi (opsional)"
                    rows={2}
                    className="w-full px-3 py-2 text-xs text-gray-600 dark:text-gray-400 bg-gray-50 dark:bg-[#0d0d0d] rounded-lg border border-gray-200 dark:border-[#333] focus:bg-white dark:focus:bg-[#111] focus:outline-none focus:ring-1 focus:ring-emerald-500 resize-none disabled:opacity-60"
                  />
                </div>
                <button
                  onClick={() => setDeleteTargetIndex(idx)}
                  disabled={readOnly}
                  className="p-2 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 text-gray-400 hover:text-red-500 transition disabled:opacity-40 disabled:pointer-events-none"
                  title="Hapus TP"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {items.length > 0 && (
        <div className="flex justify-end pt-2">
          <button
            onClick={handleSave}
            disabled={saving || readOnly}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition disabled:opacity-50"
          >
            {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
            {saving ? 'Menyimpan...' : 'Simpan Tujuan Pembelajaran'}
          </button>
        </div>
      )}

      <ConfirmSheet
        isOpen={deleteTargetIndex !== null}
        onClose={() => setDeleteTargetIndex(null)}
        onConfirm={confirmRemoveItem}
        title="Hapus Tujuan Pembelajaran?"
        message="Jika TP ini sudah memiliki nilai siswa, TP akan diarsipkan secara aman agar data nilai siswa tidak hilang. Lanjutkan?"
        confirmLabel="Ya, Lanjutkan"
        cancelLabel="Batal"
        variant="danger"
      />
    </div>
  );
};
