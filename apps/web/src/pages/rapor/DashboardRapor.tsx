import { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Breadcrumbs } from '@mandaapp/ui/src/components/Breadcrumbs';
import { BookOpen, Settings, FileSpreadsheet, Loader2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useAcademicPeriod } from '../../contexts/AcademicPeriodContext';
import { ArchiveModeBanner } from '../../components/ArchiveModeBanner';
import { useMyEmployee } from '../../hooks/api/useEmployeeProfile';
import { apiClient } from '../../lib/api';
import { InputNilaiTab } from './tabs/InputNilaiTab';
import { TujuanPembelajaranTab } from './tabs/TujuanPembelajaranTab';
import { KonfigurasiTab } from './tabs/KonfigurasiTab';

type TabKey = 'input-nilai' | 'tp' | 'config';

export const DashboardRapor = () => {
  const { user } = useAuth();
  const {
    periods: globalPeriods,
    systemActivePeriod,
    viewingPeriod,
    isSemesterLocked,
    resetToSystemActive,
  } = useAcademicPeriod();
  const location = useLocation();
  const navigate = useNavigate();
  const role = user?.role || '';
  const isAdmin = role === 'admin';

  const { data: myEmployee, isLoading: empLoading } = useMyEmployee();
  const employeeId = myEmployee?.id || '';

  const tabSegment = location.pathname.split('/').filter(Boolean).pop();
  const activeTab: TabKey = (['tp', 'config'].includes(tabSegment || ''))
    ? tabSegment as TabKey
    : 'input-nilai';

  const handleTabChange = (tab: TabKey) => {
    navigate(tab === 'input-nilai' ? '/dashboard/rapor' : `/dashboard/rapor/${tab}`);
  };

  // State
  const [academicYearId, setAcademicYearId] = useState('');
  const [semester, setSemester] = useState('ganjil');
  const [academicYears, setAcademicYears] = useState<any[]>([]);
  const [subjectId, setSubjectId] = useState('');
  const [classId, setClassId] = useState('');
  const [loadingAssignments, setLoadingAssignments] = useState(false);

  // Data
  const [assignments, setAssignments] = useState<any[]>([]);
  const [mySubjects, setMySubjects] = useState<any[]>([]);
  const [filteredClasses, setFilteredClasses] = useState<any[]>([]);
  const [allClasses, setAllClasses] = useState<any[]>([]);
  const [allSubjects, setAllSubjects] = useState<any[]>([]);

  // Load academic periods (Single Source of Truth)
  useEffect(() => {
    if (globalPeriods.length > 0) {
      setAcademicYears(globalPeriods);
      return;
    }
    apiClient<{ items?: any[]; activePeriod?: any }>('/academic-periods').then(res => {
      const list = Array.isArray(res?.items) ? res.items : [];
      setAcademicYears(list);
      const activeSem = res?.activePeriod?.semester === 'genap' ? 'genap' : 'ganjil';
      const activeYear = list.find((a: any) => a.id === res?.activePeriod?.academicYearId) || list.find((a: any) => a.isActive) || list[0];
      setSemester(prev => prev || activeSem);
      if (activeYear) setAcademicYearId(prev => prev || activeYear.id);
    }).catch(() => {});
  }, [globalPeriods]);

  // Follow global Header Period Switcher selection automatically
  useEffect(() => {
    if (!viewingPeriod?.academicYearId) return;
    setAcademicYearId(viewingPeriod.academicYearId);
    setSemester(viewingPeriod.semester);
  }, [viewingPeriod?.academicYearId, viewingPeriod?.semester]);

  // Load teaching assignments (guru) or all data (admin)
  useEffect(() => {
    if (isAdmin) {
      const clsParams = new URLSearchParams();
      if (academicYearId) clsParams.set('academicYearId', academicYearId);
      if (semester) clsParams.set('semester', semester);
      const clsQs = clsParams.toString() ? `?${clsParams.toString()}` : '';
      Promise.all([
        apiClient<any[]>(`/classes${clsQs}`),
        apiClient<any[]>('/kbm/subjects?active=true'),
      ]).then(([cls, subj]) => {
        setAllClasses(cls.sort((a: any, b: any) => a.name.localeCompare(b.name)));
        setAllSubjects(subj.sort((a: any, b: any) => a.nama.localeCompare(b.nama)));
      }).catch(() => {});
      return;
    }

    // Guru: wait for employeeId & academicYearId
    if (!employeeId || !academicYearId) return;

    setLoadingAssignments(true);
    apiClient<any>(`/rapor/my-assignments?employeeId=${employeeId}&semester=${semester}&academicYearId=${academicYearId}`)
      .then(data => {
        const asgn = data.assignments || [];
        const subjs = data.subjects || [];
        setAssignments(asgn);
        setMySubjects(subjs);
        if (subjs.length === 1) {
          setSubjectId(subjs[0].id);
        } else {
          setSubjectId(prev => (subjs.some((s: any) => s.id === prev) ? prev : ''));
        }
        setClassId('');
      })
      .catch((err) => {
        console.error('[Rapor] Failed to load assignments:', err);
      })
      .finally(() => setLoadingAssignments(false));
  }, [employeeId, semester, academicYearId, isAdmin]);

  // When subject changes → filter classes
  useEffect(() => {
    if (isAdmin) {
      setFilteredClasses(allClasses);
      return;
    }
    if (!subjectId || assignments.length === 0) {
      setFilteredClasses([]);
      return;
    }
    const classIdsForSubject = new Set(
      assignments.filter(a => a.subjectId === subjectId).map(a => a.classId)
    );
    const classes: any[] = [];
    const seen = new Set<string>();
    for (const a of assignments) {
      if (classIdsForSubject.has(a.classId) && !seen.has(a.classId)) {
        seen.add(a.classId);
        classes.push({ id: a.classId, name: a.className });
      }
    }
    classes.sort((a, b) => a.name.localeCompare(b.name));
    setFilteredClasses(classes);
    if (classId && !classIdsForSubject.has(classId)) {
      setClassId('');
    }
  }, [subjectId, assignments, isAdmin, allClasses]);

  const selectedYearObj = academicYears.find((a: any) => a.id === academicYearId);
  const isSelectedDifferentFromSystemActive = Boolean(
    systemActivePeriod?.academicYearId &&
      academicYearId &&
      (academicYearId !== systemActivePeriod.academicYearId ||
        semester !== systemActivePeriod.semester)
  );
  const isSelectedLocked = isSemesterLocked(academicYearId, semester);
  const isReadOnlyArchive = isSelectedDifferentFromSystemActive || isSelectedLocked;

  const subjectOptions = isAdmin ? allSubjects : mySubjects;
  const classOptions = isAdmin ? allClasses : filteredClasses;
  const selectedSubjectName = subjectOptions.find(s => s.id === subjectId)?.nama || '';

  const tabs: { key: TabKey; icon: React.ReactNode; label: string; shortLabel: string }[] = [
    { key: 'input-nilai', icon: <FileSpreadsheet size={15} />, label: 'Input Nilai Sumatif', shortLabel: 'Input Nilai' },
    { key: 'tp', icon: <BookOpen size={15} />, label: 'Tujuan Pembelajaran (TP)', shortLabel: 'Tujuan (TP)' },
    { key: 'config', icon: <Settings size={15} />, label: 'Konfigurasi Bobot', shortLabel: 'Bobot' },
  ];

  return (
    <div className="flex flex-col gap-3 md:gap-4">
      <div className="hidden md:block">
        <Breadcrumbs items={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'e-Nilai' }]} />
      </div>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg md:text-xl font-bold bg-gradient-to-r from-emerald-600 to-teal-600 dark:from-emerald-400 dark:to-teal-400 bg-clip-text text-transparent">
            e-Nilai
          </h1>
          <p className="text-[11px] md:text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            Input Nilai Sumatif Kurikulum Merdeka — KMA 450/2024
          </p>
        </div>

        {/* Selectors: TA → Semester → Mapel → Kelas */}
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
          {/* Tahun Ajaran */}
          <select
            value={academicYearId}
            onChange={e => setAcademicYearId(e.target.value)}
            className="min-h-[44px] md:min-h-0 px-3 py-2 md:py-1.5 text-base md:text-xs rounded-xl md:rounded-lg border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] text-gray-700 dark:text-gray-200 focus:ring-2 focus:ring-[#059669]/30"
          >
            <option value="">Tahun Ajaran</option>
            {academicYears.map((ay: any) => (
              <option key={ay.id} value={ay.id}>
                {ay.tahunAjaran} {ay.isActive ? '(Aktif)' : ''}
              </option>
            ))}
          </select>

          {/* Semester */}
          <select
            value={semester}
            onChange={e => setSemester(e.target.value)}
            className="min-h-[44px] md:min-h-0 px-3 py-2 md:py-1.5 text-base md:text-xs rounded-xl md:rounded-lg border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] text-gray-700 dark:text-gray-200 focus:ring-2 focus:ring-[#059669]/30"
          >
            <option value="ganjil">Ganjil</option>
            <option value="genap">Genap</option>
          </select>

          {/* Mata Pelajaran */}
          {loadingAssignments ? (
            <div className="flex items-center gap-1.5 px-3 py-2 text-xs text-gray-400">
              <Loader2 size={12} className="animate-spin" /> Memuat mapel...
            </div>
          ) : !isAdmin && mySubjects.length === 1 ? (
            // Hanya 1 mapel: tampil sebagai label, otomatis terpilih
            <div className="min-h-[44px] md:min-h-0 flex items-center px-3 py-2 md:py-1.5 text-xs font-semibold rounded-xl md:rounded-lg border border-[#D1FAE5] dark:border-emerald-800/60 bg-[#D1FAE5]/60 dark:bg-emerald-950/30 text-[#065F46] dark:text-emerald-300">
              {mySubjects[0].kode ? `${mySubjects[0].kode} — ` : ''}{mySubjects[0].nama}
            </div>
          ) : (
            // Multiple mapel atau admin: tampil dropdown
            <select
              value={subjectId}
              onChange={e => { setSubjectId(e.target.value); setClassId(''); }}
              className="min-h-[44px] md:min-h-0 px-3 py-2 md:py-1.5 text-base md:text-xs rounded-xl md:rounded-lg border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] text-gray-700 dark:text-gray-200 focus:ring-2 focus:ring-[#059669]/30"
            >
              <option value="">Pilih Mata Pelajaran</option>
              {subjectOptions.map((s: any) => (
                <option key={s.id} value={s.id}>{s.kode ? `${s.kode} — ` : ''}{s.nama}</option>
              ))}
            </select>
          )}

          {/* Kelas */}
          <select
            value={classId}
            onChange={e => setClassId(e.target.value)}
            disabled={!subjectId && !isAdmin}
            className="min-h-[44px] md:min-h-0 px-3 py-2 md:py-1.5 text-base md:text-xs rounded-xl md:rounded-lg border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] text-gray-700 dark:text-gray-200 focus:ring-2 focus:ring-[#059669]/30 disabled:opacity-50"
          >
            <option value="">{!subjectId && !isAdmin ? 'Pilih Mapel dulu' : 'Pilih Kelas'}</option>
            {classOptions.map((c: any) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Tab Container */}
      <div className="bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-2xl overflow-hidden shadow-sm">
        {isReadOnlyArchive && academicYearId && (
          <div className="p-3 md:px-4 md:pt-3 pb-0">
            <ArchiveModeBanner
              isArchiveView={isSelectedDifferentFromSystemActive}
              isLocked={isSelectedLocked}
              tahunAjaran={selectedYearObj?.tahunAjaran}
              semesterLabel={semester === 'genap' ? 'Genap' : 'Ganjil'}
              onResetToActive={() => {
                resetToSystemActive();
                if (systemActivePeriod?.academicYearId) {
                  setAcademicYearId(systemActivePeriod.academicYearId);
                  setSemester(systemActivePeriod.semester);
                }
              }}
            />
          </div>
        )}
        <div className="p-2 sm:px-3 sm:pt-3 sm:pb-1 border-b border-[#EDF2EF] dark:border-[#1E2E26] sm:border-b-0">
          <div className="grid grid-cols-3 sm:inline-flex gap-1 p-1 bg-gray-100/80 dark:bg-[#0d1612] sm:bg-transparent sm:dark:bg-transparent rounded-xl w-full sm:w-auto">
            {tabs.map(tab => (
              <button
                key={tab.key}
                onClick={() => handleTabChange(tab.key)}
                className={`min-h-[38px] flex items-center justify-center gap-1.5 px-2 sm:px-3.5 py-2 text-[11px] sm:text-xs font-semibold rounded-lg sm:rounded-full whitespace-nowrap transition-colors ${
                  activeTab === tab.key
                    ? 'bg-white sm:bg-[#D1FAE5] dark:bg-[#1f332a] sm:dark:bg-emerald-950/60 text-[#065F46] dark:text-emerald-300 shadow-xs sm:shadow-none'
                    : 'text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-[#182921]'
                }`}
              >
                {tab.icon}
                <span className="sm:hidden">{tab.shortLabel}</span>
                <span className="hidden sm:inline">{tab.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="p-3 md:p-4 min-h-[400px]">
          {activeTab === 'input-nilai' && (
            <InputNilaiTab
              academicYearId={academicYearId}
              semester={semester}
              classId={classId}
              subjectId={subjectId}
              subjectList={subjectOptions}
              classList={classOptions}
              onOpenConfig={() => handleTabChange('config')}
              readOnly={isReadOnlyArchive}
            />
          )}
          {activeTab === 'tp' && (
            <TujuanPembelajaranTab
              academicYearId={academicYearId}
              semester={semester}
              subjectId={subjectId}
              classId={classId}
              subjectList={subjectOptions}
              classList={classOptions}
              readOnly={isReadOnlyArchive}
            />
          )}
          {activeTab === 'config' && (
            <KonfigurasiTab
              academicYearId={academicYearId}
              semester={semester}
              classId={classId}
              subjectId={subjectId}
              readOnly={isReadOnlyArchive}
            />
          )}
        </div>
      </div>
    </div>
  );
};
