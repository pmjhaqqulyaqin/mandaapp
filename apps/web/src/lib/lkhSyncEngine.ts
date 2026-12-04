/**
 * lkhSyncEngine.ts — Offline-first sync orchestrator for LKH Generator.
 *
 * Guarantees:
 * - Never marks items `synced` without explicit server acknowledgement.
 * - Uses idempotent `clientUid` UUIDs + `expectedServerVersion` for conflict detection.
 * - Isolates all data strictly per authenticated `userId`.
 */

import { apiClient } from './api';
import {
  generateClientUid,
  getDetailedSyncCounts,
  getLocalAgendas,
  getLocalEntries,
  getLocalNotes,
  getLocalTasks,
  getLocalTemplates,
  getLocalWorkSchedules,
  lkhDbOps,
  type LkhSyncMeta,
} from './lkhOfflineDb';
import type {
  LkhAdditionalTaskRecord,
  LkhAgendaRecord,
  LkhBootstrapPayload,
  LkhConflictItem,
  LkhEntryRecord,
  LkhNoteRecord,
  LkhTemplateRecord,
  LkhWorkScheduleRecord,
} from '../pages/lkh/types';

export type LkhOverallSyncStatus = 'idle' | 'syncing' | 'synced' | 'pending' | 'error' | 'offline';

export interface LkhSyncSnapshot {
  status: LkhOverallSyncStatus;
  isOnline: boolean;
  localOnly: number;
  pending: number;
  syncing: number;
  failed: number;
  totalUnsynced: number;
  lastSyncDateIso: string | null;
  lastError: string | null;
  conflicts: LkhConflictItem[];
}

type SyncListener = () => void;
const listeners = new Set<SyncListener>();
let activeUserId: string | null = null;
let isSyncRunning = false;
let initializedListeners = false;

export function subscribeLkhSync(cb: SyncListener): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function notifyLkhDataChanged() {
  listeners.forEach((cb) => cb());
}

export function setActiveLkhSyncUser(userId: string | null) {
  activeUserId = userId;
}

export async function getLkhSyncSnapshot(userId: string): Promise<LkhSyncSnapshot> {
  const [counts, meta] = await Promise.all([
    getDetailedSyncCounts(userId),
    lkhDbOps.getSyncMeta(userId),
  ]);
  const online = typeof navigator !== 'undefined' ? navigator.onLine : true;

  let status: LkhOverallSyncStatus = 'idle';
  if (isSyncRunning) status = 'syncing';
  else if (!online) status = counts.totalUnsynced > 0 ? 'offline' : 'offline';
  else if (counts.failed > 0 || meta.lastSyncError) status = 'error';
  else if (counts.totalUnsynced > 0) status = 'pending';
  else if (meta.lastSyncTimestamp > 0) status = 'synced';

  return {
    status,
    isOnline: online,
    localOnly: counts.localOnly,
    pending: counts.pending,
    syncing: counts.syncing,
    failed: counts.failed,
    totalUnsynced: counts.totalUnsynced,
    lastSyncDateIso: meta.lastSyncDateIso,
    lastError: meta.lastSyncError,
    conflicts: meta.conflicts || [],
  };
}

