import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, CreditCard, Loader2, Printer, X } from 'lucide-react';
import QRCode from 'qrcode';
import { normalizeGelar } from '../../../lib/normalizeGelar';
import { formatNomorPeserta } from './examMobileUtils';

interface OnDemandSingleCardModalProps {
  isOpen: boolean;
  onClose: () => void;
  ujian: any;
  students: any[];
  selectedStudentId: string | null;
  onSelectStudentId: (id: string) => void;
  onPrintSingleOrRoom?: (ruangId?: string) => void;
}

/**
 * Renders strictly 1 participant card on-demand when opened and unmounts cleanly on close.
 * Prevents batch multi-card QR generation from lagging smartphone browsers.
 */
export const OnDemandSingleCardModal: React.FC<OnDemandSingleCardModalProps> = ({
  isOpen,
  onClose,
  ujian,
  students,
  selectedStudentId,
  onSelectStudentId,
  onPrintSingleOrRoom,
}) => {
  const [qrUrl, setQrUrl] = useState<string>('');
  const [generatingQr, setGeneratingQr] = useState(false);

  const activeIdx = Math.max(
    0,
    students.findIndex((d) => d.id === selectedStudentId)
  );
  const activeItem = isOpen && students.length > 0 ? students[activeIdx] || students[0] : null;
  const nomorPeserta = activeItem ? formatNomorPeserta(activeItem, ujian, activeIdx) : '-';

  useEffect(() => {
    if (!isOpen || !activeItem) {
      setQrUrl('');
      return;
    }

    let cancelled = false;
    setGeneratingQr(true);
    const s = activeItem.siswa || {};
    const ruang = activeItem.ruang?.namaRuang || activeItem.ruangId || '-';
    const payload = `Nama: ${s.fullName || '-'}\nNo. Peserta: ${nomorPeserta}\nNIS: ${s.nis || '-'}\nNISN: ${s.nisn || '-'}\nKelas: ${s.fullClassName || s.className || '-'}\nRuang: ${ruang}`;

    QRCode.toDataURL(payload, { width: 96, margin: 0, errorCorrectionLevel: 'L' })
      .then((url) => {
        if (!cancelled) setQrUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrUrl('');
      })
      .finally(() => {
        if (!cancelled) setGeneratingQr(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, activeItem, nomorPeserta]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, onClose]);

  if (!isOpen || !activeItem) return null;

  const s = activeItem.siswa || {};
  const ruangName = activeItem.ruang?.namaRuang || activeItem.ruangId || '-';
  const ttlDate = s.birthDate
    ? new Date(s.birthDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
    : '-';

  const ttdMaster = ujian?.pengaturan?.ttd || {};
  const ttdDist = ujian?.pengaturan?.distribusiTtd || {};
  const config = ujian?.pengaturan?.kartuPeserta || {};
  const tempat = config.tempat || ttdDist.tempat || ttdMaster.tempat || 'Wanasaba';
  const tglTtdRaw = config.tanggal || ttdDist.tanggal || ttdMaster.tanggal || ujian?.tanggalMulai;
  const parsedTtdDate = tglTtdRaw ? new Date(tglTtdRaw) : null;
  const tglTtd =
    parsedTtdDate && !Number.isNaN(parsedTtdDate.getTime())
      ? parsedTtdDate.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
      : new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
  const jabatan = config.jabatan || ttdDist.jabatan || ttdMaster.jabatan || 'Ketua Panitia';
  const namaKetua = normalizeGelar(config.nama || ttdDist.nama || ttdMaster.nama || '-');
  const nipKetua = config.nip || ttdDist.nip || ttdMaster.nip || '-';
  const signatureUrl = config.signatureUrl || '';
  const stampUrl = config.stampUrl || '';

  let photoSrc = s.photoUrl;
  if (!photoSrc) {
    const isFemale = String(s.gender || '').toLowerCase() === 'p' || String(s.gender || '').toLowerCase() === 'perempuan';
    photoSrc = isFemale ? '/avatar-female.png' : '/avatar-male.png';
  }

  return (
    <div
      className="mp-mobile-overlay-center fixed inset-0 z-[2150] flex items-end sm:items-center justify-center p-0 sm:p-4 print:hidden"
      onClick={onClose}
    >
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Preview Kartu Peserta On-Demand"
        data-mp-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 w-full max-w-md bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92dvh] animate-in slide-in-from-bottom-4 duration-200"
      >
        <div className="sm:hidden pt-2.5 pb-1 flex justify-center shrink-0" aria-hidden="true">
          <div className="h-1.5 w-11 rounded-full bg-gray-300 dark:bg-gray-700" />
        </div>

        {/* Header */}
        <div className="px-4 pt-2 sm:pt-4 pb-3 border-b border-[#DCE5E0] dark:border-[#273B31] flex items-start justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-extrabold text-text-primary dark:text-text-darkPrimary flex items-center gap-1.5">
              <CreditCard size={17} className="text-[#059669] shrink-0" />
              <span className="truncate">Preview Kartu Peserta</span>
            </h3>
            <p className="text-[11px] text-text-secondary dark:text-text-darkSecondary mt-0.5">
              Mode On-Demand: hanya 1 kartu dirender sesuai pilihan.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Preview Kartu"
            className="w-10 h-10 rounded-xl bg-[#F2F6F4] dark:bg-[#182921] text-text-secondary flex items-center justify-center shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        {/* Student Selector + Prev/Next */}
        <div className="px-4 py-2.5 bg-[#F6FAF8] dark:bg-[#14221B] border-b border-[#DCE5E0] dark:border-[#273B31] space-y-2 shrink-0">
          <select
            aria-label="Pilih Peserta untuk Preview"
            value={activeItem.id}
            onChange={(e) => onSelectStudentId(e.target.value)}
            className="w-full h-10 px-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#0D1612] text-xs font-bold text-text-primary dark:text-text-darkPrimary outline-none focus:border-[#059669]"
          >
            {students.map((st) => (
              <option key={st.id} value={st.id}>
                {st.siswa?.fullName || '-'} ({st.siswa?.fullClassName || st.siswa?.className || '-'} • {st.ruang?.namaRuang || '-'})
              </option>
            ))}
          </select>

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                const prev = (activeIdx - 1 + students.length) % students.length;
                onSelectStudentId(students[prev].id);
              }}
              className="min-h-[38px] px-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#0D1612] text-xs font-bold flex items-center gap-1 active:scale-95"
            >
              <ChevronLeft size={14} /> Sebelumnya
            </button>
            <span className="text-xs font-bold text-text-secondary tabular-nums">
              {activeIdx + 1} / {students.length}
            </span>
            <button
              type="button"
              onClick={() => {
                const next = (activeIdx + 1) % students.length;
                onSelectStudentId(students[next].id);
              }}
              className="min-h-[38px] px-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#0D1612] text-xs font-bold flex items-center gap-1 active:scale-95"
            >
              Berikutnya <ChevronRight size={14} />
            </button>
          </div>
        </div>

        {/* Strictly 1 Rendered Participant Card Node */}
        <div className="p-4 overflow-y-auto flex-1">
          <div
            className="preview-kartu-node mx-auto w-full max-w-[348px] bg-white text-slate-900 border-[1.5px] border-slate-800 rounded-xl overflow-hidden shadow-md"
            data-student-id={activeItem.id}
          >
            <div className="px-2.5 py-2 border-b-[1.5px] border-slate-800 bg-emerald-50/70 flex items-center justify-between gap-2 text-center">
              <div className="w-7 h-7 rounded-lg bg-[#047857] text-white font-extrabold text-[10px] flex items-center justify-center shrink-0">
                MA
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[9.5px] font-extrabold tracking-wider text-[#065F46]">KARTU PESERTA UJIAN</div>
                <div className="text-[10.5px] font-bold text-slate-900 truncate uppercase">
                  {ujian?.namaUjian || 'UJIAN MADRASAH'}
                </div>
                <div className="text-[8.5px] font-semibold text-slate-600">
                  TA {ujian?.tahunAjaran || '-'} • Semester {ujian?.semester || '-'}
                </div>
              </div>
              <div className="w-7 h-7 rounded-full border border-[#047857] text-[#047857] font-extrabold text-[9px] flex items-center justify-center shrink-0">
                M2
              </div>
            </div>

            <div className="px-3 py-2 text-[11px] space-y-1">
              <div className="grid grid-cols-[84px_8px_1fr]">
                <span className="text-slate-600 font-semibold">No. Peserta</span>
                <span>:</span>
                <strong className="font-mono text-[#047857]">{nomorPeserta}</strong>
              </div>
              <div className="grid grid-cols-[84px_8px_1fr]">
                <span className="text-slate-600 font-semibold">Nama</span>
                <span>:</span>
                <strong className="uppercase">{s.fullName || '-'}</strong>
              </div>
              <div className="grid grid-cols-[84px_8px_1fr]">
                <span className="text-slate-600 font-semibold">TTL</span>
                <span>:</span>
                <span>{s.birthPlace ? `${s.birthPlace}, ${ttlDate}` : ttlDate}</span>
              </div>
              <div className="grid grid-cols-[84px_8px_1fr]">
                <span className="text-slate-600 font-semibold">Kelas / NIS</span>
                <span>:</span>
                <span>
                  {s.fullClassName || s.className || '-'} / {s.nis || '-'}
                </span>
              </div>
              <div className="grid grid-cols-[84px_8px_1fr]">
                <span className="text-slate-600 font-semibold">Ruang / Meja</span>
                <span>:</span>
                <strong className="text-slate-900">
                  {ruangName} (Meja {activeItem.nomorMeja || '-'})
                </strong>
              </div>
            </div>

            <div className="px-3 py-2 border-t border-dashed border-slate-300 flex items-end justify-between gap-2 bg-slate-50/40">
              <img
                src={photoSrc}
                alt={s.fullName || 'Foto Peserta'}
                className="w-[42px] h-[54px] object-cover rounded border border-slate-300 bg-slate-100 shrink-0"
              />
              <div className="flex-1 min-w-0 text-center text-[9px] leading-tight text-slate-700">
                <div>
                  {tempat}, {tglTtd}
                </div>
                <div className="font-semibold">{jabatan}</div>
                <div className="h-5 flex items-center justify-center gap-1 relative my-0.5">
                  {stampUrl && (
                    <img src={stampUrl} alt="Stempel" className="h-5 object-contain opacity-80" />
                  )}
                  {signatureUrl ? (
                    <img src={signatureUrl} alt="TTD" className="h-5 object-contain" />
                  ) : (
                    <span className="text-[8px] px-1.5 py-0.5 border border-dashed border-emerald-600 rounded-full text-emerald-700 font-bold">
                      TERVERIFIKASI
                    </span>
                  )}
                </div>
                <div className="font-bold text-slate-900 truncate">{namaKetua}</div>
                <div className="text-[8px] text-slate-500">NIP. {nipKetua}</div>
              </div>
              <div className="shrink-0 text-center">
                {generatingQr ? (
                  <div className="w-[46px] h-[46px] flex items-center justify-center border border-slate-200 rounded bg-white">
                    <Loader2 size={16} className="animate-spin text-emerald-600" />
                  </div>
                ) : qrUrl ? (
                  <img
                    src={qrUrl}
                    alt="QR Validasi"
                    className="w-[46px] h-[46px] rounded border border-slate-200 bg-white p-0.5"
                    style={{ imageRendering: 'pixelated' }}
                  />
                ) : null}
                <div className="text-[7px] text-slate-500 mt-0.5">Scan Validasi</div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-[#DCE5E0] dark:border-[#273B31] bg-[#F6FAF8] dark:bg-[#14221B] flex items-center justify-end gap-2 pb-safe shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-4 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#0D1612] text-xs font-bold text-text-primary dark:text-text-darkPrimary active:scale-95"
          >
            Tutup
          </button>
          <button
            type="button"
            onClick={() => onPrintSingleOrRoom && onPrintSingleOrRoom(activeItem.ruangId)}
            className="min-h-[42px] px-4 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm active:scale-95"
          >
            <Printer size={15} />
            <span>Cetak Ruang Ini</span>
          </button>
        </div>
      </div>
    </div>
  );
};
