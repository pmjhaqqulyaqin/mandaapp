import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Target, Sparkles, CheckCircle2 } from 'lucide-react';
import { apiClient } from '../../lib/api';
import { useAcademicPeriod } from '../../contexts/AcademicPeriodContext';
import { useGuruWali } from './GuruWaliContext';

export const PerkembanganPdpPage: React.FC = () => {
  const { constants } = useGuruWali();
  const { isReadOnlyArchive } = useAcademicPeriod();
  const [subTab, setSubTab] = useState<'pdp' | 'monitoring'>('pdp');
  const [students, setStudents] = useState<any[]>([]);
  const [targets, setTargets] = useState<any[]>([]);
  const [monitoringRows, setMonitoringRows] = useState<any[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [aspekRatings, setAspekRatings] = useState<Record<string, { rating: string; catatan: string }>>({});
  const [catatanUmum, setCatatanUmum] = useState('');
  const [rekomendasi, setRekomendasi] = useState('');

  const loadAll = useCallback(async () => {
    try {
      const [stus, tgs, mns] = await Promise.all([
        apiClient<any[]>('/guru-wali/students'),
        apiClient<any[]>('/guru-wali/targets'),
        apiClient<any[]>('/guru-wali/monitoring'),
      ]);
      setStudents(stus || []);
      setTargets(tgs || []);
      setMonitoringRows(mns || []);
      if (stus && stus.length > 0 && !selectedStudentId) {
        setSelectedStudentId(stus[0].studentId);
      }
    } catch (e: any) {
      toast.error(e.message || 'Gagal memuat data target PDP & monitoring.');
    }
  }, [selectedStudentId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveMonitoring = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isReadOnlyArchive) {
      return toast.error('Mode Arsip (Read-Only): Evaluasi periodik tidak dapat diubah pada periode arsip.');
    }
    if (!selectedStudentId) return toast.error('Pilih murid terlebih dahulu.');
    try {
      await apiClient(`/guru-wali/monitoring/${selectedStudentId}`, {
        method: 'PUT',
        data: {
          aspekData: aspekRatings,
          catatanUmumPeriode: catatanUmum,
          rekomendasiPeriodeDepan: rekomendasi,
          disetujui: true,
        },
      });
      toast.success('Evaluasi perkembangan periodik 11 aspek tersimpan.');
      loadAll();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setSubTab('pdp')}
          className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 ${
            subTab === 'pdp' ? 'bg-teal-700 text-white' : 'bg-white dark:bg-[#111] text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-[#222]'
          }`}
        >
          <Target size={14} /> Rencana Pengembangan Diri (PDP)
        </button>
        <button
          type="button"
          onClick={() => setSubTab('monitoring')}
          className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 ${
            subTab === 'monitoring' ? 'bg-teal-700 text-white' : 'bg-white dark:bg-[#111] text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-[#222]'
          }`}
        >
          <Sparkles size={14} /> Monitoring Periodik 11 Aspek
        </button>
      </div>

      {subTab === 'pdp' ? (
        <div className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] shadow-xs space-y-3">
          <h2 className="text-sm font-extrabold text-gray-900 dark:text-white">Daftar Target PDP Seluruh Murid Dampingan ({targets.length})</h2>
          <p className="text-xs text-gray-500">Pembuatan target spesifik &amp; pencatatan log progres (%) tersedia pula langsung di Profil 360° masing-masing murid.</p>
          {targets.length === 0 ? (
            <p className="text-xs text-gray-400 py-8 text-center">Belum ada target PDP aktif.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {targets.map((t) => (
                <div key={t.id} className="p-3.5 rounded-xl border border-gray-100 dark:border-[#252525] text-xs space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-gray-900 dark:text-white">{t.studentName} ({t.className})</strong>
                    <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-700 text-[10px] font-bold uppercase">{t.jangka}</span>
                  </div>
                  <div className="font-bold text-teal-700 dark:text-teal-400">{t.namaTarget}</div>
                  <p className="text-gray-500">{t.targetCapai}</p>
                  <div className="w-full h-2 rounded-full bg-gray-100 dark:bg-[#222] overflow-hidden">
                    <div className="h-full bg-emerald-600 rounded-full" style={{ width: `${t.persentaseProgres}%` }} />
                  </div>
                  <div className="flex justify-between text-[11px] font-bold">
                    <span>Status: {t.status}</span>
                    <span className="text-emerald-700 dark:text-emerald-400">{t.persentaseProgres}%</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <form onSubmit={handleSaveMonitoring} className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] shadow-xs space-y-3 text-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-extrabold text-gray-900 dark:text-white">Evaluasi Perkembangan Periodik (Anti-Stigma)</h2>
                <p className="text-[11px] text-gray-500">Menarik snapshot nilai e-Nilai &amp; kehadiran otomatis dengan deskripsi penguatan bebas stigma.</p>
              </div>
              <select
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#0a0a0a] font-bold"
              >
                {students.map((s) => (
                  <option key={s.studentId} value={s.studentId}>{s.fullName} ({s.className || '-'})</option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {(constants?.monitoringAspek || []).map((asp) => (
                <div key={asp.key} className="p-3 rounded-xl border border-gray-100 dark:border-[#252525] space-y-1.5">
                  <div className="font-bold text-gray-800 dark:text-gray-200">{asp.label}</div>
                  <select
                    value={aspekRatings[asp.key]?.rating || 'Berkembang Sesuai Harapan'}
                    onChange={(e) => setAspekRatings({ ...aspekRatings, [asp.key]: { rating: e.target.value, catatan: aspekRatings[asp.key]?.catatan || '' } })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-[#333] bg-white dark:bg-[#0a0a0a]"
                  >
                    {(constants?.monitoringRating || []).map((rt) => <option key={rt} value={rt}>{rt}</option>)}
                  </select>
                  <input
                    value={aspekRatings[asp.key]?.catatan || ''}
                    onChange={(e) => setAspekRatings({ ...aspekRatings, [asp.key]: { rating: aspekRatings[asp.key]?.rating || 'Berkembang Sesuai Harapan', catatan: e.target.value } })}
                    placeholder="Catatan kekuatan & arahan..."
                    className="w-full px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-[#333] bg-white dark:bg-[#0a0a0a]"
                  />
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <textarea rows={2} value={catatanUmum} onChange={(e) => setCatatanUmum(e.target.value)} placeholder="Catatan kekuatan umum semester ini..." className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#0a0a0a]" />
              <textarea rows={2} value={rekomendasi} onChange={(e) => setRekomendasi(e.target.value)} placeholder="Rekomendasi fokus pendampingan semester berikutnya..." className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#0a0a0a]" />
            </div>

            <button type="submit" disabled={isReadOnlyArchive} className="px-4 py-2 rounded-xl bg-teal-700 text-white font-bold inline-flex items-center gap-1.5 disabled:opacity-50 disabled:pointer-events-none">
              <CheckCircle2 size={14} /> Simpan Evaluasi Periodik
            </button>
          </form>

          <div className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] shadow-xs space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500">Riwayat Monitoring Tersimpan ({monitoringRows.length})</h3>
            {monitoringRows.map((m) => (
              <div key={m.id} className="p-3 rounded-xl border border-gray-100 dark:border-[#252525] text-xs flex justify-between items-center gap-2">
                <div>
                  <strong>{m.studentName} ({m.className || '-'})</strong> — Semester {m.semester}
                  <p className="text-[11px] text-gray-500">Rerata e-Nilai: {m.snapshotAkademik?.rerataNilai ?? '-'} • Kehadiran: {m.snapshotKehadiran?.hadirPct ?? '-'}%</p>
                </div>
                <span className="text-[11px] text-emerald-700 font-bold">Tercatat</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
