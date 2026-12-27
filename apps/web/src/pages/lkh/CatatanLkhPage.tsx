import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import {
  ArrowRightCircle,
  CalendarDays,
  CheckCircle2,
  Clock,
  Edit3,
  Plus,
  Search,
  Sparkles,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react';
import { useLkh } from '../../hooks/api/useLkh';
import type { LkhNoteRecord } from './types';

export const CatatanLkhPage: React.FC = () => {
  const navigate = useNavigate();
  const { notes, bootstrap, saveNote, deleteNote, convertNoteToEntry } = useLkh();

  const [filterConv, setFilterConv] = useState<'all' | 'pending' | 'converted'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Quick composer state
  const [quickDate, setQuickDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [quickTitle, setQuickTitle] = useState('');
  const [quickContent, setQuickContent] = useState('');
  const [quickCategory, setQuickCategory] = useState('Tugas Lainnya');
  const [quickOutput, setQuickOutput] = useState('');
  const [savingQuick, setSavingQuick] = useState(false);

  // Edit modal
  const [editTarget, setEditTarget] = useState<LkhNoteRecord | null>(null);
  const [editDate, setEditDate] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState('Tugas Lainnya');
  const [editContent, setEditContent] = useState('');
  const [editOutput, setEditOutput] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<LkhNoteRecord | null>(null);

  const categoryChoices = useMemo(() => {
    const base = bootstrap?.preferences?.customCategories || bootstrap?.globalLkhConfig?.defaultCategories || ['KBM', 'Tugas Tambahan', 'Tugas Lainnya'];
    return Array.from(new Set([...base, 'Administrasi', 'Pelayanan']));
  }, [bootstrap]);

  const filteredNotes = useMemo(() => {
    return notes
      .filter((n) => {
        if (filterConv === 'pending' && n.isConverted) return false;
        if (filterConv === 'converted' && !n.isConverted) return false;
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          return (
            n.title.toLowerCase().includes(q) ||
            n.content.toLowerCase().includes(q) ||
            n.category.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => b.noteDate.localeCompare(a.noteDate) || b.updatedAt.localeCompare(a.updatedAt));
  }, [notes, filterConv, searchQuery]);

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTitle.trim() || !quickContent.trim()) {
      toast.error('Judul singkat dan isi catatan wajib diisi');
      return;
    }
    setSavingQuick(true);
    try {
      await saveNote({
        noteDate: quickDate,
        title: quickTitle.trim(),
        content: quickContent.trim(),
        category: quickCategory,
        outputHint: quickOutput.trim() || null,
      });
      setQuickTitle('');
      setQuickContent('');
      setQuickOutput('');
      toast.success('Catatan kerja tersimpan (siap dikonversi ke LKH)');
    } catch (err: any) {
      toast.error(err?.message || 'Gagal menyimpan catatan');
    } finally {
      setSavingQuick(false);
    }
  };

  const openEditModal = (n: LkhNoteRecord) => {
    setEditTarget(n);
    setEditDate(n.noteDate);
    setEditTitle(n.title);
    setEditCategory(n.category || 'Tugas Lainnya');
    setEditContent(n.content);
    setEditOutput(n.outputHint || '');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget || !editTitle.trim() || !editContent.trim()) {
      toast.error('Judul dan isi catatan wajib diisi');
      return;
    }
    setSavingEdit(true);
    try {
      await saveNote({
        ...editTarget,
        noteDate: editDate,
        title: editTitle.trim(),
        category: editCategory,
        content: editContent.trim(),
        outputHint: editOutput.trim() || null,
      });
      toast.success('Catatan diperbarui');
      setEditTarget(null);
    } catch (err: any) {
      toast.error(err?.message || 'Gagal memperbarui catatan');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConvertDirect = async (note: LkhNoteRecord) => {
    try {
      await convertNoteToEntry(note, note.noteDate);
      toast.success(`Catatan dikonversi menjadi LKH pada ${note.noteDate}`, {
        action: {
          label: 'Buka di Generator',
          onClick: () => navigate(`/dashboard/lkh-generator/buat?date=${note.noteDate}`),
        },
      });
    } catch (err: any) {
      toast.error(err?.message || 'Gagal mengonversi catatan');
    }
  };

  return (
    <div className="space-y-4">
      {/* Header & Quick Capture */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#111916] p-4 shadow-sm space-y-3">
        <div>
          <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <StickyNote size={19} className="text-amber-600" />
            Catatan Kerja & Aktivitas Manual
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Catat aktivitas mendadak kapan saja (tetap bisa dipakai saat offline), lalu konversi 1 klik menjadi draf LKH harian.
          </p>
        </div>

        <form onSubmit={handleQuickAdd} className="rounded-xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-900/50 p-3 space-y-2.5">
          <p className="text-xs font-extrabold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
            <Plus size={14} /> Catat Aktivitas Baru
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="date"
              value={quickDate}
              onChange={(e) => setQuickDate(e.target.value)}
              className="px-3 py-2 rounded-xl border border-amber-200 dark:border-amber-800/50 bg-white dark:bg-[#111916] text-xs"
            />
            <select
              value={quickCategory}
              onChange={(e) => setQuickCategory(e.target.value)}
              className="px-3 py-2 rounded-xl border border-amber-200 dark:border-amber-800/50 bg-white dark:bg-[#111916] text-xs"
            >
              {categoryChoices.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={quickOutput}
              onChange={(e) => setQuickOutput(e.target.value)}
              placeholder="Hasil/output (opsional)"
              className="px-3 py-2 rounded-xl border border-amber-200 dark:border-amber-800/50 bg-white dark:bg-[#111916] text-xs"
            />
          </div>
          <input
            type="text"
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
            placeholder="Judul singkat pekerjaan (mis. Koordinasi PPDB Gelombang II)..."
            className="w-full px-3 py-2 rounded-xl border border-amber-200 dark:border-amber-800/50 bg-white dark:bg-[#111916] text-xs"
          />
          <div className="flex flex-col sm:flex-row gap-2">
            <textarea
              rows={2}
              value={quickContent}
              onChange={(e) => setQuickContent(e.target.value)}
              placeholder="Uraian detail aktivitas yang dikerjakan..."
              className="flex-1 px-3 py-2 rounded-xl border border-amber-200 dark:border-amber-800/50 bg-white dark:bg-[#111916] text-xs"
            />
            <button
              type="submit"
              disabled={savingQuick}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold shrink-0 self-end sm:self-stretch flex items-center justify-center gap-1.5 disabled:opacity-60"
            >
              <Plus size={15} />
              {savingQuick ? 'Menyimpan...' : 'Simpan Catatan'}
            </button>
          </div>
        </form>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-1.5 flex-wrap">
          {([
            { key: 'all', label: `Semua (${notes.length})` },
            { key: 'pending', label: `Belum Dikonversi (${notes.filter((n) => !n.isConverted).length})` },
            { key: 'converted', label: `Sudah Masuk LKH (${notes.filter((n) => n.isConverted).length})` },
          ] as const).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilterConv(tab.key)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold border transition ${
                filterConv === tab.key
                  ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900'
                  : 'bg-white dark:bg-[#111916] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative sm:w-60">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari catatan..."
            className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111916] text-xs"
          />
        </div>
      </div>

      {/* Notes List */}
      {filteredNotes.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111916] p-8 text-center">
          <StickyNote className="mx-auto text-slate-300 dark:text-slate-600 mb-2" size={32} />
          <p className="text-sm font-bold text-slate-700 dark:text-slate-200">Belum ada catatan pada filter ini</p>
          <p className="text-xs text-slate-500 mt-1">Gunakan formulir di atas untuk mencatat aktivitas harian dengan cepat.</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredNotes.map((n) => (
            <div
              key={n.clientUid}
              className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#111916] p-4 shadow-xs flex flex-col sm:flex-row sm:items-start justify-between gap-3"
            >
              <div className="space-y-1.5 min-w-0 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                      n.isConverted
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                    }`}
                  >
                    {n.isConverted ? <CheckCircle2 size={11} /> : <Clock size={11} />}
                    {n.isConverted ? 'Sudah Masuk LKH' : 'Belum Dikonversi'}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-bold">
                    {n.category}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500">
                    <CalendarDays size={12} /> {n.noteDate}
                  </span>
                  {n.syncStatus !== 'synced' && (
                    <span className="px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 text-[10px] font-bold">
                      Lokal
                    </span>
                  )}
                </div>

                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">{n.title}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-line">{n.content}</p>
                {n.outputHint && (
                  <p className="text-[11px] text-slate-500">
                    Output: <span className="font-semibold text-slate-700 dark:text-slate-200">{n.outputHint}</span>
                  </p>
                )}
              </div>

              <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                {!n.isConverted && (
                  <button
                    type="button"
                    onClick={() => handleConvertDirect(n)}
                    className="min-h-[36px] px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-extrabold hover:bg-emerald-700 flex items-center gap-1"
                  >
                    <ArrowRightCircle size={14} />
                    Konversi ke LKH
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    navigate(`/dashboard/lkh-generator/buat?date=${n.noteDate}`, {
                      state: {
                        prefillItem: {
                          sourceType: 'catatan',
                          sourceRefKey: `note:${n.id || n.clientUid}`,
                          groupLabel: n.category,
                          kegiatan: n.category || n.title,
                          uraian: n.content,
                          outputText: n.outputHint || 'Dokumentasi Kegiatan',
                        },
                      },
                    })
                  }
                  className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/50 text-xs font-bold flex items-center gap-1"
                >
                  <Sparkles size={13} />
                  Susun di Generator
                </button>
                <button
                  type="button"
                  onClick={() => openEditModal(n)}
                  className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                  title="Edit catatan"
                >
                  <Edit3 size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(n)}
                  className="p-2 rounded-xl border border-rose-200 dark:border-rose-800/50 text-rose-600"
                  title="Hapus catatan"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Edit Note Modal */}
      {editTarget && (
        <div className="mp-mobile-overlay-center fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#111916] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden max-h-full flex flex-col">
            <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">Edit Catatan Manual</h3>
              <button type="button" onClick={() => setEditTarget(null)} className="text-slate-400 hover:text-slate-600">
                <X size={17} />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="p-4 space-y-3 overflow-y-auto flex-1 min-h-0">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">Tanggal</label>
                  <input type="date" required value={editDate} onChange={(e) => setEditDate(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs" />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Kategori</label>
                  <select value={editCategory} onChange={(e) => setEditCategory(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs">
                    {categoryChoices.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Judul *</label>
                <input type="text" required value={editTitle} onChange={(e) => setEditTitle(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs" />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Isi Uraian *</label>
                <textarea rows={3} required value={editContent} onChange={(e) => setEditContent(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs" />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Output / Hasil</label>
                <input type="text" value={editOutput} onChange={(e) => setEditOutput(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs" />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button type="button" onClick={() => setEditTarget(null)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold">
                  Batal
                </button>
                <button type="submit" disabled={savingEdit} className="px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-extrabold">
                  {savingEdit ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirm Modal */}
      {deleteTarget && (
        <div className="mp-mobile-overlay-confirm fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#111916] border border-slate-200 dark:border-slate-800 shadow-2xl p-4 space-y-3">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">Hapus Catatan?</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Catatan <strong>"{deleteTarget.title}"</strong> akan dihapus permanen.
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDeleteTarget(null)} className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold">
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  await deleteNote(deleteTarget.clientUid);
                  toast.success('Catatan dihapus');
                  setDeleteTarget(null);
                }}
                className="px-3.5 py-2 rounded-xl bg-rose-600 text-white text-xs font-extrabold"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
