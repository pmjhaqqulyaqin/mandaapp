/**
 * lkhOfflineDb.ts — IndexedDB dedicated offline-first storage for LKH Generator.
 *
 * Security & Isolation:
 * - Stored in separate IndexedDB database `simanda-lkh` (no version conflict with `simanda-offline`).
 * - Every record is tagged & filtered by `userId` so multi-account usage on one device is strictly isolated.
 * - Never stores plaintext credentials or tokens.
 * - Never auto-deletes unsynced user data on logout.
 */

import type {
  LkhAdditionalTaskRecord,
  LkhAgendaRecord,
  LkhBootstrapPayload,
  LkhConflictItem,
  LkhDateSourcesResponse,
  LkhEntryRecord,
  LkhNoteRecord,
  LkhTemplateRecord,
  LkhWorkScheduleRecord,
} from '../pages/lkh/types';

const LKH_DB_NAME = 'simanda-lkh';
const LKH_DB_VERSION = 1;

export type LkhStoreName =
  | 'entries'
  | 'notes'
  | 'agendas'
  | 'tasks'
  | 'workSchedules'
  | 'templates'
  | 'bootstrapCache'
  | 'syncMeta';

export interface LkhSyncMeta {
  userId: string;
  lastSyncTimestamp: number;
  lastSyncDateIso: string | null;
  lastSyncError: string | null;
  conflicts: LkhConflictItem[];
}

let dbInstance: IDBDatabase | null = null;
let dbPromise: Promise<IDBDatabase> | null = null;

function openLkhDb(): Promise<IDBDatabase> {
  if (dbInstance && dbInstance.objectStoreNames.length > 0) {
    return Promise.resolve(dbInstance);
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(LKH_DB_NAME, LKH_DB_VERSION);

    req.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      const createOwnedStore = (name: string) => {
        if (!db.objectStoreNames.contains(name)) {
          const s = db.createObjectStore(name, { keyPath: 'clientUid' });
          s.createIndex('userId', 'userId', { unique: false });
          s.createIndex('syncStatus', 'syncStatus', { unique: false });
        }
      };

      createOwnedStore('entries');
      createOwnedStore('notes');
      createOwnedStore('agendas');
      createOwnedStore('tasks');
      createOwnedStore('workSchedules');
      createOwnedStore('templates');

      if (!db.objectStoreNames.contains('bootstrapCache')) {
        db.createObjectStore('bootstrapCache', { keyPath: 'userId' });
      }
      if (!db.objectStoreNames.contains('syncMeta')) {
        db.createObjectStore('syncMeta', { keyPath: 'userId' });
      }
    };

    req.onsuccess = () => {
      dbInstance = req.result;
      dbInstance.onclose = () => {
        dbInstance = null;
        dbPromise = null;
      };
      dbInstance.onerror = () => {
        dbInstance = null;
        dbPromise = null;
      };
      resolve(dbInstance);
    };

    req.onerror = () => {
      dbPromise = null;
      reject(req.error);
    };
  });

  return dbPromise;
}

export function generateClientUid(prefix = 'lkh'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

async function getAllFromStore<T>(storeName: LkhStoreName): Promise<T[]> {
  const db = await openLkhDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result || []) as T[]);
    req.onerror = () => reject(req.error);
  });
}

async function putOne<T>(storeName: LkhStoreName, value: T): Promise<void> {
  const db = await openLkhDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(value);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function putMany<T>(storeName: LkhStoreName, items: T[]): Promise<void> {
  if (items.length === 0) return;
  const db = await openLkhDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    for (const item of items) store.put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function getOne<T>(storeName: LkhStoreName, key: string): Promise<T | null> {
  const db = await openLkhDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).get(key);
    req.onsuccess = () => resolve((req.result as T) || null);
    req.onerror = () => reject(req.error);
  });
}

// ═══ Scoped Getters (strictly filtered by userId, excluding soft-deleted) ═══

export async function getLocalEntries(userId: string, includeDeleted = false): Promise<LkhEntryRecord[]> {
  const all = await getAllFromStore<LkhEntryRecord>('entries');
  return all
    .filter((r) => r.userId === userId && (includeDeleted || !r.deletedAt))
    .sort((a, b) => (b.entryDate || '').localeCompare(a.entryDate || '') || a.sortOrder - b.sortOrder);
}

export async function getLocalNotes(userId: string, includeDeleted = false): Promise<LkhNoteRecord[]> {
  const all = await getAllFromStore<LkhNoteRecord>('notes');
  return all
    .filter((r) => r.userId === userId && (includeDeleted || !r.deletedAt))
    .sort((a, b) => (b.noteDate || '').localeCompare(a.noteDate || ''));
}