/** Merge server bootstrap payload & pull snapshot cleanly into local IDB */
export async function hydrateFromServerBootstrap(userId: string): Promise<LkhBootstrapPayload | null> {
  if (!navigator.onLine) return lkhDbOps.getBootstrapCache(userId);
  const res = await apiClient<any>('/lkh/bootstrap');
  const payload: LkhBootstrapPayload = {
    userId,
    cachedAt: Date.now(),
    user: res.user,
    employee: res.employee,
    isTendik: Boolean(res.isTendik),
    institution: res.institution,
    preferences: res.preferences,
    globalLkhConfig: res.globalLkhConfig,
    references: {
      schoolEvents: res.references?.schoolEvents || [],
      teachingSchedules: res.references?.teachingSchedules || [],
      kbmAssignments: res.references?.kbmAssignments || [],
      teacherDuties: res.references?.teacherDuties || [],
    },
  };
  await lkhDbOps.saveBootstrapCache(payload);

  // Cache non-dirty server references (templates, agendas, tasks, workSchedules, notes)
  if (Array.isArray(res.references?.templates)) {
    const existingTpls = await lkhDbOps.getBootstrapCache(userId).catch(() => null);
    void existingTpls;
    const syncedTpls: LkhTemplateRecord[] = res.references.templates.map((t: any) => ({
      ...t,
      syncStatus: 'synced' as const,
      updatedAt: t.updatedAt || new Date().toISOString(),
    }));
    await lkhDbOps.putTemplates(syncedTpls);
  }

  const mergeIfClean = async <T extends { clientUid: string; syncStatus: string }>(
    existingList: T[],
    serverList: any[],
    putManyFn: (items: T[]) => Promise<void>,
    mapFn: (s: any) => T
  ) => {
    const dirtySet = new Set(existingList.filter((i) => i.syncStatus !== 'synced').map((i) => i.clientUid));
    const toWrite = serverList.filter((s) => s?.clientUid && !dirtySet.has(s.clientUid)).map(mapFn);
    if (toWrite.length > 0) await putManyFn(toWrite);
  };

  await mergeIfClean(
    await getLocalAgendas(userId, true),
    res.references?.personalAgendas || [],
    lkhDbOps.putAgendas,
    (a) => ({ ...a, syncStatus: 'synced' })
  );
  await mergeIfClean(
    await getLocalTasks(userId, true),
    res.references?.additionalTasks?.lkhTasks || [],
    lkhDbOps.putTasks,
    (t) => ({ ...t, syncStatus: 'synced' })
  );
  await mergeIfClean(
    await getLocalWorkSchedules(userId, true),
    res.references?.workSchedules || [],
    lkhDbOps.putWorkSchedules,
    (w) => ({ ...w, syncStatus: 'synced' })
  );
  await mergeIfClean(
    await getLocalNotes(userId, true),
    res.references?.notes || [],
    lkhDbOps.putNotes,
    (n) => ({ ...n, syncStatus: 'synced' })
  );

  notifyLkhDataChanged();
  return payload;
}

