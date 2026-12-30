import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '../../contexts/AuthContext';
import { apiClient } from '../../lib/api';
import {
  clearSyncedLkhCacheForUser,
  generateClientUid,
  getLocalAgendas,
  getLocalEntries,
  getLocalNotes,
  getLocalTasks,
  getLocalTemplates,
  getLocalWorkSchedules,
  lkhDbOps,
  resetLkhSyncCursorForUser,
} from '../../lib/lkhOfflineDb';
import {
  ensureLkhSyncListeners,
  getLkhSyncSnapshot,
  hydrateFromServerBootstrap,
  notifyLkhDataChanged,
  resolveLkhConflict,
  saveLkhEntriesOfflineFirst,
  setActiveLkhSyncUser,
  subscribeLkhSync,
  syncLkhNow,
  type LkhSyncSnapshot,
} from '../../lib/lkhSyncEngine';
import type {
  LkhAdditionalTaskRecord,
  LkhAgendaRecord,
  LkhBootstrapPayload,
  LkhConflictItem,
  LkhEntryRecord,
  LkhNoteRecord,
  LkhTemplateRecord,
  LkhWorkScheduleRecord,
} from '../../pages/lkh/types';

export interface MonthlyLkhMetrics {
  month: number;
  year: number;
  todayStr: string;
  todayCount: number;
  todaySavedCount: number;
  todayDraftCount: number;
  filledDays: number;
  targetActiveDays: number;
  totalMonthEntries: number;
  progressPct: number;
  filledDates: Set<string>;
  draftDates: Set<string>;
  holidayDates: Set<string>;
  holidayLabels: Map<string, string[]>;
  recentEntries: LkhEntryRecord[];
  upcomingAgendas: Array<{
    id: string;
    title: string;
    date: string;
    endDate?: string | null;
    category: string;
    isHoliday: boolean;
    origin: 'madrasah' | 'personal';
  }>;
  pendingTasks: LkhAdditionalTaskRecord[];
}

export function isHolidayMatch(cat?: string | null, status?: string | null, flag?: boolean): boolean {
  if (flag) return true;
  const c = (cat || '').toLowerCase();
  const s = (status || '').toLowerCase();
  return c === 'holiday' || s.includes('libur') || s.includes('cuti');
}

