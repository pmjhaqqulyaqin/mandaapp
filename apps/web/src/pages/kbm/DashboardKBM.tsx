import { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Breadcrumbs } from '@mandaapp/ui/src/components/Breadcrumbs';
import { ArrowLeft, BarChart3, BookOpen, Calendar, Settings, Users } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { apiClient } from '../../lib/api';
import { SemesterSelector } from './components/SemesterSelector';
import { KBMDashboardTab } from './tabs/KBMDashboardTab';
import { DistribusiJamTab } from './tabs/DistribusiJamTab';
import { TugasTambahanTab } from './tabs/TugasTambahanTab';
import { KBMSettingsTab } from './tabs/KBMSettingsTab';
import { JadwalTab } from './tabs/JadwalTab';

type TabKey = 'dashboard' | 'distribusi' | 'tugas' | 'jadwal' | 'settings';

export const DashboardKBM = () => {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const role = user?.role || '';
  const isAdmin = role === 'admin';
  const isLeadership = ['kepala_madrasah', 'wakil_kepala'].includes(role);
  const canEdit = isAdmin || isLeadership || role === 'kepala_tu' || role === 'pegawai_tu';

  // Derive active tab from URL path segment (like DashboardSettings pattern)
  const tabSegment = location.pathname.split('/').filter(Boolean).pop();
  const activeTab: TabKey = (['distribusi', 'tugas', 'jadwal', 'settings'].includes(tabSegment || ''))
    ? tabSegment as TabKey
    : 'dashboard';

  const handleTabChange = (tab: TabKey) => {
    navigate(tab === 'dashboard' ? '/dashboard/kbm' : `/dashboard/kbm/${tab}`);
  };

  const [academicYearId, setAcademicYearId] = useState('');
  const [semester, setSemester] = useState('genap');
  const [academicYears, setAcademicYears] = useState<any[]>([]);
  const [semesterLabel, setSemesterLabel] = useState('');

  // Load academic years
  useEffect(() => {
    apiClient<any[]>('/nis/academic-years').then(data => {
      setAcademicYears(data);
      const active = data.find((a: any) => a.isActive);
      if (active) {
        setAcademicYearId(active.id);
        setSemesterLabel(`${semester === 'ganjil' ? 'Ganjil' : 'Genap'} ${active.tahunAjaran}`);
      }
    }).catch(() => {});
  }, []);

  const handleSemesterChange = (ayId: string, sem: string) => {
    setAcademicYearId(ayId);
    setSemester(sem);
    const ay = academicYears.find(a => a.id === ayId);
    setSemesterLabel(`${sem === 'ganjil' ? 'Ganjil' : 'Genap'} ${ay?.tahunAjaran || ''}`);
  };

  const tabs: { key: TabKey; icon: React.ReactNode; label: string }[] = [
    { key: 'dashboard', icon: <BarChart3 size={15} />, label: 'Dashboard' },
    { key: 'distribusi', icon: <BookOpen size={15} />, label: 'Distribusi Jam' },
    { key: 'tugas', icon: <Users size={15} />, label: 'Tugas Tambahan' },
    { key: 'jadwal', icon: <Calendar size={15} />, label: 'Jadwal' },
    ...(canEdit ? [{ key: 'settings' as TabKey, icon: <Settings size={15} />, label: 'Pengaturan' }] : []),
  ];

  return (
    <div className="flex flex-col gap-3 md:gap-4">
      <div className="hidden md:block">
        <Breadcrumbs items={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Pembagian Tugas KBM' }]} />
      </div>

      {/* Mobile Pocket Hero Header + Scrollable Pill Tabs (Alt B) */}
      <div className="md:hidden space-y-2.5">
        <div className="rounded-3xl bg-gradient-to-br from-[#065F46] via-[#059669] to-[#0D9488] p-4 text-white shadow-md shadow-emerald-900/15">
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                aria-label="Kembali ke dashboard"
                className="w-10 h-10 rounded-xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center shrink-0 active:scale-95 transition-transform"
              >
                <ArrowLeft size={18} />
              </button>
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-100/85">
                  Pembagian Tugas KBM
                </p>
                <h1 className="text-base font-extrabold leading-tight truncate mt-0.5">
                  {semesterLabel || 'Memuat periode...'}
                </h1>
              </div>
            </div>
            <SemesterSelector
              academicYears={academicYears}
              academicYearId={academicYearId}
              semester={semester}
              onChange={handleSemesterChange}
              variant="pocket"
            />
          </div>
        </div>

        {/* Horizontally Scrollable Pill Tabs with Touch Target >= 42px */}
        <div className="relative">
          <div
            className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar py-0.5 pr-4"
            role="tablist"
            aria-label="Navigasi modul KBM"
          >
            {tabs.map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => handleTabChange(tab.key)}
                  className={`shrink-0 min-h-[42px] px-3.5 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 border transition-all active:scale-95 whitespace-nowrap ${
                    isActive
                      ? 'bg-[#D1FAE5] dark:bg-emerald-950/70 text-[#065F46] dark:text-emerald-300 border-emerald-500/40 shadow-sm'
                      : 'bg-white dark:bg-[#121D18] text-text-secondary dark:text-text-darkSecondary border-[#DCE5E0] dark:border-[#273B31]'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Desktop Header */}
      <div className="hidden md:flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg md:text-xl font-bold bg-gradient-to-r from-[#059669] to-teal-600 dark:from-emerald-400 dark:to-teal-400 bg-clip-text text-transparent">
            Pembagian Tugas KBM
          </h1>
          <p className="text-xs text-text-secondary dark:text-text-darkSecondary mt-0.5">
            Manajemen Distribusi Jam Mengajar &amp; Tugas Tambahan Guru{semesterLabel ? ` • ${semesterLabel}` : ''}
          </p>
        </div>
        <SemesterSelector
          academicYears={academicYears}
          academicYearId={academicYearId}
          semester={semester}
          onChange={handleSemesterChange}
          variant="desktop"
        />
      </div>

      <div className="bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-2xl md:rounded-2xl overflow-hidden shadow-sm">
        {/* Desktop Pill Tabs inside Card Header */}
        <div className="hidden md:flex items-center gap-1.5 px-4 py-2.5 border-b border-[#DCE5E0]/70 dark:border-[#273B31] bg-[#F8FAF9] dark:bg-[#15221D]" role="tablist">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleTabChange(tab.key)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all ${
                  isActive
                    ? 'bg-[#D1FAE5] dark:bg-emerald-950/70 text-[#065F46] dark:text-emerald-300 shadow-sm'
                    : 'text-text-secondary dark:text-text-darkSecondary hover:bg-[#EAF4EF] dark:hover:bg-[#182921]'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="p-3 md:p-4 bg-white dark:bg-[#121D18] min-h-[400px]">
          {activeTab === 'dashboard' && (
            <KBMDashboardTab
              academicYearId={academicYearId}
              semester={semester}
              semesterLabel={semesterLabel}
              onNavigate={handleTabChange}
            />
          )}
          {activeTab === 'distribusi' && (
            <DistribusiJamTab
              academicYearId={academicYearId}
              semester={semester}
              canEdit={canEdit}
            />
          )}
          {activeTab === 'tugas' && (
            <TugasTambahanTab
              academicYearId={academicYearId}
              semester={semester}
              canEdit={canEdit}
            />
          )}
          {activeTab === 'jadwal' && (
            <JadwalTab
              academicYearId={academicYearId}
              semester={semester}
              canEdit={canEdit}
            />
          )}
          {activeTab === 'settings' && canEdit && (
            <KBMSettingsTab
              academicYearId={academicYearId}
              semester={semester}
              academicYears={academicYears}
            />
          )}
        </div>
      </div>
    </div>
  );
};
