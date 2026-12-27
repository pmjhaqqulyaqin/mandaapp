import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Printer, X } from 'lucide-react';
import { formatDateTime, formatRp, resolveKomiteMediaUrl, sourceLabel } from '../types';

interface Props {
  kuitansi: any | null;
  onClose: () => void;
}

export const KomiteKuitansiModal: React.FC<Props> = ({ kuitansi, onClose }) => {
  const [qrUrl, setQrUrl] = useState<string>('');

  useEffect(() => {
    if (!kuitansi) return;
    const payload = JSON.stringify({
      no: kuitansi.nomorKuitansi,
      hash: kuitansi.verifikasiHash,
      nominal: kuitansi.snapshotJson?.totalBayar,
    });
    QRCode.toDataURL(payload, { width: 120, margin: 1 })
      .then(setQrUrl)
      .catch(() => setQrUrl(''));
  }, [kuitansi]);

  if (!kuitansi) return null;
  const snap = kuitansi.snapshotJson || {};
  const sigUrl = resolveKomiteMediaUrl(kuitansi.petugasSignatureUrl);

  return (
    <div
      className="mp-mobile-overlay-center fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-3 print:static print:bg-white print:p-0"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[92vh] overflow-y-auto bg-white dark:bg-[#121D18] rounded-2xl border border-gray-200 dark:border-[#273B31] p-5 shadow-2xl print:shadow-none print:border-0 print:max-w-full print:text-black"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 pb-3 border-b-2 border-slate-900 dark:border-emerald-700">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
              Komite Madrasah &bull; MandaApp
            </div>
            <h3 className="text-lg font-extrabold text-gray-900 dark:text-white mt-0.5 print:text-black">
              KUITANSI PEMBAYARAN RESMI
            </h3>
            <div className="text-xs font-mono text-gray-600 dark:text-gray-300 mt-0.5">
              No: <b>{kuitansi.nomorKuitansi}</b> &bull; Ref: {snap.nomorTransaksi || '-'}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
              {snap.sumber === 'wali_kelas' ? 'Bukti Terima Wali' : 'SAH / LUNAS'}
            </span>
            <button
              onClick={onClose}
              className="p-2 rounded-lg text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 print:hidden"
              aria-label="Tutup"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs my-4 bg-gray-50 dark:bg-white/[0.03] p-3 rounded-xl border border-gray-100 dark:border-[#273B31]">
          <div>
            <span className="text-gray-500 block">Diterima Dari Siswa:</span>
            <strong className="text-gray-900 dark:text-white text-sm">{snap.siswa?.nama || '-'}</strong>
            <div className="text-gray-500">
              NIS: {snap.siswa?.nis || '-'} &bull; Kelas {snap.siswa?.kelas || '-'}
            </div>
          </div>
          <div className="sm:text-right">
            <span className="text-gray-500 block">Tanggal &amp; Jalur Terima:</span>
            <strong className="text-gray-900 dark:text-white">{formatDateTime(snap.tanggal)}</strong>
            <div className="text-gray-500">
              {sourceLabel(snap.sumber)} ({String(snap.metode || '').toUpperCase()})
            </div>
          </div>
        </div>

        <div className="overflow-x-auto border border-gray-200 dark:border-[#273B31] rounded-xl">
          <table className="w-full text-xs text-left">
            <thead className="bg-gray-50 dark:bg-[#182921] text-gray-600 dark:text-gray-300 uppercase">
              <tr>
                <th className="py-2 px-3">Uraian Pembayaran</th>
                <th className="py-2 px-3 text-right">Diskon</th>
                <th className="py-2 px-3 text-right">Dibayar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-[#273B31]">
              {(snap.items || []).map((it: any, idx: number) => (
                <tr key={idx}>
                  <td className="py-2 px-3 font-medium">
                    [{it.kategori}] {it.labelSnapshot}
                  </td>
                  <td className="py-2 px-3 text-right tabular-nums text-amber-600">
                    {formatRp(it.nominalDiskon || 0)}
                  </td>
                  <td className="py-2 px-3 text-right tabular-nums font-bold">
                    {formatRp(it.nominalDibayar)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-emerald-50/70 dark:bg-emerald-900/20 font-bold">
              <tr>
                <td colSpan={2} className="py-2.5 px-3">Total Diterima</td>
                <td className="py-2.5 px-3 text-right tabular-nums text-sm text-emerald-700 dark:text-emerald-400">
                  {formatRp(snap.totalBayar)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        {snap.alasanDiskon && (
          <div className="mt-2 text-xs text-amber-700 bg-amber-50 px-3 py-1.5 rounded-lg">
            Keterangan Diskon: <b>{snap.alasanDiskon}</b>
          </div>
        )}

        <div className="mt-5 flex items-end justify-between gap-4 pt-3 border-t border-dashed border-gray-200 dark:border-[#273B31]">
          <div className="flex items-center gap-2.5">
            {qrUrl && (
              <img src={qrUrl} alt="QR Validasi" className="w-16 h-16 rounded border border-gray-200 bg-white p-0.5" />
            )}
            <div className="text-[11px] text-gray-500">
              <div>Validasi Hash Digital:</div>
              <div className="font-mono font-semibold text-gray-700 dark:text-gray-300">
                {kuitansi.verifikasiHash}
              </div>
              {snap.sumber === 'wali_kelas' && (
                <div className="text-amber-700 font-semibold mt-0.5">
                  *Dana diterima Wali Kelas (Pembayaran Sah)
                </div>
              )}
            </div>
          </div>

          <div className="text-center text-xs min-w-[140px]">
            <div className="text-gray-500">Petugas Penerima,</div>
            {sigUrl ? (
              <img src={sigUrl} alt="TTD" className="h-12 mx-auto my-1 object-contain" />
            ) : (
              <div className="h-10" />
            )}
            <div className="font-bold text-gray-900 dark:text-white underline">
              {kuitansi.petugasNamaSnapshot || snap.petugasNama || 'Petugas Komite'}
            </div>
          </div>
        </div>

        <div className="mt-4 flex justify-end gap-2 print:hidden">
          <button
            onClick={onClose}
            className="min-h-[42px] px-4 rounded-xl border border-gray-200 dark:border-[#273B31] text-xs font-bold"
          >
            Tutup
          </button>
          <button
            onClick={() => window.print()}
            className="min-h-[42px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Printer size={15} /> Cetak / PDF
          </button>
        </div>
      </div>
    </div>
  );
};
