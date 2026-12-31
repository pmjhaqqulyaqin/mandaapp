import React, { Suspense, useEffect } from 'react';
import { BrowserRouter, MemoryRouter, Navigate, Routes, Route, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';

// Core contexts and components that shouldn't be lazy loaded
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { AcademicPeriodProvider } from './contexts/AcademicPeriodContext';
import { WebsiteViewerProvider, useWebsiteViewer } from './contexts/WebsiteViewerContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { ErrorBoundary } from './components/ErrorBoundary';
import { MaintenanceGuard } from './components/MaintenanceGuard';
import { useFavicon } from './hooks/useFavicon';
import { ScrollToTopButton } from '@mandaapp/ui/src/components/ScrollToTopButton';
import { Toaster, toast } from 'sonner';
import { PwaInstallPrompt } from './components/PwaInstallPrompt';
import { MobileAppUpdateModal } from './components/MobileAppUpdateModal';
import { lazyWithRetry } from './lib/lazyWithRetry';
import { WEBSITE_URL } from './lib/domainConfig';
import { apiClient } from './lib/api';
import { showNavigationNotice } from './lib/pendingRedirect';

/**
 * AppRootRedirect: "/" on the APP subdomain.
 * - Authenticated → /dashboard, /portal-ortu, or /select-role
 * - Unauthenticated (both web and Capacitor native APK) → redirect to /login
 */
function NativeBackHandler() {
  const navigate = useNavigate();
  const location = useLocation();
  const { logout } = useAuth();
  const { isOpen: isWebsiteViewerOpen, closeWebsite } = useWebsiteViewer();

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const win = window as Window & {
      __onAndroidBackPressed?: () => boolean;
      __onNativeAuthCallback?: (code: string | null, error: string | null) => void;
      __handleMobileUpdateBack?: () => boolean;
      __mandaNavigate?: (routePath: string) => void;
    };
    win.__mandaNavigate = (routePath: string) => {
      if (typeof routePath === 'string' && routePath.trim()) {
        navigate(routePath);
      }
    };
    win.__onAndroidBackPressed = () => {
      if (win.__handleMobileUpdateBack?.()) {
        return true;
      }
      if (isWebsiteViewerOpen) {
        closeWebsite();
        return true;
      }
      if (location.pathname.startsWith('/select-role')) {
        apiClient('/users/cancel-registration', { method: 'POST' })
          .catch(() => {})
          .finally(() => {
            logout().finally(() => navigate('/login', { replace: true }));
          });
        return true;
      }
      const rootPaths = ['/', '/dashboard', '/portal-ortu'];
      if (!rootPaths.includes(location.pathname)) {
        navigate(-1);
        return true;
      }
      return false;
    };
    win.__onNativeAuthCallback = (code: string | null, error: string | null) => {
      if (error) {
        navigate(`/login?error=${encodeURIComponent(error)}`, { replace: true });
      } else if (code) {
        navigate(`/auth/native-complete?code=${encodeURIComponent(code)}`, { replace: true });
      }
    };
    return () => {
      delete win.__onAndroidBackPressed;
      delete win.__onNativeAuthCallback;
      delete win.__mandaNavigate;
    };
  }, [location.pathname, navigate, isWebsiteViewerOpen, closeWebsite, logout]);

  return null;
}

function DashboardNotFoundRedirect() {
  const navigate = useNavigate();
  useEffect(() => {
    showNavigationNotice(
      'error',
      'Menu atau halaman dashboard tidak ditemukan.',
      'dashboard-route-not-found'
    );
    navigate('/dashboard', { replace: true });
  }, [navigate]);
  return null;
}

function AppRootRedirect() {
  const { isAuthenticated, user, isLoading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (isLoading) return;
    if (isAuthenticated && user) {
      const dest =
        user.role === 'orang_tua'
          ? '/portal-ortu'
          : !user.role || (user.approvalStatus && user.approvalStatus !== 'approved')
            ? '/select-role'
            : '/dashboard';
      navigate(dest, { replace: true });
    }
  }, [isAuthenticated, user, isLoading, navigate]);

  if (!isLoading && (!isAuthenticated || !user)) {
    return <AppPortalHomePage />;
  }

  return (
    <div className="flex h-screen w-full items-center justify-center bg-gray-50 dark:bg-[#0a0a0a]">
      <div className="w-10 h-10 rounded-full border-4 border-emerald-500 border-t-transparent animate-spin" />
    </div>
  );
}

