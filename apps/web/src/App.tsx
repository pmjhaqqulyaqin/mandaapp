import React, { Suspense, useEffect } from 'react';
import { BrowserRouter, MemoryRouter, Routes, Route, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';

// Core contexts and components that shouldn't be lazy loaded
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { ErrorBoundary } from './components/ErrorBoundary';
import { MaintenanceGuard } from './components/MaintenanceGuard';
import { useFavicon } from './hooks/useFavicon';
import { ScrollToTopButton } from '@mandaapp/ui/src/components/ScrollToTopButton';
import { Toaster, toast } from 'sonner';
import { PwaInstallPrompt } from './components/PwaInstallPrompt';
import { WEBSITE_URL } from './lib/domainConfig';

/**
 * AppRootRedirect: "/" on the APP subdomain.
 * - Authenticated → /dashboard, /portal-ortu, or /select-role
 * - Unauthenticated (both web and Capacitor native APK) → redirect to /login
 */
function NativeBackHandler() {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const win = window as Window & {
      __onAndroidBackPressed?: () => boolean;
      __onNativeAuthCallback?: (code: string | null, error: string | null) => void;
    };
    win.__onAndroidBackPressed = () => {
      const rootPaths = ['/', '/login', '/dashboard', '/portal-ortu', '/portal-ortu/login'];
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
    };
  }, [location.pathname, navigate]);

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
          : !user.role || user.role === 'student'
            ? '/select-role'
            : '/dashboard';
      navigate(dest, { replace: true });
    } else {
      navigate('/login', { replace: true });
    }
  }, [isAuthenticated, user, isLoading, navigate]);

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
const LandingPage = React.lazy(() => import('./pages/LandingPage').then(m => ({ default: m.LandingPage })));
const LoginPage = React.lazy(() => import('./pages/LoginPage').then(m => ({ default: m.LoginPage })));
const NativeAuthCompletePage = React.lazy(() => import('./pages/NativeAuthCompletePage').then(m => ({ default: m.NativeAuthCompletePage })));
const NewsPage = React.lazy(() => import('./pages/NewsPage').then(m => ({ default: m.NewsPage })));
const NewsDetailPage = React.lazy(() => import('./pages/NewsDetailPage').then(m => ({ default: m.NewsDetailPage })));
const GalleryPage = React.lazy(() => import('./pages/GalleryPage').then(m => ({ default: m.GalleryPage })));
const DynamicPage = React.lazy(() => import('./pages/DynamicPage').then(m => ({ default: m.DynamicPage })));
const DashboardLayout = React.lazy(() => import('./layouts/DashboardLayout').then(m => ({ default: m.DashboardLayout })));
const DashboardOverview = React.lazy(() => import('./pages/DashboardOverview').then(m => ({ default: m.DashboardOverview })));
const DashboardNews = React.lazy(() => import('./pages/DashboardNews').then(m => ({ default: m.DashboardNews })));
const DashboardCalendar = React.lazy(() => import('./pages/DashboardCalendar').then(m => ({ default: m.DashboardCalendar })));
const TeacherDutiesPage = React.lazy(() => import('./pages/TeacherDutiesPage').then(m => ({ default: m.TeacherDutiesPage })));
const DashboardStudentCard = React.lazy(() => import('./pages/DashboardStudentCard').then(m => ({ default: m.DashboardStudentCard })));
const DashboardGallery = React.lazy(() => import('./pages/DashboardGallery').then(m => ({ default: m.DashboardGallery })));
const DashboardContacts = React.lazy(() => import('./pages/DashboardContacts').then(m => ({ default: m.DashboardContacts })));
const DashboardSettings = React.lazy(() => import('./pages/DashboardSettings').then(m => ({ default: m.DashboardSettings })));
const DashboardUsers = React.lazy(() => import('./pages/DashboardUsers').then(m => ({ default: m.DashboardUsers })));
const DashboardPages = React.lazy(() => import('./pages/dashboard/DashboardPages').then(m => ({ default: m.DashboardPages })));
const DashboardMenus = React.lazy(() => import('./pages/dashboard/DashboardMenus').then(m => ({ default: m.DashboardMenus })));
const DashboardServices = React.lazy(() => import('./pages/dashboard/DashboardServices').then(m => ({ default: m.DashboardServices })));
const DashboardStudents = React.lazy(() => import('./pages/DashboardStudents').then(m => ({ default: m.DashboardStudents })));
const DashboardAlumniLayout = React.lazy(() => import('./pages/alumni/DashboardAlumniLayout').then(m => ({ default: m.DashboardAlumniLayout })));
const DashboardMutasiLayout = React.lazy(() => import('./pages/mutasi/DashboardMutasiLayout').then(m => ({ default: m.DashboardMutasiLayout })));
const StudentDetailPage = React.lazy(() => import('./pages/students/StudentDetailPage'));
const DashboardIjazah = React.lazy(() => import('./pages/ijazah/DashboardIjazah').then(m => ({ default: m.DashboardIjazah })));
const DashboardNIS = React.lazy(() => import('./pages/DashboardNIS').then(m => ({ default: m.DashboardNIS })));
const DashboardEmployees = React.lazy(() => import('./pages/DashboardEmployees').then(m => ({ default: m.DashboardEmployees })));
const SelectRolePage = React.lazy(() => import('./pages/SelectRolePage').then(m => ({ default: m.SelectRolePage })));
const ServicePageRoute = React.lazy(() => import('./pages/layanan/ServicePageRoute').then(m => ({ default: m.ServicePageRoute })));
const EOfficePage = React.lazy(() => import('./pages/eoffice/EOfficePage').then(m => ({ default: m.EOfficePage })));
const ExamManagementPage = React.lazy(() => import('./pages/exams/ExamManagementPage').then(m => ({ default: m.ExamManagementPage })));
const PPDBInfoPage = React.lazy(() => import('./pages/ppdb/PPDBInfoPage').then(m => ({ default: m.PPDBInfoPage })));
const PPDBFormPage = React.lazy(() => import('./pages/ppdb/PPDBFormPage').then(m => ({ default: m.PPDBFormPage })));
const PPDBAdminPage = React.lazy(() => import('./pages/ppdb/PPDBAdminPage').then(m => ({ default: m.PPDBAdminPage })));
const PPDBPenilaianPage = React.lazy(() => import('./pages/ppdb/PPDBPenilaianPage').then(m => ({ default: m.PPDBPenilaianPage })));
const PPDBDaftarUlangPage = React.lazy(() => import('./pages/ppdb/PPDBDaftarUlangPage').then(m => ({ default: m.PPDBDaftarUlangPage })));
const PPDBVerifikasiPage = React.lazy(() => import('./pages/ppdb/PPDBVerifikasiPage').then(m => ({ default: m.PPDBVerifikasiPage })));
const SystemUpdateCenter = React.lazy(() => import('./pages/dashboard/SystemUpdateCenter').then(m => ({ default: m.SystemUpdateCenter })));
const PublicScannerPage = React.lazy(() => import('./pages/attendance/PublicScannerPage').then(m => ({ default: m.PublicScannerPage })));
const PublicAlumniDirectory = React.lazy(() => import('./pages/alumni/PublicAlumniDirectory').then(m => ({ default: m.PublicAlumniDirectory })));
const DashboardAttendance = React.lazy(() => import('./pages/attendance/DashboardAttendance').then(m => ({ default: m.DashboardAttendance })));
const DashboardJurnal = React.lazy(() => import('./pages/jurnal/DashboardJurnal').then(m => ({ default: m.DashboardJurnal })));
const DashboardKBM = React.lazy(() => import('./pages/kbm/DashboardKBM').then(m => ({ default: m.DashboardKBM })));
const ParentPortal = React.lazy(() => import('./pages/parent/ParentPortal').then(m => ({ default: m.ParentPortal })));
const ParentLoginPage = React.lazy(() => import('./pages/parent/ParentLoginPage').then(m => ({ default: m.ParentLoginPage })));
const BatchPrintPage = React.lazy(() => import('./pages/BatchPrintPage').then(m => ({ default: m.BatchPrintPage })));
const PrintAcademicCalendar = React.lazy(() => import('./pages/PrintAcademicCalendar').then(m => ({ default: m.PrintAcademicCalendar })));
const PrintKartuPeserta = React.lazy(() => import('./pages/exams/print/PrintKartuPeserta').then(m => ({ default: m.PrintKartuPeserta })));
const PrintKartuLogin = React.lazy(() => import('./pages/exams/print/PrintKartuLogin').then(m => ({ default: m.PrintKartuLogin })));
const PrintIdCardPegawai = React.lazy(() => import('./pages/exams/print/PrintIdCardPegawai').then(m => ({ default: m.PrintIdCardPegawai })));
const PrintBeritaAcaraMapel = React.lazy(() => import('./pages/exams/print/PrintBeritaAcaraMapel').then(m => ({ default: m.PrintBeritaAcaraMapel })));
const PrintBeritaAcaraSekolah = React.lazy(() => import('./pages/exams/print/PrintBeritaAcaraSekolah').then(m => ({ default: m.PrintBeritaAcaraSekolah })));
const PrintPaktaIntegritas = React.lazy(() => import('./pages/exams/print/PrintPaktaIntegritas').then(m => ({ default: m.PrintPaktaIntegritas })));
const PrintDaftarHadirPeserta = React.lazy(() => import('./pages/exams/print/PrintDaftarHadirPeserta').then(m => ({ default: m.PrintDaftarHadirPeserta })));
const PrintFormatNilai = React.lazy(() => import('./pages/exams/print/PrintFormatNilai').then(m => ({ default: m.PrintFormatNilai })));
const PrintDenahDuduk = React.lazy(() => import('./pages/exams/print/PrintDenahDuduk').then(m => ({ default: m.PrintDenahDuduk })));
const PrintBuktiKelulusan = React.lazy(() => import('./pages/ppdb/print/PrintBuktiKelulusan').then(m => ({ default: m.PrintBuktiKelulusan })));
const PrintDetailPeserta = React.lazy(() => import('./pages/ppdb/print/PrintDetailPeserta').then(m => ({ default: m.PrintDetailPeserta })));
const DashboardSubjects = React.lazy(() => import('./pages/subjects/DashboardSubjects').then(m => ({ default: m.DashboardSubjects })));
const DashboardAnnouncements = React.lazy(() => import('./pages/DashboardAnnouncements'));
const DashboardDownloads = React.lazy(() => import('./pages/DashboardDownloads').then(m => ({ default: m.DashboardDownloads })));
const PublicSelfUpdatePage = React.lazy(() => import('./pages/PublicSelfUpdatePage').then(m => ({ default: m.PublicSelfUpdatePage || m.default })));
const IntegrationsPage = React.lazy(() => import('./pages/integrations/IntegrationsPage').then(m => ({ default: m.IntegrationsPage })));
const WaSettingsPage = React.lazy(() => import('./pages/wa/WaSettingsPage').then(m => ({ default: m.WaSettingsPage })));
const DashboardRapor = React.lazy(() => import('./pages/rapor/DashboardRapor').then(m => ({ default: m.DashboardRapor })));
const PrivacyPolicyPage = React.lazy(() => import('./pages/PrivacyPolicyPage').then(m => ({ default: m.PrivacyPolicyPage })));
const DataDeletionPage = React.lazy(() => import('./pages/DataDeletionPage').then(m => ({ default: m.DataDeletionPage })));
const NotFoundPage = React.lazy(() => import('./pages/NotFoundPage').then(m => ({ default: m.NotFoundPage })));

