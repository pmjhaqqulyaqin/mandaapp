import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { apiClient } from '../../lib/api';
import { HeartHandshake, Lock, ShieldCheck, CheckCircle2, ArrowLeft, EyeOff } from 'lucide-react';

export const PublicBkCurhatPage: React.FC = () => {
  const [step, setStep] = useState<'verify' | 'form' | 'done'>('verify');
  const [nisn, setNisn] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [student, setStudent] = useState<any>(null);
  const [topics, setTopics] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const [form, setForm] = useState({
    topikId: '',
    judul: '',
    prioritas: 'sedang',
    modeSamaran: false,
    aliasNama: '',
    jadwalHarapan: '',
    deskripsi: '',
  });
  const [ticketCode, setTicketCode] = useState('');

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiClient<any>('/bk-public/verify', {
        method: 'POST',
        data: { nisn: nisn.trim(), birthDate: birthDate.trim() },
      });
      setStudent(res.student);
      setTopics(res.topics || []);
      setStep('form');
      toast.success(`Identitas terverifikasi: ${res.student.fullName}`);
    } catch (err: any) {
      toast.error(err?.message || 'NISN dan tanggal lahir tidak cocok.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.judul.trim() || !form.deskripsi.trim()) {
      return toast.error('Judul dan cerita/keperluan konseling wajib diisi.');
    }
    setLoading(true);
    try {
      const res = await apiClient<any>('/bk-public/submit', {
        method: 'POST',
        data: {
          studentId: student.id,
          birthDate: birthDate.trim(),
          ...form,
        },
      });
      setTicketCode(res.ticketCode);
      setStep('done');
      toast.success('Permohonan konseling berhasil dikirim ke Unit BK MAN 2 Lombok Timur.');
    } catch (err: any) {
      toast.error(err?.message || 'Gagal mengirim permohonan konseling.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-teal-50 via-white to-emerald-50 dark:from-[#0b1210] dark:via-[#0f0f0f] dark:to-[#0a1412] flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#141414] border border-teal-100 dark:border-[#242424] shadow-xl p-6 space-y-5">
        <div className="flex items-center justify-between">
          <Link to="/" className="text-xs font-bold text-gray-500 hover:text-teal-700 inline-flex items-center gap-1">
            <ArrowLeft size={14} /> Beranda Portal
          </Link>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-teal-100 dark:bg-teal-900/30 text-teal-800 dark:text-teal-300 text-[11px] font-bold">
            <Lock size={11} /> Terenkripsi AES-256-GCM
          </span>
        </div>

        <div className="text-center space-y-1.5">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-gradient-to-br from-teal-600 to-emerald-700 text-white flex items-center justify-center shadow-md">
            <HeartHandshake size={24} />
          </div>
          <h1 className="text-xl font-extrabold text-gray-900 dark:text-white">Sahabat BK MAN 2 Lombok Timur</h1>
          <p className="text-xs text-gray-500">
            Ajukan janji temu atau curhat awal bersama Guru BK. Identitas siswa dijaga ketat dan pesan Anda dienkripsi otomatis.
          </p>
        </div>

        {step === 'verify' && (
          <form onSubmit={handleVerify} className="space-y-3 text-xs">
            <div>
              <label className="block font-bold text-gray-700 dark:text-gray-200 mb-1">NISN Siswa</label>
              <input
                required
                placeholder="Masukkan 10 digit NISN Anda..."
                value={nisn}
                onChange={(e) => setNisn(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#1a1a1a] text-sm"
              />
            </div>
            <div>
              <label className="block font-bold text-gray-700 dark:text-gray-200 mb-1">Tanggal Lahir Siswa</label>
              <input
                required
                type="date"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#1a1a1a] text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-teal-700 text-white font-bold text-sm hover:bg-teal-800 disabled:opacity-60"
            >
              {loading ? 'Memverifikasi...' : 'Lanjutkan ke Ruang Curhat BK'}
            </button>
          </form>
        )}

        {step === 'form' && student && (
          <form onSubmit={handleSubmit} className="space-y-3 text-xs">
            <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-900/20 border border-emerald-200/70 dark:border-emerald-800/40 flex items-center justify-between">
              <div>
                <div className="font-bold text-gray-900 dark:text-white">{student.fullName}</div>
                <div className="text-gray-500">{student.className || '-'} • NISN {student.nisn}</div>
              </div>
              <ShieldCheck size={18} className="text-emerald-600" />
            </div>

            <label className="flex items-start gap-2.5 p-3 rounded-xl bg-indigo-50/60 dark:bg-indigo-900/20 border border-indigo-200/70 dark:border-indigo-800/40 cursor-pointer">
              <input
                type="checkbox"
                checked={form.modeSamaran}
                onChange={(e) => setForm({ ...form, modeSamaran: e.target.checked })}
                className="mt-0.5"
              />
              <div>
                <div className="font-bold text-indigo-900 dark:text-indigo-200 flex items-center gap-1">
                  <EyeOff size={13} /> Aktifkan Mode Samaran di Daftar Antrean
                </div>
                <p className="text-[11px] text-indigo-700 dark:text-indigo-300 mt-0.5">
                  Nama Anda akan tampil sebagai inisial/alias pada antrean dan disembunyikan dari Portal Ortu &amp; Wali Kelas. Hanya Guru BK terverifikasi yang dapat menindaklanjuti untuk keselamatan Anda.
                </p>
              </div>
            </label>

            {form.modeSamaran && (
              <input
                placeholder="Nama samaran pilihan Anda (opsional, cth: Pelangi-X1)..."
                value={form.aliasNama}
                onChange={(e) => setForm({ ...form, aliasNama: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#1a1a1a]"
              />
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select
                value={form.topikId}
                onChange={(e) => setForm({ ...form, topikId: e.target.value })}
                className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#1a1a1a]"
              >
                <option value="">Pilih Topik Masalah...</option>
                {topics.map((t) => <option key={t.id} value={t.id}>{t.bidang} — {t.judulTopik}</option>)}
              </select>
              <select
                value={form.prioritas}
                onChange={(e) => setForm({ ...form, prioritas: e.target.value })}
                className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#1a1a1a]"
              >
                <option value="sedang">Prioritas Normal</option>
                <option value="tinggi">Urgent / Mendesak</option>
              </select>
            </div>

            <input
              required
              placeholder="Judul singkat (cth: Konsultasi peminatan / kendala belajar / pribadi)..."
              value={form.judul}
              onChange={(e) => setForm({ ...form, judul: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#1a1a1a]"
            />

            <input
              placeholder="Harapan waktu bertemu Guru BK (cth: Istirahat ke-2 besok)..."
              value={form.jadwalHarapan}
              onChange={(e) => setForm({ ...form, jadwalHarapan: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#1a1a1a]"
            />

            <textarea
              required
              rows={4}
              placeholder="Ceritakan secara singkat hal yang ingin dikonsultasikan dengan Guru BK..."
              value={form.deskripsi}
              onChange={(e) => setForm({ ...form, deskripsi: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#1a1a1a]"
            />

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-teal-700 text-white font-bold text-sm hover:bg-teal-800 disabled:opacity-60"
            >
              {loading ? 'Mengenkripsi & Mengirim...' : 'Kirim Permohonan Rahasia ke Unit BK'}
            </button>
          </form>
        )}

        {step === 'done' && (
          <div className="text-center py-6 space-y-3">
            <CheckCircle2 size={44} className="mx-auto text-emerald-600" />
            <h2 className="text-lg font-extrabold text-gray-900 dark:text-white">Pesan Anda Telah Diterima Unit BK</h2>
            <div className="inline-block px-4 py-2 rounded-xl bg-teal-50 dark:bg-teal-900/30 border border-teal-200 font-mono font-bold text-teal-800 dark:text-teal-300">
              Kode Tiket: {ticketCode}
            </div>
            <p className="text-xs text-gray-500">
              Guru BK pembina kelas Anda akan menindaklanjuti dan menjadwalkan sesi pendampingan secara aman dan rahasia.
            </p>
            <Link to="/" className="inline-block mt-2 px-5 py-2.5 rounded-xl bg-gray-900 text-white text-xs font-bold">
              Kembali ke Halaman Utama
            </Link>
          </div>
        )}
      </div>
    </div>
  );
};