/** Full bi-directional sync: Push dirty records -> Handle conflicts -> Pull delta */
export async function syncLkhNow(
  userId: string,
  options?: { forceOverwrite?: boolean }
): Promise<{ ok: boolean; pushed: number; pulled: number; conflicts: LkhConflictItem[]; error?: string }> {
  if (!userId) return { ok: false, pushed: 0, pulled: 0, conflicts: [], error: 'User belum login' };
  if (!navigator.onLine) {
    return { ok: false, pushed: 0, pulled: 0, conflicts: [], error: 'Sedang offline' };
  }
  if (isSyncRunning) {
    return { ok: false, pushed: 0, pulled: 0, conflicts: [] };
  }

  isSyncRunning = true;
  notifyLkhDataChanged();

  try {
    const [allEntries, allNotes, allAgendas, allTasks, allWorkScheds, allTemplates, meta] = await Promise.all([
      getLocalEntries(userId, true),
      getLocalNotes(userId, true),
      getLocalAgendas(userId, true),
      getLocalTasks(userId, true),
      getLocalWorkSchedules(userId, true),
      getLocalTemplates(userId, true),
      lkhDbOps.getSyncMeta(userId),
    ]);

    const dirtyEntries = allEntries.filter((e) => e.syncStatus !== 'synced');
    const dirtyNotes = allNotes.filter((e) => e.syncStatus !== 'synced');
    const dirtyAgendas = allAgendas.filter((e) => e.syncStatus !== 'synced');
    const dirtyTasks = allTasks.filter((e) => e.syncStatus !== 'synced');
    const dirtyWorkScheds = allWorkScheds.filter((e) => e.syncStatus !== 'synced');
    const dirtyTemplates = allTemplates.filter((t) => !t.isGlobal && t.userId === userId && t.syncStatus !== 'synced');

    const totalDirty =
      dirtyEntries.length +
      dirtyNotes.length +
      dirtyAgendas.length +
      dirtyTasks.length +
      dirtyWorkScheds.length +
      dirtyTemplates.length;

    // Mark dirty items as 'syncing'
    if (dirtyEntries.length) await lkhDbOps.putEntries(dirtyEntries.map((i) => ({ ...i, syncStatus: 'syncing' })));
    if (dirtyNotes.length) await lkhDbOps.putNotes(dirtyNotes.map((i) => ({ ...i, syncStatus: 'syncing' })));
    if (dirtyAgendas.length) await lkhDbOps.putAgendas(dirtyAgendas.map((i) => ({ ...i, syncStatus: 'syncing' })));
    if (dirtyTasks.length) await lkhDbOps.putTasks(dirtyTasks.map((i) => ({ ...i, syncStatus: 'syncing' })));
    if (dirtyWorkScheds.length) {
      await lkhDbOps.putWorkSchedules(dirtyWorkScheds.map((i) => ({ ...i, syncStatus: 'syncing' })));
    }
    if (dirtyTemplates.length) {
      await lkhDbOps.putTemplates(dirtyTemplates.map((i) => ({ ...i, syncStatus: 'syncing' })));
    }
    notifyLkhDataChanged();

    let pushConflicts: LkhConflictItem[] = [];
    let pushedCount = 0;

    if (totalDirty > 0) {
      const pushRes = await apiClient<{
        synced: Array<{ entity: string; clientUid: string; id: string; serverVersion: number; updatedAt: string }>;
        conflicts: LkhConflictItem[];
        serverTimestamp: number;
      }>('/lkh/sync/push', {
        method: 'POST',
        data: {
          forceOverwrite: Boolean(options?.forceOverwrite),
          entries: dirtyEntries.map((e) => ({ ...e, isDeleted: Boolean(e.deletedAt) })),
          notes: dirtyNotes.map((n) => ({ ...n, isDeleted: Boolean(n.deletedAt) })),
          agendas: dirtyAgendas.map((a) => ({ ...a, isDeleted: Boolean(a.deletedAt) })),
          tasks: dirtyTasks.map((t) => ({ ...t, isDeleted: Boolean(t.deletedAt) })),
          workSchedules: dirtyWorkScheds.map((w) => ({ ...w, isDeleted: Boolean(w.deletedAt) })),
          templates: dirtyTemplates.map((t) => ({ ...t, isDeleted: Boolean(t.deletedAt) })),
        },
      });

      const syncedByKey = new Map(pushRes.synced.map((s) => [`${s.entity}:${s.clientUid}`, s]));
      const conflictKeySet = new Set(pushRes.conflicts.map((c) => `${c.entity}:${c.clientUid}`));
      pushConflicts = pushRes.conflicts || [];
      pushedCount = pushRes.synced.length;

      const updateAfterPush = async <T extends { clientUid: string; id?: string; serverVersion: number; syncStatus: any; updatedAt: string }>(
        entity: string,
        dirtyList: T[],
        putFn: (items: T[]) => Promise<void>
      ) => {
        const nextList: T[] = [];
        for (const item of dirtyList) {
          const ack = syncedByKey.get(`${entity}:${item.clientUid}`);
          if (ack) {
            nextList.push({
              ...item,
              id: ack.id,
              serverVersion: ack.serverVersion,
              expectedServerVersion: ack.serverVersion,
              updatedAt: ack.updatedAt,
              syncStatus: 'synced',
              syncError: undefined,
            });
          } else if (conflictKeySet.has(`${entity}:${item.clientUid}`)) {
            nextList.push({ ...item, syncStatus: 'failed', syncError: 'Konflik versi server' });
          } else {
            nextList.push({ ...item, syncStatus: 'pending' });
          }
        }
        if (nextList.length) await putFn(nextList);
      };

      await updateAfterPush('entries', dirtyEntries, lkhDbOps.putEntries);
      await updateAfterPush('notes', dirtyNotes, lkhDbOps.putNotes);
      await updateAfterPush('agendas', dirtyAgendas, lkhDbOps.putAgendas);
      await updateAfterPush('tasks', dirtyTasks, lkhDbOps.putTasks);
      await updateAfterPush('workSchedules', dirtyWorkScheds, lkhDbOps.putWorkSchedules);
      await updateAfterPush('templates', dirtyTemplates, lkhDbOps.putTemplates);
    }

    // Pull server delta changes
    const pullRes = await apiClient<{
      serverTimestamp: number;
      data: {
        entries: any[];
        agendas: any[];
        tasks: any[];
        workSchedules: any[];
        notes: any[];
        templates: any[];
      };
    }>('/lkh/sync/pull', {
      method: 'POST',
      data: { since: meta.lastSyncTimestamp || 0 },
    });

    const mergePulled = async <T extends { clientUid: string; syncStatus: string }>(
      localList: T[],
      serverRows: any[],
      putFn: (items: T[]) => Promise<void>
    ) => {
      const localMap = new Map(localList.map((i) => [i.clientUid, i]));
      const merged: T[] = [];
      for (const sr of serverRows || []) {
        const loc = localMap.get(sr.clientUid);
        if (loc && loc.syncStatus !== 'synced') continue; // Protect local unsynced/conflicted edits
        merged.push({
          ...sr,
          expectedServerVersion: sr.serverVersion,
          syncStatus: 'synced',
        });
      }
      if (merged.length) await putFn(merged);
      return merged.length;
    };

    const pulledCounts = await Promise.all([
      mergePulled(await getLocalEntries(userId, true), pullRes.data.entries, lkhDbOps.putEntries),
      mergePulled(await getLocalNotes(userId, true), pullRes.data.notes, lkhDbOps.putNotes),
      mergePulled(await getLocalAgendas(userId, true), pullRes.data.agendas, lkhDbOps.putAgendas),
      mergePulled(await getLocalTasks(userId, true), pullRes.data.tasks, lkhDbOps.putTasks),
      mergePulled(
        await getLocalWorkSchedules(userId, true),
        pullRes.data.workSchedules,
        lkhDbOps.putWorkSchedules
      ),
    ]);

    if (Array.isArray(pullRes.data.templates) && pullRes.data.templates.length > 0) {
      await lkhDbOps.putTemplates(
        pullRes.data.templates.map((t: any) => ({ ...t, syncStatus: 'synced' as const }))
      );
    }

    const totalPulled = pulledCounts.reduce((a, b) => a + b, 0);
    const nextMeta: LkhSyncMeta = {
      userId,
      lastSyncTimestamp: pullRes.serverTimestamp || Date.now(),
      lastSyncDateIso: new Date().toISOString(),
      lastSyncError: null,
      conflicts: pushConflicts,
    };
    await lkhDbOps.saveSyncMeta(nextMeta);
    await hydrateFromServerBootstrap(userId).catch(() => {});

    return { ok: true, pushed: pushedCount, pulled: totalPulled, conflicts: pushConflicts };
  } catch (err: any) {
    // Roll back 'syncing' items to 'failed' so user knows they need retry
    const rollback = async <T extends { syncStatus: string; syncError?: string }>(
      items: T[],
      putFn: (l: T[]) => Promise<void>
    ) => {
      const stuck = items.filter((i) => i.syncStatus === 'syncing');
      if (stuck.length) {
        await putFn(
          stuck.map((i) => ({
            ...i,
            syncStatus: 'failed',
            syncError: err?.message || 'Gagal menghubungi server',
          }))
        );
      }
    };
    await rollback(await getLocalEntries(userId, true), lkhDbOps.putEntries);
    await rollback(await getLocalNotes(userId, true), lkhDbOps.putNotes);
    await rollback(await getLocalAgendas(userId, true), lkhDbOps.putAgendas);
    await rollback(await getLocalTasks(userId, true), lkhDbOps.putTasks);
    await rollback(await getLocalWorkSchedules(userId, true), lkhDbOps.putWorkSchedules);

    const prevMeta = await lkhDbOps.getSyncMeta(userId);
    await lkhDbOps.saveSyncMeta({ ...prevMeta, lastSyncError: err?.message || 'Sinkronisasi gagal' });

    return { ok: false, pushed: 0, pulled: 0, conflicts: [], error: err?.message || 'Gagal sinkronisasi' };
  } finally {
    isSyncRunning = false;
    notifyLkhDataChanged();
  }
}

