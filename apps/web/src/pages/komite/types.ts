import { API_BASE_URL } from '../../lib/api';

export interface KomiteAccessProfile {
  userId: string;
  userRole: string;
  employeeId: string | null;
  employeeName: string | null;
  signatureUrl: string | null;
  modulAktif: boolean;
  isAssignedOfficer: boolean;
  jabatanKomite: string | null;
  isWaliKelas: boolean;
  isKamad: boolean;
  isWakamad?: boolean;
  isAdmin: boolean;
  ownedClassIds: string[];
  hasGlobalScope: boolean;
  canViewKasBendahara?: boolean;
  canManageBankQris?: boolean;
  canViewDashboard: boolean;
  canManageTagihan: boolean;
  canKasir: boolean;
  canDiscount: boolean;
  canVerifyOnline: boolean;
  canConfirmSetoran: boolean;
  canArusKas: boolean;
  canKoreksi: boolean;
  canLaporan: boolean;
  canPengaturan: boolean;
  canToggleModul: boolean;
  canAssignPetugas: boolean;
  canWaliPay: boolean;
  canWaliSetor: boolean;
  canAccessWaliWorkspace?: boolean;
  canExport: boolean;
}

export interface SnpCategory {
  kode: string;
  nama: string;
}

export const SERVER_BASE = API_BASE_URL.replace(/\/api$/, '');

export function resolveKomiteMediaUrl(url?: string | null): string | null {
  if (!url) return null;
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) return url;
  return url.startsWith('/') ? `${SERVER_BASE}${url}` : `${SERVER_BASE}/${url}`;
}

export function formatRp(val: number | string | null | undefined): string {
  const num = Math.round(Number(val) || 0);
  const sign = num < 0 ? '-' : '';
  return `${sign}Rp${Math.abs(num).toLocaleString('id-ID')}`;
}

export function formatDateTime(val?: string | Date | null): string {
  if (!val) return '-';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function newIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `kmt_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export const STATUS_BADGE_MAP: Record<string, { label: string; cls: string }> = {
  lunas: { label: 'Lunas', cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300' },
  sah: { label: 'Sah / Lunas', cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300' },
  terverifikasi: { label: 'Terverifikasi', cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300' },
  diterima: { label: 'Dikonfirmasi', cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300' },
  sebagian: { label: 'Sebagian', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300' },
  menunggu_verifikasi: { label: 'Menunggu Verifikasi', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300' },
  janji_bayar_kontan: { label: 'Janji Bayar Kontan', cls: 'bg-sky-100 text-sky-800 dark:bg-sky-900/30 dark:text-sky-300' },
  menunggu_konfirmasi: { label: 'Menunggu Konfirmasi', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300' },
  menunggu_setoran: { label: 'Diajukan Setor', cls: 'bg-sky-100 text-sky-800 dark:bg-sky-900/30 dark:text-sky-300' },
  di_wali_kelas: { label: 'Belum Disetor', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300' },
  disetor_bendahara: { label: 'Sudah Disetor', cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300' },
  belum_lunas: { label: 'Belum Lunas', cls: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300' },
  ditolak: { label: 'Ditolak', cls: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300' },
  kedaluwarsa: { label: 'Kedaluwarsa', cls: 'bg-gray-200 text-gray-700 dark:bg-gray-800 dark:text-gray-300' },
  dikoreksi: { label: 'Dikoreksi', cls: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300' },
  nonaktif_mutasi: { label: 'Nonaktif (Mutasi)', cls: 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400' },
  tidak_relevan: { label: 'Langsung Bendahara', cls: 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400' },
};

export function sourceLabel(sumber?: string): string {
  const map: Record<string, string> = {
    wali_kelas: 'Wali Kelas',
    kasir: 'Kasir Komite',
    portal_ortu: 'Portal Orang Tua',
    pemasukan_manual: 'Manual Komite',
  };
  return (sumber && map[sumber]) || sumber || '-';
}
