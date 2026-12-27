import React, { useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  BookOpen,
  Briefcase,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Clock,
  CopyPlus,
  Edit3,
  Lock,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useLkh } from '../../hooks/api/useLkh';
import type { DayPattern, LkhAdditionalTaskRecord, LkhWorkScheduleRecord } from './types';

const HARI_WORK = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const DAY_INDEX_LABEL: Record<number, string> = {
  1: 'Senin',
  2: 'Selasa',
  3: 'Rabu',
  4: 'Kamis',
  5: 'Jumat',
  6: 'Sabtu',
};

const TASK_STATUS_META = {
  berjalan: { label: 'Berjalan', cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300' },
  tertunda: { label: 'Tertunda', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300' },
  selesai: { label: 'Selesai', cls: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300' },
};

export const TugasLkhPage: React.FC = () => {
  const {
    bootstrap,
    tasks,
    workSchedules,
    saveTask,
    deleteTask,
    saveWorkSchedule,
    deleteWorkSchedule,
  } = useLkh();

  const [activeTab, setActiveTab] = useState<'tugas' | 'jadwal'>(
    bootstrap?.isTendik ? 'jadwal' : 'tugas'
  );
  const [statusFilter, setStatusFilter] = useState<'all' | 'berjalan' | 'selesai' | 'tertunda'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Task modal state
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<LkhAdditionalTaskRecord | null>(null);
  const [namaTugas, setNamaTugas] = useState('');
  const [jabatanTerkait, setJabatanTerkait] = useState('');
  const [kategori, setKategori] = useState('Tugas Tambahan');
  const [periode, setPeriode] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [responsibilityDesc, setResponsibilityDesc] = useState('');
  const [defaultOutput, setDefaultOutput] = useState('Dokumentasi & Laporan Pelaksanaan');
  const [taskStatus, setTaskStatus] = useState<'berjalan' | 'selesai' | 'tertunda'>('berjalan');
  const [dayPatternsMap, setDayPatternsMap] = useState<Record<string, { uraianText: string; output: string }>>({});
  const [kbmTugasId, setKbmTugasId] = useState<string | null>(null);
  const [savingTask, setSavingTask] = useState(false);

  // Work schedule modal state
  const [wsModalOpen, setWsModalOpen] = useState(false);
  const [editingWs, setEditingWs] = useState<LkhWorkScheduleRecord | null>(null);
  const [wsDayOfWeek, setWsDayOfWeek] = useState(1);
  const [wsType, setWsType] = useState<'rutin' | 'piket' | 'shift'>('rutin');
  const [wsShiftName, setWsShiftName] = useState('');
  const [wsUnitKerja, setWsUnitKerja] = useState('');
  const [wsLocation, setWsLocation] = useState('');
  const [wsStartTime, setWsStartTime] = useState('07:30');
  const [wsEndTime, setWsEndTime] = useState('14:00');
  const [wsTitle, setWsTitle] = useState('');
  const [wsDesc, setWsDesc] = useState('');
  const [wsActive, setWsActive] = useState(true);
  const [savingWs, setSavingWs] = useState(false);

  // Delete confirms
  const [confirmDeleteTask, setConfirmDeleteTask] = useState<LkhAdditionalTaskRecord | null>(null);
  const [confirmDeleteWs, setConfirmDeleteWs] = useState<LkhWorkScheduleRecord | null>(null);

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          t.namaTugas.toLowerCase().includes(q) ||
          (t.jabatanTerkait || '').toLowerCase().includes(q) ||
          (t.responsibilityDesc || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [tasks, statusFilter, searchQuery]);

  const schedulesByDay = useMemo(() => {
    const map: Record<number, LkhWorkScheduleRecord[]> = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
    for (const w of workSchedules) {
      if (map[w.dayOfWeek]) map[w.dayOfWeek].push(w);
    }
    for (const d of Object.keys(map)) {
      map[Number(d)].sort((a, b) => a.startTime.localeCompare(b.startTime));
    }
    return map;
  }, [workSchedules]);

  const teachingByDay = useMemo(() => {
    const map: Record<number, typeof bootstrap extends infer T ? any[] : any[]> = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
    for (const s of bootstrap?.references?.teachingSchedules || []) {
      if (map[s.dayOfWeek]) map[s.dayOfWeek].push(s);
    }
    for (const d of Object.keys(map)) {
      map[Number(d)].sort((a, b) => a.startTime.localeCompare(b.startTime));
    }
    return map;
  }, [bootstrap]);

  const openTaskModal = (task?: LkhAdditionalTaskRecord, fromKbm?: { id: string; namaTugas: string | null; kategori: string | null; keterangan?: string | null; semester: string }) => {
    if (task) {
      setEditingTask(task);
      setKbmTugasId(task.kbmTugasId || null);
      setNamaTugas(task.namaTugas);
      setJabatanTerkait(task.jabatanTerkait || '');
      setKategori(task.kategori || 'Tugas Tambahan');
      setPeriode(task.periode || '');
      setStartDate(task.startDate || '');
      setEndDate(task.endDate || '');
      setResponsibilityDesc(task.responsibilityDesc || '');
      setDefaultOutput(task.defaultOutput || 'Dokumentasi & Laporan');
      setTaskStatus(task.status);
      const nextMap: Record<string, { uraianText: string; output: string }> = {};
      for (const p of task.dayPatterns || []) {
        nextMap[p.hari] = {
          uraianText: (p.uraian || []).join('\n'),
          output: p.output || '',
        };
      }
      setDayPatternsMap(nextMap);
    } else if (fromKbm) {
      setEditingTask(null);
      setKbmTugasId(fromKbm.id);
      setNamaTugas(fromKbm.namaTugas || '');
      setJabatanTerkait(fromKbm.namaTugas || '');
      setKategori(fromKbm.kategori || 'Tugas Tambahan');
      setPeriode(fromKbm.semester || '');
      setStartDate('');
      setEndDate('');
      setResponsibilityDesc(fromKbm.keterangan || '');
      setDefaultOutput(`Laporan Pelaksanaan ${fromKbm.namaTugas || 'Tugas Tambahan'}`);
      setTaskStatus('berjalan');
      setDayPatternsMap({
        Senin: { uraianText: `Melaksanakan koordinasi dan administrasi ${fromKbm.namaTugas || 'tugas tambahan'}`, output: '' },
      });
    } else {
      setEditingTask(null);
      setKbmTugasId(null);
      setNamaTugas('');
      setJabatanTerkait('');
      setKategori('Tugas Tambahan');
      setPeriode('');
      setStartDate('');
      setEndDate('');
      setResponsibilityDesc('');
      setDefaultOutput('Dokumentasi & Laporan');
      setTaskStatus('berjalan');
      setDayPatternsMap({});
    }
    setTaskModalOpen(true);
  };

  const handleSaveTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!namaTugas.trim()) {
      toast.error('Nama tugas wajib diisi');
      return;
    }
    const dayPatterns: DayPattern[] = [];
    for (const hari of HARI_WORK) {
      const entry = dayPatternsMap[hari];
      if (!entry) continue;
      const lines = entry.uraianText
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length > 0) {
        dayPatterns.push({
          hari,
          uraian: lines,
          output: entry.output.trim() || undefined,
        });
      }
    }

    setSavingTask(true);
    try {
      await saveTask({
        ...(editingTask || {}),
        clientUid: editingTask?.clientUid,
        kbmTugasId,
        namaTugas: namaTugas.trim(),
        jabatanTerkait: jabatanTerkait.trim() || null,
        kategori: kategori.trim() || 'Tugas Tambahan',
        periode: periode.trim() || null,
        startDate: startDate || null,
        endDate: endDate || null,
        responsibilityDesc: responsibilityDesc.trim() || null,
        defaultOutput: defaultOutput.trim() || null,
        status: taskStatus,
        dayPatterns,
      });
      toast.success(editingTask ? 'Tugas tambahan diperbarui' : 'Tugas tambahan disimpan');
      setTaskModalOpen(false);
    } catch (err: any) {
      toast.error(err?.message || 'Gagal menyimpan tugas');
    } finally {
      setSavingTask(false);
    }
  };

  const openWsModal = (ws?: LkhWorkScheduleRecord, prefillDay?: number) => {
    if (ws) {
      setEditingWs(ws);
      setWsDayOfWeek(ws.dayOfWeek);
      setWsType(ws.scheduleType || 'rutin');
      setWsShiftName(ws.shiftName || '');
      setWsUnitKerja(ws.unitKerja || '');
      setWsLocation(ws.location || '');
      setWsStartTime(ws.startTime);
      setWsEndTime(ws.endTime);
      setWsTitle(ws.activityTitle);
      setWsDesc(ws.description || '');
      setWsActive(ws.isActive);
    } else {
      setEditingWs(null);
      setWsDayOfWeek(prefillDay || 1);
      setWsType('rutin');
      setWsShiftName('');
      setWsUnitKerja(bootstrap?.preferences?.unitKerja || '');
      setWsLocation('');
      setWsStartTime('07:30');
      setWsEndTime('14:00');
      setWsTitle('');
      setWsDesc('');
      setWsActive(true);
    }
    setWsModalOpen(true);
  };

  const handleSaveWs = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wsTitle.trim() || !wsStartTime || !wsEndTime) {
      toast.error('Nama kegiatan, jam mulai, dan jam selesai wajib diisi');
      return;
    }
    setSavingWs(true);
    try {
      await saveWorkSchedule({
        ...(editingWs || {}),
        clientUid: editingWs?.clientUid,
        dayOfWeek: wsDayOfWeek,
        scheduleType: wsType,
        shiftName: wsShiftName.trim() || null,
        unitKerja: wsUnitKerja.trim() || null,
        location: wsLocation.trim() || null,
        startTime: wsStartTime,
        endTime: wsEndTime,
        activityTitle: wsTitle.trim(),
        description: wsDesc.trim() || null,
        isActive: wsActive,
      });
      toast.success(editingWs ? 'Jadwal kerja diperbarui' : 'Jadwal kerja ditambahkan');
      setWsModalOpen(false);
    } catch (err: any) {
      toast.error(err?.message || 'Gagal menyimpan jadwal kerja');
    } finally {
      setSavingWs(false);
    }
  };

  const kbmAssignments = bootstrap?.references?.kbmAssignments || [];
  const teacherDuties = bootstrap?.references?.teacherDuties || [];

  return (
    <div className="space-y-4">
      {/* Header + Subtabs */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#111916] p-4 shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <ClipboardList size={19} className="text-violet-600" />
              Tugas Tambahan & Jadwal Kerja
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Kelola jabatan, tugas tambahan berpola harian, serta jadwal kerja rutin / piket / shift pegawai.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {activeTab === 'tugas' ? (
              <button
                type="button"
                onClick={() => openTaskModal()}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 text-white text-xs font-extrabold shadow-sm flex items-center gap-1.5"
              >
                <Plus size={15} />
                Tambah Tugas LKH
              </button>
            ) : (
              <button
                type="button"
                onClick={() => openWsModal()}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs font-extrabold shadow-sm flex items-center gap-1.5"
              >
                <Plus size={15} />
                Tambah Jadwal Kerja
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 border-t border-slate-100 dark:border-slate-800 pt-3">
          <button
            type="button"
            onClick={() => setActiveTab('tugas')}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition flex items-center gap-1.5 ${
              activeTab === 'tugas'
                ? 'bg-violet-600 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Briefcase size={14} />
            Tugas Tambahan & Jabatan ({tasks.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('jadwal')}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition flex items-center gap-1.5 ${
              activeTab === 'jadwal'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <CalendarClock size={14} />
            Jadwal Kerja & Mengajar ({workSchedules.length})
          </button>
        </div>
      </div>

      {/* TAB 1: TUGAS TAMBAHAN */}
      {activeTab === 'tugas' && (
        <div className="space-y-4">
          {/* Read-only MandaApp Synced Tasks & Piket */}
          {(kbmAssignments.length > 0 || teacherDuties.length > 0) && (
            <div className="rounded-2xl border border-blue-200/80 dark:border-blue-900/50 bg-blue-50/40 dark:bg-blue-950/20 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <Lock size={15} className="text-blue-600" />
                  <h3 className="text-xs sm:text-sm font-extrabold text-blue-900 dark:text-blue-200">
                    Tugas & Piket Tersinkron dari Sistem MandaApp
                  </h3>
                </div>
                <span className="text-[11px] font-semibold text-blue-700 dark:text-blue-300">
                  Otomatis terbaca saat membuat LKH
                </span>
              </div>

              {kbmAssignments.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {kbmAssignments.map((ka) => (
                    <div
                      key={ka.id}
                      className="rounded-xl bg-white dark:bg-[#111916] border border-blue-100 dark:border-blue-900/40 p-3 flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                            {ka.namaTugas || 'Tugas Tambahan KBM'}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 text-[10px] font-bold">
                            {ka.kategori || 'Umum'} • {ka.setaraJam} JP
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Semester: {ka.semester} {ka.keterangan ? `• ${ka.keterangan}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => openTaskModal(undefined, ka)}
                        className="shrink-0 px-2.5 py-1.5 rounded-lg bg-violet-50 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-800/40 text-[11px] font-bold hover:bg-violet-100 flex items-center gap-1"
                        title="Buat pola uraian harian otomatis dari tugas ini"
                      >
                        <CopyPlus size={12} />
                        Atur Pola Harian
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {teacherDuties.length > 0 && (
                <div className="pt-1">
                  <p className="text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                    Jadwal Piket Terdekat ({teacherDuties.length} entri):
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {teacherDuties.slice(0, 8).map((td) => (
                      <span
                        key={td.id}
                        className="px-2.5 py-1 rounded-full bg-white dark:bg-slate-900 border border-blue-100 dark:border-blue-900/50 text-[11px] font-bold text-slate-700 dark:text-slate-200"
                      >
                        {td.dutyDate}: {td.dutyName || 'Piket Guru'}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Filter User Tasks */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-1.5 flex-wrap">
              {(['all', 'berjalan', 'tertunda', 'selesai'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold border transition ${
                    statusFilter === st
                      ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900'
                      : 'bg-white dark:bg-[#111916] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {st === 'all' ? 'Semua' : st.charAt(0).toUpperCase() + st.slice(1)}
                </button>
              ))}
            </div>
            <div className="relative sm:w-60">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari tugas / jabatan..."
                className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111916] text-xs"
              />
            </div>
          </div>

          {/* Tasks List */}
          {filteredTasks.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111916] p-8 text-center">
              <Briefcase className="mx-auto text-slate-300 dark:text-slate-600 mb-2" size={32} />
              <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                Belum ada tugas tambahan LKH dengan pola harian
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Tambahkan jabatan atau tugas rutin beserta pola kegiatannya per hari agar bisa ditarik 1 klik di Generator LKH.
              </p>
              <button
                type="button"
                onClick={() => openTaskModal()}
                className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-violet-600 text-white text-xs font-bold"
              >
                <Plus size={14} /> Tambah Tugas LKH
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredTasks.map((t) => {
                const stMeta = TASK_STATUS_META[t.status] || TASK_STATUS_META.berjalan;
                return (
                  <div
                    key={t.clientUid}
                    className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#111916] p-4 shadow-xs flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${stMeta.cls}`}>
                              {stMeta.label}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-bold">
                              {t.kategori}
                            </span>
                            {t.syncStatus !== 'synced' && (
                              <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                                Lokal
                              </span>
                            )}
                          </div>
                          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">{t.namaTugas}</h3>
                          {(t.jabatanTerkait || t.periode) && (
                            <p className="text-xs font-semibold text-violet-700 dark:text-violet-300">
                              {t.jabatanTerkait || ''} {t.periode ? `(${t.periode})` : ''}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => openTaskModal(t)}
                            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                            title="Edit tugas"
                          >
                            <Edit3 size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteTask(t)}
                            className="p-2 rounded-xl border border-rose-200 dark:border-rose-800/50 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                            title="Hapus tugas"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>

                      {t.responsibilityDesc && (
                        <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">{t.responsibilityDesc}</p>
                      )}
                      {t.defaultOutput && (
                        <p className="text-[11px] text-slate-500">
                          Output Default: <span className="font-semibold text-slate-700 dark:text-slate-200">{t.defaultOutput}</span>
                        </p>
                      )}

                      {t.dayPatterns && t.dayPatterns.length > 0 && (
                        <div className="pt-1 border-t border-slate-100 dark:border-slate-800">
                          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide mb-1 flex items-center gap-1">
                            <Sparkles size={11} className="text-violet-500" /> Pola Otomatis per Hari:
                          </p>
                          <div className="flex flex-wrap gap-1">
                            {t.dayPatterns.map((dp) => (
                              <span
                                key={dp.hari}
                                className="px-2 py-0.5 rounded-lg bg-violet-50 dark:bg-violet-950/40 border border-violet-200/70 dark:border-violet-800/50 text-[10px] font-bold text-violet-800 dark:text-violet-300"
                              >
                                {dp.hari}: {dp.uraian.length} aktivitas
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: JADWAL KERJA & MENGAJAR */}
      {activeTab === 'jadwal' && (
        <div className="space-y-5">
          {/* Jadwal Kerja Pegawai (Rutin / Piket / Shift) */}
          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#111916] p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Clock size={16} className="text-emerald-600" />
                  Jadwal Kerja Pegawai / Tendik / Piket Rutin
                </h3>
                <p className="text-xs text-slate-500">
                  Digunakan otomatis sebagai sumber "Jadwal" pada Generator LKH sesuai hari aktif (Senin–Sabtu).
                </p>
              </div>
              <button
                type="button"
                onClick={() => openWsModal()}
                className="px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/50 text-xs font-bold flex items-center gap-1"
              >
                <Plus size={14} /> Tambah Jadwal
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {[1, 2, 3, 4, 5, 6].map((dow) => {
                const list = schedulesByDay[dow] || [];
                return (
                  <div
                    key={dow}
                    className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 p-3 flex flex-col justify-between gap-2"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-extrabold text-slate-800 dark:text-white">
                          {DAY_INDEX_LABEL[dow]}
                        </span>
                        <button
                          type="button"
                          onClick={() => openWsModal(undefined, dow)}
                          className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 hover:underline flex items-center gap-0.5"
                        >
                          <Plus size={12} /> Tambah
                        </button>
                      </div>
                      {list.length === 0 ? (
                        <p className="text-[11px] text-slate-400 italic py-2">Belum ada jadwal rutin</p>
                      ) : (
                        <div className="space-y-2">
                          {list.map((w) => (
                            <div
                              key={w.clientUid}
                              className={`rounded-lg bg-white dark:bg-[#111916] border p-2.5 text-xs ${
                                w.isActive
                                  ? 'border-slate-200 dark:border-slate-700'
                                  : 'border-dashed border-slate-200 opacity-60'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-1.5">
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1 flex-wrap">
                                    <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                                      {w.startTime}–{w.endTime}
                                    </span>
                                    <span className="text-[10px] font-bold uppercase text-slate-400">
                                      {w.scheduleType}
                                    </span>
                                  </div>
                                  <p className="font-bold text-slate-800 dark:text-slate-100 mt-1">{w.activityTitle}</p>
                                  {w.description && (
                                    <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">{w.description}</p>
                                  )}
                                </div>
                                <div className="flex items-center gap-0.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => openWsModal(w)}
                                    className="p-1 text-slate-400 hover:text-emerald-600"
                                    title="Edit jadwal"
                                  >
                                    <Edit3 size={13} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteWs(w)}
                                    className="p-1 text-slate-400 hover:text-rose-600"
                                    title="Hapus jadwal"
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Read-only Jadwal Mengajar KBM */}
          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#111916] p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                <BookOpen size={16} className="text-blue-600" />
                Jadwal Mengajar KBM (Sync Otomatis MandaApp)
              </h3>
              <span className="text-[11px] font-bold text-blue-700 dark:text-blue-300 inline-flex items-center gap-1">
                <Lock size={12} /> Dikelola di Modul KBM
              </span>
            </div>

            {(bootstrap?.references?.teachingSchedules?.length || 0) === 0 ? (
              <p className="text-xs text-slate-500 py-3">
                Tidak ada jadwal mengajar KBM aktif pada akun pegawai ini (normal bagi staf/Tendik atau akun belum ditautkan dengan NIP).
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {[1, 2, 3, 4, 5, 6].map((dow) => {
                  const list = teachingByDay[dow] || [];
                  if (list.length === 0) return null;
                  return (
                    <div
                      key={dow}
                      className="rounded-xl border border-blue-100 dark:border-blue-900/40 bg-blue-50/30 dark:bg-blue-950/10 p-3 space-y-2"
                    >
                      <p className="text-xs font-extrabold text-blue-900 dark:text-blue-200">
                        {DAY_INDEX_LABEL[dow]} ({list.length} jam/blok)
                      </p>
                      <div className="space-y-1.5">
                        {list.map((s) => (
                          <div key={s.id} className="rounded-lg bg-white dark:bg-[#111916] border border-blue-100 dark:border-blue-900/30 p-2 text-xs">
                            <div className="flex items-center justify-between gap-1">
                              <span className="font-bold text-slate-800 dark:text-slate-100">{s.subjectName}</span>
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                                {s.className}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              {s.jamKeLabel} ({s.startTime}–{s.endTime}) {s.roomName ? `• ${s.roomName}` : ''}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal Add/Edit Tugas Tambahan */}
      {taskModalOpen && (
        <div className="mp-mobile-overlay-center fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-[#111916] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                {editingTask ? 'Edit Tugas Tambahan & Pola Harian' : 'Tambah Tugas Tambahan LKH'}
              </h3>
              <button type="button" onClick={() => setTaskModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveTask} className="p-4 space-y-3 overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Nama Tugas *</label>
                  <input
                    type="text"
                    required
                    value={namaTugas}
                    onChange={(e) => setNamaTugas(e.target.value)}
                    placeholder="Contoh: Wali Kelas X-A / Operator EMIS"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Jabatan Terkait</label>
                  <input
                    type="text"
                    value={jabatanTerkait}
                    onChange={(e) => setJabatanTerkait(e.target.value)}
                    placeholder="Mis. Waka Kurikulum / Staf TU"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Kategori</label>
                  <input
                    type="text"
                    value={kategori}
                    onChange={(e) => setKategori(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Periode</label>
                  <input
                    type="text"
                    value={periode}
                    onChange={(e) => setPeriode(e.target.value)}
                    placeholder="Mis. TP 2026/2027"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Status</label>
                  <select
                    value={taskStatus}
                    onChange={(e) => setTaskStatus(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                  >
                    <option value="berjalan">Berjalan</option>
                    <option value="tertunda">Tertunda</option>
                    <option value="selesai">Selesai</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Tanggal Mulai (Opsional)</label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Tanggal Selesai (Opsional)</label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Output / Hasil Standar</label>
                <input
                  type="text"
                  value={defaultOutput}
                  onChange={(e) => setDefaultOutput(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Deskripsi Tanggung Jawab</label>
                <textarea
                  rows={2}
                  value={responsibilityDesc}
                  onChange={(e) => setResponsibilityDesc(e.target.value)}
                  placeholder="Ringkasan uraian tugas pokok jabatan..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                />
              </div>

              {/* Day Patterns Builder */}
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                <p className="text-xs font-extrabold text-violet-700 dark:text-violet-300 flex items-center gap-1.5">
                  <Sparkles size={14} /> Pola Uraian Otomatis per Hari (1 baris = 1 aktivitas di Generator LKH)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {HARI_WORK.map((hari) => {
                    const val = dayPatternsMap[hari] || { uraianText: '', output: '' };
                    return (
                      <div key={hari} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-2.5 space-y-1.5">
                        <span className="text-xs font-extrabold text-slate-700 dark:text-slate-200">{hari}</span>
                        <textarea
                          rows={2}
                          value={val.uraianText}
                          onChange={(e) =>
                            setDayPatternsMap((prev) => ({
                              ...prev,
                              [hari]: { ...val, uraianText: e.target.value },
                            }))
                          }
                          placeholder={`Contoh uraian hari ${hari}...`}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111916] text-[11px]"
                        />
                        <input
                          type="text"
                          value={val.output}
                          onChange={(e) =>
                            setDayPatternsMap((prev) => ({
                              ...prev,
                              [hari]: { ...val, output: e.target.value },
                            }))
                          }
                          placeholder="Output khusus hari ini (opsional)"
                          className="w-full px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111916] text-[11px]"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setTaskModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingTask}
                  className="px-4 py-2 rounded-xl bg-violet-600 text-white text-xs font-extrabold disabled:opacity-60"
                >
                  {savingTask ? 'Menyimpan...' : 'Simpan Tugas'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Add/Edit Work Schedule */}
      {wsModalOpen && (
        <div className="mp-mobile-overlay-center fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#111916] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                {editingWs ? 'Edit Jadwal Kerja Pegawai' : 'Tambah Jadwal Kerja Pegawai'}
              </h3>
              <button type="button" onClick={() => setWsModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveWs} className="p-4 space-y-3 overflow-y-auto">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Hari *</label>
                  <select
                    value={wsDayOfWeek}
                    onChange={(e) => setWsDayOfWeek(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                  >
                    {[1, 2, 3, 4, 5, 6].map((d) => (
                      <option key={d} value={d}>
                        {DAY_INDEX_LABEL[d]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Jenis Jadwal</label>
                  <select
                    value={wsType}
                    onChange={(e) => setWsType(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                  >
                    <option value="rutin">Kerja Rutin Harian</option>
                    <option value="piket">Jadwal Piket</option>
                    <option value="shift">Shift Kerja</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Nama Kegiatan / Tupoksi *</label>
                <input
                  type="text"
                  required
                  value={wsTitle}
                  onChange={(e) => setWsTitle(e.target.value)}
                  placeholder="Contoh: Pelayanan Administrasi Surat & Persuratan"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Jam Mulai *</label>
                  <input
                    type="time"
                    required
                    value={wsStartTime}
                    onChange={(e) => setWsStartTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Jam Selesai *</label>
                  <input
                    type="time"
                    required
                    value={wsEndTime}
                    onChange={(e) => setWsEndTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Shift / Sesi</label>
                  <input
                    type="text"
                    value={wsShiftName}
                    onChange={(e) => setWsShiftName(e.target.value)}
                    placeholder="Pagi / Siang"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Unit Kerja</label>
                  <input
                    type="text"
                    value={wsUnitKerja}
                    onChange={(e) => setWsUnitKerja(e.target.value)}
                    placeholder="Tata Usaha"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Lokasi</label>
                  <input
                    type="text"
                    value={wsLocation}
                    onChange={(e) => setWsLocation(e.target.value)}
                    placeholder="Ruang PTSP"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Uraian Default di LKH</label>
                <textarea
                  rows={2}
                  value={wsDesc}
                  onChange={(e) => setWsDesc(e.target.value)}
                  placeholder="Keterangan default saat jadwal ini ditarik ke Generator LKH..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={wsActive}
                  onChange={(e) => setWsActive(e.target.checked)}
                  className="rounded border-slate-300 text-emerald-600"
                />
                Jadwal aktif (muncul di Generator LKH)
              </label>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setWsModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingWs}
                  className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-extrabold disabled:opacity-60"
                >
                  {savingWs ? 'Menyimpan...' : 'Simpan Jadwal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirm Task */}
      {confirmDeleteTask && (
        <div className="mp-mobile-overlay-confirm fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#111916] border border-slate-200 dark:border-slate-800 shadow-2xl p-4 space-y-3">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">Hapus Tugas Tambahan?</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Tugas <strong>"{confirmDeleteTask.namaTugas}"</strong> akan dihapus dari daftar otomatis Generator LKH.
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setConfirmDeleteTask(null)} className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold">
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  await deleteTask(confirmDeleteTask.clientUid);
                  toast.success('Tugas dihapus');
                  setConfirmDeleteTask(null);
                }}
                className="px-3.5 py-2 rounded-xl bg-rose-600 text-white text-xs font-extrabold"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirm Work Schedule */}
      {confirmDeleteWs && (
        <div className="mp-mobile-overlay-confirm fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#111916] border border-slate-200 dark:border-slate-800 shadow-2xl p-4 space-y-3">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">Hapus Jadwal Kerja?</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Jadwal <strong>"{confirmDeleteWs.activityTitle}"</strong> ({DAY_INDEX_LABEL[confirmDeleteWs.dayOfWeek]}) akan dihapus.
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setConfirmDeleteWs(null)} className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold">
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  await deleteWorkSchedule(confirmDeleteWs.clientUid);
                  toast.success('Jadwal kerja dihapus');
                  setConfirmDeleteWs(null);
                }}
                className="px-3.5 py-2 rounded-xl bg-rose-600 text-white text-xs font-extrabold"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
