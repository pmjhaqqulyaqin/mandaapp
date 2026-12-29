import React, { useState, useEffect, useRef, useMemo } from 'react';
import { apiClient, API_BASE_URL } from '../../../lib/api';
import { useAcademicPeriod } from '../../../contexts/AcademicPeriodContext';
import { toast } from 'sonner';
import { Save, Plus, Trash2, Edit2, Check, X, Loader2, Settings, Download, Upload, Map as MapIcon, Database, Search, Globe, CheckCircle2, AlertCircle } from 'lucide-react';
import { ConfirmSheet } from '../../../components/mobile/ConfirmSheet';
import { ResponsiveDataView } from '../../../components/mobile/ResponsiveDataView';

interface Subject {
  id?: string;
  name: string;
  nama?: string;
  shortName?: string | null;
  group: string;
  kelompok?: string;
  orderNum: number;
}

interface Mapping {
  id?: string;
  subjectId: string;
  classIds: string[];
  sem1: boolean;
  sem2: boolean;
  sem3: boolean;
  sem4: boolean;
  sem5: boolean;
  um: boolean;
}

interface ClassData {
  id: string;
  name: string;
}

const GROUPS = [
  'Kelompok A',
  'Kelompok B',
  'Muatan Lokal',
  'Mapel Pilihan',
];

const SEMESTER_OPTIONS = [
  { key: 'sem1', short: 'S1', label: 'Semester 1' },
  { key: 'sem2', short: 'S2', label: 'Semester 2' },
  { key: 'sem3', short: 'S3', label: 'Semester 3' },
  { key: 'sem4', short: 'S4', label: 'Semester 4' },
  { key: 'sem5', short: 'S5', label: 'Semester 5' },
  { key: 'um', short: 'UM', label: 'Ujian Madrasah' },
] as const;

type SemesterKey = (typeof SEMESTER_OPTIONS)[number]['key'];

function buildMappingSummary(subj: Subject, mappings: Mapping[], classes: ClassData[]) {
  const subjectName = subj.name || subj.nama || '-';
  const subjectGroup = subj.group || subj.kelompok || '-';
  const map = mappings.find((m) => m.subjectId === subj.id);
  const isGlobal = !map || !map.classIds || map.classIds.length === 0;
  const classNames = isGlobal
    ? []
    : map.classIds.map((cid) => classes.find((c) => c.id === cid)?.name || cid);
  const activeSems = SEMESTER_OPTIONS.filter((s) => Boolean(map?.[s.key])).map((s) => s.short);
  const isMapped = activeSems.length > 0;
  const isFullGlobal = isGlobal && activeSems.length === SEMESTER_OPTIONS.length;

  return {
    subjectName,
    subjectGroup,
    map,
    isGlobal,
    classNames,
    activeSems,
    isMapped,
    isFullGlobal,
  };
}

