import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { apiClient } from '../../lib/api';
import { useAcademicPeriod } from '../../contexts/AcademicPeriodContext';
import { KomiteIcon3D, KomiteIconName } from './components/KomiteIcons3D';
import { KomiteKuitansiModal } from './components/KomiteKuitansiModal';
import { formatRp, KomiteAccessProfile, SnpCategory } from './types';
import { KomiteDashboardView } from './views/KomiteDashboardView';
import { KomiteTagihanDetailView } from './views/KomiteTagihanDetailView';
import { KomiteKasirWaliView } from './views/KomiteKasirWaliView';
import { KomiteFinanceOpsView } from './views/KomiteFinanceOpsView';

interface TabDef {
  id: string;
  label: string;
  short: string;
  icon: KomiteIconName;
  check: (a: KomiteAccessProfile) => boolean;
}

const KOMITE_TABS: TabDef[] = [
  { id: 'dashboard', label: 'Dashboard Komite', short: 'Dashboard', icon: 'dashboard', check: (a) => a.canViewDashboard },
  { id: 'tagihan', label: 'Tagihan DSPT & SPP', short: 'Tagihan', icon: 'tagihan', check: (a) => a.canViewDashboard },
  { id: 'detail_siswa', label: 'Detail Siswa', short: 'Detail Siswa', icon: 'detail', check: (a) => a.canViewDashboard },
  { id: 'kasir', label: 'Kasir Daftar Ulang', short: 'Kasir', icon: 'kasir', check: (a) => a.canKasir },
  { id: 'wali_form', label: 'Bayar Wali Kelas', short: 'Form Wali', icon: 'waliForm', check: (a) => a.canWaliPay },
  { id: 'wali_riwayat', label: 'Riwayat Wali Kelas', short: 'Riw. Wali', icon: 'waliRiwayat', check: (a) => a.canWaliPay },
  { id: 'wali_setor', label: 'Penyetoran Wali', short: 'Setor Wali', icon: 'waliSetor', check: (a) => Boolean(a.canWaliSetor || a.canConfirmSetoran || a.isKamad || a.isWakamad) },
  { id: 'transaksi', label: 'Pembayaran Siswa', short: 'Transaksi', icon: 'transaksi', check: (a) => a.canViewDashboard },
  { id: 'verifikasi', label: 'Verifikasi Ortu', short: 'Verifikasi', icon: 'verifikasi', check: (a) => a.hasGlobalScope },
  { id: 'arus_kas', label: 'Arus Kas & SNP', short: 'Arus Kas', icon: 'arusKas', check: (a) => a.hasGlobalScope },
  { id: 'laporan', label: 'Laporan & BKU', short: 'Laporan/BKU', icon: 'laporan', check: (a) => a.canLaporan },
  { id: 'pengaturan', label: 'Pengaturan Komite', short: 'Pengaturan', icon: 'pengaturan', check: (a) => a.canPengaturan },
];

