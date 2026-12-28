import { forwardRef } from 'react';
import { useSiteSettings } from '../../../hooks/api/useSettings';
import { KopMadrasahPma } from './KopMadrasahPma';
import { DISPOSISI_PETUNJUK_DEFAULT, DISPOSISI_UNITS_DEFAULT, stripAcademicTitlesClient } from '../utils';

interface LembarDisposisiPrintProps {
  surat: any;
  eofficeSettings?: any | null;
}

export const LembarDisposisiPrint = forwardRef<HTMLDivElement, LembarDisposisiPrintProps>(
  ({ surat, eofficeSettings }, ref) => {
    const { get } = useSiteSettings();
    const principalNameFallback = stripAcademicTitlesClient(get('principal_name'));
    const kamadName = eofficeSettings?.namaKamadTanpaGelar?.trim() || principalNameFallback;
    const kamadNip = eofficeSettings?.nipKamad?.trim() || get('principal_nip');

    if (!surat) return null;

    const latestLog = Array.isArray(surat.disposisiLogs) && surat.disposisiLogs.length > 0 ? surat.disposisiLogs[0] : null;
    const checkedUnits = new Set<string>(latestLog?.kepadaUnitList || []);
    const checkedPetunjuk = new Set<string>(latestLog?.petunjukList || []);
    const statusDok = surat.statusDokumen || 'Asli';
    const sifat = surat.sifat || 'Biasa';
    const derajat = (surat.derajat || 'B').toUpperCase();

    const box = (checked: boolean) => (checked ? '[ ✓ ]' : '[   ]');
    const leftPetunjuk = DISPOSISI_PETUNJUK_DEFAULT.slice(0, 9);
    const rightPetunjuk = DISPOSISI_PETUNJUK_DEFAULT.slice(9);

    return (
      <div className="hidden print:block absolute inset-0 bg-white text-black" ref={ref}>
        <div
          className="p-6"
          style={{
            width: '100%',
            maxWidth: '210mm',
            margin: '0 auto',
            fontFamily: 'Arial, Helvetica, sans-serif',
            fontSize: '10pt',
            lineHeight: 1.35,
          }}
        >
          {/* Kop Resmi 1 Logo Kiri + Baris Kankemenag + Alamat (PMA 12/2026 hal. 49-50) */}
          <KopMadrasahPma settings={eofficeSettings} compact />

          <table className="w-full border-collapse border border-black mt-3 text-[9.5pt]">
            <thead>
              <tr>
                <th colSpan={4} className="border border-black py-1.5 px-2 text-center font-bold uppercase tracking-wider text-[11pt]">
                  LEMBAR DISPOSISI
                </th>
              </tr>
              <tr>
                <th colSpan={4} className="border border-black py-1 px-2 text-center font-bold text-[9pt] bg-gray-50">
                  PERHATIAN: Dilarang memisahkan naskah yang tergabung dalam berkas ini
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-black p-1.5 w-[22%] font-semibold">Nomor Surat</td>
                <td className="border border-black p-1.5 w-[33%] font-mono text-[9pt]">{surat.nomorSuratAsli}</td>
                <td className="border border-black p-1.5 w-[15%] font-semibold">Status</td>
                <td className="border border-black p-1.5 w-[30%] whitespace-nowrap">
                  {box(statusDok === 'Asli')} Asli &nbsp;&nbsp; {box(statusDok === 'Tembusan')} Tembusan
                </td>
              </tr>
              <tr>
                <td className="border border-black p-1.5 font-semibold">Tanggal Surat</td>
                <td className="border border-black p-1.5">
                  {surat.tanggalSurat ? new Date(surat.tanggalSurat).toLocaleDateString('id-ID') : '-'}
                </td>
                <td className="border border-black p-1.5 font-semibold align-top">Sifat</td>
                <td className="border border-black p-1.5 align-top leading-snug">
                  <div>{box(sifat === 'Sangat Segera')} Sangat Segera</div>
                  <div>{box(sifat === 'Segera')} Segera</div>
                  <div>{box(sifat === 'Biasa')} Biasa</div>
                </td>
              </tr>
              <tr>
                <td className="border border-black p-1.5 font-semibold">Lampiran</td>
                <td className="border border-black p-1.5">{surat.lampiranText || '-'}</td>
                <td className="border border-black p-1.5 font-semibold">KKA</td>
                <td className="border border-black p-1.5 font-mono">{surat.kkaKode || '-'}</td>
              </tr>
              <tr>
                <td className="border border-black p-1.5 font-semibold">Diterima Tanggal</td>
                <td className="border border-black p-1.5">
                  {surat.tanggalDiterima ? new Date(surat.tanggalDiterima).toLocaleDateString('id-ID') : '-'}
                </td>
                <td className="border border-black p-1.5 font-semibold">No. Agenda</td>
                <td className="border border-black p-1.5 font-bold font-mono">{surat.nomorAgenda}</td>
              </tr>
              <tr>
                <td className="border border-black p-1.5 font-semibold">Keamanan</td>
                <td colSpan={3} className="border border-black p-1.5">
                  {box(derajat === 'SR')} Sangat Rahasia &nbsp;&nbsp;
                  {box(derajat === 'R')} Rahasia &nbsp;&nbsp;
                  {box(derajat === 'T')} Terbatas &nbsp;&nbsp;
                  {box(derajat === 'B')} Biasa
                </td>
              </tr>
              <tr>
                <td className="border border-black p-1.5 font-semibold">Dari / Asal Surat</td>
                <td colSpan={3} className="border border-black p-1.5">{surat.pengirim}</td>
              </tr>
              <tr>
                <td className="border border-black p-1.5 font-semibold align-top">Perihal</td>
                <td colSpan={3} className="border border-black p-1.5">{surat.perihal}</td>
              </tr>
            </tbody>
          </table>

          {/* Tabel Disposisi & Petunjuk Standar PMA Hal. 20 */}
          <table className="w-full border-collapse border border-black border-t-0 text-[9pt]">
            <thead>
              <tr>
                <th className="border border-black p-1.5 text-left w-[36%]">Disposisi Kepala Madrasah Kepada:</th>
                <th colSpan={2} className="border border-black p-1.5 text-left w-[64%]">Petunjuk:</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-black p-2 align-top">
                  <ul className="list-none m-0 p-0 space-y-1">
                    {DISPOSISI_UNITS_DEFAULT.map((u) => (
                      <li key={u}>{box(checkedUnits.has(u))} {u}</li>
                    ))}
                    <li>{box(false)} ................................................</li>
                  </ul>
                </td>
                <td className="border border-black p-2 align-top w-[32%]">
                  <ul className="list-none m-0 p-0 space-y-1">
                    {leftPetunjuk.map((p) => (
                      <li key={p}>{box(checkedPetunjuk.has(p))} {p}</li>
                    ))}
                  </ul>
                </td>
                <td className="border border-black p-2 align-top w-[32%]">
                  <ul className="list-none m-0 p-0 space-y-1">
                    {rightPetunjuk.map((p) => (
                      <li key={p}>{box(checkedPetunjuk.has(p))} {p}</li>
                    ))}
                    <li>{box(false)} ............................</li>
                  </ul>
                </td>
              </tr>
              <tr>
                <td colSpan={3} className="border border-black p-2 align-top min-h-[70px]">
                  <div className="font-bold uppercase text-[8.5pt] mb-1">CATATAN PIMPINAN:</div>
                  <div className="min-h-[42px] whitespace-pre-line">
                    {latestLog?.catatan || surat.catatanPimpinan || ''}
                  </div>
                </td>
              </tr>
              <tr>
                <td className="border border-black p-1.5">
                  <div><span className="font-semibold">Tanggal Penyelesaian:</span> {surat.tanggalPenyelesaian ? new Date(surat.tanggalPenyelesaian).toLocaleDateString('id-ID') : '....................'}</div>
                  <div className="mt-2"><span className="font-semibold">Penerima:</span> {surat.penerimaEkspedisi || '....................'}</div>
                </td>
                <td colSpan={2} className="border border-black p-1.5">
                  <div><span className="font-semibold">Diajukan kembali tgl.:</span> {surat.tanggalDiajukanKembali ? new Date(surat.tanggalDiajukanKembali).toLocaleDateString('id-ID') : '....................'}</div>
                  <div className="mt-2"><span className="font-semibold">Status Tindak Lanjut:</span> {surat.statusDisposisi || 'menunggu'}</div>
                </td>
              </tr>
              <tr>
                <td className="border border-black p-2 align-top min-h-[72px]">
                  <div className="font-bold text-[8.5pt]">DISPOSISI KA. UR TATA USAHA:</div>
                  <div className="text-[8.5pt] mt-1">Petunjuk:</div>
                  <div className="h-8" />
                  <div className="text-[8pt]">Tanggal Penyelesaian: ...............</div>
                </td>
                <td colSpan={2} className="border border-black p-2 align-top">
                  <div className="font-bold text-[8.5pt]">DISPOSISI WAKIL KEPALA / UNIT PENGOLAH:</div>
                  <div className="text-[8.5pt] mt-1">Petunjuk / Laporan: {latestLog?.catatanPenyelesaian || ''}</div>
                  <div className="h-8" />
                  <div className="text-[8pt]">Tanda Tangan &amp; Tanggal: ...............</div>
                </td>
              </tr>
            </tbody>
          </table>

          {/* Penandatangan Tanpa Gelar */}
          <div className="mt-6 flex justify-end">
            <div className="w-64 text-left text-[10pt]">
              <div>Kepala Madrasah,</div>
              <div className="h-14" />
              <div className="font-bold">{kamadName || '........................................'}</div>
              <div>NIP. {kamadNip || '........................................'}</div>
            </div>
          </div>
        </div>
      </div>
    );
  }
);
LembarDisposisiPrint.displayName = 'LembarDisposisiPrint';
