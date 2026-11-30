/**
 * Domain configuration for the MANDAAP app (app.mandualotim.sch.id).
 * Used for cross-domain links between website and application.
 */
import { Capacitor } from '@capacitor/core';

export const WEBSITE_URL = (import.meta.env.VITE_WEBSITE_URL || 'https://mandualotim.sch.id').replace(/\/$/, '');
export const APP_URL = (import.meta.env.VITE_APP_URL || 'https://app.mandualotim.sch.id').replace(/\/$/, '');

const APP_PATH_PREFIXES = [
  '/login',
  '/select-role',
  '/dashboard',
  '/portal-ortu',
  '/attendance',
  '/update-data-siswa',
  '/alumni-public',
  '/ppdb/daftar',
  '/ppdb/daftar-ulang',
  '/ppdb/verifikasi',
  '/services',
  '/page/cetak-kartu-pelajar',
];

/**
 * Checks whether a relative path stays on app.mandualotim.sch.id
 * or belongs to the public website mandualotim.sch.id.
 * On Capacitor native APK, keeps all routes internal.
 */
export function resolveAppOrWebsiteUrl(url: string): string {
  if (!url) return '/';
  if (Capacitor.isNativePlatform()) return url;
  if (/^(https?:\/\/|mailto:|tel:|#)/i.test(url)) return url;

  const normalized = url.startsWith('/') ? url : `/${url}`;
  const isAppPath = APP_PATH_PREFIXES.some(
    (prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`) || normalized.startsWith(`${prefix}?`)
  );

  return isAppPath ? normalized : `${WEBSITE_URL}${normalized}`;
}