/**
 * WebsiteRedirect: Redirects public CMS/content routes to the public website.
 * On Capacitor native (APK), renders the provided native fallback element.
 */
function WebsiteRedirect({ nativeElement }: { nativeElement: React.ReactNode }) {
  const location = useLocation();
  const isNative = Capacitor.isNativePlatform();

  useEffect(() => {
    if (!isNative) {
      window.location.replace(`${WEBSITE_URL}${location.pathname}${location.search}${location.hash}`);
    }
  }, [isNative, location]);

  if (isNative) {
    return <>{nativeElement}</>;
  }

  return (
    <div className="flex h-screen w-full items-center justify-center bg-gray-50 dark:bg-[#0a0a0a]">
      <div className="text-center">
        <div className="w-8 h-8 border-3 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <p className="text-sm text-gray-500">Mengalihkan ke website...</p>
      </div>
    </div>
  );
}

/**
 * DynamicPageOrWebsiteRedirect: Keeps /page/cetak-kartu-pelajar on APP
 * (Decision A.4 Option A) while redirecting other CMS /page/:slug to WEBSITE.
 */
function DynamicPageOrWebsiteRedirect() {
  const { slug } = useParams<{ slug: string }>();
  if (Capacitor.isNativePlatform() || slug === 'cetak-kartu-pelajar') {
    return <MaintenanceGuard><DynamicPage /></MaintenanceGuard>;
  }
  return <WebsiteRedirect nativeElement={<MaintenanceGuard><DynamicPage /></MaintenanceGuard>} />;
}

