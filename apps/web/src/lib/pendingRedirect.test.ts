import assert from 'node:assert/strict';
import {
  clearPendingRedirect,
  consumePendingRedirect,
  formatLocationPath,
  isSafeInternalRedirectPath,
  peekPendingRedirect,
  PENDING_REDIRECT_TTL_MS,
  savePendingRedirect,
} from './pendingRedirect';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

function runPendingRedirectTests() {
  (globalThis as any).sessionStorage = createMemoryStorage();
  (globalThis as any).localStorage = createMemoryStorage();

  // 1. Validate safe paths and reject loops / external / API URLs
  assert.equal(isSafeInternalRedirectPath('/dashboard/presensi-kegiatan'), true);
  assert.equal(isSafeInternalRedirectPath('/dashboard/presensi-kegiatan?focusEventId=abc#top'), true);
  assert.equal(isSafeInternalRedirectPath('/portal-ortu'), true);
  assert.equal(isSafeInternalRedirectPath('/'), false);
  assert.equal(isSafeInternalRedirectPath('/login'), false);
  assert.equal(isSafeInternalRedirectPath('/portal-ortu/login'), false);
  assert.equal(isSafeInternalRedirectPath('/select-role'), false);
  assert.equal(isSafeInternalRedirectPath('/auth/native-complete'), false);
  assert.equal(isSafeInternalRedirectPath('/api/native-auth/callback?code=1'), false);
  assert.equal(isSafeInternalRedirectPath('https://evil.example/phish'), false);
  assert.equal(isSafeInternalRedirectPath('//evil.example/phish'), false);

  // 2. Format location preserves pathname + search + hash
  assert.equal(
    formatLocationPath({ pathname: '/dashboard/presensi-kegiatan', search: '?eventId=42', hash: '#tab' }),
    '/dashboard/presensi-kegiatan?eventId=42#tab'
  );

  // 3. Save, peek, and consume respect predicate and clear storage
  clearPendingRedirect();
  const t0 = 1_700_000_000_000;
  assert.equal(savePendingRedirect('/dashboard/presensi-kegiatan?focusEventId=ev1', t0), true);
  assert.equal(peekPendingRedirect(t0 + 1000), '/dashboard/presensi-kegiatan?focusEventId=ev1');

  // If predicate rejects (e.g. orang_tua user logs in instead of staff), consumes/clears safely
  assert.equal(consumePendingRedirect((p) => p.startsWith('/portal-ortu'), t0 + 2000), null);
  assert.equal(peekPendingRedirect(t0 + 2000), null);

  // Staff consumes matching redirect cleanly
  savePendingRedirect('/dashboard/presensi-kegiatan?focusEventId=ev2', t0);
  assert.equal(
    consumePendingRedirect((p) => !p.startsWith('/portal-ortu'), t0 + 5000),
    '/dashboard/presensi-kegiatan?focusEventId=ev2'
  );
  assert.equal(peekPendingRedirect(t0 + 5000), null);

  // 4. Expired redirect (> TTL) returns null
  savePendingRedirect('/dashboard/users', t0);
  assert.equal(peekPendingRedirect(t0 + PENDING_REDIRECT_TTL_MS + 1), null);

  console.log('ALL_PENDING_REDIRECT_UNIT_TESTS_PASSED');
}

runPendingRedirectTests();
