export interface MenuUsageEntry {
  menuKey: string;
  hitCount: number;
  lastUsedAt?: string | null;
}

/**
 * Memetakan pathname dashboard ke menuKey kanonis agar pelacakan frekuensi & proteksi rute konsisten.
 */
export function resolveDashboardMenuKeyFromPath(
  pathname: string,
  routeToMenuKey: Record<string, string>
): string | null {
  if (!pathname.startsWith('/dashboard')) return null;

  if (pathname.startsWith('/dashboard/ppdb/penilaian')) {
    return 'penilaian-pmb';
  }
  if (pathname.startsWith('/dashboard/students/classes')) {
    return 'classes';
  }
  if (pathname.startsWith('/dashboard/settings')) {
    return 'settings';
  }

  const cleanSubPath = pathname.split('?')[0].replace(/^\/dashboard\/?/, '');
  const pathSegment = cleanSubPath.split('/')[0] || '';
  return routeToMenuKey[pathSegment] || null;
}

/**
 * Mengurutkan menu yang diizinkan user (di luar 'overview') berdasarkan:
 * 1) Frekuensi kunjungan tertinggi (`hitCount > 0`), tie-break oleh `lastUsedAt` terbaru.
 * 2) Prioritas default role untuk menu yang belum pernah dibuka.
 * 3) Urutan sisa modul milik user.
 */
export function rankQuickActionKeys(params: {
  permittedKeys: string[];
  rolePriorityKeys: string[];
  usageEntries?: MenuUsageEntry[];
}): string[] {
  const seen = new Set<string>();
  const permittedNonOverview: string[] = [];
  for (const key of params.permittedKeys) {
    if (!key || key === 'overview' || seen.has(key)) continue;
    seen.add(key);
    permittedNonOverview.push(key);
  }

  const usageMap = new Map<string, { hitCount: number; lastUsedMs: number }>();
  for (const entry of params.usageEntries || []) {
    if (!entry?.menuKey || entry.menuKey === 'overview') continue;
    const hitCount = Math.max(0, Number(entry.hitCount || 0));
    const parsedTime = entry.lastUsedAt ? Date.parse(entry.lastUsedAt) : 0;
    const lastUsedMs = Number.isFinite(parsedTime) ? parsedTime : 0;
    const prev = usageMap.get(entry.menuKey);
    if (!prev || hitCount > prev.hitCount || (hitCount === prev.hitCount && lastUsedMs > prev.lastUsedMs)) {
      usageMap.set(entry.menuKey, { hitCount, lastUsedMs });
    }
  }

  const priorityIndex = new Map<string, number>();
  params.rolePriorityKeys.forEach((k, idx) => {
    if (!priorityIndex.has(k)) priorityIndex.set(k, idx);
  });

  const usedKeys: string[] = [];
  const unusedKeys: string[] = [];

  for (const k of permittedNonOverview) {
    const stat = usageMap.get(k);
    if (stat && stat.hitCount > 0) {
      usedKeys.push(k);
    } else {
      unusedKeys.push(k);
    }
  }

  usedKeys.sort((a, b) => {
    const sa = usageMap.get(a)!;
    const sb = usageMap.get(b)!;
    if (sb.hitCount !== sa.hitCount) return sb.hitCount - sa.hitCount;
    if (sb.lastUsedMs !== sa.lastUsedMs) return sb.lastUsedMs - sa.lastUsedMs;
    const pa = priorityIndex.get(a) ?? Number.MAX_SAFE_INTEGER;
    const pb = priorityIndex.get(b) ?? Number.MAX_SAFE_INTEGER;
    return pa - pb;
  });

  const orderedUnused: string[] = [];
  const unusedSet = new Set(unusedKeys);
  for (const pk of params.rolePriorityKeys) {
    if (unusedSet.has(pk)) {
      orderedUnused.push(pk);
      unusedSet.delete(pk);
    }
  }
  for (const uk of unusedKeys) {
    if (unusedSet.has(uk)) {
      orderedUnused.push(uk);
      unusedSet.delete(uk);
    }
  }

  return [...usedKeys, ...orderedUnused];
}

export interface MobileQuickActionLayoutResult<T> {
  hasMore: boolean;
  primaryTiles: T[];
  extraTiles: T[];
  gridColsClass: 'grid-cols-1' | 'grid-cols-2' | 'grid-cols-3' | 'grid-cols-4';
  defaultRowCount: 1 | 2 | 3;
}

/**
 * Menghitung tata letak grid pintas mobile (4 kolom) secara dinamis:
 * - Tile #1 selalu `websiteTile` (permanen).
 * - Total > 12: default 3 baris penuh (Website + 10 menu tersering + tombol Lihat Lainnya = 12 kotak).
 *   Ketika Lihat Lainnya ditekan, seluruh sisa menu ditampilkan inline.
 * - Total 9..12: 3 baris langsung tanpa tombol Lihat Lainnya.
 * - Total 5..8: otomatis menyusut menjadi 2 baris tanpa kotak kosong.
 * - Total 1..4: 1 baris ringkas sesuai jumlah aksi yang tersedia.
 */
export function computeMobileQuickActionSlots<T>(params: {
  websiteTile: T;
  rankedActions: T[];
  isExpanded: boolean;
}): MobileQuickActionLayoutResult<T> {
  const allActions = [params.websiteTile, ...params.rankedActions];
  const total = allActions.length;

  if (total > 12) {
    const primaryTiles = allActions.slice(0, 11);
    const extraTiles = params.isExpanded ? allActions.slice(11) : [];
    return {
      hasMore: true,
      primaryTiles,
      extraTiles,
      gridColsClass: 'grid-cols-4',
      defaultRowCount: 3,
    };
  }

  const defaultRowCount: 1 | 2 | 3 = total >= 9 ? 3 : total >= 5 ? 2 : 1;
  const gridColsClass =
    total >= 4
      ? 'grid-cols-4'
      : total === 3
      ? 'grid-cols-3'
      : total === 2
      ? 'grid-cols-2'
      : 'grid-cols-1';

  return {
    hasMore: false,
    primaryTiles: allActions,
    extraTiles: [],
    gridColsClass,
    defaultRowCount,
  };
}