export const SettingsTab = () => {
  const { viewingPeriod } = useAcademicPeriod();
  const [reportWeight, setReportWeight] = useState(60);
  const [examWeight, setExamWeight] = useState(40);
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [loading, setLoading] = useState(true);

  const [activeTab, setActiveTab] = useState<'master' | 'mapping'>('master');

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [mappings, setMappings] = useState<Mapping[]>([]);
  const [classes, setClasses] = useState<ClassData[]>([]);

  // Master Edit State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Subject | null>(null);

  // Mapping Edit State
  const [mappingEditId, setMappingEditId] = useState<string | null>(null);
  const [mappingForm, setMappingForm] = useState<Mapping | null>(null);
  const [savingMapping, setSavingMapping] = useState(false);
  const [settingGlobalId, setSettingGlobalId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [mappingFilter, setMappingFilter] = useState<'all' | 'unmapped' | 'mapped'>('all');

  const [isUploadingSubjects, setIsUploadingSubjects] = useState(false);
  const [isDownloadingTemplate, setIsDownloadingTemplate] = useState(false);
  const [deleteSubjectId, setDeleteSubjectId] = useState<string | null>(null);
  const [deletingSubject, setDeletingSubject] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { fetchData(); }, [viewingPeriod?.academicYearId]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const settingsResult = await apiClient<any>('/ijazah/settings').catch(() => null);
      if (settingsResult) {
        setReportWeight(settingsResult.reportWeight || 60);
        setExamWeight(settingsResult.examWeight || 40);
      }
      const clsQs = viewingPeriod?.academicYearId ? `?academicYearId=${encodeURIComponent(viewingPeriod.academicYearId)}` : '';
      const [classesRes, subjectsRes, mappingsRes] = await Promise.all([
        apiClient<ClassData[]>(`/ijazah/classes${clsQs}`).catch(() => []),
        apiClient<Subject[]>('/ijazah/subjects').catch(() => []),
        apiClient<Mapping[]>('/ijazah/mappings').catch(() => [])
      ]);
      
      setClasses(classesRes);
      setSubjects(subjectsRes);
      setMappings(mappingsRes);
    } catch (err) {
      toast.error('Gagal memuat data');
    } finally {
      setLoading(false);
    }
  };

  const reloadMapelData = async () => {
    try {
      const [subjectsRes, mappingsRes] = await Promise.all([
        apiClient<Subject[]>('/ijazah/subjects').catch(() => []),
        apiClient<Mapping[]>('/ijazah/mappings').catch(() => [])
      ]);
      setSubjects(subjectsRes);
      setMappings(mappingsRes);
    } catch {}
  };

  const saveSettings = async () => {
    if (reportWeight + examWeight !== 100) return toast.error('Total persentase bobot harus 100%');
    setIsSavingSettings(true);
    try {
      await apiClient('/ijazah/settings', { method: 'POST', data: { reportWeight, examWeight } });
      toast.success('Pengaturan bobot berhasil disimpan');
    } catch { toast.error('Gagal menyimpan bobot'); }
    finally { setIsSavingSettings(false); }
  };

  // --- MASTER MAPEL ACTIONS ---
  const handleAddSubject = () => {
    const newSubj: Subject = {
      id: `new-${Date.now()}`, name: '', group: 'Kelompok A',
      orderNum: subjects.length > 0 ? Math.max(...subjects.map(s => s.orderNum || 0)) + 1 : 1
    };
    setSubjects([...subjects, newSubj]);
    setEditingId(newSubj.id!);
    setEditForm(newSubj);
  };

  const handleSaveSubject = async () => {
    if (!editForm || !editForm.name) return toast.error('Nama mata pelajaran wajib diisi');
    try {
      const payload = { ...editForm };
      if (payload.id?.startsWith('new-')) delete payload.id;
      await apiClient('/ijazah/subjects', { method: 'POST', data: payload });
      toast.success('Mata pelajaran disimpan');
      setEditingId(null);
      reloadMapelData();
    } catch { toast.error('Gagal menyimpan mata pelajaran'); }
  };

  const handleDeleteSubject = (id: string) => {
    if (id.startsWith('new-')) { setSubjects(subjects.filter(s => s.id !== id)); return; }
    setDeleteSubjectId(id);
  };

  const confirmDeleteSubject = async () => {
    if (!deleteSubjectId) return;
    setDeletingSubject(true);
    try {
      await apiClient(`/ijazah/subjects/${deleteSubjectId}`, { method: 'DELETE' });
      toast.success('Mata pelajaran dihapus');
      setDeleteSubjectId(null);
      reloadMapelData();
    } catch {
      toast.error('Gagal menghapus mata pelajaran');
    } finally {
      setDeletingSubject(false);
    }
  };

  const handleUpdateShortName = async (id: string, shortName: string) => {
    if (id.startsWith('new-')) {
      setSubjects(subjects.map(s => s.id === id ? { ...s, shortName } : s));
      return;
    }
    try {
      await apiClient(`/ijazah/subjects/${id}/short-name`, { method: 'PATCH', data: { shortName } });
      toast.success('Singkatan berhasil disimpan');
      reloadMapelData();
    } catch { toast.error('Gagal menyimpan singkatan'); }
  };

  const handleDownloadTemplate = async () => {
    setIsDownloadingTemplate(true);
    try {
      const response = await fetch(`${API_BASE_URL}/ijazah/subjects/template`, { credentials: 'include' });
      if (!response.ok) throw new Error('Download failed');
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'Template_Master_Mapel.xlsx';
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      a.remove();
    } catch { toast.error('Gagal mengunduh template'); }
    finally { setIsDownloadingTemplate(false); }
  };

  const handleUploadSubjects = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('file', file);
    setIsUploadingSubjects(true);
    try {
      await apiClient('/ijazah/subjects/upload', { method: 'POST', data: formData, isFormData: true });
      toast.success('Mata pelajaran berhasil diimpor');
      reloadMapelData();
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Gagal mengimpor mata pelajaran');
    } finally {
      setIsUploadingSubjects(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // --- MAPPING ACTIONS ---
  const handleEditMapping = (subjectId: string) => {
    const existing = mappings.find(m => m.subjectId === subjectId);
    if (existing) {
      setMappingForm(existing);
    } else {
      setMappingForm({
        subjectId,
        classIds: [],
        sem1: false, sem2: false, sem3: false, sem4: false, sem5: false, um: false
      });
    }
    setMappingEditId(subjectId);
  };

  const handleSaveMapping = async () => {
    if (!mappingForm) return;
    setSavingMapping(true);
    try {
      await apiClient('/ijazah/mappings', { method: 'POST', data: mappingForm });
      toast.success('Pemetaan mapel berhasil disimpan');
      setMappingEditId(null);
      reloadMapelData();
    } catch { toast.error('Gagal menyimpan pemetaan'); }
    finally { setSavingMapping(false); }
  };

  const setGlobalMapping = async (subjectId: string) => {
    setSettingGlobalId(subjectId);
    try {
      const payload = {
        subjectId, classIds: [],
        sem1: true, sem2: true, sem3: true, sem4: true, sem5: true, um: true
      };
      await apiClient('/ijazah/mappings', { method: 'POST', data: payload });
      toast.success('Diset Global ke Semua Semester');
      reloadMapelData();
    } catch { toast.error('Gagal menset global'); }
    finally { setSettingGlobalId(null); }
  };

  const subjectSummaries = useMemo(() => {
    return subjects.map((subj) => ({
      subj,
      ...buildMappingSummary(subj, mappings, classes),
    }));
  }, [subjects, mappings, classes]);

  const mappedCount = useMemo(
    () => subjectSummaries.filter((item) => item.isMapped).length,
    [subjectSummaries]
  );
  const unmappedCount = subjectSummaries.length - mappedCount;

  const filteredSummaries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return subjectSummaries.filter((item) => {
      if (mappingFilter === 'mapped' && !item.isMapped) return false;
      if (mappingFilter === 'unmapped' && item.isMapped) return false;
      if (!q) return true;
      return (
        item.subjectName.toLowerCase().includes(q) ||
        item.subjectGroup.toLowerCase().includes(q)
      );
    });
  }, [subjectSummaries, searchQuery, mappingFilter]);

  const editingSubjectMeta = useMemo(() => {
    if (!mappingEditId) return null;
    const found = subjects.find((s) => s.id === mappingEditId);
    if (!found) return null;
    return {
      name: found.name || found.nama || 'Mata Pelajaran',
      group: found.group || found.kelompok || '-',
    };
  }, [mappingEditId, subjects]);

  const allSemestersChecked = useMemo(() => {
    if (!mappingForm) return false;
    return SEMESTER_OPTIONS.every((sem) => Boolean(mappingForm[sem.key]));
  }, [mappingForm]);

  const toggleAllSemesters = (checked: boolean) => {
    if (!mappingForm) return;
    const next = { ...mappingForm };
    SEMESTER_OPTIONS.forEach((sem) => {
      next[sem.key] = checked;
    });
    setMappingForm(next);
  };

  const toggleClass = (classId: string) => {
    if (!mappingForm) return;
    const current = mappingForm.classIds || [];
    if (current.includes(classId)) {
      setMappingForm({ ...mappingForm, classIds: current.filter(id => id !== classId) });
    } else {
      setMappingForm({ ...mappingForm, classIds: [...current, classId] });
    }
  };

  if (loading) {
    return (<div className="flex justify-center items-center h-40"><Loader2 className="animate-spin text-emerald-500" size={24} /></div>);
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* Pengaturan Bobot */}
      <div className="bg-gray-50 dark:bg-black/20 p-5 rounded-xl border border-gray-200 dark:border-[#333]">
        <h3 className="text-sm font-bold mb-4 flex items-center gap-2 text-text-primary dark:text-text-darkPrimary">
          <Settings size={16} className="text-emerald-500" />
          Pengaturan Bobot Penilaian
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 items-end">
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1.5">Bobot Rata-rata Raport (Sem 1-5)</label>
            <div className="relative">
              <input type="number" min="0" max="100" value={reportWeight}
                onChange={(e) => { const val = parseInt(e.target.value) || 0; setReportWeight(val); setExamWeight(100 - val); }}
                className="w-full pl-3 pr-8 py-2 text-sm border border-gray-300 dark:border-[#444] rounded-lg bg-white dark:bg-[#1a1a1a] focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none transition-all" />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 font-medium text-sm">%</span>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1.5">Bobot Ujian Madrasah / AM</label>
            <div className="relative">
              <input type="number" min="0" max="100" value={examWeight}
                onChange={(e) => { const val = parseInt(e.target.value) || 0; setExamWeight(val); setReportWeight(100 - val); }}
                className="w-full pl-3 pr-8 py-2 text-sm border border-gray-300 dark:border-[#444] rounded-lg bg-white dark:bg-[#1a1a1a] focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none transition-all" />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 font-medium text-sm">%</span>
            </div>
          </div>
          <div>
            <button onClick={saveSettings} disabled={isSavingSettings}
              className="w-full sm:w-auto px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-semibold rounded-lg shadow-sm transition-all flex items-center justify-center gap-2">
              {isSavingSettings ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
              Simpan Bobot
            </button>
          </div>
        </div>
      </div>

      {/* Subjects Mapping Layout */}
      <div>
        <div className="space-y-4 mt-2 sm:mt-4 animate-in fade-in duration-200">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-text-primary dark:text-text-darkPrimary">
                Distribusi Mata Pelajaran
              </h3>
              <p className="text-xs text-gray-500 mt-0.5">
                Tentukan mapel ini diajarkan di kelas mana saja dan semester berapa.
              </p>
            </div>
            {subjects.length > 0 && (
              <div className="inline-flex items-center gap-1.5 self-start sm:self-auto px-2.5 py-1 rounded-full bg-[#EAF4EF] dark:bg-[#182921] text-[#065F46] dark:text-emerald-300 text-[11px] font-semibold">
                <CheckCircle2 size={13} />
                <span>{mappedCount}/{subjects.length} mapel aktif dipetakan</span>
              </div>
            )}
          </div>

          {/* Pencarian & Filter Ringkas */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
            <div className="relative flex-1 md:max-w-sm">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama atau kelompok mapel..."
                aria-label="Cari mata pelajaran"
                className="w-full min-h-[42px] pl-9 pr-8 py-2 text-xs sm:text-sm border border-[#DCE5E0] dark:border-[#273B31] rounded-xl bg-white dark:bg-[#0D1612] text-text-primary dark:text-text-darkPrimary outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Hapus pencarian"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-600"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar pb-0.5">
              {[
                { key: 'all' as const, label: 'Semua', count: subjectSummaries.length },
                { key: 'unmapped' as const, label: 'Belum Diset', count: unmappedCount },
                { key: 'mapped' as const, label: 'Sudah Diset', count: mappedCount },
              ].map((pill) => {
                const active = mappingFilter === pill.key;
                return (
                  <button
                    key={pill.key}
                    type="button"
                    onClick={() => setMappingFilter(pill.key)}
                    className={`shrink-0 min-h-[38px] px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all whitespace-nowrap ${
                      active
                        ? 'bg-[#D1FAE5] text-[#065F46] dark:bg-emerald-950/70 dark:text-emerald-300 ring-1 ring-emerald-500/40'
                        : 'bg-[#F2F6F4] dark:bg-[#182921] text-text-secondary dark:text-text-darkSecondary hover:bg-[#EAF4EF]'
                    }`}
                  >
                    <span>{pill.label}</span>
                    <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-white/80 dark:bg-black/30 tabular-nums">
                      {pill.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <ResponsiveDataView
            data={filteredSummaries}
            keyExtractor={(item) => item.subj.id || item.subjectName}
            itemLabel="mata pelajaran"
            emptyState={
              <div className="py-6 text-center space-y-2">
                <p className="text-sm font-medium text-gray-500">
                  {searchQuery || mappingFilter !== 'all'
                    ? 'Tidak ada mata pelajaran yang cocok dengan filter saat ini.'
                    : 'Belum ada mata pelajaran aktif yang tersedia.'}
                </p>
                {(searchQuery || mappingFilter !== 'all') && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setMappingFilter('all');
                    }}
                    className="inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100"
                  >
                    Reset Filter
                  </button>
                )}
              </div>
            }
            columns={[
              {
                header: 'Mata Pelajaran',
                render: (item) => (
                  <div>
                    <div className="font-semibold text-text-primary dark:text-text-darkPrimary">
                      {item.subjectName}
                    </div>
                    <div className="text-[10px] text-gray-400">{item.subjectGroup}</div>
                  </div>
                ),
              },
              {
                header: 'Berlaku Untuk Kelas',
                render: (item) =>
                  item.isGlobal ? (
                    <span className="px-2 py-0.5 bg-blue-50 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400 text-[10px] font-bold rounded whitespace-nowrap">
                      SEMUA KELAS (GLOBAL)
                    </span>
                  ) : (
                    <div className="flex flex-wrap gap-1 max-w-[220px]">
                      {item.classNames.map((cName, idx) => (
                        <span
                          key={`${cName}-${idx}`}
                          className="px-1.5 py-0.5 bg-gray-100 dark:bg-[#222] text-gray-600 dark:text-gray-300 text-[10px] rounded"
                        >
                          {cName}
                        </span>
                      ))}
                    </div>
                  ),
              },
              {
                header: 'Semester Aktif',
                render: (item) =>
                  item.activeSems.length > 0 ? (
                    <div className="flex flex-wrap gap-1">
                      {item.activeSems.map((s) => (
                        <span
                          key={s}
                          className="px-1.5 py-0.5 bg-emerald-50 text-emerald-600 border border-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/40 text-[10px] font-bold rounded"
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span className="text-xs text-gray-400 italic">Belum diset</span>
                  ),
              },
              {
                header: 'Pemetaan',
                align: 'right',
                className: 'whitespace-nowrap',
                render: (item) => (
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      disabled={settingGlobalId === item.subj.id}
                      onClick={() => setGlobalMapping(item.subj.id!)}
                      className="px-2.5 py-1.5 text-[11px] font-semibold text-gray-600 dark:text-gray-300 bg-gray-100 dark:bg-[#1E2E26] hover:bg-gray-200 dark:hover:bg-[#263A30] disabled:opacity-50 rounded-lg inline-flex items-center gap-1"
                    >
                      {settingGlobalId === item.subj.id && (
                        <Loader2 size={11} className="animate-spin" />
                      )}
                      Set Global
                    </button>
                    <button
                      type="button"
                      onClick={() => handleEditMapping(item.subj.id!)}
                      className="px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 rounded-lg inline-flex items-center gap-1"
                    >
                      <Edit2 size={12} /> Edit
                    </button>
                  </div>
                ),
              },
            ]}
            renderMobileCard={(item) => (
              <div className="space-y-3">
                {/* Header Kartu: Nama Mapel, Kelompok & Indikator Status */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <h4 className="text-sm font-bold text-text-primary dark:text-text-darkPrimary leading-snug break-words">
                      {item.subjectName}
                    </h4>
                    <span className="inline-block mt-1 px-2 py-0.5 rounded-md bg-[#F2F6F4] dark:bg-[#182921] text-[10px] font-semibold text-text-secondary dark:text-text-darkSecondary">
                      {item.subjectGroup}
                    </span>
                  </div>

                  {item.isMapped ? (
                    <span className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/80 dark:border-emerald-800/50 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                      <CheckCircle2 size={11} />
                      {item.activeSems.length} Sem
                    </span>
                  ) : (
                    <span className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/40 text-amber-700 dark:text-amber-300 text-[10px] font-bold">
                      <AlertCircle size={11} />
                      Belum diset
                    </span>
                  )}
                </div>

                {/* Detail Cakupan Kelas & Semester */}
                <div className="rounded-xl bg-[#F8FBF9] dark:bg-[#0D1612] border border-[#E5EDE8] dark:border-[#1F3128] p-2.5 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[11px] font-medium text-gray-500 dark:text-gray-400 shrink-0 pt-0.5">
                      Kelas
                    </span>
                    <div className="flex flex-wrap justify-end gap-1 min-w-0">
                      {item.isGlobal ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-blue-50 text-blue-600 dark:bg-blue-900/25 dark:text-blue-400 text-[10px] font-bold rounded-md">
                          <Globe size={10} />
                          SEMUA KELAS (GLOBAL)
                        </span>
                      ) : (
                        item.classNames.map((cName, idx) => (
                          <span
                            key={`${cName}-${idx}`}
                            className="px-2 py-0.5 bg-white dark:bg-[#182921] border border-[#DCE5E0] dark:border-[#273B31] text-text-primary dark:text-text-darkPrimary text-[10px] font-semibold rounded-md"
                          >
                            {cName}
                          </span>
                        ))
                      )}
                    </div>
                  </div>

                  <div className="pt-1.5 border-t border-[#E5EDE8] dark:border-[#1F3128] flex items-start justify-between gap-2">
                    <span className="text-[11px] font-medium text-gray-500 dark:text-gray-400 shrink-0 pt-0.5">
                      Semester
                    </span>
                    {item.activeSems.length > 0 ? (
                      <div className="flex flex-wrap justify-end gap-1">
                        {item.activeSems.map((s) => (
                          <span
                            key={s}
                            className="px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200/70 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/50 text-[10px] font-bold rounded-md"
                          >
                            {s}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-[11px] text-gray-400 italic">
                        Belum ada semester dipilih
                      </span>
                    )}
                  </div>
                </div>

                {/* Tombol Aksi Thumb-Friendly (min 42px) */}
                <div className="grid grid-cols-2 gap-2 pt-0.5">
                  <button
                    type="button"
                    disabled={settingGlobalId === item.subj.id || item.isFullGlobal}
                    onClick={() => setGlobalMapping(item.subj.id!)}
                    className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 border transition-all active:scale-[0.98] ${
                      item.isFullGlobal
                        ? 'bg-blue-50/70 dark:bg-blue-950/30 border-blue-200/80 dark:border-blue-800/50 text-blue-700 dark:text-blue-300'
                        : 'bg-gray-50 dark:bg-[#182921] border-[#DCE5E0] dark:border-[#273B31] text-text-secondary dark:text-text-darkSecondary hover:bg-gray-100'
                    } disabled:opacity-75`}
                  >
                    {settingGlobalId === item.subj.id ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : item.isFullGlobal ? (
                      <Check size={14} />
                    ) : (
                      <Globe size={14} />
                    )}
                    <span>{item.isFullGlobal ? 'Sudah Global' : 'Set Global'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleEditMapping(item.subj.id!)}
                    className="min-h-[42px] px-3 py-2 rounded-xl text-xs font-bold bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/60 border border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center gap-1.5 transition-all active:scale-[0.98]"
                  >
                    <Edit2 size={14} />
                    <span>Edit Pemetaan</span>
                  </button>
                </div>
              </div>
            )}
          />
        </div>
      </div>

      {/* Mapping Edit Modal */}
      {mappingEditId && mappingForm && (
        <div className="mp-mobile-overlay-center fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#111] border border-gray-200 dark:border-[#333] rounded-2xl shadow-xl w-full max-w-lg max-h-full flex flex-col overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-gray-100 dark:border-[#222] flex justify-between items-start gap-3 bg-gray-50 dark:bg-[#0a0a0a] shrink-0">
              <div className="min-w-0">
                <h3 className="font-bold text-sm sm:text-base text-text-primary dark:text-text-darkPrimary">
                  Edit Pemetaan Mapel
                </h3>
                {editingSubjectMeta && (
                  <p className="text-xs text-emerald-700 dark:text-emerald-400 font-semibold mt-0.5 truncate">
                    {editingSubjectMeta.name}{' '}
                    <span className="text-gray-400 font-normal">• {editingSubjectMeta.group}</span>
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setMappingEditId(null)}
                aria-label="Tutup modal pemetaan"
                className="w-9 h-9 rounded-xl bg-white dark:bg-[#1a1a1a] border border-gray-200 dark:border-[#333] text-gray-500 hover:text-gray-700 flex items-center justify-center shrink-0"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-5 overflow-y-auto custom-scrollbar flex-1 min-h-0">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label className="block text-xs font-bold text-gray-700 dark:text-gray-300">
                    Berlaku Untuk Kelas
                  </label>
                  {(mappingForm.classIds || []).length > 0 && (
                    <button
                      type="button"
                      onClick={() => setMappingForm({ ...mappingForm, classIds: [] })}
                      className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      Set Semua Kelas (Global)
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-gray-500 mb-2.5">
                  Biarkan kosong jika mapel ini berlaku untuk SEMUA kelas ({classes.length} kelas).
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-48 overflow-y-auto custom-scrollbar p-2 border border-gray-200 dark:border-[#333] rounded-xl bg-gray-50/50 dark:bg-black/20">
                  {classes.map((c) => {
                    const checked = (mappingForm.classIds || []).includes(c.id);
                    return (
                      <label
                        key={c.id}
                        className={`flex items-center gap-2 text-xs sm:text-sm font-medium cursor-pointer min-h-[42px] px-2.5 py-2 rounded-xl border transition-all select-none ${
                          checked
                            ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-400 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200'
                            : 'bg-white dark:bg-[#161616] border-gray-200 dark:border-[#2c2c2c] text-text-primary dark:text-text-darkPrimary hover:border-emerald-300'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleClass(c.id)}
                          className="w-4 h-4 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500 shrink-0"
                        />
                        <span className="truncate">{c.name}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <label className="block text-xs font-bold text-gray-700 dark:text-gray-300">
                    Aktif di Semester
                  </label>
                  <button
                    type="button"
                    onClick={() => toggleAllSemesters(!allSemestersChecked)}
                    className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                  >
                    {allSemestersChecked ? 'Kosongkan Semua' : 'Pilih Semua Semester'}
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {SEMESTER_OPTIONS.map((sem) => {
                    const checked = Boolean(mappingForm[sem.key as SemesterKey]);
                    return (
                      <label
                        key={sem.key}
                        className={`flex items-center gap-2 text-xs sm:text-sm font-medium cursor-pointer min-h-[44px] px-3 py-2 rounded-xl border transition-all select-none ${
                          checked
                            ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-400 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200'
                            : 'bg-white dark:bg-[#161616] border-gray-200 dark:border-[#2c2c2c] text-text-primary dark:text-text-darkPrimary hover:border-emerald-300'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setMappingForm({ ...mappingForm, [sem.key]: e.target.checked })
                          }
                          className="w-4 h-4 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500 shrink-0"
                        />
                        <span className="truncate">{sem.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="p-3.5 sm:p-4 border-t border-gray-100 dark:border-[#222] bg-gray-50 dark:bg-[#0a0a0a] flex justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setMappingEditId(null)}
                className="flex-1 sm:flex-none min-h-[42px] px-4 py-2 text-xs sm:text-sm font-semibold text-gray-600 dark:text-gray-300 bg-white dark:bg-[#1a1a1a] border border-gray-300 dark:border-[#333] rounded-xl hover:bg-gray-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={savingMapping}
                onClick={handleSaveMapping}
                className="flex-1 sm:flex-none min-h-[42px] px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-emerald-600 rounded-xl hover:bg-emerald-700 disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
              >
                {savingMapping && <Loader2 size={14} className="animate-spin" />}
                <span>Simpan Pemetaan</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmSheet
        isOpen={!!deleteSubjectId}
        onClose={() => !deletingSubject && setDeleteSubjectId(null)}
        onConfirm={confirmDeleteSubject}
        title="Hapus Mata Pelajaran?"
        message="Yakin ingin menghapus mapel ini? Semua mapping dan nilai terkait bisa terpengaruh."
        confirmLabel="Ya, Hapus Mapel"
        cancelLabel="Batal"
        variant="danger"
        isLoading={deletingSubject}
      />
    </div>
  );
};