export async function getLocalAgendas(userId: string, includeDeleted = false): Promise<LkhAgendaRecord[]> {
  const all = await getAllFromStore<LkhAgendaRecord>('agendas');
  return all
    .filter((r) => r.userId === userId && (includeDeleted || !r.deletedAt))
    .sort((a, b) => (a.eventDate || '').localeCompare(b.eventDate || ''));
}

export async function getLocalTasks(userId: string, includeDeleted = false): Promise<LkhAdditionalTaskRecord[]> {
  const all = await getAllFromStore<LkhAdditionalTaskRecord>('tasks');
  return all.filter((r) => r.userId === userId && (includeDeleted || !r.deletedAt));
}

export async function getLocalWorkSchedules(
  userId: string,
  includeDeleted = false
): Promise<LkhWorkScheduleRecord[]> {
  const all = await getAllFromStore<LkhWorkScheduleRecord>('workSchedules');
  return all
    .filter((r) => r.userId === userId && (includeDeleted || !r.deletedAt))
    .sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.startTime.localeCompare(b.startTime));
}

export async function getLocalTemplates(userId: string, includeDeleted = false): Promise<LkhTemplateRecord[]> {
  const all = await getAllFromStore<LkhTemplateRecord>('templates');
  return all.filter(
    (r) => (r.isGlobal || r.userId === userId) && (includeDeleted || !r.deletedAt)
  );
}

export const lkhDbOps = {
  putEntry: (rec: LkhEntryRecord) => putOne('entries', rec),
  putEntries: (items: LkhEntryRecord[]) => putMany('entries', items),
  getEntry: (clientUid: string) => getOne<LkhEntryRecord>('entries', clientUid),

  putNote: (rec: LkhNoteRecord) => putOne('notes', rec),
  putNotes: (items: LkhNoteRecord[]) => putMany('notes', items),
  getNote: (clientUid: string) => getOne<LkhNoteRecord>('notes', clientUid),

  putAgenda: (rec: LkhAgendaRecord) => putOne('agendas', rec),
  putAgendas: (items: LkhAgendaRecord[]) => putMany('agendas', items),
  getAgenda: (clientUid: string) => getOne<LkhAgendaRecord>('agendas', clientUid),

  putTask: (rec: LkhAdditionalTaskRecord) => putOne('tasks', rec),
  putTasks: (items: LkhAdditionalTaskRecord[]) => putMany('tasks', items),
  getTask: (clientUid: string) => getOne<LkhAdditionalTaskRecord>('tasks', clientUid),

  putWorkSchedule: (rec: LkhWorkScheduleRecord) => putOne('workSchedules', rec),
  putWorkSchedules: (items: LkhWorkScheduleRecord[]) => putMany('workSchedules', items),
  getWorkSchedule: (clientUid: string) => getOne<LkhWorkScheduleRecord>('workSchedules', clientUid),

  putTemplate: (rec: LkhTemplateRecord) => putOne('templates', rec),
  putTemplates: (items: LkhTemplateRecord[]) => putMany('templates', items),
  getTemplate: (clientUid: string) => getOne<LkhTemplateRecord>('templates', clientUid),

  saveBootstrapCache: (payload: LkhBootstrapPayload) => putOne('bootstrapCache', payload),
  getBootstrapCache: (userId: string) => getOne<LkhBootstrapPayload>('bootstrapCache', userId),

  async getSyncMeta(userId: string): Promise<LkhSyncMeta> {
    const existing = await getOne<LkhSyncMeta>('syncMeta', userId);
    return (
      existing || {
        userId,
        lastSyncTimestamp: 0,
        lastSyncDateIso: null,
        lastSyncError: null,
        conflicts: [],
      }
    );
  },
  saveSyncMeta: (meta: LkhSyncMeta) => putOne('syncMeta', meta),
};

