import { Suspense } from 'react';
import { Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Users, ClipboardList, Settings, ExternalLink, GraduationCap } from 'lucide-react';
import { lazyWithRetry } from '../../lib/lazyWithRetry';
import { ModuleHeaderChips } from '../../components/mobile/ModuleHeaderChips';

// Lazy loading views
const AlumniOverview = lazyWithRetry(() => import('./views/AlumniOverview').then(m => ({ default: m.AlumniOverview })));
const AlumniDirectory = lazyWithRetry(() => import('./views/AlumniDirectory').then(m => ({ default: m.AlumniDirectory })));
const TracerStudy = lazyWithRetry(() => import('./views/TracerStudy').then(m => ({ default: m.TracerStudy })));
const AlumniSettings = lazyWithRetry(() => import('./views/AlumniSettings').then(m => ({ default: m.AlumniSettings })));
const StudentDetailPage = lazyWithRetry(() => import('../students/StudentDetailPage'));

const TAB_CONFIG = [
  { id: 'overview', label: 'Overview', icon: <LayoutDashboard size={14} />, path: '' },
  { id: 'directory', label: 'Daftar Alumni', icon: <Users size={14} />, path: 'directory' },
  { id: 'tracer-study', label: 'Tracer Study', icon: <ClipboardList size={14} />, path: 'tracer-study' },
  { id: 'settings', label: 'Pengaturan', icon: <Settings size={14} />, path: 'settings' },
];

export const DashboardAlumniLayout = () => {
  const location = useLocation();
  const navigate = useNavigate();

  // Derive active tab from URL
  const segments = location.pathname.replace('/dashboard/alumni', '').split('/').filter(Boolean);
  const activeSegment = segments[0] || '';

  return (
    <div className="flex flex-col gap-4 md:gap-5 h-full">

      {/* ── Mobile Context Navigation (md:hidden) ── */}
      <div className="md:hidden">
        <ModuleHeaderChips
          title="Data Alumni"
          icon={<GraduationCap size={18} />}
          tabs={TAB_CONFIG.map(tab => ({ key: tab.path, label: tab.label, icon: tab.icon }))}
          activeKey={activeSegment}
          onSelect={(path) => navigate(path ? `/dashboard/alumni/${path}` : '/dashboard/alumni')}
          rightSlot={
            <button
              type="button"
              onClick={() => window.open('/alumni-public', '_blank')}
              className="flex items-center gap-1 min-h-[36px] text-xs font-semibold text-[#065F46] dark:text-[#A7F3D0] bg-[#D1FAE5] dark:bg-[#182921] px-2.5 py-1.5 rounded-xl"
            >
              <ExternalLink size={12} /> Publik
            </button>
          }
        />
      </div>

      {/* Content Area */}
      <div className="flex-1 min-h-0 relative">
        <Suspense fallback={
          <div className="flex items-center justify-center h-64">
            <div className="w-8 h-8 rounded-full border-4 border-primary border-t-transparent animate-spin" />
          </div>
        }>
          <Routes>
            <Route index element={<AlumniOverview />} />
            <Route path="directory" element={<AlumniDirectory />} />
            <Route path="profile/:id" element={<StudentDetailPage />} />
            <Route path="tracer-study" element={<TracerStudy />} />
            <Route path="settings" element={<AlumniSettings />} />
            <Route path="*" element={<Navigate to="" replace />} />
          </Routes>
        </Suspense>
      </div>
    </div>
  );
};
