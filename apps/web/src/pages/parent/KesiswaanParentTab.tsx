import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { apiClient } from '../../lib/api';
import {
  ShieldAlert, Award, Clock, HeartHandshake, CheckCircle2,
  FileText, GraduationCap, CalendarCheck, Send,
} from 'lucide-react';

interface Props {
  studentId: string;
  studentName: string;
}

export const KesiswaanParentTab: React.FC<Props> = ({ studentId, studentName }) => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [bkForm, setBkForm] = useState({ topikId: '', judul: '', jadwalHarapan: '', deskripsi: '' });
  const [agreeNotes, setAgreeNotes] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient<any>(`/parent-portal/student/${studentId}/kesiswaan`);
      setData(res);
    } catch (e: any) {
      toast.error(e.message || 'Gagal memuat informasi pembinaan & kesiswaan.');
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRequestBk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bkForm.judul.trim()) return toast.error('Tulis topik atau tujuan janji temu BK.');
    setSubmitting(true);
    try {
      await apiClient(`/parent-portal/student/${studentId}/kesiswaan/bk-appointment`, {
        method: 'POST',
        data: bkForm,
      });
      toast.success('Permohonan janji temu konseling terkirim ke Guru BK.');
      setBkForm({ topikId: '', judul: '', jadwalHarapan: '', deskripsi: '' });
      loadData();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmAgreement = async (jenis: string, id: string, status: 'disetujui' | 'perlu_diskusi') => {
    try {
      await apiClient(`/parent-portal/student/${studentId}/kesiswaan/kesepakatan/${jenis}/${id}/confirm`, {
        method: 'POST',
        data: { status, catatan: agreeNotes[id] || '' },
      });
      toast.success(status === 'disetujui' ? 'Kesepakatan pembinaan telah dikonfirmasi.' : 'Permintaan penyesuaian disampaikan ke Unit BK.');
      loadData();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const handleRespondSp = async (spId: string) => {
    try {
      await apiClient(`/parent-portal/student/${studentId}/kesiswaan/sp/${spId}/respond`, {
        method: 'POST',
        data: { status: 'diterima_ortu', catatan: 'Diterima dan dibaca melalui Portal Orang Tua.' },
      });
      toast.success('Konfirmasi penerimaan surat berhasil direkam.');
      loadData();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  if (loading) return <div className="p-8 text-center text-xs text-gray-500">Memuat informasi Kesiswaan &amp; Pembinaan...</div>;
  if (!data) return null;

  return (
    <div className="space-y-4">
      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="p-3.5 rounded-xl bg-rose-50/70 dark:bg-rose-900/20 border border-rose-100 dark:border-rose-800/40">
          <div className="text-[11px] font-semibold text-rose-700 dark:text-rose-300">Poin Pelanggaran (TA)</div>
          <div className="text-2xl font-extrabold text-rose-800 dark:text-rose-200 mt-0.5">{data.poinPelanggaran ?? 0}</div>
        </div>
        <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-900/20 border border-emerald-100 dark:border-emerald-800/40">
          <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">Apresiasi Kebaikan</div>
          <div className="text-2xl font-extrabold text-emerald-800 dark:text-emerald-200 mt-0.5">+{data.poinApresiasi ?? 0}</div>
        </div>
        <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-900/20 border border-amber-100 dark:border-amber-800/40">
          <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">Surat Peringatan</div>
          <div className="text-2xl font-extrabold text-amber-800 dark:text-amber-200 mt-0.5">{(data.spList || []).length}</div>
        </div>
        <div className="p-3.5 rounded-xl bg-teal-50/70 dark:bg-teal-900/20 border border-teal-100 dark:border-teal-800/40">
          <div className="text-[11px] font-semibold text-teal-700 dark:text-teal-300">Janji Temu BK</div>
          <div className="text-2xl font-extrabold text-teal-800 dark:text-teal-200 mt-0.5">{(data.janjiTemuList || []).length}</div>
        </div>
      </div>

      {/* Surat Peringatan & Pemanggilan Orang Tua */}
      {data.toggles?.sp && (data.spList || []).length > 0 && (
        <div className="p-4 rounded-xl bg-white dark:bg-[#111] border border-amber-200/80 dark:border-amber-800/40 shadow-sm space-y-2.5">
          <h3 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
            <FileText size={16} className="text-amber-600" /> Surat Peringatan / Pemanggilan Orang Tua Resmi
          </h3>
          {data.spList.map((sp: any) => (
            <div key={sp.id} className="p-3 rounded-xl bg-amber-50/50 dark:bg-amber-900/15 border border-amber-100 dark:border-amber-800/40 text-xs space-y-1.5">
              <div className="flex justify-between font-bold text-gray-900 dark:text-white">
                <span>{sp.jenisSp} • {sp.nomorSurat}</span>
                <span className="uppercase text-[10px] px-2 py-0.5 rounded bg-white dark:bg-[#222]">{sp.status}</span>
              </div>
              <p className="text-gray-700 dark:text-gray-200">{sp.ringkasanAlasan}</p>
              {sp.tanggalPemanggilan && (
                <p className="text-amber-800 dark:text-amber-300 font-semibold">
                  Jadwal Pertemuan: {sp.tanggalPemanggilan} ({sp.lokasiPertemuan || 'MAN 2 Lombok Timur'})
                </p>
              )}
              {sp.status === 'terbit' && (
                <button
                  type="button"
                  onClick={() => handleRespondSp(sp.id)}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold inline-flex items-center gap-1"
                >
                  <CheckCircle2 size={13} /> Konfirmasi Telah Membaca
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Kesepakatan Home Visit / Konferensi Kasus (1-Click Audited Confirm) */}
      {(data.kesepakatanPembinaan || []).length > 0 && (
        <div className="p-4 rounded-xl bg-white dark:bg-[#111] border border-teal-200/70 dark:border-teal-800/40 shadow-sm space-y-2.5">
          <h3 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
            <CheckCircle2 size={16} className="text-teal-600" /> Kesepakatan Pembinaan Bersama (Home Visit / Konferensi Kasus)
          </h3>
          {data.kesepakatanPembinaan.map((k: any) => (
            <div key={k.id} className="p-3 rounded-xl border border-gray-100 dark:border-[#222] text-xs space-y-2">
              <div className="flex justify-between font-bold">
                <span className="text-teal-700 dark:text-teal-300">{k.jenis === 'home_visit' ? 'Home Visit' : 'Konferensi Kasus'} • {k.tanggal}</span>
                <span className={`px-2 py-0.5 rounded text-[10px] uppercase ${
                  k.konfirmasiOrtuStatus === 'disetujui' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'
                }`}>{k.konfirmasiOrtuStatus}</span>
              </div>
              <p className="text-gray-700 dark:text-gray-200">{k.kesepakatan}</p>
              {k.konfirmasiOrtuStatus === 'belum_konfirmasi' ? (
                <div className="space-y-2 pt-1">
                  <input
                    placeholder="Catatan orang tua (opsional)..."
                    value={agreeNotes[k.id] || ''}
                    onChange={(e) => setAgreeNotes({ ...agreeNotes, [k.id]: e.target.value })}
                    className="w-full px-3 py-1.5 rounded-lg border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818] text-xs"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleConfirmAgreement(k.jenis, k.id, 'disetujui')}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold inline-flex items-center gap-1"
                    >
                      <CheckCircle2 size={13} /> Setujui Kesepakatan Pembinaan
                    </button>
                    <button
                      type="button"
                      onClick={() => handleConfirmAgreement(k.jenis, k.id, 'perlu_diskusi')}
                      className="px-3 py-1.5 rounded-lg bg-amber-100 text-amber-800 font-bold"
                    >
                      Ajukan Diskusi Ulang
                    </button>
                  </div>
                </div>
              ) : (
                <p className="text-[11px] text-gray-500">
                  Dikonfirmasi pada {k.konfirmasiOrtuAt ? new Date(k.konfirmasiOrtuAt).toLocaleString('id-ID') : '-'}
                  {k.konfirmasiOrtuCatatan ? ` • Catatan Anda: "${k.konfirmasiOrtuCatatan}"` : ''}
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Permohonan Janji Temu Konseling BK */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <form onSubmit={handleRequestBk} className="p-4 rounded-xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] shadow-sm space-y-2.5 text-xs">
          <h3 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
            <HeartHandshake size={16} className="text-teal-600" /> Ajukan Konsultasi Orang Tua dengan Guru BK ({studentName})
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <select
              value={bkForm.topikId}
              onChange={(e) => setBkForm({ ...bkForm, topikId: e.target.value })}
              className="px-3 py-2 rounded-lg border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818]"
            >
              <option value="">Topik Umum Konsultasi...</option>
              {(data.bkTopikList || []).map((t: any) => <option key={t.id} value={t.id}>{t.bidang}: {t.namaTopik}</option>)}
            </select>
            <input
              placeholder="Usulan hari/jam hadir (opsional)..."
              value={bkForm.jadwalHarapan}
              onChange={(e) => setBkForm({ ...bkForm, jadwalHarapan: e.target.value })}
              className="px-3 py-2 rounded-lg border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818]"
            />
          </div>
          <input
            required
            placeholder="Perihal konsultasi (cth: Perkembangan belajar / karir kuliah)..."
            value={bkForm.judul}
            onChange={(e) => setBkForm({ ...bkForm, judul: e.target.value })}
            className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818]"
          />
          <textarea
            rows={2}
            placeholder="Hal yang ingin disampaikan kepada Guru BK..."
            value={bkForm.deskripsi}
            onChange={(e) => setBkForm({ ...bkForm, deskripsi: e.target.value })}
            className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818]"
          />
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 rounded-lg bg-teal-700 text-white font-bold inline-flex items-center gap-1.5"
          >
            <Send size={13} /> Kirim Permohonan Temu BK
          </button>
        </form>

        <div className="p-4 rounded-xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] shadow-sm space-y-2 text-xs">
          <h3 className="text-sm font-bold text-gray-900 dark:text-white">Status Pendampingan &amp; Jadwal Temu BK</h3>
          {(data.janjiTemuList || []).length === 0 ? (
            <p className="text-gray-400 py-6 text-center">Belum ada pengajuan / pendampingan BK yang aktif.</p>
          ) : (
            data.janjiTemuList.map((j: any) => (
              <div key={j.id} className="p-2.5 rounded-lg border border-gray-100 dark:border-[#222] space-y-1">
                <div className="flex justify-between font-bold">
                  <span>{j.judulKasusUmum}</span>
                  <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-700 text-[10px] uppercase">{j.status}</span>
                </div>
                {j.jadwalTemu && <p className="text-teal-700 font-semibold">Jadwal: {j.jadwalTemu}</p>}
                {j.statusKoordinasiPublik && <p className="text-gray-500">{j.statusKoordinasiPublik}</p>}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Pelanggaran, Apresiasi, Perizinan, Koreksi Kehadiran & PT */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
        {data.toggles?.kedisiplinan && (
          <div className="p-4 rounded-xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] shadow-sm space-y-2">
            <h3 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
              <Award size={15} className="text-emerald-600" /> Catatan Sikap, Pelanggaran &amp; Apresiasi
            </h3>
            {(data.pelanggaran || []).length === 0 ? (
              <p className="text-gray-400 py-4 text-center">Tidak ada catatan pelanggaran pada tahun ajaran ini.</p>
            ) : (
              data.pelanggaran.map((v: any) => (
                <div key={v.id} className="p-2.5 rounded-lg border border-gray-100 dark:border-[#222] flex justify-between gap-2">
                  <div>
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold mr-1.5 ${
                      v.tipe === 'apresiasi' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                    }`}>{v.tipe === 'apresiasi' ? `+${v.poinSnapshot}` : `-${v.poinSnapshot}`}</span>
                    <span>{v.deskripsiKejadian || 'Catatan Kedisiplinan'}</span>
                  </div>
                  <span className="font-mono text-gray-400 shrink-0">{v.tanggal}</span>
                </div>
              ))
            )}
          </div>
        )}

        {data.toggles?.perizinan && (
          <div className="p-4 rounded-xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] shadow-sm space-y-2">
            <h3 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
              <Clock size={15} className="text-blue-600" /> Riwayat Perizinan &amp; Koreksi Absensi
            </h3>
            {(data.perizinan || []).map((p: any) => (
              <div key={p.id} className="p-2.5 rounded-lg border border-gray-100 dark:border-[#222] flex justify-between">
                <div><strong>{p.jenisIzin}</strong>: {p.alasan}</div>
                <span className="font-mono text-gray-400 shrink-0">{p.tanggal}</span>
              </div>
            ))}
            {data.toggles?.kehadiran && (data.koreksiAbsensi || []).map((k: any) => (
              <div key={k.id} className="p-2.5 rounded-lg bg-emerald-50/40 dark:bg-emerald-900/10 border border-emerald-100 dark:border-emerald-800/30 flex justify-between">
                <span>Kehadiran Final ({k.tanggal}): <strong>{k.statusFinal}</strong></span>
                <span className="text-gray-400">{k.statusAsli} → {k.statusFinal}</span>
              </div>
            ))}
            {(data.perizinan || []).length === 0 && (data.koreksiAbsensi || []).length === 0 && (
              <p className="text-gray-400 py-4 text-center">Belum ada catatan perizinan maupun koreksi kehadiran.</p>
            )}
          </div>
        )}
      </div>

      {/* Penerimaan PT (jika Kelas XII) */}
      {data.toggles?.pt && (data.ptList || []).length > 0 && (
        <div className="p-4 rounded-xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] shadow-sm space-y-2 text-xs">
          <h3 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
            <GraduationCap size={16} className="text-teal-600" /> Informasi Penerimaan Perguruan Tinggi
          </h3>
          {data.ptList.map((pt: any) => (
            <div key={pt.id} className="p-2.5 rounded-lg border border-gray-100 dark:border-[#222] flex justify-between items-center">
              <span><strong>{pt.namaKampus}</strong> — {pt.programStudi} ({pt.jalurMasuk})</span>
              {pt.isPilihanFinal && <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-700 font-bold text-[10px]">Pilihan Final</span>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