export async function resolveLkhConflict(
  userId: string,
  conflict: LkhConflictItem,
  choice: 'local' | 'server' | 'both'
) {
  const storeOps: Record<
    LkhConflictItem['entity'],
    {
      get: (k: string) => Promise<any>;
      put: (v: any) => Promise<void>;
    }
  > = {
    entries: { get: lkhDbOps.getEntry, put: lkhDbOps.putEntry },
    notes: { get: lkhDbOps.getNote, put: lkhDbOps.putNote },
    agendas: { get: lkhDbOps.getAgenda, put: lkhDbOps.putAgenda },
    tasks: { get: lkhDbOps.getTask, put: lkhDbOps.putTask },
    workSchedules: { get: lkhDbOps.getWorkSchedule, put: lkhDbOps.putWorkSchedule },
  };

  const op = storeOps[conflict.entity];
  if (!op) return;

  if (choice === 'server') {
    await op.put({
      ...conflict.server,
      clientUid: conflict.clientUid,
      expectedServerVersion: conflict.server.serverVersion,
      syncStatus: 'synced',
      syncError: undefined,
    });
  } else if (choice === 'local') {
    await op.put({
      ...conflict.local,
      expectedServerVersion: conflict.server.serverVersion,
      syncStatus: 'pending',
      syncError: undefined,
    });
  } else if (choice === 'both') {
    await op.put({
      ...conflict.server,
      clientUid: conflict.clientUid,
      expectedServerVersion: conflict.server.serverVersion,
      syncStatus: 'synced',
      syncError: undefined,
    });
    const cloneUid = generateClientUid(conflict.entity);
    const { id: _dropId, ...restLocal } = conflict.local || {};
    await op.put({
      ...restLocal,
      clientUid: cloneUid,
      serverVersion: 1,
      expectedServerVersion: undefined,
      syncStatus: 'pending',
      syncError: undefined,
    });
  }

  const meta = await lkhDbOps.getSyncMeta(userId);
  await lkhDbOps.saveSyncMeta({
    ...meta,
    conflicts: (meta.conflicts || []).filter(
      (c) => !(c.entity === conflict.entity && c.clientUid === conflict.clientUid)
    ),
  });

  if (navigator.onLine && choice !== 'server') {
    await syncLkhNow(userId, { forceOverwrite: choice === 'local' });
  } else {
    notifyLkhDataChanged();
  }
}

