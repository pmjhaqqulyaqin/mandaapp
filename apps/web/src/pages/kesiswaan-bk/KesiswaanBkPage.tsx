import React, { useState, useEffect, useCallback } from 'react';
import { apiClient } from '../../lib/api';
import { toast } from 'sonner';
import {
  LayoutDashboard, Users, CalendarCheck2, FileText, ShieldAlert,
  Mail, HeartHandshake, Brain, GraduationCap, Settings,
  RefreshCw, Lock, Plus, CheckCircle2, Clock, Upload, X, Grid
} from 'lucide-react';

type TabId =
  | 'dashboard'
  | 'absensi'
  | 'piket'
  | 'perizinan'
  | 'disiplin'
  | 'sp'
  | 'bk'
  | 'psikotes'
  | 'pt'
  | 'pengaturan';

interface TabMeta {
  id: TabId;
  label: string;
  short: string;
  icon: React.FC<{ size?: number; className?: string }>;
  grad: string;
}

const TABS: TabMeta[] = [
  { id: 'dashboard', label: 'Dashboard', short: 'Beranda', icon: LayoutDashboard, grad: 'from-emerald-500 to-teal-700' },
  { id: 'absensi', label: 'Kelas & Koreksi Absensi', short: 'Absensi', icon: Users, grad: 'from-cyan-500 to-blue-700' },
  { id: 'piket', label: 'Jadwal Guru Piket', short: 'Piket', icon: CalendarCheck2, grad: 'from-amber-500 to-orange-700' },
  { id: 'perizinan', label: 'Perizinan Siswa', short: 'Perizinan', icon: FileText, grad: 'from-indigo-500 to-purple-700' },
  { id: 'disiplin', label: 'Kedisiplinan & Kamus', short: 'Disiplin', icon: ShieldAlert, grad: 'from-rose-500 to-red-700' },
  { id: 'sp', label: 'Surat Peringatan (SP)', short: 'Surat SP', icon: Mail, grad: 'from-red-500 to-rose-800' },
  { id: 'bk', label: 'Bimbingan Konseling', short: 'BK Privat', icon: HeartHandshake, grad: 'from-violet-500 to-purple-800' },
  { id: 'psikotes', label: 'Psikotes & Minat', short: 'Psikotes', icon: Brain, grad: 'from-pink-500 to-rose-700' },
  { id: 'pt', label: 'Penerimaan PT (XII)', short: 'PT XII', icon: GraduationCap, grad: 'from-emerald-600 to-green-800' },
  { id: 'pengaturan', label: 'Pengaturan Modul', short: 'Atur', icon: Settings, grad: 'from-slate-600 to-slate-800' },
];

function Icon3D({ tab, size = 38 }: { tab: TabMeta; size?: number }) {
  const Icon = tab.icon;
  return (
    <span
      style={{ width: size, height: size }}
      className={`inline-flex items-center justify-center rounded-2xl bg-gradient-to-br ${tab.grad} text-white shadow-md shrink-0 relative overflow-hidden`}
    >
      <Icon size={Math.round(size * 0.52)} />
    </span>
  );
}

