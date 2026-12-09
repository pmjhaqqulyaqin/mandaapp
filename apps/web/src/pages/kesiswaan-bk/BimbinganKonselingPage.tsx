import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { apiClient, API_BASE_URL } from '../../lib/api';
import {
  HeartHandshake, Lock, Inbox, Home, Users2, Brain, GraduationCap,
  Settings2, Plus, Trash2, Upload, Eye, ShieldCheck, Calendar, FileText, Copy,
} from 'lucide-react';
import { StudentProfile360Drawer } from './StudentProfile360Drawer';

type BkTab = 'kasus' | 'kunjungan' | 'psikotes' | 'pt' | 'setup';

export const BimbinganKonselingPage: React.FC = () => {
  const [tab, setTab] = useState<BkTab>('kasus');
  const [access, setAccess] = useState<any>(null);
  const [casesList, setCasesList] = useState<any[]>([]);
  const [selectedCase, setSelectedCase] = useState<any>(null);
  const [homeVisits, setHomeVisits] = useState<any[]>([]);
  const [konferensiList, setKonferensiList] = useState<any[]>([]);
  const [psikotesList, setPsikotesList] = useState<any[]>([]);
  const [ptList, setPtList] = useState<any[]>([]);
  const [binaanList, setBinaanList] = useState<any[]>([]);
  const [topikList, setTopikList] = useState<any[]>([]);
  const [studentsRef, setStudentsRef] = useState<any[]>([]);
  const [employeesRef, setEmployeesRef] = useState<any[]>([]);
  const [classesRef, setClassesRef] = useState<any[]>([]);
  const [drawerStudentId, setDrawerStudentId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Case creation & detail session
  const [newCaseForm, setNewCaseForm] = useState({
    studentId: '',
    topikId: '',
    sumberRujukan: 'Inisiatif Konselor BK',
    judulKasusUmum: '',
    prioritas: 'sedang',
    jadwalTemu: '',
    statusKoordinasiPublik: 'Dijadwalkan sesi pendampingan awal oleh Unit BK.',
  });
  const [statusUpdateForm, setStatusUpdateForm] = useState({
    status: 'dalam_konseling',
    jadwalTemu: '',
    statusKoordinasiPublik: '',
  });
  const [sessionForm, setSessionForm] = useState({
    metode: 'Tatap Muka Individual',
    catatanPrivat: '',
    rencanaTindakLanjutUmum: '',
  });

  // Home Visit & Konferensi Kasus
  const [hvForm, setHvForm] = useState({
    studentId: '',
    tanggalKunjungan: new Date().toISOString().slice(0, 10),
    timKunjungan: 'Guru BK & Wali Kelas',
    pihakDitemui: 'Orang Tua / Wali Siswa',
    alamatKunjungan: '',
    laporanPrivat: '',
    rekomendasiUmum: '',
    file: null as File | null,
  });
  const [kkForm, setKkForm] = useState({
    studentId: '',
    tanggalKonferensi: new Date().toISOString().slice(0, 10),
    pesertaRingkas: 'Guru BK, Wali Kelas, Wakamad Kesiswaan, Orang Tua',
    kesepakatanUmum: '',
    laporanPrivat: '',
  });

  // Psikotes Manual + Excel Preview
  const [psiForm, setPsiForm] = useState({
    studentId: '',
    tanggalTes: new Date().toISOString().slice(0, 10),
    lembagaPenyelenggara: '',
    iqSkor: '',
    iqKategori: '',
    gayaBelajar: 'Visual',
    bakatUtama: '',
    riasecKode: '',
    mbtiTipe: '',
    rekomendasiJurusan: '',
  });
  const [importKind, setImportKind] = useState<'psikotes' | 'penerimaan_pt'>('psikotes');
  const [importPreview, setImportPreview] = useState<any>(null);
  const [importFileName, setImportFileName] = useState('');

  // PT Manual
  const [ptForm, setPtForm] = useState({
    studentId: '',
    jalurMasuk: 'SNBP',
    namaKampus: '',
    jenisKampus: 'PTN',
    programStudi: '',
    statusPenerimaan: 'diterima',
    isPilihanFinal: true,
    beasiswaInfo: '',
  });

  // Setup Binaan & Topik
  const [binaanForm, setBinaanForm] = useState({ employeeId: '', classId: '' });
  const [topikForm, setTopikForm] = useState({ bidang: 'Pribadi', judulTopik: '', tingkatSasaran: 'Semua Jenjang' });

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const acc = await apiClient<any>('/kesiswaan-bk/access');
      setAccess(acc);

      const [cases, stus, emps, cls, bin, top, pt] = await Promise.all([
        apiClient<any[]>('/kesiswaan-bk/bk/kasus'),
        apiClient<any[]>('/kesiswaan-bk/ref/students'),
        apiClient<any[]>('/kesiswaan-bk/ref/employees'),
        apiClient<any[]>('/kesiswaan-bk/ref/classes?all=1'),
        apiClient<any[]>('/kesiswaan-bk/bk/binaan'),
        apiClient<any[]>('/kesiswaan-bk/bk/topik'),
        apiClient<any[]>('/kesiswaan-bk/penerimaan-pt'),
      ]);
      setCasesList(cases || []);
      setStudentsRef(stus || []);
      setEmployeesRef(emps || []);
      setClassesRef(cls || []);
      setBinaanList(bin || []);
      setTopikList(top || []);
      setPtList(pt || []);

      if (acc?.canViewPsikotesSummary) {
        const psi = await apiClient<any[]>('/kesiswaan-bk/psikotes').catch(() => []);
        setPsikotesList(psi || []);
      }

      if (acc?.canViewBkSecret) {
        const [hv, kk] = await Promise.all([
          apiClient<any[]>('/kesiswaan-bk/bk/home-visit').catch(() => []),
          apiClient<any[]>('/kesiswaan-bk/bk/konferensi').catch(() => []),
        ]);
        setHomeVisits(hv || []);
        setKonferensiList(kk || []);
      }
    } catch (e: any) {
      toast.error(e.message || 'Gagal memuat ruang kerja Unit BK.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openCaseDetail = async (id: string) => {
    try {
      const detail = await apiClient<any>(`/kesiswaan-bk/bk/kasus/${id}`);
      setSelectedCase(detail);
      setStatusUpdateForm({
        status: detail.status || 'dalam_konseling',
        jadwalTemu: detail.jadwalTemu || '',
        statusKoordinasiPublik: detail.statusKoordinasiPublik || '',
      });
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleCreateCase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCaseForm.studentId || !newCaseForm.judulKasusUmum.trim()) return toast.error('Lengkapi siswa dan judul kasus.');
    try {
      await apiClient('/kesiswaan-bk/bk/kasus', { method: 'POST', data: newCaseForm });
      toast.success('Tiket kasus / penjadwalan BK dibuat.');
      setNewCaseForm({
        studentId: '',
        topikId: '',
        sumberRujukan: 'Inisiatif Konselor BK',
        judulKasusUmum: '',
        prioritas: 'sedang',
        jadwalTemu: '',
        statusKoordinasiPublik: 'Dijadwalkan sesi pendampingan awal oleh Unit BK.',
      });
      loadAll();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleUpdateCaseStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCase) return;
    try {
      await apiClient(`/kesiswaan-bk/bk/kasus/${selectedCase.id}`, {
        method: 'PUT',
        data: statusUpdateForm,
      });
      toast.success('Status koordinasi & jadwal konseling diperbarui.');
      openCaseDetail(selectedCase.id);
      loadAll();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleAddSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCase || !sessionForm.catatanPrivat.trim()) return toast.error('Tulis catatan sesi konseling.');
    try {
      await apiClient(`/kesiswaan-bk/bk/kasus/${selectedCase.id}/sesi`, {
        method: 'POST',
        data: sessionForm,
      });
      toast.success('Catatan sesi konseling tersimpan & terenkripsi AES-256-GCM.');
      setSessionForm({ metode: 'Tatap Muka Individual', catatanPrivat: '', rencanaTindakLanjutUmum: '' });
      openCaseDetail(selectedCase.id);
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleCreateHomeVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hvForm.studentId || !hvForm.laporanPrivat.trim()) return toast.error('Lengkapi data siswa & laporan kunjungan.');
    try {
      let attachmentId: string | undefined;
      if (hvForm.file) {
        const fd = new FormData();
        fd.append('file', hvForm.file);
        fd.append('modul', 'home_visit');
        fd.append('studentId', hvForm.studentId);
        const uploaded = await apiClient<any>('/kesiswaan-bk/attachments/private', { method: 'POST', data: fd });
        attachmentId = uploaded.id;
      }
      await apiClient('/kesiswaan-bk/bk/home-visit', {
        method: 'POST',
        data: { ...hvForm, attachmentId },
      });
      toast.success('Laporan Home Visit terenkripsi disimpan. Kesepakatan pembinaan tayang di Portal Orang Tua untuk konfirmasi.');
      setHvForm({
        studentId: '',
        tanggalKunjungan: new Date().toISOString().slice(0, 10),
        timKunjungan: 'Guru BK & Wali Kelas',
        pihakDitemui: 'Orang Tua / Wali Siswa',
        alamatKunjungan: '',
        laporanPrivat: '',
        rekomendasiUmum: '',
        file: null,
      });
      loadAll();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleCreateKonferensi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!kkForm.studentId || !kkForm.kesepakatanUmum.trim() || !kkForm.laporanPrivat.trim()) {
      return toast.error('Lengkapi siswa, kesepakatan umum, dan laporan konferensi kasus.');
    }
    try {
      await apiClient('/kesiswaan-bk/bk/konferensi', { method: 'POST', data: kkForm });
      toast.success('Berita Acara Konferensi Kasus tersimpan.');
      setKkForm({
        studentId: '',
        tanggalKonferensi: new Date().toISOString().slice(0, 10),
        pesertaRingkas: 'Guru BK, Wali Kelas, Wakamad Kesiswaan, Orang Tua',
        kesepakatanUmum: '',
        laporanPrivat: '',
      });
      loadAll();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleUploadExcelPreview = async (file: File, kind: 'psikotes' | 'penerimaan_pt') => {
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('kind', kind);
      setImportKind(kind);
      setImportFileName(file.name);
      const preview = await apiClient<any>('/kesiswaan-bk/import/preview', { method: 'POST', data: fd });
      setImportPreview(preview);
      toast.success(`Pratinjau ${file.name}: ${preview.validCount} baris valid, ${preview.errorCount} perlu koreksi.`);
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleCommitImport = async () => {
    if (!importPreview?.rows) return;
    try {
      const res = await apiClient<any>('/kesiswaan-bk/import/commit', {
        method: 'POST',
        data: { kind: importKind, fileName: importFileName, rows: importPreview.rows },
      });
      toast.success(`Impor berhasil: ${res.batch?.barisValid || 0} baris masuk ke database.`);
      setImportPreview(null);
      loadAll();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const copyPublicCurhatUrl = () => {
    const url = `${window.location.origin}/bk-curhat`;
    navigator.clipboard?.writeText(url);
    toast.success(`Tautan Curhat & Konseling Siswa disalin: ${url}`);
  };

  if (loading && !access) {
    return <div className="p-8 text-center text-sm text-gray-500">Memuat Ruang Kerja Bimbingan &amp; Konseling...</div>;
  }

  return (
    <div className="space-y-4">
      {/* Calm Indigo/Teal Header Banner */}
      <div className="p-5 rounded-2xl bg-gradient-to-br from-slate-800 via-teal-900 to-indigo-900 text-white shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 text-[11px] font-bold mb-1.5">
            <Lock size={12} /> RUANG KONSELING &amp; KESEJAHTERAAN SISWA (TERENKRIPSI AES-256-GCM)
          </div>
          <h1 className="text-xl md:text-2xl font-extrabold tracking-tight">Bimbingan &amp; Konseling (Unit BK)</h1>
          <p className="text-xs md:text-sm text-teal-100 mt-0.5">
            {access?.canViewBkSecret
              ? 'Akses Penuh Konselor BK: seluruh catatan sesi individual, home visit, dan konferensi kasus terproteksi enkripsi.'
              : 'Mode Manajemen Non-Privat: isi catatan sesi konseling individual dan laporan home visit tetap terkunci khusus Guru BK.'}
          </p>
        </div>

        <button
          type="button"
          onClick={copyPublicCurhatUrl}
          className="px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-xs font-bold inline-flex items-center gap-2 shrink-0"
        >
          <Copy size={14} /> Salin Link Curhat Siswa (/bk-curhat)
        </button>
      </div>

      {/* Navigation Pills */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {[
          { id: 'kasus', label: 'Inbox Rujukan & Sesi Konseling', icon: Inbox },
          { id: 'kunjungan', label: 'Home Visit & Konferensi Kasus', icon: Home },
          { id: 'psikotes', label: 'Psikotes & Gaya Belajar', icon: Brain },
          { id: 'pt', label: 'Penerimaan PT (Kelas XII)', icon: GraduationCap },
          { id: 'setup', label: 'Kelas Binaan BK & Topik', icon: Settings2 },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as BkTab)}
              className={`px-3.5 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-all ${
                tab === item.id
                  ? 'bg-teal-700 text-white shadow-sm'
                  : 'bg-white dark:bg-[#111] border border-gray-200 dark:border-[#222] text-gray-600 dark:text-gray-300 hover:border-teal-500'
              }`}
            >
              <Icon size={15} /> {item.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: INBOX RUJUKAN, TIKET & KONSELING ENKRIPSI */}
      {tab === 'kasus' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 space-y-4">
            <div className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222]">
              <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-2 flex items-center gap-1.5">
                <Inbox size={15} className="text-teal-600" /> Antrean Rujukan &amp; Permohonan Konseling ({casesList.length})
              </h3>
              <div className="max-h-[430px] overflow-y-auto space-y-2 pr-1">
                {casesList.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => openCaseDetail(c.id)}
                    className={`w-full text-left p-3 rounded-xl border transition-all text-xs ${
                      selectedCase?.id === c.id
                        ? 'border-teal-600 bg-teal-50/70 dark:bg-teal-900/20'
                        : 'border-gray-100 dark:border-[#222] hover:border-teal-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-gray-900 dark:text-white">
                        {c.modeSamaran && c.aliasNama ? `${c.aliasNama} (Samaran)` : c.studentName}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[10px] font-bold uppercase">{c.status}</span>
                    </div>
                    <p className="font-semibold text-gray-700 dark:text-gray-200 mt-1">{c.judulKasusUmum}</p>
                    <p className="text-[11px] text-gray-500 mt-0.5">
                      {c.className || '-'} • Sumber: {c.sumberRujukan} {c.jadwalTemu ? `• Temu: ${c.jadwalTemu}` : ''}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            {/* New Case / Referral Form */}
            <form onSubmit={handleCreateCase} className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] space-y-2.5">
              <h4 className="text-sm font-bold text-gray-900 dark:text-white">Buka Kasus / Jadwal Konseling Baru</h4>
              <select
                required
                value={newCaseForm.studentId}
                onChange={(e) => setNewCaseForm({ ...newCaseForm, studentId: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818] text-xs"
              >
                <option value="">Pilih Siswa...</option>
                {studentsRef.map((s) => <option key={s.id} value={s.id}>{s.fullName} ({s.className})</option>)}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={newCaseForm.topikId}
                  onChange={(e) => setNewCaseForm({ ...newCaseForm, topikId: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818] text-xs"
                >
                  <option value="">Topik Umum BK...</option>
                  {topikList.map((t) => <option key={t.id} value={t.id}>{t.bidang}: {t.judulTopik}</option>)}
                </select>
                <input
                  placeholder="Jadwal temu (cth: Kamis 10:00)"
                  value={newCaseForm.jadwalTemu}
                  onChange={(e) => setNewCaseForm({ ...newCaseForm, jadwalTemu: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818] text-xs"
                />
              </div>
              <input
                required
                placeholder="Judul umum kasus / keperluan..."
                value={newCaseForm.judulKasusUmum}
                onChange={(e) => setNewCaseForm({ ...newCaseForm, judulKasusUmum: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818] text-xs"
              />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-teal-700 text-white text-xs font-bold hover:bg-teal-800">
                Buat Tiket Konseling
              </button>
            </form>
          </div>

          {/* Right Panel: Selected Case Detail + Encrypted Sessions */}
          <div className="lg:col-span-7 p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222]">
            {!selectedCase ? (
              <div className="py-20 text-center text-xs text-gray-400 space-y-2">
                <HeartHandshake size={36} className="mx-auto text-teal-600/50" />
                <p>Pilih salah satu antrean rujukan / tiket konseling di sebelah kiri untuk melihat status koordinasi &amp; catatan sesi terenkripsi.</p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-gray-100 dark:border-[#222]">
                  <div>
                    <h3 className="text-base font-extrabold text-gray-900 dark:text-white">{selectedCase.judulKasusUmum}</h3>
                    <p className="text-xs text-gray-500">Sumber: {selectedCase.sumberRujukan}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDrawerStudentId(selectedCase.studentId)}
                    className="px-3 py-1.5 rounded-lg bg-teal-50 dark:bg-teal-900/30 text-teal-700 dark:text-teal-300 text-xs font-bold inline-flex items-center gap-1"
                  >
                    <Eye size={13} /> Profil Siswa 360°
                  </button>
                </div>

                {selectedCase.masked || !access?.canViewBkSecret ? (
                  <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
                    <Lock size={16} className="shrink-0 mt-0.5" />
                    <div>
                      <strong>Catatan Konseling Privat Terkunci:</strong> Konten catatan konseling dienkripsi khusus untuk Guru BK pengampu.
                      <div className="mt-1">Status Koordinasi Umum: {selectedCase.statusKoordinasiPublik || '-'}</div>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Update Coordination & Schedule */}
                    <form onSubmit={handleUpdateCaseStatus} className="p-3 rounded-xl bg-gray-50 dark:bg-[#171717] border border-gray-100 dark:border-[#242424] space-y-2 text-xs">
                      <div className="font-bold text-gray-700 dark:text-gray-200">Pembaruan Status Koordinasi (Dapat Dilihat Wali Kelas &amp; Ortu Non-Rahasia)</div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <select
                          value={statusUpdateForm.status}
                          onChange={(e) => setStatusUpdateForm({ ...statusUpdateForm, status: e.target.value })}
                          className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-white dark:bg-[#111]"
                        >
                          {['terbuka', 'dalam_konseling', 'pemantauan', 'selesai', 'alihtangan'].map((st) => (
                            <option key={st} value={st}>{st}</option>
                          ))}
                        </select>
                        <input
                          placeholder="Jadwal temu (cth: Jumat 09:00 R.BK)"
                          value={statusUpdateForm.jadwalTemu}
                          onChange={(e) => setStatusUpdateForm({ ...statusUpdateForm, jadwalTemu: e.target.value })}
                          className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-white dark:bg-[#111]"
                        />
                      </div>
                      <div className="flex gap-2">
                        <input
                          placeholder="Pesan koordinasi umum untuk Wali Kelas..."
                          value={statusUpdateForm.statusKoordinasiPublik}
                          onChange={(e) => setStatusUpdateForm({ ...statusUpdateForm, statusKoordinasiPublik: e.target.value })}
                          className="flex-1 px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-white dark:bg-[#111]"
                        />
                        <button type="submit" className="px-3.5 py-2 rounded-xl bg-teal-700 text-white font-bold">Simpan Status</button>
                      </div>
                    </form>

                    {/* Add Encrypted Counseling Note */}
                    <form onSubmit={handleAddSession} className="p-3.5 rounded-xl bg-teal-50/50 dark:bg-teal-900/15 border border-teal-200/70 dark:border-teal-800/40 space-y-2 text-xs">
                      <div className="font-bold text-teal-900 dark:text-teal-200 flex items-center gap-1.5">
                        <ShieldCheck size={14} /> Tambah Catatan Sesi Konseling (Terenkripsi AES-256-GCM)
                      </div>
                      <select
                        value={sessionForm.metode}
                        onChange={(e) => setSessionForm({ ...sessionForm, metode: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-white dark:bg-[#111]"
                      >
                        {['Tatap Muka Individual', 'Konseling Kelompok', 'Konsultasi Orang Tua', 'Observasi Kelas'].map((m) => (
                          <option key={m} value={m}>{m}</option>
                        ))}
                      </select>
                      <textarea
                        required
                        rows={3}
                        placeholder="Catatan hasil sesi konseling (hanya Guru BK yang dapat mendekripsi dan membaca teks ini)..."
                        value={sessionForm.catatanPrivat}
                        onChange={(e) => setSessionForm({ ...sessionForm, catatanPrivat: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-white dark:bg-[#111]"
                      />
                      <input
                        placeholder="Rencana tindak lanjut umum..."
                        value={sessionForm.rencanaTindakLanjutUmum}
                        onChange={(e) => setSessionForm({ ...sessionForm, rencanaTindakLanjutUmum: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-white dark:bg-[#111]"
                      />
                      <button type="submit" className="px-4 py-2 rounded-xl bg-teal-700 text-white font-bold hover:bg-teal-800">
                        Simpan Catatan Terenkripsi
                      </button>
                    </form>

                    {/* Session History */}
                    <div className="space-y-2">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500">Riwayat Sesi ({(selectedCase.sesiList || []).length})</h4>
                      {(selectedCase.sesiList || []).map((sesi: any) => (
                        <div key={sesi.id} className="p-3 rounded-xl border border-gray-100 dark:border-[#222] text-xs space-y-1">
                          <div className="flex justify-between font-bold text-gray-800 dark:text-gray-100">
                            <span>{sesi.metode}</span>
                            <span className="font-mono text-gray-400">{sesi.tanggalSesi}</span>
                          </div>
                          <p className="text-gray-700 dark:text-gray-200 whitespace-pre-wrap">{sesi.catatanPrivat}</p>
                          {sesi.rencanaTindakLanjutUmum && (
                            <p className="text-[11px] text-teal-700 dark:text-teal-300 font-semibold">Tindak Lanjut: {sesi.rencanaTindakLanjutUmum}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: HOME VISIT & KONFERENSI KASUS */}
      {tab === 'kunjungan' && (
        !access?.canViewBkSecret ? (
          <div className="p-8 rounded-2xl bg-white dark:bg-[#111] border border-gray-200 dark:border-[#222] text-center text-sm text-gray-500 space-y-2">
            <Lock size={30} className="mx-auto text-teal-600" />
            <p>Akses Home Visit &amp; Konferensi Kasus Privat khusus dibuka oleh <strong>Guru BK</strong>.</p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Home Visit Form */}
              <form onSubmit={handleCreateHomeVisit} className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] space-y-2.5 text-xs">
                <h3 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
                  <Home size={15} className="text-teal-600" /> Catat Home Visit + Kesepakatan Ortu (Portal Ortu)
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  <select required value={hvForm.studentId} onChange={(e) => setHvForm({ ...hvForm, studentId: e.target.value })} className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818]">
                    <option value="">Pilih Siswa...</option>
                    {studentsRef.map((s) => <option key={s.id} value={s.id}>{s.fullName} ({s.className})</option>)}
                  </select>
                  <input type="date" value={hvForm.tanggalKunjungan} onChange={(e) => setHvForm({ ...hvForm, tanggalKunjungan: e.target.value })} className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818]" />
                </div>
                <input placeholder="Alamat Kunjungan..." value={hvForm.alamatKunjungan} onChange={(e) => setHvForm({ ...hvForm, alamatKunjungan: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818]" />
                <textarea required rows={2} placeholder="Laporan Privat Kunjungan Rumah (terenkripsi AES-256-GCM, TIDAK tampil di Portal Ortu)..." value={hvForm.laporanPrivat} onChange={(e) => setHvForm({ ...hvForm, laporanPrivat: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818]" />
                <textarea rows={2} placeholder="Kesepakatan Pembinaan Bersama (ditampilkan ke Portal Orang Tua untuk konfirmasi 1-klik)..." value={hvForm.rekomendasiUmum} onChange={(e) => setHvForm({ ...hvForm, rekomendasiUmum: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818]" />
                <label className="flex items-center gap-2 text-[11px] text-gray-500">
                  <Upload size={13} /> Dokumentasi/Berita Acara Privat:
                  <input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" onChange={(e) => setHvForm({ ...hvForm, file: e.target.files?.[0] || null })} />
                </label>
                <button type="submit" className="px-4 py-2 rounded-xl bg-teal-700 text-white font-bold">Simpan Home Visit</button>
              </form>

              {/* Konferensi Kasus Form */}
              <form onSubmit={handleCreateKonferensi} className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] space-y-2.5 text-xs">
                <h3 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
                  <Users2 size={15} className="text-indigo-600" /> Berita Acara Konferensi Kasus
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  <select required value={kkForm.studentId} onChange={(e) => setKkForm({ ...kkForm, studentId: e.target.value })} className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818]">
                    <option value="">Pilih Siswa...</option>
                    {studentsRef.map((s) => <option key={s.id} value={s.id}>{s.fullName} ({s.className})</option>)}
                  </select>
                  <input type="date" value={kkForm.tanggalKonferensi} onChange={(e) => setKkForm({ ...kkForm, tanggalKonferensi: e.target.value })} className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818]" />
                </div>
                <input required placeholder="Peserta Konferensi Kasus..." value={kkForm.pesertaRingkas} onChange={(e) => setKkForm({ ...kkForm, pesertaRingkas: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818]" />
                <textarea required rows={2} placeholder="Kesepakatan Umum / Keputusan Pembinaan (ditampilkan ke Portal Ortu untuk konfirmasi)..." value={kkForm.kesepakatanUmum} onChange={(e) => setKkForm({ ...kkForm, kesepakatanUmum: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818]" />
                <textarea required rows={2} placeholder="Notulen Privat Konferensi Kasus (terenkripsi AES-256-GCM)..." value={kkForm.laporanPrivat} onChange={(e) => setKkForm({ ...kkForm, laporanPrivat: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818]" />
                <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-bold">Simpan Konferensi Kasus</button>
              </form>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] space-y-2 text-xs">
                <h4 className="text-sm font-bold">Riwayat Home Visit ({homeVisits.length})</h4>
                {homeVisits.map((h) => (
                  <div key={h.id} className="p-3 rounded-xl border border-gray-100 dark:border-[#222] space-y-1">
                    <div className="flex justify-between font-bold">
                      <span>{h.studentName}</span>
                      <span className="font-mono text-gray-400">{h.tanggalKunjungan}</span>
                    </div>
                    <p className="text-gray-700 dark:text-gray-200">{h.laporanPrivat}</p>
                    {h.rekomendasiUmum && <p className="text-teal-700 font-semibold">Kesepakatan: {h.rekomendasiUmum}</p>}
                    <div className="flex items-center justify-between pt-1">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                        h.konfirmasiOrtuStatus === 'disetujui' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'
                      }`}>Konfirmasi Ortu: {h.konfirmasiOrtuStatus}</span>
                      {h.attachmentId && (
                        <a href={`${API_BASE_URL}/kesiswaan-bk/attachments/private/${h.attachmentId}`} target="_blank" rel="noreferrer" className="text-teal-700 underline inline-flex items-center gap-1">
                          <FileText size={12} /> Unduh Lampiran Privat
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] space-y-2 text-xs">
                <h4 className="text-sm font-bold">Riwayat Konferensi Kasus ({konferensiList.length})</h4>
                {konferensiList.map((k) => (
                  <div key={k.id} className="p-3 rounded-xl border border-gray-100 dark:border-[#222] space-y-1">
                    <div className="flex justify-between font-bold">
                      <span>{k.studentName}</span>
                      <span className="font-mono text-gray-400">{k.tanggalKonferensi}</span>
                    </div>
                    <p className="font-semibold text-indigo-700">Kesepakatan: {k.kesepakatanUmum}</p>
                    <p className="text-gray-600 dark:text-gray-300">{k.laporanPrivat}</p>
                    <span className="inline-block px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold uppercase">
                      Konfirmasi Ortu: {k.konfirmasiOrtuStatus}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )
      )}

      {/* TAB 3: PSIKOTES & GAYA BELAJAR */}
      {tab === 'psikotes' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {access?.canViewPsikotesRaw && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  apiClient('/kesiswaan-bk/psikotes', { method: 'POST', data: psiForm }).then(() => {
                    toast.success('Hasil asesmen minat & psikotes tersimpan.');
                    loadAll();
                  });
                }}
                className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] space-y-2.5 text-xs"
              >
                <h3 className="text-sm font-bold text-gray-900 dark:text-white">Input Hasil Psikotes &amp; Minat Belajar</h3>
                <div className="grid grid-cols-2 gap-2">
                  <select required value={psiForm.studentId} onChange={(e) => setPsiForm({ ...psiForm, studentId: e.target.value })} className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818]">
                    <option value="">Pilih Siswa...</option>
                    {studentsRef.map((s) => <option key={s.id} value={s.id}>{s.fullName} ({s.className})</option>)}
                  </select>
                  <input type="date" value={psiForm.tanggalTes} onChange={(e) => setPsiForm({ ...psiForm, tanggalTes: e.target.value })} className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818]" />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <input placeholder="Gaya Belajar (Visual...)" value={psiForm.gayaBelajar} onChange={(e) => setPsiForm({ ...psiForm, gayaBelajar: e.target.value })} className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818]" />
                  <input placeholder="RIASEC (RIA...)" value={psiForm.riasecKode} onChange={(e) => setPsiForm({ ...psiForm, riasecKode: e.target.value })} className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818]" />
                  <input type="number" placeholder="Skor IQ (Opsional)" value={psiForm.iqSkor} onChange={(e) => setPsiForm({ ...psiForm, iqSkor: e.target.value })} className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818]" />
                </div>
                <input placeholder="Bakat Utama & Rekomendasi Peminatan/Jurusan..." value={psiForm.rekomendasiJurusan} onChange={(e) => setPsiForm({ ...psiForm, rekomendasiJurusan: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818]" />
                <button type="submit" className="px-4 py-2 rounded-xl bg-teal-700 text-white font-bold">Simpan Hasil Asesmen</button>
              </form>
            )}

            {access?.canImportExcel && (
              <div className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] space-y-2.5 text-xs">
                <h3 className="text-sm font-bold text-gray-900 dark:text-white">Impor Massal Excel (.xlsx) Hasil Psikotes</h3>
                <p className="text-gray-500">Kolom: `NISN/NIS`, `Tanggal Tes`, `Lembaga`, `IQ`, `Kategori IQ`, `Gaya Belajar`, `Bakat`, `RIASEC`, `MBTI`, `Rekomendasi`.</p>
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={(e) => e.target.files?.[0] && handleUploadExcelPreview(e.target.files[0], 'psikotes')}
                  className="block w-full text-xs"
                />
                {importPreview && importKind === 'psikotes' && (
                  <div className="p-3 rounded-xl bg-teal-50 dark:bg-teal-900/20 space-y-2">
                    <div className="font-bold">Siap Diimpor: {importPreview.validCount} valid, {importPreview.errorCount} error.</div>
                    <button type="button" onClick={handleCommitImport} className="px-3 py-1.5 rounded-lg bg-teal-700 text-white font-bold">
                      Terapkan Impor Psikotes
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] overflow-x-auto text-xs">
            <h4 className="text-sm font-bold mb-2">Data Hasil Asesmen Minat &amp; Psikotes ({psikotesList.length})</h4>
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-gray-100 dark:border-[#222] text-gray-500">
                  <th className="py-2 pr-3">Siswa</th>
                  <th className="py-2 pr-3">Kelas</th>
                  <th className="py-2 pr-3">Gaya Belajar</th>
                  <th className="py-2 pr-3">RIASEC / IQ</th>
                  <th className="py-2">Rekomendasi Jurusan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-[#222]">
                {psikotesList.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2 pr-3 font-bold">{p.studentName}</td>
                    <td className="py-2 pr-3">{p.className}</td>
                    <td className="py-2 pr-3">{p.gayaBelajar || '-'}</td>
                    <td className="py-2 pr-3">{p.riasecKode || '-'} {!p.maskedRaw && p.iqSkor ? `• IQ ${p.iqSkor}` : ''}</td>
                    <td className="py-2">{p.rekomendasiJurusan || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: PENERIMAAN PERGURUAN TINGGI (KELAS XII) */}
      {tab === 'pt' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                apiClient('/kesiswaan-bk/penerimaan-pt', { method: 'POST', data: ptForm }).then(() => {
                  toast.success('Data penerimaan perguruan tinggi ditambahkan.');
                  setPtForm({ ...ptForm, studentId: '', namaKampus: '', programStudi: '' });
                  loadAll();
                });
              }}
              className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] space-y-2.5 text-xs"
            >
              <h3 className="text-sm font-bold text-gray-900 dark:text-white">Input Kelulusan Perguruan Tinggi (Kelas XII)</h3>
              <div className="grid grid-cols-2 gap-2">
                <select required value={ptForm.studentId} onChange={(e) => setPtForm({ ...ptForm, studentId: e.target.value })} className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818]">
                  <option value="">Pilih Siswa...</option>
                  {studentsRef.map((s) => <option key={s.id} value={s.id}>{s.fullName} ({s.className})</option>)}
                </select>
                <select value={ptForm.jalurMasuk} onChange={(e) => setPtForm({ ...ptForm, jalurMasuk: e.target.value })} className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818]">
                  {['SNBP', 'SNBT', 'SPAN-PTKIN', 'UM-PTKIN', 'Mandiri PTN', 'Kedinasan', 'PTS / Beasiswa'].map((j) => (
                    <option key={j} value={j}>{j}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input required placeholder="Nama Kampus..." value={ptForm.namaKampus} onChange={(e) => setPtForm({ ...ptForm, namaKampus: e.target.value })} className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818]" />
                <input required placeholder="Program Studi..." value={ptForm.programStudi} onChange={(e) => setPtForm({ ...ptForm, programStudi: e.target.value })} className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818]" />
              </div>
              <button type="submit" className="px-4 py-2 rounded-xl bg-teal-700 text-white font-bold">Simpan Penerimaan PT</button>
            </form>

            {access?.canImportExcel && (
              <div className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] space-y-2.5 text-xs">
                <h3 className="text-sm font-bold text-gray-900 dark:text-white">Impor Massal Excel (.xlsx) Kelulusan PT Kelas XII</h3>
                <p className="text-gray-500">Validasi otomatis hanya mencocokkan siswa Kelas XII aktif (`NISN/NIS`, `Jalur`, `Nama Kampus`, `Jenis PTN/PTKIN/PTS`, `Program Studi`, `Status`).</p>
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={(e) => e.target.files?.[0] && handleUploadExcelPreview(e.target.files[0], 'penerimaan_pt')}
                  className="block w-full text-xs"
                />
                {importPreview && importKind === 'penerimaan_pt' && (
                  <div className="p-3 rounded-xl bg-teal-50 dark:bg-teal-900/20 space-y-2">
                    <div className="font-bold">Siap Diimpor: {importPreview.validCount} valid, {importPreview.errorCount} error.</div>
                    <button type="button" onClick={handleCommitImport} className="px-3 py-1.5 rounded-lg bg-teal-700 text-white font-bold">
                      Terapkan Impor PT
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] overflow-x-auto text-xs">
            <h4 className="text-sm font-bold mb-2">Daftar Penerimaan Perguruan Tinggi ({ptList.length})</h4>
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-gray-100 dark:border-[#222] text-gray-500">
                  <th className="py-2 pr-3">Siswa</th>
                  <th className="py-2 pr-3">Kelas</th>
                  <th className="py-2 pr-3">Jalur</th>
                  <th className="py-2 pr-3">Kampus &amp; Prodi</th>
                  <th className="py-2 text-right">Pilihan Final</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-[#222]">
                {ptList.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2 pr-3 font-bold">{p.studentName}</td>
                    <td className="py-2 pr-3">{p.className}</td>
                    <td className="py-2 pr-3">{p.jalurMasuk}</td>
                    <td className="py-2 pr-3">{p.namaKampus} — {p.programStudi}</td>
                    <td className="py-2 text-right">
                      {p.isPilihanFinal ? (
                        <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-700 font-bold text-[10px]">FINAL</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => apiClient(`/kesiswaan-bk/penerimaan-pt/${p.id}/final`, { method: 'PUT' }).then(loadAll)}
                          className="text-teal-700 underline font-semibold"
                        >
                          Jadikan Final
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: SETUP BINAAN KELAS BK & TOPIK KONSELING */}
      {tab === 'setup' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
          <div className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] space-y-3">
            <h3 className="text-sm font-bold">Pembagian Kelas Binaan Guru BK</h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!binaanForm.employeeId || !binaanForm.classId) return;
                apiClient('/kesiswaan-bk/bk/binaan', { method: 'POST', data: binaanForm }).then(() => {
                  toast.success('Kelas binaan BK ditambahkan.');
                  loadAll();
                });
              }}
              className="grid grid-cols-1 sm:grid-cols-3 gap-2"
            >
              <select required value={binaanForm.employeeId} onChange={(e) => setBinaanForm({ ...binaanForm, employeeId: e.target.value })} className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818]">
                <option value="">Pilih Guru BK...</option>
                {employeesRef.map((emp) => <option key={emp.id} value={emp.id}>{emp.name}</option>)}
              </select>
              <select required value={binaanForm.classId} onChange={(e) => setBinaanForm({ ...binaanForm, classId: e.target.value })} className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818]">
                <option value="">Pilih Kelas...</option>
                {classesRef.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <button type="submit" className="px-3 py-2 rounded-xl bg-teal-700 text-white font-bold inline-flex items-center justify-center gap-1">
                <Plus size={14} /> Hubungkan
              </button>
            </form>
            <div className="space-y-1.5 max-h-72 overflow-y-auto">
              {binaanList.map((b) => (
                <div key={b.id} className="px-3 py-2 rounded-xl border border-gray-100 dark:border-[#222] flex justify-between items-center">
                  <span><strong>{b.className}</strong> → {b.teacherName}</span>
                  <button type="button" onClick={() => apiClient(`/kesiswaan-bk/bk/binaan/${b.id}`, { method: 'DELETE' }).then(loadAll)} className="text-red-500">
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] space-y-3">
            <h3 className="text-sm font-bold">Kamus Topik Layanan Konseling (Pribadi, Sosial, Belajar, Karir)</h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!topikForm.judulTopik.trim()) return;
                apiClient('/kesiswaan-bk/bk/topik', { method: 'POST', data: topikForm }).then(() => {
                  toast.success('Topik layanan BK ditambahkan.');
                  setTopikForm({ bidang: 'Pribadi', judulTopik: '', tingkatSasaran: 'Semua Jenjang' });
                  loadAll();
                });
              }}
              className="grid grid-cols-1 sm:grid-cols-3 gap-2"
            >
              <select value={topikForm.bidang} onChange={(e) => setTopikForm({ ...topikForm, bidang: e.target.value })} className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818]">
                {['Pribadi', 'Sosial', 'Belajar', 'Karir'].map((b) => <option key={b} value={b}>{b}</option>)}
              </select>
              <input required placeholder="Nama topik konseling..." value={topikForm.judulTopik} onChange={(e) => setTopikForm({ ...topikForm, judulTopik: e.target.value })} className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818]" />
              <button type="submit" className="px-3 py-2 rounded-xl bg-teal-700 text-white font-bold inline-flex items-center justify-center gap-1">
                <Plus size={14} /> Tambah Topik
              </button>
            </form>
            <div className="space-y-1.5 max-h-72 overflow-y-auto">
              {topikList.map((t) => (
                <div key={t.id} className="px-3 py-2 rounded-xl border border-gray-100 dark:border-[#222] flex justify-between">
                  <span><strong className="text-teal-700">{t.bidang}</strong> • {t.judulTopik}</span>
                  <span className="text-gray-400">{t.tingkatSasaran || 'Semua'}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <StudentProfile360Drawer studentId={drawerStudentId} onClose={() => setDrawerStudentId(null)} />
    </div>
  );
};
