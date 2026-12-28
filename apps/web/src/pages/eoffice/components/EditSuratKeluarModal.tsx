import React, { useState, useEffect } from 'react';
import { apiClient } from '../../../lib/api';
import { toast } from 'sonner';
import { X, Lock } from 'lucide-react';
import { SATUAN_LAMPIRAN_OPTIONS, SIFAT_OPTIONS } from '../utils';

interface EditSuratKeluarModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  surat: any | null;
}

export const EditSuratKeluarModal = ({ isOpen, onClose, onSuccess, surat }: EditSuratKeluarModalProps) => {
  const [formData, setFormData] = useState({
    perihal: '',
    tujuan: '',
    sifat: 'Biasa',
    jumlahLampiran: 0,
    satuanLampiran: 'lembar',
    nomorSalinan: '',
    keteranganAkses: '',
  });

  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen && surat) {
      setFormData({
        perihal: surat.perihal || '',
        tujuan: surat.tujuan || '',
        sifat: surat.sifat || 'Biasa',
        jumlahLampiran: Number(surat.jumlahLampiran) || 0,
        satuanLampiran: surat.satuanLampiran || 'lembar',
        nomorSalinan: surat.nomorSalinan || '',
        keteranganAkses: surat.keteranganAkses || '',
      });
    }
  }, [isOpen, surat]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!surat) return;
    setLoading(true);
    try {
      await apiClient(`/eoffice/surat-keluar/${surat.id}`, { method: 'PUT', data: formData });
      toast.success('Metadata surat keluar berhasil diperbarui!');
      onSuccess();
      onClose();
    } catch (err: any) {
      toast.error(err?.message || 'Gagal memperbarui data surat');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen || !surat) return null;

  return (
    <div
      className="mp-mobile-overlay-center fixed inset-0 z-[2050] flex items-center justify-center p-3 sm:p-4 print:hidden"
      onClick={onClose}
    >
      <div className="fixed inset-0 bg-black/55 backdrop-blur-sm" aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Edit Data Surat Keluar"
        data-mp-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 w-full max-w-lg max-h-[90dvh] bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-3xl sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col"
      >
        <div className="px-5 py-4 border-b border-[#DCE5E0] dark:border-[#273B31] flex justify-between items-center shrink-0">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-[#0F1F18] dark:text-[#EDF4F0]">
              Edit Metadata Surat Keluar
            </h3>
            <p className="text-xs text-[#4A6156] dark:text-[#9BB2A7] flex items-center gap-1 mt-0.5">
              <Lock size={11} /> Nomor terbit tidak dapat diubah untuk keutuhan arsip
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="w-10 h-10 rounded-xl flex items-center justify-center text-[#4A6156] hover:bg-[#F2F6F4] dark:hover:bg-[#182921] transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-4 sm:p-5 flex-1 min-h-0 overflow-y-auto custom-scrollbar space-y-4">
          <div className="p-3 rounded-xl bg-[#EAF4EF] dark:bg-[#182921] border border-[#059669]/25">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#065F46] dark:text-[#A7F3D0] block">
              Nomor Resmi Arsip
            </span>
            <span className="font-mono font-bold text-sm text-[#0F1F18] dark:text-[#EDF4F0] break-all">
              {surat.nomorLengkap}
            </span>
          </div>

          <form id="edit-keluar-form" onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#4A6156] dark:text-[#9BB2A7] mb-1">
                Perihal / Tentang *
              </label>
              <input
                type="text"
                placeholder="Perihal surat..."
                className="w-full min-h-[44px] bg-[#F2F6F4] dark:bg-[#0A110E] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl px-3.5 py-2.5 text-sm text-[#0F1F18] dark:text-[#EDF4F0] outline-none focus:border-[#059669]"
                value={formData.perihal}
                onChange={(e) => setFormData({ ...formData, perihal: e.target.value })}
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#4A6156] dark:text-[#9BB2A7] mb-1">
                  Tujuan
                </label>
                <input
                  type="text"
                  placeholder="Kepada Yth..."
                  className="w-full min-h-[44px] bg-[#F2F6F4] dark:bg-[#0A110E] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl px-3.5 py-2.5 text-sm text-[#0F1F18] dark:text-[#EDF4F0] outline-none focus:border-[#059669]"
                  value={formData.tujuan}
                  onChange={(e) => setFormData({ ...formData, tujuan: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#4A6156] dark:text-[#9BB2A7] mb-1">
                  Sifat Penyampaian
                </label>
                <select
                  value={formData.sifat}
                  onChange={(e) => setFormData({ ...formData, sifat: e.target.value })}
                  className="w-full min-h-[44px] bg-[#F2F6F4] dark:bg-[#0A110E] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl px-3 py-2 text-sm text-[#0F1F18] dark:text-[#EDF4F0] outline-none focus:border-[#059669]"
                >
                  {SIFAT_OPTIONS.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#4A6156] dark:text-[#9BB2A7] mb-1">
                  Jumlah Lampiran
                </label>
                <input
                  type="number"
                  min={0}
                  value={formData.jumlahLampiran}
                  onChange={(e) => setFormData({ ...formData, jumlahLampiran: Math.max(0, Number(e.target.value) || 0) })}
                  className="w-full min-h-[44px] bg-[#F2F6F4] dark:bg-[#0A110E] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl px-3.5 py-2.5 text-sm text-[#0F1F18] dark:text-[#EDF4F0] outline-none focus:border-[#059669]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#4A6156] dark:text-[#9BB2A7] mb-1">
                  Satuan Lampiran
                </label>
                <select
                  value={formData.satuanLampiran}
                  onChange={(e) => setFormData({ ...formData, satuanLampiran: e.target.value })}
                  className="w-full min-h-[44px] bg-[#F2F6F4] dark:bg-[#0A110E] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl px-3 py-2 text-sm text-[#0F1F18] dark:text-[#EDF4F0] outline-none focus:border-[#059669]"
                >
                  {SATUAN_LAMPIRAN_OPTIONS.map((sat) => (
                    <option key={sat} value={sat}>{sat}</option>
                  ))}
                </select>
              </div>
            </div>

            {(surat.derajatKode === 'R' || surat.derajatKode === 'SR' || surat.derajatKode === 'T') && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#4A6156] dark:text-[#9BB2A7] mb-1">
                    Nomor Salinan
                  </label>
                  <input
                    type="text"
                    placeholder="SALINAN / SALINAN 1"
                    value={formData.nomorSalinan}
                    onChange={(e) => setFormData({ ...formData, nomorSalinan: e.target.value })}
                    className="w-full min-h-[44px] bg-[#F2F6F4] dark:bg-[#0A110E] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl px-3.5 py-2.5 text-sm text-[#0F1F18] dark:text-[#EDF4F0] outline-none focus:border-[#059669]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#4A6156] dark:text-[#9BB2A7] mb-1">
                    Catatan Distribusi / Akses
                  </label>
                  <input
                    type="text"
                    value={formData.keteranganAkses}
                    onChange={(e) => setFormData({ ...formData, keteranganAkses: e.target.value })}
                    className="w-full min-h-[44px] bg-[#F2F6F4] dark:bg-[#0A110E] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl px-3.5 py-2.5 text-sm text-[#0F1F18] dark:text-[#EDF4F0] outline-none focus:border-[#059669]"
                  />
                </div>
              </div>
            )}
          </form>
        </div>

        <div className="px-5 py-3.5 border-t border-[#DCE5E0] dark:border-[#273B31] flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 bg-[#F2F6F4]/60 dark:bg-[#0A110E] shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] sm:min-h-[40px] px-5 py-2 rounded-xl font-semibold text-sm text-[#4A6156] dark:text-[#9BB2A7] hover:bg-gray-200/60 dark:hover:bg-[#182921] transition-colors"
          >
            Batal
          </button>
          <button
            type="submit"
            form="edit-keluar-form"
            disabled={loading}
            className="min-h-[44px] sm:min-h-[40px] px-6 py-2 rounded-xl font-semibold text-sm text-white bg-[#059669] hover:bg-[#047857] shadow-md flex items-center justify-center gap-2 active:scale-95 transition-all disabled:opacity-60"
          >
            {loading ? 'Menyimpan...' : 'Simpan Perubahan'}
          </button>
        </div>
      </div>
    </div>
  );
};
