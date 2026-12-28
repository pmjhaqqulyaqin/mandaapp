import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { apiClient } from '../../lib/api';
import { useAcademicPeriod } from '../../contexts/AcademicPeriodContext';
import { ArchiveModeBanner } from '../../components/ArchiveModeBanner';
import {
  ShieldCheck, Users, ShieldAlert, HeartHandshake, CheckCircle2, XCircle,
  BookOpen, UserPlus, Trash2, Settings, Eye, FileText, ArrowRight, Printer,
} from 'lucide-react';
import { StudentProfile360Drawer } from './StudentProfile360Drawer';
import { getSpStatusMeta, printSpLetter } from './spPrintHelper';

type SupervisiTab = 'ringkasan' | 'persetujuan' | 'kamus' | 'petugas' | 'pengaturan';

export const KesiswaanBkPage: React.FC = () => {
  const { isReadOnlyArchive } = useAcademicPeriod();
  const [tab, setTab] = useState<SupervisiTab>('ringkasan');
  const [access, setAccess] = useState<any>(null);
  const [dashboard, setDashboard] = useState<any>(null);
  const [spList, setSpList] = useState<any[]>([]);
  const [koreksiList, setKoreksiList] = useState<any[]>([]);
  const [kamusList, setKamusList] = useState<any[]>([]);
  const [officersList, setOfficersList] = useState<any[]>([]);
  const [employeesRef, setEmployeesRef] = useState<any[]>([]);
  const [eofficeJenis, setEofficeJenis] = useState<any[]>([]);
  const [eofficeKkas, setEofficeKkas] = useState<any[]>([]);
  const [settings, setSettings] = useState<any>(null);
  const [auditList, setAuditList] = useState<any[]>([]);
  const [signers, setSigners] = useState<any>(null);
  const [drawerStudentId, setDrawerStudentId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [kamusForm, setKamusForm] = useState({
    kode: '',
    tipe: 'pelanggaran' as 'pelanggaran' | 'apresiasi',
    kategori: 'Kedisiplinan',
    namaPelanggaran: '',
    poinDefault: 10,
    pedomanPembinaan: 'Pembinaan Wali Kelas',
  });
  const [officerForm, setOfficerForm] = useState({ employeeId: '', peranKesiswaan: 'guru_piket' });

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [acc, dash, sp, kor, kamus, cfg, emps, jenis, kkas, signerRes] = await Promise.all([
        apiClient<any>('/kesiswaan-bk/access'),
        apiClient<any>('/kesiswaan-bk/dashboard'),
        apiClient<any[]>('/kesiswaan-bk/sp'),
        apiClient<any[]>('/kesiswaan-bk/absensi/koreksi'),
        apiClient<any[]>('/kesiswaan-bk/kamus-pelanggaran'),
        apiClient<any>('/kesiswaan-bk/settings'),
        apiClient<any[]>('/kesiswaan-bk/ref/employees'),
        apiClient<any[]>('/kesiswaan-bk/ref/eoffice-jenis-surat').catch(() => []),
        apiClient<any[]>('/kesiswaan-bk/ref/eoffice-kka').catch(() => []),
        apiClient<any>('/kesiswaan-bk/ref/signers').catch(() => null),
      ]);
      setAccess(acc);
      setDashboard(dash);
      setSpList(sp || []);
      setKoreksiList(kor || []);
      setKamusList(kamus || []);
      setSettings(cfg);
      setEmployeesRef(emps || []);
      setEofficeJenis(jenis || []);
      setEofficeKkas(kkas || []);
      setSigners(signerRes);

      if (acc?.canManageSettings) {
        const off = await apiClient<any[]>('/kesiswaan-bk/officers').catch(() => []);
        setOfficersList(off || []);
      }
      if (acc?.canViewAuditSensitif) {
        const aud = await apiClient<any[]>('/kesiswaan-bk/audit').catch(() => []);
        setAuditList(aud || []);
      }
    } catch (e: any) {
      toast.error(e.message || 'Gagal memuat Supervisi Kesiswaan.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const pendingSp = spList.filter((s) => s.status === 'menunggu_ttd');
  const pendingBkSp = spList.filter((s) => s.status === 'diusulkan_bk' || s.status === 'draft');
  const pendingKoreksi = koreksiList.filter((k) => k.statusPersetujuan === 'menunggu_wakamad');

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isReadOnlyArchive) {
      return toast.error('Mode Arsip (Read-Only): Kebijakan tidak dapat diubah saat melihat periode arsip.');
    }
    if (!settings) return;
    try {
      const updated = await apiClient<any>('/kesiswaan-bk/settings', { method: 'PUT', data: settings });
      setSettings(updated);
      toast.success('Kebijakan & aturan Kesiswaan MandaApp berhasil diperbarui.');
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  if (loading && !access) {
    return <div className="p-8 text-center text-sm text-gray-500">Memuat Supervisi Kesiswaan &amp; Pengaturan...</div>;
  }

  return (
    <div className="space-y-4">
      <ArchiveModeBanner />
      {/* Header Banner */}
      <div className="p-5 rounded-2xl bg-gradient-to-br from-emerald-700 via-teal-800 to-slate-900 text-white shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 text-[11px] font-bold mb-1.5">
            <ShieldCheck size={13} /> PUSAT SUPERVISI KESISWAAN &amp; TATA KELOLA 3 MODUL
          </div>
          <h1 className="text-xl md:text-2xl font-extrabold tracking-tight">Supervisi Kesiswaan &amp; Pengaturan Kebijakan</h1>
          <p className="text-xs md:text-sm text-teal-100 mt-0.5">
            Penandatanganan SP (yang telah disetujui Guru BK) oleh Kepala Madrasah, pemantauan alur kesiswaan, koreksi &gt; H+3, delegasi petugas &amp; kamus poin.
          </p>
        </div>

        <div className="flex gap-2 shrink-0 flex-wrap">
          <div className="px-3 py-2 rounded-xl bg-white/15 border border-white/20 text-center">
            <div className="text-lg font-extrabold">{pendingBkSp.length}</div>
            <div className="text-[10px] font-semibold">Diproses Guru BK</div>
          </div>
          <div className="px-3 py-2 rounded-xl bg-white/15 border border-white/20 text-center">
            <div className="text-lg font-extrabold">{pendingSp.length}</div>
            <div className="text-[10px] font-semibold">SP Menunggu TTD Kamad</div>
          </div>
          <div className="px-3 py-2 rounded-xl bg-white/15 border border-white/20 text-center">
            <div className="text-lg font-extrabold">{pendingKoreksi.length}</div>
            <div className="text-[10px] font-semibold">Koreksi &gt;H+3</div>
          </div>
        </div>
      </div>

      {/* Scrollable Tabs */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {[
          { id: 'ringkasan', label: 'Dasbor & 3 Modul Utama', icon: Users },
          { id: 'persetujuan', label: `Persetujuan (${pendingSp.length + pendingKoreksi.length})`, icon: CheckCircle2 },
          { id: 'kamus', label: 'Kamus Pelanggaran & Apresiasi', icon: BookOpen },
          { id: 'petugas', label: 'Delegasi Petugas Piket/BK', icon: UserPlus },
          { id: 'pengaturan', label: 'Kebijakan & Audit Sensitif', icon: Settings },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as SupervisiTab)}
              className={`px-3.5 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-all ${
                tab === item.id
                  ? 'bg-emerald-700 text-white shadow-sm'
                  : 'bg-white dark:bg-[#111] border border-gray-200 dark:border-[#222] text-gray-600 dark:text-gray-300 hover:border-emerald-500'
              }`}
            >
              <Icon size={15} /> {item.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: RINGKASAN & 3 MODULE LAUNCHER CARDS */}
      {tab === 'ringkasan' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
            {[
              { label: 'Siswa Aktif', val: dashboard?.totalSiswaDipantau ?? 0 },
              { label: 'Koreksi Hari Ini', val: dashboard?.koreksiHariIni ?? 0 },
              { label: 'Izin Keluar Aktif', val: dashboard?.izinKeluarAktif ?? 0 },
              { label: 'SP Aktif', val: dashboard?.spAktif ?? 0 },
              { label: 'Kasus BK Aktif', val: dashboard?.kasusBkAktif ?? 0 },
              { label: 'Lulus PT (Unik)', val: dashboard?.ptUnikDiterima ?? 0 },
            ].map((k, idx) => (
              <div key={idx} className="p-3.5 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222]">
                <p className="text-[11px] font-semibold text-gray-500">{k.label}</p>
                <p className="text-2xl font-extrabold text-gray-900 dark:text-white mt-0.5">{k.val}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Link
              to="/dashboard/wali-kelas"
              className="p-5 rounded-2xl bg-white dark:bg-[#111] border border-emerald-200/70 dark:border-emerald-800/40 hover:border-emerald-500 transition-all group space-y-2"
            >
              <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                <Users size={20} />
              </div>
              <h3 className="text-base font-extrabold text-gray-900 dark:text-white flex items-center justify-between">
                Modul Wali Kelas <ArrowRight size={16} className="text-emerald-600 group-hover:translate-x-1 transition-transform" />
              </h3>
              <p className="text-xs text-gray-500">
                Pemantauan EWS kelas, koreksi absensi &le; H+3, jurnal pembinaan &amp; rujukan BK, pengurus kelas, serta piket kebersihan.
              </p>
            </Link>

            <Link
              to="/dashboard/guru-piket"
              className="p-5 rounded-2xl bg-white dark:bg-[#111] border border-amber-200/70 dark:border-amber-800/40 hover:border-amber-500 transition-all group space-y-2"
            >
              <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
                <ShieldAlert size={20} />
              </div>
              <h3 className="text-base font-extrabold text-gray-900 dark:text-white flex items-center justify-between">
                Modul Guru Piket <ArrowRight size={16} className="text-amber-600 group-hover:translate-x-1 transition-transform" />
              </h3>
              <p className="text-xs text-gray-500">
                Scan QR gerbang mobile, izin keluar/kembali, penugasan kelas kosong langsung, buku tamu lobi 90 hari &amp; sinkron LKH.
              </p>
            </Link>

            <Link
              to="/dashboard/bimbingan-konseling"
              className="p-5 rounded-2xl bg-white dark:bg-[#111] border border-teal-200/70 dark:border-teal-800/40 hover:border-teal-500 transition-all group space-y-2"
            >
              <div className="w-10 h-10 rounded-xl bg-teal-100 text-teal-700 flex items-center justify-center">
                <HeartHandshake size={20} />
              </div>
              <h3 className="text-base font-extrabold text-gray-900 dark:text-white flex items-center justify-between">
                Modul Bimbingan Konseling <ArrowRight size={16} className="text-teal-700 group-hover:translate-x-1 transition-transform" />
              </h3>
              <p className="text-xs text-gray-500">
                Inbox rujukan Wali Kelas/Ortu/Siswa, sesi konseling terenkripsi AES-256-GCM, home visit, psikotes &amp; kelulusan PT.
              </p>
            </Link>
          </div>
        </div>
      )}

      {/* TAB 2: ANTREAN PENANDATANGANAN (SP SUDAH DISETUJUI BK -> TTD KAMAD + KOREKSI >H+3) */}
      {tab === 'persetujuan' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] space-y-3">
            <h3 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
              <FileText size={16} className="text-amber-600" /> Penandatanganan SP &amp; Pemanggilan Ortu (Kepala Madrasah)
            </h3>
            <p className="text-[11px] text-gray-500">
              Usulan disetujui oleh Guru BK terlebih dahulu. Kepala Madrasah hanya menandatangani surat resmi yang berstatus <strong>Menunggu TTD Kamad</strong>.
            </p>
            <div className="space-y-2 max-h-[420px] overflow-y-auto">
              {spList.length === 0 ? (
                <p className="text-xs text-gray-400 py-6 text-center">Belum ada data Surat Peringatan.</p>
              ) : (
                spList.map((s) => {
                  const meta = getSpStatusMeta(s.status);
                  const canSign = s.status === 'menunggu_ttd' && (access?.canSignSpKamad || access?.canApproveSp);
                  const isSigned = ['terbit', 'diterima_ortu', 'selesai'].includes(s.status);
                  return (
                    <div key={s.id} className="p-3 rounded-xl border border-gray-100 dark:border-[#222] text-xs space-y-1.5">
                      <div className="flex justify-between items-center gap-2">
                        <button type="button" onClick={() => setDrawerStudentId(s.studentId)} className="font-bold text-gray-900 dark:text-white hover:underline inline-flex items-center gap-1">
                          {s.studentName} ({s.className}) <Eye size={12} />
                        </button>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${meta.badgeClass}`}>{meta.label}</span>
                      </div>
                      <div className="font-mono text-[11px] text-gray-500">{s.jenisSp} • {s.nomorSurat}</div>
                      <p className="text-gray-600 dark:text-gray-300">{s.ringkasanAlasan}</p>
                      <div className="text-[11px] text-gray-500 flex flex-wrap gap-x-3 gap-y-0.5">
                        <span>Sumber: <strong>{s.sumberPengajuan === 'wali_kelas' ? `Wali Kelas (${s.pengusulName || '-'})` : 'Langsung BK'}</strong></span>
                        {s.penerbitBkName && <span>Disetujui BK: <strong>{s.penerbitBkName}</strong></span>}
                        {s.penandatanganName && <span>TTD Kamad: <strong>{s.penandatanganName}</strong></span>}
                      </div>
                      {s.status === 'diusulkan_bk' && (
                        <div className="text-[11px] text-sky-700 dark:text-sky-300 font-semibold">
                          Menunggu verifikasi &amp; persetujuan Guru BK terlebih dahulu.
                        </div>
                      )}
                      {s.status === 'ditolak_bk' && s.catatanBk && (
                        <div className="text-[11px] text-rose-600 dark:text-rose-400">Alasan ditolak BK: {s.catatanBk}</div>
                      )}
                      {s.status === 'menunggu_ttd' && (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => printSpLetter(s, signers, true)}
                            className="px-2.5 py-1.5 rounded-lg border border-gray-300 dark:border-[#333] font-semibold inline-flex items-center gap-1"
                          >
                            <Eye size={12} /> Pratinjau Surat
                          </button>
                          {canSign ? (
                            <button
                              type="button"
                              onClick={() => apiClient(`/kesiswaan-bk/sp/${s.id}/sign`, { method: 'PUT' }).then(() => {
                                toast.success('SP resmi ditandatangani Kepala Madrasah, tayang di Portal Ortu & notifikasi WA dikirim.');
                                loadAll();
                              })}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold hover:bg-emerald-700"
                            >
                              Tandatangani Surat (+ Kirim WA Ortu)
                            </button>
                          ) : (
                            <span className="text-[11px] text-amber-700 font-semibold">Menunggu tanda tangan Kepala Madrasah</span>
                          )}
                        </div>
                      )}
                      {isSigned && (
                        <div className="pt-1">
                          <button
                            type="button"
                            onClick={() => printSpLetter(s, signers, false)}
                            className="px-2.5 py-1 rounded-lg bg-gray-900 dark:bg-gray-200 text-white dark:text-gray-900 text-[11px] font-bold inline-flex items-center gap-1"
                          >
                            <Printer size={12} /> Cetak Surat Resmi
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] space-y-3">
            <h3 className="text-sm font-bold text-gray-900 dark:text-white">Persetujuan Koreksi Absensi &gt; H+3 (Wakamad / BK)</h3>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {koreksiList.length === 0 ? (
                <p className="text-xs text-gray-400 py-6 text-center">Belum ada antrean koreksi absensi.</p>
              ) : (
                koreksiList.map((k) => (
                  <div key={k.id} className="p-3 rounded-xl border border-gray-100 dark:border-[#222] text-xs space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-gray-900 dark:text-white">{k.studentName} ({k.className})</span>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                        k.statusPersetujuan === 'disetujui' ? 'bg-emerald-100 text-emerald-700' :
                        k.statusPersetujuan === 'ditolak' ? 'bg-rose-100 text-rose-700' :
                        'bg-amber-100 text-amber-800'
                      }`}>{k.statusPersetujuan}</span>
                    </div>
                    <p>Tanggal: <strong>{k.tanggal}</strong> • {k.statusAsliSnapshot} → <strong className="text-emerald-700">{k.statusSesudah}</strong></p>
                    <p className="text-gray-500">Alasan: {k.alasanKoreksi}</p>
                    {k.statusPersetujuan === 'menunggu_wakamad' && access?.canApproveKoreksiAbsensi && (
                      <div className="flex gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => apiClient(`/kesiswaan-bk/absensi/koreksi/${k.id}/approve`, { method: 'PUT', data: { approve: true } }).then(() => {
                            toast.success('Koreksi absensi disetujui.');
                            loadAll();
                          })}
                          className="px-3 py-1 rounded-lg bg-emerald-600 text-white font-bold inline-flex items-center gap-1"
                        >
                          <CheckCircle2 size={12} /> Setujui
                        </button>
                        <button
                          type="button"
                          onClick={() => apiClient(`/kesiswaan-bk/absensi/koreksi/${k.id}/approve`, { method: 'PUT', data: { approve: false } }).then(() => {
                            toast.info('Koreksi absensi ditolak.');
                            loadAll();
                          })}
                          className="px-3 py-1 rounded-lg bg-rose-600 text-white font-bold inline-flex items-center gap-1"
                        >
                          <XCircle size={12} /> Tolak
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: KAMUS PELANGGARAN & APRESIASI KEBAIKAN */}
      {tab === 'kamus' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
          {access?.canManageSettings && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                apiClient('/kesiswaan-bk/kamus-pelanggaran', { method: 'POST', data: kamusForm }).then(() => {
                  toast.success('Item kamus pelanggaran / apresiasi ditambahkan.');
                  setKamusForm({ kode: '', tipe: 'pelanggaran', kategori: 'Kedisiplinan', namaPelanggaran: '', poinDefault: 10, pedomanPembinaan: '' });
                  loadAll();
                });
              }}
              className="lg:col-span-4 p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] space-y-2.5 h-fit"
            >
              <h3 className="text-sm font-bold">Tambah Item Kamus Disiplin / Apresiasi</h3>
              <div className="grid grid-cols-2 gap-2">
                <input required placeholder="Kode (P01 / A01)..." value={kamusForm.kode} onChange={(e) => setKamusForm({ ...kamusForm, kode: e.target.value })} className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818]" />
                <select value={kamusForm.tipe} onChange={(e) => setKamusForm({ ...kamusForm, tipe: e.target.value as any })} className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818]">
                  <option value="pelanggaran">Pelanggaran (- Poin)</option>
                  <option value="apresiasi">Apresiasi Kebaikan (+ Poin)</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input required placeholder="Kategori (Atribut, Prestasi...)" value={kamusForm.kategori} onChange={(e) => setKamusForm({ ...kamusForm, kategori: e.target.value })} className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818]" />
                <input required type="number" min={1} max={100} value={kamusForm.poinDefault} onChange={(e) => setKamusForm({ ...kamusForm, poinDefault: Number(e.target.value) })} className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818]" />
              </div>
              <input required placeholder="Nama Pelanggaran atau Prestasi Kebaikan..." value={kamusForm.namaPelanggaran} onChange={(e) => setKamusForm({ ...kamusForm, namaPelanggaran: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818]" />
              <input placeholder="Pedoman pembinaan / tindak lanjut..." value={kamusForm.pedomanPembinaan} onChange={(e) => setKamusForm({ ...kamusForm, pedomanPembinaan: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818]" />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-emerald-700 text-white font-bold">Simpan Item Kamus</button>
            </form>
          )}

          <div className={`${access?.canManageSettings ? 'lg:col-span-8' : 'lg:col-span-12'} p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] overflow-x-auto`}>
            <h3 className="text-sm font-bold mb-2">Kamus Poin Pelanggaran &amp; Apresiasi Kebaikan</h3>
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-gray-100 dark:border-[#222] text-gray-500">
                  <th className="py-2 pr-3">Kode</th>
                  <th className="py-2 pr-3">Jenis</th>
                  <th className="py-2 pr-3">Uraian</th>
                  <th className="py-2">Poin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-[#222]">
                {kamusList.map((k) => (
                  <tr key={k.id}>
                    <td className="py-2 pr-3 font-mono font-bold">{k.kode}</td>
                    <td className="py-2 pr-3">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                        k.tipe === 'apresiasi' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                      }`}>{k.tipe === 'apresiasi' ? 'Apresiasi' : 'Pelanggaran'}</span>
                    </td>
                    <td className="py-2 pr-3">
                      <div className="font-bold text-gray-800 dark:text-gray-100">{k.namaPelanggaran}</div>
                      <div className="text-[11px] text-gray-500">{k.kategori} • {k.pedomanPembinaan || '-'}</div>
                    </td>
                    <td className="py-2 font-extrabold">{k.tipe === 'apresiasi' ? `+${k.poinDefault}` : `-${k.poinDefault}`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: DELEGASI PETUGAS */}
      {tab === 'petugas' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
          {access?.canManageSettings && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!officerForm.employeeId) return;
                apiClient('/kesiswaan-bk/officers', { method: 'POST', data: officerForm }).then(() => {
                  toast.success('Delegasi petugas kesiswaan disimpan.');
                  loadAll();
                });
              }}
              className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] space-y-3 h-fit"
            >
              <h3 className="text-sm font-bold">Tetapkan Petugas Kesiswaan, Guru Piket &amp; Konselor BK</h3>
              <p className="text-gray-500">
                Mendukung penunjukan banyak guru piket maupun beberapa konselor BK sekaligus. Pegawai yang ditunjuk otomatis memperoleh menu modul terkait.
              </p>
              <select required value={officerForm.employeeId} onChange={(e) => setOfficerForm({ ...officerForm, employeeId: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818]">
                <option value="">Pilih Pegawai / Guru...</option>
                {employeesRef.filter((e) => e.userId).map((e) => <option key={e.id} value={e.id}>{e.name} ({e.position || '-'})</option>)}
              </select>
              <select value={officerForm.peranKesiswaan} onChange={(e) => setOfficerForm({ ...officerForm, peranKesiswaan: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818]">
                <option value="guru_piket">Koordinator / Petugas Guru Piket</option>
                <option value="guru_bk">Guru Bimbingan &amp; Konseling (Akses Enkripsi Privat)</option>
                <option value="wakamad_kesiswaan">Wakamad Kesiswaan</option>
                <option value="petugas_kesiswaan">Staf Tata Kelola Kesiswaan</option>
                <option value="petugas_psikotes">Petugas Impor Asesmen / Psikotes</option>
                <option value="petugas_pt">Petugas Tracer Kelulusan PT (Kelas XII)</option>
              </select>
              <button type="submit" className="px-4 py-2.5 rounded-xl bg-emerald-700 text-white font-bold">Aktifkan Penugasan</button>
            </form>
          )}

          <div className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] space-y-2">
            <h3 className="text-sm font-bold">Daftar Petugas Aktif ({officersList.length})</h3>
            {officersList.map((o) => (
              <div key={o.id} className="px-3 py-2.5 rounded-xl border border-gray-100 dark:border-[#222] flex justify-between items-center">
                <div>
                  <span className="font-bold text-gray-800 dark:text-gray-100">{o.employeeName}</span>
                  <span className="ml-2 px-2 py-0.5 rounded bg-teal-100 text-teal-800 font-bold text-[10px]">{o.peranKesiswaan}</span>
                </div>
                {access?.canManageSettings && (
                  <button type="button" onClick={() => apiClient(`/kesiswaan-bk/officers/${o.id}`, { method: 'DELETE' }).then(loadAll)} className="text-red-500">
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: KEBIJAKAN PRIVASI, E-OFFICE, WA & AUDIT */}
      {tab === 'pengaturan' && settings && (
        <div className="space-y-4 text-xs">
          <form onSubmit={handleSaveSettings} className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] space-y-4">
            <h3 className="text-sm font-bold text-gray-900 dark:text-white">Konfigurasi Aturan Kesiswaan, E-Office SP &amp; Portal Orang Tua</h3>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-gray-500 mb-1">Ambang SP1 (TA)</label>
                <input type="number" value={settings.ambangPoinSp1} onChange={(e) => setSettings({ ...settings, ambangPoinSp1: Number(e.target.value) })} className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818]" />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-gray-500 mb-1">Ambang SP2 (TA)</label>
                <input type="number" value={settings.ambangPoinSp2} onChange={(e) => setSettings({ ...settings, ambangPoinSp2: Number(e.target.value) })} className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818]" />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-gray-500 mb-1">Ambang SP3 (TA)</label>
                <input type="number" value={settings.ambangPoinSp3} onChange={(e) => setSettings({ ...settings, ambangPoinSp3: Number(e.target.value) })} className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818]" />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-gray-500 mb-1">Batas Koreksi Wali (Hari)</label>
                <input type="number" value={settings.koreksiBatasHari ?? 3} onChange={(e) => setSettings({ ...settings, koreksiBatasHari: Number(e.target.value) })} className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818]" />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-gray-500 mb-1">Retensi Buku Tamu (Hari)</label>
                <input type="number" value={settings.bukuTamuRetensiHari ?? 90} onChange={(e) => setSettings({ ...settings, bukuTamuRetensiHari: Number(e.target.value) })} className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818]" />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-gray-500 mb-1">Jenis Surat E-Office untuk Penomoran Resmi SP</label>
                <select
                  value={settings.eofficeJenisSuratId || ''}
                  onChange={(e) => setSettings({ ...settings, eofficeJenisSuratId: e.target.value || null })}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818]"
                >
                  <option value="">Otomatis deteksi kode SP / Surat Keluar E-Office...</option>
                  {eofficeJenis.map((j) => <option key={j.id} value={j.id}>{j.kode} — {j.nama}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-gray-500 mb-1">KKA Kesiswaan Default (PMA 12/2026)</label>
                <select
                  value={settings.eofficeKkaKode || 'KS.05'}
                  onChange={(e) => setSettings({ ...settings, eofficeKkaKode: e.target.value || 'KS.05' })}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818]"
                >
                  {eofficeKkas.length === 0 && <option value="KS.05">KS.05 — Kesiswaan (Pembinaan &amp; Kasus Siswa)</option>}
                  {eofficeKkas.map((k) => (
                    <option key={k.id} value={k.kode}>
                      {k.isKesiswaan ? '★ ' : ''}{k.kode} — {k.keterangan}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-gray-500 mb-1">Derajat Keamanan Default SP</label>
                <select
                  value={settings.eofficeDerajatKode || 'B'}
                  onChange={(e) => setSettings({ ...settings, eofficeDerajatKode: e.target.value || 'B' })}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#181818]"
                >
                  <option value="B">B — Biasa</option>
                  <option value="T">T — Terbatas (Internal Pimpinan/Wali)</option>
                  <option value="R">R — Rahasia</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 pt-2 border-t border-gray-100 dark:border-[#222]">
              {[
                { key: 'izinkanWaliLihatMinatPsikotes', label: 'Wali Kelas boleh lihat Ringkasan Minat' },
                { key: 'izinkanOrtuLihatMinatPsikotes', label: 'Orang Tua boleh lihat Minat/Psikotes' },
                { key: 'integrasiEofficeSp', label: 'Tarik Nomor SP Otomatis dari E-Office' },
                { key: 'kirimWaSp', label: 'Kirim Fonnte WA saat SP / Panggilan Terbit' },
                { key: 'kirimWaPerizinan', label: 'Kirim WA Otomatis Izin Keluar' },
                { key: 'ortuTampilKehadiran', label: 'Portal Ortu: Kehadiran Final' },
                { key: 'ortuTampilPerizinan', label: 'Portal Ortu: Perizinan Siswa' },
                { key: 'ortuTampilKedisiplinan', label: 'Portal Ortu: Poin Pelanggaran/Apresiasi' },
                { key: 'ortuTampilSp', label: 'Portal Ortu: SP / Pemanggilan Ortu' },
                { key: 'ortuTampilPt', label: 'Portal Ortu: Penerimaan PT XII' },
              ].map((tgl) => (
                <label key={tgl.key} className="flex items-center gap-2 p-2 rounded-xl bg-gray-50 dark:bg-[#181818] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(settings[tgl.key])}
                    onChange={(e) => setSettings({ ...settings, [tgl.key]: e.target.checked })}
                  />
                  <span className="font-semibold text-gray-700 dark:text-gray-200">{tgl.label}</span>
                </label>
              ))}
            </div>

            {access?.canManageSettings && (
              <button type="submit" disabled={isReadOnlyArchive} className="px-5 py-2.5 rounded-xl bg-emerald-700 text-white font-bold hover:bg-emerald-800 disabled:opacity-50 disabled:pointer-events-none">
                Simpan Pengaturan Kebijakan
              </button>
            )}
          </form>

          {access?.canViewAuditSensitif && (
            <div className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222]">
              <h3 className="text-sm font-bold mb-2">Log Audit Akses Data Sensitif (Khusus Kepala Madrasah &amp; Admin)</h3>
              <div className="max-h-64 overflow-y-auto space-y-1.5">
                {auditList.map((a) => (
                  <div key={a.id} className="px-3 py-2 rounded-xl border border-gray-100 dark:border-[#222] flex justify-between gap-2">
                    <div>
                      <span className="font-bold text-gray-800 dark:text-gray-100">{a.userName || a.userId}</span>
                      <span className="ml-1.5 px-1.5 py-0.5 rounded bg-gray-100 dark:bg-[#222] text-[10px]">{a.modul}.{a.aksi}</span>
                      <span className="ml-2 text-gray-500">{a.keterangan}</span>
                    </div>
                    <span className="font-mono text-[10px] text-gray-400 shrink-0">{new Date(a.createdAt).toLocaleString('id-ID')}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <StudentProfile360Drawer studentId={drawerStudentId} onClose={() => setDrawerStudentId(null)} />
    </div>
  );
};
