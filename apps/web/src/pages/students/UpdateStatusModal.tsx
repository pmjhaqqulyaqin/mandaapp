import React, { useState, useEffect } from 'react';
import { Button } from '@mandaapp/ui/src/components/Button';
import { Modal } from '@mandaapp/ui/src/components/Modal';
import { UserCog, Loader2, Info } from 'lucide-react';
import { toast } from 'sonner';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  student: any | null;
  apiClient: any;
  onSuccess: () => void;
}

const NON_ACTIVE_OPTIONS = ['Mutasi', 'Keluar', 'DO'];

export const UpdateStatusModal: React.FC<Props> = ({ isOpen, onClose, student, apiClient, onSuccess }) => {
  const [status, setStatus] = useState('Aktif');
  const [toSchool, setToSchool] = useState('');
  const [reason, setReason] = useState('');
  const [effectiveDate, setEffectiveDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen && student) {
      setStatus(student.status || 'Aktif');
      setToSchool('');
      setReason('');
      setEffectiveDate(new Date().toISOString().slice(0, 10));
    }
  }, [isOpen, student]);

  const isDeparting = NON_ACTIVE_OPTIONS.includes(status);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!student) return;
    setSaving(true);
    try {
      await apiClient(`/students/${student.id}`, {
        method: 'PUT',
        data: {
          status,
          ...(isDeparting
            ? {
                mutationToSchool: toSchool || undefined,
                mutationReason: reason || undefined,
                mutationEffectiveDate: effectiveDate || undefined,
              }
            : {}),
        },
      });
      toast.success(
        isDeparting
          ? `Status diperbarui ke ${status} dan dicatat ke Menu Data Mutasi periode berjalan.`
          : 'Status siswa berhasil diaktifkan kembali.'
      );
      onSuccess();
      onClose();
    } catch (err: any) {
      toast.error('Gagal merubah status: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Update Status Akademik" description="Ubah status siswa jika berhalangan melanjutkan akademik reguler (Mutasi Keluar / DO).">
      <form onSubmit={handleSubmit} className="space-y-4">
        {student && (
          <div className="bg-blue-50 dark:bg-blue-900/20 text-blue-800 dark:text-blue-300 p-3 rounded-lg flex items-start gap-3">
            <UserCog size={20} className="mt-0.5 shrink-0" />
            <div>
              <p className="font-semibold text-sm">{student.fullName}</p>
              <p className="text-xs opacity-80">Update status keadministrasian untuk siswa ini ({student.className || 'Tanpa Rombel'}).</p>
            </div>
          </div>
        )}
        
        <div className="space-y-1.5">
          <label className="text-sm font-medium text-text-primary dark:text-text-darkPrimary">Pilih Status Baru</label>
          <select className="w-full h-10 rounded-lg border border-gray-200 dark:border-[#333] bg-white dark:bg-[#1a1a1a] px-3 text-sm outline-none focus:ring-2 focus:ring-primary/30"
            value={status} onChange={e => setStatus(e.target.value)}>
            <option value="Aktif">Aktif</option>
            <option value="Mutasi">Mutasi (Pindah Sekolah)</option>
            <option value="Keluar">Keluar / Mengundurkan Diri</option>
            <option value="DO">Berhenti (Drop Out)</option>
          </select>
        </div>

        {isDeparting && (
          <div className="space-y-3 rounded-xl border border-amber-200 dark:border-amber-800/40 bg-amber-50/60 dark:bg-amber-950/20 p-3">
            <div className="flex items-start gap-2 text-xs text-amber-800 dark:text-amber-200">
              <Info size={15} className="mt-0.5 shrink-0" />
              <span>Siswa berstatus <strong>{status}</strong> akan otomatis dicatat di <strong>Menu Data Mutasi</strong> periode berjalan dan tidak ikut ditransisikan ke semester berikutnya.</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-text-secondary mb-1">Tanggal Efektif</label>
                <input
                  type="date"
                  value={effectiveDate}
                  onChange={e => setEffectiveDate(e.target.value)}
                  className="w-full h-9 rounded-lg border border-gray-200 dark:border-[#333] bg-white dark:bg-[#1a1a1a] px-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-text-secondary mb-1">Sekolah Tujuan (Opsional)</label>
                <input
                  type="text"
                  value={toSchool}
                  onChange={e => setToSchool(e.target.value)}
                  placeholder="Contoh: SMAN 1 Selong"
                  className="w-full h-9 rounded-lg border border-gray-200 dark:border-[#333] bg-white dark:bg-[#1a1a1a] px-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-text-secondary mb-1">Alasan / Keterangan (Opsional)</label>
              <input
                type="text"
                value={reason}
                onChange={e => setReason(e.target.value)}
                placeholder="Contoh: Pindah mengikuti tugas orang tua"
                className="w-full h-9 rounded-lg border border-gray-200 dark:border-[#333] bg-white dark:bg-[#1a1a1a] px-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-4 border-t border-gray-100 dark:border-[#222]">
          <Button type="button" variant="ghost" onClick={onClose}>Batal</Button>
          <Button type="submit" disabled={saving || status === student?.status} className="flex items-center gap-1.5">
            {saving ? <Loader2 size={16} className="animate-spin" /> : null} Simpan Status
          </Button>
        </div>
      </form>
    </Modal>
  );
};