export function computeMonthlyMetrics(
  month: number,
  year: number,
  entries: LkhEntryRecord[],
  bootstrap: LkhBootstrapPayload | null,
  agendas: LkhAgendaRecord[],
  tasks: LkhAdditionalTaskRecord[]
): MonthlyLkhMetrics {
  const mStr = String(month + 1).padStart(2, '0');
  const totalDays = new Date(year, month + 1, 0).getDate();
  const startStr = `${year}-${mStr}-01`;
  const endStr = `${year}-${mStr}-${String(totalDays).padStart(2, '0')}`;

  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;

  const holidayDates = new Set<string>();
  const holidayLabels = new Map<string, string[]>();

  const markRange = (start: string, end: string | null | undefined, label: string, isHoliday: boolean) => {
    const s = new Date(`${start}T00:00:00`);
    const e = new Date(`${end || start}T00:00:00`);
    if (isNaN(s.getTime()) || isNaN(e.getTime())) return;
    for (let d = new Date(s); d <= e; d.setDate(d.getDate() + 1)) {
      if (d.getFullYear() === year && d.getMonth() === month) {
        const ds = `${year}-${mStr}-${String(d.getDate()).padStart(2, '0')}`;
        if (isHoliday) {
          holidayDates.add(ds);
          const cur = holidayLabels.get(ds) || [];
          cur.push(label);
          holidayLabels.set(ds, cur);
        }
      }
    }
  };

  for (const ev of bootstrap?.references?.schoolEvents || []) {
    if (isHolidayMatch(ev.category)) markRange(ev.eventDate, ev.endDate, ev.title, true);
  }
  for (const ag of agendas) {
    if (isHolidayMatch(ag.category, ag.status, ag.isHoliday)) {
      markRange(ag.eventDate, ag.endDate, ag.title, true);
    }
  }

  const mode = bootstrap?.preferences?.workingDaysMode || 'mon_sat';
  let targetActiveDays = 0;
  for (let day = 1; day <= totalDays; day++) {
    const dow = new Date(year, month, day).getDay();
    if (dow === 0) continue;
    if (mode === 'mon_fri' && dow === 6) continue;
    const ds = `${year}-${mStr}-${String(day).padStart(2, '0')}`;
    if (holidayDates.has(ds)) continue;
    targetActiveDays++;
  }

  const monthEntries = entries.filter((e) => e.entryDate >= startStr && e.entryDate <= endStr);
  const filledDates = new Set(monthEntries.filter((e) => e.status === 'saved').map((e) => e.entryDate));
  const draftDates = new Set(
    monthEntries.filter((e) => e.status === 'draft' && !filledDates.has(e.entryDate)).map((e) => e.entryDate)
  );
  const todayEntries = monthEntries.filter((e) => e.entryDate === todayStr);

  const upcomingAgendas = [
    ...(bootstrap?.references?.schoolEvents || [])
      .filter((e) => (e.endDate || e.eventDate) >= todayStr)
      .map((e) => ({
        id: e.id,
        title: e.title,
        date: e.eventDate,
        endDate: e.endDate,
        category: e.category,
        isHoliday: isHolidayMatch(e.category),
        origin: 'madrasah' as const,
      })),
    ...agendas
      .filter((a) => (a.endDate || a.eventDate) >= todayStr)
      .map((a) => ({
        id: a.clientUid,
        title: a.title,
        date: a.eventDate,
        endDate: a.endDate,
        category: a.status || a.category,
        isHoliday: isHolidayMatch(a.category, a.status, a.isHoliday),
        origin: 'personal' as const,
      })),
  ]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 6);

  return {
    month,
    year,
    todayStr,
    todayCount: todayEntries.length,
    todaySavedCount: todayEntries.filter((e) => e.status === 'saved').length,
    todayDraftCount: todayEntries.filter((e) => e.status === 'draft').length,
    filledDays: filledDates.size,
    targetActiveDays,
    totalMonthEntries: monthEntries.length,
    progressPct: targetActiveDays > 0 ? Math.min(100, Math.round((filledDates.size / targetActiveDays) * 100)) : 0,
    filledDates,
    draftDates,
    holidayDates,
    holidayLabels,
    recentEntries: entries.slice(0, 6),
    upcomingAgendas,
    pendingTasks: tasks.filter((t) => t.status !== 'selesai'),
  };
}

interface LkhContextValue {
  userId: string;
  userRole: string;
  loading: boolean;
  bootstrap: LkhBootstrapPayload | null;
  entries: LkhEntryRecord[];
  notes: LkhNoteRecord[];
  agendas: LkhAgendaRecord[];
  tasks: LkhAdditionalTaskRecord[];
  workSchedules: LkhWorkScheduleRecord[];
  templates: LkhTemplateRecord[];
  syncSnap: LkhSyncSnapshot;
  activeMonth: number;
  activeYear: number;
  setActiveMonthYear: (month: number, year: number) => void;
  triggerSync: () => Promise<void>;
  refreshAll: () => Promise<void>;
  resolveConflict: (c: LkhConflictItem, choice: 'local' | 'server' | 'both') => Promise<void>;
  saveEntries: (
    items: Array<Partial<LkhEntryRecord> & { entryDate: string; kegiatan: string; uraian: string }>
  ) => Promise<LkhEntryRecord[]>;
  updateEntry: (clientUid: string, patch: Partial<LkhEntryRecord>) => Promise<void>;
  deleteEntry: (clientUid: string) => Promise<void>;
  duplicateEntry: (entry: LkhEntryRecord, targetDate?: string) => Promise<void>;
  saveNote: (note: Partial<LkhNoteRecord> & { noteDate: string; title: string; content: string }) => Promise<void>;
  deleteNote: (clientUid: string) => Promise<void>;
  convertNoteToEntry: (note: LkhNoteRecord, targetDate?: string) => Promise<void>;
  saveAgenda: (agenda: Partial<LkhAgendaRecord> & { title: string; eventDate: string }) => Promise<void>;
  deleteAgenda: (clientUid: string) => Promise<void>;
  saveTask: (task: Partial<LkhAdditionalTaskRecord> & { namaTugas: string }) => Promise<void>;
  deleteTask: (clientUid: string) => Promise<void>;
  saveWorkSchedule: (
    ws: Partial<LkhWorkScheduleRecord> & { dayOfWeek: number; startTime: string; endTime: string; activityTitle: string }
  ) => Promise<void>;
  deleteWorkSchedule: (clientUid: string) => Promise<void>;
  createTemplate: (tpl: {
    title: string;
    category: string;
    uraianFormat: string;
    exampleOutput?: string;
    isGlobal?: boolean;
    scopeRole?: string | null;
    isActive?: boolean;
  }) => Promise<void>;
  updateTemplate: (id: string, patch: Partial<LkhTemplateRecord>) => Promise<void>;
  deleteTemplate: (id: string) => Promise<void>;
  duplicateTemplate: (id: string) => Promise<void>;
}