/** Auto-register online/visibility/periodic listeners for LKH sync once */
export function ensureLkhSyncListeners() {
  if (initializedListeners || typeof window === 'undefined') return;
  initializedListeners = true;

  window.addEventListener('online', () => {
    notifyLkhDataChanged();
    if (activeUserId) {
      setTimeout(() => {
        if (activeUserId) syncLkhNow(activeUserId);
      }, 1500);
    }
  });

  window.addEventListener('offline', () => {
    notifyLkhDataChanged();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && navigator.onLine && activeUserId) {
      getLkhSyncSnapshot(activeUserId).then((snap) => {
        if (snap.totalUnsynced > 0) syncLkhNow(activeUserId!);
      });
    }
  });

  setInterval(() => {
    if (navigator.onLine && activeUserId) {
      getLkhSyncSnapshot(activeUserId).then((snap) => {
        if (snap.totalUnsynced > 0) syncLkhNow(activeUserId!);
      });
    }
  }, 60 * 1000);
}

/** Local write helper: save entry offline-first, queue sync, trigger background sync if online */
export async function saveLkhEntriesOfflineFirst(
  userId: string,
  employeeId: string | null | undefined,
  items: Array<Partial<LkhEntryRecord> & { entryDate: string; kegiatan: string; uraian: string }>
): Promise<LkhEntryRecord[]> {
  const existing = await getLocalEntries(userId, false);
  const nowIso = new Date().toISOString();
  const toSave: LkhEntryRecord[] = [];

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    // Deduplicate against same sourceRefKey on same date
    const existingBySource = item.sourceRefKey
      ? existing.find((e) => e.entryDate === item.entryDate && e.sourceRefKey === item.sourceRefKey)
      : undefined;

    if (existingBySource) {
      toSave.push({
        ...existingBySource,
        kegiatan: item.kegiatan.trim(),
        uraian: item.uraian.trim(),
        outputText: item.outputText ?? existingBySource.outputText,
        groupLabel: item.groupLabel ?? existingBySource.groupLabel,
        notes: item.notes ?? existingBySource.notes,
        status: item.status || existingBySource.status,
        sortOrder: item.sortOrder ?? existingBySource.sortOrder,
        syncStatus: navigator.onLine ? 'pending' : 'local_only',
        updatedAt: nowIso,
      });
    } else {
      const clientUid = item.clientUid || generateClientUid('lkh');
      const existingByUid = existing.find((e) => e.clientUid === clientUid);
      toSave.push({
        ...(existingByUid || {}),
        id: existingByUid?.id,
        clientUid,
        userId,
        employeeId: employeeId ?? existingByUid?.employeeId ?? null,
        entryDate: item.entryDate,
        groupLabel: item.groupLabel ?? null,
        kegiatan: item.kegiatan.trim(),
        uraian: item.uraian.trim(),
        outputText: item.outputText ?? null,
        notes: item.notes ?? null,
        sortOrder: item.sortOrder ?? i,
        status: item.status || 'saved',
        verificationStatus: existingByUid?.verificationStatus || 'none',
        sourceType: item.sourceType || 'manual',
        sourceRefKey: item.sourceRefKey ?? null,
        serverVersion: existingByUid?.serverVersion || 1,
        expectedServerVersion: existingByUid?.serverVersion,
        syncStatus: navigator.onLine ? 'pending' : 'local_only',
        createdAt: existingByUid?.createdAt || nowIso,
        updatedAt: nowIso,
        deletedAt: null,
      });
    }
  }

  await lkhDbOps.putEntries(toSave);
  notifyLkhDataChanged();

  if (navigator.onLine) {
    // Immediate background push (doesn't throw offline)
    syncLkhNow(userId).catch(() => {});
  }

  return toSave;
}
