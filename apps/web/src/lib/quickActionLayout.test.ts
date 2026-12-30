import assert from 'node:assert/strict';
import {
  computeMobileQuickActionSlots,
  rankQuickActionKeys,
  resolveDashboardMenuKeyFromPath,
} from './quickActionLayout';

function runQuickActionLayoutTests() {
  // 1. Route resolution matches DashboardLayout rules
  const routeMap: Record<string, string> = {
    '': 'overview',
    jurnal: 'jurnal',
    'e-office': 'e-office',
    'presensi-kegiatan': 'presensi-kegiatan',
    students: 'students',
  };
  assert.equal(resolveDashboardMenuKeyFromPath('/dashboard', routeMap), 'overview');
  assert.equal(resolveDashboardMenuKeyFromPath('/dashboard/ppdb/penilaian', routeMap), 'penilaian-pmb');
  assert.equal(resolveDashboardMenuKeyFromPath('/dashboard/students/classes', routeMap), 'classes');
  assert.equal(resolveDashboardMenuKeyFromPath('/dashboard/settings/system', routeMap), 'settings');
  assert.equal(
    resolveDashboardMenuKeyFromPath('/dashboard/presensi-kegiatan?focusEventId=123', routeMap),
    'presensi-kegiatan'
  );

  // 2. Frequency-first ranking + role fallback (overview excluded)
  const ranked = rankQuickActionKeys({
    permittedKeys: ['overview', 'kbm', 'jurnal', 'e-office', 'students', 'wali-kelas', 'komite'],
    rolePriorityKeys: ['kbm', 'jurnal', 'students', 'e-office'],
    usageEntries: [
      { menuKey: 'komite', hitCount: 14, lastUsedAt: '2026-12-30T10:00:00Z' },
      { menuKey: 'e-office', hitCount: 25, lastUsedAt: '2026-12-30T09:00:00Z' },
      { menuKey: 'wali-kelas', hitCount: 14, lastUsedAt: '2026-12-30T11:00:00Z' },
      { menuKey: 'overview', hitCount: 999, lastUsedAt: '2026-12-30T12:00:00Z' },
    ],
  });
  assert.deepEqual(ranked, ['e-office', 'wali-kelas', 'komite', 'kbm', 'jurnal', 'students']);

  // 3. Dynamic rows with permanent Website always first
  const website = { key: '__website__' };
  const makeItems = (n: number) => Array.from({ length: n }, (_, i) => ({ key: `m-${i + 1}` }));

  // 15 actions (>12): default 3 rows = Website + 10 top items + Lihat Lainnya button (total 12 slots)
  const collapsedLarge = computeMobileQuickActionSlots({
    websiteTile: website,
    rankedActions: makeItems(15),
    isExpanded: false,
  });
  assert.equal(collapsedLarge.hasMore, true);
  assert.equal(collapsedLarge.defaultRowCount, 3);
  assert.equal(collapsedLarge.gridColsClass, 'grid-cols-4');
  assert.equal(collapsedLarge.primaryTiles.length, 11);
  assert.equal(collapsedLarge.primaryTiles[0].key, '__website__');
  assert.equal(collapsedLarge.extraTiles.length, 0);

  const expandedLarge = computeMobileQuickActionSlots({
    websiteTile: website,
    rankedActions: makeItems(15),
    isExpanded: true,
  });
  assert.equal(expandedLarge.extraTiles.length, 5);

  // Exactly 11 permitted items (+ Website = 12): 3 rows pas tanpa Lihat Lainnya
  const exactThreeRows = computeMobileQuickActionSlots({
    websiteTile: website,
    rankedActions: makeItems(11),
    isExpanded: false,
  });
  assert.equal(exactThreeRows.hasMore, false);
  assert.equal(exactThreeRows.defaultRowCount, 3);
  assert.equal(exactThreeRows.primaryTiles.length, 12);
  assert.equal(exactThreeRows.primaryTiles[0].key, '__website__');

  // 5 permitted items (+ Website = 6): otomatis 2 baris tanpa Lihat Lainnya
  const twoRows = computeMobileQuickActionSlots({
    websiteTile: website,
    rankedActions: makeItems(5),
    isExpanded: false,
  });
  assert.equal(twoRows.hasMore, false);
  assert.equal(twoRows.defaultRowCount, 2);
  assert.equal(twoRows.gridColsClass, 'grid-cols-4');
  assert.equal(twoRows.primaryTiles.length, 6);

  // 2 permitted items (+ Website = 3, mis. orang_tua): 1 baris ringkas 3 kolom
  const oneRow = computeMobileQuickActionSlots({
    websiteTile: website,
    rankedActions: makeItems(2),
    isExpanded: false,
  });
  assert.equal(oneRow.hasMore, false);
  assert.equal(oneRow.defaultRowCount, 1);
  assert.equal(oneRow.gridColsClass, 'grid-cols-3');
  assert.equal(oneRow.primaryTiles.length, 3);

  console.log('ALL_QUICK_ACTION_LAYOUT_UNIT_TESTS_PASSED');
}

runQuickActionLayoutTests();
