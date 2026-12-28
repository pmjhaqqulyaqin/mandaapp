import React, { useState, useEffect, useRef } from 'react';
import QRCode from 'qrcode';
import { X, Printer, QrCode, Stamp, CheckCircle2, AlertTriangle } from 'lucide-react';
import { KopMadrasahPma } from './KopMadrasahPma';
import { angkaTerbilangSatuDigit, stripAcademicTitlesClient } from '../utils';
import { useSiteSettings } from '../../../hooks/api/useSettings';

interface MockupGeneratorSuratModalProps {
  isOpen: boolean;
  onClose: () => void;
  surat?: any | null;
  eofficeSettings?: any | null;
}

type MockDraftType = 'Surat Dinas' | 'Surat Tugas' | 'Nota Dinas' | 'Surat Keterangan (SKet)';

export const MockupGeneratorSuratModal = ({
  isOpen,
  onClose,
  surat,
  eofficeSettings,
}: MockupGeneratorSuratModalProps) => {
  const { get } = useSiteSettings();
  const [draftType, setDraftType] = useState<MockDraftType>('Surat Dinas');
  const [useQrTte, setUseQrTte] = useState(true);
  const [qrSvgDataUrl, setQrSvgDataUrl] = useState('');
  const [tujuanDraft, setTujuanDraft] = useState('');
  const [isiDraft, setIsiDraft] = useState('');
  const [tembusanList, setTembusanList] = useState('');
  const [parafTuChecked, setParafTuChecked] = useState(true);
  const [parafWkmChecked, setParafWkmChecked] = useState(true);
  const paperRef = useRef<HTMLDivElement>(null);

  const nomorSample =
    surat?.nomorLengkap ||
    (draftType === 'Surat Dinas'
      ? `B/17/${eofficeSettings?.kodeJabatanDefault || 'MA.18.07'}/HM.01/12/2026`
      : draftType === 'Surat Tugas'
      ? `18/${eofficeSettings?.kodeJabatanDefault || 'MA.18.07'}/KP.01/12/2026`
      : draftType === 'Nota Dinas'
      ? `19/${eofficeSettings?.kodeJabatanDefault || 'MA.18.07'}/OT.01/12/2026`
      : `20/${eofficeSettings?.kodeJabatanDefault || 'MA.18.07'}/KS.00/SKet/12/2026`);

  const perihalText = surat?.perihal || 'Permohonan Koordinasi Program Pembelajaran Madrasah';
  const signerNameNoTitle =
    eofficeSettings?.namaKamadTanpaGelar ||
    stripAcademicTitlesClient(get('principal_name')) ||
    'Nama Kepala Madrasah Tanpa Gelar';
  const signerNip = eofficeSettings?.nipKamad || get('principal_nip') || '19xxxxxxxxxxxxxx';

  useEffect(() => {
    if (!isOpen) return;
    setTujuanDraft(surat?.tujuan || 'Kepala Kantor Kementerian Agama Kabupaten Lombok Timur\ndi Selong');
    setIsiDraft(
      `Dengan hormat,\n\nSehubungan dengan ${perihalText.toLowerCase()}, dengan ini kami sampaikan permohonan koordinasi serta dukungan pelaksanaan kegiatan di lingkungan Madrasah Aliyah Negeri 2 Lombok Timur sesuai ketentuan tata naskah dinas yang berlaku.\n\nDemikian disampaikan, atas perhatian dan kerja sama Bapak/Ibu kami ucapkan terima kasih.`
    );
    setTembusanList('Kepala Kantor Wilayah Kementerian Agama Provinsi NTB');
  }, [isOpen, surat?.id, perihalText, surat?.tujuan]);

  useEffect(() => {
    if (!isOpen || !useQrTte) return;
    const payload = JSON.stringify({
      mode: 'MOCKUP_TTE_PMA_12_2026',
      nomor: nomorSample,
      perihal: perihalText,
      penandatangan: signerNameNoTitle,
      instansi: 'MAN 2 Lombok Timur',
    });
    QRCode.toDataURL(payload, { width: 128, margin: 1 })
      .then(setQrSvgDataUrl)
      .catch(() => setQrSvgDataUrl(''));
  }, [isOpen, useQrTte, nomorSample, perihalText, signerNameNoTitle]);

  if (!isOpen) return null;

  const tembusanItems = tembusanList
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);

  const lampiranLabel = surat?.jumlahLampiran
    ? angkaTerbilangSatuDigit(surat.jumlahLampiran, surat.satuanLampiran || 'berkas')
    : 'Satu berkas';

  const handlePrintMockup = () => {
    if (!paperRef.current) return;
    const win = window.open('', '_blank', 'width=900,height=1050');
    if (!win) return;
    win.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Mockup Draf PMA 12/2026 — ${nomorSample}</title>
        <style>
          @page { size: A4; margin: 20mm 20mm 25mm 30mm; }
          body { font-family: Arial, Helvetica, sans-serif; color: #000; font-size: 12pt; line-height: 1.45; margin: 0; }
          .watermark { border: 1px dashed #b45309; background: #fffbeb; color: #92400e; padding: 6px 10px; font-size: 9pt; text-align: center; margin-bottom: 12px; font-weight: bold; }
        </style>
      </head>
      <body>
        <div class="watermark">DOKUMEN MOCKUP PENGEMBANGAN — SIMULASI TATA NASKAH &amp; QR TTE PMA 12/2026</div>
        ${paperRef.current.innerHTML}
        <script>window.onload = () => window.print();</script>
      </body>
      </html>
    `);
    win.document.close();
  };

  return (
    <div
      className="mp-mobile-overlay-center fixed inset-0 z-[2060] flex items-center justify-center p-2 sm:p-4 print:hidden"
      onClick={onClose}
    >
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Mockup Pratinjau Generator Surat & QR TTE"
        data-mp-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 w-full max-w-5xl max-h-[92dvh] bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-3xl sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col"
      >
        {/* Banner Mockup Notice */}
        <div className="px-4 sm:px-5 py-2.5 bg-amber-50 dark:bg-amber-950/50 border-b border-amber-200 dark:border-amber-800/60 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 text-xs text-amber-900 dark:text-amber-200 font-semibold">
            <AlertTriangle size={15} className="shrink-0 text-amber-600" />
            <span>
              <strong>MOCKUP TAHAP LANJUT:</strong> Simulasi Pratinjau Draf Naskah, Log Paraf &amp; QR TTE (PMA 12/2026). Belum terhubung BSrE live.
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Mockup"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/40 shrink-0"
          >
            <X size={17} />
          </button>
        </div>

        {/* Workspace Split */}
        <div className="flex-1 min-h-0 overflow-y-auto grid grid-cols-1 lg:grid-cols-12">
          {/* Controls Panel */}
          <div className="lg:col-span-4 p-4 space-y-4 border-b lg:border-b-0 lg:border-r border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4]/70 dark:bg-[#0A110E]">
            <div>
              <label className="block text-xs font-bold uppercase text-[#4A6156] dark:text-[#9BB2A7] mb-1">
                Model Naskah Simulasi
              </label>
              <select
                value={draftType}
                onChange={(e) => setDraftType(e.target.value as MockDraftType)}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] text-sm outline-none"
              >
                <option value="Surat Dinas">Surat Dinas (Eksternal)</option>
                <option value="Surat Tugas">Surat Tugas / Perintah</option>
                <option value="Nota Dinas">Nota Dinas (Internal)</option>
                <option value="Surat Keterangan (SKet)">Surat Keterangan (SKet)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-[#4A6156] dark:text-[#9BB2A7] mb-1">
                Tujuan Surat (Yth.)
              </label>
              <textarea
                rows={2}
                value={tujuanDraft}
                onChange={(e) => setTujuanDraft(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] text-xs outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-[#4A6156] dark:text-[#9BB2A7] mb-1">
                Batang Tubuh Draf (Arial 12pt)
              </label>
              <textarea
                rows={5}
                value={isiDraft}
                onChange={(e) => setIsiDraft(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] text-xs outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-[#4A6156] dark:text-[#9BB2A7] mb-1">
                Tembusan (1 baris per penerima)
              </label>
              <textarea
                rows={2}
                value={tembusanList}
                onChange={(e) => setTembusanList(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] text-xs outline-none"
              />
            </div>

            {/* Simulasi Log Paraf Elektronik (PMA Hal. 61) */}
            <div className="p-3 rounded-xl bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] space-y-2">
              <span className="text-[11px] font-bold uppercase text-[#059669] block">
                Simulasi Log Paraf Elektronik (Hal. 61)
              </span>
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input type="checkbox" checked={parafTuChecked} onChange={(e) => setParafTuChecked(e.target.checked)} className="accent-[#059669]" />
                <span>Ka. Ur Tata Usaha (Paraf Koordinasi)</span>
              </label>
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input type="checkbox" checked={parafWkmChecked} onChange={(e) => setParafWkmChecked(e.target.checked)} className="accent-[#059669]" />
                <span>Wakil Kepala Bidang Terkait</span>
              </label>
            </div>

            {/* Mode TTE vs Basah */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setUseQrTte(true)}
                className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 ${
                  useQrTte
                    ? 'bg-[#059669] text-white border-[#059669]'
                    : 'bg-white dark:bg-[#121D18] border-[#DCE5E0] dark:border-[#273B31]'
                }`}
              >
                <QrCode size={15} /> QR TTE (Mockup)
              </button>
              <button
                type="button"
                onClick={() => setUseQrTte(false)}
                className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 ${
                  !useQrTte
                    ? 'bg-[#059669] text-white border-[#059669]'
                    : 'bg-white dark:bg-[#121D18] border-[#DCE5E0] dark:border-[#273B31]'
                }`}
              >
                <Stamp size={15} /> TTD Basah + Cap
              </button>
            </div>

            <button
              type="button"
              onClick={handlePrintMockup}
              className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-[#0F1F18] dark:bg-[#34D399] text-white dark:text-[#0F1F18] font-bold text-xs flex items-center justify-center gap-2"
            >
              <Printer size={15} /> Cetak Pratinjau Draf (Mockup)
            </button>
          </div>

          {/* A4 Paper Preview */}
          <div className="lg:col-span-8 p-4 sm:p-6 bg-gray-100 dark:bg-[#080E0B] overflow-x-auto">
            <div
              ref={paperRef}
              className="mx-auto bg-white text-black shadow-lg border border-gray-300"
              style={{
                width: '100%',
                maxWidth: '210mm',
                minHeight: '260mm',
                padding: '18mm 20mm 22mm 25mm',
                fontFamily: 'Arial, Helvetica, sans-serif',
                fontSize: '11.5pt',
                lineHeight: 1.45,
              }}
            >
              <KopMadrasahPma settings={eofficeSettings} compact />

              <div className="mt-4 flex justify-between items-start gap-4 text-[11pt]">
                {draftType === 'Surat Dinas' ? (
                  <table className="border-collapse">
                    <tbody>
                      <tr>
                        <td className="pr-3">Nomor</td>
                        <td className="pr-2">:</td>
                        <td className="font-semibold">{nomorSample}</td>
                      </tr>
                      <tr>
                        <td className="pr-3">Sifat</td>
                        <td className="pr-2">:</td>
                        <td>{surat?.sifat || 'Biasa'}</td>
                      </tr>
                      <tr>
                        <td className="pr-3">Lampiran</td>
                        <td className="pr-2">:</td>
                        <td>{lampiranLabel}</td>
                      </tr>
                      <tr>
                        <td className="pr-3 align-top">Hal</td>
                        <td className="pr-2 align-top">:</td>
                        <td className="font-semibold">{perihalText}</td>
                      </tr>
                    </tbody>
                  </table>
                ) : (
                  <div className="w-full text-center my-2">
                    <div className="font-bold uppercase tracking-wide underline" style={{ fontSize: '12pt' }}>
                      {draftType}
                    </div>
                    <div className="font-semibold">Nomor: {nomorSample}</div>
                  </div>
                )}

                {draftType === 'Surat Dinas' && (
                  <div className="text-right shrink-0 whitespace-nowrap">
                    {new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}
                  </div>
                )}
              </div>

              {draftType === 'Surat Dinas' && (
                <div className="mt-5 whitespace-pre-line">
                  <div>Yth.</div>
                  <div>{tujuanDraft}</div>
                </div>
              )}

              <div className="mt-5 whitespace-pre-line text-justify">
                {isiDraft}
              </div>

              {/* Signature Block */}
              <div className="mt-8 flex justify-between items-end gap-4">
                <div className="text-[9pt] text-gray-600 max-w-[48%] space-y-1">
                  <div className="font-bold text-gray-700">Riwayat Paraf Konsep (Mockup):</div>
                  <div className="flex items-center gap-1">
                    <CheckCircle2 size={11} className={parafTuChecked ? 'text-emerald-700' : 'text-gray-400'} />
                    Ka. Ur TU: {parafTuChecked ? 'Disetujui' : 'Menunggu'}
                  </div>
                  <div className="flex items-center gap-1">
                    <CheckCircle2 size={11} className={parafWkmChecked ? 'text-emerald-700' : 'text-gray-400'} />
                    Wakamad Terkait: {parafWkmChecked ? 'Disetujui' : 'Menunggu'}
                  </div>
                </div>

                <div className="w-64 text-left text-[11pt]">
                  {surat?.mandatJenis === 'an' ? (
                    <>
                      <div>a.n. Kepala Madrasah</div>
                      <div>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;Kepala Urusan Tata Usaha,</div>
                    </>
                  ) : (
                    <div>Kepala Madrasah,</div>
                  )}

                  {useQrTte ? (
                    <div className="my-2 flex items-center gap-2.5 p-1.5 border border-dashed border-emerald-700/60 bg-emerald-50/40 rounded">
                      {qrSvgDataUrl && (
                        <img src={qrSvgDataUrl} alt="Simulasi QR TTE" className="w-16 h-16 shrink-0" />
                      )}
                      <div className="text-[8pt] leading-tight text-gray-700">
                        <div className="font-bold text-emerald-800">Ditandatangani Elektronik</div>
                        <div>Simulasi TTE BSrE (Mockup)</div>
                        <div className="font-mono text-[7pt] text-gray-500">Tanpa Cap Dinas Basah</div>
                      </div>
                    </div>
                  ) : (
                    <div className="my-3 h-16 flex items-center">
                      <div className="border-2 border-purple-700/40 text-purple-700/60 rounded-full w-14 h-14 flex items-center justify-center text-[7pt] text-center font-bold leading-tight">
                        CAP UNGU
                        <br />
                        (BASAH)
                      </div>
                    </div>
                  )}

                  <div className="font-bold">{signerNameNoTitle}</div>
                  <div>NIP. {signerNip}</div>
                </div>
              </div>

              {tembusanItems.length > 0 && (
                <div className="mt-8 text-[10pt]">
                  <div className="font-semibold">Tembusan{tembusanItems.length > 1 ? ':' : ''}</div>
                  {tembusanItems.length === 1 ? (
                    <div>{tembusanItems[0]}</div>
                  ) : (
                    <ol className="list-decimal pl-5 m-0">
                      {tembusanItems.map((t, i) => (
                        <li key={i}>{t}</li>
                      ))}
                    </ol>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
