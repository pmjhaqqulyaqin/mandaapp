import { Suspense } from 'react';
import { Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Users, ArrowDownToLine, ArrowUpFromLine, RefreshCw, FileText, UserCheck } from 'lucide-react';
import { lazyWithRetry } from '../../lib/lazyWithRetry';
import { ModuleHeaderChips } from '../../components/mobile/ModuleHeaderChips';
import { useAcademicPeriod } from '../../contexts/AcademicPeriodContext';
import { ArchiveModeBanner } from '../../components/ArchiveModeBanner';

// Lazy loading views
const MutasiOverview = lazyWithRetry(() => import('./views/MutasiOverview').then(m => ({ default: m.MutasiOverview })));
const DaftarSiswaMutasi = lazyWithRetry(() => import('./views/DaftarSiswaMutasi').then(m => ({ default: m.DaftarSiswaMutasi })));
const MutasiMasuk = lazyWithRetry(() => import('./views/MutasiMasuk').then(m => ({ default: m.MutasiMasuk })));
const MutasiKeluar = lazyWithRetry(() => import('./views/MutasiKeluar').then(m => ({ default: m.MutasiKeluar })));
const MutasiInternal = lazyWithRetry(() => import('./views/MutasiInternal').then(m => ({ default: m.MutasiInternal })));
const MutasiLaporan = lazyWithRetry(() => import('./views/MutasiLaporan').then(m => ({ default: m.MutasiLaporan })));
const MutasiPegawai = lazyWithRetry(() => import('./views/MutasiPegawai').then(m => ({ default: m.MutasiPegawai })));
const StudentDetailPage = lazyWithRetry(() => import('../students/StudentDetailPage'));

const TAB_CONFIG = [
  { id: 'overview', label: 'Overview', icon: <LayoutDashboard size={14} />, path: '' },
  { id: 'directory', label: 'Daftar Siswa', icon: <Users size={14} />, path: 'directory' },
  { id: 'masuk', label: 'Mutasi Masuk', icon: <ArrowDownToLine size={14} />, path: 'masuk' },
  { id: 'keluar', label: 'Mutasi Keluar', icon: <ArrowUpFromLine size={14} />, path: 'keluar' },
  { id: 'internal', label: 'Mutasi Internal', icon: <RefreshCw size={14} />, path: 'internal' },
  { id: 'pegawai', label: 'Mutasi Pegawai', icon: <UserCheck size={14} />, path: 'pegawai' },
  { id: 'laporan', label: 'Laporan', icon: <FileText size={14} />, path: 'laporan' },
];

export const DashboardMutasiLayout = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { viewingPeriod } = useAcademicPeriod();
  const periodLabel = viewingPeriod ? `TA ${viewingPeriod.tahunAjaran} • ${viewingPeriod.semesterLabel}` : '';

  // Derive active tab from URL
  const segments = location.pathname.replace('/dashboard/mutasi', '').split('/').filter(Boolean);
  const activeSegment = segments[0] || '';

  return (
    <div className="flex flex-col gap-4 md:gap-5 h-full">

      {/* ── Mobile Context Navigation (md:hidden) ── */}
      <div className="md:hidden">
        <ModuleHeaderChips
          title="Data Mutasi"
          icon={<RefreshCw size={18} />}
          tabs={TAB_CONFIG.map(tab => ({ key: tab.path, label: tab.label, icon: tab.icon }))}
          activeKey={activeSegment}
          onSelect={(path) => navigate(path ? `/dashboard/mutasi/${path}` : '/dashboard/mutasi')}
        />
      </div>

      {/* Period Info & Archive Guard */}
      {periodLabel && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <p className="text-xs font-medium text-[#4A6156] dark:text-[#9BB2A7]">
            Menampilkan data mutasi periode: <strong className="text-[#059669] dark:text-[#34D399]">{periodLabel}</strong>
          </p>
        </div>
      )}
      <ArchiveModeBanner />

      {/* Content Area */}
      <div className="flex-1 min-h-0 relative">
        <Suspense fallback={
          <div className="flex items-center justify-center h-64">
            <div className="w-8 h-8 rounded-full border-4 border-primary border-t-transparent animate-spin" />
          </div>
        }>
          <Routes>
            <Route index element={<MutasiOverview />} />
            <Route path="directory" element={<DaftarSiswaMutasi />} />
            <Route path="profile/:id" element={<StudentDetailPage />} />
            <Route path="masuk" element={<MutasiMasuk />} />
            <Route path="keluar" element={<MutasiKeluar />} />
            <Route path="internal" element={<MutasiInternal />} />
            <Route path="pegawai" element={<MutasiPegawai />} />
            <Route path="laporan" element={<MutasiLaporan />} />
            <Route path="*" element={<Navigate to="" replace />} />
          </Routes>
        </Suspense>
      </div>
    </div>
  );
};
