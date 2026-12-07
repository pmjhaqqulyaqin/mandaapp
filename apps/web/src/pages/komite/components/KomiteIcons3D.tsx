import React from 'react';

export type KomiteIconName =
  | 'dashboard'
  | 'tagihan'
  | 'detail'
  | 'kasir'
  | 'waliForm'
  | 'waliRiwayat'
  | 'waliSetor'
  | 'transaksi'
  | 'verifikasi'
  | 'arusKas'
  | 'laporan'
  | 'pengaturan';

const PALETTES: Record<KomiteIconName, [string, string]> = {
  dashboard: ['#10B981', '#047857'],
  tagihan: ['#F59E0B', '#B45309'],
  detail: ['#14B8A6', '#0F766E'],
  kasir: ['#3B82F6', '#1D4ED8'],
  waliForm: ['#FB923C', '#C2410C'],
  waliRiwayat: ['#F59E0B', '#D97706'],
  waliSetor: ['#6366F1', '#4338CA'],
  transaksi: ['#10B981', '#065F46'],
  verifikasi: ['#8B5CF6', '#6D28D9'],
  arusKas: ['#0D9488', '#115E59'],
  laporan: ['#0EA5E9', '#0369A1'],
  pengaturan: ['#64748B', '#334155'],
};

const GLYPHS: Record<KomiteIconName, (c2: string) => React.ReactNode> = {
  dashboard: () => (
    <path
      d="M9 19v-5.5a1.5 1.5 0 0 1 1.5-1.5h3a1.5 1.5 0 0 1 1.5 1.5V19h3.5a.8.8 0 0 0 .8-.8V10.6a1 1 0 0 0-.34-.75l-6.46-5.5a1 1 0 0 0-1.32 0L4.84 9.85a1 1 0 0 0-.34.75v7.6a.8.8 0 0 0 .8.8H9z"
      fill="#fff"
    />
  ),
  tagihan: (c2) => (
    <>
      <rect x="5" y="7" width="14" height="10" rx="2.5" fill="#fff" />
      <rect x="13" y="10.5" width="7" height="3.5" rx="1.2" fill={c2} />
      <circle cx="15" cy="12.2" r="0.9" fill="#fff" />
    </>
  ),
  detail: () => (
    <>
      <circle cx="12" cy="8.5" r="3.2" fill="#fff" />
      <path d="M6.5 18.2c0-2.7 2.5-4.4 5.5-4.4s5.5 1.7 5.5 4.4v.6H6.5v-.6z" fill="#fff" />
    </>
  ),
  kasir: (c2) => (
    <>
      <rect x="5.5" y="6" width="13" height="12" rx="2" fill="#fff" />
      <rect x="7.5" y="8" width="9" height="3" rx="0.8" fill={c2} />
      <circle cx="8.5" cy="13.5" r="1" fill={c2} />
      <circle cx="12" cy="13.5" r="1" fill={c2} />
      <circle cx="15.5" cy="13.5" r="1" fill={c2} />
    </>
  ),
  waliForm: (c2) => (
    <>
      <rect x="5" y="6.5" width="14" height="11" rx="2" fill="#fff" />
      <path d="M8.5 12h7M12 8.5v7" stroke={c2} strokeWidth="2.1" strokeLinecap="round" />
    </>
  ),
  waliRiwayat: (c2) => (
    <>
      <circle cx="12" cy="12" r="6.5" fill="#fff" />
      <path d="M12 8.5v3.8l2.6 1.5" stroke={c2} strokeWidth="2" strokeLinecap="round" />
    </>
  ),
  waliSetor: () => (
    <path
      d="M6.5 9.5h11l-2.8-2.8M17.5 14.5h-11l2.8 2.8"
      stroke="#fff"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  ),
  transaksi: (c2) => (
    <>
      <path d="M7 5.5h10v13l-2.2-1.4-2.8 1.4-2.8-1.4L7 18.5v-13z" fill="#fff" />
      <path d="M9.5 9.5h5M9.5 12.5h3.5" stroke={c2} strokeWidth="1.8" strokeLinecap="round" />
    </>
  ),
  verifikasi: (c2) => (
    <>
      <path d="M12 4.8l6 2.4v4.4c0 3.7-2.6 6.8-6 7.8-3.4-1-6-4.1-6-7.8V7.2l6-2.4z" fill="#fff" />
      <path d="M9.5 12.1l1.8 1.8 3.6-3.7" stroke={c2} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </>
  ),
  arusKas: () => (
    <>
      <rect x="5.5" y="12.5" width="3" height="5.5" rx="1" fill="#fff" />
      <rect x="10.5" y="9" width="3" height="9" rx="1" fill="#fff" />
      <rect x="15.5" y="6" width="3" height="12" rx="1" fill="#fff" />
    </>
  ),
  laporan: (c2) => (
    <>
      <rect x="6" y="5.5" width="12" height="13" rx="2" fill="#fff" />
      <path d="M9 9.5h6M9 12.5h6M9 15.5h4" stroke={c2} strokeWidth="1.8" strokeLinecap="round" />
    </>
  ),
  pengaturan: (c2) => (
    <>
      <circle cx="12" cy="12" r="5.5" fill="#fff" />
      <circle cx="12" cy="12" r="2.2" fill={c2} />
    </>
  ),
};

export const KomiteIcon3D: React.FC<{ name: KomiteIconName; size?: number }> = ({ name, size = 36 }) => {
  const [c1, c2] = PALETTES[name] || PALETTES.dashboard;
  const gradId = `kmt3d-${name}-${size}`;
  return (
    <span
      className="inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size, filter: `drop-shadow(0 4px 8px ${c2}33)` }}
    >
      <svg viewBox="0 0 24 24" width={size} height={size}>
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={c1} />
            <stop offset="100%" stopColor={c2} />
          </linearGradient>
        </defs>
        <rect x="1" y="1" width="22" height="22" rx="7" fill={`url(#${gradId})`} />
        <path
          d="M3 4.5C3 2.8 4.4 2 6.5 2h11C19.6 2 21 2.8 21 4.5v2.2C18 8.2 14.5 9 12 9S6 8.2 3 6.7V4.5z"
          fill="#ffffff"
          opacity="0.22"
        />
        {GLYPHS[name](c2)}
      </svg>
    </span>
  );
};
