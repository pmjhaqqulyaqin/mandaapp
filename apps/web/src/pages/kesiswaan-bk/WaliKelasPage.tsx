import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { apiClient } from '../../lib/api';
import {
  Users, CalendarCheck, ClipboardList, HeartHandshake, Award,
  Sparkles, Plus, Trash2, Printer, Send, AlertTriangle, CheckCircle2,
  UserCheck, Eye, Upload, Clock, ShieldCheck,
} from 'lucide-react';
import { StudentProfile360Drawer } from './StudentProfile360Drawer';

type TabKey = 'ringkasan' | 'absensi' | 'pembinaan' | 'administrasi' | 'disiplin' | 'minat';

const HARI_LABEL: Record<number, string> = {
  1: 'Senin',
  2: 'Selasa',
  3: 'Rabu',
  4: 'Kamis',
  5: 'Jumat',
  6: 'Sabtu',
};

function todayWita() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Makassar',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export const WaliKelasPage: React.FC = () => {
  const [tab, setTab] = useState<TabKey>('ringkasan');
  const [classesList, setClassesList] = useState<any[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [dashboard, setDashboard] = useState<any>(null);
  const [tanggalAbsensi, setTanggalAbsensi] = useState<string>(todayWita());
  const [absensiRows, setAbsensiRows] = useState<any[]>([]);
  const [perizinanList, setPerizinanList] = useState<any[]>([]);
  const [pembinaanList, setPembinaanList] = useState<any[]>([]);
  const [bkCases, setBkCases] = useState<any[]>([]);
  const [pengurusList, setPengurusList] = useState<any[]>([]);
  const [piketKebersihan, setPiketKebersihan] = useState<any[]>([]);
  const [pelanggaranList, setPelanggaranList] = useState<any[]>([]);
  const [kamusList, setKamusList] = useState<any[]>([]);
  const [spList, setSpList] = useState<any[]>([]);
  const [psikotesList, setPsikotesList] = useState<any[]>([]);
  const [signers, setSigners] = useState<any>(null);
  const [drawerStudentId, setDrawerStudentId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Forms
  const [koreksiTarget, setKoreksiTarget] = useState<any>(null);
  const [koreksiForm, setKoreksiForm] = useState({ statusSesudah: 'Sakit', alasanKoreksi: '', file: null as File | null });
  const [izinForm, setIzinForm] = useState({ studentId: '', jenisIzin: 'Sakit (1 Hari)', alasan: '', jamKeluarRencana: '08:00', estimasiKembali: '15:00' });
  const [pembinaanForm, setPembinaanForm] = useState({ studentId: '', kategori: 'Pembinaan', judul: '', catatan: '', tindakLanjut: '', rujukBk: false });
  const [pengurusForm, setPengurusForm] = useState({ studentId: '', jabatan: 'Ketua Kelas', periode: 'TA Berjalan' });
  const [piketForm, setPiketForm] = useState({ studentId: '', hariKe: 1, areaTugas: 'Ruang Kelas' });
  const [disiplinForm, setDisiplinForm] = useState({ studentId: '', kategoriId: '', deskripsiKejadian: '', rujukBk: false });
  const [spForm, setSpForm] = useState({ studentId: '', jenisSp: 'SP1', ringkasanAlasan: '', tanggalPemanggilan: '', lokasiPertemuan: 'Ruang BK / Kelas MAN 2 Lombok Timur' });

  const studentsInClass: any[] = useMemo(() => dashboard?.students || [], [dashboard]);

  const loadClasses = useCallback(async () => {
    setLoading(true);
    try {
      const [cls, signerRes, kamus] = await Promise.all([
        apiClient<any[]>('/kesiswaan-bk/kelas'),
        apiClient<any>('/kesiswaan-bk/ref/signers').catch(() => null),
        apiClient<any[]>('/kesiswaan-bk/kamus-pelanggaran').catch(() => []),
      ]);
      setClassesList(cls || []);
      setSigners(signerRes);
      setKamusList(kamus || []);
      if (cls && cls.length > 0 && !selectedClassId) {
        setSelectedClassId(cls[0].id);
      }
    } catch (e: any) {
      toast.error(e.message || 'Gagal memuat daftar kelas binaan.');
    } finally {
      setLoading(false);
    }
  }, [selectedClassId]);

  useEffect(() => {
    loadClasses();
  }, [loadClasses]);

  const loadWorkspaceData = useCallback(async () => {
    if (!selectedClassId) return;
    try {
      const [dash, abs, perm, pemb, bk, peng, pkb, pel, sp, psi] = await Promise.all([
        apiClient<any>(`/kesiswaan-bk/wali/dashboard?classId=${selectedClassId}`),
        apiClient<any[]>(`/kesiswaan-bk/absensi?tanggal=${tanggalAbsensi}&classId=${selectedClassId}`),
        apiClient<any[]>('/kesiswaan-bk/perizinan'),
        apiClient<any[]>(`/kesiswaan-bk/wali/pembinaan?classId=${selectedClassId}`),
        apiClient<any[]>('/kesiswaan-bk/bk/kasus'),
        apiClient<any[]>(`/kesiswaan-bk/wali/pengurus/${selectedClassId}`),
        apiClient<any[]>(`/kesiswaan-bk/wali/piket-kebersihan/${selectedClassId}`),
        apiClient<any[]>('/kesiswaan-bk/pelanggaran'),
        apiClient<any[]>('/kesiswaan-bk/sp'),
        apiClient<any[]>('/kesiswaan-bk/psikotes').catch(() => []),
      ]);
      setDashboard(dash);
      setAbsensiRows(abs || []);
      const stuSet = new Set((dash?.students || []).map((s: any) => s.id));
      setPerizinanList((perm || []).filter((p) => stuSet.has(p.studentId) || p.classId === selectedClassId));
      setPembinaanList(pemb || []);
      setBkCases((bk || []).filter((c) => c.classId === selectedClassId || stuSet.has(c.studentId)));
      setPengurusList(peng || []);
      setPiketKebersihan(pkb || []);
      setPelanggaranList((pel || []).filter((v) => v.classId === selectedClassId || stuSet.has(v.studentId)));
      setSpList((sp || []).filter((s) => s.classId === selectedClassId || stuSet.has(s.studentId)));
      setPsikotesList((psi || []).filter((p) => stuSet.has(p.studentId)));
    } catch (e: any) {
      toast.error(e.message || 'Gagal menyinkronkan data kelas binaan.');
    }
  }, [selectedClassId, tanggalAbsensi]);

  useEffect(() => {
    loadWorkspaceData();
  }, [loadWorkspaceData]);

  const handleSubmitKoreksi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!koreksiTarget) return;
    try {
      let lampiranUrl: string | undefined;
      if (koreksiForm.file) {
        const fd = new FormData();
        fd.append('file', koreksiForm.file);
        fd.append('modul', 'koreksi_absensi');
        fd.append('studentId', koreksiTarget.studentId);
        const uploaded = await apiClient<any>('/kesiswaan-bk/attachments/private', { method: 'POST', data: fd });
        lampiranUrl = `/api/kesiswaan-bk/attachments/private/${uploaded.id}`;
      }
      const created = await apiClient<any>('/kesiswaan-bk/absensi/koreksi', {
        method: 'POST',
        data: {
          studentId: koreksiTarget.studentId,
          tanggal: tanggalAbsensi,
          statusSesudah: koreksiForm.statusSesudah,
          alasanKoreksi: koreksiForm.alasanKoreksi,
          lampiranUrl,
        },
      });
      toast.success(
        created.statusPersetujuan === 'disetujui'
          ? 'Koreksi absensi (<= H+3) langsung diterapkan.'
          : 'Tanggal > H+3: koreksi diajukan untuk persetujuan Wakamad Kesiswaan / Guru BK.'
      );
      setKoreksiTarget(null);
      setKoreksiForm({ statusSesudah: 'Sakit', alasanKoreksi: '', file: null });
      loadWorkspaceData();
    } catch (err: any) {
      toast.error(err.message || 'Gagal menyimpan koreksi absensi.');
    }
  };

  const handleCreateIzin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!izinForm.studentId || !izinForm.alasan.trim()) return toast.error('Pilih siswa & tulis alasan izin.');
    try {
      await apiClient('/kesiswaan-bk/perizinan', {
        method: 'POST',
        data: { ...izinForm, tanggal: todayWita() },
      });
      toast.success('Perizinan dicatat & otomatis tersinkron ke Jurnal Mengajar Guru Mapel.');
      setIzinForm({ studentId: '', jenisIzin: 'Sakit (1 Hari)', alasan: '', jamKeluarRencana: '08:00', estimasiKembali: '15:00' });
      loadWorkspaceData();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleCreatePembinaan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pembinaanForm.studentId || !pembinaanForm.judul.trim()) return toast.error('Lengkapi siswa dan judul pembinaan.');
    try {
      await apiClient('/kesiswaan-bk/wali/pembinaan', { method: 'POST', data: pembinaanForm });
      toast.success(
        pembinaanForm.rujukBk
          ? 'Catatan pembinaan disimpan & rujukan otomatis terkirim ke Inbox Unit BK!'
          : 'Catatan pembinaan wali kelas tersimpan.'
      );
      setPembinaanForm({ studentId: '', kategori: 'Pembinaan', judul: '', catatan: '', tindakLanjut: '', rujukBk: false });
      loadWorkspaceData();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleAddPengurus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pengurusForm.studentId) return;
    try {
      await apiClient('/kesiswaan-bk/wali/pengurus', {
        method: 'POST',
        data: { classId: selectedClassId, ...pengurusForm },
      });
      toast.success('Pengurus kelas ditambahkan.');
      setPengurusForm({ ...pengurusForm, studentId: '' });
      loadWorkspaceData();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleAddPiketKebersihan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!piketForm.studentId) return;
    try {
      await apiClient('/kesiswaan-bk/wali/piket-kebersihan', {
        method: 'POST',
        data: { classId: selectedClassId, ...piketForm },
      });
      toast.success('Jadwal piket kebersihan siswa ditambahkan.');
      setPiketForm({ ...piketForm, studentId: '' });
      loadWorkspaceData();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleAddDisiplin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!disiplinForm.studentId || !disiplinForm.kategoriId) return toast.error('Pilih siswa dan kategori.');
    try {
      await apiClient('/kesiswaan-bk/pelanggaran', {
        method: 'POST',
        data: { ...disiplinForm, tanggal: todayWita(), lokasi: dashboard?.selectedClass?.name || 'Ruang Kelas' },
      });
      toast.success('Catatan pelanggaran / apresiasi kelas tersimpan.');
      setDisiplinForm({ studentId: '', kategoriId: '', deskripsiKejadian: '', rujukBk: false });
      loadWorkspaceData();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleCreateSp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!spForm.studentId || !spForm.ringkasanAlasan.trim()) return toast.error('Pilih siswa & tulis dasar SP.');
    try {
      await apiClient('/kesiswaan-bk/sp', { method: 'POST', data: spForm });
      toast.success('Usulan Surat Peringatan dikirim untuk penetapan Kepala Madrasah.');
      setSpForm({ studentId: '', jenisSp: 'SP1', ringkasanAlasan: '', tanggalPemanggilan: '', lokasiPertemuan: 'Ruang BK / Kelas MAN 2 Lombok Timur' });
      loadWorkspaceData();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const printSpLetter = (sp: any) => {
    const win = window.open('', '_blank', 'width=850,height=950');
    if (!win) return;
    const kamadName = signers?.kepalaMadrasah?.name || 'Kepala Madrasah';
    const kamadNip = signers?.kepalaMadrasah?.nip || '-';
    win.document.write(`
      <html><head><title>Surat ${sp.jenisSp} - ${sp.studentName}</title>
      <style>
        body { font-family: "Times New Roman", serif; padding: 36px 48px; color: #111; line-height: 1.5; }
        .kop { text-align: center; border-bottom: 3px double #111; padding-bottom: 10px; margin-bottom: 22px; }
        .kop h2 { margin: 0; font-size: 16pt; text-transform: uppercase; }
        .kop p { margin: 2px 0; font-size: 10.5pt; }
        .meta { margin: 16px 0; font-size: 11.5pt; }
        .ttd { margin-top: 48px; width: 42%; margin-left: auto; text-align: left; font-size: 11.5pt; }
      </style></head><body>
      <div class="kop">
        <p>KEMENTERIAN AGAMA REPUBLIK INDONESIA</p>
        <h2>MADRASAH ALIYAH NEGERI 2 LOMBOK TIMUR</h2>
        <p>Jalan TGKH. Zainuddin Abdul Majid No. 192 Pancor, Selong, Lombok Timur</p>
      </div>
      <div class="meta">
        <div><strong>Nomor</strong>: ${sp.nomorSurat}</div>
        <div><strong>Perihal</strong>: ${sp.jenisSp === 'Pemanggilan Orang Tua' || sp.jenisSp === 'Pemanggilan_Ortu' ? 'Pemanggilan Orang Tua / Wali Siswa' : `Surat Peringatan (${sp.jenisSp})`}</div>
      </div>
      <p>Kepada Yth.<br/><strong>Bapak/Ibu Orang Tua / Wali dari ${sp.studentName || 'Peserta Didik'}</strong><br/>Kelas ${sp.className || '-'}</p>
      <p>Dengan hormat,<br/>Berdasarkan catatan pembinaan dan kedisiplinan madrasah pada Tahun Ajaran berjalan, kami sampaikan pemberitahuan resmi dengan dasar pertimbangan sebagai berikut:</p>
      <p style="padding:10px 14px;background:#f8f8f8;border-left:3px solid #047857;">${sp.ringkasanAlasan || '-'}</p>
      ${sp.tanggalPemanggilan ? `<p>Sehubungan dengan hal tersebut, kami mengharap kehadiran Bapak/Ibu untuk koordinasi pembinaan pada:<br/><strong>Jadwal:</strong> ${sp.tanggalPemanggilan}<br/><strong>Tempat:</strong> ${sp.lokasiPertemuan || 'MAN 2 Lombok Timur'}</p>` : ''}
      <p>Demikian surat resmi ini disampaikan demi kebaikan dan perkembangan pendidikan ananda. Atas perhatian dan kerja sama Bapak/Ibu kami ucapkan terima kasih.</p>
      <div class="ttd">
        Pancor, ${new Date().toLocaleDateString('id-ID', { dateStyle: 'long' })}<br/>
        Kepala Madrasah,<br/><br/><br/><br/>
        <strong>${kamadName}</strong><br/>
        NIP. ${kamadNip}
      </div>
      <script>window.onload = () => window.print();</script>
      </body></html>
    `);
    win.document.close();
  };

  if (loading) {
    return <div className="p-8 text-center text-sm text-gray-500">Memuat Ruang Kerja Wali Kelas...</div>;
  }

  if (classesList.length === 0) {
    return (
      <div className="p-8 rounded-2xl bg-white dark:bg-[#111] border border-gray-200 dark:border-[#222] text-center space-y-2">
        <Users size={36} className="mx-auto text-emerald-600" />
        <h2 className="text-lg font-bold text-gray-800 dark:text-white">Belum Ada Kelas Binaan Terhubung</h2>
        <p className="text-sm text-gray-500 max-w-md mx-auto">
          Akun Anda belum ditetapkan sebagai Wali Kelas pada menu Manajemen Kelas (`homeroomTeacherId`), atau hubungi Admin / Wakamad Kesiswaan.
        </p>
      </div>
    );
  }

  const m = dashboard?.metrics || {};

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="p-5 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white shadow-lg flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/20 text-[11px] font-bold mb-1.5">
            <Users size={13} /> MODUL WALI KELAS
          </div>
          <h1 className="text-xl md:text-2xl font-extrabold tracking-tight">Manajemen &amp; Pemantauan Kelas Binaan</h1>
          <p className="text-xs md:text-sm text-emerald-50 mt-0.5">
            Pantau kesehatan absensi kelas, jurnal pembinaan, rujukan BK, pengurus kelas, serta poin prestasi/disiplin siswa.
          </p>
        </div>

        <div className="bg-white/15 backdrop-blur-sm p-2.5 rounded-xl border border-white/20 min-w-[220px]">
          <label className="block text-[10px] uppercase tracking-wider font-bold text-emerald-100 mb-1">Kelas Binaan Aktif</label>
          <select
            value={selectedClassId}
            onChange={(e) => setSelectedClassId(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-white text-gray-900 font-bold text-sm focus:outline-none"
          >
            {classesList.map((c) => (
              <option key={c.id} value={c.id}>{c.name} {c.waliName ? `(${c.waliName})` : ''}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Scrollable Navigation Pills */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {[
          { id: 'ringkasan', label: 'Kesehatan Kelas & EWS', icon: Sparkles },
          { id: 'absensi', label: 'Absensi & Izin (H+3)', icon: CalendarCheck },
          { id: 'pembinaan', label: 'Jurnal Pembinaan & Rujuk BK', icon: HeartHandshake },
          { id: 'administrasi', label: 'Pengurus & Piket Kebersihan', icon: ClipboardList },
          { id: 'disiplin', label: 'Disiplin, Apresiasi & SP', icon: Award },
          { id: 'minat', label: 'Gaya Belajar & Minat', icon: UserCheck },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as TabKey)}
              className={`px-3.5 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-all ${
                tab === item.id
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-white dark:bg-[#111] border border-gray-200 dark:border-[#222] text-gray-600 dark:text-gray-300 hover:border-emerald-400'
              }`}
            >
              <Icon size={15} /> {item.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: RINGKASAN & EWS */}
      {tab === 'ringkasan' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] shadow-xs">
              <p className="text-xs font-semibold text-gray-500">Total Siswa Kelas</p>
              <p className="text-2xl font-extrabold text-gray-900 dark:text-white mt-1">{m.totalSiswa ?? 0}</p>
            </div>
            <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-900/20 border border-emerald-100 dark:border-emerald-800/40">
              <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">Hadir / Terlambat</p>
              <p className="text-2xl font-extrabold text-emerald-800 dark:text-emerald-200 mt-1">
                {m.hadir ?? 0} <span className="text-sm font-bold text-amber-600">(+{m.terlambat ?? 0} T)</span>
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-blue-50/70 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800/40">
              <p className="text-xs font-semibold text-blue-700 dark:text-blue-300">Izin / Sakit / Belum Scan</p>
              <p className="text-2xl font-extrabold text-blue-800 dark:text-blue-200 mt-1">
                {m.izinAtauSakit ?? 0} <span className="text-sm font-bold text-gray-500">({m.belumScan ?? 0} B/S)</span>
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-indigo-50/70 dark:bg-indigo-900/20 border border-indigo-100 dark:border-indigo-800/40">
              <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">Rujukan BK Aktif</p>
              <p className="text-2xl font-extrabold text-indigo-800 dark:text-indigo-200 mt-1">{m.rujukanTerbuka ?? 0}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Early Warning */}
            <div className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] shadow-xs">
              <h3 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2 mb-3">
                <AlertTriangle size={16} className="text-amber-500" /> Pemantauan Dini Siswa (EWS)
              </h3>
              {(dashboard?.earlyWarningStudents || []).length === 0 ? (
                <p className="text-xs text-gray-400 py-6 text-center">Semua siswa kelas binaan dalam kondisi aman dan tertib.</p>
              ) : (
                <div className="space-y-2">
                  {dashboard.earlyWarningStudents.map((s: any) => (
                    <div key={s.id} className="p-3 rounded-xl border border-gray-100 dark:border-[#222] flex items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-gray-800 dark:text-gray-100">{s.fullName}</p>
                        <p className="text-[11px] text-gray-500">
                          Status Hari Ini: <strong>{s.statusHariIni}</strong> • Poin Pelanggaran: <strong className="text-rose-600">{s.poinPelanggaran}</strong> • Apresiasi: <strong className="text-emerald-600">+{s.poinApresiasi}</strong>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setDrawerStudentId(s.id)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 text-xs font-bold inline-flex items-center gap-1 hover:bg-emerald-100 shrink-0"
                      >
                        <Eye size={13} /> Profil 360°
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Full Class Roster Quick Access */}
            <div className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] shadow-xs">
              <h3 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2 mb-3">
                <Users size={16} className="text-teal-600" /> Daftar Siswa Binaan ({studentsInClass.length})
              </h3>
              <div className="max-h-96 overflow-y-auto space-y-1.5 pr-1">
                {studentsInClass.map((s: any, idx: number) => (
                  <div key={s.id} className="px-3 py-2 rounded-xl border border-gray-100 dark:border-[#222] flex items-center justify-between text-xs">
                    <div className="min-w-0">
                      <span className="font-semibold text-gray-400 mr-2">{idx + 1}.</span>
                      <span className="font-bold text-gray-800 dark:text-gray-100">{s.fullName}</span>
                      <span className="text-gray-400 ml-2">NIS {s.nis || '-'}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDrawerStudentId(s.id)}
                      className="text-teal-700 dark:text-teal-400 font-bold hover:underline shrink-0"
                    >
                      Buka 360°
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: ABSENSI TERPADU & KOREKSI H+3 */}
      {tab === 'absensi' && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-gray-900 dark:text-white">Rekap Absensi Gerbang, Mapel &amp; Koreksi Final</h3>
              <p className="text-xs text-gray-500 mt-0.5">
                Batas koreksi mandiri Wali Kelas adalah <strong>H+3</strong>. Lewat H+3 otomatis memerlukan persetujuan <strong>Wakamad Kesiswaan / Guru BK</strong>.
              </p>
            </div>
            <input
              type="date"
              value={tanggalAbsensi}
              onChange={(e) => setTanggalAbsensi(e.target.value)}
              className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#1a1a1a] text-sm font-bold"
            />
          </div>

          <div className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-gray-100 dark:border-[#222] text-gray-500">
                  <th className="py-2 pr-3">Nama Siswa</th>
                  <th className="py-2 pr-3">Scan Gerbang</th>
                  <th className="py-2 pr-3">Status Final</th>
                  <th className="py-2 pr-3">Absensi Mapel (Jurnal)</th>
                  <th className="py-2 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-[#222]">
                {absensiRows.map((row) => (
                  <tr key={row.studentId}>
                    <td className="py-2.5 pr-3">
                      <button type="button" onClick={() => setDrawerStudentId(row.studentId)} className="font-bold text-gray-800 dark:text-gray-100 hover:text-emerald-600 text-left">
                        {row.fullName}
                      </button>
                      <div className="text-[11px] text-gray-400">NIS {row.nis || '-'}</div>
                    </td>
                    <td className="py-2.5 pr-3">
                      <span className="px-2 py-0.5 rounded bg-gray-100 dark:bg-[#222] font-semibold">
                        {row.statusAsli}{row.checkIn ? ` (${row.checkIn.slice(0, 5)})` : ''}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3">
                      <span className={`px-2 py-0.5 rounded font-bold ${
                        row.statusFinal === 'Hadir' ? 'bg-emerald-100 text-emerald-700' :
                        row.statusFinal === 'Terlambat' ? 'bg-amber-100 text-amber-700' :
                        row.statusFinal === 'Belum Scan' || row.statusFinal === 'Alpa' ? 'bg-red-100 text-red-700' :
                        'bg-blue-100 text-blue-700'
                      }`}>{row.statusFinal}</span>
                      {row.latestKoreksi?.statusPersetujuan === 'menunggu_wakamad' && (
                        <div className="text-[10px] text-amber-600 font-semibold mt-0.5">Menunggu Persetujuan (&gt;H+3)</div>
                      )}
                    </td>
                    <td className="py-2.5 pr-3">
                      {(row.jurnalMapelList || []).length === 0 ? (
                        <span className="text-gray-400">-</span>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {row.jurnalMapelList.map((jm: any, i: number) => (
                            <span key={i} className="px-1.5 py-0.5 rounded bg-teal-50 dark:bg-teal-900/30 text-teal-700 dark:text-teal-300 text-[10px]">
                              J{jm.jamKe || '-'}: {jm.subjectName || 'Mapel'} ({jm.status})
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setKoreksiTarget(row);
                          setKoreksiForm({ statusSesudah: row.statusFinal === 'Belum Scan' ? 'Sakit' : row.statusFinal, alasanKoreksi: '', file: null });
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-bold text-[11px] hover:bg-emerald-700"
                      >
                        Koreksi
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {koreksiTarget && (
            <form onSubmit={handleSubmitKoreksi} className="p-4 rounded-2xl bg-emerald-50/60 dark:bg-emerald-900/15 border border-emerald-200 dark:border-emerald-800/40 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-gray-900 dark:text-white">
                  Koreksi Status Final: {koreksiTarget.fullName} ({tanggalAbsensi})
                </h4>
                <button type="button" onClick={() => setKoreksiTarget(null)} className="text-xs font-bold text-gray-500">Batal</button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <select
                  value={koreksiForm.statusSesudah}
                  onChange={(e) => setKoreksiForm({ ...koreksiForm, statusSesudah: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-white dark:bg-[#141414] text-sm"
                >
                  {['Hadir', 'Sakit', 'Izin', 'Dispensasi', 'Terlambat', 'Alpa'].map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
                <input
                  required
                  placeholder="Alasan / keterangan surat izin orang tua..."
                  value={koreksiForm.alasanKoreksi}
                  onChange={(e) => setKoreksiForm({ ...koreksiForm, alasanKoreksi: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-white dark:bg-[#141414] text-sm md:col-span-2"
                />
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <label className="text-xs text-gray-600 dark:text-gray-300 inline-flex items-center gap-2 cursor-pointer">
                  <Upload size={14} /> Lampirkan Bukti Surat Izin / Dokter (Opsional, Penyimpanan Privat):
                  <input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" onChange={(e) => setKoreksiForm({ ...koreksiForm, file: e.target.files?.[0] || null })} className="text-xs" />
                </label>
                <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700">
                  Simpan Koreksi Absensi
                </button>
              </div>
            </form>
          )}

          {/* Izin Siswa Kelas */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <form onSubmit={handleCreateIzin} className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] space-y-3">
              <h4 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
                <Clock size={15} className="text-blue-600" /> Catat Izin / Sakit / Dispensasi Siswa (Tersinkron ke Guru Mapel)
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <select
                  required
                  value={izinForm.studentId}
                  onChange={(e) => setIzinForm({ ...izinForm, studentId: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818] text-xs"
                >
                  <option value="">Pilih Siswa Binaan...</option>
                  {studentsInClass.map((s) => <option key={s.id} value={s.id}>{s.fullName}</option>)}
                </select>
                <select
                  value={izinForm.jenisIzin}
                  onChange={(e) => setIzinForm({ ...izinForm, jenisIzin: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818] text-xs"
                >
                  <option value="Sakit (1 Hari)">Sakit (1 Hari)</option>
                  <option value="Izin Keluarga (1 Hari)">Izin Keluarga (1 Hari)</option>
                  <option value="Dispensasi Kegiatan">Dispensasi Kegiatan</option>
                  <option value="Pulang Cepat (Sakit)">Pulang Cepat (Sakit)</option>
                </select>
              </div>
              <textarea
                required
                rows={2}
                placeholder="Keterangan izin resmi (tampil di daftar hadir Guru Mapel)..."
                value={izinForm.alasan}
                onChange={(e) => setIzinForm({ ...izinForm, alasan: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818] text-xs"
              />
              <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700">
                Terbitkan Izin Resmi
              </button>
            </form>

            <div className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222]">
              <h4 className="text-sm font-bold text-gray-900 dark:text-white mb-2">Riwayat Perizinan Kelas</h4>
              <div className="max-h-60 overflow-y-auto space-y-2">
                {perizinanList.length === 0 ? (
                  <p className="text-xs text-gray-400 py-4 text-center">Belum ada catatan perizinan di kelas ini.</p>
                ) : (
                  perizinanList.map((p) => (
                    <div key={p.id} className="p-2.5 rounded-xl border border-gray-100 dark:border-[#222] text-xs flex justify-between gap-2">
                      <div>
                        <span className="font-bold text-gray-800 dark:text-gray-100">{p.studentName}</span>
                        <span className="ml-2 text-blue-600 font-semibold">{p.jenisIzin}</span>
                        <p className="text-gray-500 mt-0.5">{p.alasan}</p>
                      </div>
                      <span className="font-mono text-[11px] text-gray-400 shrink-0">{p.tanggal}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: JURNAL PEMBINAAN & RUJUKAN BK */}
      {tab === 'pembinaan' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <form onSubmit={handleCreatePembinaan} className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] space-y-3">
            <h3 className="text-sm font-bold text-gray-900 dark:text-white">Catat Jurnal Pembinaan / Catatan Anekdot Siswa</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <select
                required
                value={pembinaanForm.studentId}
                onChange={(e) => setPembinaanForm({ ...pembinaanForm, studentId: e.target.value })}
                className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818] text-xs"
              >
                <option value="">Pilih Siswa...</option>
                {studentsInClass.map((s) => <option key={s.id} value={s.id}>{s.fullName}</option>)}
              </select>
              <select
                value={pembinaanForm.kategori}
                onChange={(e) => setPembinaanForm({ ...pembinaanForm, kategori: e.target.value })}
                className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818] text-xs"
              >
                {['Pembinaan', 'Sikap', 'Apresiasi', 'Teguran Lisan', 'Komunikasi Ortu'].map((k) => <option key={k} value={k}>{k}</option>)}
              </select>
            </div>
            <input
              required
              placeholder="Judul singkat pembinaan..."
              value={pembinaanForm.judul}
              onChange={(e) => setPembinaanForm({ ...pembinaanForm, judul: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818] text-xs"
            />
            <textarea
              required
              rows={3}
              placeholder="Uraian pengamatan, dialog dengan siswa/orang tua..."
              value={pembinaanForm.catatan}
              onChange={(e) => setPembinaanForm({ ...pembinaanForm, catatan: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818] text-xs"
            />
            <input
              placeholder="Rencana tindak lanjut (opsional)..."
              value={pembinaanForm.tindakLanjut}
              onChange={(e) => setPembinaanForm({ ...pembinaanForm, tindakLanjut: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818] text-xs"
            />
            <label className="flex items-center gap-2 p-2.5 rounded-xl bg-teal-50 dark:bg-teal-900/20 border border-teal-200/70 dark:border-teal-800/40 text-xs font-semibold text-teal-800 dark:text-teal-200 cursor-pointer">
              <input
                type="checkbox"
                checked={pembinaanForm.rujukBk}
                onChange={(e) => setPembinaanForm({ ...pembinaanForm, rujukBk: e.target.checked })}
              />
              <span>Teruskan &amp; Rujuk Siswa Ini ke Antrean Bimbingan Konseling (Unit BK)</span>
            </label>
            <button type="submit" className="px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1.5 hover:bg-emerald-700">
              <Send size={14} /> Simpan Catatan Pembinaan
            </button>
          </form>

          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222]">
              <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-2">Status Referral ke Unit BK (Tanpa Isi Konseling Privat)</h3>
              <div className="max-h-56 overflow-y-auto space-y-2">
                {bkCases.length === 0 ? (
                  <p className="text-xs text-gray-400 py-4 text-center">Belum ada rujukan BK dari kelas ini.</p>
                ) : (
                  bkCases.map((c) => (
                    <div key={c.id} className="p-2.5 rounded-xl border border-gray-100 dark:border-[#222] text-xs">
                      <div className="flex justify-between items-center">
                        <span className="font-bold text-gray-800 dark:text-gray-100">{c.studentName}</span>
                        <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-700 font-bold uppercase text-[10px]">{c.status}</span>
                      </div>
                      <p className="text-gray-700 dark:text-gray-300 mt-1">{c.judulKasusUmum}</p>
                      {c.statusKoordinasiPublik && (
                        <p className="text-[11px] text-teal-700 dark:text-teal-300 mt-1">Info Koordinasi BK: {c.statusKoordinasiPublik}</p>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222]">
              <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-2">Riwayat Jurnal Pembinaan Kelas</h3>
              <div className="max-h-64 overflow-y-auto space-y-2">
                {pembinaanList.length === 0 ? (
                  <p className="text-xs text-gray-400 py-4 text-center">Belum ada catatan pembinaan.</p>
                ) : (
                  pembinaanList.map((j) => (
                    <div key={j.id} className="p-2.5 rounded-xl border border-gray-100 dark:border-[#222] text-xs">
                      <div className="flex justify-between font-bold text-gray-800 dark:text-gray-100">
                        <span>{j.studentName} • {j.kategori}</span>
                        <span className="font-mono text-gray-400">{j.tanggal}</span>
                      </div>
                      <p className="font-semibold text-gray-700 dark:text-gray-200 mt-0.5">{j.judul}</p>
                      <p className="text-gray-500 mt-0.5">{j.catatan}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: ADMINISTRASI KELAS (PENGURUS KELAS + PIKET KEBERSIHAN) */}
      {tab === 'administrasi' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Struktur Pengurus Kelas */}
          <div className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] space-y-3">
            <h3 className="text-sm font-bold text-gray-900 dark:text-white">Struktur Pengurus Kelas</h3>
            <form onSubmit={handleAddPengurus} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <select
                required
                value={pengurusForm.studentId}
                onChange={(e) => setPengurusForm({ ...pengurusForm, studentId: e.target.value })}
                className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818] text-xs"
              >
                <option value="">Pilih Siswa...</option>
                {studentsInClass.map((s) => <option key={s.id} value={s.id}>{s.fullName}</option>)}
              </select>
              <select
                value={pengurusForm.jabatan}
                onChange={(e) => setPengurusForm({ ...pengurusForm, jabatan: e.target.value })}
                className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818] text-xs"
              >
                {['Ketua Kelas', 'Wakil Ketua', 'Sekretaris', 'Bendahara', 'Sie Keamanan', 'Sie Kebersihan', 'Sie Rohis'].map((jb) => (
                  <option key={jb} value={jb}>{jb}</option>
                ))}
              </select>
              <button type="submit" className="px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold inline-flex items-center justify-center gap-1 hover:bg-emerald-700">
                <Plus size={14} /> Tetapkan
              </button>
            </form>

            <div className="space-y-1.5">
              {pengurusList.length === 0 ? (
                <p className="text-xs text-gray-400 py-4 text-center">Struktur pengurus kelas belum diisi.</p>
              ) : (
                pengurusList.map((p) => (
                  <div key={p.id} className="px-3 py-2 rounded-xl border border-gray-100 dark:border-[#222] text-xs flex items-center justify-between">
                    <div>
                      <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-700 font-bold mr-2">{p.jabatan}</span>
                      <span className="font-bold text-gray-800 dark:text-gray-100">{p.studentName}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => apiClient(`/kesiswaan-bk/wali/pengurus/${p.id}`, { method: 'DELETE' }).then(loadWorkspaceData)}
                      className="text-red-500 hover:text-red-700 p-1"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Jadwal Piket Kebersihan Siswa */}
          <div className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] space-y-3">
            <h3 className="text-sm font-bold text-gray-900 dark:text-white">Jadwal Piket Kebersihan Siswa</h3>
            <form onSubmit={handleAddPiketKebersihan} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <select
                required
                value={piketForm.studentId}
                onChange={(e) => setPiketForm({ ...piketForm, studentId: e.target.value })}
                className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818] text-xs"
              >
                <option value="">Pilih Siswa...</option>
                {studentsInClass.map((s) => <option key={s.id} value={s.id}>{s.fullName}</option>)}
              </select>
              <select
                value={piketForm.hariKe}
                onChange={(e) => setPiketForm({ ...piketForm, hariKe: Number(e.target.value) })}
                className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818] text-xs"
              >
                {[1, 2, 3, 4, 5, 6].map((h) => <option key={h} value={h}>{HARI_LABEL[h]}</option>)}
              </select>
              <button type="submit" className="px-3 py-2 rounded-xl bg-teal-600 text-white text-xs font-bold inline-flex items-center justify-center gap-1 hover:bg-teal-700">
                <Plus size={14} /> Tambah Regu
              </button>
            </form>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {[1, 2, 3, 4, 5, 6].map((day) => {
                const items = piketKebersihan.filter((x) => x.hariKe === day);
                return (
                  <div key={day} className="p-2.5 rounded-xl bg-gray-50/70 dark:bg-[#171717] border border-gray-100 dark:border-[#242424] text-xs">
                    <div className="font-bold text-teal-700 dark:text-teal-300 mb-1">{HARI_LABEL[day]}</div>
                    {items.length === 0 ? (
                      <span className="text-gray-400 text-[11px]">Belum ada petugas</span>
                    ) : (
                      items.map((x) => (
                        <div key={x.id} className="flex items-center justify-between py-0.5">
                          <span className="truncate">{x.studentName}</span>
                          <button
                            type="button"
                            onClick={() => apiClient(`/kesiswaan-bk/wali/piket-kebersihan/${x.id}`, { method: 'DELETE' }).then(loadWorkspaceData)}
                            className="text-red-500 ml-1"
                          >
                            ×
                          </button>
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

      {/* TAB 5: DISIPLIN, APRESIASI & USUL SP */}
      {tab === 'disiplin' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <form onSubmit={handleAddDisiplin} className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] space-y-3">
              <h3 className="text-sm font-bold text-gray-900 dark:text-white">Catat Poin Pelanggaran atau Apresiasi Kebaikan (Per Tahun Ajaran)</h3>
              <select
                required
                value={disiplinForm.studentId}
                onChange={(e) => setDisiplinForm({ ...disiplinForm, studentId: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818] text-xs"
              >
                <option value="">Pilih Siswa...</option>
                {studentsInClass.map((s) => <option key={s.id} value={s.id}>{s.fullName}</option>)}
              </select>
              <select
                required
                value={disiplinForm.kategoriId}
                onChange={(e) => setDisiplinForm({ ...disiplinForm, kategoriId: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818] text-xs"
              >
                <option value="">Pilih Kategori Pelanggaran / Apresiasi...</option>
                {kamusList.map((k) => (
                  <option key={k.id} value={k.id}>
                    [{k.tipe === 'apresiasi' ? `APRESIASI +${k.poinDefault}` : `-${k.poinDefault} POIN`}] {k.namaPelanggaran}
                  </option>
                ))}
              </select>
              <input
                placeholder="Kronologi singkat / prestasi kebaikan siswa..."
                value={disiplinForm.deskripsiKejadian}
                onChange={(e) => setDisiplinForm({ ...disiplinForm, deskripsiKejadian: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818] text-xs"
              />
              <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700">
                Simpan Poin Siswa
              </button>
            </form>

            <form onSubmit={handleCreateSp} className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] space-y-3">
              <h3 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
                <ShieldCheck size={15} className="text-amber-600" /> Usulkan Surat Peringatan / Pemanggilan Orang Tua
              </h3>
              <p className="text-[11px] text-gray-500">
                Nomor surat otomatis ditarik dari E-Office dan diterbitkan setelah ditetapkan oleh <strong>Kepala Madrasah</strong>.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                  required
                  value={spForm.studentId}
                  onChange={(e) => setSpForm({ ...spForm, studentId: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818] text-xs"
                >
                  <option value="">Pilih Siswa...</option>
                  {studentsInClass.map((s) => <option key={s.id} value={s.id}>{s.fullName}</option>)}
                </select>
                <select
                  value={spForm.jenisSp}
                  onChange={(e) => setSpForm({ ...spForm, jenisSp: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818] text-xs"
                >
                  <option value="SP1">SP1</option>
                  <option value="SP2">SP2</option>
                  <option value="SP3">SP3</option>
                  <option value="Pemanggilan_Ortu">Pemanggilan Orang Tua</option>
                </select>
              </div>
              <textarea
                required
                rows={2}
                placeholder="Alasan / dasar pengajuan SP / pemanggilan..."
                value={spForm.ringkasanAlasan}
                onChange={(e) => setSpForm({ ...spForm, ringkasanAlasan: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818] text-xs"
              />
              <input
                type="date"
                placeholder="Tanggal rencana pemanggilan (opsional)"
                value={spForm.tanggalPemanggilan}
                onChange={(e) => setSpForm({ ...spForm, tanggalPemanggilan: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818] text-xs"
              />
              <button type="submit" className="px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold hover:bg-amber-700">
                Ajukan ke Kepala Madrasah
              </button>
            </form>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222]">
              <h4 className="text-sm font-bold text-gray-900 dark:text-white mb-2">Log Poin Kelas</h4>
              <div className="max-h-72 overflow-y-auto space-y-2">
                {pelanggaranList.map((p) => (
                  <div key={p.id} className="p-2.5 rounded-xl border border-gray-100 dark:border-[#222] text-xs flex justify-between gap-2">
                    <div>
                      <span className="font-bold text-gray-800 dark:text-gray-100">{p.studentName}</span>
                      <span className={`ml-2 px-1.5 py-0.5 rounded text-[10px] font-bold ${
                        p.tipe === 'apresiasi' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                      }`}>
                        {p.tipe === 'apresiasi' ? `+${p.poinSnapshot}` : `-${p.poinSnapshot}`}
                      </span>
                      <p className="text-gray-500 mt-0.5">{p.namaPelanggaran} {p.deskripsiKejadian ? `• ${p.deskripsiKejadian}` : ''}</p>
                    </div>
                    <span className="font-mono text-[11px] text-gray-400 shrink-0">{p.tanggal}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222]">
              <h4 className="text-sm font-bold text-gray-900 dark:text-white mb-2">Status Surat Peringatan Kelas</h4>
              <div className="max-h-72 overflow-y-auto space-y-2">
                {spList.map((s) => (
                  <div key={s.id} className="p-2.5 rounded-xl border border-gray-100 dark:border-[#222] text-xs flex justify-between items-start gap-2">
                    <div>
                      <div className="font-bold text-gray-800 dark:text-gray-100">{s.studentName} • {s.jenisSp}</div>
                      <div className="font-mono text-[11px] text-gray-500">{s.nomorSurat}</div>
                      <p className="text-gray-600 dark:text-gray-300 mt-0.5">{s.ringkasanAlasan}</p>
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold uppercase">{s.status}</span>
                      {(s.status === 'terbit' || s.status === 'diterima_ortu') && (
                        <button
                          type="button"
                          onClick={() => printSpLetter(s)}
                          className="px-2 py-1 rounded bg-gray-900 dark:bg-gray-200 text-white dark:text-gray-900 text-[10px] font-bold inline-flex items-center gap-1"
                        >
                          <Printer size={11} /> Cetak
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: MINAT & GAYA BELAJAR KELAS */}
      {tab === 'minat' && (
        <div className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222]">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-bold text-gray-900 dark:text-white">Pemetaan Gaya Belajar &amp; Minat Siswa Binaan</h3>
              <p className="text-xs text-gray-500">Sesuai kebijakan MAN 2 Lombok Timur, ringkasan minat belajar &amp; bakat dapat dipantau oleh Wali Kelas dan Unit BK.</p>
            </div>
          </div>
          {psikotesList.length === 0 ? (
            <div className="py-10 text-center text-xs text-gray-400">
              <CheckCircle2 size={28} className="mx-auto text-gray-300 mb-2" />
              Belum ada data hasil pemetaan minat belajar untuk kelas ini.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {psikotesList.map((p) => (
                <div key={p.id} className="p-3.5 rounded-xl border border-gray-100 dark:border-[#222] text-xs space-y-1">
                  <div className="flex justify-between font-bold text-gray-900 dark:text-white">
                    <span>{p.studentName}</span>
                    <span className="text-gray-400 font-mono">{p.tanggalTes}</span>
                  </div>
                  <p>Gaya Belajar: <strong className="text-teal-700 dark:text-teal-400">{p.gayaBelajar || '-'}</strong> • RIASEC: <strong>{p.riasecKode || '-'}</strong></p>
                  <p>Bakat Utama: {p.bakatUtama || '-'}</p>
                  <p>Rekomendasi Peminatan/Karir: <span className="font-semibold">{p.rekomendasiJurusan || '-'}</span></p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <StudentProfile360Drawer studentId={drawerStudentId} onClose={() => setDrawerStudentId(null)} />
    </div>
  );
};
