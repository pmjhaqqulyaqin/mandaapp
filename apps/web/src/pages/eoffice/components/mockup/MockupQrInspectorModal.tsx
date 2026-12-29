import React, { useState } from 'react';
import { X, ShieldAlert, CheckCircle2, Copy, Code2, QrCode } from 'lucide-react';
import { toast } from 'sonner';
import { QrSimulationPayload } from './types';

interface MockupQrInspectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  qrSvgDataUrl: string;
  payload: QrSimulationPayload;
}

export const MockupQrInspectorModal: React.FC<MockupQrInspectorModalProps> = ({
  isOpen,
  onClose,
  qrSvgDataUrl,
  payload,
}) => {
  const [showRawJson, setShowRawJson] = useState(false);

  if (!isOpen) return null;

  const rawJson = JSON.stringify(payload, null, 2);

  const handleCopyPayload = () => {
    navigator.clipboard.writeText(rawJson);
    toast.success('Payload QR simulasi disalin!');
  };

  return (
    <div
      className="mp-mobile-overlay-center fixed inset-0 z-[2070] flex items-center justify-center p-3 sm:p-4 print:hidden"
      onClick={onClose}
    >
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Inspektor Verifikasi QR TTE Simulasi"
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 w-full max-w-lg max-h-[88dvh] bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-3xl sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col"
      >
        <div className="px-4 py-3 bg-amber-50 dark:bg-amber-950/60 border-b border-amber-200 dark:border-amber-800/60 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-900 dark:text-amber-200">
            <ShieldAlert size={16} className="text-amber-600 shrink-0" />
            <span>SIMULASI VERIFIKASI QR TTE — NON-BSrE LIVE</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup inspektor QR"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/40"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto custom-scrollbar flex-1 min-h-0">
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-xs text-rose-800 dark:text-rose-200 leading-relaxed">
            <strong>Disclaimer Pengembangan:</strong> Hasil pembacaan ini adalah <strong>simulasi lokal</strong> untuk desain tata letak PMA 12/2026. Sertifikat elektronik dan verifikasi TTE resmi dari <strong>BSrE BSSN</strong> belum diaktifkan.
          </div>

          <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-[#F2F6F4] dark:bg-[#0A110E] border border-[#DCE5E0] dark:border-[#273B31]">
            <div className="w-20 h-20 rounded-xl bg-white p-1.5 border border-gray-200 flex items-center justify-center shrink-0">
              {qrSvgDataUrl ? (
                <img src={qrSvgDataUrl} alt="QR TTE Mockup" className="w-full h-full object-contain" />
              ) : (
                <QrCode size={28} className="text-gray-400" />
              )}
            </div>
            <div className="min-w-0 space-y-1">
              <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 text-[10px] font-bold">
                <CheckCircle2 size={11} /> Struktur Payload Valid (Simulasi)
              </div>
              <div className="text-xs font-mono font-bold text-[#0F1F18] dark:text-[#EDF4F0] break-all">
                {payload.nomor}
              </div>
              <div className="text-[11px] text-[#4A6156] dark:text-[#9BB2A7]">
                {payload.instansi} • Derajat <b>{payload.derajat}</b>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-[#DCE5E0] dark:border-[#273B31] divide-y divide-[#DCE5E0]/70 dark:divide-[#273B31] text-xs">
            {[
              ['Penandatangan (Tanpa Gelar)', payload.penandatanganTanpaGelar],
              ['NIP Pejabat', payload.nip],
              ['Jabatan / Mandat', `${payload.jabatanPenandatangan} (${payload.mandat})`],
              ['Jenis Naskah', payload.jenisNaskah],
              ['Perihal', payload.perihal],
              ['Status Paraf Konsep', payload.parafSummary],
              ['Waktu Simulasi', payload.signedAtIso],
              ['SHA-256 Digest (Simulasi)', payload.documentSha256Sim],
            ].map(([k, v]) => (
              <div key={k} className="px-3 py-2 flex flex-col sm:flex-row sm:justify-between gap-0.5 sm:gap-3">
                <span className="text-[#4A6156] dark:text-[#9BB2A7] shrink-0">{k}</span>
                <span className="font-semibold text-[#0F1F18] dark:text-[#EDF4F0] sm:text-right break-all">
                  {v}
                </span>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setShowRawJson((prev) => !prev)}
              className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] text-xs font-semibold flex items-center gap-1.5"
            >
              <Code2 size={14} /> {showRawJson ? 'Sembunyikan JSON' : 'Lihat Payload JSON'}
            </button>
            <button
              type="button"
              onClick={handleCopyPayload}
              className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#EAF4EF] dark:bg-[#182921] text-[#065F46] dark:text-[#A7F3D0] text-xs font-bold flex items-center gap-1.5"
            >
              <Copy size={14} /> Salin Payload
            </button>
          </div>

          {showRawJson && (
            <pre className="p-3 rounded-xl bg-[#0A110E] text-emerald-300 text-[11px] font-mono overflow-x-auto max-h-48">
              {rawJson}
            </pre>
          )}
        </div>
      </div>
    </div>
  );
};
