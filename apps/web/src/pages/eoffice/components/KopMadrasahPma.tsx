import React from 'react';
import { useSiteSettings } from '../../../hooks/api/useSettings';
import { resolveEofficeFileUrl } from '../utils';

export interface KopMadrasahPmaProps {
  settings?: {
    barisKankemenag?: string | null;
    namaMadrasahResmi?: string | null;
    alamatKop?: string | null;
    teleponKop?: string | null;
    websiteKop?: string | null;
  } | null;
  compact?: boolean;
  /** 'default' = 1 Logo Kemenag kiri (PMA hal. 49-50), 'edaran' = Logo tengah atas simetris (PMA hal. 49) */
  variant?: 'default' | 'edaran';
}

/**
 * Kop Naskah Dinas Resmi Madrasah Negeri sesuai PMA Nomor 12 Tahun 2026
 * (BAB III C.2.b.4 hal. 49–50):
 * - Hanya 1 (satu) Logo Kementerian Agama di sebelah kiri sejajar teks kop (atau tengah atas khusus Surat Edaran)
 * - Baris 1: KEMENTERIAN AGAMA REPUBLIK INDONESIA (Arial 14pt bold kapital)
 * - Baris 2: KANTOR KEMENTERIAN AGAMA KABUPATEN LOMBOK TIMUR (Arial 12pt bold kapital)
 * - Baris 3: MADRASAH ALIYAH NEGERI 2 LOMBOK TIMUR (Arial 11pt bold kapital)
 * - Baris 4: Alamat, telepon, laman website (Arial 9pt, huruf awal kapital)
 */
export const KopMadrasahPma: React.FC<KopMadrasahPmaProps> = ({
  settings,
  compact = false,
  variant = 'default',
}) => {
  const { get } = useSiteSettings();
  const kemenagLogoRaw = get('kemenag_logo_url');
  const kemenagLogo = resolveEofficeFileUrl(kemenagLogoRaw);

  const barisKankemenag =
    settings?.barisKankemenag?.trim() || 'KANTOR KEMENTERIAN AGAMA KABUPATEN LOMBOK TIMUR';
  const namaMadrasahResmi =
    settings?.namaMadrasahResmi?.trim() ||
    (get('school_name') || 'MADRASAH ALIYAH NEGERI 2 LOMBOK TIMUR').toUpperCase();
  const alamat =
    settings?.alamatKop?.trim() ||
    get('address') ||
    'Jalan TGKH. Zainuddin Abdul Majid No. 192 Pancor, Selong, Lombok Timur';
  const telepon = settings?.teleponKop?.trim() || get('phone') || '(0376) 21xxx';
  const website = settings?.websiteKop?.trim() || 'www.mandualotim.sch.id';

  if (variant === 'edaran') {
    return (
      <div
        className="w-full text-black select-none text-center"
        style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}
      >
        <div
          className="mx-auto flex items-center justify-center mb-1.5"
          style={{ width: compact ? '48px' : '58px', height: compact ? '48px' : '58px' }}
        >
          {kemenagLogo ? (
            <img src={kemenagLogo} alt="Logo Kementerian Agama" className="w-full h-full object-contain" />
          ) : (
            <div className="w-full h-full border border-dashed border-gray-400 flex items-center justify-center text-[7pt] font-bold leading-tight p-1 text-gray-600">
              LOGO
            </div>
          )}
        </div>
        <div className="leading-tight pb-2">
          <div className="font-bold uppercase tracking-wide" style={{ fontSize: compact ? '11.5pt' : '13pt', lineHeight: 1.2 }}>
            KEMENTERIAN AGAMA REPUBLIK INDONESIA
          </div>
          <div className="font-bold uppercase" style={{ fontSize: compact ? '10pt' : '11.5pt', lineHeight: 1.2 }}>
            {barisKankemenag}
          </div>
          <div className="font-bold uppercase" style={{ fontSize: compact ? '9.5pt' : '10.5pt', lineHeight: 1.25 }}>
            {namaMadrasahResmi}
          </div>
          <div className="font-normal text-gray-900 mt-0.5" style={{ fontSize: compact ? '7.8pt' : '8.5pt', lineHeight: 1.2 }}>
            {alamat} • Telp. {telepon} • {website}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="w-full text-black select-none"
      style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}
    >
      <div className={`flex items-center gap-4 ${compact ? 'pb-2' : 'pb-2.5'}`}>
        {/* Hanya 1 Logo Kementerian Agama di sebelah kiri sejajar kop */}
        <div
          className="shrink-0 flex items-center justify-center"
          style={{ width: compact ? '60px' : '74px', height: compact ? '60px' : '74px' }}
        >
          {kemenagLogo ? (
            <img
              src={kemenagLogo}
              alt="Logo Kementerian Agama"
              className="w-full h-full object-contain"
            />
          ) : (
            <div className="w-full h-full border border-dashed border-gray-400 flex items-center justify-center text-[8pt] text-center font-bold leading-tight p-1 text-gray-600">
              LOGO KEMENAG
            </div>
          )}
        </div>

        {/* Susunan Teks Simetris 4 Baris Sesuai PMA 12/2026 */}
        <div className="flex-1 text-center leading-tight">
          <div
            className="font-bold uppercase tracking-wide"
            style={{ fontSize: compact ? '12pt' : '14pt', lineHeight: 1.2 }}
          >
            KEMENTERIAN AGAMA REPUBLIK INDONESIA
          </div>
          <div
            className="font-bold uppercase"
            style={{ fontSize: compact ? '10.5pt' : '12pt', lineHeight: 1.2 }}
          >
            {barisKankemenag}
          </div>
          <div
            className="font-bold uppercase"
            style={{ fontSize: compact ? '9.5pt' : '11pt', lineHeight: 1.25 }}
          >
            {namaMadrasahResmi}
          </div>
          <div
            className="font-normal text-gray-900 mt-0.5"
            style={{ fontSize: compact ? '8pt' : '9pt', lineHeight: 1.25 }}
          >
            {alamat}
          </div>
          <div
            className="font-normal text-gray-900"
            style={{ fontSize: compact ? '8pt' : '9pt', lineHeight: 1.2 }}
          >
            Telepon {telepon} &nbsp;|&nbsp; Website: {website}
          </div>
        </div>
      </div>

      {/* Garis ganda penutup kop */}
      <div className="border-t-[2.5px] border-black" />
      <div className="border-t border-black mt-[2px]" />
    </div>
  );
};
