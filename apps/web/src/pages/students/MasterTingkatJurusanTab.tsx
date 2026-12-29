import React, { useState } from 'react';
import { Button } from '@mandaapp/ui/src/components/Button';
import { Input } from '@mandaapp/ui/src/components/Input';
import { Modal } from '@mandaapp/ui/src/components/Modal';
import { ConfirmSheet } from '../../components/mobile/ConfirmSheet';
import { toast } from 'sonner';
import {
  BookOpen,
  CheckCircle2,
  Edit2,
  Layers,
  Lock,
  Plus,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type { MasterJurusanItem, MasterTingkatItem } from './types';

interface Props {
  tingkatList: MasterTingkatItem[];
  jurusanList: MasterJurusanItem[];
  defaultCapacity: number;
  isReadOnly: boolean;
  isAdmin?: boolean;
  apiClient: any;
  onRefreshMasters: () => void;
}

export const MasterTingkatJurusanTab: React.FC<Props> = ({
  tingkatList,
  jurusanList,
  defaultCapacity,
  isReadOnly,
  isAdmin,
  apiClient,
  onRefreshMasters,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MasterJurusanItem | null>(null);
  const [form, setForm] = useState({
    kodeJurusan: '',
    namaJurusan: '',
    kurikulum: 'Kurikulum Merdeka',
    deskripsi: '',
    isActive: true,
  });
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<MasterJurusanItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const openModal = (item?: MasterJurusanItem) => {
    if (isReadOnly) {
      toast.error('Mode arsip hanya baca. Kembali ke periode aktif untuk mengubah master peminatan.');
      return;
    }
    if (item) {
      setEditing(item);
      setForm({
        kodeJurusan: item.kodeJurusan,
        namaJurusan: item.namaJurusan,
        kurikulum: item.kurikulum || 'Kurikulum Merdeka',
        deskripsi: item.deskripsi || '',
        isActive: item.isActive,
      });
    } else {
      setEditing(null);
      setForm({
        kodeJurusan: '',
        namaJurusan: '',
        kurikulum: 'Kurikulum Merdeka',
        deskripsi: '',
        isActive: true,
      });
    }
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await apiClient(`/classes/masters/jurusan/${editing.id}`, {
          method: 'PUT',
          data: form,
        });
        toast.success('Peminatan berhasil diperbarui.');
      } else {
        await apiClient('/classes/masters/jurusan', {
          method: 'POST',
          data: form,
        });
        toast.success('Peminatan baru berhasil ditambahkan.');
      }
      setModalOpen(false);
      onRefreshMasters();
    } catch (err: any) {
      toast.error(err.message || 'Gagal menyimpan peminatan.');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiClient(`/classes/masters/jurusan/${deleteTarget.id}`, { method: 'DELETE' });
      toast.success(`Peminatan "${deleteTarget.namaJurusan}" dihapus.`);
      setDeleteTarget(null);
      onRefreshMasters();
    } catch (err: any) {
      toast.error(err.message || 'Gagal menghapus peminatan.');
    } finally {
      setDeleting(false);
    }
  };

  const toggleActive = async (item: MasterJurusanItem) => {
    if (isReadOnly) return;
    try {
      await apiClient(`/classes/masters/jurusan/${item.id}`, {
        method: 'PUT',
        data: { isActive: !item.isActive },
      });
      toast.success(`Peminatan "${item.namaJurusan}" ${item.isActive ? 'dinonaktifkan' : 'diaktifkan'}.`);
      onRefreshMasters();
    } catch (err: any) {
      toast.error(err.message || 'Gagal memperbarui status.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Aturan Regulasi & Kuota Keras */}
      <div className="rounded-2xl border border-emerald-200 dark:border-emerald-900/50 bg-[#EAF4EF]/80 dark:bg-[#14231C] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#059669] text-white flex items-center justify-center shrink-0 shadow-xs">
            <ShieldCheck size={20} />
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold text-[#0F1F18] dark:text-[#EDF4F0]">
                Standar EMIS 4.0, KMA 450/2024 &amp; Permendikbudristek 47/2023
              </h3>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#059669] text-white">
                <Lock size={11} /> Blokir Keras {defaultCapacity} Siswa/Rombel
              </span>
            </div>
            <p className="text-xs text-[#335144] dark:text-[#9BB2A7] leading-relaxed">
              Kelas <strong>X (Fase E)</strong> menggunakan struktur umum eksplorasi, sedangkan Kelas{' '}
              <strong>XI &amp; XII (Fase F)</strong> berjalan dengan <strong>Sistem Paket / Rombel Tetap</strong>.
              Setiap penempatan siswa, import, maupun pindah kelas otomatis diblokir jika melebihi kapasitas rombel ({defaultCapacity} siswa default).
            </p>
          </div>
        </div>
      </div>

      {/* Master Tingkat Statis */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <div className="w-1 h-5 bg-[#059669] rounded-full" />
          <h2 className="text-base font-bold text-[#0F1F18] dark:text-[#EDF4F0]">Master Tingkat Kelas &amp; Fase Kurikulum</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {tingkatList.map((t) => (
            <div
              key={t.id}
              className="bg-white dark:bg-[#121D18] rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] p-4 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3">
                <div
                  className={`w-11 h-11 rounded-xl flex items-center justify-center font-extrabold text-sm text-white shrink-0 ${
                    t.kode === 'X'
                      ? 'bg-gradient-to-br from-blue-500 to-blue-600'
                      : t.kode === 'XI'
                      ? 'bg-gradient-to-br from-emerald-500 to-emerald-600'
                      : 'bg-gradient-to-br from-amber-500 to-amber-600'
                  }`}
                >
                  {t.kode}
                </div>
                <div>
                  <p className="text-sm font-bold text-[#0F1F18] dark:text-[#EDF4F0]">
                    Tingkat {t.angka} ({t.namaTingkat})
                  </p>
                  <p className="text-xs text-[#4A6156] dark:text-[#9BB2A7] mt-0.5">
                    {t.fase === 'E' ? 'Umum / Fondasi Eksplorasi' : 'Peminatan Paket Fase F'}
                  </p>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 dark:bg-emerald-950/50 text-[#059669] dark:text-[#34D399] border border-emerald-200 dark:border-emerald-800/60 shrink-0">
                Fase {t.fase}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Master Peminatan / Jurusan */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-1 h-5 bg-[#059669] rounded-full" />
            <div>
              <h2 className="text-base font-bold text-[#0F1F18] dark:text-[#EDF4F0]">
                Master Peminatan / Jurusan (Sistem Paket)
              </h2>
              <p className="text-xs text-[#4A6156] dark:text-[#9BB2A7]">
                Digunakan untuk pengelompokan rombel dan sinkronisasi template Excel siswa.
              </p>
            </div>
          </div>
          <Button
            size="sm"
            disabled={isReadOnly}
            onClick={() => openModal()}
            className="flex items-center gap-1.5 self-start sm:self-auto"
          >
            <Plus size={15} /> Tambah Peminatan
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {jurusanList.map((j) => (
            <div
              key={j.id}
              className={`bg-white dark:bg-[#121D18] rounded-2xl border p-4 flex flex-col justify-between gap-3 transition-all ${
                j.isActive
                  ? 'border-[#DCE5E0] dark:border-[#273B31]'
                  : 'border-dashed border-gray-300 dark:border-gray-700 opacity-75'
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-xs font-bold bg-[#F2F6F4] dark:bg-[#182921] text-[#059669] dark:text-[#34D399] font-mono">
                      <Layers size={12} /> {j.kodeJurusan}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                        j.isActive
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                          : 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400'
                      }`}
                    >
                      {j.isActive ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={isReadOnly}
                      onClick={() => openModal(j)}
                      className="h-9 w-9 inline-flex items-center justify-center rounded-lg hover:bg-blue-50 dark:hover:bg-blue-950/30 text-[#4A6156] hover:text-blue-600 disabled:opacity-40"
                      title="Edit Peminatan"
                    >
                      <Edit2 size={14} />
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        disabled={isReadOnly}
                        onClick={() => setDeleteTarget(j)}
                        className="h-9 w-9 inline-flex items-center justify-center rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 text-[#4A6156] hover:text-red-600 disabled:opacity-40"
                        title="Hapus Peminatan"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#0F1F18] dark:text-[#EDF4F0]">{j.namaJurusan}</h3>
                  <p className="text-xs text-[#4A6156] dark:text-[#9BB2A7] mt-1 line-clamp-2">
                    {j.deskripsi || 'Peminatan pembelajaran pada madrasah.'}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2.5 border-t border-[#DCE5E0] dark:border-[#273B31] text-xs">
                <span className="inline-flex items-center gap-1 text-[#4A6156] dark:text-[#9BB2A7]">
                  <BookOpen size={12} /> {j.kurikulum}
                </span>
                <button
                  type="button"
                  disabled={isReadOnly}
                  onClick={() => toggleActive(j)}
                  className="inline-flex items-center gap-1 font-semibold text-[#059669] dark:text-[#34D399] hover:underline disabled:opacity-40"
                >
                  <CheckCircle2 size={12} /> {j.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Peminatan / Jurusan' : 'Tambah Peminatan Baru'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#0F1F18] dark:text-[#EDF4F0]">Kode *</label>
              <Input
                required
                placeholder="IPA / IPS"
                value={form.kodeJurusan}
                onChange={(e) => setForm({ ...form, kodeJurusan: e.target.value.toUpperCase() })}
              />
            </div>
            <div className="sm:col-span-2 space-y-1">
              <label className="text-xs font-semibold text-[#0F1F18] dark:text-[#EDF4F0]">Nama Peminatan *</label>
              <Input
                required
                placeholder="MIPA / Sains Terapan"
                value={form.namaJurusan}
                onChange={(e) => setForm({ ...form, namaJurusan: e.target.value })}
              />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#0F1F18] dark:text-[#EDF4F0]">Kurikulum Berlaku</label>
            <select
              className="w-full min-h-[44px] sm:min-h-[40px] rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] px-3 text-sm text-[#0F1F18] dark:text-[#EDF4F0]"
              value={form.kurikulum}
              onChange={(e) => setForm({ ...form, kurikulum: e.target.value })}
            >
              <option value="Kurikulum Merdeka">Kurikulum Merdeka</option>
              <option value="K13">Kurikulum 2013 (K13)</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#0F1F18] dark:text-[#EDF4F0]">Deskripsi</label>
            <textarea
              rows={2}
              className="w-full rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] px-3 py-2 text-sm text-[#0F1F18] dark:text-[#EDF4F0] outline-none focus:border-[#059669]"
              placeholder="Catatan keterangan peminatan..."
              value={form.deskripsi}
              onChange={(e) => setForm({ ...form, deskripsi: e.target.value })}
            />
          </div>
          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-3 border-t border-[#DCE5E0] dark:border-[#273B31]">
            <Button type="button" variant="ghost" onClick={() => setModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Menyimpan...' : 'Simpan Peminatan'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmSheet
        isOpen={!!deleteTarget}
        onClose={() => !deleting && setDeleteTarget(null)}
        onConfirm={confirmDelete}
        title="Hapus Peminatan?"
        message={`Peminatan "${deleteTarget?.namaJurusan || ''}" akan dihapus jika tidak lagi dipakai oleh rombel mana pun.`}
        confirmLabel="Ya, Hapus"
        cancelLabel="Batal"
        variant="danger"
        isLoading={deleting}
      />
    </div>
  );
};
