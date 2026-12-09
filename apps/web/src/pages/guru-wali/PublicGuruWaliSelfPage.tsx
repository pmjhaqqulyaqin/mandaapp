import React, { useState } from 'react';
import { toast } from 'sonner';
import { Compass, KeyRound, CheckCircle2, Sparkles, ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiClient } from '../../lib/api';

const JALUR_OPTIONS = [
  'PTN', 'PTS', 'PTKIN', 'PTKIS',
  'Politeknik / Pendidikan Vokasi', 'Akademi / Sekolah Kedinasan',
  'Pendidikan / Pelatihan Keterampilan', 'Bekerja', 'Berwirausaha',
  'Belum Menentukan Pilihan', 'Pilihan Lainnya',
];

const BIDANG_OPTIONS = [
  'Kedokteran dan Kesehatan', 'Teknik dan Rekayasa', 'Teknologi Informasi dan Komputer',
  'Pendidikan dan Keguruan', 'Ekonomi dan Bisnis', 'Akuntansi dan Keuangan',
  'Hukum', 'Ilmu Sosial dan Politik', 'Psikologi', 'Pertanian dan Peternakan',
  'Sains dan Matematika', 'Komunikasi dan Media', 'Bahasa dan Sastra',
  'Studi Islam dan Keagamaan', 'Seni dan Desain', 'Pariwisata', 'Bidang Lainnya',
];