// Lazy loading all pages
const AppPortalHomePage = lazyWithRetry(() => import('./pages/AppPortalHomePage').then(m => ({ default: m.AppPortalHomePage })));
const LoginPage = lazyWithRetry(() => import('./pages/LoginPage').then(m => ({ default: m.LoginPage })));
const NativeAuthCompletePage = lazyWithRetry(() => import('./pages/NativeAuthCompletePage').then(m => ({ default: m.NativeAuthCompletePage })));
const NewsPage = lazyWithRetry(() => import('./pages/NewsPage').then(m => ({ default: m.NewsPage })));
const NewsDetailPage = lazyWithRetry(() => import('./pages/NewsDetailPage').then(m => ({ default: m.NewsDetailPage })));
const GalleryPage = lazyWithRetry(() => import('./pages/GalleryPage').then(m => ({ default: m.GalleryPage })));
const DynamicPage = lazyWithRetry(() => import('./pages/DynamicPage').then(m => ({ default: m.DynamicPage })));
const DashboardLayout = lazyWithRetry(() => import('./layouts/DashboardLayout').then(m => ({ default: m.DashboardLayout })));
const DashboardOverview = lazyWithRetry(() => import('./pages/DashboardOverview').then(m => ({ default: m.DashboardOverview })));
const DashboardNews = lazyWithRetry(() => import('./pages/DashboardNews').then(m => ({ default: m.DashboardNews })));
const DashboardCalendar = lazyWithRetry(() => import('./pages/DashboardCalendar').then(m => ({ default: m.DashboardCalendar })));
const TeacherDutiesPage = lazyWithRetry(() => import('./pages/TeacherDutiesPage').then(m => ({ default: m.TeacherDutiesPage })));
const DashboardStudentCard = lazyWithRetry(() => import('./pages/DashboardStudentCard').then(m => ({ default: m.DashboardStudentCard })));
const DashboardGallery = lazyWithRetry(() => import('./pages/DashboardGallery').then(m => ({ default: m.DashboardGallery })));
const DashboardContacts = lazyWithRetry(() => import('./pages/DashboardContacts').then(m => ({ default: m.DashboardContacts })));
const DashboardSettings = lazyWithRetry(() => import('./pages/DashboardSettings').then(m => ({ default: m.DashboardSettings })));
const DashboardUsers = lazyWithRetry(() => import('./pages/DashboardUsers').then(m => ({ default: m.DashboardUsers })));
const DashboardPages = lazyWithRetry(() => import('./pages/dashboard/DashboardPages').then(m => ({ default: m.DashboardPages })));
const DashboardMenus = lazyWithRetry(() => import('./pages/dashboard/DashboardMenus').then(m => ({ default: m.DashboardMenus })));
const DashboardServices = lazyWithRetry(() => import('./pages/dashboard/DashboardServices').then(m => ({ default: m.DashboardServices })));
const DashboardStudents = lazyWithRetry(() => import('./pages/DashboardStudents').then(m => ({ default: m.DashboardStudents })));
const DashboardAlumniLayout = lazyWithRetry(() => import('./pages/alumni/DashboardAlumniLayout').then(m => ({ default: m.DashboardAlumniLayout })));
const DashboardMutasiLayout = lazyWithRetry(() => import('./pages/mutasi/DashboardMutasiLayout').then(m => ({ default: m.DashboardMutasiLayout })));
const StudentDetailPage = lazyWithRetry(() => import('./pages/students/StudentDetailPage'));
const DashboardIjazah = lazyWithRetry(() => import('./pages/ijazah/DashboardIjazah').then(m => ({ default: m.DashboardIjazah })));
const DashboardNIS = lazyWithRetry(() => import('./pages/DashboardNIS').then(m => ({ default: m.DashboardNIS })));
const DashboardAcademicPeriods = lazyWithRetry(() => import('./pages/DashboardAcademicPeriods').then(m => ({ default: m.DashboardAcademicPeriods })));
const DashboardEmployees = lazyWithRetry(() => import('./pages/DashboardEmployees').then(m => ({ default: m.DashboardEmployees })));
const SelectRolePage = lazyWithRetry(() => import('./pages/SelectRolePage').then(m => ({ default: m.SelectRolePage })));
const ServicePageRoute = lazyWithRetry(() => import('./pages/layanan/ServicePageRoute').then(m => ({ default: m.ServicePageRoute })));
const EOfficePage = lazyWithRetry(() => import('./pages/eoffice/EOfficePage').then(m => ({ default: m.EOfficePage })));
const ExamManagementPage = lazyWithRetry(() => import('./pages/exams/ExamManagementPage').then(m => ({ default: m.ExamManagementPage })));
const PPDBInfoPage = lazyWithRetry(() => import('./pages/ppdb/PPDBInfoPage').then(m => ({ default: m.PPDBInfoPage })));
const PPDBFormPage = lazyWithRetry(() => import('./pages/ppdb/PPDBFormPage').then(m => ({ default: m.PPDBFormPage })));
const PPDBAdminPage = lazyWithRetry(() => import('./pages/ppdb/PPDBAdminPage').then(m => ({ default: m.PPDBAdminPage })));
const PPDBPenilaianPage = lazyWithRetry(() => import('./pages/ppdb/PPDBPenilaianPage').then(m => ({ default: m.PPDBPenilaianPage })));
const PPDBDaftarUlangPage = lazyWithRetry(() => import('./pages/ppdb/PPDBDaftarUlangPage').then(m => ({ default: m.PPDBDaftarUlangPage })));
const PPDBVerifikasiPage = lazyWithRetry(() => import('./pages/ppdb/PPDBVerifikasiPage').then(m => ({ default: m.PPDBVerifikasiPage })));
const SystemUpdateCenter = lazyWithRetry(() => import('./pages/dashboard/SystemUpdateCenter').then(m => ({ default: m.SystemUpdateCenter })));
const PublicScannerPage = lazyWithRetry(() => import('./pages/attendance/PublicScannerPage').then(m => ({ default: m.PublicScannerPage })));
const PublicAlumniDirectory = lazyWithRetry(() => import('./pages/alumni/PublicAlumniDirectory').then(m => ({ default: m.PublicAlumniDirectory })));
const DashboardAttendance = lazyWithRetry(() => import('./pages/attendance/DashboardAttendance').then(m => ({ default: m.DashboardAttendance })));
const DashboardJurnal = lazyWithRetry(() => import('./pages/jurnal/DashboardJurnal').then(m => ({ default: m.DashboardJurnal })));
const DashboardKBM = lazyWithRetry(() => import('./pages/kbm/DashboardKBM').then(m => ({ default: m.DashboardKBM })));
const KomiteModulePage = lazyWithRetry(() => import('./pages/komite/KomiteModulePage').then(m => ({ default: m.KomiteModulePage })));
const KesiswaanBkPage = lazyWithRetry(() => import('./pages/kesiswaan-bk/KesiswaanBkPage').then(m => ({ default: m.KesiswaanBkPage })));
const WaliKelasPage = lazyWithRetry(() => import('./pages/kesiswaan-bk/WaliKelasPage').then(m => ({ default: m.WaliKelasPage })));
const GuruPiketPage = lazyWithRetry(() => import('./pages/kesiswaan-bk/GuruPiketPage').then(m => ({ default: m.GuruPiketPage })));
const BimbinganKonselingPage = lazyWithRetry(() => import('./pages/kesiswaan-bk/BimbinganKonselingPage').then(m => ({ default: m.BimbinganKonselingPage })));
const PublicBkCurhatPage = lazyWithRetry(() => import('./pages/kesiswaan-bk/PublicBkCurhatPage').then(m => ({ default: m.PublicBkCurhatPage })));
const GuruWaliModulePage = lazyWithRetry(() => import('./pages/guru-wali/GuruWaliModulePage').then(m => ({ default: m.GuruWaliModulePage })));
const PublicGuruWaliSelfPage = lazyWithRetry(() => import('./pages/guru-wali/PublicGuruWaliSelfPage').then(m => ({ default: m.PublicGuruWaliSelfPage })));
const ParentPortal = lazyWithRetry(() => import('./pages/parent/ParentPortal').then(m => ({ default: m.ParentPortal })));
const ParentLoginPage = lazyWithRetry(() => import('./pages/parent/ParentLoginPage').then(m => ({ default: m.ParentLoginPage })));
const BatchPrintPage = lazyWithRetry(() => import('./pages/BatchPrintPage').then(m => ({ default: m.BatchPrintPage })));
const PrintAcademicCalendar = lazyWithRetry(() => import('./pages/PrintAcademicCalendar').then(m => ({ default: m.PrintAcademicCalendar })));
const PrintKartuPeserta = lazyWithRetry(() => import('./pages/exams/print/PrintKartuPeserta').then(m => ({ default: m.PrintKartuPeserta })));
const PrintKartuLogin = lazyWithRetry(() => import('./pages/exams/print/PrintKartuLogin').then(m => ({ default: m.PrintKartuLogin })));
const PrintIdCardPegawai = lazyWithRetry(() => import('./pages/exams/print/PrintIdCardPegawai').then(m => ({ default: m.PrintIdCardPegawai })));
const PrintBeritaAcaraMapel = lazyWithRetry(() => import('./pages/exams/print/PrintBeritaAcaraMapel').then(m => ({ default: m.PrintBeritaAcaraMapel })));
const PrintBeritaAcaraSekolah = lazyWithRetry(() => import('./pages/exams/print/PrintBeritaAcaraSekolah').then(m => ({ default: m.PrintBeritaAcaraSekolah })));
const PrintPaktaIntegritas = lazyWithRetry(() => import('./pages/exams/print/PrintPaktaIntegritas').then(m => ({ default: m.PrintPaktaIntegritas })));
const PrintDaftarHadirPeserta = lazyWithRetry(() => import('./pages/exams/print/PrintDaftarHadirPeserta').then(m => ({ default: m.PrintDaftarHadirPeserta })));
const PrintFormatNilai = lazyWithRetry(() => import('./pages/exams/print/PrintFormatNilai').then(m => ({ default: m.PrintFormatNilai })));
const PrintDenahDuduk = lazyWithRetry(() => import('./pages/exams/print/PrintDenahDuduk').then(m => ({ default: m.PrintDenahDuduk })));
const PrintBuktiKelulusan = lazyWithRetry(() => import('./pages/ppdb/print/PrintBuktiKelulusan').then(m => ({ default: m.PrintBuktiKelulusan })));
const PrintDetailPeserta = lazyWithRetry(() => import('./pages/ppdb/print/PrintDetailPeserta').then(m => ({ default: m.PrintDetailPeserta })));
const DashboardSubjects = lazyWithRetry(() => import('./pages/subjects/DashboardSubjects').then(m => ({ default: m.DashboardSubjects })));
const DashboardAnnouncements = lazyWithRetry(() => import('./pages/DashboardAnnouncements'));
const DashboardDownloads = lazyWithRetry(() => import('./pages/DashboardDownloads').then(m => ({ default: m.DashboardDownloads })));
const PublicSelfUpdatePage = lazyWithRetry(() => import('./pages/PublicSelfUpdatePage').then(m => ({ default: m.PublicSelfUpdatePage || m.default })));
const IntegrationsPage = lazyWithRetry(() => import('./pages/integrations/IntegrationsPage').then(m => ({ default: m.IntegrationsPage })));
const WaSettingsPage = lazyWithRetry(() => import('./pages/wa/WaSettingsPage').then(m => ({ default: m.WaSettingsPage })));
const DashboardRapor = lazyWithRetry(() => import('./pages/rapor/DashboardRapor').then(m => ({ default: m.DashboardRapor })));
const ExternalAttendancePage = lazyWithRetry(() => import('./pages/presensi-kegiatan/ExternalAttendancePage').then(m => ({ default: m.ExternalAttendancePage })));
const LkhModuleShell = lazyWithRetry(() => import('./pages/lkh/LkhModuleShell').then(m => ({ default: m.LkhModuleShell })));
const DashboardLkhPage = lazyWithRetry(() => import('./pages/lkh/DashboardLkhPage').then(m => ({ default: m.DashboardLkhPage })));
const GeneratorLkhPage = lazyWithRetry(() => import('./pages/lkh/GeneratorLkhPage').then(m => ({ default: m.GeneratorLkhPage })));
const AgendaLkhPage = lazyWithRetry(() => import('./pages/lkh/AgendaLkhPage').then(m => ({ default: m.AgendaLkhPage })));
const TugasLkhPage = lazyWithRetry(() => import('./pages/lkh/TugasLkhPage').then(m => ({ default: m.TugasLkhPage })));
const TemplateLkhPage = lazyWithRetry(() => import('./pages/lkh/TemplateLkhPage').then(m => ({ default: m.TemplateLkhPage })));
const CatatanLkhPage = lazyWithRetry(() => import('./pages/lkh/CatatanLkhPage').then(m => ({ default: m.CatatanLkhPage })));
const RiwayatLkhPage = lazyWithRetry(() => import('./pages/lkh/RiwayatLkhPage').then(m => ({ default: m.RiwayatLkhPage })));
const LaporanEksporPage = lazyWithRetry(() => import('./pages/lkh/LaporanEksporPage').then(m => ({ default: m.LaporanEksporPage })));
const PengaturanLkhPage = lazyWithRetry(() => import('./pages/lkh/PengaturanLkhPage').then(m => ({ default: m.PengaturanLkhPage })));
const BantuanLkhPage = lazyWithRetry(() => import('./pages/lkh/BantuanLkhPage').then(m => ({ default: m.BantuanLkhPage })));

