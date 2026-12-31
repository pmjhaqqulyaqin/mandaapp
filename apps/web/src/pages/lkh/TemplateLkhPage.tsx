import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import {
  BookTemplate,
  Copy,
  Edit3,
  Globe,
  Lock,
  Plus,
  Search,
  Sparkles,
  ToggleLeft,
  ToggleRight,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { useLkh } from '../../hooks/api/useLkh';
import type { LkhTemplateRecord } from './types';

const PLACEHOLDER_SUGGESTIONS = ['[Mapel]', '[Kelas]', '[Materi]', '[Topik]', '[Unit/Bidang]', '[Jumlah]', '[Dokumen]'];

export const TemplateLkhPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    userRole,
    templates,
    bootstrap,
    createTemplate,
    updateTemplate,
    deleteTemplate,
    duplicateTemplate,
  } = useLkh();

  const [scopeFilter, setScopeFilter] = useState<'all' | 'global' | 'personal'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTpl, setEditingTpl] = useState<LkhTemplateRecord | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('KBM');
  const [scopeRole, setScopeRole] = useState('');
  const [uraianFormat, setUraianFormat] = useState('');
  const [exampleOutput, setExampleOutput] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [isGlobal, setIsGlobal] = useState(false);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<LkhTemplateRecord | null>(null);

  const isAdmin = ['admin', 'kepala_madrasah', 'wakil_kepala'].includes(userRole || '');

  const categoryChoices = useMemo(() => {
    const base = bootstrap?.preferences?.customCategories || bootstrap?.globalLkhConfig?.defaultCategories || ['KBM', 'Tugas Tambahan', 'Tugas Lainnya'];
    return Array.from(new Set([...base, 'Administrasi', 'Kegiatan Khusus', 'Pelayanan']));
  }, [bootstrap]);

  const filteredTemplates = useMemo(() => {
    return templates.filter((t) => {
      if (scopeFilter === 'global' && !t.isGlobal) return false;
      if (scopeFilter === 'personal' && t.isGlobal) return false;
      if (statusFilter === 'active' && !t.isActive) return false;
      if (statusFilter === 'inactive' && t.isActive) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          t.title.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q) ||
          t.uraianFormat.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [templates, scopeFilter, statusFilter, searchQuery]);

  const openModal = (tpl?: LkhTemplateRecord) => {
    if (tpl) {
      setEditingTpl(tpl);
      setTitle(tpl.title);
      setCategory(tpl.category || 'KBM');
      setScopeRole(tpl.scopeRole || '');
      setUraianFormat(tpl.uraianFormat);
      setExampleOutput(tpl.exampleOutput || '');
      setIsActive(tpl.isActive);
      setIsGlobal(tpl.isGlobal);
    } else {
      setEditingTpl(null);
      setTitle('');
      setCategory(categoryChoices[0] || 'KBM');
      setScopeRole('');
      setUraianFormat('');
      setExampleOutput('');
      setIsActive(true);
      setIsGlobal(false);
    }
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !uraianFormat.trim()) {
      toast.error('Nama template dan format uraian wajib diisi');
      return;
    }
    if ((isGlobal || editingTpl?.isGlobal) && !navigator.onLine) {
      toast.error('Template global memerlukan koneksi internet.');
      return;
    }
    setSaving(true);
    try {
      if (editingTpl) {
        await updateTemplate(editingTpl.id || editingTpl.clientUid, {
          title: title.trim(),
          category: category.trim() || 'Tugas Lainnya',
          scopeRole: scopeRole.trim() || null,
          uraianFormat: uraianFormat.trim(),
          exampleOutput: exampleOutput.trim() || null,
          isActive,
        });
        toast.success('Template diperbarui');
      } else {
        await createTemplate({
          title: title.trim(),
          category: category.trim() || 'Tugas Lainnya',
          scopeRole: scopeRole.trim() || null,
          uraianFormat: uraianFormat.trim(),
          exampleOutput: exampleOutput.trim() || undefined,
          isGlobal: isAdmin ? isGlobal : false,
          isActive,
        });
        toast.success('Template baru disimpan');
      }
      setModalOpen(false);
    } catch (err: any) {
      toast.error(err?.message || 'Gagal menyimpan template');
    } finally {
      setSaving(false);
    }
  };

  const renderHighlightedFormat = (text: string) => {
    const parts = text.split(/(\[[^\]]+\])/g);
    return parts.map((p, i) =>
      p.startsWith('[') && p.endsWith(']') ? (
        <span
          key={i}
          className="inline-block px-1 py-0.5 mx-0.5 rounded bg-cyan-100 dark:bg-cyan-950 text-cyan-800 dark:text-cyan-200 font-bold text-[11px]"
        >
          {p}
        </span>
      ) : (
        <React.Fragment key={i}>{p}</React.Fragment>
      )
    );
  };

  return (
    <div className="space-y-4">
      {/* Header & Filters */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#111916] p-4 shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <BookTemplate size={19} className="text-cyan-600" />
              Template Laporan LKH
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Susun format uraian standar dengan placeholder dinamis agar penyusunan LKH harian hanya 1 klik.
            </p>
          </div>
          <button
            type="button"
            onClick={() => openModal()}
            className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-cyan-600 to-teal-600 text-white text-xs font-extrabold shadow-sm flex items-center gap-1.5 self-start sm:self-auto"
          >
            <Plus size={15} />
            Tambah Template
          </button>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-1.5 flex-wrap">
            {([
              { key: 'all', label: `Semua (${templates.length})` },
              { key: 'personal', label: 'Template Saya' },
              { key: 'global', label: 'Template Global Madrasah' },
            ] as const).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setScopeFilter(tab.key)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold border transition ${
                  scopeFilter === tab.key
                    ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900'
                    : 'bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                {tab.label}
              </button>
            ))}

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-bold"
            >
              <option value="all">Semua Status</option>
              <option value="active">Aktif</option>
              <option value="inactive">Nonaktif</option>
            </select>
          </div>

          <div className="relative sm:w-60">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari template..."
              className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
            />
          </div>
        </div>
      </div>

      {/* Template Grid */}
      {filteredTemplates.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111916] p-8 text-center">
          <BookTemplate className="mx-auto text-slate-300 dark:text-slate-600 mb-2" size={32} />
          <p className="text-sm font-bold text-slate-700 dark:text-slate-200">Tidak ada template ditemukan</p>
          <p className="text-xs text-slate-500 mt-1">
            Buat template uraian pribadi atau duplikasi template global agar bisa disesuaikan.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredTemplates.map((t) => {
            const canEdit = !t.isGlobal || isAdmin;
            const idOrUid = t.id || t.clientUid;
            return (
              <div
                key={t.clientUid || t.id}
                className={`rounded-2xl border p-4 bg-white dark:bg-[#111916] shadow-xs flex flex-col justify-between gap-3 transition ${
                  t.isActive
                    ? 'border-slate-200/80 dark:border-slate-800'
                    : 'border-dashed border-slate-200 dark:border-slate-800 opacity-75'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                            t.isGlobal
                              ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300'
                              : 'bg-cyan-100 text-cyan-800 dark:bg-cyan-950/70 dark:text-cyan-300'
                          }`}
                        >
                          {t.isGlobal ? <Globe size={10} /> : <User size={10} />}
                          {t.isGlobal ? 'Global Madrasah' : 'Template Pribadi'}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-bold">
                          {t.category}
                        </span>
                        {t.scopeRole && (
                          <span className="px-2 py-0.5 rounded-full bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300 text-[10px] font-bold">
                            Role: {t.scopeRole}
                          </span>
                        )}
                        {!t.isActive && (
                          <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-600 text-[10px] font-bold">
                            Nonaktif
                          </span>
                        )}
                      </div>
                      <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">{t.title}</h3>
                    </div>

                    {canEdit && (
                      <button
                        type="button"
                        onClick={async () => {
                          if (t.isGlobal && !navigator.onLine) {
                            toast.error('Mengubah status template global memerlukan koneksi online.');
                            return;
                          }
                          await updateTemplate(idOrUid, { isActive: !t.isActive });
                          toast.success(t.isActive ? 'Template dinonaktifkan' : 'Template diaktifkan');
                        }}
                        className="text-slate-500 hover:text-emerald-600 shrink-0"
                        title={t.isActive ? 'Nonaktifkan template' : 'Aktifkan template'}
                      >
                        {t.isActive ? <ToggleRight size={22} className="text-emerald-600" /> : <ToggleLeft size={22} />}
                      </button>
                    )}
                  </div>

                  <div className="rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-100 dark:border-slate-800 p-2.5 text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                    {renderHighlightedFormat(t.uraianFormat)}
                  </div>

                  {t.exampleOutput && (
                    <p className="text-[11px] text-slate-500">
                      Output / Hasil: <span className="font-semibold text-slate-700 dark:text-slate-300">{t.exampleOutput}</span>
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 flex-wrap">
                  <button
                    type="button"
                    disabled={!t.isActive}
                    onClick={() =>
                      navigate('/dashboard/lkh-generator/buat', {
                        state: {
                          prefillItem: {
                            sourceType: 'template',
                            sourceRefKey: `template:${idOrUid}:${Date.now()}`,
                            groupLabel: t.category,
                            kegiatan: t.category,
                            uraian: t.uraianFormat,
                            outputText: t.exampleOutput || 'Dokumentasi Kegiatan',
                          },
                        },
                      })
                    }
                    className="min-h-[36px] px-3 py-1.5 rounded-xl bg-cyan-50 dark:bg-cyan-950/50 text-cyan-800 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800/50 text-xs font-bold hover:bg-cyan-100 disabled:opacity-50 flex items-center gap-1"
                  >
                    <Sparkles size={13} />
                    Gunakan di Generator
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={async () => {
                        await duplicateTemplate(idOrUid);
                        toast.success('Template diduplikasi menjadi Template Pribadi Anda');
                      }}
                      className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                      title="Duplikasi menjadi template pribadi"
                    >
                      <Copy size={14} />
                    </button>
                    {canEdit ? (
                      <>
                        <button
                          type="button"
                          onClick={() => openModal(t)}
                          className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                          title="Edit template"
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(t)}
                          className="p-2 rounded-xl border border-rose-200 dark:border-rose-800/50 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                          title="Hapus template"
                        >
                          <Trash2 size={14} />
                        </button>
                      </>
                    ) : (
                      <span className="p-2 text-slate-400" title="Template global hanya dapat diedit oleh Admin">
                        <Lock size={14} />
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Add/Edit Template */}
      {modalOpen && (
        <div className="mp-mobile-overlay-center fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#111916] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                {editingTpl ? 'Edit Template LKH' : 'Buat Template LKH Baru'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-4 space-y-3 overflow-y-auto">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Nama Template *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Pembinaan Ekstrakurikuler Pramuka"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Kategori Kegiatan</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                  >
                    {categoryChoices.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                {isAdmin && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Target Role (Opsional)</label>
                    <select
                      value={scopeRole}
                      onChange={(e) => setScopeRole(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                    >
                      <option value="">Semua Pegawai</option>
                      <option value="guru">Guru</option>
                      <option value="wali_kelas">Wali Kelas</option>
                      <option value="pegawai_tu">Pegawai TU / Tendik</option>
                      <option value="pembina_ekstra">Pembina Ekstra</option>
                      <option value="kepala_madrasah">Kepala Madrasah</option>
                    </select>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Format Uraian Pekerjaan *</label>
                <div className="flex flex-wrap gap-1 mb-1.5">
                  {PLACEHOLDER_SUGGESTIONS.map((ph) => (
                    <button
                      key={ph}
                      type="button"
                      onClick={() => setUraianFormat((prev) => (prev ? `${prev} ${ph}` : ph))}
                      className="px-2 py-0.5 rounded-md bg-cyan-50 dark:bg-cyan-950/60 text-cyan-800 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800/40 text-[10px] font-bold hover:bg-cyan-100"
                    >
                      + {ph}
                    </button>
                  ))}
                </div>
                <textarea
                  rows={3}
                  required
                  value={uraianFormat}
                  onChange={(e) => setUraianFormat(e.target.value)}
                  placeholder="Melaksanakan pembinaan [Topik] bagi [Jumlah] siswa kelas [Kelas]..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Contoh Hasil / Output</label>
                <input
                  type="text"
                  value={exampleOutput}
                  onChange={(e) => setExampleOutput(e.target.value)}
                  placeholder="Contoh: Daftar Hadir & Foto Dokumentasi Pembinaan"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                />
              </div>

              <div className="space-y-2 pt-1">
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                  <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="rounded text-cyan-600" />
                  Template aktif (ditampilkan di Generator LKH)
                </label>

                {isAdmin && !editingTpl && (
                  <label className="flex items-center gap-2 text-xs font-semibold text-blue-700 dark:text-blue-300 cursor-pointer">
                    <input type="checkbox" checked={isGlobal} onChange={(e) => setIsGlobal(e.target.checked)} className="rounded text-blue-600" />
                    Jadikan Template Global (tersedia untuk seluruh pegawai MandaApp)
                  </label>
                )}
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold">
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-cyan-600 text-white text-xs font-extrabold disabled:opacity-60"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Template'}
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
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">Hapus Template?</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Template <strong>"{deleteTarget.title}"</strong> akan dihapus. LKH yang pernah dibuat memakai template ini tetap aman.
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDeleteTarget(null)} className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold">
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (deleteTarget.isGlobal && !navigator.onLine) {
                    toast.error('Menghapus template global memerlukan koneksi internet.');
                    return;
                  }
                  await deleteTemplate(deleteTarget.id || deleteTarget.clientUid);
                  toast.success('Template dihapus');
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