async function deleteKey(storeName: LkhStoreName, key: string): Promise<void> {
  const db = await openLkhDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function deleteKeys(storeName: LkhStoreName, keys: string[]): Promise<void> {
  if (keys.length === 0) return;
  const db = await openLkhDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    for (const k of keys) store.delete(k);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/** Reset incremental pull cursor so next sync fetches all adopted employee records */
export async function resetLkhSyncCursorForUser(userId: string): Promise<void> {
  if (!userId) return;
  await lkhDbOps.saveSyncMeta({
    userId,
    lastSyncTimestamp: 0,
    lastSyncDateIso: null,
    lastSyncError: null,
    conflicts: [],
  });
  await deleteKey('bootstrapCache', userId).catch(() => {});
}

/** Remove synced server-mirror records on unlink (never removes unsynced local drafts) */
export async function clearSyncedLkhCacheForUser(userId: string): Promise<void> {
  if (!userId) return;
  const stores: LkhStoreName[] = ['entries', 'notes', 'agendas', 'tasks', 'workSchedules', 'templates'];
  for (const s of stores) {
    const rows = await getAllFromStore<{ clientUid: string; userId?: string | null; isGlobal?: boolean; syncStatus?: string }>(s);
    const keysToRemove = rows
      .filter((r) => r.userId === userId && !r.isGlobal && r.syncStatus === 'synced')
      .map((r) => r.clientUid)
      .filter(Boolean);
    await deleteKeys(s, keysToRemove);
  }
  await resetLkhSyncCursorForUser(userId);
}

export async function getUnsyncedLkhCount(userId: string): Promise<number> {
  if (!userId) return 0;
  const stores: LkhStoreName[] = ['entries', 'notes', 'agendas', 'tasks', 'workSchedules', 'templates'];
  let total = 0;
  for (const s of stores) {
    const rows = await getAllFromStore<{ userId?: string; syncStatus?: string }>(s);
    total += rows.filter(
      (r) => r.userId === userId && r.syncStatus && r.syncStatus !== 'synced'
    ).length;
  }
  return total;
}

export async function getDetailedSyncCounts(userId: string) {
  const stores: LkhStoreName[] = ['entries', 'notes', 'agendas', 'tasks', 'workSchedules', 'templates'];
  let localOnly = 0;
  let pending = 0;
  let syncing = 0;
  let failed = 0;
  let synced = 0;

  for (const s of stores) {
    const rows = await getAllFromStore<{ userId?: string; syncStatus?: string }>(s);
    for (const r of rows) {
      if (r.userId !== userId) continue;
      if (r.syncStatus === 'local_only') localOnly++;
      else if (r.syncStatus === 'pending') pending++;
      else if (r.syncStatus === 'syncing') syncing++;
      else if (r.syncStatus === 'failed') failed++;
      else if (r.syncStatus === 'synced') synced++;
    }
  }

  return {
    localOnly,
    pending,
    syncing,
    failed,
    synced,
    totalUnsynced: localOnly + pending + syncing + failed,
  };
}

/** Build offline date sources dynamically from local IDB + cached school references */
export async function computeOfflineSourcesForDate(
  userId: string,
  dateStr: string
): Promise<LkhDateSourcesResponse> {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dow = y && m && d ? new Date(y, m - 1, d).getDay() : 0;
  const hariNames = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const hariName = hariNames[dow] || 'Senin';

  const [bootstrap, personalAgendas, tasks, workSchedules, templates, notes, entries] = await Promise.all([
    lkhDbOps.getBootstrapCache(userId),
    getLocalAgendas(userId),
    getLocalTasks(userId),
    getLocalWorkSchedules(userId),
    getLocalTemplates(userId),
    getLocalNotes(userId),
    getLocalEntries(userId),
  ]);

  const holidayReasons: string[] = [];
  if (dow === 0) holidayReasons.push('Hari Minggu');
  if (bootstrap?.preferences?.workingDaysMode === 'mon_fri' && dow === 6) {
    holidayReasons.push('Hari Sabtu (mode 5 hari kerja)');
  }

  const isHolidayCheck = (cat?: string | null, status?: string | null, flag?: boolean) => {
    if (flag) return true;
    const c = (cat || '').toLowerCase();
    const s = (status || '').toLowerCase();
    return c === 'holiday' || s.includes('libur') || s.includes('cuti');
  };

  const agendas: LkhDateSourcesResponse['agendas'] = [];
  for (const ev of bootstrap?.references?.schoolEvents || []) {
    const end = ev.endDate || ev.eventDate;
    if (ev.eventDate <= dateStr && end >= dateStr) {
      const hol = isHolidayCheck(ev.category);
      if (hol) holidayReasons.push(ev.title);
      agendas.push({
        sourceRefKey: `school-event:${ev.id}:${dateStr}`,
        id: ev.id,
        origin: 'school_events',
        title: ev.title,
        description: ev.description || ev.title,
        category: ev.category,
        isHoliday: hol,
        timeLabel: 'Agenda Madrasah (Cache)',
      });
    }
  }

  for (const ag of personalAgendas) {
    const end = ag.endDate || ag.eventDate;
    if (ag.eventDate <= dateStr && end >= dateStr) {
      const hol = isHolidayCheck(ag.category, ag.status, ag.isHoliday);
      if (hol) holidayReasons.push(ag.title);
      agendas.push({
        sourceRefKey: `lkh-agenda:${ag.id || ag.clientUid}:${dateStr}`,
        id: ag.id || ag.clientUid,
        origin: 'lkh_agendas',
        title: ag.title,
        description: ag.description || ag.title,
        category: ag.category,
        status: ag.status,
        location: ag.location,
        isHoliday: hol,
        timeLabel: ag.startTime ? `${ag.startTime}${ag.endTime ? ` - ${ag.endTime}` : ''}` : ag.status,
      });
    }
  }

  const teachingSchedules = (bootstrap?.references?.teachingSchedules || [])
    .filter((w) => w.dayOfWeek === dow)
    .map((w) => ({
      sourceRefKey: `teaching:${w.id}:${dateStr}`,
      id: w.id,
      origin: w.source,
      kegiatan: `KBM - ${w.subjectName}`,
      uraian: `Melaksanakan pembelajaran ${w.subjectName} di kelas ${w.className} (Jam ke-${w.jamKeLabel}${w.startTime ? `, pukul ${w.startTime}${w.endTime ? `-${w.endTime}` : ''}` : ''}).`,
      output: 'Jurnal Mengajar & Daftar Hadir',
    }));

  const wsItems = workSchedules
    .filter((ws) => ws.isActive && ws.dayOfWeek === dow)
    .map((ws) => ({
      sourceRefKey: `work-sched:${ws.id || ws.clientUid}:${dateStr}`,
      id: ws.id || ws.clientUid,
      kegiatan: ws.scheduleType === 'piket' ? `Piket - ${ws.activityTitle}` : ws.activityTitle,
      uraian:
        ws.description ||
        `Melaksanakan ${ws.activityTitle}${ws.unitKerja ? ` di ${ws.unitKerja}` : ''} pada jam ${ws.startTime} - ${ws.endTime}.`,
      output: ws.scheduleType === 'piket' ? 'Laporan Piket' : 'Dokumentasi / Arsip Kerja',
    }));

  const additionalTasks: LkhDateSourcesResponse['additionalTasks'] = [];
  for (const td of bootstrap?.references?.teacherDuties || []) {
    if (td.dutyDate === dateStr) {
      additionalTasks.push({
        sourceRefKey: `teacher-duty:${td.id}:${dateStr}`,
        kegiatan: td.dutyName || 'Tugas Piket Guru',
        uraian: td.notes || `Melaksanakan tugas sebagai ${td.dutyName || 'petugas piket'}.`,
        output: 'Daftar Hadir / Laporan Tugas',
        badge: 'Jadwal Piket Madrasah',
      });
    }
  }

  for (const t of tasks) {
    if (t.status === 'selesai') continue;
    if (t.startDate && dateStr < t.startDate) continue;
    if (t.endDate && dateStr > t.endDate) continue;
    const matched = (t.dayPatterns || []).filter((p) => p.hari === hariName || p.hari === 'Tiap Hari');
    if (matched.length > 0) {
      matched.forEach((p) => {
        (p.uraian || []).forEach((u, idx) => {
          if (!u?.trim()) return;
          additionalTasks.push({
            sourceRefKey: `lkh-task:${t.id || t.clientUid}:${p.hari}:${idx}:${dateStr}`,
            kegiatan: t.namaTugas,
            uraian: u,
            output: p.output || t.defaultOutput || 'Laporan / Dokumentasi',
            badge: t.jabatanTerkait || t.kategori,
          });
        });
      });
    } else if (t.responsibilityDesc) {
      additionalTasks.push({
        sourceRefKey: `lkh-task-desc:${t.id || t.clientUid}:${dateStr}`,
        kegiatan: t.namaTugas,
        uraian: t.responsibilityDesc,
        output: t.defaultOutput || 'Laporan / Dokumentasi',
        badge: t.jabatanTerkait || t.kategori,
      });
    }
  }

  const linkedKbm = new Set(tasks.map((t) => t.kbmTugasId).filter(Boolean));
  for (const kt of bootstrap?.references?.kbmAssignments || []) {
    if (linkedKbm.has(kt.id)) continue;
    additionalTasks.push({
      sourceRefKey: `kbm-tugas:${kt.id}:${dateStr}`,
      kegiatan: kt.namaTugas || 'Tugas Tambahan',
      uraian: kt.keterangan || `Melaksanakan tugas tambahan sebagai ${kt.namaTugas || 'guru'} (${kt.setaraJam} JP/minggu).`,
      output: 'Laporan / Dokumentasi Tugas',
      badge: 'Tugas Tambahan KBM',
    });
  }

  const dayEntries = entries.filter((e) => e.entryDate === dateStr);
  const usedSourceKeys = dayEntries.map((e) => e.sourceRefKey).filter(Boolean) as string[];

  return {
    date: dateStr,
    dayOfWeek: dow,
    hariName,
    isHoliday: holidayReasons.length > 0,
    holidayReasons,
    usedSourceKeys,
    agendas,
    teachingSchedules,
    jurnals: [], // live server journals populated when online
    workSchedules: wsItems,
    additionalTasks,
    templates: templates.filter((t) => t.isActive),
    notes,
  };
}
