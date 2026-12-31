import { Capacitor } from '@capacitor/core';
import { toast } from 'sonner';

export const PENDING_REDIRECT_STORAGE_KEY = 'mandaapp_pending_redirect';
export const PENDING_REDIRECT_TTL_MS = 15 * 60 * 1000;

interface StoredPendingRedirect {
  path: string;
  savedAt: number;
}

const EXCLUDED_EXACT_PATHS = new Set([
  '/',
  '/login',
  '/portal-ortu/login',
  '/select-role',
  '/auth/native-complete',
]);

const EXCLUDED_PREFIXES = ['/api/', '/auth/', '/.well-known/'];

export function formatLocationPath(
  loc?: { pathname?: string; search?: string; hash?: string } | string | null
): string {
  if (!loc) return '';
  if (typeof loc === 'string') return loc.trim();
  const pathname = loc.pathname || '';
  const search = loc.search || '';
  const hash = loc.hash || '';
  return `${pathname}${search}${hash}`;
}

export function isSafeInternalRedirectPath(target?: string | null): target is string {
  if (!target || typeof target !== 'string') return false;
  const trimmed = target.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return false;
  const pathOnly = trimmed.split('?')[0].split('#')[0];
  if (!pathOnly || EXCLUDED_EXACT_PATHS.has(pathOnly)) return false;
  if (EXCLUDED_PREFIXES.some((prefix) => pathOnly.startsWith(prefix))) return false;
  return true;
}

export function savePendingRedirect(
  target?: { pathname?: string; search?: string; hash?: string } | string | null,
  nowMs = Date.now()
): boolean {
  const formatted = formatLocationPath(target);
  if (!isSafeInternalRedirectPath(formatted)) return false;

  const payload = JSON.stringify({ path: formatted, savedAt: nowMs } satisfies StoredPendingRedirect);
  try {
    sessionStorage.setItem(PENDING_REDIRECT_STORAGE_KEY, payload);
  } catch {
    // ignore storage errors
  }
  try {
    localStorage.setItem(PENDING_REDIRECT_STORAGE_KEY, payload);
  } catch {
    // ignore storage errors
  }
  return true;
}

export function peekPendingRedirect(nowMs = Date.now()): string | null {
  const sources: Array<Storage | undefined> = [
    typeof sessionStorage !== 'undefined' ? sessionStorage : undefined,
    typeof localStorage !== 'undefined' ? localStorage : undefined,
  ];

  for (const store of sources) {
    if (!store) continue;
    try {
      const raw = store.getItem(PENDING_REDIRECT_STORAGE_KEY);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as Partial<StoredPendingRedirect>;
      if (
        parsed &&
        typeof parsed.path === 'string' &&
        typeof parsed.savedAt === 'number' &&
        nowMs - parsed.savedAt <= PENDING_REDIRECT_TTL_MS &&
        isSafeInternalRedirectPath(parsed.path)
      ) {
        return parsed.path;
      }
      store.removeItem(PENDING_REDIRECT_STORAGE_KEY);
    } catch {
      try {
        store.removeItem(PENDING_REDIRECT_STORAGE_KEY);
      } catch {
        // ignore
      }
    }
  }
  return null;
}

export function clearPendingRedirect(): void {
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(PENDING_REDIRECT_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(PENDING_REDIRECT_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
}

export function consumePendingRedirect(
  predicate?: (path: string) => boolean,
  nowMs = Date.now()
): string | null {
  const candidate = peekPendingRedirect(nowMs);
  clearPendingRedirect();
  if (!candidate) return null;
  if (predicate && !predicate(candidate)) return null;
  return candidate;
}

type NoticeVariant = 'error' | 'warning' | 'info';

/**
 * Menampilkan toast notifikasi akses/navigasi yang tetap terbaca meskipun
 * baru saja melewati splash screen cold-start Capacitor Android.
 */
export function showNavigationNotice(
  variant: NoticeVariant,
  message: string,
  id?: string,
  duration = 6000
): void {
  const emit = () => {
    toast[variant](message, { id, duration });
  };

  if (typeof window === 'undefined' || !Capacitor.isNativePlatform()) {
    emit();
    return;
  }

  const win = window as Window & { __mandaSplashDismissed?: boolean };
  if (win.__mandaSplashDismissed) {
    emit();
    return;
  }

  let fired = false;
  const runOnce = () => {
    if (fired) return;
    fired = true;
    window.removeEventListener('mandaapp:splash-dismissed', runOnce);
    window.clearTimeout(fallbackTimer);
    emit();
  };

  const fallbackTimer = window.setTimeout(runOnce, 1400);
  window.addEventListener('mandaapp:splash-dismissed', runOnce, { once: true });
}
