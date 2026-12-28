import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { NotebookPen, ShieldAlert, CheckCircle2, ArrowRight, ArrowLeft } from 'lucide-react';
import { apiClient } from '../../lib/api';
import { useAcademicPeriod } from '../../contexts/AcademicPeriodContext';
import { todayWita } from './GuruWaliContext';

export const JurnalPendampinganPage: React.FC = () => {
  const { isReadOnlyArchive } = useAcademicPeriod();
  const [students, setStudents] = useState<any[]>([]);
  const [jurnals, setJurnals] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [form, setForm] = useState({
    studentId: '',
    tanggal: todayWita(),
    metodePertemuan: 'tatap_muka',
    statusPenyelesaian: 'selesai',
    topikPembahasan: '',
    halPositif: '',
    kondisiPerkembangan: '',
    kesepakatanMurid: '',
    rencanaTindakLanjut: '',
    jadwalPertemuanBerikutnya: '',
    perluPerhatianKhusus: false,
    bagikanRingkasanOrtu: false,
    rujukBk: false,
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [stus, jrs] = await Promise.all([
        apiClient<any[]>('/guru-wali/students'),
        apiClient<any[]>('/guru-wali/jurnal'),
      ]);
      setStudents(stus || []);
      setJurnals(jrs || []);
      if (stus && stus.length > 0 && !form.studentId) {
        setForm((p) => ({ ...p, studentId: stus[0].studentId }));
      }
    } catch (e: any) {
      toast.error(e.message || 'Gagal memuat jurnal pendampingan.');
    } finally {
      setLoading(false);
    }
  }, [form.studentId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isReadOnlyArchive) {
      return toast.error('Mode Arsip (Read-Only): Perubahan jurnal pendampingan dinonaktifkan pada periode arsip.');
    }
    if (!form.studentId) return toast.error('Pilih murid terlebih dahulu.');
    if (!form.topikPembahasan.trim() || !form.halPositif.trim()) {
      setStep(2);
      return toast.error('Topik pembahasan dan Hal Positif wajib diisi.');
    }
    try {
      await apiClient('/guru-wali/jurnal', { method: 'POST', data: form });
      toast.success(
        form.statusPenyelesaian === 'selesai'
          ? 'Jurnal tersimpan & otomatis disinkronkan menjadi draf LKH.'
          : 'Jurnal pendampingan tersimpan.'
      );
      setForm((p) => ({
        ...p,
        topikPembahasan: '',
        halPositif: '',
        kondisiPerkembangan: '',
        kesepakatanMurid: '',
        rencanaTindakLanjut: '',
        jadwalPertemuanBerikutnya: '',
        perluPerhatianKhusus: false,
        bagikanRingkasanOrtu: false,
        rujukBk: false,
      }));
      setStep(1);
      loadData();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-4">
      {/* Banner Privasi UU PDP */}
      <div className="p-3.5 rounded-2xl bg-rose-50/80 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/50 text-xs text-rose-900 dark:text-rose-200 flex items-start gap-2.5">
        <ShieldAlert size={16} className="shrink-0 mt-0.5 text-rose-600" />
        <div>
          <strong>Prinsip Pendekatan Apresiatif &amp; Batas Privasi UU PDP:</strong> Catatan Guru Wali berfokus pada penguatan potensi, kebiasaan positif, dan target belajar. Jika terindikasi krisis psikologis berat, konflik keluarga, atau kekerasan (<em>PMA 73/2022</em>), jangan tulis kronologi trauma di sini — centang <strong>Rujuk ke Unit BK</strong> pada Langkah 3.
        </div>
      </div>

      {/* Stepper Mobile-First 3 Langkah */}
      <form onSubmit={handleSubmit} className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] shadow-xs space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h1 className="text-sm font-extrabold text-gray-900 dark:text-white flex items-center gap-2">
            <NotebookPen size={16} className="text-teal-600" /> Catat Jurnal Pendampingan Cepat (3 Langkah)
          </h1>
          <div className="flex items-center gap-1 text-[11px] font-bold">
            {[1, 2, 3].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStep(s as 1 | 2 | 3)}
                className={`px-2.5 py-1 rounded-full ${
                  step === s ? 'bg-teal-700 text-white' : 'bg-gray-100 dark:bg-[#222] text-gray-500'
                }`}
              >
                Langkah {s}
              </button>
            ))}
          </div>
        </div>

        {step === 1 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="sm:col-span-2">
              <label className="font-bold">1. Pilih Murid Dampingan</label>
              <select
                value={form.studentId}
                onChange={(e) => setForm({ ...form, studentId: e.target.value })}
                className="mt-1 w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#0a0a0a]"
              >
                {students.length === 0 && <option value="">Belum ada murid dampingan</option>}
                {students.map((s) => (
                  <option key={s.studentId} value={s.studentId}>
                    {s.fullName} ({s.className || '-'})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="font-bold">Tanggal (WITA)</label>
              <input
                type="date"
                value={form.tanggal}
                onChange={(e) => setForm({ ...form, tanggal: e.target.value })}
                className="mt-1 w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#0a0a0a]"
              />
            </div>
            <div>
              <label className="font-bold">Metode Pertemuan</label>
              <select
                value={form.metodePertemuan}
                onChange={(e) => setForm({ ...form, metodePertemuan: e.target.value })}
                className="mt-1 w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#0a0a0a]"
              >
                <option value="tatap_muka">Tatap Muka Individual</option>
                <option value="kelompok">Kelompok Kecil</option>
                <option value="daring">Daring / Online</option>
                <option value="koordinasi_ortu">Koordinasi Orang Tua</option>
              </select>
            </div>
            <div>
              <label className="font-bold">Status Sesi</label>
              <select
                value={form.statusPenyelesaian}
                onChange={(e) => setForm({ ...form, statusPenyelesaian: e.target.value })}
                className="mt-1 w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#0a0a0a]"
              >
                <option value="selesai">Selesai (Auto-Sync Draf LKH)</option>
                <option value="berjalan">Berjalan</option>
                <option value="terjadwal">Terjadwal</option>
              </select>
            </div>
            <div className="sm:col-span-2 flex justify-end">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="px-4 py-2 rounded-xl bg-teal-700 text-white font-bold inline-flex items-center gap-1"
              >
                Lanjut Langkah 2 <ArrowRight size={13} />
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-3 text-xs">
            <div>
              <label className="font-bold">Topik Pembahasan *</label>
              <input
                value={form.topikPembahasan}
                onChange={(e) => setForm({ ...form, topikPembahasan: e.target.value })}
                placeholder="Mis. Evaluasi kedisiplinan pagi / Diskusi minat PTKIN..."
                className="mt-1 w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#0a0a0a]"
              />
            </div>
            <div>
              <label className="font-bold text-emerald-700 dark:text-emerald-400">Hal Positif &amp; Kekuatan Murid (Wajib KBC) *</label>
              <input
                value={form.halPositif}
                onChange={(e) => setForm({ ...form, halPositif: e.target.value })}
                placeholder="Apresiasi sikap, usaha, atau kemajuan positif yang diamati..."
                className="mt-1 w-full px-3 py-2.5 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50/40 dark:bg-emerald-950/10"
              />
            </div>
            <div>
              <label className="font-bold">Kondisi Perkembangan &amp; Kesepakatan</label>
              <textarea
                rows={2}
                value={form.kondisiPerkembangan}
                onChange={(e) => setForm({ ...form, kondisiPerkembangan: e.target.value })}
                placeholder="Ringkasan dialog dan langkah kesepakatan bersama..."
                className="mt-1 w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#0a0a0a]"
              />
            </div>
            <div className="flex justify-between">
              <button type="button" onClick={() => setStep(1)} className="px-4 py-2 rounded-xl border border-gray-200 dark:border-[#333] font-bold inline-flex items-center gap-1">
                <ArrowLeft size={13} /> Kembali
              </button>
              <button type="button" onClick={() => setStep(3)} className="px-4 py-2 rounded-xl bg-teal-700 text-white font-bold inline-flex items-center gap-1">
                Lanjut Langkah 3 <ArrowRight size={13} />
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-bold">Rencana Tindak Lanjut</label>
                <input
                  value={form.rencanaTindakLanjut}
                  onChange={(e) => setForm({ ...form, rencanaTindakLanjut: e.target.value })}
                  placeholder="Langkah tindak lanjut atau target pekan depan..."
                  className="mt-1 w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#0a0a0a]"
                />
              </div>
              <div>
                <label className="font-bold">Jadwal Pertemuan Berikutnya (Opsional)</label>
                <input
                  type="date"
                  value={form.jadwalPertemuanBerikutnya}
                  onChange={(e) => setForm({ ...form, jadwalPertemuanBerikutnya: e.target.value })}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#0a0a0a]"
                />
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={form.perluPerhatianKhusus} onChange={(e) => setForm({ ...form, perluPerhatianKhusus: e.target.checked })} />
                Tandai perlu perhatian pendampingan lanjutan
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={form.bagikanRingkasanOrtu} onChange={(e) => setForm({ ...form, bagikanRingkasanOrtu: e.target.checked })} />
                Bagikan ringkasan aman ke Portal Orang Tua
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer font-bold text-indigo-700 dark:text-indigo-300">
                <input type="checkbox" checked={form.rujukBk} onChange={(e) => setForm({ ...form, rujukBk: e.target.checked })} />
                Rujuk ke Unit BK (Inbox Kasus)
              </label>
            </div>
            <div className="flex justify-between pt-2">
              <button type="button" onClick={() => setStep(2)} className="px-4 py-2 rounded-xl border border-gray-200 dark:border-[#333] font-bold inline-flex items-center gap-1">
                <ArrowLeft size={13} /> Kembali
              </button>
              <button type="submit" disabled={isReadOnlyArchive} className="px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold inline-flex items-center gap-1.5 disabled:opacity-50 disabled:pointer-events-none">
                <CheckCircle2 size={14} /> Simpan &amp; Sinkron Draf LKH
              </button>
            </div>
          </div>
        )}
      </form>

      {/* Riwayat Jurnal */}
      <div className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] shadow-xs space-y-3">
        <h2 className="text-sm font-extrabold text-gray-900 dark:text-white">Riwayat Jurnal Pendampingan ({jurnals.length})</h2>
        {loading ? (
          <p className="text-xs text-gray-400">Memuat riwayat jurnal...</p>
        ) : jurnals.length === 0 ? (
          <p className="text-xs text-gray-400">Belum ada jurnal pendampingan tersimpan.</p>
        ) : (
          <div className="space-y-2">
            {jurnals.map((j) => (
              <div key={j.id} className="p-3.5 rounded-xl border border-gray-100 dark:border-[#252525] text-xs space-y-1">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <strong className="text-gray-900 dark:text-white">{j.studentName} ({j.className || '-'})</strong>
                    <span className="mx-1.5 text-gray-400">•</span>
                    <span className="font-semibold text-teal-700 dark:text-teal-400">{j.topikPembahasan}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {j.syncedToLkh && <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-700 text-[10px] font-bold">Draf LKH Sinkron</span>}
                    {j.referralBkKasusId && <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-700 text-[10px] font-bold">Dirujuk BK</span>}
                    <span className="px-2 py-0.5 rounded bg-gray-100 dark:bg-[#222] text-[10px] font-mono">{j.tanggal}</span>
                  </div>
                </div>
                <p className="text-emerald-700 dark:text-emerald-400"><strong>Positif:</strong> {j.halPositif}</p>
                {j.kondisiPerkembangan && <p className="text-gray-600 dark:text-gray-300">{j.kondisiPerkembangan}</p>}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
