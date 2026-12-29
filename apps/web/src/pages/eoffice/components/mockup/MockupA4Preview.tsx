import React from 'react';
import { CheckCircle2, Clock, AlertCircle, ShieldAlert } from 'lucide-react';
import { KopMadrasahPma } from '../KopMadrasahPma';
import { angkaTerbilangSatuDigit, stripAcademicTitlesClient } from '../../utils';
import { DRAFT_TYPE_META_MAP } from './MockupDraftTemplates';
import { MockupDraftState, ParafLogItem } from './types';

interface MockupA4PreviewProps {
  paperRef: React.RefObject<HTMLDivElement>;
  draft: MockupDraftState;
  eofficeSettings?: any | null;
  parafLogs: ParafLogItem[];
  qrSvgDataUrl: string;
  sha256Digest: string;
  zoomScale: number;
}

function formatTanggalIndo(dateIso?: string): string {
  if (!dateIso) {
    return new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  }
  const parsed = new Date(`${dateIso}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateIso;
  return parsed.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
}

function renderMandatLines(draft: MockupDraftState): { lines: string[]; indented: boolean } {
  const pemberi = draft.pemberiMandatJabatan.trim() || 'Kepala Madrasah';
  const pelaksana = draft.pelaksanaJabatan.trim() || 'Kepala Urusan Tata Usaha';

  switch (draft.mandatJenis) {
    case 'an':
      return { lines: [`a.n. ${pemberi}`, `${pelaksana},`], indented: true };
    case 'ub':
      return { lines: [`a.n. ${pemberi}`, `u.b. ${pelaksana},`], indented: true };
    case 'plt':
      return { lines: [`Plt. ${pelaksana},`], indented: false };
    case 'plh':
      return { lines: [`Plh. ${pelaksana},`], indented: false };
    case 'langsung':
    default:
      return { lines: [`${pemberi},`], indented: false };
  }
}

function getSecurityStampMeta(derajat: string) {
  if (derajat === 'SR') {
    return {
      text: 'SANGAT RAHASIA',
      cls: 'border-red-600 text-red-600 bg-red-50/60',
    };
  }
  if (derajat === 'R') {
    return {
      text: 'RAHASIA',
      cls: 'border-red-600 text-red-600 bg-red-50/60',
    };
  }
  if (derajat === 'T') {
    return {
      text: 'TERBATAS',
      cls: 'border-gray-900 text-gray-900 bg-gray-100/80',
    };
  }
  return null;
}

export const MockupA4Preview: React.FC<MockupA4PreviewProps> = ({
  paperRef,
  draft,
  eofficeSettings,
  parafLogs,
  qrSvgDataUrl,
  sha256Digest,
  zoomScale,
}) => {
  const meta = DRAFT_TYPE_META_MAP[draft.draftType];
  const signerNameClean =
    stripAcademicTitlesClient(draft.penandatanganNama) || 'Nama Penandatangan Tanpa Gelar';
  const tanggalDisplay = formatTanggalIndo(draft.tanggalNaskah);
  const lampiranLabel =
    draft.lampiranCount > 0
      ? angkaTerbilangSatuDigit(draft.lampiranCount, draft.satuanLampiran || 'berkas')
      : '-';

  const tembusanItems = draft.tembusanList
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);

  const petugasItems = draft.petugasList
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);

  const securityStamp = meta.usesDerajatStamp ? getSecurityStampMeta(draft.derajatKode) : null;
  const isRedSecurity = draft.derajatKode === 'R' || draft.derajatKode === 'SR';
  const mandatHeader = renderMandatLines(draft);

  const SignatureBlock = () => (
    <div className="w-[72mm] text-left text-[10.5pt] leading-snug shrink-0">
      <div className="mb-1">
        {draft.draftType === 'SE'
          ? `Ditetapkan di ${draft.tempatTerbit || 'Selong'}`
          : draft.draftType !== 'SD' && draft.draftType !== 'ND'
          ? `${draft.tempatTerbit || 'Selong'}, ${tanggalDisplay}`
          : null}
      </div>
      {draft.draftType === 'SE' && <div className="mb-2">pada tanggal {tanggalDisplay}</div>}

      <div>
        {mandatHeader.lines.map((line, i) => (
          <div key={i} className={mandatHeader.indented && i > 0 ? 'pl-6' : ''}>
            {line}
          </div>
        ))}
      </div>

      {draft.useQrTte ? (
        <div className="my-2 flex items-center gap-2.5 p-1.5 border border-dashed border-emerald-700/70 bg-emerald-50/40 rounded">
          {qrSvgDataUrl && (
            <img src={qrSvgDataUrl} alt="Simulasi QR TTE" className="w-16 h-16 shrink-0" />
          )}
          <div className="text-[7.5pt] leading-tight text-gray-800">
            <div className="font-bold text-emerald-900">Ditandatangani secara elektronik</div>
            <div>Simulasi TTE BSrE (Mockup)</div>
            <div className="font-mono text-[6.8pt] text-gray-600 break-all">
              ID: {sha256Digest.slice(0, 12).toUpperCase()}
            </div>
            <div className="text-[6.8pt] text-amber-800 font-semibold mt-0.5">
              Tanpa Cap Basah • Belum BSrE Live
            </div>
          </div>
        </div>
      ) : (
        <div className="my-3 h-16 flex items-center">
          <div className="border-2 border-purple-700/45 text-purple-700/70 rounded-full w-14 h-14 flex items-center justify-center text-[6.8pt] text-center font-bold leading-tight">
            CAP UNGU
            <br />
            (BASAH)
          </div>
        </div>
      )}

      <div className="font-bold underline decoration-transparent">{signerNameClean}</div>
      <div>NIP. {draft.penandatanganNip || '-'}</div>
    </div>
  );

  return (
    <div className="w-full flex flex-col items-center">
      <div
        className="origin-top transition-transform duration-200"
        style={{
          transform: `scale(${zoomScale})`,
          marginBottom: zoomScale < 1 ? `${(zoomScale - 1) * 290}mm` : '0px',
        }}
      >
        <div
          ref={paperRef}
          className="bg-white text-black shadow-xl border border-gray-300 relative"
          style={{
            width: '210mm',
            minHeight: '297mm',
            padding: '18mm 20mm 25mm 30mm',
            fontFamily: 'Arial, Helvetica, sans-serif',
            fontSize: '12pt',
            lineHeight: 1.45,
          }}
        >
          {/* Sudut Kanan Atas: Klasifikasi Keamanan & Nomor Salinan (PMA Hal. 58-59) */}
          {(securityStamp || (isRedSecurity && draft.nomorSalinan)) && (
            <div className="flex justify-end items-center gap-2 mb-2">
              {isRedSecurity && draft.nomorSalinan && (
                <span className="px-2 py-0.5 border border-red-600 text-red-700 text-[9pt] font-bold uppercase tracking-wider">
                  {draft.nomorSalinan}
                </span>
              )}
              {securityStamp && (
                <span className={`px-2.5 py-0.5 border-2 text-[9pt] font-extrabold uppercase tracking-wider ${securityStamp.cls}`}>
                  {securityStamp.text}
                </span>
              )}
            </div>
          )}

          {/* Kop Dinas PMA 12/2026 */}
          <KopMadrasahPma
            settings={eofficeSettings}
            variant={draft.draftType === 'SE' ? 'edaran' : 'default'}
            compact
          />

          {/* Kepala Naskah sesuai Jenis */}
          {draft.draftType === 'SD' && (
            <>
              <div className="mt-4 flex justify-between items-start gap-4 text-[11pt]">
                <table className="border-collapse">
                  <tbody>
                    <tr>
                      <td className="pr-3">Nomor</td>
                      <td className="pr-2">:</td>
                      <td className="font-semibold">{draft.nomorSurat}</td>
                    </tr>
                    <tr>
                      <td className="pr-3">Sifat</td>
                      <td className="pr-2">:</td>
                      <td>{draft.sifat || 'Biasa'}</td>
                    </tr>
                    <tr>
                      <td className="pr-3">Lampiran</td>
                      <td className="pr-2">:</td>
                      <td>{lampiranLabel}</td>
                    </tr>
                    <tr>
                      <td className="pr-3 align-top">Hal</td>
                      <td className="pr-2 align-top">:</td>
                      <td className="font-semibold max-w-[95mm]">{draft.perihal}</td>
                    </tr>
                  </tbody>
                </table>
                <div className="text-right shrink-0 whitespace-nowrap">
                  {draft.tempatTerbit ? `${draft.tempatTerbit}, ` : ''}{tanggalDisplay}
                </div>
              </div>

              <div className="mt-5 whitespace-pre-line text-[11.5pt]">
                <div>Yth.</div>
                <div>{draft.tujuan}</div>
              </div>
            </>
          )}

          {draft.draftType === 'ND' && (
            <div className="mt-4 space-y-3 text-[11pt]">
              <div className="text-center">
                <div className="font-bold uppercase tracking-wide underline" style={{ fontSize: '12pt' }}>
                  NOTA DINAS
                </div>
                <div className="font-semibold">Nomor: {draft.nomorSurat}</div>
              </div>
              <table className="w-full border-collapse border-b-2 border-black pb-2">
                <tbody>
                  <tr>
                    <td className="w-28 py-0.5 align-top">Yth.</td>
                    <td className="w-4 py-0.5 align-top">:</td>
                    <td className="py-0.5 whitespace-pre-line">{draft.tujuan}</td>
                  </tr>
                  <tr>
                    <td className="py-0.5">Dari</td>
                    <td className="py-0.5">:</td>
                    <td className="py-0.5">{draft.dariNota || draft.pelaksanaJabatan}</td>
                  </tr>
                  <tr>
                    <td className="py-0.5">Tanggal</td>
                    <td className="py-0.5">:</td>
                    <td className="py-0.5">{tanggalDisplay}</td>
                  </tr>
                  <tr>
                    <td className="py-0.5">Sifat</td>
                    <td className="py-0.5">:</td>
                    <td className="py-0.5">{draft.sifat || 'Biasa'}</td>
                  </tr>
                  <tr>
                    <td className="py-0.5">Lampiran</td>
                    <td className="py-0.5">:</td>
                    <td className="py-0.5">{lampiranLabel}</td>
                  </tr>
                  <tr>
                    <td className="py-0.5 align-top">Hal</td>
                    <td className="py-0.5 align-top">:</td>
                    <td className="py-0.5 font-semibold pb-2">{draft.perihal}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}

          {draft.draftType === 'SE' && (
            <div className="mt-3 text-center space-y-1 text-[11.5pt]">
              <div className="font-bold uppercase tracking-wide">SURAT EDARAN</div>
              <div className="font-semibold">NOMOR {draft.nomorSurat}</div>
              <div className="font-bold uppercase pt-1">TENTANG</div>
              <div className="font-bold uppercase max-w-[140mm] mx-auto">{draft.perihal}</div>
              {draft.tujuan && (
                <div className="text-left pt-3 text-[11pt]">
                  <span className="font-semibold">Yth. </span>
                  {draft.tujuan}
                </div>
              )}
            </div>
          )}

          {(draft.draftType === 'ST' ||
            draft.draftType === 'SKet' ||
            draft.draftType === 'BA' ||
            draft.draftType === 'SPTJM') && (
            <div className="mt-4 text-center space-y-0.5 text-[11.5pt]">
              <div className="font-bold uppercase tracking-wide underline">
                {meta.formalTitle}
              </div>
              <div className="font-semibold">Nomor: {draft.nomorSurat}</div>
            </div>
          )}

          {/* Blok Struktur Khusus per Naskah */}
          {draft.draftType === 'ST' && (
            <div className="mt-4 space-y-2.5 text-[11.5pt]">
              {draft.dasarNaskah && (
                <div className="flex gap-3">
                  <span className="w-28 shrink-0 font-semibold">Dasar</span>
                  <span>:</span>
                  <div className="flex-1 text-justify whitespace-pre-line">{draft.dasarNaskah}</div>
                </div>
              )}
              <div className="text-center font-bold uppercase tracking-wide pt-1">Memberi Tugas</div>
              {petugasItems.length > 0 && (
                <div className="flex gap-3">
                  <span className="w-28 shrink-0 font-semibold">Kepada</span>
                  <span>:</span>
                  <ol className="flex-1 list-decimal pl-4 m-0 space-y-1">
                    {petugasItems.map((row, idx) => (
                      <li key={idx}>{row}</li>
                    ))}
                  </ol>
                </div>
              )}
              <div className="flex gap-3">
                <span className="w-28 shrink-0 font-semibold">Untuk</span>
                <span>:</span>
                <div className="flex-1 text-justify whitespace-pre-line">{draft.isiDraft}</div>
              </div>
            </div>
          )}

          {draft.draftType === 'SKet' && (
            <div className="mt-4 space-y-3 text-[11.5pt]">
              <div>Yang bertanda tangan di bawah ini:</div>
              <table className="w-full border-collapse ml-4">
                <tbody>
                  <tr>
                    <td className="w-36 py-0.5">Nama</td>
                    <td className="w-4">:</td>
                    <td className="font-semibold">{signerNameClean}</td>
                  </tr>
                  <tr>
                    <td className="py-0.5">NIP</td>
                    <td>:</td>
                    <td>{draft.penandatanganNip || '-'}</td>
                  </tr>
                  <tr>
                    <td className="py-0.5">Jabatan</td>
                    <td>:</td>
                    <td>{draft.mandatJenis === 'langsung' ? draft.pemberiMandatJabatan : draft.pelaksanaJabatan}</td>
                  </tr>
                </tbody>
              </table>
              <div>Menerangkan dengan sesungguhnya bahwa:</div>
              {petugasItems.length > 0 && (
                <div className="ml-4 p-2.5 bg-gray-50/70 border border-gray-200 rounded space-y-1 text-[11pt]">
                  {petugasItems.map((line, i) => (
                    <div key={i}>{line}</div>
                  ))}
                </div>
              )}
              <div className="whitespace-pre-line text-justify">{draft.isiDraft}</div>
            </div>
          )}

          {draft.draftType === 'BA' && (
            <div className="mt-4 space-y-3 text-[11.5pt]">
              {draft.dasarNaskah && (
                <div className="whitespace-pre-line text-justify">{draft.dasarNaskah}</div>
              )}
              <ol className="list-decimal pl-5 space-y-1">
                <li>{draft.tujuan || 'Pihak Kesatu'}</li>
                {petugasItems.map((p, idx) => (
                  <li key={idx}>{p}</li>
                ))}
              </ol>
              <div className="whitespace-pre-line text-justify">{draft.isiDraft}</div>
            </div>
          )}

          {draft.draftType === 'SPTJM' && (
            <div className="mt-4 space-y-3 text-[11.5pt]">
              <div>Yang bertanda tangan di bawah ini, {signerNameClean} ({draft.mandatJenis === 'langsung' ? draft.pemberiMandatJabatan : draft.pelaksanaJabatan}, NIP. {draft.penandatanganNip || '-'}):</div>
              {petugasItems.length > 0 && (
                <div className="p-2.5 border border-gray-300 text-[11pt] space-y-1">
                  {petugasItems.map((line, i) => (
                    <div key={i}>{line}</div>
                  ))}
                </div>
              )}
              <div className="whitespace-pre-line text-justify">{draft.isiDraft}</div>
            </div>
          )}

          {(draft.draftType === 'SD' || draft.draftType === 'ND' || draft.draftType === 'SE') && (
            <div className="mt-4 space-y-3 text-[11.5pt]">
              {draft.draftType === 'SE' && draft.dasarNaskah && (
                <div className="text-justify">
                  <strong>Dasar:</strong> {draft.dasarNaskah}
                </div>
              )}
              <div className="whitespace-pre-line text-justify">{draft.isiDraft}</div>
            </div>
          )}

          {/* Catatan distribusi untuk R/SR sesuai Bab IV */}
          {isRedSecurity && (
            <div className="mt-5 p-2 border border-red-400 bg-red-50/40 text-[8.5pt] text-red-900 flex items-start gap-1.5">
              <ShieldAlert size={13} className="shrink-0 mt-0.5 text-red-600" />
              <span>
                <strong>Pengamanan Naskah {draft.derajatKode} (PMA 12/2026):</strong> Gunakan sampul rangkap 2 dan batasi akses hanya kepada pejabat penerima berwenang.
              </span>
            </div>
          )}

          {/* Blok Tanda Tangan + Opsional Ringkasan Paraf Demo */}
          <div className="mt-8 flex justify-between items-end gap-4">
            <div className="flex-1 min-w-0">
              {draft.draftType === 'BA' ? (
                <div className="w-56 text-[10.5pt]">
                  <div>Pihak Kedua,</div>
                  <div className="h-16" />
                  <div className="font-bold border-b border-black pb-0.5 inline-block min-w-[42mm]">
                    {petugasItems[0]?.split('(')[0]?.trim() || 'Pihak Kedua'}
                  </div>
                </div>
              ) : draft.showParafOnPaper ? (
                <div className="text-[8.5pt] text-gray-700 max-w-[92%] space-y-1 p-2 border border-dashed border-gray-300 rounded">
                  <div className="font-bold text-gray-800">
                    Audit Log Paraf Konsep (Toggle Demo PMA Hal. 61):
                  </div>
                  {parafLogs.map((log) => (
                    <div key={log.id} className="flex items-center gap-1.5">
                      {log.status === 'disetujui' ? (
                        <CheckCircle2 size={10} className="text-emerald-700 shrink-0" />
                      ) : log.status === 'revisi' ? (
                        <AlertCircle size={10} className="text-rose-600 shrink-0" />
                      ) : (
                        <Clock size={10} className="text-amber-600 shrink-0" />
                      )}
                      <span className="truncate">
                        {log.jabatan}: <b>{log.status.toUpperCase()}</b>
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div />
              )}
            </div>

            <SignatureBlock />
          </div>

          {/* Tembusan sesuai aturan PMA (1 penerima tanpa angka, >1 bernomor arab) */}
          {tembusanItems.length > 0 && (
            <div className="mt-7 text-[10pt]">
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

          {/* Simulasi Penomoran Halaman Ke-2 (- 2 -) sesuai PMA 12/2026 */}
          {draft.showPageNumberPreview && (
            <div className="mt-10 pt-5 border-t-2 border-dashed border-gray-300 text-center space-y-2">
              <div className="text-[11pt] font-semibold text-gray-800">- 2 -</div>
              <div className="text-[9.5pt] text-gray-500 italic">
                [Ilustrasi Halaman Lanjutan: Penomoran halaman PMA 12/2026 ditempatkan simetris di atas tengah mulai halaman 2 dengan format tanda hubung mengapit angka]
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
