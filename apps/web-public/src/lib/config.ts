export const APP_URL = (
  import.meta.env.VITE_APP_URL || 'https://app.mandualotim.sch.id'
).replace(/\/$/, '');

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
 * Checks whether a relative path belongs to app.mandualotim.sch.id
 * and resolves it to the full application URL if so.
 */
export function resolveWebsiteOrAppUrl(url: string): string {
  if (!url) return '/';
  if (/^(https?:\/\/|mailto:|tel:|#)/i.test(url)) return url;

  const normalized = url.startsWith('/') ? url : `/${url}`;
  const isAppPath = APP_PATH_PREFIXES.some(
    (prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`) || normalized.startsWith(`${prefix}?`)
  );

  return isAppPath ? `${APP_URL}${normalized}` : normalized;
}
