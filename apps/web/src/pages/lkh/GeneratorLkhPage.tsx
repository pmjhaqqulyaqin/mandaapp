import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  BookOpen,
  BookTemplate,
  Calendar,
  CalendarDays,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Eye,
  FilePlus2,
  Loader2,
  Plus,
  Save,
  Sparkles,
  StickyNote,
  Trash2,
} from 'lucide-react';
import { apiClient } from '../../lib/api';
import { computeOfflineSourcesForDate, generateClientUid } from '../../lib/lkhOfflineDb';
import { computeMonthlyMetrics, useLkh } from '../../hooks/api/useLkh';
import type { LkhDateSourcesResponse, LkhEntryRecord, LkhSourceType } from './types';

interface StagedActivityItem {
  clientUid: string;
  existingId?: string;
  sourceType: LkhSourceType;
  sourceRefKey?: string | null;
  groupLabel: string;
  kegiatan: string;
  uraian: string;
  outputText: string;
  notes: string;
}

const SOURCE_BADGE: Record<LkhSourceType, { label: string; cls: string }> = {
  agenda: { label: 'Agenda', cls: 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300' },
  jadwal: { label: 'Jadwal', cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300' },
  jurnal: { label: 'Jurnal', cls: 'bg-teal-100 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300' },
  tugas: { label: 'Tugas', cls: 'bg-violet-100 text-violet-800 dark:bg-violet-950/60 dark:text-violet-300' },
  template: { label: 'Template', cls: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-950/60 dark:text-cyan-300' },
  catatan: { label: 'Catatan', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300' },
  manual: { label: 'Manual', cls: 'bg-orange-100 text-orange-800 dark:bg-orange-950/60 dark:text-orange-300' },
};

const STEPS = [
  { id: 1, title: 'Pilih Tanggal', short: 'Tanggal' },
  { id: 2, title: 'Ambil Sumber', short: 'Sumber' },
  { id: 3, title: 'Susun Aktivitas', short: 'Susun' },
  { id: 4, title: 'Preview Laporan', short: 'Preview' },
  { id: 5, title: 'Simpan LKH', short: 'Simpan' },
];

export const GeneratorLkhPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { userId, bootstrap, entries, agendas, tasks, saveEntries, deleteEntry, updateEntry } = useLkh();

  const todayLocal = (() => {
    const n = new Date();
    return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
  })();

  const initialDate =
    searchParams.get('date') ||
    (location.state as any)?.date ||
    todayLocal;

  const [step, setStep] = useState(1);
  const [selectedDate, setSelectedDate] = useState(initialDate);
  const [sources, setSources] = useState<LkhDateSourcesResponse | null>(null);
  const [loadingSources, setLoadingSources] = useState(false);
  const [sourceTab, setSourceTab] = useState<'jadwal' | 'agenda' | 'tugas' | 'template' | 'catatan'>('jadwal');
  const [stagedItems, setStagedItems] = useState<StagedActivityItem[]>([]);
  const [removedSavedUids, setRemovedSavedUids] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  // Manual entry quick drawer/form
  const [manualCategory, setManualCategory] = useState('');
  const [manualUraian, setManualUraian] = useState('');
  const [manualOutput, setManualOutput] = useState('Dokumentasi / Arsip Kerja');
  const [manualGroup, setManualGroup] = useState('');

  // Load multi-source aggregator for selectedDate (online -> server, offline -> IndexedDB)
  useEffect(() => {
    if (!userId || !selectedDate) return;
    let active = true;
    setLoadingSources(true);

    const load = async () => {
      try {
        let data: LkhDateSourcesResponse;
        if (navigator.onLine) {
          try {
            data = await apiClient<LkhDateSourcesResponse>(`/lkh/sources?date=${selectedDate}`);
          } catch {
            data = await computeOfflineSourcesForDate(userId, selectedDate);
          }
        } else {
          data = await computeOfflineSourcesForDate(userId, selectedDate);
        }
        if (active) setSources(data);
      } finally {
        if (active) setLoadingSources(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [userId, selectedDate]);

  // Seed stagedItems from existing local entries for selectedDate (and optional incoming template/note)
  useEffect(() => {
    const dayEntries = entries
      .filter((e) => e.entryDate === selectedDate)
      .sort((a, b) => a.sortOrder - b.sortOrder);

    const mapped: StagedActivityItem[] = dayEntries.map((e) => ({
      clientUid: e.clientUid,
      existingId: e.id,
      sourceType: e.sourceType,
      sourceRefKey: e.sourceRefKey,
      groupLabel: e.groupLabel || '',
      kegiatan: e.kegiatan,
      uraian: e.uraian,
      outputText: e.outputText || '',
      notes: e.notes || '',
    }));

    // If navigated from Template/Catatan with prefilled draftItem
    const incoming = (location.state as any)?.prefillItem;
    if (incoming && !mapped.some((m) => m.sourceRefKey && m.sourceRefKey === incoming.sourceRefKey)) {
      mapped.push({
        clientUid: generateClientUid('lkh'),
        sourceType: incoming.sourceType || 'manual',
        sourceRefKey: incoming.sourceRefKey || null,
        groupLabel: incoming.groupLabel || '',
        kegiatan: incoming.kegiatan || '',
        uraian: incoming.uraian || '',
        outputText: incoming.outputText || 'Dokumentasi Kegiatan',
        notes: '',
      });
      setStep(3);
    }

    setStagedItems(mapped);
    setRemovedSavedUids([]);
  }, [selectedDate, entries, location.state]);

  const parsedDate = new Date(`${selectedDate}T00:00:00`);
  const calMonth = isNaN(parsedDate.getTime()) ? new Date().getMonth() : parsedDate.getMonth();
  const calYear = isNaN(parsedDate.getTime()) ? new Date().getFullYear() : parsedDate.getFullYear();

  const monthMetrics = useMemo(
    () => computeMonthlyMetrics(calMonth, calYear, entries, bootstrap, agendas, tasks),
    [calMonth, calYear, entries, bootstrap, agendas, tasks]
  );

  const existingRefSet = useMemo(() => {
    const set = new Set<string>();
    stagedItems.forEach((s) => {
      if (s.sourceRefKey) set.add(s.sourceRefKey);
    });
    (sources?.usedSourceKeys || []).forEach((k) => set.add(k));
    return set;
  }, [stagedItems, sources]);

  const categoriesList = useMemo(
    () => bootstrap?.preferences?.customCategories || bootstrap?.globalLkhConfig?.defaultCategories || ['KBM', 'Tugas Tambahan', 'Tugas Lainnya'],
    [bootstrap]
  );

  const addSourceItem = (item: {
    sourceType: LkhSourceType;
    sourceRefKey?: string | null;
    kegiatan: string;
    uraian: string;
    outputText: string;
    groupLabel?: string;
  }) => {
    if (item.sourceRefKey && stagedItems.some((s) => s.sourceRefKey === item.sourceRefKey)) {
      toast.info('Aktivitas dari sumber ini sudah ada di daftar penyusunan.');
      return;
    }
    setStagedItems((prev) => [
      ...prev,
      {
        clientUid: generateClientUid('lkh'),
        sourceType: item.sourceType,
        sourceRefKey: item.sourceRefKey ?? null,
        groupLabel: item.groupLabel || '',
        kegiatan: item.kegiatan,
        uraian: item.uraian,
        outputText: item.outputText,
        notes: '',
      },
    ]);
    toast.success(`Ditambahkan: ${item.kegiatan}`);
  };

  const handleAddManual = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualUraian.trim()) {
      toast.error('Uraian pekerjaan wajib diisi');
      return;
    }
    addSourceItem({
      sourceType: 'manual',
      sourceRefKey: null,
      kegiatan: (manualCategory || categoriesList[0] || 'Tugas Lainnya').trim(),
      uraian: manualUraian.trim(),
      outputText: manualOutput.trim() || 'Dokumentasi / Laporan',
      groupLabel: manualGroup.trim(),
    });
    setManualUraian('');
    setManualGroup('');
  };

  const moveItem = (index: number, dir: -1 | 1) => {
    const nextIdx = index + dir;
    if (nextIdx < 0 || nextIdx >= stagedItems.length) return;
    setStagedItems((prev) => {
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[nextIdx];
      copy[nextIdx] = temp;
      return copy;
    });
  };

  const removeStagedItem = (item: StagedActivityItem) => {
    const wasPersisted = entries.some((e) => e.clientUid === item.clientUid);
    if (wasPersisted) setRemovedSavedUids((prev) => [...prev, item.clientUid]);
    setStagedItems((prev) => prev.filter((i) => i.clientUid !== item.clientUid));
  };

  const updateStagedField = (clientUid: string, field: keyof StagedActivityItem, value: string) => {
    setStagedItems((prev) =>
      prev.map((item) => (item.clientUid === clientUid ? { ...item, [field]: value } : item))
    );
  };

  const getNextWorkingDate = (fromStr: string): string => {
    const d = new Date(`${fromStr}T00:00:00`);
    const mode = bootstrap?.preferences?.workingDaysMode || 'mon_sat';
    for (let i = 0; i < 14; i++) {
      d.setDate(d.getDate() + 1);
      const dow = d.getDay();
      if (dow === 0) continue;
      if (mode === 'mon_fri' && dow === 6) continue;
      const cand = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
      if (!monthMetrics.holidayDates.has(cand)) return cand;
    }
    return fromStr;
  };

  const handlePersist = async (status: 'draft' | 'saved', andNext = false) => {
    if (stagedItems.length === 0 && removedSavedUids.length === 0) {
      toast.error('Tambahkan minimal 1 aktivitas sebelum menyimpan.');
      return;
    }
    setIsSaving(true);
    try {
      for (const remUid of removedSavedUids) {
        await deleteEntry(remUid);
      }

      const payload: Array<Partial<LkhEntryRecord> & { entryDate: string; kegiatan: string; uraian: string }> =
        stagedItems.map((item, idx) => ({
          clientUid: item.clientUid,
          entryDate: selectedDate,
          groupLabel: item.groupLabel.trim() || null,
          kegiatan: item.kegiatan.trim() || 'Kegiatan',
          uraian: item.uraian.trim(),
          outputText: item.outputText.trim() || null,
          notes: item.notes.trim() || null,
          sortOrder: idx,
          status,
          sourceType: item.sourceType,
          sourceRefKey: item.sourceRefKey ?? null,
        }));

      // Also persist any edits to already-saved items
      for (const item of payload) {
        const already = entries.find((e) => e.clientUid === item.clientUid);
        if (already) {
          await updateEntry(already.clientUid, item);
        }
      }
      const brandNew = payload.filter((p) => !entries.some((e) => e.clientUid === p.clientUid));
      if (brandNew.length > 0) {
        await saveEntries(brandNew);
      }

      toast.success(
        status === 'draft'
          ? 'Draft LKH berhasil disimpan.'
          : navigator.onLine
          ? 'Laporan LKH berhasil disimpan & dijadwalkan sinkronisasi.'
          : 'Laporan LKH disimpan di perangkat (mode offline).'
      );

      if (andNext) {
        const nextDate = getNextWorkingDate(selectedDate);
        setSelectedDate(nextDate);
        setStep(2);
      } else {
        navigate('/dashboard/lkh-generator/riwayat');
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-4 pb-16 md:pb-6">
      {/* 5-Step Progress Stepper */}
      <div className="bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-2xl p-3 shadow-sm">
        <div className="grid grid-cols-5 gap-1.5">
          {STEPS.map((s) => {
            const active = step === s.id;
            const passed = step > s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setStep(s.id)}
                className={`flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 py-2 px-1 rounded-xl text-center transition-all ${
                  active
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : passed
                    ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                    : 'bg-[#F2F6F4] dark:bg-[#182921] text-text-secondary'
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-full text-[11px] font-black flex items-center justify-center shrink-0 ${
                    active ? 'bg-white/20 text-white' : passed ? 'bg-emerald-600 text-white' : 'bg-white dark:bg-[#121D18]'
                  }`}
                >
                  {passed ? <Check size={12} /> : s.id}
                </span>
                <span className="text-[10px] sm:text-xs font-bold leading-tight truncate max-w-full">
                  {s.short}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Holiday Warning Banner */}
      {sources?.isHoliday && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800/50 px-4 py-3 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
          <AlertTriangle size={16} className="shrink-0 mt-0.5 text-amber-600" />
          <div>
            <p className="font-bold">Tanggal ini termasuk hari non-efektif ({sources.holidayReasons.join(', ')}).</p>
            <p className="opacity-85 mt-0.5">
              Anda tetap dapat mencatat aktivitas khusus/lembur secara manual atau memilih tanggal hari kerja lain pada Tahap 1.
            </p>
          </div>
        </div>
      )}

      {/* ════════════ STEP 1: PILIH TANGGAL ════════════ */}
      {step === 1 && (
        <div className="bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-2xl p-4 sm:p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <h2 className="text-base font-extrabold text-text-primary dark:text-text-darkPrimary">
                Tahap 1 — Pilih Tanggal LKH
              </h2>
              <p className="text-xs text-text-secondary">
                Default hari ini. Sistem otomatis membaca jadwal, agenda & tugas sesuai tanggal pilihan.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedDate(todayLocal)}
              className="px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-200"
            >
              Hari Ini
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
            <div>
              <label className="block text-xs font-bold text-text-secondary mb-1.5">Tanggal Laporan</label>
              <div className="relative">
                <Calendar size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-emerald-600 pointer-events-none" />
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="w-full min-h-[44px] pl-10 pr-4 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#182921] text-sm font-bold outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-gradient-to-br from-teal-50 to-emerald-50 dark:from-emerald-950/30 dark:to-teal-950/30 border border-emerald-200/70 dark:border-emerald-800/40">
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                Informasi Hari Terpilih
              </p>
              <p className="text-base font-extrabold text-text-primary dark:text-text-darkPrimary mt-0.5">
                {parsedDate.toLocaleDateString('id-ID', {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}
              </p>
              <p className="text-xs text-text-secondary mt-1">
                {stagedItems.length > 0
                  ? `${stagedItems.length} aktivitas sudah tercatat pada tanggal ini.`
                  : 'Belum ada catatan aktivitas pada tanggal ini.'}
              </p>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="px-5 py-3 rounded-xl bg-emerald-600 text-white font-bold text-xs sm:text-sm hover:bg-emerald-700 active:scale-95 transition-all flex items-center gap-2"
            >
              <span>Lanjut Ambil Sumber Aktivitas</span>
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
      )}

      {/* ════════════ STEP 2: AMBIL SUMBER AKTIVITAS ════════════ */}
      {step === 2 && (
        <div className="bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-2xl p-4 sm:p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold text-text-primary dark:text-text-darkPrimary">
                Tahap 2 — Ambil Sumber Aktivitas ({sources?.hariName || ''}, {selectedDate})
              </h2>
              <p className="text-xs text-text-secondary">
                Pilih aktivitas otomatis dari data MandaApp. Sumber yang sama tidak akan terduplikasi.
              </p>
            </div>
            <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
              {stagedItems.length} aktivitas tersusun
            </span>
          </div>

          {/* 5 Source Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar pb-1">
            {[
              { id: 'jadwal', label: `Jadwal & Jurnal (${(sources?.teachingSchedules.length || 0) + (sources?.jurnals.length || 0) + (sources?.workSchedules.length || 0)})`, icon: <Clock size={14} /> },
              { id: 'agenda', label: `Agenda (${sources?.agendas.length || 0})`, icon: <CalendarDays size={14} /> },
              { id: 'tugas', label: `Tugas (${sources?.additionalTasks.length || 0})`, icon: <ClipboardList size={14} /> },
              { id: 'template', label: `Template (${sources?.templates.length || 0})`, icon: <BookTemplate size={14} /> },
              { id: 'catatan', label: `Catatan (${sources?.notes.filter((n) => !n.isConverted).length || 0})`, icon: <StickyNote size={14} /> },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSourceTab(t.id as any)}
                className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-all ${
                  sourceTab === t.id
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                    : 'bg-[#F2F6F4] dark:bg-[#182921] text-text-secondary border-transparent'
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            ))}
          </div>

          {loadingSources ? (
            <div className="py-10 flex items-center justify-center gap-2 text-xs text-text-secondary">
              <Loader2 size={16} className="animate-spin text-emerald-600" />
              <span>Mengambil sumber aktivitas...</span>
            </div>
          ) : (
            <div className="space-y-2.5">
              {/* TAB: JADWAL & JURNAL */}
              {sourceTab === 'jadwal' && (
                <>
                  {sources?.jurnals && sources.jurnals.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-[11px] font-extrabold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                        Realisasi Jurnal Mengajar Hari Ini (Direkomendasikan)
                      </p>
                      {sources.jurnals.map((j) => {
                        const used = existingRefSet.has(j.sourceRefKey);
                        return (
                          <SourceCard
                            key={j.sourceRefKey}
                            title={j.kegiatan}
                            desc={j.uraian}
                            output={j.output}
                            badge="Jurnal Mengajar"
                            used={used}
                            onAdd={() =>
                              addSourceItem({
                                sourceType: 'jurnal',
                                sourceRefKey: j.sourceRefKey,
                                kegiatan: j.kegiatan,
                                uraian: j.uraian,
                                outputText: j.output,
                                groupLabel: 'Pembelajaran',
                              })
                            }
                          />
                        );
                      })}
                    </div>
                  )}

                  {sources?.teachingSchedules && sources.teachingSchedules.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                        Jadwal Mengajar KBM ({sources.hariName})
                      </p>
                      {sources.teachingSchedules.map((w) => (
                        <SourceCard
                          key={w.sourceRefKey}
                          title={w.kegiatan}
                          desc={w.uraian}
                          output={w.output}
                          badge="Jadwal KBM"
                          used={existingRefSet.has(w.sourceRefKey)}
                          onAdd={() =>
                            addSourceItem({
                              sourceType: 'jadwal',
                              sourceRefKey: w.sourceRefKey,
                              kegiatan: w.kegiatan,
                              uraian: w.uraian,
                              outputText: w.output,
                              groupLabel: 'Pembelajaran',
                            })
                          }
                        />
                      ))}
                    </div>
                  )}

                  {sources?.workSchedules && sources.workSchedules.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-[11px] font-extrabold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                        Jadwal Kerja Pegawai ({sources.hariName})
                      </p>
                      {sources.workSchedules.map((ws) => (
                        <SourceCard
                          key={ws.sourceRefKey}
                          title={ws.kegiatan}
                          desc={ws.uraian}
                          output={ws.output}
                          badge="Jadwal Kerja"
                          used={existingRefSet.has(ws.sourceRefKey)}
                          onAdd={() =>
                            addSourceItem({
                              sourceType: 'jadwal',
                              sourceRefKey: ws.sourceRefKey,
                              kegiatan: ws.kegiatan,
                              uraian: ws.uraian,
                              outputText: ws.output,
                              groupLabel: 'Kerja Rutin',
                            })
                          }
                        />
                      ))}
                    </div>
                  )}

                  {(sources?.teachingSchedules.length || 0) +
                    (sources?.jurnals.length || 0) +
                    (sources?.workSchedules.length || 0) ===
                    0 && (
                    <EmptySourceNotice text="Tidak ditemukan jadwal mengajar atau jadwal kerja rutin untuk hari ini. Anda dapat menambah jadwal di menu Tugas Tambahan & Jadwal Kerja, atau pilih sumber lain / tambah manual." />
                  )}
                </>
              )}

              {/* TAB: AGENDA */}
              {sourceTab === 'agenda' && (
                <>
                  {sources?.agendas && sources.agendas.length > 0 ? (
                    sources.agendas.map((ag) => (
                      <SourceCard
                        key={ag.sourceRefKey}
                        title={ag.title}
                        desc={ag.description}
                        output="Dokumentasi / Daftar Hadir Kegiatan"
                        badge={ag.timeLabel || ag.category}
                        used={existingRefSet.has(ag.sourceRefKey)}
                        onAdd={() =>
                          addSourceItem({
                            sourceType: 'agenda',
                            sourceRefKey: ag.sourceRefKey,
                            kegiatan: ag.title,
                            uraian: ag.description || `Mengikuti kegiatan ${ag.title}.`,
                            outputText: 'Dokumentasi / Laporan Kegiatan',
                            groupLabel: 'Agenda Madrasah',
                          })
                        }
                      />
                    ))
                  ) : (
                    <EmptySourceNotice text="Tidak ada agenda kalender madrasah maupun agenda pribadi di tanggal ini." />
                  )}
                </>
              )}

              {/* TAB: TUGAS TAMBAHAN */}
              {sourceTab === 'tugas' && (
                <>
                  {sources?.additionalTasks && sources.additionalTasks.length > 0 ? (
                    sources.additionalTasks.map((t) => (
                      <SourceCard
                        key={t.sourceRefKey}
                        title={t.kegiatan}
                        desc={t.uraian}
                        output={t.output}
                        badge={t.badge}
                        used={existingRefSet.has(t.sourceRefKey)}
                        onAdd={() =>
                          addSourceItem({
                            sourceType: 'tugas',
                            sourceRefKey: t.sourceRefKey,
                            kegiatan: t.kegiatan,
                            uraian: t.uraian,
                            outputText: t.output,
                            groupLabel: 'Tugas Tambahan',
                          })
                        }
                      />
                    ))
                  ) : (
                    <EmptySourceNotice text="Belum ada tugas tambahan atau jadwal piket aktif untuk hari ini." />
                  )}
                </>
              )}

              {/* TAB: TEMPLATE LAPORAN */}
              {sourceTab === 'template' && (
                <>
                  {sources?.templates && sources.templates.length > 0 ? (
                    sources.templates.map((tpl) => (
                      <SourceCard
                        key={tpl.clientUid}
                        title={tpl.title}
                        desc={tpl.uraianFormat}
                        output={tpl.exampleOutput || 'Dokumentasi'}
                        badge={tpl.isGlobal ? `Global • ${tpl.category}` : tpl.category}
                        used={false}
                        actionLabel="Gunakan Kerangka"
                        onAdd={() => {
                          addSourceItem({
                            sourceType: 'template',
                            sourceRefKey: null,
                            kegiatan: tpl.category || tpl.title,
                            uraian: tpl.uraianFormat,
                            outputText: tpl.exampleOutput || 'Laporan / Dokumentasi',
                            groupLabel: tpl.category,
                          });
                          toast.info('Silakan lengkapi tanda [Placeholder] sesuai kegiatan nyata di Tahap 3.');
                        }}
                      />
                    ))
                  ) : (
                    <EmptySourceNotice text="Belum ada template laporan tersedia." />
                  )}
                </>
              )}

              {/* TAB: CATATAN MANUAL */}
              {sourceTab === 'catatan' && (
                <>
                  {sources?.notes && sources.notes.length > 0 ? (
                    sources.notes.map((n) => (
                      <SourceCard
                        key={n.clientUid}
                        title={n.title}
                        desc={n.content}
                        output={n.outputHint || 'Dokumentasi Kerja'}
                        badge={`${n.noteDate}${n.isConverted ? ' • Sudah Dikonversi' : ''}`}
                        used={existingRefSet.has(`note:${n.id || n.clientUid}:${selectedDate}`)}
                        onAdd={() =>
                          addSourceItem({
                            sourceType: 'catatan',
                            sourceRefKey: `note:${n.id || n.clientUid}:${selectedDate}`,
                            kegiatan: n.title,
                            uraian: n.content,
                            outputText: n.outputHint || 'Dokumentasi Kerja',
                            groupLabel: n.category,
                          })
                        }
                      />
                    ))
                  ) : (
                    <EmptySourceNotice text="Belum ada catatan manual. Anda dapat mencatatnya terlebih dahulu atau menulis langsung di Tahap 3." />
                  )}
                </>
              )}
            </div>
          )}

          <div className="flex items-center justify-between pt-2 border-t border-[#DCE5E0] dark:border-[#273B31]">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="px-4 py-2.5 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] text-xs font-bold"
            >
              Kembali
            </button>
            <button
              type="button"
              onClick={() => setStep(3)}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 text-white font-bold text-xs sm:text-sm hover:bg-emerald-700 flex items-center gap-2"
            >
              <span>Susun & Edit Aktivitas ({stagedItems.length})</span>
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
      )}

      {/* ════════════ STEP 3: SUSUN & EDIT AKTIVITAS ════════════ */}
      {step === 3 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left/Top: Staged List */}
          <div className="lg:col-span-7 bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-2xl p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm sm:text-base font-extrabold text-text-primary dark:text-text-darkPrimary">
                Tahap 3 — Daftar Aktivitas ({stagedItems.length})
              </h2>
              <button
                type="button"
                onClick={() => setStep(2)}
                className="text-xs font-bold text-emerald-600 hover:underline"
              >
                + Ambil Sumber Lain
              </button>
            </div>

            {stagedItems.length === 0 ? (
              <div className="py-8 text-center border-2 border-dashed border-[#DCE5E0] dark:border-[#273B31] rounded-2xl text-xs text-text-secondary">
                Belum ada aktivitas dipilih. Ambil dari Tahap 2 atau tambahkan aktivitas manual di form samping/bawah.
              </div>
            ) : (
              <div className="space-y-3">
                {stagedItems.map((item, idx) => {
                  const sb = SOURCE_BADGE[item.sourceType] || SOURCE_BADGE.manual;
                  return (
                    <div
                      key={item.clientUid}
                      className="rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4]/60 dark:bg-[#182921]/60 p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="w-6 h-6 rounded-lg bg-emerald-600 text-white text-xs font-extrabold flex items-center justify-center">
                            {idx + 1}
                          </span>
                          <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${sb.cls}`}>
                            {sb.label}
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => moveItem(idx, -1)}
                            disabled={idx === 0}
                            className="w-8 h-8 rounded-lg bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] flex items-center justify-center disabled:opacity-40"
                            aria-label="Naikkan urutan"
                          >
                            <ArrowUp size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveItem(idx, 1)}
                            disabled={idx === stagedItems.length - 1}
                            className="w-8 h-8 rounded-lg bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] flex items-center justify-center disabled:opacity-40"
                            aria-label="Turunkan urutan"
                          >
                            <ArrowDown size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeStagedItem(item)}
                            className="w-8 h-8 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600 flex items-center justify-center"
                            aria-label="Hapus dari draft"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={item.kegiatan}
                          onChange={(e) => updateStagedField(item.clientUid, 'kegiatan', e.target.value)}
                          placeholder="Nama Kegiatan / Kategori"
                          className="w-full px-3 py-2 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] text-xs font-bold outline-none focus:border-emerald-500"
                        />
                        <input
                          type="text"
                          value={item.groupLabel}
                          onChange={(e) => updateStagedField(item.clientUid, 'groupLabel', e.target.value)}
                          placeholder="Kelompok (opsional, mis: KBM)"
                          className="w-full px-3 py-2 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] text-xs outline-none focus:border-emerald-500"
                        />
                      </div>

                      <textarea
                        rows={2}
                        value={item.uraian}
                        onChange={(e) => updateStagedField(item.clientUid, 'uraian', e.target.value)}
                        placeholder="Uraian pekerjaan yang dikerjakan..."
                        className="w-full px-3 py-2 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] text-xs outline-none focus:border-emerald-500"
                      />

                      <input
                        type="text"
                        value={item.outputText}
                        onChange={(e) => updateStagedField(item.clientUid, 'outputText', e.target.value)}
                        placeholder="Hasil / Output pekerjaan (opsional)"
                        className="w-full px-3 py-2 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] text-xs outline-none focus:border-emerald-500"
                      />
                    </div>
                  );
                })}
              </div>
            )}

            <div className="flex items-center justify-between pt-2 border-t border-[#DCE5E0] dark:border-[#273B31]">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="px-4 py-2.5 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] text-xs font-bold"
              >
                Kembali
              </button>
              <button
                type="button"
                onClick={() => setStep(4)}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 text-white font-bold text-xs sm:text-sm hover:bg-emerald-700 flex items-center gap-2"
              >
                <Eye size={16} />
                <span>Preview Laporan</span>
              </button>
            </div>
          </div>

          {/* Right/Bottom: Add Manual Activity Form */}
          <form
            onSubmit={handleAddManual}
            className="lg:col-span-5 bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-2xl p-4 shadow-sm space-y-3 h-fit"
          >
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-orange-100 text-orange-700 flex items-center justify-center">
                <FilePlus2 size={16} />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-text-primary dark:text-text-darkPrimary">
                  Tambah Aktivitas Manual
                </h3>
                <p className="text-[11px] text-text-secondary">Untuk kegiatan insidental atau di luar jadwal</p>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-text-secondary mb-1">
                Pilih / Ketik Kegiatan
              </label>
              <input
                type="text"
                list="lkh-categories-datalist"
                value={manualCategory}
                onChange={(e) => setManualCategory(e.target.value)}
                placeholder={categoriesList[0] || 'Mis: Rapat Sekolah'}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#182921] text-xs font-bold outline-none focus:border-emerald-500"
              />
              <datalist id="lkh-categories-datalist">
                {categoriesList.map((cat) => (
                  <option key={cat} value={cat} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-text-secondary mb-1">
                Uraian Pekerjaan
              </label>
              <textarea
                rows={3}
                value={manualUraian}
                onChange={(e) => setManualUraian(e.target.value)}
                placeholder="Deskripsikan pekerjaan nyata yang telah dilakukan..."
                required
                className="w-full p-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#182921] text-xs outline-none focus:border-emerald-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-bold text-text-secondary mb-1">
                  Output / Hasil
                </label>
                <input
                  type="text"
                  value={manualOutput}
                  onChange={(e) => setManualOutput(e.target.value)}
                  placeholder="Laporan / Dokumentasi"
                  className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#182921] text-xs outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-text-secondary mb-1">
                  Kelompok (Opsional)
                </label>
                <input
                  type="text"
                  value={manualGroup}
                  onChange={(e) => setManualGroup(e.target.value)}
                  placeholder="Administrasi / Lainnya"
                  className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#182921] text-xs outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs flex items-center justify-center gap-1.5 active:scale-95 transition-all"
            >
              <Plus size={15} />
              <span>Tambahkan ke Daftar Aktivitas</span>
            </button>
          </form>
        </div>
      )}

      {/* ════════════ STEP 4 & 5: PREVIEW & SIMPAN ════════════ */}
      {(step === 4 || step === 5) && (
        <div className="bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-2xl p-4 sm:p-6 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE5E0] dark:border-[#273B31] pb-3">
            <div>
              <h2 className="text-base font-extrabold text-text-primary dark:text-text-darkPrimary">
                {step === 4 ? 'Tahap 4 — Preview Laporan Harian' : 'Tahap 5 — Simpan Laporan Harian'}
              </h2>
              <p className="text-xs text-text-secondary">
                Periksa kelengkapan identitas, rincian uraian, dan output sebelum menyimpan.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setStep(3)}
              className="px-3 py-1.5 rounded-xl bg-[#F2F6F4] dark:bg-[#182921] text-xs font-bold"
            >
              Ubah Aktivitas
            </button>
          </div>

          {/* Preview Sheet */}
          <div className="rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] p-4 bg-[#FAFDFC] dark:bg-[#0D1712] space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs border-b border-[#DCE5E0] dark:border-[#273B31] pb-3">
              <div>
                <span className="text-text-secondary">Nama Pegawai: </span>
                <span className="font-bold text-text-primary dark:text-text-darkPrimary">
                  {bootstrap?.employee?.name || bootstrap?.user?.name || '-'}
                </span>
              </div>
              <div>
                <span className="text-text-secondary">NIP / Identitas: </span>
                <span className="font-bold">{bootstrap?.employee?.nip || '-'}</span>
              </div>
              <div>
                <span className="text-text-secondary">Jabatan / Unit: </span>
                <span className="font-bold">
                  {bootstrap?.employee?.position || bootstrap?.preferences?.unitKerja || '-'}
                </span>
              </div>
              <div>
                <span className="text-text-secondary">Tanggal LKH: </span>
                <span className="font-bold text-emerald-700 dark:text-emerald-400">
                  {parsedDate.toLocaleDateString('id-ID', {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })}
                </span>
              </div>
            </div>

            {stagedItems.length === 0 ? (
              <p className="text-xs text-center text-text-secondary py-6">
                Belum ada aktivitas untuk dipratinjau.
              </p>
            ) : (
              <div className="space-y-2.5">
                {stagedItems.map((item, idx) => {
                  const sb = SOURCE_BADGE[item.sourceType] || SOURCE_BADGE.manual;
                  return (
                    <div
                      key={item.clientUid}
                      className="flex items-start gap-3 p-3 rounded-xl bg-white dark:bg-[#121D18] border border-[#DCE5E0]/80 dark:border-[#273B31]"
                    >
                      <span className="w-6 h-6 rounded-lg bg-emerald-600 text-white text-xs font-black flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-extrabold text-text-primary dark:text-text-darkPrimary">
                            {item.kegiatan}
                          </span>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${sb.cls}`}>
                            {sb.label}
                          </span>
                          {item.groupLabel && (
                            <span className="text-[10px] font-semibold text-text-secondary bg-gray-100 dark:bg-gray-800 px-2 py-0.5 rounded-full">
                              {item.groupLabel}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-text-secondary mt-1 leading-relaxed">{item.uraian}</p>
                        {item.outputText && (
                          <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 mt-1">
                            Output: {item.outputText}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Save Actions */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 pt-2">
            <button
              type="button"
              disabled={isSaving}
              onClick={() => handlePersist('draft', false)}
              className="px-4 py-3 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold text-xs flex items-center justify-center gap-2"
            >
              <Save size={15} />
              <span>Simpan sebagai Draft</span>
            </button>

            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                disabled={isSaving}
                onClick={() => handlePersist('saved', false)}
                className="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm disabled:opacity-60"
              >
                {isSaving ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={16} />}
                <span>Simpan Laporan</span>
              </button>

              <button
                type="button"
                disabled={isSaving}
                onClick={() => handlePersist('saved', true)}
                className="px-5 py-3 rounded-xl bg-gradient-to-r from-teal-700 to-blue-700 hover:opacity-95 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm disabled:opacity-60"
              >
                <Sparkles size={15} />
                <span>Simpan &amp; Lanjut Tanggal Berikutnya</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const SourceCard: React.FC<{
  title: string;
  desc: string;
  output: string;
  badge: string;
  used: boolean;
  actionLabel?: string;
  onAdd: () => void;
}> = ({ title, desc, output, badge, used, actionLabel = 'Tambahkan', onAdd }) => (
  <div
    className={`rounded-2xl border p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition-all ${
      used
        ? 'bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/40'
        : 'bg-[#F2F6F4]/70 dark:bg-[#182921] border-[#DCE5E0] dark:border-[#273B31]'
    }`}
  >
    <div className="min-w-0">
      <div className="flex items-center gap-1.5 flex-wrap mb-1">
        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] text-text-secondary">
          {badge}
        </span>
        {used && (
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
            Sudah diambil
          </span>
        )}
      </div>
      <p className="text-xs font-extrabold text-text-primary dark:text-text-darkPrimary">{title}</p>
      <p className="text-xs text-text-secondary line-clamp-2 mt-0.5">{desc}</p>
      <p className="text-[10.5px] font-semibold text-emerald-700 dark:text-emerald-400 mt-1">
        Output: {output}
      </p>
    </div>

    <button
      type="button"
      disabled={used}
      onClick={onAdd}
      className={`shrink-0 px-3.5 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
        used
          ? 'bg-emerald-100 text-emerald-700 cursor-not-allowed'
          : 'bg-emerald-600 hover:bg-emerald-700 text-white active:scale-95'
      }`}
    >
      {used ? <Check size={14} /> : <Plus size={14} />}
      <span>{used ? 'Terambil' : actionLabel}</span>
    </button>
  </div>
);

const EmptySourceNotice: React.FC<{ text: string }> = ({ text }) => (
  <div className="py-8 px-4 text-center rounded-2xl border-2 border-dashed border-[#DCE5E0] dark:border-[#273B31] text-xs text-text-secondary flex flex-col items-center gap-2">
    <BookOpen size={24} className="opacity-40" />
    <p className="max-w-md">{text}</p>
  </div>
);
