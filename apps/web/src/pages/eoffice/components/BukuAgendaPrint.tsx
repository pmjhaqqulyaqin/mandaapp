import { forwardRef } from 'react';
import { KopMadrasahPma } from './KopMadrasahPma';

interface BukuAgendaPrintProps {
  mode: 'keluar' | 'masuk';
  rows: any[];
  eofficeSettings?: any | null;
}

/**
 * Cetak Resmi Buku Agenda Surat Keluar / Surat Masuk & Tanda Terima Ekspedisi (PMA 12/2026 Bab VI)
 */
export const BukuAgendaPrint = forwardRef<HTMLDivElement, BukuAgendaPrintProps>(
  ({ mode, rows, eofficeSettings }, ref) => {
    const isKeluar = mode === 'keluar';

    return (
      <div className="hidden print:block absolute inset-0 bg-white text-black" ref={ref}>
        <div
          className="p-6"
          style={{
            width: '100%',
            maxWidth: '210mm',
            margin: '0 auto',
            fontFamily: 'Arial, Helvetica, sans-serif',
            fontSize: '9.5pt',
          }}
        >
          <KopMadrasahPma settings={eofficeSettings} compact />

          <div className="text-center my-4">
            <h2 className="font-bold uppercase tracking-wide" style={{ fontSize: '11.5pt' }}>
              {isKeluar ? 'BUKU AGENDA SURAT KELUAR (PMA 12/2026)' : 'BUKU AGENDA & EKSPEDISI SURAT MASUK'}
            </h2>
            <p className="text-[9pt] text-gray-700 mt-0.5">
              Dicetak tanggal {new Date().toLocaleDateString('id-ID', { dateStyle: 'long' })} • Total {rows.length} entri
            </p>
          </div>

          <table className="w-full border-collapse border border-black text-[8.5pt]">
            <thead>
              <tr className="bg-gray-100">
                <th className="border border-black p-1.5 w-8 text-center">No</th>
                <th className="border border-black p-1.5 w-24">
                  {isKeluar ? 'Tanggal' : 'Tgl Terima / Agenda'}
                </th>
                <th className="border border-black p-1.5">
                  {isKeluar ? 'Nomor Surat Resmi' : 'Asal & No. Surat Asli'}
                </th>
                <th className="border border-black p-1.5">Perihal</th>
                <th className="border border-black p-1.5 w-32">
                  {isKeluar ? 'Tujuan / Sifat' : 'Unit Tujuan & Paraf Penerima'}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, idx) => (
                <tr key={row.id || idx}>
                  <td className="border border-black p-1.5 text-center">{idx + 1}</td>
                  <td className="border border-black p-1.5">
                    {isKeluar ? (
                      row.tanggalGenerate ? new Date(row.tanggalGenerate).toLocaleDateString('id-ID') : '-'
                    ) : (
                      <>
                        <div>{row.tanggalDiterima ? new Date(row.tanggalDiterima).toLocaleDateString('id-ID') : '-'}</div>
                        <div className="font-mono font-bold">{row.nomorAgenda}</div>
                      </>
                    )}
                  </td>
                  <td className="border border-black p-1.5">
                    {isKeluar ? (
                      <>
                        <div className="font-mono font-bold">{row.nomorLengkap}</div>
                        <div className="text-[7.5pt] text-gray-700">
                          Derajat: {row.derajatKode || 'B'} {row.kkaKode ? `• KKA: ${row.kkaKode}` : ''}
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="font-semibold">{row.pengirim}</div>
                        <div className="font-mono text-[7.5pt]">{row.nomorSuratAsli}</div>
                      </>
                    )}
                  </td>
                  <td className="border border-black p-1.5">{row.perihal}</td>
                  <td className="border border-black p-1.5">
                    {isKeluar ? (
                      <>
                        <div>{row.tujuan || '-'}</div>
                        <div className="text-[7.5pt] text-gray-600">{row.sifat || 'Biasa'}</div>
                      </>
                    ) : (
                      <>
                        <div>{row.unitTujuan || '-'}</div>
                        <div className="text-[7.5pt] text-gray-600">
                          Status: {row.statusDisposisi || 'menunggu'}
                          {row.penerimaEkspedisi ? ` • ${row.penerimaEkspedisi}` : ''}
                        </div>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }
);
BukuAgendaPrint.displayName = 'BukuAgendaPrint';
