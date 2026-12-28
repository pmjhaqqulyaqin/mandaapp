import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { apiClient } from '../../lib/api';
import { ArchiveModeBanner } from '../../components/ArchiveModeBanner';
import { ScannerEngine } from '../attendance/components/ScannerEngine';
import {
  ShieldAlert, QrCode, DoorOpen, Monitor, BookUser, FileCheck2,
  Camera, CameraOff, CheckCircle2, Clock, Printer, UserCheck,
  Search, Plus, Trash2, AlertTriangle, Eye,
} from 'lucide-react';
import { StudentProfile360Drawer } from './StudentProfile360Drawer';

type PiketTab = 'lapangan' | 'izin' | 'kelas_kosong' | 'buku_tamu' | 'jurnal_lkh';

const HARI_LABEL: Record<number, string> = {
  1: 'Senin',
  2: 'Selasa',
  3: 'Rabu',
  4: 'Kamis',
  5: 'Jumat',
  6: 'Sabtu',
};

function parseQrStudentCode(raw: string): string {
  const txt = (raw || '').trim();
  if (!txt) return '';
  try {
    if (txt.startsWith('{')) {
      const parsed = JSON.parse(txt);
      return String(parsed.nis || parsed.nisn || txt).trim();
    }
    if (txt.startsWith('http')) {
      const u = new URL(txt);
      return u.searchParams.get('nis') || u.searchParams.get('nisn') || u.pathname.split('/').pop() || txt;
    }
  } catch {}
  return txt;
}

