import React, { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { Breadcrumbs } from '@mandaapp/ui/src/components/Breadcrumbs';
import { Settings, FileSpreadsheet, Download, BookOpen, Users } from 'lucide-react';
import { ModuleHeaderChips } from '../../components/mobile/ModuleHeaderChips';
import { StudentDataTab } from './tabs/StudentDataTab';
import { SettingsTab } from './tabs/SettingsTab';
import { InputGlobalTab } from './tabs/InputGlobalTab';
import { InputRombelTab } from './tabs/InputRombelTab';
import { ExportTab } from './tabs/ExportTab';

type TabKey = 'students' | 'settings' | 'global' | 'rombel' | 'export';

const TABS: { key: TabKey; label: string; icon: any; shortLabel: string }[] = [
  { key: 'students', label: 'Data Siswa Kelas XII', icon: Users, shortLabel: 'Data Siswa' },
  { key: 'settings', label: 'Pengaturan & Distribusi', icon: Settings, shortLabel: 'Pengaturan' },
  { key: 'global', label: 'Semester 1-2 (Global)', icon: BookOpen, shortLabel: 'Sem 1-2' },
  { key: 'rombel', label: 'Semester 3-5 & UM', icon: FileSpreadsheet, shortLabel: 'Per Rombel' },
  { key: 'export', label: 'Ekspor Leger & Ijazah', icon: Download, shortLabel: 'Ekspor' },
];

export const DashboardIjazah = () => {
  const { user } = useAuth();
  const isWaliKelasScope = user?.role === 'wali_kelas';
  const location = useLocation();
  const navigate = useNavigate();

  const visibleTabs = isWaliKelasScope ? TABS.filter(t => t.key !== 'settings') : TABS;

  // Derive active tab from URL path segment (like DashboardSettings pattern)
  const tabSegment = location.pathname.split('/').filter(Boolean).pop();
  const rawTab: TabKey = (['settings', 'global', 'rombel', 'export'].includes(tabSegment || ''))
    ? tabSegment as TabKey
    : 'students';
  const activeTab: TabKey = (isWaliKelasScope && rawTab === 'settings') ? 'students' : rawTab;

  useEffect(() => {
    if (isWaliKelasScope && rawTab === 'settings') {
      navigate('/dashboard/ijazah', { replace: true });
    }
  }, [isWaliKelasScope, rawTab, navigate]);

  const handleTabChange = (tab: TabKey) => {
    navigate(tab === 'students' ? '/dashboard/ijazah' : `/dashboard/ijazah/${tab}`);
  };

  return (
    <div className="flex flex-col gap-3 md:gap-4">
      {/* Mobile Header + Module Chips */}
      <div className="md:hidden">
        <ModuleHeaderChips
          title="Pengolahan Ijazah"
          subtitle="Kalkulasi nilai akhir & ekspor ijazah Kelas XII"
          tabs={visibleTabs.map(t => ({ key: t.key, label: t.shortLabel, icon: <t.icon size={13} /> }))}
          activeKey={activeTab}
          onSelect={(k) => handleTabChange(k as TabKey)}
        />
      </div>

      {/* Desktop Header */}
      <div className="hidden md:flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div>
          <Breadcrumbs items={[
            { label: 'Dashboard', href: '/dashboard' },
            { label: 'Pengolahan Ijazah' },
          ]} />
          <h1 className="text-xl font-bold bg-gradient-to-r from-[#059669] to-teal-600 dark:from-emerald-400 dark:to-teal-400 bg-clip-text text-transparent mt-1">
            Pengolahan Nilai Ijazah Kelas XII
          </h1>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            Sistem kalkulasi dan ekspor otomatis untuk nilai akhir dan ijazah.
          </p>
        </div>
      </div>

      {/* Main Container */}
      <div className="bg-white dark:bg-[#121D18] rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] overflow-hidden shadow-sm">
        


        {/* Tab Content Area */}
        <div className="p-4 sm:p-5 min-h-[500px]">
          {activeTab === 'students' && <StudentDataTab />}
          {activeTab === 'settings' && !isWaliKelasScope && <SettingsTab />}
          {activeTab === 'global' && <InputGlobalTab />}
          {activeTab === 'rombel' && <InputRombelTab />}
          {activeTab === 'export' && <ExportTab />}
        </div>
        
      </div>
    </div>
  );
};
