import React from 'react';
import { NavLink, Route, Routes } from 'react-router-dom';
import {
  LayoutDashboard, Users, NotebookPen, Sparkles, GraduationCap,
  Trophy, FileSpreadsheet, Settings as SettingsIcon,
} from 'lucide-react';
import { GuruWaliProvider, useGuruWali } from './GuruWaliContext';
import { ArchiveModeBanner } from '../../components/ArchiveModeBanner';
import { GuruWaliDashboardPage } from './GuruWaliDashboardPage';
import { MuridDampinganPage } from './MuridDampinganPage';
import { JurnalPendampinganPage } from './JurnalPendampinganPage';
import { PerkembanganPdpPage } from './PerkembanganPdpPage';
import { StudiLanjutPage } from './StudiLanjutPage';
import { PortofolioLaporanPage } from './PortofolioLaporanPage';
import { PenetapanMappingPage } from './PenetapanMappingPage';

const GuruWaliInner: React.FC = () => {
  const { access } = useGuruWali();

  const navItems = [
    { path: '/dashboard/guru-wali', label: 'Dashboard', exact: true, icon: LayoutDashboard },
    { path: '/dashboard/guru-wali/murid', label: 'Murid Dampingan', icon: Users },
    { path: '/dashboard/guru-wali/jurnal', label: 'Jurnal', icon: NotebookPen },
    { path: '/dashboard/guru-wali/perkembangan', label: 'PDP & Monitoring', icon: Sparkles },
    { path: '/dashboard/guru-wali/studi-lanjut', label: 'Studi Lanjut', icon: GraduationCap },
    { path: '/dashboard/guru-wali/portofolio', label: 'Portofolio', icon: Trophy },
    { path: '/dashboard/guru-wali/laporan', label: 'Laporan', icon: FileSpreadsheet },
    ...(access?.canManagePenugasan
      ? [{ path: '/dashboard/guru-wali/pengaturan', label: 'Mapping', icon: SettingsIcon }]
      : []),
  ];

  return (
    <div className="max-w-7xl mx-auto space-y-4">
      <ArchiveModeBanner />
      {/* Compact Horizontal Subnav for Mobile & Quick Jump */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 lg:hidden">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.exact}
              className={({ isActive }) =>
                `px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-all ${
                  isActive
                    ? 'bg-teal-700 text-white shadow-xs'
                    : 'bg-white dark:bg-[#111] text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-[#262626]'
                }`
              }
            >
              <Icon size={13} /> {item.label}
            </NavLink>
          );
        })}
      </div>

      <Routes>
        <Route index element={<GuruWaliDashboardPage />} />
        <Route path="murid" element={<MuridDampinganPage />} />
        <Route path="jurnal" element={<JurnalPendampinganPage />} />
        <Route path="perkembangan" element={<PerkembanganPdpPage />} />
        <Route path="studi-lanjut" element={<StudiLanjutPage />} />
        <Route path="portofolio" element={<PortofolioLaporanPage mode="portofolio" />} />
        <Route path="laporan" element={<PortofolioLaporanPage mode="laporan" />} />
        <Route path="pengaturan" element={<PenetapanMappingPage />} />
      </Routes>
    </div>
  );
};

export const GuruWaliModulePage: React.FC = () => (
  <GuruWaliProvider>
    <GuruWaliInner />
  </GuruWaliProvider>
);
