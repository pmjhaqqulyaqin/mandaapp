import React, { Suspense, useEffect } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { FloatingActionButton, ScrollToTopButton } from '@mandaapp/ui';
import { Toaster } from 'sonner';
import { APP_URL } from './lib/config';

// Lazy loading all pages
const LandingPage = React.lazy(() => import('./pages/LandingPage').then(m => ({ default: m.LandingPage })));
const NewsPage = React.lazy(() => import('./pages/NewsPage').then(m => ({ default: m.NewsPage })));
const NewsDetailPage = React.lazy(() => import('./pages/NewsDetailPage').then(m => ({ default: m.NewsDetailPage })));
const GalleryPage = React.lazy(() => import('./pages/GalleryPage').then(m => ({ default: m.GalleryPage })));
const DynamicPage = React.lazy(() => import('./pages/DynamicPage').then(m => ({ default: m.DynamicPage })));
const PPDBInfoPage = React.lazy(() => import('./pages/ppdb/PPDBInfoPage').then(m => ({ default: m.PPDBInfoPage })));
const MaintenancePage = React.lazy(() => import('./pages/MaintenancePage').then(m => ({ default: m.MaintenancePage })));
const NotFoundPage = React.lazy(() => import('./pages/NotFoundPage').then(m => ({ default: m.NotFoundPage })));

// Lazy-load MaintenanceGuard
const MaintenanceGuard = React.lazy(() => import('./components/MaintenanceGuard').then(m => ({ default: m.MaintenanceGuard })));

// Loading fallback
const PageSpinner = () => (
  <div className="flex h-screen w-full items-center justify-center bg-gray-50">
    <div className="w-10 h-10 rounded-full border-4 border-emerald-500 border-t-transparent animate-spin" />
  </div>
);

// ============================================================
// ExternalRedirect — redirects app-only paths to APP subdomain
// ============================================================
function ExternalRedirect() {
  const location = useLocation();

  useEffect(() => {
    const target = `${APP_URL}${location.pathname}${location.search}${location.hash}`;
    window.location.replace(target);
  }, [location]);

  return (
    <div className="flex h-screen w-full items-center justify-center bg-gray-50">
      <div className="text-center">
        <div className="w-8 h-8 border-3 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <p className="text-gray-500 text-sm">Mengalihkan ke aplikasi MANDAAP...</p>
      </div>
    </div>
  );
}

// ============================================================
// ScrollToTop — scrolls to top on route change
// ============================================================
function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

// ============================================================
// App Component
// ============================================================
function AppRoutes() {
  return (
    <>
      <ScrollToTop />
      <Suspense fallback={<PageSpinner />}>
        <Routes>
          {/* ━━ Public Website Routes ━━ */}
          <Route path="/" element={
            <MaintenanceGuard><LandingPage /></MaintenanceGuard>
          } />
          <Route path="/news" element={
            <MaintenanceGuard><NewsPage /></MaintenanceGuard>
          } />
          <Route path="/news/:id" element={
            <MaintenanceGuard><NewsDetailPage /></MaintenanceGuard>
          } />
          <Route path="/gallery" element={
            <MaintenanceGuard><GalleryPage /></MaintenanceGuard>
          } />
          <Route path="/page/:slug" element={
            <MaintenanceGuard><DynamicPage /></MaintenanceGuard>
          } />
          <Route path="/ppdb" element={
            <MaintenanceGuard><PPDBInfoPage /></MaintenanceGuard>
          } />

          {/* ━━ Maintenance Page (direct access) ━━ */}
          <Route path="/maintenance" element={<MaintenancePage />} />

          {/* ━━ App-only paths — 301-style redirect to app.mandualotim.sch.id ━━ */}
          <Route path="/login" element={<ExternalRedirect />} />
          <Route path="/select-role" element={<ExternalRedirect />} />
          <Route path="/dashboard/*" element={<ExternalRedirect />} />
          <Route path="/portal-ortu" element={<ExternalRedirect />} />
          <Route path="/portal-ortu/*" element={<ExternalRedirect />} />
          <Route path="/attendance/*" element={<ExternalRedirect />} />
          <Route path="/update-data-siswa" element={<ExternalRedirect />} />
          <Route path="/alumni-public" element={<ExternalRedirect />} />
          <Route path="/ppdb/daftar/:jalurId" element={<ExternalRedirect />} />
          <Route path="/ppdb/daftar-ulang" element={<ExternalRedirect />} />
          <Route path="/ppdb/verifikasi" element={<ExternalRedirect />} />
          <Route path="/services/:slug" element={<ExternalRedirect />} />

          {/* ━━ 404 ━━ */}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>

      {/* Global UI components */}
      <FloatingActionButton />
      <ScrollToTopButton />
      <Toaster
        position="top-center"
        toastOptions={{
          className: 'text-sm',
          duration: 3000,
        }}
      />
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