const LkhContext = createContext<LkhContextValue | null>(null);

export const LkhProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const userId = user?.id || '';
  const userRole = user?.role || 'guru';

  const now = new Date();
  const [activeMonth, setActiveMonth] = useState(now.getMonth());
  const [activeYear, setActiveYear] = useState(now.getFullYear());

  const [loading, setLoading] = useState(true);
  const [bootstrap, setBootstrap] = useState<LkhBootstrapPayload | null>(null);
  const [entries, setEntries] = useState<LkhEntryRecord[]>([]);
  const [notes, setNotes] = useState<LkhNoteRecord[]>([]);
  const [agendas, setAgendas] = useState<LkhAgendaRecord[]>([]);
  const [tasks, setTasks] = useState<LkhAdditionalTaskRecord[]>([]);
  const [workSchedules, setWorkSchedules] = useState<LkhWorkScheduleRecord[]>([]);
  const [templates, setTemplates] = useState<LkhTemplateRecord[]>([]);
  const [syncSnap, setSyncSnap] = useState<LkhSyncSnapshot>({
    status: 'idle',
    isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
    localOnly: 0,
    pending: 0,
    syncing: 0,
    failed: 0,
    totalUnsynced: 0,
    lastSyncDateIso: null,
    lastError: null,
    conflicts: [],
  });

  const loadFromLocalDb = useCallback(async () => {
    if (!userId) return;
    const [b, e, n, a, t, ws, tpl, snap] = await Promise.all([
      lkhDbOps.getBootstrapCache(userId),
      getLocalEntries(userId),
      getLocalNotes(userId),
      getLocalAgendas(userId),
      getLocalTasks(userId),
      getLocalWorkSchedules(userId),
      getLocalTemplates(userId),
      getLkhSyncSnapshot(userId),
    ]);
    if (b) setBootstrap(b);
    setEntries(e);
    setNotes(n);
    setAgendas(a);
    setTasks(t);
    setWorkSchedules(ws);
    setTemplates(tpl);
    setSyncSnap(snap);
  }, [userId]);

  const refreshAll = useCallback(async () => {
    if (!userId) return;
    if (navigator.onLine) {
      await syncLkhNow(userId).catch(() => {});
    }
    await loadFromLocalDb();
  }, [userId, loadFromLocalDb]);

  useEffect(() => {
    if (!userId) return;
    setActiveLkhSyncUser(userId);
    ensureLkhSyncListeners();

    const unsub = subscribeLkhSync(() => {
      loadFromLocalDb();
    });

    (async () => {
      setLoading(true);
      await loadFromLocalDb();
      setLoading(false);
      if (navigator.onLine) {
        await hydrateFromServerBootstrap(userId).catch(() => {});
        await syncLkhNow(userId).catch(() => {});
        await loadFromLocalDb();
      }
    })();

    return () => {
      unsub();
    };
  }, [userId, loadFromLocalDb]);

  // Listen to Service Worker background sync + employee relink/unlink events
  useEffect(() => {
    if (typeof navigator === 'undefined') return;
    const handler = (ev: MessageEvent) => {
      if (ev.data?.type === 'TRIGGER_SYNC' && userId && navigator.onLine) {
        syncLkhNow(userId);
      }
    };
    const onEmployeeLinked = async () => {
      if (!userId) return;
      await resetLkhSyncCursorForUser(userId).catch(() => {});
      if (navigator.onLine) {
        await hydrateFromServerBootstrap(userId).catch(() => {});
        await syncLkhNow(userId).catch(() => {});
      }
      await loadFromLocalDb();
    };
    const onEmployeeUnlinked = async () => {
      if (!userId) return;
      await clearSyncedLkhCacheForUser(userId).catch(() => {});
      if (navigator.onLine) {
        await hydrateFromServerBootstrap(userId).catch(() => {});
      }
      await loadFromLocalDb();
    };

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', handler);
    }
    window.addEventListener('mandaapp:employee-linked', onEmployeeLinked);
    window.addEventListener('mandaapp:employee-unlinked', onEmployeeUnlinked);
    return () => {
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', handler);
      }
      window.removeEventListener('mandaapp:employee-linked', onEmployeeLinked);
      window.removeEventListener('mandaapp:employee-unlinked', onEmployeeUnlinked);
    };
  }, [userId, loadFromLocalDb]);

  const triggerSync = useCallback(async () => {
    if (!userId) return;
    if (!navigator.onLine) {
      toast.info('Perangkat sedang offline. Perubahan tersimpan aman dan akan dikirim saat online.');
      return;
    }
    const res = await syncLkhNow(userId);
    if (res.ok) {
      if (res.conflicts.length > 0) {
        toast.warning(`${res.conflicts.length} konflik data terdeteksi — silakan pilih versi yang dipertahankan.`);
      } else {
        toast.success(`Sinkronisasi selesai (↑${res.pushed} dikirim, ↓${res.pulled} diterima)`);
      }
    } else if (res.error) {
      toast.error(res.error);
    }
  }, [userId]);

  const resolveConflict = useCallback(
    async (c: LkhConflictItem, choice: 'local' | 'server' | 'both') => {
      if (!userId) return;
      await resolveLkhConflict(userId, c, choice);
      await loadFromLocalDb();
      toast.success('Konflik data diselesaikan.');
    },
    [userId, loadFromLocalDb]
  );

  // ═══ Mutations (Offline-First) ═══

  const saveEntries = useCallback(
    async (items: Array<Partial<LkhEntryRecord> & { entryDate: string; kegiatan: string; uraian: string }>) => {
      const saved = await saveLkhEntriesOfflineFirst(userId, bootstrap?.employee?.id || null, items);
      await loadFromLocalDb();
      return saved;
    },
    [userId, bootstrap?.employee?.id, loadFromLocalDb]
  );

  const updateEntry = useCallback(
    async (clientUid: string, patch: Partial<LkhEntryRecord>) => {
      const existing = await lkhDbOps.getEntry(clientUid);
      if (!existing || existing.userId !== userId) return;
      await lkhDbOps.putEntry({
        ...existing,
        ...patch,
        syncStatus: navigator.onLine ? 'pending' : 'local_only',
        updatedAt: new Date().toISOString(),
      });
      notifyLkhDataChanged();
      if (navigator.onLine) syncLkhNow(userId).catch(() => {});
    },
    [userId]
  );

  const deleteEntry = useCallback(
    async (clientUid: string) => {
      const existing = await lkhDbOps.getEntry(clientUid);
      if (!existing || existing.userId !== userId) return;
      const nowIso = new Date().toISOString();
      await lkhDbOps.putEntry({
        ...existing,
        deletedAt: nowIso,
        syncStatus: navigator.onLine ? 'pending' : 'local_only',
        updatedAt: nowIso,
      });
      notifyLkhDataChanged();
      if (navigator.onLine) syncLkhNow(userId).catch(() => {});
    },
    [userId]
  );

  const duplicateEntry = useCallback(
    async (entry: LkhEntryRecord, targetDate?: string) => {
      await saveEntries([
        {
          entryDate: targetDate || entry.entryDate,
          groupLabel: entry.groupLabel,
          kegiatan: entry.kegiatan,
          uraian: entry.uraian,
          outputText: entry.outputText,
          notes: entry.notes,
          status: 'draft',
          sourceType: entry.sourceType,
          sourceRefKey: null,
        },
      ]);
    },
    [saveEntries]
  );

  const saveNote = useCallback(
    async (note: Partial<LkhNoteRecord> & { noteDate: string; title: string; content: string }) => {
      const existing = note.clientUid ? await lkhDbOps.getNote(note.clientUid) : null;
      const nowIso = new Date().toISOString();
      await lkhDbOps.putNote({
        ...(existing || {}),
        id: existing?.id,
        clientUid: note.clientUid || generateClientUid('note'),
        userId,
        noteDate: note.noteDate,
        title: note.title.trim(),
        content: note.content.trim(),
        category: note.category || 'Tugas Lainnya',
        outputHint: note.outputHint ?? null,
        isConverted: note.isConverted ?? existing?.isConverted ?? false,
        convertedLkhId: note.convertedLkhId ?? existing?.convertedLkhId ?? null,
        serverVersion: existing?.serverVersion || 1,
        expectedServerVersion: existing?.serverVersion,
        syncStatus: navigator.onLine ? 'pending' : 'local_only',
        updatedAt: nowIso,
        deletedAt: null,
      });
      notifyLkhDataChanged();
      if (navigator.onLine) syncLkhNow(userId).catch(() => {});
    },
    [userId]
  );

  const deleteNote = useCallback(
    async (clientUid: string) => {
      const existing = await lkhDbOps.getNote(clientUid);
      if (!existing || existing.userId !== userId) return;
      const nowIso = new Date().toISOString();
      await lkhDbOps.putNote({
        ...existing,
        deletedAt: nowIso,
        syncStatus: navigator.onLine ? 'pending' : 'local_only',
        updatedAt: nowIso,
      });
      notifyLkhDataChanged();
      if (navigator.onLine) syncLkhNow(userId).catch(() => {});
    },
    [userId]
  );

  const convertNoteToEntry = useCallback(
    async (note: LkhNoteRecord, targetDate?: string) => {
      const entryDate = targetDate || note.noteDate;
      const [saved] = await saveEntries([
        {
          entryDate,
          kegiatan: note.title,
          uraian: note.content,
          outputText: note.outputHint || 'Dokumentasi / Catatan Kerja',
          status: 'draft',
          sourceType: 'catatan',
          sourceRefKey: `note:${note.id || note.clientUid}:${entryDate}`,
        },
      ]);
      await lkhDbOps.putNote({
        ...note,
        isConverted: true,
        convertedLkhId: saved?.id || null,
        syncStatus: navigator.onLine ? 'pending' : 'local_only',
        updatedAt: new Date().toISOString(),
      });
      notifyLkhDataChanged();
      if (navigator.onLine) syncLkhNow(userId).catch(() => {});
    },
    [userId, saveEntries]
  );

  const saveAgenda = useCallback(
    async (agenda: Partial<LkhAgendaRecord> & { title: string; eventDate: string }) => {
      const existing = agenda.clientUid ? await lkhDbOps.getAgenda(agenda.clientUid) : null;
      const nowIso = new Date().toISOString();
      await lkhDbOps.putAgenda({
        ...(existing || {}),
        id: existing?.id,
        clientUid: agenda.clientUid || generateClientUid('agenda'),
        userId,
        title: agenda.title.trim(),
        description: agenda.description ?? null,
        eventDate: agenda.eventDate,
        endDate: agenda.endDate || null,
        startTime: agenda.startTime || null,
        endTime: agenda.endTime || null,
        location: agenda.location || null,
        category: agenda.category || 'Kegiatan',
        status: agenda.status || 'Terjadwal',
        isHoliday: Boolean(agenda.isHoliday) || isHolidayMatch(agenda.category, agenda.status),
        reminderMinutes: agenda.reminderMinutes ?? null,
        serverVersion: existing?.serverVersion || 1,
        expectedServerVersion: existing?.serverVersion,
        syncStatus: navigator.onLine ? 'pending' : 'local_only',
        updatedAt: nowIso,
        deletedAt: null,
      });
      notifyLkhDataChanged();
      if (navigator.onLine) syncLkhNow(userId).catch(() => {});
    },
    [userId]
  );

  const deleteAgenda = useCallback(
    async (clientUid: string) => {
      const existing = await lkhDbOps.getAgenda(clientUid);
      if (!existing || existing.userId !== userId) return;
      const nowIso = new Date().toISOString();
      await lkhDbOps.putAgenda({
        ...existing,
        deletedAt: nowIso,
        syncStatus: navigator.onLine ? 'pending' : 'local_only',
        updatedAt: nowIso,
      });
      notifyLkhDataChanged();
      if (navigator.onLine) syncLkhNow(userId).catch(() => {});
    },
    [userId]
  );

  const saveTask = useCallback(
    async (task: Partial<LkhAdditionalTaskRecord> & { namaTugas: string }) => {
      const existing = task.clientUid ? await lkhDbOps.getTask(task.clientUid) : null;
      const nowIso = new Date().toISOString();
      await lkhDbOps.putTask({
        ...(existing || {}),
        id: existing?.id,
        clientUid: task.clientUid || generateClientUid('task'),
        userId,
        kbmTugasId: task.kbmTugasId ?? existing?.kbmTugasId ?? null,
        namaTugas: task.namaTugas.trim(),
        jabatanTerkait: task.jabatanTerkait ?? null,
        kategori: task.kategori || 'Tugas Tambahan',
        periode: task.periode ?? null,
        startDate: task.startDate || null,
        endDate: task.endDate || null,
        responsibilityDesc: task.responsibilityDesc ?? null,
        defaultOutput: task.defaultOutput ?? null,
        status: task.status || 'berjalan',
        dayPatterns: Array.isArray(task.dayPatterns) ? task.dayPatterns : [],
        serverVersion: existing?.serverVersion || 1,
        expectedServerVersion: existing?.serverVersion,
        syncStatus: navigator.onLine ? 'pending' : 'local_only',
        updatedAt: nowIso,
        deletedAt: null,
      });
      notifyLkhDataChanged();
      if (navigator.onLine) syncLkhNow(userId).catch(() => {});
    },
    [userId]
  );

  const deleteTask = useCallback(
    async (clientUid: string) => {
      const existing = await lkhDbOps.getTask(clientUid);
      if (!existing || existing.userId !== userId) return;
      const nowIso = new Date().toISOString();
      await lkhDbOps.putTask({
        ...existing,
        deletedAt: nowIso,
        syncStatus: navigator.onLine ? 'pending' : 'local_only',
        updatedAt: nowIso,
      });
      notifyLkhDataChanged();
      if (navigator.onLine) syncLkhNow(userId).catch(() => {});
    },
    [userId]
  );

  const saveWorkSchedule = useCallback(
    async (
      ws: Partial<LkhWorkScheduleRecord> & {
        dayOfWeek: number;
        startTime: string;
        endTime: string;
        activityTitle: string;
      }
    ) => {
      const existing = ws.clientUid ? await lkhDbOps.getWorkSchedule(ws.clientUid) : null;
      const nowIso = new Date().toISOString();
      await lkhDbOps.putWorkSchedule({
        ...(existing || {}),
        id: existing?.id,
        clientUid: ws.clientUid || generateClientUid('ws'),
        userId,
        dayOfWeek: Number(ws.dayOfWeek),
        scheduleType: ws.scheduleType || 'rutin',
        shiftName: ws.shiftName ?? null,
        unitKerja: ws.unitKerja ?? null,
        location: ws.location ?? null,
        startTime: ws.startTime,
        endTime: ws.endTime,
        activityTitle: ws.activityTitle.trim(),
        description: ws.description ?? null,
        color: ws.color || '#059669',
        isActive: ws.isActive ?? true,
        serverVersion: existing?.serverVersion || 1,
        expectedServerVersion: existing?.serverVersion,
        syncStatus: navigator.onLine ? 'pending' : 'local_only',
        updatedAt: nowIso,
        deletedAt: null,
      });
      notifyLkhDataChanged();
      if (navigator.onLine) syncLkhNow(userId).catch(() => {});
    },
    [userId]
  );

  const deleteWorkSchedule = useCallback(
    async (clientUid: string) => {
      const existing = await lkhDbOps.getWorkSchedule(clientUid);
      if (!existing || existing.userId !== userId) return;
      const nowIso = new Date().toISOString();
      await lkhDbOps.putWorkSchedule({
        ...existing,
        deletedAt: nowIso,
        syncStatus: navigator.onLine ? 'pending' : 'local_only',
        updatedAt: nowIso,
      });
      notifyLkhDataChanged();
      if (navigator.onLine) syncLkhNow(userId).catch(() => {});
    },
    [userId]
  );

  // Personal templates work offline-first too; global admin templates require online admin session
  const createTemplate = useCallback(
    async (tpl: any) => {
      if (tpl.isGlobal && navigator.onLine) {
        const created = await apiClient<any>('/lkh/templates', { method: 'POST', data: tpl });
        await lkhDbOps.putTemplate({ ...created, syncStatus: 'synced' });
        await loadFromLocalDb();
        return;
      }
      const nowIso = new Date().toISOString();
      await lkhDbOps.putTemplate({
        clientUid: generateClientUid('tpl'),
        userId,
        isGlobal: false,
        scopeRole: tpl.scopeRole || null,
        title: tpl.title.trim(),
        category: tpl.category || 'Kegiatan Khusus',
        uraianFormat: tpl.uraianFormat.trim(),
        exampleOutput: tpl.exampleOutput || null,
        isActive: tpl.isActive ?? true,
        usageCount: 0,
        serverVersion: 1,
        syncStatus: navigator.onLine ? 'pending' : 'local_only',
        updatedAt: nowIso,
        deletedAt: null,
      });
      notifyLkhDataChanged();
      if (navigator.onLine) syncLkhNow(userId).catch(() => {});
    },
    [userId, loadFromLocalDb]
  );

  const updateTemplate = useCallback(
    async (idOrUid: string, patch: Partial<LkhTemplateRecord>) => {
      const target = templates.find((t) => t.id === idOrUid || t.clientUid === idOrUid);
      if (!target) return;
      if (target.isGlobal) {
        const updated = await apiClient<any>(`/lkh/templates/${target.id}`, { method: 'PUT', data: patch });
        await lkhDbOps.putTemplate({ ...updated, syncStatus: 'synced' });
        await loadFromLocalDb();
        return;
      }
      await lkhDbOps.putTemplate({
        ...target,
        ...patch,
        syncStatus: navigator.onLine ? 'pending' : 'local_only',
        updatedAt: new Date().toISOString(),
      });
      notifyLkhDataChanged();
      if (navigator.onLine) syncLkhNow(userId).catch(() => {});
    },
    [userId, templates, loadFromLocalDb]
  );

  const deleteTemplate = useCallback(
    async (idOrUid: string) => {
      const target = templates.find((t) => t.id === idOrUid || t.clientUid === idOrUid);
      if (!target) return;
      if (target.isGlobal) {
        await apiClient(`/lkh/templates/${target.id}`, { method: 'DELETE' });
        await lkhDbOps.putTemplate({
          ...target,
          deletedAt: new Date().toISOString(),
          syncStatus: 'synced',
        });
        await loadFromLocalDb();
        return;
      }
      const nowIso = new Date().toISOString();
      await lkhDbOps.putTemplate({
        ...target,
        deletedAt: nowIso,
        syncStatus: navigator.onLine ? 'pending' : 'local_only',
        updatedAt: nowIso,
      });
      notifyLkhDataChanged();
      if (navigator.onLine) syncLkhNow(userId).catch(() => {});
    },
    [userId, templates, loadFromLocalDb]
  );

  const duplicateTemplate = useCallback(
    async (idOrUid: string) => {
      const orig = templates.find((t) => t.id === idOrUid || t.clientUid === idOrUid);
      if (!orig) return;
      await createTemplate({
        title: `${orig.title} (Salinan)`,
        category: orig.category,
        uraianFormat: orig.uraianFormat,
        exampleOutput: orig.exampleOutput,
        scopeRole: orig.scopeRole,
        isActive: true,
        isGlobal: false,
      });
    },
    [templates, createTemplate]
  );

  const setActiveMonthYear = useCallback((month: number, year: number) => {
    setActiveMonth(month);
    setActiveYear(year);
  }, []);

  return (
    <LkhContext.Provider
      value={{
        userId,
        userRole,
        loading,
        bootstrap,
        entries,
        notes,
        agendas,
        tasks,
        workSchedules,
        templates,
        syncSnap,
        activeMonth,
        activeYear,
        setActiveMonthYear,
        triggerSync,
        refreshAll,
        resolveConflict,
        saveEntries,
        updateEntry,
        deleteEntry,
        duplicateEntry,
        saveNote,
        deleteNote,
        convertNoteToEntry,
        saveAgenda,
        deleteAgenda,
        saveTask,
        deleteTask,
        saveWorkSchedule,
        deleteWorkSchedule,
        createTemplate,
        updateTemplate,
        deleteTemplate,
        duplicateTemplate,
      }}
    >
      {children}
    </LkhContext.Provider>
  );
};

export function useLkh() {
  const ctx = useContext(LkhContext);
  if (!ctx) throw new Error('useLkh must be used within LkhProvider');
  return ctx;
}