export const GuruPiketPage: React.FC = () => {
  const [tab, setTab] = useState<PiketTab>('lapangan');
  const [dashboard, setDashboard] = useState<any>(null);
  const [kamusList, setKamusList] = useState<any[]>([]);
  const [studentsRef, setStudentsRef] = useState<any[]>([]);
  const [employeesRef, setEmployeesRef] = useState<any[]>([]);
  const [perizinanList, setPerizinanList] = useState<any[]>([]);
  const [kelasKosongData, setKelasKosongData] = useState<any>(null);
  const [bukuTamuList, setBukuTamuList] = useState<any[]>([]);
  const [piketLogs, setPiketLogs] = useState<any[]>([]);
  const [jadwalPiket, setJadwalPiket] = useState<any[]>([]);
  const [access, setAccess] = useState<any>(null);
  const [signers, setSigners] = useState<any>(null);
  const [drawerStudentId, setDrawerStudentId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Quick Field Scan / Action
  const [scannerOpen, setScannerOpen] = useState(false);
  const [stuQuery, setStuQuery] = useState('');
  const [quickForm, setQuickForm] = useState({
    nisOrNisn: '',
    studentId: '',
    kategoriId: '',
    mode: 'terlambat' as 'terlambat' | 'atribut' | 'pelanggaran',
    deskripsi: '',
    lokasi: 'Gerbang Utama Madrasah',
    rujukBk: false,
  });

  // Izin Keluar/Masuk
  const [izinForm, setIzinForm] = useState({
    studentId: '',
    jenisIzin: 'Izin Keluar Lingkungan',
    alasan: '',
    jamKeluarAktual: new Date().toTimeString().slice(0, 5),
    estimasiKembali: '12:00',
  });

  // Kelas Kosong
  const [overrideJamKe, setOverrideJamKe] = useState<string>('');
  const [assignTarget, setAssignTarget] = useState<any>(null);
  const [assignForm, setAssignForm] = useState({
    statusGuru: 'Belum Hadir',
    tindakan: 'Tugas Mandiri',
    penggantiEmployeeId: '',
    catatanTugas: '',
  });

  // Buku Tamu Lobi (90d UU PDP)
  const [tamuForm, setTamuForm] = useState({
    namaTamu: '',
    instansi: '',
    noHp: '',
    kategoriTamu: 'Orang Tua / Wali',
    keperluan: '',
    pihakDitujuEmployeeId: '',
  });

  // Jurnal Piket & LKH Sync
  const [logForm, setLogForm] = useState({
    jamCheckin: '06:30',
    ringkasanKejadian: '',
    keamananCatatan: 'Gerbang & area madrasah aman terkendali',
    kebersihanCatatan: 'Halaman & koridor bersih',
    insidenCatatan: '',
    syncToLkh: true,
    checkout: true,
  });

  // Jadwal Piket Management (Wakamad/Admin)
  const [jadwalForm, setJadwalForm] = useState({
    employeeId: '',
    hariKe: 1,
    shiftNama: 'Shift Pagi (06:30 - 13:30)',
    jamMulai: '06:30',
    jamSelesai: '13:30',
    lokasiPos: 'Gerbang & Pos Lobi Depan',
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [acc, dash, kamus, stus, emps, perms, kosong, tamu, logs, jadwal, sig] = await Promise.all([
        apiClient<any>('/kesiswaan-bk/access'),
        apiClient<any>('/kesiswaan-bk/piket/dashboard'),
        apiClient<any[]>('/kesiswaan-bk/kamus-pelanggaran'),
        apiClient<any[]>('/kesiswaan-bk/ref/students'),
        apiClient<any[]>('/kesiswaan-bk/ref/employees'),
        apiClient<any[]>('/kesiswaan-bk/perizinan'),
        apiClient<any>(`/kesiswaan-bk/piket/kelas-kosong${overrideJamKe ? `?jamKe=${overrideJamKe}` : ''}`),
        apiClient<any[]>('/kesiswaan-bk/piket/buku-tamu'),
        apiClient<any[]>('/kesiswaan-bk/piket/logs'),
        apiClient<any[]>('/kesiswaan-bk/piket/jadwal'),
        apiClient<any>('/kesiswaan-bk/ref/signers').catch(() => null),
      ]);
      setAccess(acc);
      setDashboard(dash);
      setKamusList(kamus || []);
      if (kamus?.length && !quickForm.kategoriId) {
        const tardyCat = kamus.find((k) => k.namaPelanggaran.toLowerCase().includes('terlambat')) || kamus[0];
        setQuickForm((f) => ({ ...f, kategoriId: tardyCat.id }));
      }
      setStudentsRef(stus || []);
      setEmployeesRef(emps || []);
      setPerizinanList(perms || []);
      setKelasKosongData(kosong);
      setBukuTamuList(tamu || []);
      setPiketLogs(logs || []);
      setJadwalPiket(jadwal || []);
      setSigners(sig);
    } catch (e: any) {
      toast.error(e.message || 'Gagal memuat Ruang Operasional Guru Piket.');
    } finally {
      setLoading(false);
    }
  }, [overrideJamKe]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleQrDetected = (raw: string) => {
    const code = parseQrStudentCode(raw);
    if (!code) return;
    const matched = studentsRef.find((s) => s.nis === code || s.nisn === code);
    setQuickForm((f) => ({
      ...f,
      nisOrNisn: code,
      studentId: matched?.id || '',
    }));
    setScannerOpen(false);
    if (matched) {
      toast.success(`QR Terbaca: ${matched.fullName} (${matched.className})`);
    } else {
      toast.info(`Kode terdeteksi: ${code}. Silakan verifikasi / klik Catat.`);
    }
  };

  const handleQuickAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickForm.studentId && !quickForm.nisOrNisn.trim()) {
      return toast.error('Pilih siswa dari pencarian atau scan QR kartu pelajar terlebih dahulu.');
    }
    if (!quickForm.kategoriId) return toast.error('Pilih kategori kejadian.');
    try {
      const res = await apiClient<any>('/kesiswaan-bk/piket/quick-action', {
        method: 'POST',
        data: quickForm,
      });
      toast.success(`Tercatat: ${res.student?.fullName} (${res.student?.className})`);
      setQuickForm((f) => ({ ...f, nisOrNisn: '', studentId: '', deskripsi: '', rujukBk: false }));
      loadAll();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleCreateIzin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!izinForm.studentId || !izinForm.alasan.trim()) return toast.error('Lengkapi siswa dan keperluan izin.');
    try {
      await apiClient('/kesiswaan-bk/perizinan', { method: 'POST', data: izinForm });
      toast.success('Kartu izin keluar/masuk diterbitkan.');
      setIzinForm((f) => ({ ...f, studentId: '', alasan: '' }));
      loadAll();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleAssignKelasKosong = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignTarget) return;
    try {
      await apiClient('/kesiswaan-bk/piket/kelas-kosong/assign', {
        method: 'POST',
        data: {
          classId: assignTarget.classId,
          jamKe: assignTarget.jamKe || kelasKosongData?.currentJamKe || '-',
          teachingSubjectId: assignTarget.teachingSubjectId || null,
          guruAsalId: assignTarget.employeeId || null,
          ...assignForm,
        },
      });
      toast.success(`Penanganan ${assignTarget.className} berhasil ditetapkan oleh Guru Piket.`);
      setAssignTarget(null);
      setAssignForm({ statusGuru: 'Belum Hadir', tindakan: 'Tugas Mandiri', penggantiEmployeeId: '', catatanTugas: '' });
      loadAll();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleCreateTamu = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tamuForm.namaTamu.trim() || !tamuForm.keperluan.trim()) return toast.error('Nama tamu dan keperluan wajib diisi.');
    try {
      await apiClient('/kesiswaan-bk/piket/buku-tamu', { method: 'POST', data: tamuForm });
      toast.success('Tamu lobi tercatat (data otomatis dihapus setelah 90 hari sesuai kebijakan UU PDP).');
      setTamuForm({ namaTamu: '', instansi: '', noHp: '', kategoriTamu: 'Orang Tua / Wali', keperluan: '', pihakDitujuEmployeeId: '' });
      loadAll();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleSavePiketLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!logForm.ringkasanKejadian.trim()) return toast.error('Tulis ringkasan kegiatan piket harian.');
    try {
      const saved = await apiClient<any>('/kesiswaan-bk/piket/logs', { method: 'POST', data: logForm });
      toast.success(
        saved.syncedToLkh
          ? 'Laporan Piket tersimpan & otomatis disinkronkan menjadi draf pada LKH Generator!'
          : 'Laporan Piket Harian tersimpan.'
      );
      setLogForm((f) => ({ ...f, ringkasanKejadian: '', insidenCatatan: '' }));
      loadAll();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const printPiketReport = (log: any) => {
    const win = window.open('', '_blank', 'width=880,height=950');
    if (!win) return;
    const kamadName = signers?.kepalaMadrasah?.name || 'Kepala Madrasah';
    const kamadNip = signers?.kepalaMadrasah?.nip || '-';
    const wakamadName = signers?.wakamadKesiswaan?.name || 'Wakamad Kesiswaan';
    const wakamadNip = signers?.wakamadKesiswaan?.nip || '-';
    win.document.write(`
      <html><head><title>Laporan Guru Piket Harian - ${log.tanggal}</title>
      <style>
        body { font-family: "Times New Roman", serif; padding: 32px 42px; color: #111; line-height: 1.45; }
        .kop { text-align: center; border-bottom: 3px double #111; padding-bottom: 10px; margin-bottom: 18px; }
        .kop h2 { margin: 0; font-size: 15pt; text-transform: uppercase; }
        .kop p { margin: 2px 0; font-size: 10pt; }
        table { width: 100%; border-collapse: collapse; margin: 14px 0; font-size: 11pt; }
        td, th { border: 1px solid #333; padding: 7px 10px; text-align: left; }
        th { background: #f3f4f6; width: 32%; }
        .ttd-grid { display: flex; justify-content: space-between; margin-top: 38px; font-size: 10.5pt; }
        .ttd-col { width: 31%; }
      </style></head><body>
      <div class="kop">
        <p>KEMENTERIAN AGAMA REPUBLIK INDONESIA</p>
        <h2>MAN 2 LOMBOK TIMUR</h2>
        <p>LAPORAN JURNAL OPERASIONAL GURU PIKET HARIAN</p>
      </div>
      <table>
        <tr><th>Tanggal Piket</th><td>${log.tanggal} (${log.jamCheckin || '06:30'} s/d ${log.jamCheckout || '-'})</td></tr>
        <tr><th>Petugas Piket</th><td>${log.teacherName || access?.employeeName || '-'}</td></tr>
        <tr><th>Rekap Penanganan</th><td>Kedisiplinan/Terlambat: ${log.jumlahTerlambatDitangani} • Perizinan Keluar: ${log.jumlahIzinDiproses} • Penanganan Kelas Kosong: ${log.jumlahKelasKosongDitangani}</td></tr>
        <tr><th>Ringkasan Operasional</th><td>${log.ringkasanKejadian}</td></tr>
        <tr><th>Kondisi Keamanan</th><td>${log.keamananCatatan || '-'}</td></tr>
        <tr><th>Kondisi Kebersihan</th><td>${log.kebersihanCatatan || '-'}</td></tr>
        <tr><th>Catatan Insiden</th><td>${log.insidenCatatan || 'Tidak ada insiden menonjol.'}</td></tr>
        <tr><th>Status LKH Generator</th><td>${log.syncedToLkh ? 'Tersinkronisasi ke Draf LKH Pegawai' : 'Belum Sinkron'}</td></tr>
      </table>
      <div class="ttd-grid">
        <div class="ttd-col">Mengetahui,<br/>Kepala Madrasah<br/><br/><br/><br/><strong>${kamadName}</strong><br/>NIP. ${kamadNip}</div>
        <div class="ttd-col">Diperiksa Oleh,<br/>Wakamad Kesiswaan<br/><br/><br/><br/><strong>${wakamadName}</strong><br/>NIP. ${wakamadNip}</div>
        <div class="ttd-col">Pancor, ${log.tanggal}<br/>Guru Piket Bertugas<br/><br/><br/><br/><strong>${log.teacherName || access?.employeeName || '-'}</strong></div>
      </div>
      <script>window.onload = () => window.print();</script>
      </body></html>
    `);
    win.document.close();
  };

  const filteredStudents = stuQuery.trim()
    ? studentsRef.filter(
        (s) =>
          s.fullName?.toLowerCase().includes(stuQuery.toLowerCase()) ||
          s.nis?.includes(stuQuery) ||
          s.nisn?.includes(stuQuery)
      )
    : studentsRef.slice(0, 40);

  if (loading && !dashboard) {
    return <div className="p-8 text-center text-sm text-gray-500">Memuat Pos Operasional Guru Piket...</div>;
  }

  return (
    <div className="space-y-4">
      <ArchiveModeBanner />
      {/* Header Pos Piket Mobile-First */}
      <div className="p-5 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/20 text-[11px] font-bold mb-1.5">
            <ShieldAlert size={13} /> MODUL GURU PIKET (OPERASIONAL HARIAN)
          </div>
          <h1 className="text-xl md:text-2xl font-extrabold tracking-tight">Pos Kendali Harian Madrasah</h1>
          <p className="text-xs md:text-sm text-amber-50 mt-0.5">
            {dashboard?.tanggal} • {(dashboard?.jadwalHariIni || []).map((j: any) => j.teacherName).join(', ') || 'Mode Operasional Pos Piket'}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center shrink-0">
          <div className="px-3 py-2 rounded-xl bg-white/15 backdrop-blur-sm border border-white/20">
            <div className="text-lg font-extrabold">{dashboard?.jumlahPelanggaranHariIni ?? 0}</div>
            <div className="text-[10px] font-semibold">Disiplin Hari Ini</div>
          </div>
          <div className="px-3 py-2 rounded-xl bg-white/15 backdrop-blur-sm border border-white/20">
            <div className="text-lg font-extrabold">{(dashboard?.izinKeluarAktif || []).length}</div>
            <div className="text-[10px] font-semibold">Siswa Di Luar</div>
          </div>
          <div className="px-3 py-2 rounded-xl bg-white/15 backdrop-blur-sm border border-white/20">
            <div className="text-lg font-extrabold">{dashboard?.kelasKosongCount ?? 0}</div>
            <div className="text-[10px] font-semibold">Kelas Kosong</div>
          </div>
        </div>
      </div>

      {/* Scrollable Navigation Pills */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {[
          { id: 'lapangan', label: 'Scan Cepat Lapangan', icon: QrCode },
          { id: 'izin', label: 'Izin Keluar/Masuk', icon: DoorOpen },
          { id: 'kelas_kosong', label: 'Kelas Kosong', icon: Monitor },
          { id: 'buku_tamu', label: 'Buku Tamu Lobi (90h)', icon: BookUser },
          { id: 'jurnal_lkh', label: 'Jurnal Piket & LKH', icon: FileCheck2 },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as PiketTab)}
              className={`px-3.5 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-all ${
                tab === item.id
                  ? 'bg-amber-600 text-white shadow-sm'
                  : 'bg-white dark:bg-[#111] border border-gray-200 dark:border-[#222] text-gray-600 dark:text-gray-300 hover:border-amber-400'
              }`}
            >
              <Icon size={15} /> {item.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: SCAN CEPAT LAPANGAN */}
      {tab === 'lapangan' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
                <QrCode size={16} className="text-amber-600" /> Pencatatan Cepat Gerbang &amp; Atribut
              </h3>
              <button
                type="button"
                onClick={() => setScannerOpen((v) => !v)}
                className="px-3 py-1.5 rounded-xl bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300 text-xs font-bold inline-flex items-center gap-1.5"
              >
                {scannerOpen ? <><CameraOff size={14} /> Tutup Kamera</> : <><Camera size={14} /> Scan QR Kartu</>}
              </button>
            </div>

            {scannerOpen && (
              <div className="rounded-xl overflow-hidden border border-amber-200">
                <ScannerEngine onScan={handleQrDetected} isActive={scannerOpen} compact />
              </div>
            )}

            <form onSubmit={handleQuickAction} className="space-y-3">
              {/* Mode selector big thumb buttons */}
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'terlambat', label: 'Terlambat' },
                  { id: 'atribut', label: 'Atribut / Seragam' },
                  { id: 'pelanggaran', label: 'Kejadian Lain' },
                ].map((md) => (
                  <button
                    key={md.id}
                    type="button"
                    onClick={() => setQuickForm({ ...quickForm, mode: md.id as any })}
                    className={`py-2.5 px-2 rounded-xl text-xs font-bold border transition-all ${
                      quickForm.mode === md.id
                        ? 'bg-amber-600 text-white border-amber-600'
                        : 'bg-gray-50 dark:bg-[#181818] border-gray-200 dark:border-[#2a2a2a] text-gray-700 dark:text-gray-300'
                    }`}
                  >
                    {md.label}
                  </button>
                ))}
              </div>

              <div className="space-y-1.5">
                <div className="relative">
                  <Search size={14} className="absolute left-3 top-2.5 text-gray-400" />
                  <input
                    placeholder="Cari Nama / NIS / NISN Siswa..."
                    value={stuQuery}
                    onChange={(e) => setStuQuery(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818] text-xs"
                  />
                </div>
                <select
                  value={quickForm.studentId}
                  onChange={(e) => setQuickForm({ ...quickForm, studentId: e.target.value, nisOrNisn: '' })}
                  className="w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818] text-xs font-semibold"
                >
                  <option value="">-- Pilih Siswa ({filteredStudents.length}) --</option>
                  {filteredStudents.map((s) => (
                    <option key={s.id} value={s.id}>{s.fullName} ({s.className}) • NIS {s.nis || '-'}</option>
                  ))}
                </select>
                {quickForm.nisOrNisn && !quickForm.studentId && (
                  <p className="text-[11px] text-amber-700 font-semibold">Kode QR Terbaca: {quickForm.nisOrNisn}</p>
                )}
              </div>

              <select
                required
                value={quickForm.kategoriId}
                onChange={(e) => setQuickForm({ ...quickForm, kategoriId: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818] text-xs"
              >
                <option value="">Pilih Kategori Kejadian / Apresiasi...</option>
                {kamusList.map((k) => (
                  <option key={k.id} value={k.id}>
                    [{k.tipe === 'apresiasi' ? `+${k.poinDefault}` : `-${k.poinDefault}`}] {k.namaPelanggaran}
                  </option>
                ))}
              </select>

              <input
                placeholder="Keterangan singkat (cth: Gerbang ditutup 07:20, tanpa dasi)..."
                value={quickForm.deskripsi}
                onChange={(e) => setQuickForm({ ...quickForm, deskripsi: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818] text-xs"
              />

              <label className="flex items-center gap-2 text-xs font-semibold text-gray-700 dark:text-gray-300">
                <input
                  type="checkbox"
                  checked={quickForm.rujukBk}
                  onChange={(e) => setQuickForm({ ...quickForm, rujukBk: e.target.checked })}
                />
                Tandai untuk perhatian &amp; rujukan Unit BK
              </label>

              <div className="flex gap-2">
                <button type="submit" className="flex-1 py-3 rounded-xl bg-amber-600 text-white text-xs font-extrabold hover:bg-amber-700">
                  Catat Kejadian &amp; Sinkron Wali Kelas
                </button>
                {quickForm.studentId && (
                  <button
                    type="button"
                    onClick={() => setDrawerStudentId(quickForm.studentId)}
                    className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] text-xs font-bold inline-flex items-center gap-1"
                  >
                    <Eye size={14} /> Kontak Ortu
                  </button>
                )}
              </div>
            </form>
          </div>

          {/* Siswa sedang di luar & info cepat */}
          <div className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] space-y-3">
            <h3 className="text-sm font-bold text-gray-900 dark:text-white">Siswa Sedang Izin Keluar Kampus</h3>
            {(dashboard?.izinKeluarAktif || []).length === 0 ? (
              <p className="text-xs text-gray-400 py-8 text-center">Saat ini seluruh siswa berada di dalam lingkungan madrasah.</p>
            ) : (
              <div className="space-y-2">
                {dashboard.izinKeluarAktif.map((p: any) => (
                  <div key={p.id} className="p-3 rounded-xl border border-amber-200/70 bg-amber-50/40 dark:bg-amber-900/15 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-bold text-gray-900 dark:text-white">{p.studentName} ({p.className})</span>
                      <p className="text-gray-500">{p.jenisIzin} • Keluar {p.jamKeluarAktual || '-'} (Est. Kembali {p.estimasiKembali || '-'})</p>
                      {p.qrToken && <span className="font-mono text-[10px] text-amber-700">TOKEN: {p.qrToken}</span>}
                    </div>
                    <button
                      type="button"
                      onClick={() => apiClient(`/kesiswaan-bk/perizinan/${p.id}/kembali`, { method: 'PUT' }).then(() => { toast.success('Siswa ditandai telah kembali.'); loadAll(); })}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold shrink-0"
                    >
                      Sudah Kembali
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: IZIN KELUAR / MASUK */}
      {tab === 'izin' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <form onSubmit={handleCreateIzin} className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] space-y-3">
            <h3 className="text-sm font-bold text-gray-900 dark:text-white">Terbitkan Kartu Izin Keluar / Sakit Sementara</h3>
            <select
              required
              value={izinForm.studentId}
              onChange={(e) => setIzinForm({ ...izinForm, studentId: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818] text-xs"
            >
              <option value="">Pilih Siswa...</option>
              {studentsRef.map((s) => <option key={s.id} value={s.id}>{s.fullName} ({s.className})</option>)}
            </select>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <select
                value={izinForm.jenisIzin}
                onChange={(e) => setIzinForm({ ...izinForm, jenisIzin: e.target.value })}
                className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818] text-xs sm:col-span-1"
              >
                <option value="Izin Keluar Lingkungan">Keluar Sementara</option>
                <option value="Pulang Cepat (Sakit)">Pulang (Sakit / UKS)</option>
                <option value="Dispensasi Kegiatan">Dispensasi Tugas</option>
              </select>
              <input
                type="time"
                value={izinForm.jamKeluarAktual}
                onChange={(e) => setIzinForm({ ...izinForm, jamKeluarAktual: e.target.value })}
                className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818] text-xs"
              />
              <input
                type="time"
                value={izinForm.estimasiKembali}
                onChange={(e) => setIzinForm({ ...izinForm, estimasiKembali: e.target.value })}
                className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818] text-xs"
              />
            </div>
            <textarea
              required
              rows={2}
              placeholder="Keperluan izin / keterangan penjemput..."
              value={izinForm.alasan}
              onChange={(e) => setIzinForm({ ...izinForm, alasan: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818] text-xs"
            />
            <button type="submit" className="px-4 py-2.5 rounded-xl bg-amber-600 text-white text-xs font-bold hover:bg-amber-700">
              Terbitkan Izin &amp; Token Gerbang
            </button>
          </form>

          <div className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222]">
            <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-2">Log Izin Siswa</h3>
            <div className="max-h-80 overflow-y-auto space-y-2">
              {perizinanList.map((p) => (
                <div key={p.id} className="p-2.5 rounded-xl border border-gray-100 dark:border-[#222] text-xs flex justify-between items-start gap-2">
                  <div>
                    <span className="font-bold text-gray-800 dark:text-gray-100">{p.studentName}</span>
                    <span className="text-gray-400 ml-1">({p.className})</span>
                    <div className="text-[11px] text-amber-700 font-semibold">{p.jenisIzin} • Token: {p.qrToken || '-'}</div>
                    <p className="text-gray-500 mt-0.5">{p.alasan}</p>
                  </div>
                  <div className="text-right shrink-0 space-y-1">
                    <span className="inline-block px-2 py-0.5 rounded bg-gray-100 dark:bg-[#222] text-[10px] font-bold uppercase">{p.status}</span>
                    {(p.status === 'sedang_keluar' || p.status === 'disetujui') && (
                      <div>
                        <button
                          type="button"
                          onClick={() => apiClient(`/kesiswaan-bk/perizinan/${p.id}/kembali`, { method: 'PUT' }).then(() => { toast.success('Siswa ditandai kembali.'); loadAll(); })}
                          className="px-2 py-1 rounded bg-emerald-600 text-white text-[10px] font-bold"
                        >
                          Tandai Kembali
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: MONITOR & PENANGANAN KELAS KOSONG (TANPA PERSETUJUAN WAKAMAD) */}
      {tab === 'kelas_kosong' && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-gray-900 dark:text-white">Pemantauan &amp; Penugasan Langsung Kelas Kosong</h3>
              <p className="text-xs text-gray-500">
                Sesuai kebijakan operasional MAN 2 Lombok Timur, Guru Piket berwenang langsung menunjuk guru pengganti sementara atau tugas mandiri tanpa menunggu persetujuan Wakamad.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-xs font-semibold text-gray-500">Jam Ke:</span>
              <input
                type="number"
                min={1}
                max={12}
                placeholder={String(kelasKosongData?.currentJamKe || 'Otomatis')}
                value={overrideJamKe}
                onChange={(e) => setOverrideJamKe(e.target.value)}
                className="w-24 px-3 py-1.5 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818] text-xs font-bold"
              />
            </div>
          </div>

          {assignTarget && (
            <form onSubmit={handleAssignKelasKosong} className="p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-900/15 border border-amber-200 dark:border-amber-800/40 space-y-3">
              <div className="flex justify-between items-center">
                <h4 className="text-sm font-bold text-gray-900 dark:text-white">
                  Tangani Kelas Kosong: {assignTarget.className} (Jam ke-{assignTarget.jamKe || kelasKosongData?.currentJamKe} • {assignTarget.subjectName})
                </h4>
                <button type="button" onClick={() => setAssignTarget(null)} className="text-xs font-bold text-gray-500">Tutup</button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <select
                  value={assignForm.statusGuru}
                  onChange={(e) => setAssignForm({ ...assignForm, statusGuru: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-white dark:bg-[#141414] text-xs"
                >
                  {['Belum Hadir', 'Izin', 'Sakit', 'Dinas Luar'].map((st) => <option key={st} value={st}>{st}</option>)}
                </select>
                <select
                  value={assignForm.tindakan}
                  onChange={(e) => setAssignForm({ ...assignForm, tindakan: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-white dark:bg-[#141414] text-xs"
                >
                  {['Tugas Mandiri', 'Guru Pengganti', 'Pemantauan Piket', 'Gabung Kelas'].map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
                <select
                  value={assignForm.penggantiEmployeeId}
                  onChange={(e) => setAssignForm({ ...assignForm, penggantiEmployeeId: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-white dark:bg-[#141414] text-xs"
                >
                  <option value="">-- Guru Pengganti (Opsional) --</option>
                  {employeesRef.map((emp) => <option key={emp.id} value={emp.id}>{emp.name}</option>)}
                </select>
              </div>
              <input
                placeholder="Instruksi tugas mandiri untuk ketua kelas / catatan..."
                value={assignForm.catatanTugas}
                onChange={(e) => setAssignForm({ ...assignForm, catatanTugas: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-white dark:bg-[#141414] text-xs"
              />
              <button type="submit" className="px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold hover:bg-amber-700">
                Terapkan Penanganan Sekarang
              </button>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {(kelasKosongData?.schedules || []).map((s: any, i: number) => {
              const isEmpty = !s.filled && s.status !== 'Terisi';
              return (
                <div key={i} className={`p-3.5 rounded-2xl border text-xs space-y-2 ${
                  isEmpty
                    ? 'bg-rose-50/50 dark:bg-rose-900/15 border-rose-200 dark:border-rose-800/40'
                    : 'bg-white dark:bg-[#111] border-gray-100 dark:border-[#222]'
                }`}>
                  <div className="flex justify-between items-start">
                    <div>
                      <span className="font-extrabold text-sm text-gray-900 dark:text-white">{s.className}</span>
                      <p className="text-gray-600 dark:text-gray-300 font-semibold">{s.subjectName}</p>
                      <p className="text-[11px] text-gray-500">Guru: {s.teacherName || '-'} • Jam {s.jamKe || '-'}</p>
                    </div>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      isEmpty ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'
                    }`}>{isEmpty ? 'Kosong' : 'Terisi'}</span>
                  </div>
                  {s.penanganan && (
                    <div className="p-2 rounded-lg bg-white/80 dark:bg-[#181818] border border-gray-100 dark:border-[#2a2a2a] text-[11px]">
                      <strong>Ditangani:</strong> {s.penanganan.tindakan} ({s.penanganan.statusGuru})
                      {s.penanganan.penggantiName && <span> • Pengganti: {s.penanganan.penggantiName}</span>}
                    </div>
                  )}
                  {isEmpty && (
                    <button
                      type="button"
                      onClick={() => setAssignTarget(s)}
                      className="w-full py-2 rounded-xl bg-amber-600 text-white font-bold hover:bg-amber-700"
                    >
                      Tugaskan Pengganti / Tugas Mandiri
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 4: BUKU TAMU LOBI (90 HARI UU PDP) */}
      {tab === 'buku_tamu' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <form onSubmit={handleCreateTamu} className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] space-y-3">
            <h3 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
              <UserCheck size={16} className="text-teal-600" /> Registrasi Tamu Pos Depan / Lobi
            </h3>
            <p className="text-[11px] text-gray-500">
              Sesuai prinsip minimasi data UU PDP, aplikasi <strong>tidak menyimpan foto KTP asli</strong> dan seluruh rekaman tamu otomatis terhapus setelah <strong>90 hari</strong>.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                required
                placeholder="Nama Lengkap Tamu..."
                value={tamuForm.namaTamu}
                onChange={(e) => setTamuForm({ ...tamuForm, namaTamu: e.target.value })}
                className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818] text-xs"
              />
              <input
                placeholder="Instansi / Alamat..."
                value={tamuForm.instansi}
                onChange={(e) => setTamuForm({ ...tamuForm, instansi: e.target.value })}
                className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818] text-xs"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <select
                value={tamuForm.kategoriTamu}
                onChange={(e) => setTamuForm({ ...tamuForm, kategoriTamu: e.target.value })}
                className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818] text-xs"
              >
                {['Orang Tua / Wali', 'Dinas / Kemenag', 'Alumni', 'Rekanan / Umum'].map((k) => <option key={k} value={k}>{k}</option>)}
              </select>
              <input
                placeholder="No. HP (Opsional)..."
                value={tamuForm.noHp}
                onChange={(e) => setTamuForm({ ...tamuForm, noHp: e.target.value })}
                className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818] text-xs"
              />
              <select
                value={tamuForm.pihakDitujuEmployeeId}
                onChange={(e) => setTamuForm({ ...tamuForm, pihakDitujuEmployeeId: e.target.value })}
                className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818] text-xs"
              >
                <option value="">Pihak Dituju...</option>
                {employeesRef.map((emp) => <option key={emp.id} value={emp.id}>{emp.name}</option>)}
              </select>
            </div>
            <textarea
              required
              rows={2}
              placeholder="Keperluan kunjungan..."
              value={tamuForm.keperluan}
              onChange={(e) => setTamuForm({ ...tamuForm, keperluan: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818] text-xs"
            />
            <button type="submit" className="px-4 py-2.5 rounded-xl bg-teal-600 text-white text-xs font-bold hover:bg-teal-700">
              Catat Tamu Masuk
            </button>
          </form>

          <div className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222]">
            <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-2">Daftar Tamu Aktif &amp; Riwayat (Retensi 90 Hari)</h3>
            <div className="max-h-80 overflow-y-auto space-y-2">
              {bukuTamuList.map((t) => (
                <div key={t.id} className="p-2.5 rounded-xl border border-gray-100 dark:border-[#222] text-xs flex justify-between items-start gap-2">
                  <div>
                    <div className="font-bold text-gray-800 dark:text-gray-100">{t.namaTamu} <span className="text-gray-400 font-normal">({t.kategoriTamu})</span></div>
                    <div className="text-[11px] text-gray-500">{t.instansi || '-'} • Menemui: {t.pihakDitujuNama || '-'}</div>
                    <p className="text-gray-600 dark:text-gray-300 mt-0.5">{t.keperluan}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${t.status !== 'keluar' ? 'bg-amber-100 text-amber-800' : 'bg-gray-100 text-gray-600'}`}>
                      {t.status === 'keluar' ? 'Keluar' : 'Sedang Berkunjung'}
                    </span>
                    {t.status !== 'keluar' && (
                      <div className="mt-1">
                        <button
                          type="button"
                          onClick={() => apiClient(`/kesiswaan-bk/piket/buku-tamu/${t.id}/checkout`, { method: 'PUT' }).then(() => { toast.success('Tamu check-out.'); loadAll(); })}
                          className="px-2 py-1 rounded bg-gray-800 text-white text-[10px] font-bold"
                        >
                          Check-Out
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: JURNAL HARIAN PIKET, SINKRON LKH & JADWAL SHIFT */}
      {tab === 'jurnal_lkh' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <form onSubmit={handleSavePiketLog} className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] space-y-3">
              <h3 className="text-sm font-bold text-gray-900 dark:text-white">Check-Out Shift &amp; Sinkron LKH Generator</h3>
              <p className="text-xs text-gray-500">
                Laporan piket otomatis menghitung jumlah siswa terlambat, perizinan, serta kelas kosong hari ini dan langsung membuat draf di modul <strong>LKH Generator</strong> Anda.
              </p>
              <textarea
                required
                rows={3}
                placeholder="Ringkasan kondisi & kegiatan piket hari ini..."
                value={logForm.ringkasanKejadian}
                onChange={(e) => setLogForm({ ...logForm, ringkasanKejadian: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818] text-xs"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  placeholder="Catatan Keamanan..."
                  value={logForm.keamananCatatan}
                  onChange={(e) => setLogForm({ ...logForm, keamananCatatan: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818] text-xs"
                />
                <input
                  placeholder="Catatan Kebersihan..."
                  value={logForm.kebersihanCatatan}
                  onChange={(e) => setLogForm({ ...logForm, kebersihanCatatan: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818] text-xs"
                />
              </div>
              <input
                placeholder="Catatan insiden penting (jika ada)..."
                value={logForm.insidenCatatan}
                onChange={(e) => setLogForm({ ...logForm, insidenCatatan: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818] text-xs"
              />
              <label className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                <input
                  type="checkbox"
                  checked={logForm.syncToLkh}
                  onChange={(e) => setLogForm({ ...logForm, syncToLkh: e.target.checked })}
                />
                Otomatis kirim sebagai Draf LKH Generator
              </label>
              <button type="submit" className="px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700">
                Simpan Jurnal Piket &amp; Sinkron LKH
              </button>
            </form>

            <div className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222]">
              <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-2">Arsip Laporan Piket (Cetak dengan TTD Kamad/Wakamad)</h3>
              <div className="max-h-80 overflow-y-auto space-y-2">
                {piketLogs.map((log) => (
                  <div key={log.id} className="p-3 rounded-xl border border-gray-100 dark:border-[#222] text-xs flex justify-between items-start gap-2">
                    <div>
                      <div className="font-bold text-gray-800 dark:text-gray-100">{log.tanggal} • {log.teacherName || '-'}</div>
                      <p className="text-gray-600 dark:text-gray-300 mt-0.5">{log.ringkasanKejadian}</p>
                      <div className="text-[11px] text-gray-400 mt-1">
                        Disiplin: {log.jumlahTerlambatDitangani} • Izin: {log.jumlahIzinDiproses} • Kls Kosong: {log.jumlahKelasKosongDitangani}
                        {log.syncedToLkh && <span className="ml-2 text-emerald-600 font-bold">• Tersinkron LKH</span>}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => printPiketReport(log)}
                      className="px-2.5 py-1.5 rounded-lg bg-gray-900 dark:bg-gray-200 text-white dark:text-gray-900 text-[11px] font-bold inline-flex items-center gap-1 shrink-0"
                    >
                      <Printer size={12} /> Cetak PDF
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Jadwal Piket Shift Mingguan */}
          <div className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] space-y-3">
            <h3 className="text-sm font-bold text-gray-900 dark:text-white">Jadwal Regu Guru Piket Mingguan (Otomatis Aktifkan Menu Piket di Hari Tugas)</h3>
            {access?.canManagePiket && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!jadwalForm.employeeId) return;
                  apiClient('/kesiswaan-bk/piket/jadwal', { method: 'POST', data: jadwalForm }).then(() => {
                    toast.success('Jadwal piket ditambahkan.');
                    setJadwalForm((f) => ({ ...f, employeeId: '' }));
                    loadAll();
                  });
                }}
                className="grid grid-cols-1 sm:grid-cols-4 gap-2"
              >
                <select
                  required
                  value={jadwalForm.employeeId}
                  onChange={(e) => setJadwalForm({ ...jadwalForm, employeeId: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818] text-xs"
                >
                  <option value="">Pilih Pegawai / Guru...</option>
                  {employeesRef.map((emp) => <option key={emp.id} value={emp.id}>{emp.name}</option>)}
                </select>
                <select
                  value={jadwalForm.hariKe}
                  onChange={(e) => setJadwalForm({ ...jadwalForm, hariKe: Number(e.target.value) })}
                  className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818] text-xs"
                >
                  {[1, 2, 3, 4, 5, 6].map((d) => <option key={d} value={d}>{HARI_LABEL[d]}</option>)}
                </select>
                <input
                  placeholder="Lokasi Pos / Shift..."
                  value={jadwalForm.lokasiPos}
                  onChange={(e) => setJadwalForm({ ...jadwalForm, lokasiPos: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818] text-xs"
                />
                <button type="submit" className="px-3 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold inline-flex items-center justify-center gap-1">
                  <Plus size={14} /> Tambah Jadwal
                </button>
              </form>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-2">
              {[1, 2, 3, 4, 5, 6].map((h) => {
                const items = jadwalPiket.filter((j) => j.hariKe === h);
                return (
                  <div key={h} className="p-2.5 rounded-xl bg-gray-50 dark:bg-[#181818] border border-gray-100 dark:border-[#242424] text-xs space-y-1">
                    <div className="font-bold text-amber-700 dark:text-amber-400">{HARI_LABEL[h]}</div>
                    {items.length === 0 ? (
                      <div className="text-[11px] text-gray-400">Kosong</div>
                    ) : (
                      items.map((j) => (
                        <div key={j.id} className="flex items-center justify-between text-[11px]">
                          <span className="truncate font-semibold">{j.teacherName}</span>
                          {access?.canManagePiket && (
                            <button
                              type="button"
                              onClick={() => apiClient(`/kesiswaan-bk/piket/jadwal/${j.id}`, { method: 'DELETE' }).then(loadAll)}
                              className="text-red-500 ml-1"
                            >
                              <Trash2 size={12} />
                            </button>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <StudentProfile360Drawer studentId={drawerStudentId} onClose={() => setDrawerStudentId(null)} />
    </div>
  );
};