const LkhLegacyRedirect: React.FC = () => {
  const params = useParams();
  const location = useLocation();
  const suffix = params['*'] ? `/${params['*']}` : '';
  return <Navigate to={`/dashboard/lkh-generator${suffix}${location.search || ''}`} replace />;
};
const PrivacyPolicyPage = lazyWithRetry(() => import('./pages/PrivacyPolicyPage').then(m => ({ default: m.PrivacyPolicyPage })));
const DataDeletionPage = lazyWithRetry(() => import('./pages/DataDeletionPage').then(m => ({ default: m.DataDeletionPage })));
const NotFoundPage = lazyWithRetry(() => import('./pages/NotFoundPage').then(m => ({ default: m.NotFoundPage })));

// Loading fallback component
const PageSpinner = () => (
  <div className="flex h-screen w-full items-center justify-center bg-gray-50 dark:bg-[#0a0a0a]">
    <div className="flex flex-col items-center gap-3">
      <div className="h-10 w-10 animate-spin rounded-full border-[3px] border-primary/20 border-t-primary"></div>
      <p className="text-sm text-text-secondary font-medium animate-pulse">Memuat halaman...</p>
    </div>
  </div>
);

const PublicScrollToTop = () => {
  const { pathname } = useLocation();
  const { isOpen } = useWebsiteViewer();
  if (isOpen || pathname.startsWith('/dashboard')) return null;
  return <ScrollToTopButton />;
};

