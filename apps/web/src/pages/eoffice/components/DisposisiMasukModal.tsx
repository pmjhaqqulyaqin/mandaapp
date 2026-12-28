import React, { useState, useEffect } from 'react';
import { apiClient } from '../../../lib/api';
import { toast } from 'sonner';
import { X, Send, CheckCircle2, Clock, Printer } from 'lucide-react';
import { DISPOSISI_PETUNJUK_DEFAULT, DISPOSISI_UNITS_DEFAULT } from '../utils';

interface DisposisiMasukModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  onPrint?: (surat: any) => void;
  surat: any | null;
  canCreateDisposisi: boolean;
  currentUserId?: string;
}

export const DisposisiMasukModal = ({
  isOpen,
  onClose,
  onSuccess,
  onPrint,
  surat,
  canCreateDisposisi,
  currentUserId,
}: DisposisiMasukModalProps) => {
  const [recipients, setRecipients] = useState<any[]>([]);
  const [selectedUnits, setSelectedUnits] = useState<string[]>([]);
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [selectedPetunjuk, setSelectedPetunjuk] = useState<string[]>(['Untuk Diketahui']);
  const [catatan, setCatatan] = useState('');
  const [batasWaktu, setBatasWaktu] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [completionNotes, setCompletionNotes] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!isOpen) return;
    setSelectedUnits([]);
    setSelectedUserIds([]);
    setSelectedPetunjuk(['Proses Lebih Lanjut']);
    setCatatan('');
    setBatasWaktu('');

    if (canCreateDisposisi) {
      apiClient<any[]>('/eoffice/ref/penerima-disposisi', { method: 'GET' })
        .then((res) => setRecipients(Array.isArray(res) ? res : []))
        .catch(() => {});
    }
  }, [isOpen, canCreateDisposisi, surat?.id]);

  if (!isOpen || !surat) return null;

  const toggleItem = (arr: string[], setter: (v: string[]) => void, val: string) => {
    setter(arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val]);
  };

  const handleSubmitDisposisi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedUnits.length === 0 && !catatan.trim()) {
      return toast.error('Pilih minimal satu unit tujuan disposisi atau isi catatan.');
    }
    setSubmitting(true);
    try {
      await apiClient(`/eoffice/surat-masuk/${surat.id}/disposisi`, {
        method: 'POST',
        data: {
          kepadaUnitList: selectedUnits,
          kepadaUserIds: selectedUserIds,
          petunjukList: selectedPetunjuk,
          catatan,
          batasWaktu: batasWaktu || undefined,
        },
      });
      toast.success('Disposisi elektronik berhasil diteruskan!');
      onSuccess();
      onClose();
    } catch (err: any) {
      toast.error(err?.message || 'Gagal mengirim disposisi');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateLogStatus = async (logId: string, statusTindakLanjut: string) => {
    try {
      await apiClient(`/eoffice/disposisi/${logId}/status`, {
        method: 'PUT',
        data: {
          statusTindakLanjut,
          catatanPenyelesaian: completionNotes[logId] || undefined,
        },
      });
      toast.success(`Status tindak lanjut diperbarui ke "${statusTindakLanjut}".`);
      onSuccess();
      onClose();
    } catch (err: any) {
      toast.error(err?.message || 'Gagal memperbarui status disposisi');
    }
  };

  const logs: any[] = Array.isArray(surat.disposisiLogs) ? surat.disposisiLogs : [];

  return (
    <div
      className="mp-mobile-overlay-center fixed inset-0 z-[2050] flex items-center justify-center p-3 sm:p-4 print:hidden"
      onClick={onClose}
    >
      <div className="fixed inset-0 bg-black/55 backdrop-blur-sm" aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Disposisi Elektronik Surat Masuk"
        data-mp-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 w-full max-w-3xl max-h-[92dvh] bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-3xl sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col"
      >
        <div className="px-5 py-4 border-b border-[#DCE5E0] dark:border-[#273B31] flex justify-between items-center shrink-0">
          <div className="min-w-0">
            <h3 className="text-base sm:text-lg font-bold text-[#0F1F18] dark:text-[#EDF4F0] truncate">
              Disposisi Surat Masuk — {surat.nomorAgenda}
            </h3>
            <p className="text-xs text-[#4A6156] dark:text-[#9BB2A7] truncate">
              {surat.pengirim} • {surat.perihal}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {onPrint && (
              <button
                type="button"
                onClick={() => onPrint(surat)}
                className="h-9 px-3 rounded-xl bg-[#EAF4EF] dark:bg-[#182921] text-[#059669] dark:text-[#34D399] text-xs font-bold flex items-center gap-1.5"
              >
                <Printer size={14} /> Cetak Lembar
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup"
              className="w-10 h-10 rounded-xl flex items-center justify-center text-[#4A6156] hover:bg-[#F2F6F4] dark:hover:bg-[#182921]"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-5 flex-1 min-h-0 overflow-y-auto custom-scrollbar space-y-5">
          {/* Riwayat Disposisi */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#4A6156] dark:text-[#9BB2A7]">
              Riwayat &amp; Tindak Lanjut Disposisi ({logs.length})
            </h4>
            {logs.length === 0 ? (
              <div className="p-4 rounded-2xl bg-[#F2F6F4] dark:bg-[#0A110E] text-xs text-[#4A6156] dark:text-[#9BB2A7]">
                Belum ada instruksi disposisi elektronik tercatat pada surat ini.
              </div>
            ) : (
              <div className="space-y-2.5">
                {logs.map((log) => {
                  const canUpdateThis =
                    canCreateDisposisi ||
                    (currentUserId && Array.isArray(log.kepadaUserIds) && log.kepadaUserIds.includes(currentUserId));
                  return (
                    <div
                      key={log.id}
                      className="p-3.5 rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4]/60 dark:bg-[#0A110E] space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-xs font-bold text-[#0F1F18] dark:text-[#EDF4F0]">
                          Dari: {log.dariName || log.dariJabatan}
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            log.statusTindakLanjut === 'selesai'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : log.statusTindakLanjut === 'diproses'
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                              : 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300'
                          }`}
                        >
                          {log.statusTindakLanjut}
                        </span>
                      </div>
                      <div className="text-xs text-[#4A6156] dark:text-[#9BB2A7]">
                        <strong>Kepada:</strong> {(log.kepadaUnitList || []).join(', ') || '-'}
                      </div>
                      {Array.isArray(log.petunjukList) && log.petunjukList.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {log.petunjukList.map((pt: string) => (
                            <span
                              key={pt}
                              className="px-2 py-0.5 rounded-lg bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] text-[11px] font-semibold"
                            >
                              ✓ {pt}
                            </span>
                          ))}
                        </div>
                      )}
                      {log.catatan && (
                        <p className="text-xs text-[#0F1F18] dark:text-[#EDF4F0] bg-white dark:bg-[#121D18] p-2.5 rounded-xl border border-[#DCE5E0]/70 dark:border-[#273B31]">
                          {log.catatan}
                        </p>
                      )}
                      {log.catatanPenyelesaian && (
                        <p className="text-[11px] text-emerald-700 dark:text-emerald-300 font-semibold">
                          Laporan Penyelesaian: {log.catatanPenyelesaian}
                        </p>
                      )}
                      {canUpdateThis && log.statusTindakLanjut !== 'selesai' && (
                        <div className="pt-2 border-t border-[#DCE5E0]/70 dark:border-[#273B31] flex flex-col sm:flex-row gap-2">
                          <input
                            type="text"
                            placeholder="Catatan hasil tindak lanjut..."
                            value={completionNotes[log.id] || ''}
                            onChange={(e) => setCompletionNotes({ ...completionNotes, [log.id]: e.target.value })}
                            className="flex-1 min-h-[38px] px-3 py-1.5 rounded-xl bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] text-xs outline-none"
                          />
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleUpdateLogStatus(log.id, 'diproses')}
                              className="min-h-[38px] px-3 rounded-xl bg-amber-500 text-white text-xs font-bold flex items-center gap-1"
                            >
                              <Clock size={13} /> Diproses
                            </button>
                            <button
                              type="button"
                              onClick={() => handleUpdateLogStatus(log.id, 'selesai')}
                              className="min-h-[38px] px-3 rounded-xl bg-[#059669] text-white text-xs font-bold flex items-center gap-1"
                            >
                              <CheckCircle2 size={13} /> Selesai
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Form Disposisi Baru (Khusus Kamad / Ka. TU / Admin) */}
          {canCreateDisposisi && (
            <form onSubmit={handleSubmitDisposisi} className="space-y-4 pt-3 border-t border-[#DCE5E0] dark:border-[#273B31]">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#059669] dark:text-[#34D399]">
                Teruskan / Tambah Instruksi Disposisi Baru
              </h4>

              <div>
                <label className="block text-xs font-bold text-[#0F1F18] dark:text-[#EDF4F0] mb-1.5">
                  Diteruskan Kepada Unit Kerja (PMA Hal. 20)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {DISPOSISI_UNITS_DEFAULT.map((unit) => {
                    const checked = selectedUnits.includes(unit);
                    return (
                      <label
                        key={unit}
                        className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors ${
                          checked
                            ? 'bg-[#EAF4EF] dark:bg-[#182921] border-[#059669] text-[#065F46] dark:text-[#A7F3D0]'
                            : 'bg-[#F2F6F4]/70 dark:bg-[#0A110E] border-[#DCE5E0] dark:border-[#273B31]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleItem(selectedUnits, setSelectedUnits, unit)}
                          className="w-4 h-4 accent-[#059669]"
                        />
                        {unit}
                      </label>
                    );
                  })}
                </div>
              </div>

              {recipients.length > 0 && (
                <div>
                  <label className="block text-xs font-bold text-[#0F1F18] dark:text-[#EDF4F0] mb-1">
                    Beri Akses Akun Spesifik (Opsional — Penting untuk Surat Berderajat T/R/SR)
                  </label>
                  <div className="max-h-32 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1 p-2 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4]/50 dark:bg-[#0A110E]">
                    {recipients.map((r) => {
                      const checked = selectedUserIds.includes(r.id);
                      return (
                        <label key={r.id} className="flex items-center gap-2 text-xs py-1 px-2 rounded-lg hover:bg-white dark:hover:bg-[#121D18] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleItem(selectedUserIds, setSelectedUserIds, r.id)}
                            className="w-3.5 h-3.5 accent-[#059669]"
                          />
                          <span className="truncate">{r.name}</span>
                          <span className="text-[10px] text-[#4A6156] shrink-0">({r.role})</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-[#0F1F18] dark:text-[#EDF4F0] mb-1.5">
                  Petunjuk Disposisi (Checklist PMA)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {DISPOSISI_PETUNJUK_DEFAULT.map((pt) => {
                    const active = selectedPetunjuk.includes(pt);
                    return (
                      <button
                        key={pt}
                        type="button"
                        onClick={() => toggleItem(selectedPetunjuk, setSelectedPetunjuk, pt)}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                          active
                            ? 'bg-[#059669] text-white border-[#059669]'
                            : 'bg-[#F2F6F4] dark:bg-[#0A110E] border-[#DCE5E0] dark:border-[#273B31] text-[#0F1F18] dark:text-[#EDF4F0]'
                        }`}
                      >
                        {pt}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-[#4A6156] dark:text-[#9BB2A7] mb-1">
                    Catatan Pimpinan
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Instruksi tambahan kepala madrasah / Ka. TU..."
                    value={catatan}
                    onChange={(e) => setCatatan(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#F2F6F4] dark:bg-[#0A110E] border border-[#DCE5E0] dark:border-[#273B31] text-sm outline-none focus:border-[#059669]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#4A6156] dark:text-[#9BB2A7] mb-1">
                    Diajukan Kembali / Tenggat
                  </label>
                  <input
                    type="date"
                    value={batasWaktu}
                    onChange={(e) => setBatasWaktu(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#F2F6F4] dark:bg-[#0A110E] border border-[#DCE5E0] dark:border-[#273B31] text-sm outline-none focus:border-[#059669]"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-sm font-bold flex items-center gap-2 disabled:opacity-60"
                >
                  <Send size={15} />
                  {submitting ? 'Mengirim Disposisi...' : 'Simpan & Kirim Disposisi'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