export const KesiswaanBkPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabId>('dashboard');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [access, setAccess] = useState<any>(null);
  const [summary, setSummary] = useState<any>(null);

  // Module data states
  const [absensiList, setAbsensiList] = useState<any[]>([]);
  const [piketList, setPiketList] = useState<any[]>([]);
  const [izinList, setIzinList] = useState<any[]>([]);
  const [kamusList, setKamusList] = useState<any[]>([]);
  const [pelanggaranList, setPelanggaranList] = useState<any[]>([]);
  const [spList, setSpList] = useState<any[]>([]);
  const [bkCases, setBkCases] = useState<any[]>([]);
  const [selectedCase, setSelectedCase] = useState<any>(null);
  const [homeVisits, setHomeVisits] = useState<any[]>([]);
  const [psikotesList, setPsikotesList] = useState<any[]>([]);
  const [ptList, setPtList] = useState<any[]>([]);
  const [settings, setSettings] = useState<any>(null);
  const [importPreview, setImportPreview] = useState<any>(null);

  const loadCore = useCallback(async () => {
    setLoading(true);
    try {
      const [acc, dash] = await Promise.all([
        apiClient<any>('/kesiswaan-bk/my-access'),
        apiClient<any>('/kesiswaan-bk/dashboard'),
      ]);
      setAccess(acc);
      setSummary(dash);
    } catch (e: any) {
      toast.error(e?.message || 'Gagal memuat modul Kesiswaan & BK');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCore();
  }, [loadCore]);

  const loadTabData = useCallback(async (tab: TabId) => {
    try {
      if (tab === 'absensi') setAbsensiList(await apiClient<any[]>('/kesiswaan-bk/absensi'));
      else if (tab === 'piket') setPiketList(await apiClient<any[]>('/kesiswaan-bk/piket'));
      else if (tab === 'perizinan') setIzinList(await apiClient<any[]>('/kesiswaan-bk/perizinan'));
      else if (tab === 'disiplin') {
        const [k, p] = await Promise.all([
          apiClient<any[]>('/kesiswaan-bk/kamus-pelanggaran'),
          apiClient<any[]>('/kesiswaan-bk/pelanggaran'),
        ]);
        setKamusList(k);
        setPelanggaranList(p);
      } else if (tab === 'sp') setSpList(await apiClient<any[]>('/kesiswaan-bk/sp'));
      else if (tab === 'bk') {
        setBkCases(await apiClient<any[]>('/kesiswaan-bk/bk/kasus'));
        if (access?.canViewBkSecret) {
          setHomeVisits(await apiClient<any[]>('/kesiswaan-bk/bk/home-visit'));
        }
      } else if (tab === 'psikotes') setPsikotesList(await apiClient<any[]>('/kesiswaan-bk/psikotes'));
      else if (tab === 'pt') setPtList(await apiClient<any[]>('/kesiswaan-bk/penerimaan-pt'));
      else if (tab === 'pengaturan') setSettings(await apiClient<any>('/kesiswaan-bk/settings'));
    } catch (e: any) {
      toast.error(e?.message || `Gagal memuat data tab ${tab}`);
    }
  }, [access?.canViewBkSecret]);

  useEffect(() => {
    if (access) loadTabData(activeTab);
  }, [activeTab, access, loadTabData]);

  const handleOpenBkCase = async (id: string) => {
    try {
      const detail = await apiClient<any>(`/kesiswaan-bk/bk/kasus/${id}`);
      setSelectedCase(detail);
    } catch (e: any) {
      toast.error(e?.message || 'Gagal membuka detail kasus BK');
    }
  };

  const handleMarkReturn = async (id: string) => {
    try {
      await apiClient(`/kesiswaan-bk/perizinan/${id}/kembali`, { method: 'POST' });
      toast.success('Siswa ditandai sudah kembali.');
      loadTabData('perizinan');
      loadCore();
    } catch (e: any) {
      toast.error(e?.message || 'Gagal memperbarui status kembali');
    }
  };

  const handleApproveSp = async (id: string) => {
    try {
      await apiClient(`/kesiswaan-bk/sp/${id}/approve`, { method: 'POST' });
      toast.success('Surat Peringatan disetujui & diterbitkan.');
      loadTabData('sp');
      loadCore();
    } catch (e: any) {
      toast.error(e?.message || 'Gagal menyetujui SP');
    }
  };

  const handleSetPtFinal = async (id: string) => {
    try {
      await apiClient(`/kesiswaan-bk/penerimaan-pt/${id}/final`, { method: 'POST' });
      toast.success('Pilihan PT final diperbarui.');
      loadTabData('pt');
    } catch (e: any) {
      toast.error(e?.message || 'Gagal memperbarui pilihan final PT');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const updated = await apiClient('/kesiswaan-bk/settings', { method: 'PUT', data: settings });
      setSettings(updated);
      toast.success('Pengaturan Kesiswaan & BK disimpan.');
    } catch (err: any) {
      toast.error(err?.message || 'Gagal menyimpan pengaturan');
    }
  };

  const handleUploadExcel = async (file: File, kind: 'psikotes' | 'penerimaan_pt') => {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('kind', kind);
    try {
      const pv = await apiClient<any>('/kesiswaan-bk/import/preview', { method: 'POST', data: fd });
      setImportPreview({ ...pv, fileName: file.name });
      toast.success(`Pratinjau selesai: ${pv.validCount}/${pv.total} baris cocok NISN.`);
    } catch (e: any) {
      toast.error(e?.message || 'Gagal membaca file Excel');
    }
  };

  const handleCommitImport = async () => {
    if (!importPreview) return;
    try {
      const res = await apiClient<any>('/kesiswaan-bk/import/commit', {
        method: 'POST',
        data: { kind: importPreview.kind, fileName: importPreview.fileName, rows: importPreview.rows },
      });
      toast.success(`${res.importedCount} data valid berhasil diimpor!`);
      setImportPreview(null);
      loadTabData(activeTab);
    } catch (e: any) {
      toast.error(e?.message || 'Gagal menyimpan hasil impor');
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <RefreshCw className="animate-spin text-emerald-600" size={28} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#EEF4F1] dark:bg-[#0A0A0A] pb-24">
      {/* Alternatif B: Emerald-Teal Gradient Hero Banner */}
      <div className="bg-gradient-to-br from-[#064E3B] via-[#059669] to-[#0D9488] text-white px-4 pt-4 pb-8 rounded-b-3xl shadow-lg">
        <div className="max-w-6xl mx-auto">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-lg sm:text-xl font-extrabold tracking-tight">Kesiswaan &amp; Bimbingan Konseling (BK)</h1>
              <p className="text-xs text-emerald-100 mt-0.5">
                {access?.employeeName || 'Pengguna'} • {access?.isGuruBk ? 'Guru BK (Akses Zona Privat)' : access?.isWakamadKesiswaan ? 'Wakamad Kesiswaan' : access?.isWaliKelas ? 'Wali Kelas' : 'Staf Madrasah'}
              </p>
            </div>
            <button
              onClick={() => { loadCore(); loadTabData(activeTab); }}
              className="px-3 py-2 rounded-full bg-white/15 hover:bg-white/25 text-xs font-bold inline-flex items-center gap-1.5"
            >
              <RefreshCw size={14} /> Muat Ulang
            </button>
          </div>

          {/* Pocket Summary Strip */}
          {summary && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 mt-4">
              <div className="bg-white/15 backdrop-blur rounded-2xl p-3 flex items-center justify-between border border-white/20">
                <div>
                  <span className="text-[11px] text-emerald-100 block">Siswa &amp; Koreksi</span>
                  <strong className="text-base font-extrabold tabular-nums">{summary.totalSiswaDipantau} ({summary.koreksiHariIni} Koreksi)</strong>
                </div>
                <Icon3D tab={TABS[1]} size={34} />
              </div>
              <div className="bg-white/15 backdrop-blur rounded-2xl p-3 flex items-center justify-between border border-white/20">
                <div>
                  <span className="text-[11px] text-emerald-100 block">Izin Keluar Aktif</span>
                  <strong className="text-base font-extrabold tabular-nums">{summary.izinKeluarAktif} ({summary.izinTerlambatKembali} Telat)</strong>
                </div>
                <Icon3D tab={TABS[3]} size={34} />
              </div>
              <div className="col-span-2 sm:col-span-1 bg-white/15 backdrop-blur rounded-2xl p-3 flex items-center justify-between border border-white/20">
                <div>
                  <span className="text-[11px] text-emerald-100 block">SP Aktif &amp; PT XII</span>
                  <strong className="text-base font-extrabold tabular-nums">{summary.spAktif} SP • {summary.ptUnikDiterima} PT</strong>
                </div>
                <Icon3D tab={TABS[8]} size={34} />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Quick 3D Launcher Rail */}
      <div className="max-w-6xl mx-auto px-3 -mt-4">
        <div className="bg-white dark:bg-[#121D18] rounded-2xl p-2.5 shadow-md border border-[#D5E3DC] dark:border-[#273B31] flex gap-1.5 overflow-x-auto no-scrollbar">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`flex flex-col items-center gap-1.5 min-w-[74px] px-2 py-2 rounded-xl text-[11px] font-bold transition-all shrink-0 ${
                activeTab === t.id
                  ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-800 dark:text-emerald-300 border border-emerald-300'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#182921]'
              }`}
            >
              <Icon3D tab={t} size={36} />
              <span className="whitespace-nowrap">{t.short}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-6xl mx-auto px-3 mt-4 space-y-4">
        {activeTab === 'dashboard' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-[#121D18] rounded-2xl p-4 border border-[#D5E3DC] dark:border-[#273B31] shadow-sm">
              <h2 className="text-base font-extrabold mb-2">Akses Cepat Harian</h2>
              <p className="text-xs text-slate-500 mb-3">Pilih modul kerja sesuai peran aktif Anda tanpa menumpuk seluruh data di satu layar.</p>
              <div className="grid grid-cols-2 gap-2">
                <button onClick={() => setActiveTab('absensi')} className="p-3 rounded-xl border border-slate-200 dark:border-[#273B31] text-left hover:border-emerald-500">
                  <div className="text-xs font-extrabold">Koreksi Absensi</div>
                  <div className="text-[11px] text-slate-500">Non-destruktif</div>
                </button>
                <button onClick={() => setActiveTab('perizinan')} className="p-3 rounded-xl border border-slate-200 dark:border-[#273B31] text-left hover:border-emerald-500">
                  <div className="text-xs font-extrabold">Perizinan Siswa</div>
                  <div className="text-[11px] text-slate-500">{summary?.izinKeluarAktif || 0} sedang keluar</div>
                </button>
                <button onClick={() => setActiveTab('disiplin')} className="p-3 rounded-xl border border-slate-200 dark:border-[#273B31] text-left hover:border-emerald-500">
                  <div className="text-xs font-extrabold">Kedisiplinan</div>
                  <div className="text-[11px] text-slate-500">Kamus &amp; Poin</div>
                </button>
                <button onClick={() => setActiveTab('bk')} className="p-3 rounded-xl border border-slate-200 dark:border-[#273B31] text-left hover:border-violet-500">
                  <div className="text-xs font-extrabold text-violet-700 dark:text-violet-300">Zona Privat BK</div>
                  <div className="text-[11px] text-slate-500">{summary?.kasusBkAktif || 0} kasus aktif</div>
                </button>
              </div>
            </div>
            <div className="bg-white dark:bg-[#121D18] rounded-2xl p-4 border border-[#D5E3DC] dark:border-[#273B31] shadow-sm">
              <h2 className="text-base font-extrabold mb-2">Keamanan &amp; Integritas Data</h2>
              <ul className="text-xs text-slate-600 dark:text-slate-300 space-y-2 list-disc pl-4">
                <li><strong>Absensi Asli Guru Immutable:</strong> Koreksi wali kelas langsung berlaku sebagai status final harian tanpa menghapus catatan asli guru mapel/scan gerbang.</li>
                <li><strong>Privasi BK &amp; Psikotes:</strong> Catatan konseling &amp; skor IQ mentah terkunci khusus Guru BK/Petugas Psikotes dan tercatat di audit log.</li>
                <li><strong>E-Office &amp; LKH:</strong> Nomor SP ditarik dari E-Office, dan Jadwal Piket tersinkron ke LKH sebagai tugas tambahan.</li>
              </ul>
            </div>
          </div>
        )}

        {activeTab === 'absensi' && (
          <div className="bg-white dark:bg-[#121D18] rounded-2xl p-4 border border-[#D5E3DC] dark:border-[#273B31] shadow-sm">
            <h2 className="text-base font-extrabold mb-3">Riwayat &amp; Koreksi Absensi Hari Ini</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[600px]">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-[#273B31] text-slate-500">
                    <th className="py-2 pr-3">Siswa</th>
                    <th className="py-2 pr-3">Kelas</th>
                    <th className="py-2 pr-3">Status Asli (Immutable)</th>
                    <th className="py-2 pr-3">Status Final Harian</th>
                  </tr>
                </thead>
                <tbody>
                  {absensiList.map((a) => (
                    <tr key={a.studentId} className="border-b border-slate-100 dark:border-[#1E2E26]">
                      <td className="py-2.5 pr-3 font-bold">{a.fullName}</td>
                      <td className="py-2.5 pr-3">{a.className}</td>
                      <td className="py-2.5 pr-3"><span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800">{a.statusAsli}</span></td>
                      <td className="py-2.5 pr-3"><span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold">{a.statusFinal}</span></td>
                    </tr>
                  ))}
                  {absensiList.length === 0 && <tr><td colSpan={4} className="py-6 text-center text-slate-400">Belum ada data absensi hari ini.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'piket' && (
          <div className="bg-white dark:bg-[#121D18] rounded-2xl p-4 border border-[#D5E3DC] dark:border-[#273B31] shadow-sm">
            <h2 className="text-base font-extrabold mb-1">Jadwal Guru Piket (Terintegrasi LKH)</h2>
            <p className="text-xs text-slate-500 mb-3">Tab khusus piket harian yang tersinkronisasi ke tugas tambahan LKH guru.</p>
            <div className="space-y-2">
              {piketList.map((p) => (
                <div key={p.id} className="p-3 rounded-xl border border-slate-200 dark:border-[#273B31] flex justify-between items-center">
                  <div>
                    <div className="text-sm font-bold">{p.teacherName || 'Guru Piket'}</div>
                    <div className="text-xs text-slate-500">Hari ke-{p.hariKe} • {p.shiftNama} • Pos: {p.lokasiPos}</div>
                  </div>
                  <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800">Sinkron LKH</span>
                </div>
              ))}
              {piketList.length === 0 && <p className="text-xs text-slate-400 py-4 text-center">Belum ada jadwal guru piket aktif.</p>}
            </div>
          </div>
        )}

        {activeTab === 'perizinan' && (
          <div className="bg-white dark:bg-[#121D18] rounded-2xl p-4 border border-[#D5E3DC] dark:border-[#273B31] shadow-sm">
            <h2 className="text-base font-extrabold mb-3">Perizinan Siswa (Tidak Masuk / Keluar / Jam KBM)</h2>
            <div className="space-y-2">
              {izinList.map((p) => (
                <div key={p.id} className="p-3 rounded-xl border border-slate-200 dark:border-[#273B31] flex flex-wrap justify-between items-center gap-2">
                  <div>
                    <div className="text-sm font-bold">{p.studentName} <span className="text-xs font-normal text-slate-500">({p.className})</span></div>
                    <div className="text-xs text-slate-500">{p.jenisIzin} • {p.alasan}</div>
                    {p.jamKeluarAktual && <div className="text-[11px] text-slate-400">Keluar: {p.jamKeluarAktual} • Est. Kembali: {p.estimasiKembali} {p.jamKembaliAktual ? `• Kembali: ${p.jamKembaliAktual}` : ''}</div>}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-amber-100 text-amber-800">{p.status}</span>
                    {p.jenisIzin !== 'tidak_masuk' && p.status !== 'kembali' && (
                      <button onClick={() => handleMarkReturn(p.id)} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold">
                        Tandai Kembali
                      </button>
                    )}
                  </div>
                </div>
              ))}
              {izinList.length === 0 && <p className="text-xs text-slate-400 py-4 text-center">Belum ada catatan perizinan siswa.</p>}
            </div>
          </div>
        )}

        {activeTab === 'disiplin' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-[#121D18] rounded-2xl p-4 border border-[#D5E3DC] dark:border-[#273B31] shadow-sm">
              <h2 className="text-base font-extrabold mb-3">Riwayat Pelanggaran ({pelanggaranList.length})</h2>
              <div className="space-y-2">
                {pelanggaranList.map((v) => (
                  <div key={v.id} className="p-3 rounded-xl border border-slate-200 dark:border-[#273B31] flex justify-between items-start gap-2">
                    <div>
                      <div className="text-sm font-bold">{v.studentName} ({v.className})</div>
                      <div className="text-xs text-slate-500">{v.namaPelanggaran} • {v.tanggal}</div>
                    </div>
                    <span className="text-xs font-extrabold px-2 py-0.5 rounded-full bg-rose-100 text-rose-800">+{v.poinSnapshot} poin</span>
                  </div>
                ))}
                {pelanggaranList.length === 0 && <p className="text-xs text-slate-400 py-4 text-center">Belum ada catatan pelanggaran.</p>}
              </div>
            </div>
            <div className="bg-white dark:bg-[#121D18] rounded-2xl p-4 border border-[#D5E3DC] dark:border-[#273B31] shadow-sm">
              <h2 className="text-base font-extrabold mb-3">Kamus Pelanggaran Madrasah</h2>
              <div className="space-y-2">
                {kamusList.map((k) => (
                  <div key={k.id} className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#182921] flex justify-between items-center">
                    <div>
                      <div className="text-xs font-bold">{k.kode} — {k.kategori}</div>
                      <div className="text-[11px] text-slate-500">{k.namaPelanggaran}</div>
                    </div>
                    <span className="text-xs font-extrabold text-rose-700">{k.poinDefault} poin</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'sp' && (
          <div className="bg-white dark:bg-[#121D18] rounded-2xl p-4 border border-[#D5E3DC] dark:border-[#273B31] shadow-sm">
            <h2 className="text-base font-extrabold mb-3">Surat Peringatan (SP) &amp; Pemanggilan Orang Tua (E-Office)</h2>
            <div className="space-y-2">
              {spList.map((s) => (
                <div key={s.id} className="p-3 rounded-xl border border-slate-200 dark:border-[#273B31] flex flex-wrap justify-between items-center gap-2">
                  <div>
                    <div className="text-sm font-bold">{s.studentName} ({s.className}) — <span className="text-rose-700">{s.jenisSp}</span></div>
                    <div className="text-xs text-slate-500">{s.nomorSurat} • {s.ringkasanAlasan}</div>
                    <div className="text-[11px] text-slate-400">Respons Ortu: {s.konfirmasiOrtuStatus}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">{s.status}</span>
                    {access?.canApproveSp && s.status === 'menunggu_ttd' && (
                      <button onClick={() => handleApproveSp(s.id)} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold">
                        Setujui &amp; Terbitkan
                      </button>
                    )}
                  </div>
                </div>
              ))}
              {spList.length === 0 && <p className="text-xs text-slate-400 py-4 text-center">Belum ada Surat Peringatan.</p>}
            </div>
          </div>
        )}

        {activeTab === 'bk' && (
          <div className="space-y-4">
            {!access?.canViewBkSecret && (
              <div className="p-4 rounded-2xl border-2 border-dashed border-violet-300 bg-violet-50 dark:bg-violet-950/20 text-violet-900 dark:text-violet-200">
                <div className="flex items-center gap-2 font-extrabold text-sm"><Lock size={16} /> Zona Privasi Bimbingan Konseling</div>
                <p className="text-xs mt-1">Anda hanya dapat melihat status koordinasi umum. Catatan sesi konseling pribadi &amp; Home Visit terkunci khusus Guru BK.</p>
              </div>
            )}
            <div className="bg-white dark:bg-[#121D18] rounded-2xl p-4 border border-[#D5E3DC] dark:border-[#273B31] shadow-sm">
              <h2 className="text-base font-extrabold mb-3">Kasus &amp; Rujukan BK ({bkCases.length})</h2>
              <div className="space-y-2">
                {bkCases.map((c) => (
                  <div key={c.id} className="p-3 rounded-xl border border-slate-200 dark:border-[#273B31] flex flex-wrap justify-between items-center gap-2">
                    <div>
                      <div className="text-sm font-bold">{c.studentName} ({c.className})</div>
                      <div className="text-xs text-slate-500">{c.judulKasusUmum} • Rujukan: {c.sumberRujukan}</div>
                      <div className="text-[11px] text-emerald-700 mt-0.5">{c.statusKoordinasiPublik}</div>
                    </div>
                    <button onClick={() => handleOpenBkCase(c.id)} className="px-3 py-1.5 rounded-lg bg-violet-600 text-white text-xs font-bold">
                      {access?.canViewBkSecret ? 'Buka Sesi Privat' : 'Cek Status'}
                    </button>
                  </div>
                ))}
                {bkCases.length === 0 && <p className="text-xs text-slate-400 py-4 text-center">Belum ada kasus BK.</p>}
              </div>
            </div>
            {selectedCase && (
              <div className="bg-white dark:bg-[#121D18] rounded-2xl p-4 border border-violet-300 shadow-sm">
                <h3 className="text-sm font-extrabold mb-2">Detail Kasus: {selectedCase.judulKasusUmum}</h3>
                {selectedCase.masked ? (
                  <p className="text-xs text-violet-700 font-semibold">Catatan sesi konseling disembunyikan (khusus Guru BK).</p>
                ) : (
                  <div className="space-y-2">
                    {(selectedCase.sesiList || []).map((s: any) => (
                      <div key={s.id} className="p-2.5 rounded-xl bg-violet-50 dark:bg-violet-950/30 text-xs">
                        <div className="font-bold">{s.tanggalSesi} • {s.metode}</div>
                        <p className="mt-1">{s.catatanPrivat}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === 'psikotes' && (
          <div className="bg-white dark:bg-[#121D18] rounded-2xl p-4 border border-[#D5E3DC] dark:border-[#273B31] shadow-sm space-y-4">
            <div className="flex flex-wrap justify-between items-center gap-2">
              <h2 className="text-base font-extrabold">Psikotes &amp; Minat Siswa</h2>
              {access?.canImportExcel && (
                <label className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5">
                  <Upload size={14} /> Import Excel Psikotes
                  <input type="file" accept=".xlsx,.xls" className="hidden" onChange={(e) => e.target.files?.[0] && handleUploadExcel(e.target.files[0], 'psikotes')} />
                </label>
              )}
            </div>
            {importPreview && importPreview.kind === 'psikotes' && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs space-y-2">
                <div className="font-bold">Pratinjau {importPreview.fileName}: {importPreview.validCount}/{importPreview.total} baris cocok NISN</div>
                <button onClick={handleCommitImport} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold">Simpan Baris Valid</button>
              </div>
            )}
            <div className="space-y-2">
              {psikotesList.map((p) => (
                <div key={p.id} className="p-3 rounded-xl border border-slate-200 dark:border-[#273B31] flex flex-wrap justify-between items-center gap-2">
                  <div>
                    <div className="text-sm font-bold">{p.studentName} ({p.className})</div>
                    <div className="text-xs text-slate-500">Gaya Belajar: <b>{p.gayaBelajar}</b> • Rekomendasi: <b>{p.rekomendasiJurusan}</b></div>
                  </div>
                  <div className="text-xs font-bold">
                    {p.maskedRaw ? <span className="px-2 py-0.5 rounded-full bg-violet-100 text-violet-800">IQ Terproteksi</span> : `IQ ${p.iqSkor || '-'} • ${p.riasecKode || '-'}`}
                  </div>
                </div>
              ))}
              {psikotesList.length === 0 && <p className="text-xs text-slate-400 py-4 text-center">Belum ada data hasil psikotes.</p>}
            </div>
          </div>
        )}

        {activeTab === 'pt' && (
          <div className="bg-white dark:bg-[#121D18] rounded-2xl p-4 border border-[#D5E3DC] dark:border-[#273B31] shadow-sm space-y-4">
            <div className="flex flex-wrap justify-between items-center gap-2">
              <h2 className="text-base font-extrabold">Penerimaan Perguruan Tinggi (Kelas XII)</h2>
              {access?.canImportExcel && (
                <label className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5">
                  <Upload size={14} /> Import Excel PT
                  <input type="file" accept=".xlsx,.xls" className="hidden" onChange={(e) => e.target.files?.[0] && handleUploadExcel(e.target.files[0], 'penerimaan_pt')} />
                </label>
              )}
            </div>
            {importPreview && importPreview.kind === 'penerimaan_pt' && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs space-y-2">
                <div className="font-bold">Pratinjau {importPreview.fileName}: {importPreview.validCount}/{importPreview.total} baris cocok NISN</div>
                <button onClick={handleCommitImport} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold">Simpan Baris Valid</button>
              </div>
            )}
            <div className="space-y-2">
              {ptList.map((pt) => (
                <div key={pt.id} className="p-3 rounded-xl border border-slate-200 dark:border-[#273B31] flex flex-wrap justify-between items-center gap-2">
                  <div>
                    <div className="text-sm font-bold">{pt.studentName} ({pt.className}) — <span className="text-emerald-700">{pt.jalurMasuk}</span></div>
                    <div className="text-xs text-slate-500">{pt.namaKampus} • {pt.programStudi}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    {pt.isPilihanFinal ? (
                      <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">Pilihan Final</span>
                    ) : (
                      <button onClick={() => handleSetPtFinal(pt.id)} className="px-2.5 py-1 rounded-lg border border-slate-300 text-xs font-bold">Jadikan Final</button>
                    )}
                  </div>
                </div>
              ))}
              {ptList.length === 0 && <p className="text-xs text-slate-400 py-4 text-center">Belum ada data penerimaan PT kelas XII.</p>}
            </div>
          </div>
        )}

        {activeTab === 'pengaturan' && settings && (
          <form onSubmit={handleSaveSettings} className="bg-white dark:bg-[#121D18] rounded-2xl p-4 border border-[#D5E3DC] dark:border-[#273B31] shadow-sm space-y-4">
            <h2 className="text-base font-extrabold">Pengaturan Kesiswaan, Ambang Poin &amp; Portal Orang Tua</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-500 block mb-1">Ambang Poin SP 1</label>
                <input type="number" value={settings.ambangPoinSp1} onChange={(e) => setSettings({ ...settings, ambangPoinSp1: Number(e.target.value) })} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500 block mb-1">Ambang Poin SP 2</label>
                <input type="number" value={settings.ambangPoinSp2} onChange={(e) => setSettings({ ...settings, ambangPoinSp2: Number(e.target.value) })} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500 block mb-1">Ambang Poin SP 3</label>
                <input type="number" value={settings.ambangPoinSp3} onChange={(e) => setSettings({ ...settings, ambangPoinSp3: Number(e.target.value) })} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-semibold">
              <label className="flex items-center gap-2 p-2.5 rounded-xl border border-slate-200">
                <input type="checkbox" checked={settings.ortuTampilKehadiran} onChange={(e) => setSettings({ ...settings, ortuTampilKehadiran: e.target.checked })} /> Portal Ortu: Tampilkan Kehadiran Final
              </label>
              <label className="flex items-center gap-2 p-2.5 rounded-xl border border-slate-200">
                <input type="checkbox" checked={settings.ortuTampilPerizinan} onChange={(e) => setSettings({ ...settings, ortuTampilPerizinan: e.target.checked })} /> Portal Ortu: Tampilkan Perizinan
              </label>
              <label className="flex items-center gap-2 p-2.5 rounded-xl border border-slate-200">
                <input type="checkbox" checked={settings.ortuTampilKedisiplinan} onChange={(e) => setSettings({ ...settings, ortuTampilKedisiplinan: e.target.checked })} /> Portal Ortu: Tampilkan Poin Kedisiplinan
              </label>
              <label className="flex items-center gap-2 p-2.5 rounded-xl border border-slate-200">
                <input type="checkbox" checked={settings.ortuTampilSp} onChange={(e) => setSettings({ ...settings, ortuTampilSp: e.target.checked })} /> Portal Ortu: Tampilkan SP &amp; Pemanggilan
              </label>
              <label className="flex items-center gap-2 p-2.5 rounded-xl border border-slate-200">
                <input type="checkbox" checked={settings.ortuTampilPt} onChange={(e) => setSettings({ ...settings, ortuTampilPt: e.target.checked })} /> Portal Ortu: Tampilkan Penerimaan PT
              </label>
              <label className="flex items-center gap-2 p-2.5 rounded-xl border border-slate-200">
                <input type="checkbox" checked={settings.integrasiEofficeSp} onChange={(e) => setSettings({ ...settings, integrasiEofficeSp: e.target.checked })} /> Ambil Nomor SP dari E-Office
              </label>
            </div>
            <button type="submit" className="px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-bold">Simpan Pengaturan</button>
          </form>
        )}
      </div>

      {/* Mobile 3D Bottom Nav */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#121D18]/95 backdrop-blur border-t border-[#D5E3DC] dark:border-[#273B31] grid grid-cols-5 py-1.5 px-1 lg:hidden">
        {TABS.slice(0, 4).map((t) => (
          <button key={t.id} onClick={() => setActiveTab(t.id)} className={`flex flex-col items-center justify-center gap-0.5 py-1 text-[10.5px] font-bold ${activeTab === t.id ? 'text-emerald-700' : 'text-slate-500'}`}>
            <Icon3D tab={t} size={28} />
            <span>{t.short}</span>
          </button>
        ))}
        <button onClick={() => setDrawerOpen(true)} className="flex flex-col items-center justify-center gap-0.5 py-1 text-[10.5px] font-bold text-slate-500">
          <span className="w-7 h-7 rounded-xl bg-slate-100 flex items-center justify-center text-slate-700"><Grid size={16} /></span>
          <span>Lainnya</span>
        </button>
      </nav>

      {/* Mobile All-Menu Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end justify-center" onClick={() => setDrawerOpen(false)}>
          <div className="w-full max-w-lg bg-white dark:bg-[#121D18] rounded-t-3xl p-4 max-h-[80vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-3">
              <strong className="text-sm font-extrabold">Menu Kesiswaan &amp; BK</strong>
              <button onClick={() => setDrawerOpen(false)} className="p-1.5 rounded-lg bg-slate-100"><X size={16} /></button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  onClick={() => { setActiveTab(t.id); setDrawerOpen(false); }}
                  className={`flex flex-col items-center gap-1.5 p-2.5 rounded-2xl border text-center text-[11px] font-bold ${
                    activeTab === t.id ? 'bg-emerald-50 border-emerald-400 text-emerald-800' : 'bg-slate-50 border-slate-200 text-slate-700'
                  }`}
                >
                  <Icon3D tab={t} size={34} />
                  <span>{t.short}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