const ConditionalPwaPrompt = () => {
  const { isOpen } = useWebsiteViewer();
  if (isOpen) return null;
  return <PwaInstallPrompt />;
};

function App() {
  useFavicon();

  useEffect(() => {
    // Di Capacitor (Android APK), arahkan window.print() ke native Android PrintManager jika tersedia
    if (Capacitor.isNativePlatform()) {
      const originalPrint = window.print;
      window.print = function() {
        const nativeBridge = (window as Window & {
          AndroidNativeBridge?: { printCurrentPage?: () => void };
        }).AndroidNativeBridge;
        if (nativeBridge && typeof nativeBridge.printCurrentPage === 'function') {
          nativeBridge.printCurrentPage();
          return;
        }
        toast.info('Fitur cetak langsung belum didukung di versi aplikasi ini. Silakan ekspor halaman ini sebagai PDF lalu cetak, atau gunakan browser Desktop.', {
          duration: 6000,
        });
      };
      return () => {
        window.print = originalPrint;
      };
    }
  }, []);

  // Capacitor native app needs MemoryRouter (no web server for history API routing)
  // Web uses BrowserRouter as normal
  const isNative = Capacitor.isNativePlatform();
  const initialEntry = `${window.location.pathname}${window.location.search}${window.location.hash}` || '/';

  const routerContent = (
    <>
      <NativeBackHandler />
      <Suspense fallback={<PageSpinner />}>
        <Routes>
          <Route path="/" element={<AppRootRedirect />} />
            <Route path="/news" element={<WebsiteRedirect nativeElement={<MaintenanceGuard><NewsPage /></MaintenanceGuard>} />} />
            <Route path="/news/:id" element={<WebsiteRedirect nativeElement={<MaintenanceGuard><NewsDetailPage /></MaintenanceGuard>} />} />
            <Route path="/gallery" element={<WebsiteRedirect nativeElement={<MaintenanceGuard><GalleryPage /></MaintenanceGuard>} />} />
            <Route path="/page/:slug" element={<DynamicPageOrWebsiteRedirect />} />
            <Route path="/services/:slug" element={<MaintenanceGuard><ServicePageRoute /></MaintenanceGuard>} />
            
            {/* Public PPDB/PMB routes */}
            <Route path="/ppdb" element={<MaintenanceGuard><PPDBInfoPage /></MaintenanceGuard>} />
            <Route path="/ppdb/daftar/:jalurId" element={<MaintenanceGuard><PPDBFormPage /></MaintenanceGuard>} />
            <Route path="/ppdb/daftar-ulang" element={<MaintenanceGuard><PPDBDaftarUlangPage /></MaintenanceGuard>} />
            <Route path="/ppdb/verifikasi" element={<PPDBVerifikasiPage />} />
            <Route path="/attendance/scan" element={<MaintenanceGuard><PublicScannerPage /></MaintenanceGuard>} />
            <Route path="/bk-curhat" element={<MaintenanceGuard><PublicBkCurhatPage /></MaintenanceGuard>} />
            <Route path="/guru-wali-mandiri" element={<MaintenanceGuard><PublicGuruWaliSelfPage /></MaintenanceGuard>} />
            
            {/* Public Alumni Route */}
            <Route path="/alumni-public" element={<MaintenanceGuard><PublicAlumniDirectory /></MaintenanceGuard>} />

            {/* Self-Service Student Data Update */}
            <Route path="/update-data-siswa" element={<MaintenanceGuard><PublicSelfUpdatePage /></MaintenanceGuard>} />
            
            {/* Legal / Policy pages */}
            <Route path="/privacy" element={<PrivacyPolicyPage />} />
            <Route path="/data-deletion" element={<DataDeletionPage />} />

            <Route path="/login" element={<LoginPage />} />
            <Route path="/auth/native-complete" element={<NativeAuthCompletePage />} />
            <Route path="/portal-ortu/login" element={<ParentLoginPage />} />
            <Route path="/portal-ortu" element={
              <ProtectedRoute allowedRoles={['orang_tua']}>
                <ParentPortal />
              </ProtectedRoute>
            } />
            
            <Route path="/select-role" element={
              <ProtectedRoute>
                <SelectRolePage />
              </ProtectedRoute>
            } />
            
            {/* Dedicated batch print page — OUTSIDE DashboardLayout */}
            <Route path="/dashboard/print-batch" element={
              <ProtectedRoute>
                <BatchPrintPage />
              </ProtectedRoute>
            } />
            <Route path="/dashboard/print-calendar" element={
              <ProtectedRoute>
                <PrintAcademicCalendar />
              </ProtectedRoute>
            } />
            <Route path="/dashboard/print-kartu-peserta/:ujianId" element={
              <ProtectedRoute>
                <PrintKartuPeserta />
              </ProtectedRoute>
            } />
            <Route path="/dashboard/print-kartu-login/:ujianId" element={
              <ProtectedRoute>
                <PrintKartuLogin />
              </ProtectedRoute>
            } />
            <Route path="/dashboard/print-id-pegawai/:ujianId" element={
              <ProtectedRoute>
                <PrintIdCardPegawai />
              </ProtectedRoute>
            } />
            <Route path="/dashboard/print-ba-mapel/:ujianId" element={
              <ProtectedRoute>
                <PrintBeritaAcaraMapel />
              </ProtectedRoute>
            } />
            <Route path="/dashboard/print-ba-sekolah/:ujianId" element={
              <ProtectedRoute>
                <PrintBeritaAcaraSekolah />
              </ProtectedRoute>
            } />
            <Route path="/dashboard/print-pakta/:ujianId" element={
              <ProtectedRoute>
                <PrintPaktaIntegritas />
              </ProtectedRoute>
            } />
            <Route path="/dashboard/print-daftar-hadir/:ujianId" element={
              <ProtectedRoute>
                <PrintDaftarHadirPeserta />
              </ProtectedRoute>
            } />
            <Route path="/dashboard/print-format-nilai/:ujianId" element={
              <ProtectedRoute>
                <PrintFormatNilai />
              </ProtectedRoute>
            } />
            <Route path="/dashboard/print-denah-duduk/:ujianId" element={
              <ProtectedRoute>
                <PrintDenahDuduk />
              </ProtectedRoute>
            } />
            <Route path="/dashboard/print-bukti-kelulusan/:id" element={
              <ProtectedRoute>
                <PrintBuktiKelulusan />
              </ProtectedRoute>
            } />
            <Route path="/dashboard/print-detail-peserta/:id" element={
              <ProtectedRoute>
                <PrintDetailPeserta />
              </ProtectedRoute>
            } />
            
            <Route path="/dashboard" element={
              <ProtectedRoute allowedRoles={['__staff__']}>
                <DashboardLayout />
              </ProtectedRoute>
            }>
              <Route index element={<DashboardOverview />} />
              <Route path="news" element={<DashboardNews />} />
              <Route path="calendar" element={<DashboardCalendar />} />
              <Route path="teacher-duties" element={<TeacherDutiesPage />} />
              <Route path="student-card/*" element={<DashboardStudentCard />} />
              <Route path="gallery" element={<DashboardGallery />} />
              <Route path="contacts" element={<DashboardContacts />} />
              <Route path="settings/*" element={<DashboardSettings />} />
              <Route path="users/*" element={<DashboardUsers />} />
              <Route path="subjects" element={<DashboardSubjects />} />
              <Route path="students" element={<DashboardStudents />} />
              <Route path="students/classes" element={<DashboardStudents />} />
              <Route path="students/:id" element={<StudentDetailPage />} />
              <Route path="alumni/*" element={<DashboardAlumniLayout />} />
              <Route path="mutasi/*" element={<DashboardMutasiLayout />} />
              <Route path="buku-induk" element={<DashboardStudents />} />
              <Route path="ijazah/*" element={<DashboardIjazah />} />
              <Route path="nis/*" element={<DashboardNIS />} />
              <Route path="academic-periods/*" element={<DashboardAcademicPeriods />} />
              <Route path="employees" element={<DashboardEmployees />} />
              <Route path="pages" element={<DashboardPages />} />
              <Route path="menus" element={<DashboardMenus />} />
              <Route path="e-office" element={<EOfficePage />} />
              <Route path="exams/*" element={<ExamManagementPage />} />
              <Route path="attendance" element={<DashboardAttendance />} />
              <Route path="presensi-kegiatan/*" element={<ExternalAttendancePage />} />
              <Route path="jurnal" element={<DashboardJurnal />} />
              <Route path="kbm/*" element={<DashboardKBM />} />
              <Route path="komite/*" element={<KomiteModulePage />} />
              <Route path="wali-kelas/*" element={<WaliKelasPage />} />
              <Route path="guru-piket/*" element={<GuruPiketPage />} />
              <Route path="bimbingan-konseling/*" element={<BimbinganKonselingPage />} />
              <Route path="kesiswaan-bk/*" element={<KesiswaanBkPage />} />
              <Route path="guru-wali/*" element={<GuruWaliModulePage />} />
              <Route path="rapor/*" element={<DashboardRapor />} />
              <Route path="lkh-generator" element={<LkhModuleShell />}>
                <Route index element={<DashboardLkhPage />} />
                <Route path="buat" element={<GeneratorLkhPage />} />
                <Route path="agenda" element={<AgendaLkhPage />} />
                <Route path="tugas" element={<TugasLkhPage />} />
                <Route path="template" element={<TemplateLkhPage />} />
                <Route path="catatan" element={<CatatanLkhPage />} />
                <Route path="riwayat" element={<RiwayatLkhPage />} />
                <Route path="laporan" element={<LaporanEksporPage />} />
                <Route path="pengaturan" element={<PengaturanLkhPage />} />
                <Route path="bantuan" element={<BantuanLkhPage />} />
              </Route>
              <Route path="updates" element={<SystemUpdateCenter />} />
              <Route path="services" element={<DashboardServices />} />
              <Route path="announcements" element={<DashboardAnnouncements />} />
              <Route path="downloads" element={<DashboardDownloads />} />
              <Route path="integrations" element={<IntegrationsPage />} />
              <Route path="wa" element={<WaSettingsPage />} />

              <Route path="ppdb/penilaian" element={<PPDBPenilaianPage />} />
              <Route path="ppdb/*" element={<PPDBAdminPage />} />
              <Route path="*" element={<DashboardNotFoundRedirect />} />
            </Route>
            <Route path="/lkh-generator" element={<Navigate to="/dashboard/lkh-generator" replace />} />
            <Route path="/lkh-generator/*" element={<LkhLegacyRedirect />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
        <PublicScrollToTop />
        <Toaster richColors position="top-center" toastOptions={{ className: 'text-sm', style: { maxWidth: '92vw' } }} />
        <ConditionalPwaPrompt />
        <MobileAppUpdateModal />
    </>
  );

  return (
    <ErrorBoundary>
      <AuthProvider>
        <AcademicPeriodProvider>
          <WebsiteViewerProvider>
            {isNative ? (
              <MemoryRouter initialEntries={[initialEntry]}>
                {routerContent}
              </MemoryRouter>
            ) : (
              <BrowserRouter>
                {routerContent}
              </BrowserRouter>
            )}
          </WebsiteViewerProvider>
        </AcademicPeriodProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}

export default App;