export const PublicGuruWaliSelfPage: React.FC = () => {
  const [nisn, setNisn] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [token, setToken] = useState('');
  const [verifiedData, setVerifiedData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const [profil, setProfil] = useState({
    mapelDiminatiText: '',
    mapelSulitText: '',
    hobiAktivitas: '',
    keterampilanText: '',
    organisasiText: '',
    kegiatanSosialKeagamaan: '',
    citaCita: '',
    halInginDikembangkan: '',
    refleksiMurid: '',
  });
  const [rencana, setRencana] = useState({
    jalurPascaLulus: 'Belum Menentukan Pilihan',
    kategoriBidangUtama: '',
    namaPtCustom: '',
    namaProdiMinat: '',
    alasanMemilih: '',
    aspirasiKarier: '',
    tingkatKeyakinan: 3,
    pertanyaanKonsultasi: '',
  });

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiClient<any>('/gw-public/verify', {
        method: 'POST',
        data: { nisn, birthDate, token },
      });
      setVerifiedData(res);
      if (res.profilMinat) {
        setProfil({
          mapelDiminatiText: (res.profilMinat.mapelDiminati || []).join(', '),
          mapelSulitText: (res.profilMinat.mapelSulit || []).join(', '),
          hobiAktivitas: res.profilMinat.hobiAktivitas || '',
          keterampilanText: (res.profilMinat.keterampilan || []).join(', '),
          organisasiText: (res.profilMinat.pengalamanOrganisasi || []).join(', '),
          kegiatanSosialKeagamaan: res.profilMinat.kegiatanSosialKeagamaan || '',
          citaCita: res.profilMinat.citaCita || '',
          halInginDikembangkan: res.profilMinat.halInginDikembangkan || '',
          refleksiMurid: res.profilMinat.refleksiMurid || '',
        });
      }
      if (res.rencanaUtama) {
        setRencana({
          jalurPascaLulus: res.rencanaUtama.jalurPascaLulus || 'Belum Menentukan Pilihan',
          kategoriBidangUtama: res.rencanaUtama.kategoriBidangUtama || '',
          namaPtCustom: res.rencanaUtama.namaPtCustom || '',
          namaProdiMinat: res.rencanaUtama.namaProdiMinat || '',
          alasanMemilih: res.rencanaUtama.alasanMemilih || '',
          aspirasiKarier: res.rencanaUtama.aspirasiKarier || '',
          tingkatKeyakinan: res.rencanaUtama.tingkatKeyakinan || 3,
          pertanyaanKonsultasi: res.rencanaUtama.pertanyaanKonsultasi || '',
        });
      }
      toast.success(`Verifikasi berhasil a.n. ${res.student?.fullName}`);
    } catch (err: any) {
      toast.error(err.message || 'Gagal memverifikasi data token.');
    } finally {
      setLoading(false);
    }
  };

  const splitCsv = (v: string) => v.split(',').map((s) => s.trim()).filter(Boolean);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await apiClient('/gw-public/submit', {
        method: 'POST',
        data: {
          nisn,
          birthDate,
          token,
          profil: {
            mapelDiminati: splitCsv(profil.mapelDiminatiText),
            mapelSulit: splitCsv(profil.mapelSulitText),
            hobiAktivitas: profil.hobiAktivitas,
            keterampilan: splitCsv(profil.keterampilanText),
            pengalamanOrganisasi: splitCsv(profil.organisasiText),
            kegiatanSosialKeagamaan: profil.kegiatanSosialKeagamaan,
            citaCita: profil.citaCita,
            halInginDikembangkan: profil.halInginDikembangkan,
            refleksiMurid: profil.refleksiMurid,
          },
          rencanaUtama: rencana,
        },
      });
      setSubmitted(true);
      toast.success('Profil minat dan rencana studi Anda berhasil disimpan!');
    } catch (err: any) {
      toast.error(err.message || 'Gagal menyimpan data.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f4f8f6] dark:bg-[#0a0a0a] py-8 px-4">
      <div className="max-w-2xl mx-auto space-y-4">
        <Link to="/login" className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-700 hover:underline">
          <ArrowLeft size={13} /> Kembali ke Halaman Login MandaApp
        </Link>

        <div className="p-6 rounded-2xl bg-gradient-to-br from-teal-700 to-indigo-700 text-white shadow-md">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 text-[11px] font-bold">
            <Compass size={12} /> Portal Mandiri Murid — Guru Wali
          </span>
          <h1 className="text-xl font-extrabold mt-2">Profil Potensi &amp; Rencana Studi Pasca-MA</h1>
          <p className="text-xs text-white/85 mt-1">
            MAN 2 Lombok Timur • Gunakan NISN, Tanggal Lahir, dan Kode Token sesi dari Guru Wali Anda (tanpa perlu akun login).
          </p>
        </div>

        {submitted ? (
          <div className="p-8 rounded-2xl bg-white dark:bg-[#111] border border-emerald-200 text-center space-y-3">
            <CheckCircle2 size={40} className="mx-auto text-emerald-600" />
            <h2 className="text-lg font-extrabold">Terima Kasih, {verifiedData?.student?.fullName}!</h2>
            <p className="text-xs text-gray-500">Isian refleksi potensi &amp; rencana studi Anda telah tersimpan dan siap dibahas bersama Guru Wali Anda serta dilihat oleh orang tua melalui Portal Orang Tua.</p>
            <button type="button" onClick={() => setSubmitted(false)} className="px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-bold">Perbarui Kembali</button>
          </div>
        ) : !verifiedData ? (
          <form onSubmit={handleVerify} className="p-6 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] shadow-xs space-y-3 text-xs">
            <h2 className="text-sm font-extrabold flex items-center gap-1.5"><KeyRound size={16} className="text-amber-600" /> Verifikasi Identitas &amp; Token Sesi</h2>
            <div>
              <label className="font-bold">NISN Murid</label>
              <input value={nisn} onChange={(e) => setNisn(e.target.value)} placeholder="Contoh: 0081234567" required className="mt-1 w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#0a0a0a]" />
            </div>
            <div>
              <label className="font-bold">Tanggal Lahir</label>
              <input type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} required className="mt-1 w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#0a0a0a]" />
            </div>
            <div>
              <label className="font-bold">Kode Token Guru Wali (12 Karakter)</label>
              <input value={token} onChange={(e) => setToken(e.target.value)} placeholder="Masukkan token dari Guru Wali..." required className="mt-1 w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#0a0a0a] font-mono uppercase" />
            </div>
            <button type="submit" disabled={loading} className="w-full py-2.5 rounded-xl bg-teal-700 text-white font-extrabold hover:bg-teal-800 disabled:opacity-50">
              {loading ? 'Memverifikasi...' : 'Buka Formulir Mandiri'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] shadow-xs space-y-4 text-xs">
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200">
              <strong>Terverifikasi:</strong> {verifiedData.student?.fullName} ({verifiedData.student?.className})
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-extrabold flex items-center gap-1.5 text-teal-700"><Sparkles size={15} /> Bagian A — Mengenali Potensi &amp; Minat</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input value={profil.mapelDiminatiText} onChange={(e) => setProfil({ ...profil, mapelDiminatiText: e.target.value })} placeholder="Mapel disukai (pisahkan koma)..." className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#0a0a0a]" />
                <input value={profil.mapelSulitText} onChange={(e) => setProfil({ ...profil, mapelSulitText: e.target.value })} placeholder="Mapel yang dirasa sulit..." className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#0a0a0a]" />
                <input value={profil.hobiAktivitas} onChange={(e) => setProfil({ ...profil, hobiAktivitas: e.target.value })} placeholder="Hobi & aktivitas..." className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#0a0a0a]" />
                <input value={profil.citaCita} onChange={(e) => setProfil({ ...profil, citaCita: e.target.value })} placeholder="Cita-cita / pekerjaan impian..." className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#0a0a0a]" />
              </div>
              <input value={profil.organisasiText} onChange={(e) => setProfil({ ...profil, organisasiText: e.target.value })} placeholder="Organisasi / kegiatan sosial keagamaan diikuti..." className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#0a0a0a]" />
              <textarea rows={2} value={profil.refleksiMurid} onChange={(e) => setProfil({ ...profil, refleksiMurid: e.target.value })} placeholder="Refleksi diri: hal apa yang paling ingin kamu kembangkan di madrasah?" className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#0a0a0a]" />
            </div>

            <div className="space-y-3 pt-2 border-t border-gray-100 dark:border-[#222]">
              <h3 className="text-sm font-extrabold flex items-center gap-1.5 text-indigo-700"><Compass size={15} /> Bagian B — Rencana Studi Setelah Tamat MA</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <select value={rencana.jalurPascaLulus} onChange={(e) => setRencana({ ...rencana, jalurPascaLulus: e.target.value })} className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#0a0a0a]">
                  {JALUR_OPTIONS.map((j) => <option key={j} value={j}>{j}</option>)}
                </select>
                <select value={rencana.kategoriBidangUtama} onChange={(e) => setRencana({ ...rencana, kategoriBidangUtama: e.target.value })} className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#0a0a0a]">
                  <option value="">-- Bidang / Rumpun Minat --</option>
                  {BIDANG_OPTIONS.map((b) => <option key={b} value={b}>{b}</option>)}
                </select>
                <input value={rencana.namaPtCustom} onChange={(e) => setRencana({ ...rencana, namaPtCustom: e.target.value })} placeholder="Kampus / Lembaga Tujuan..." className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#0a0a0a]" />
                <input value={rencana.namaProdiMinat} onChange={(e) => setRencana({ ...rencana, namaProdiMinat: e.target.value })} placeholder="Program Studi / Jurusan Impian..." className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#0a0a0a]" />
              </div>
              <input value={rencana.alasanMemilih} onChange={(e) => setRencana({ ...rencana, alasanMemilih: e.target.value })} placeholder="Alasan memilih jalur / jurusan tersebut..." className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#0a0a0a]" />
              <input value={rencana.pertanyaanKonsultasi} onChange={(e) => setRencana({ ...rencana, pertanyaanKonsultasi: e.target.value })} placeholder="Pertanyaan yang ingin didiskusikan dengan Guru Wali..." className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#0a0a0a]" />
            </div>

            <button type="submit" disabled={loading} className="w-full py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold">
              {loading ? 'Menyimpan...' : 'Kirim Isian Saya ke Guru Wali'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
