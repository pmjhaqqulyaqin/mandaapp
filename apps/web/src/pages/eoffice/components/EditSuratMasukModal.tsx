import React, { useState, useEffect } from 'react';
import { apiClient } from '../../../lib/api';
import { toast } from 'sonner';
import { X } from 'lucide-react';
import { DERAJAT_OPTIONS, DISPOSISI_UNITS_DEFAULT, SIFAT_OPTIONS } from '../utils';

interface EditSuratMasukModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  surat: any | null;
}

export const EditSuratMasukModal = ({ isOpen, onClose, onSuccess, surat }: EditSuratMasukModalProps) => {
  const [formData, setFormData] = useState({
    pengirim: '',
    nomorSuratAsli: '',
    tanggalSurat: '',
    perihal: '',
    statusDokumen: 'Asli',
    lampiranText: '',
    unitTujuan: '',
    sumberMedia: 'fisik',
    sifat: 'Biasa',
    derajat: 'B',
    statusDisposisi: 'menunggu',
    tanggalDiajukanKembali: '',
    tanggalPenyelesaian: '',
    penerimaEkspedisi: '',
    catatanPimpinan: '',
  });

  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen && surat) {
      setFormData({
        pengirim: surat.pengirim || '',
        nomorSuratAsli: surat.nomorSuratAsli || '',
        tanggalSurat: surat.tanggalSurat ? String(surat.tanggalSurat).slice(0, 10) : '',
        perihal: surat.perihal || '',
        statusDokumen: surat.statusDokumen || 'Asli',
        lampiranText: surat.lampiranText || '',
        unitTujuan: surat.unitTujuan || '',
        sumberMedia: surat.sumberMedia || 'fisik',
        sifat: surat.sifat || 'Biasa',
        derajat: surat.derajat || 'B',
        statusDisposisi: surat.statusDisposisi || 'menunggu',
        tanggalDiajukanKembali: surat.tanggalDiajukanKembali ? String(surat.tanggalDiajukanKembali).slice(0, 10) : '',
        tanggalPenyelesaian: surat.tanggalPenyelesaian ? String(surat.tanggalPenyelesaian).slice(0, 10) : '',
        penerimaEkspedisi: surat.penerimaEkspedisi || '',
        catatanPimpinan: surat.catatanPimpinan || '',
      });
    }
  }, [isOpen, surat]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!surat) return;
    setLoading(true);
    try {
      await apiClient(`/eoffice/surat-masuk/${surat.id}`, { method: 'PUT', data: formData });
      toast.success('Data surat masuk berhasil diperbarui!');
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
        aria-label="Edit Data Surat Masuk"
        data-mp-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 w-full max-w-xl max-h-[90dvh] bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-3xl sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col"
      >
        <div className="px-5 py-4 border-b border-[#DCE5E0] dark:border-[#273B31] flex justify-between items-center shrink-0">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-[#0F1F18] dark:text-[#EDF4F0]">
              Edit Surat Masuk ({surat.nomorAgenda})
            </h3>
            <p className="text-xs text-[#4A6156] dark:text-[#9BB2A7]">Perbarui metadata & pengendalian disposisi</p>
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

        <div className="p-4 sm:p-5 flex-1 min-h-0 overflow-y-auto custom-scrollbar">
          <form id="edit-masuk-form" onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#4A6156] dark:text-[#9BB2A7] mb-1">
                Pengirim / Asal Surat *
              </label>
              <input
                type="text"
                className="w-full min-h-[44px] bg-[#F2F6F4] dark:bg-[#0A110E] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl px-3.5 py-2.5 text-sm text-[#0F1F18] dark:text-[#EDF4F0] outline-none focus:border-[#059669]"
                value={formData.pengirim}
                onChange={(e) => setFormData({ ...formData, pengirim: e.target.value })}
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#4A6156] dark:text-[#9BB2A7] mb-1">
                  Nomor Surat Asli *
                </label>
                <input
                  type="text"
                  className="w-full min-h-[44px] bg-[#F2F6F4] dark:bg-[#0A110E] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl px-3.5 py-2.5 text-sm text-[#0F1F18] dark:text-[#EDF4F0] outline-none focus:border-[#059669]"
                  value={formData.nomorSuratAsli}
                  onChange={(e) => setFormData({ ...formData, nomorSuratAsli: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#4A6156] dark:text-[#9BB2A7] mb-1">
                  Tanggal Surat *
                </label>
                <input
                  type="date"
                  className="w-full min-h-[44px] bg-[#F2F6F4] dark:bg-[#0A110E] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl px-3.5 py-2.5 text-sm text-[#0F1F18] dark:text-[#EDF4F0] outline-none focus:border-[#059669]"
                  value={formData.tanggalSurat}
                  onChange={(e) => setFormData({ ...formData, tanggalSurat: e.target.value })}
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#4A6156] dark:text-[#9BB2A7] mb-1">
                Perihal / Tentang *
              </label>
              <input
                type="text"
                className="w-full min-h-[44px] bg-[#F2F6F4] dark:bg-[#0A110E] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl px-3.5 py-2.5 text-sm text-[#0F1F18] dark:text-[#EDF4F0] outline-none focus:border-[#059669]"
                value={formData.perihal}
                onChange={(e) => setFormData({ ...formData, perihal: e.target.value })}
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#4A6156] dark:text-[#9BB2A7] mb-1">
                  Status Naskah
                </label>
                <select
                  value={formData.statusDokumen}
                  onChange={(e) => setFormData({ ...formData, statusDokumen: e.target.value })}
                  className="w-full min-h-[44px] bg-[#F2F6F4] dark:bg-[#0A110E] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl px-3 py-2 text-sm text-[#0F1F18] dark:text-[#EDF4F0] outline-none focus:border-[#059669]"
                >
                  <option value="Asli">Asli</option>
                  <option value="Tembusan">Tembusan</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#4A6156] dark:text-[#9BB2A7] mb-1">
                  Sifat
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
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#4A6156] dark:text-[#9BB2A7] mb-1">
                  Keamanan
                </label>
                <select
                  value={formData.derajat}
                  onChange={(e) => setFormData({ ...formData, derajat: e.target.value })}
                  className="w-full min-h-[44px] bg-[#F2F6F4] dark:bg-[#0A110E] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl px-3 py-2 text-sm text-[#0F1F18] dark:text-[#EDF4F0] outline-none focus:border-[#059669]"
                >
                  {DERAJAT_OPTIONS.map((d) => (
                    <option key={d.code} value={d.code}>{d.label}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#4A6156] dark:text-[#9BB2A7] mb-1">
                  Unit Dituju
                </label>
                <input
                  type="text"
                  list="edit-unit-suggestions"
                  value={formData.unitTujuan}
                  onChange={(e) => setFormData({ ...formData, unitTujuan: e.target.value })}
                  className="w-full min-h-[44px] bg-[#F2F6F4] dark:bg-[#0A110E] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl px-3.5 py-2.5 text-sm text-[#0F1F18] dark:text-[#EDF4F0] outline-none focus:border-[#059669]"
                />
                <datalist id="edit-unit-suggestions">
                  {DISPOSISI_UNITS_DEFAULT.map((u) => (
                    <option key={u} value={u} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#4A6156] dark:text-[#9BB2A7] mb-1">
                  Lampiran
                </label>
                <input
                  type="text"
                  placeholder="Satu berkas"
                  value={formData.lampiranText}
                  onChange={(e) => setFormData({ ...formData, lampiranText: e.target.value })}
                  className="w-full min-h-[44px] bg-[#F2F6F4] dark:bg-[#0A110E] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl px-3.5 py-2.5 text-sm text-[#0F1F18] dark:text-[#EDF4F0] outline-none focus:border-[#059669]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#4A6156] dark:text-[#9BB2A7] mb-1">
                  Penerima Ekspedisi Unit
                </label>
                <input
                  type="text"
                  placeholder="Nama penerima di unit pengolah"
                  value={formData.penerimaEkspedisi}
                  onChange={(e) => setFormData({ ...formData, penerimaEkspedisi: e.target.value })}
                  className="w-full min-h-[44px] bg-[#F2F6F4] dark:bg-[#0A110E] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl px-3.5 py-2.5 text-sm text-[#0F1F18] dark:text-[#EDF4F0] outline-none focus:border-[#059669]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#4A6156] dark:text-[#9BB2A7] mb-1">
                  Tanggal Penyelesaian
                </label>
                <input
                  type="date"
                  value={formData.tanggalPenyelesaian}
                  onChange={(e) => setFormData({ ...formData, tanggalPenyelesaian: e.target.value })}
                  className="w-full min-h-[44px] bg-[#F2F6F4] dark:bg-[#0A110E] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl px-3.5 py-2.5 text-sm text-[#0F1F18] dark:text-[#EDF4F0] outline-none focus:border-[#059669]"
                />
              </div>
            </div>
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
            form="edit-masuk-form"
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
