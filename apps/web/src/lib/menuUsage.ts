import { apiClient } from './api';
import type { MenuUsageEntry } from './quickActionLayout';

export type { MenuUsageEntry };

function getStorageKey(userId: string): string {
  return `mandaapp_menu_usage_v1_${userId}`;
}

export function readCachedMenuUsage(userId?: string | null): MenuUsageEntry[] {
  if (!userId || typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(getStorageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item.menuKey === 'string')
      .map((item) => ({
        menuKey: item.menuKey,
        hitCount: Math.max(0, Number(item.hitCount || 0)),
        lastUsedAt: typeof item.lastUsedAt === 'string' ? item.lastUsedAt : null,
      }));
  } catch {
    return [];
  }
}

export function writeCachedMenuUsage(userId: string, entries: MenuUsageEntry[]): void {
  if (!userId || typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(getStorageKey(userId), JSON.stringify(entries));
  } catch {
    // Abaikan jika kuota penyimpanan lokal dibatasi browser
  }
}

export function bumpCachedMenuUsage(userId: string, menuKey: string): MenuUsageEntry[] {
  const existing = readCachedMenuUsage(userId);
  const nowIso = new Date().toISOString();
  const idx = existing.findIndex((e) => e.menuKey === menuKey);
  if (idx >= 0) {
    existing[idx] = {
      menuKey,
      hitCount: existing[idx].hitCount + 1,
      lastUsedAt: nowIso,
    };
  } else {
    existing.push({ menuKey, hitCount: 1, lastUsedAt: nowIso });
  }
  writeCachedMenuUsage(userId, existing);
  return existing;
}

export async function fetchAndSyncMenuUsage(userId: string): Promise<MenuUsageEntry[]> {
  try {
    const res = await apiClient<{ items?: MenuUsageEntry[] }>('/users/menu-usage');
    const serverItems = Array.isArray(res?.items) ? res.items : [];
    const localItems = readCachedMenuUsage(userId);

    // Jika server belum punya catatan (mis. offline baru pulih), pertahankan angka tertinggi lokal-server
    const mergedMap = new Map<string, MenuUsageEntry>();
    for (const loc of localItems) {
      mergedMap.set(loc.menuKey, loc);
    }
    for (const srv of serverItems) {
      const prev = mergedMap.get(srv.menuKey);
      if (!prev || srv.hitCount >= prev.hitCount) {
        mergedMap.set(srv.menuKey, {
          menuKey: srv.menuKey,
          hitCount: Math.max(0, Number(srv.hitCount || 0)),
          lastUsedAt: srv.lastUsedAt || null,
        });
      }
    }

    const merged = Array.from(mergedMap.values());
    writeCachedMenuUsage(userId, merged);
    return merged;
  } catch {
    return readCachedMenuUsage(userId);
  }
}

export async function trackMenuUsage(userId: string, menuKey: string): Promise<void> {
  if (!userId || !menuKey || menuKey === 'overview') return;

  bumpCachedMenuUsage(userId, menuKey);
  window.dispatchEvent(
    new CustomEvent('mandaapp:menu-usage-updated', { detail: { userId, menuKey } })
  );

  try {
    const res = await apiClient<{ ok?: boolean; item?: MenuUsageEntry }>('/users/menu-usage/track', {
      data: { menuKey },
    });
    if (res?.item?.menuKey) {
      const current = readCachedMenuUsage(userId);
      const next = current.filter((e) => e.menuKey !== res.item!.menuKey);
      next.push(res.item);
      writeCachedMenuUsage(userId, next);
      window.dispatchEvent(
        new CustomEvent('mandaapp:menu-usage-updated', { detail: { userId, menuKey } })
      );
    }
  } catch {
    // Non-blocking: kegagalan jaringan tetap menyimpan kenaikan hit di cache lokal
  }
}