// Loading fallback component
const PageSpinner = () => (
  <div className="flex h-screen w-full items-center justify-center bg-gray-50 dark:bg-[#0a0a0a]">
    <div className="flex flex-col items-center gap-3">
      <div className="h-10 w-10 animate-spin rounded-full border-[3px] border-primary/20 border-t-primary"></div>
      <p className="text-sm text-text-secondary font-medium animate-pulse">Memuat halaman...</p>
    </div>
  </div>
);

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
              <ProtectedRoute allowedRoles={['admin','kepala_madrasah','wakil_kepala','kepala_unit','wali_kelas','pembina_ekstra','guru','kepala_tu','pegawai_tu','operator']}>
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
              <Route path="settings/*" element={<ProtectedRoute allowedRoles={['admin','kepala_madrasah']}><DashboardSettings /></ProtectedRoute>} />
              <Route path="users/*" element={<ProtectedRoute allowedRoles={['admin']}><DashboardUsers /></ProtectedRoute>} />
              <Route path="subjects" element={<ProtectedRoute allowedRoles={['admin','kepala_madrasah','wakil_kepala','kepala_tu','pegawai_tu','operator']}><DashboardSubjects /></ProtectedRoute>} />
              <Route path="students" element={<ProtectedRoute allowedRoles={['admin','kepala_madrasah','wakil_kepala','kepala_tu','pegawai_tu','operator']}><DashboardStudents /></ProtectedRoute>} />
              <Route path="students/classes" element={<ProtectedRoute allowedRoles={['admin','kepala_madrasah','wakil_kepala','kepala_tu','pegawai_tu','operator']}><DashboardStudents /></ProtectedRoute>} />
              <Route path="students/:id" element={<ProtectedRoute allowedRoles={['admin','kepala_madrasah','wakil_kepala','kepala_tu','pegawai_tu','operator']}><StudentDetailPage /></ProtectedRoute>} />
              <Route path="alumni/*" element={<ProtectedRoute allowedRoles={['admin','kepala_madrasah','wakil_kepala','kepala_tu','pegawai_tu','operator']}><DashboardAlumniLayout /></ProtectedRoute>} />
              <Route path="mutasi/*" element={<ProtectedRoute allowedRoles={['admin','kepala_madrasah','wakil_kepala','kepala_tu','pegawai_tu','operator']}><DashboardMutasiLayout /></ProtectedRoute>} />
              <Route path="buku-induk" element={<DashboardStudents />} />
              <Route path="ijazah/*" element={<DashboardIjazah />} />
              <Route path="nis/*" element={<DashboardNIS />} />
              <Route path="employees" element={<DashboardEmployees />} />
              <Route path="pages" element={<DashboardPages />} />
              <Route path="menus" element={<DashboardMenus />} />
              <Route path="e-office" element={<EOfficePage />} />
              <Route path="exams/*" element={<ExamManagementPage />} />
              <Route path="attendance" element={<DashboardAttendance />} />
              <Route path="jurnal" element={<DashboardJurnal />} />
              <Route path="kbm/*" element={<DashboardKBM />} />
              <Route path="rapor/*" element={<DashboardRapor />} />
              <Route path="updates" element={<ProtectedRoute allowedRoles={['admin']}><SystemUpdateCenter /></ProtectedRoute>} />
              <Route path="services" element={<DashboardServices />} />
              <Route path="announcements" element={<DashboardAnnouncements />} />
              <Route path="downloads" element={<DashboardDownloads />} />
              <Route path="integrations" element={<ProtectedRoute allowedRoles={['admin']}><IntegrationsPage /></ProtectedRoute>} />
              <Route path="wa" element={<ProtectedRoute allowedRoles={['admin']}><WaSettingsPage /></ProtectedRoute>} />

              <Route path="ppdb/penilaian" element={<PPDBPenilaianPage />} />
              <Route path="ppdb/*" element={<PPDBAdminPage />} />
            </Route>
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
        <ScrollToTopButton />
        <Toaster richColors position="top-center" toastOptions={{ className: 'text-sm', style: { maxWidth: '92vw' } }} />
        <PwaInstallPrompt />
    </>
  );

  return (
    <ErrorBoundary>
      <AuthProvider>
        {isNative ? (
          <MemoryRouter initialEntries={[initialEntry]}>
            {routerContent}
          </MemoryRouter>
        ) : (
          <BrowserRouter>
            {routerContent}
          </BrowserRouter>
        )}
      </AuthProvider>
    </ErrorBoundary>
  );
}

export default App;
