import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Compass, Target, CheckCircle2, CalendarClock, Send } from 'lucide-react';
import { apiClient } from '../../lib/api';

interface Props {
  studentId: string;
  studentName: string;
}

export const GuruWaliParentTab: React.FC<Props> = ({ studentId, studentName }) => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [masukan, setMasukan] = useState('');
  const [dukungan, setDukungan] = useState('');
  const [jadwal, setJadwal] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient<any>(`/parent-portal/student/${studentId}/guru-wali`);
      setData(res);
    } catch (e: any) {
      toast.error(e.message || 'Gagal memuat informasi pendampingan Guru Wali.');
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleConfirmPlan = async (rencanaId: string, status: 'setuju' | 'perlu_diskusi') => {
    setSubmitting(true);
    try {
      await apiClient(`/parent-portal/student/${studentId}/guru-wali/confirm`, {
        method: 'POST',
        data: {
          rencanaStudiId: rencanaId,
          jenisAktivitas: 'konfirmasi_rencana',
          tanggapanStatus: status,
          masukanOrangTua: masukan,
          dukunganKeluarga: dukungan,
        },
      });
      toast.success(status === 'setuju' ? 'Dukungan rencana studi anak tercatat.' : 'Permintaan diskusi diteruskan ke Guru Wali.');
      setMasukan('');
      setDukungan('');
      loadData();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestConsult = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!masukan.trim()) return toast.error('Tuliskan topik konsultasi terlebih dahulu.');
    setSubmitting(true);
    try {
      await apiClient(`/parent-portal/student/${studentId}/guru-wali/confirm`, {
        method: 'POST',
        data: {
          jenisAktivitas: 'permintaan_konsultasi',
          tanggapanStatus: 'perlu_diskusi',
          masukanOrangTua: masukan,
          dukunganKeluarga: dukungan,
          jadwalKonsultasi: jadwal,
        },
      });
      toast.success('Permintaan jadwal konsultasi terkirim ke Guru Wali.');
      setMasukan('');
      setDukungan('');
      setJadwal('');
      loadData();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="p-8 text-center text-xs text-gray-500">Memuat informasi Guru Wali...</div>;

  return (
    <div className="space-y-4 text-xs">
      {/* Guru Wali Info */}
      <div className="p-4 rounded-xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] shadow-xs">
        <h3 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
          <Compass size={16} className="text-indigo-600" /> Guru Wali Pendamping — {studentName}
        </h3>
        {data?.guruWali ? (
          <p className="mt-1 text-gray-600 dark:text-gray-300">
            Pendamping Resmi: <strong>{data.guruWali.guruName}</strong>
            {data.guruWali.guruPhone ? ` • Telp/WA: ${data.guruWali.guruPhone}` : ''}
          </p>
        ) : (
          <p className="mt-1 text-gray-400">Penugasan Guru Wali sedang diatur oleh pihak madrasah.</p>
        )}
      </div>

      {/* Rencana Studi Anak + Konfirmasi Ortu */}
      <div className="p-4 rounded-xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] shadow-xs space-y-3">
        <h3 className="text-sm font-bold text-gray-900 dark:text-white">Rencana Studi Setelah Tamat &amp; Konfirmasi Orang Tua</h3>
        {(data?.rencanaStudi || []).length === 0 ? (
          <p className="text-gray-400">Anak belum menetapkan rencana studi lanjut.</p>
        ) : (
          <div className="space-y-3">
            {data.rencanaStudi.map((r: any) => (
              <div key={r.id} className="p-3.5 rounded-xl bg-indigo-50/40 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/50 space-y-2">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="font-extrabold uppercase text-[11px] text-indigo-800 dark:text-indigo-300">
                    {r.prioritasPilihan} • {r.jalurPascaLulus}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-white dark:bg-[#1a1a1a] text-[10px] font-bold">
                    Status Ortu: {r.statusPersetujuanOrtu}
                  </span>
                </div>
                <div className="font-bold text-sm text-gray-900 dark:text-white">
                  {r.masterPtName || r.namaPtCustom || '-'} — {r.masterProdiName || r.namaProdiMinat || r.kategoriBidangUtama || '-'}
                </div>
                {r.alasanMemilih && <p className="text-gray-600 dark:text-gray-300">Alasan anak: {r.alasanMemilih}</p>}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  <input value={masukan} onChange={(e) => setMasukan(e.target.value)} placeholder="Masukan/pesan orang tua..." className="px-3 py-1.5 rounded-lg border border-gray-200 dark:border-[#333] bg-white dark:bg-[#0a0a0a]" />
                  <input value={dukungan} onChange={(e) => setDukungan(e.target.value)} placeholder="Bentuk dukungan keluarga..." className="px-3 py-1.5 rounded-lg border border-gray-200 dark:border-[#333] bg-white dark:bg-[#0a0a0a]" />
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" disabled={submitting} onClick={() => handleConfirmPlan(r.id, 'setuju')} className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white font-bold inline-flex items-center gap-1">
                    <CheckCircle2 size={12} /> Diketahui &amp; Mendukung
                  </button>
                  <button type="button" disabled={submitting} onClick={() => handleConfirmPlan(r.id, 'perlu_diskusi')} className="px-3 py-1.5 rounded-lg bg-amber-600 text-white font-bold">
                    Perlu Diskusi dengan Guru Wali
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Target PDP */}
      <div className="p-4 rounded-xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] shadow-xs space-y-2">
        <h3 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
          <Target size={15} className="text-teal-600" /> Target Pengembangan Diri Anak
        </h3>
        {(data?.targetsPdp || []).length === 0 ? (
          <p className="text-gray-400">Belum ada target pengembangan diri tercatat.</p>
        ) : (
          <div className="space-y-2">
            {data.targetsPdp.map((t: any) => (
              <div key={t.id} className="p-3 rounded-lg bg-gray-50 dark:bg-[#171717] space-y-1">
                <div className="flex justify-between font-bold">
                  <span>{t.namaTarget}</span>
                  <span className="text-emerald-700 dark:text-emerald-400">{t.persentaseProgres}%</span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-gray-200 dark:bg-[#222]">
                  <div className="h-full bg-emerald-600 rounded-full" style={{ width: `${t.persentaseProgres}%` }} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Shared Journals Only */}
      {(data?.jurnalDibagikan || []).length > 0 && (
        <div className="p-4 rounded-xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] shadow-xs space-y-2">
          <h3 className="text-sm font-bold text-gray-900 dark:text-white">Ringkasan Pendampingan Dibagikan Guru Wali</h3>
          {data.jurnalDibagikan.map((j: any) => (
            <div key={j.id} className="p-3 rounded-lg bg-emerald-50/40 dark:bg-emerald-950/10 border border-emerald-100 dark:border-emerald-900/40">
              <div className="flex justify-between font-bold">
                <span>{j.topikPembahasan}</span>
                <span className="text-gray-400 font-mono">{j.tanggal}</span>
              </div>
              <p className="text-emerald-800 dark:text-emerald-300 mt-1">Hal positif: {j.halPositif}</p>
              {j.rencanaTindakLanjut && <p className="text-gray-600 dark:text-gray-400 mt-0.5">Tindak lanjut: {j.rencanaTindakLanjut}</p>}
            </div>
          ))}
        </div>
      )}

      {/* Form Pengajuan Konsultasi */}
      <form onSubmit={handleRequestConsult} className="p-4 rounded-xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] shadow-xs space-y-2.5">
        <h3 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
          <CalendarClock size={15} className="text-teal-600" /> Ajukan Konsultasi dengan Guru Wali
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input value={masukan} onChange={(e) => setMasukan(e.target.value)} placeholder="Topik atau hal yang ingin dikonsultasikan..." className="px-3 py-2 rounded-lg border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#0a0a0a]" />
          <input type="date" value={jadwal} onChange={(e) => setJadwal(e.target.value)} className="px-3 py-2 rounded-lg border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#0a0a0a]" />
        </div>
        <button type="submit" disabled={submitting} className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-bold inline-flex items-center gap-1.5">
          <Send size={12} /> Kirim Permintaan Konsultasi
        </button>
      </form>
    </div>
  );
};