export const KomiteModulePage: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { viewingPeriod } = useAcademicPeriod();

  const [access, setAccess] = useState<KomiteAccessProfile | null>(null);
  const [snpCategories, setSnpCategories] = useState<SnpCategory[]>([]);
  const [walletSummary, setWalletSummary] = useState<any>(null);
  const [classes, setClasses] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [academicYears, setAcademicYears] = useState<any[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [activeReceipt, setActiveReceipt] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  const segment = location.pathname.replace(/^\/dashboard\/komite\/?/, '').split('/')[0] || 'dashboard';

  const loadBootstrap = useCallback(async () => {
    try {
      const pParams = new URLSearchParams();
      if (viewingPeriod?.academicYearId) pParams.set('academicYearId', viewingPeriod.academicYearId);
      if (viewingPeriod?.semester) pParams.set('semester', viewingPeriod.semester);
      const pQs = pParams.toString() ? `?${pParams.toString()}` : '';

      const [accRes, clsRes, stuRes, ayRes] = await Promise.all([
        apiClient<{ access: KomiteAccessProfile; snpCategories: SnpCategory[] }>('/komite/my-access'),
        apiClient<any[]>(`/classes${pQs}`).catch(() => []),
        apiClient<any[]>(`/students${pQs}`).catch(() => []),
        apiClient<any[]>('/nis/academic-years').catch(() => []),
      ]);
      setAccess(accRes.access);
      setSnpCategories(accRes.snpCategories || []);
      const ownedSet = new Set(accRes.access?.ownedClassIds || []);
      const rawClasses = Array.isArray(clsRes) ? clsRes : [];
      const rawStudents = Array.isArray(stuRes) ? stuRes : (stuRes as any)?.data || [];
      const isScopedWali = !accRes.access?.hasGlobalScope;
      const scopedClasses = isScopedWali
        ? rawClasses.filter((c: any) => ownedSet.has(c.id))
        : rawClasses;
      const scopedStudents = isScopedWali
        ? rawStudents.filter((s: any) => s.classId && ownedSet.has(s.classId))
        : rawStudents;
      setClasses(scopedClasses);
      setStudents(scopedStudents);
      setSelectedStudentId((prev) => {
        if (prev && scopedStudents.some((s: any) => s.id === prev)) return prev;
        return scopedStudents[0]?.id || '';
      });
      setAcademicYears(Array.isArray(ayRes) ? ayRes : []);

      if (accRes.access?.canViewDashboard) {
        const dash = await apiClient<any>('/komite/dashboard').catch(() => null);
        if (dash?.kas) setWalletSummary(dash.kas);
      }
    } catch (e: any) {
      toast.error(e.message || 'Gagal memuat modul Komite');
    } finally {
      setLoading(false);
    }
  }, [viewingPeriod?.academicYearId, viewingPeriod?.semester]);

  useEffect(() => {
    loadBootstrap();
  }, [loadBootstrap]);

  const refreshWallet = useCallback(async () => {
    try {
      const dash = await apiClient<any>('/komite/dashboard');
      if (dash?.kas) setWalletSummary(dash.kas);
    } catch {}
  }, [viewingPeriod?.academicYearId, viewingPeriod?.semester]);

  const visibleTabs = useMemo(() => {
    if (!access) return [];
    return KOMITE_TABS.filter((t) => t.check(access));
  }, [access]);

  const activeTab = useMemo(() => {
    if (visibleTabs.some((t) => t.id === segment)) return segment;
    return visibleTabs[0]?.id || 'dashboard';
  }, [visibleTabs, segment]);

  const navigateTab = (tabId: string, stuId?: string) => {
    if (stuId) setSelectedStudentId(stuId);
    navigate(tabId === 'dashboard' ? '/dashboard/komite' : `/dashboard/komite/${tabId}`);
  };

  const handleOpenReceipt = async (txId: string) => {
    try {
      const kwt = await apiClient(`/komite/kuitansi/${txId}`);
      setActiveReceipt(kwt);
    } catch (e: any) {
      toast.error(e.message || 'Kuitansi belum tersedia');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[320px]">
        <div className="w-9 h-9 rounded-full border-4 border-emerald-600 border-t-transparent animate-spin" />
      </div>
    );
  }

  if (!access || (!access.canViewDashboard && !access.canPengaturan)) {
    return (
      <div className="max-w-xl mx-auto p-6 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-sm space-y-2">
        <strong className="block text-base">Akses Modul Komite Belum Diberikan</strong>
        <p>
          Sesuai kebijakan hak akses MandaApp, modul Keuangan Komite hanya dapat diakses oleh Administrator, Kepala Madrasah, Wali Kelas (khusus kelas binaan), serta staf yang ditunjuk pada menu <b>Pengaturan Komite &rarr; Petugas Berwenang</b>.
        </p>
      </div>
    );
  }

  return (
    <div className="w-full min-w-0 space-y-4 pb-8 max-w-7xl mx-auto">
      {/* Alternatif B Mobile Finance App Header Wallet Strip */}
      <div className="rounded-2xl p-4 sm:p-5 bg-gradient-to-br from-emerald-900 via-emerald-700 to-teal-700 text-white shadow-lg print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div>
            <div className="text-[11px] uppercase tracking-wider font-bold text-emerald-100">
              Keuangan Komite Madrasah &bull; MandaApp
            </div>
            <h1 className="text-lg sm:text-xl font-extrabold mt-0.5">
              {access.jabatanKomite === 'bendahara_komite'
                ? 'Bendahara Komite'
                : access.jabatanKomite === 'kasir_komite'
                  ? 'Kasir Penerima Komite'
                  : access.isKamad
                    ? 'Monitoring Pimpinan Komite'
                    : access.isWakamad
                      ? 'Wakil Kepala Madrasah — Monitoring Komite'
                      : access.isWaliKelas
                        ? 'Wali Kelas — Penerimaan Siswa'
                        : access.isAdmin
                          ? 'Administrator Sistem — Pengaturan Komite'
                          : 'Pengelolaan Komite'}
            </h1>
          </div>
          {!access.modulAktif && (
            <span className="px-3 py-1 rounded-full bg-red-500 text-white text-xs font-bold">
              Modul Komite Nonaktif
            </span>
          )}
        </div>

        {/* Lingkar Kuning: Dinamis sesuai role (Kas Bendahara HANYA untuk Bendahara, Kepala Madrasah, Wakil Kepala Madrasah) */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {access.canViewKasBendahara ? (
            <>
              <div className="rounded-xl p-2.5 bg-white/15 backdrop-blur-sm border border-white/20 flex items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] text-emerald-100 block">Kas di Bendahara</span>
                  <strong className="text-sm sm:text-base font-extrabold tabular-nums">
                    {formatRp(walletSummary?.kasBendahara)}
                  </strong>
                </div>
                <KomiteIcon3D name="tagihan" size={30} />
              </div>
              <div className="rounded-xl p-2.5 bg-white/15 backdrop-blur-sm border border-white/20 flex items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] text-emerald-100 block">Kas Masih di Wali</span>
                  <strong className="text-sm sm:text-base font-extrabold tabular-nums">
                    {formatRp(walletSummary?.kasWaliTotal)}
                  </strong>
                </div>
                <KomiteIcon3D name="waliSetor" size={30} />
              </div>
              <div className="col-span-2 sm:col-span-1 rounded-xl p-2.5 bg-white/15 backdrop-blur-sm border border-white/20 flex items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] text-emerald-100 block">Pending Verifikasi Ortu</span>
                  <strong className="text-sm sm:text-base font-extrabold tabular-nums">
                    {`${walletSummary?.pendingOnlineCount || 0} Bukti (${formatRp(walletSummary?.pendingOnlineNominal)})`}
                  </strong>
                </div>
                <KomiteIcon3D name="verifikasi" size={30} />
              </div>
            </>
          ) : access.isWaliKelas ? (
            <>
              <div className="rounded-xl p-2.5 bg-white/15 backdrop-blur-sm border border-white/20 flex items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] text-emerald-100 block">Harus Dikumpulkan ({walletSummary?.waliSiswaMenunggakCount || 0} Siswa)</span>
                  <strong className="text-sm sm:text-base font-extrabold tabular-nums">
                    {formatRp(walletSummary?.waliTargetSisa)}
                  </strong>
                </div>
                <KomiteIcon3D name="tagihan" size={30} />
              </div>
              <div className="rounded-xl p-2.5 bg-white/15 backdrop-blur-sm border border-white/20 flex items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] text-emerald-100 block">Terkumpul di Wali (Belum Setor)</span>
                  <strong className="text-sm sm:text-base font-extrabold tabular-nums">
                    {formatRp(walletSummary?.kasWaliBelumDisetor)}
                  </strong>
                  {(walletSummary?.kasWaliMenungguKonfirmasi || 0) > 0 && (
                    <span className="text-[10px] text-amber-200 block">
                      Menunggu Konfirmasi: {formatRp(walletSummary?.kasWaliMenungguKonfirmasi)}
                    </span>
                  )}
                </div>
                <KomiteIcon3D name="waliSetor" size={30} />
              </div>
              <div className="col-span-2 sm:col-span-1 rounded-xl p-2.5 bg-white/15 backdrop-blur-sm border border-white/20 flex items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] text-emerald-100 block">Sudah Disetor ke Komite</span>
                  <strong className="text-sm sm:text-base font-extrabold tabular-nums">
                    {formatRp(walletSummary?.totalSetoranDikonfirmasi)}
                  </strong>
                </div>
                <KomiteIcon3D name="verifikasi" size={30} />
              </div>
            </>
          ) : access.isAdmin ? (
            <>
              <div className="rounded-xl p-2.5 bg-white/15 backdrop-blur-sm border border-white/20 flex items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] text-emerald-100 block">Status Modul Komite</span>
                  <strong className="text-sm sm:text-base font-extrabold tabular-nums">
                    {access.modulAktif ? 'AKTIF & SIAP' : 'NONAKTIF'}
                  </strong>
                </div>
                <KomiteIcon3D name="pengaturan" size={30} />
              </div>
              <div className="rounded-xl p-2.5 bg-white/15 backdrop-blur-sm border border-white/20 flex items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] text-emerald-100 block">Petugas &amp; Kanal Bayar</span>
                  <strong className="text-sm sm:text-base font-extrabold tabular-nums">
                    {`${walletSummary?.petugasAktifCount || 0} Petugas • ${walletSummary?.rekeningAktifCount || 0} Rek`}
                  </strong>
                </div>
                <KomiteIcon3D name="waliForm" size={30} />
              </div>
              <div className="col-span-2 sm:col-span-1 rounded-xl p-2.5 bg-white/15 backdrop-blur-sm border border-white/20 flex items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] text-emerald-100 block">Antrean Verifikasi Ortu</span>
                  <strong className="text-sm sm:text-base font-extrabold tabular-nums">
                    {`${walletSummary?.pendingOnlineCount || 0} Bukti (${formatRp(walletSummary?.pendingOnlineNominal)})`}
                  </strong>
                </div>
                <KomiteIcon3D name="verifikasi" size={30} />
              </div>
            </>
          ) : (
            <>
              <div className="rounded-xl p-2.5 bg-white/15 backdrop-blur-sm border border-white/20 flex items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] text-emerald-100 block">Penerimaan Kasir Komite</span>
                  <strong className="text-sm sm:text-base font-extrabold tabular-nums">
                    {formatRp(walletSummary?.kasirTotalDiterima)}
                  </strong>
                </div>
                <KomiteIcon3D name="kasir" size={30} />
              </div>
              <div className="rounded-xl p-2.5 bg-white/15 backdrop-blur-sm border border-white/20 flex items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] text-emerald-100 block">Pending Verifikasi Ortu</span>
                  <strong className="text-sm sm:text-base font-extrabold tabular-nums">
                    {`${walletSummary?.pendingOnlineCount || 0} Bukti`}
                  </strong>
                </div>
                <KomiteIcon3D name="verifikasi" size={30} />
              </div>
              <div className="col-span-2 sm:col-span-1 rounded-xl p-2.5 bg-white/15 backdrop-blur-sm border border-white/20 flex items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] text-emerald-100 block">Setoran Wali Pending</span>
                  <strong className="text-sm sm:text-base font-extrabold tabular-nums">
                    {`${walletSummary?.pendingSetoranCount || 0} Pengajuan`}
                  </strong>
                </div>
                <KomiteIcon3D name="waliSetor" size={30} />
              </div>
            </>
          )}
        </div>
      </div>

      {/* 3D Tactile Launcher Strip (Clean Horizontal Scroll Mobile + Wrap Desktop) */}
      <div className="rounded-2xl p-2 bg-white dark:bg-[#121D18] border border-gray-200 dark:border-[#273B31] shadow-sm flex gap-1.5 overflow-x-auto no-scrollbar print:hidden">
        {visibleTabs.map((t) => {
          const isActive = activeTab === t.id;
          let count = 0;
          let badgeTone: 'red' | 'amber' = 'red';
          if (t.id === 'verifikasi') count = access.canVerifyOnline ? (walletSummary?.pendingOnlineCount || 0) : 0;
          if (t.id === 'wali_setor' && access.canConfirmSetoran) {
            const pendingBatch = walletSummary?.pendingSetoranCount || 0;
            const heldTx = walletSummary?.unsubmittedWaliTxCount || 0;
            if (pendingBatch > 0) {
              count = pendingBatch;
              badgeTone = 'red';
            } else if (heldTx > 0) {
              count = heldTx;
              badgeTone = 'amber';
            }
          }
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => navigateTab(t.id)}
              className={`relative shrink-0 min-w-[78px] px-2.5 py-2 rounded-xl border flex flex-col items-center gap-1 text-[11px] font-bold transition-all ${
                isActive
                  ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-900/25 text-emerald-800 dark:text-emerald-300 shadow-sm'
                  : 'border-transparent hover:bg-gray-50 dark:hover:bg-white/[0.03] text-gray-600 dark:text-gray-300'
              }`}
            >
              {count > 0 && (
                <span
                  className={`absolute top-1 right-1.5 px-1.5 py-0.2 rounded-full text-white text-[10px] font-extrabold ${
                    badgeTone === 'amber' ? 'bg-amber-600' : 'bg-red-500'
                  }`}
                >
                  {count}
                </span>
              )}
              <KomiteIcon3D name={t.icon} size={34} />
              <span className="whitespace-nowrap">{t.short}</span>
            </button>
          );
        })}
      </div>

      {/* Active Screen */}
      <div>
        {activeTab === 'dashboard' && (
          <KomiteDashboardView
            access={access}
            academicYears={academicYears}
            onNavigateTab={navigateTab}
            onOpenReceipt={handleOpenReceipt}
            onRefreshParentShell={refreshWallet}
          />
        )}
        {(activeTab === 'tagihan' || activeTab === 'detail_siswa') && (
          <KomiteTagihanDetailView
            mode={activeTab}
            access={access}
            classes={classes}
            students={students}
            academicYears={academicYears}
            selectedStudentId={selectedStudentId}
            onSelectStudent={setSelectedStudentId}
            onNavigateTab={navigateTab}
            onOpenReceipt={handleOpenReceipt}
          />
        )}
        {(activeTab === 'kasir' || activeTab === 'wali_form' || activeTab === 'wali_riwayat' || activeTab === 'wali_setor') && (
          <KomiteKasirWaliView
            mode={activeTab}
            access={access}
            students={students}
            preselectedStudentId={selectedStudentId}
            onOpenReceipt={handleOpenReceipt}
            onRefreshParentShell={refreshWallet}
          />
        )}
        {(activeTab === 'transaksi' || activeTab === 'verifikasi' || activeTab === 'arus_kas' || activeTab === 'laporan' || activeTab === 'pengaturan') && (
          <KomiteFinanceOpsView
            mode={activeTab}
            access={access}
            snpCategories={snpCategories}
            classes={classes}
            academicYears={academicYears}
            onOpenReceipt={handleOpenReceipt}
            onRefreshParentShell={refreshWallet}
          />
        )}
      </div>

      <KomiteKuitansiModal kuitansi={activeReceipt} onClose={() => setActiveReceipt(null)} />
    </div>
  );
};
