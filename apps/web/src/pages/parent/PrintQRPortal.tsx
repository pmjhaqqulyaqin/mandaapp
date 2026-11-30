import { useState, useEffect, useMemo, useRef } from 'react';
import QRCode from 'qrcode';
import { QrCode, Printer, X, KeyRound, Loader2, Sparkles, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { apiClient, API_BASE_URL } from '../../lib/api';
import { useSiteSettings } from '../../hooks/api/useSettings';

const SERVER_BASE = API_BASE_URL.replace(/\/api$/, '');

interface PrintQRPortalProps {
  isOpen: boolean;
  onClose: () => void;
  students: Array<{
    id: string;
    fullName: string;
    nis?: string;
    nisn: string;
    className?: string;
  }>;
  onAccountsGenerated?: () => void;
}

interface LookupAccount {
  studentId: string;
  fullName: string;
  nis: string;
  nisn: string;
  className: string;
  hasAccount: boolean;
  linkId: string | null;
  initialPassword: string | null;
  passwordChanged: boolean;
}

function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export const PrintQRPortal = ({ isOpen, onClose, students, onAccountsGenerated }: PrintQRPortalProps) => {
  const [qrDataUrls, setQrDataUrls] = useState<Record<string, string>>({});
  const [accountMap, setAccountMap] = useState<Record<string, LookupAccount>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [isGeneratingAccounts, setIsGeneratingAccounts] = useState(false);
  const printRef = useRef<HTMLDivElement>(null);
  const { get } = useSiteSettings();

  const schoolName = get('school_name') || 'MAN 2 LOMBOK TIMUR';
  const logoRaw = get('logo_url');
  const logoUrl = logoRaw
    ? logoRaw.startsWith('/') ? `${SERVER_BASE}${logoRaw}` : logoRaw
    : '/new_logo_pwa.png';

  const portalLoginUrl = `${window.location.origin}/portal-ortu/login`;

  const validStudents = useMemo(
    () => students.filter((s) => s.nisn && !String(s.nisn).toUpperCase().startsWith('TEMP')),
    [students]
  );

  const missingAccountStudents = useMemo(
    () => validStudents.filter((s) => !accountMap[s.id]?.hasAccount),
    [validStudents, accountMap]
  );

  const loadDataAndQRCodes = async () => {
    if (validStudents.length === 0) {
      setAccountMap({});
      setQrDataUrls({});
      return;
    }

    setIsLoading(true);
    try {
      const studentIds = validStudents.map((s) => s.id);
      const [accounts] = await Promise.all([
        apiClient<LookupAccount[]>('/parent-portal/admin/accounts-lookup', {
          method: 'POST',
          data: { studentIds },
        }).catch(() => [] as LookupAccount[]),
      ]);

      const nextMap: Record<string, LookupAccount> = {};
      if (Array.isArray(accounts)) {
        for (const acc of accounts) {
          nextMap[acc.studentId] = acc;
        }
      }
      setAccountMap(nextMap);

      const urls: Record<string, string> = {};
      const chunkSize = 25;
      for (let i = 0; i < validStudents.length; i += chunkSize) {
        const chunk = validStudents.slice(i, i + chunkSize);
        await Promise.all(
          chunk.map(async (student) => {
            try {
              const targetUrl = `${portalLoginUrl}?nisn=${encodeURIComponent(student.nisn.trim())}`;
              urls[student.id] = await QRCode.toDataURL(targetUrl, {
                width: 220,
                margin: 1,
                errorCorrectionLevel: 'M',
                color: { dark: '#0f172a', light: '#ffffff' },
              });
            } catch {}
          })
        );
      }
      setQrDataUrls(urls);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!isOpen || students.length === 0) return;
    loadDataAndQRCodes();
  }, [isOpen, students]);

  const handleGenerateMissing = async () => {
    if (missingAccountStudents.length === 0) return;
    setIsGeneratingAccounts(true);
    try {
      const res = await apiClient<any>('/parent-portal/admin/generate-accounts', {
        method: 'POST',
        data: { studentIds: missingAccountStudents.map((s) => s.id) },
      });
      toast.success(res?.message || `${res?.createdCount || 0} akun orang tua berhasil dibuat.`);
      await loadDataAndQRCodes();
      onAccountsGenerated?.();
    } catch (err: any) {
      toast.error(err?.message || 'Gagal membuat akun orang tua.');
    } finally {
      setIsGeneratingAccounts(false);
    }
  };

  const handlePrint = () => {
    if (validStudents.length === 0) return;
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      toast.error('Pop-up diblokir browser. Izinkan pop-up untuk mencetak.');
      return;
    }

    const cardsHtml = validStudents
      .map((s) => {
        const acc = accountMap[s.id];
        const classLabel = acc?.className || s.className || '-';
        const nisLabel = acc?.nis || s.nis || '-';
        const pwdText = acc?.hasAccount
          ? acc.initialPassword || 'Sudah diubah wali'
          : 'Belum dibuat';
        const isPwdMissing = !acc?.hasAccount || !acc?.initialPassword;

        return `
          <div class="card">
            <div class="card-top">
              <img src="${escapeHtml(logoUrl)}" class="logo" alt="Logo" onerror="this.style.display='none'" />
              <div class="title-wrap">
                <div class="header">KARTU AKSES PORTAL WALI</div>
                <div class="school">${escapeHtml(schoolName)}</div>
              </div>
            </div>
            <div class="student">
              <div class="name">${escapeHtml(s.fullName)}</div>
              <div class="info">${escapeHtml(classLabel)} • NIS: ${escapeHtml(nisLabel)}</div>
            </div>
            <div class="body-row">
              <img src="${qrDataUrls[s.id] || ''}" class="qr" alt="QR Login" />
              <div class="creds">
                <div class="cred-item">
                  <div class="cred-label">USERNAME (NISN)</div>
                  <div class="cred-val mono">${escapeHtml(s.nisn)}</div>
                </div>
                <div class="cred-item">
                  <div class="cred-label">PASSWORD AWAL</div>
                  <div class="cred-val mono ${isPwdMissing ? 'muted' : ''}">${escapeHtml(pwdText)}</div>
                </div>
              </div>
            </div>
            <div class="footer">
              Scan QR atau buka <b>${escapeHtml(portalLoginUrl)}</b>
            </div>
          </div>
        `;
      })
      .join('');

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Kartu Akses & QR Portal Orang Tua</title>
        <style>
          @page { size: A4 portrait; margin: 8mm; }
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body {
            font-family: 'Segoe UI', Arial, sans-serif;
            color: #0f172a;
            background: #fff;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .grid {
            display: grid;
            grid-template-columns: repeat(2, 1fr);
            gap: 8px;
          }
          .card {
            border: 1.5px solid #cbd5e1;
            border-radius: 10px;
            padding: 10px 12px;
            page-break-inside: avoid;
            break-inside: avoid;
            background: #ffffff;
          }
          .card-top {
            display: flex;
            align-items: center;
            gap: 8px;
            padding-bottom: 6px;
            border-bottom: 1px solid #e2e8f0;
            margin-bottom: 7px;
          }
          .logo { width: 24px; height: 24px; object-fit: contain; flex-shrink: 0; }
          .title-wrap { min-width: 0; flex: 1; }
          .header {
            font-size: 9px;
            font-weight: 800;
            color: #0f766e;
            letter-spacing: 0.6px;
            text-transform: uppercase;
          }
          .school {
            font-size: 8.5px;
            font-weight: 700;
            color: #475569;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          }
          .student { margin-bottom: 7px; }
          .name {
            font-size: 11.5px;
            font-weight: 800;
            color: #0f172a;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          }
          .info { font-size: 9.5px; color: #64748b; margin-top: 1px; }
          .body-row {
            display: flex;
            align-items: center;
            gap: 10px;
          }
          .qr {
            width: 82px;
            height: 82px;
            border: 1px solid #e2e8f0;
            border-radius: 6px;
            padding: 2px;
            flex-shrink: 0;
          }
          .creds {
            flex: 1;
            min-width: 0;
            display: flex;
            flex-direction: column;
            gap: 5px;
          }
          .cred-item {
            background: #f0fdfa;
            border: 1px solid #ccfbf1;
            border-radius: 6px;
            padding: 4px 7px;
          }
          .cred-label {
            font-size: 7.5px;
            font-weight: 800;
            color: #0f766e;
            letter-spacing: 0.4px;
          }
          .cred-val {
            font-size: 11.5px;
            font-weight: 800;
            color: #042f2e;
            margin-top: 1px;
            word-break: break-all;
          }
          .cred-val.muted {
            font-family: Arial, sans-serif;
            font-size: 9.5px;
            font-weight: 600;
            color: #64748b;
          }
          .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; letter-spacing: 0.5px; }
          .footer {
            margin-top: 7px;
            padding-top: 5px;
            border-top: 1px dashed #e2e8f0;
            font-size: 8px;
            color: #64748b;
            word-break: break-all;
          }
        </style>
      </head>
      <body>
        <div class="grid">${cardsHtml}</div>
      </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => printWindow.print(), 500);
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[60] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-[#111] rounded-2xl w-full max-w-4xl max-h-[88vh] overflow-hidden border border-gray-200 dark:border-[#333] flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-gray-100 dark:border-[#222] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <QrCode size={18} className="text-teal-600" />
              Cetak Kartu QR & Login Portal Orang Tua ({validStudents.length} siswa)
            </h3>
            <p className="text-[11px] text-gray-500 mt-0.5">
              Kartu berisi QR tautan otomatis ke <b>/portal-ortu/login</b>, Username (NISN), dan Password awal.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {missingAccountStudents.length > 0 && (
              <button
                type="button"
                onClick={handleGenerateMissing}
                disabled={isGeneratingAccounts || isLoading}
                className="px-3.5 py-1.5 bg-amber-500 text-white rounded-lg text-xs font-bold hover:bg-amber-600 disabled:opacity-50 inline-flex items-center gap-1.5 transition-colors"
              >
                {isGeneratingAccounts ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Sparkles size={14} />
                )}
                Generate {missingAccountStudents.length} Akun Belum Ada
              </button>
            )}
            <button
              type="button"
              onClick={handlePrint}
              disabled={isLoading || validStudents.length === 0}
              className="px-4 py-1.5 bg-teal-700 text-white rounded-lg text-xs font-bold hover:bg-teal-800 disabled:opacity-50 inline-flex items-center gap-1.5 transition-colors"
            >
              <Printer size={14} /> Cetak Kartu
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-[#222] transition-colors"
            >
              <X size={18} className="text-gray-500" />
            </button>
          </div>
        </div>

        {/* Status Banner */}
        {!isLoading && validStudents.length > 0 && (
          <div
            className={`px-5 py-2.5 text-xs flex items-center justify-between gap-2 border-b ${
              missingAccountStudents.length > 0
                ? 'bg-amber-50/80 dark:bg-amber-900/15 border-amber-200/70 dark:border-amber-800/40 text-amber-800 dark:text-amber-300'
                : 'bg-teal-50/70 dark:bg-teal-900/15 border-teal-100 dark:border-teal-800/40 text-teal-800 dark:text-teal-300'
            }`}
          >
            <div className="flex items-center gap-2">
              {missingAccountStudents.length > 0 ? (
                <>
                  <AlertTriangle size={14} className="shrink-0" />
                  <span>
                    <b>{missingAccountStudents.length} siswa</b> belum memiliki akun Portal Orang Tua. Klik{' '}
                    <b>Generate Akun</b> di atas agar password awal tercetak otomatis.
                  </span>
                </>
              ) : (
                <>
                  <CheckCircle2 size={14} className="shrink-0" />
                  <span>Semua siswa yang dipilih sudah memiliki akun Portal Orang Tua aktif.</span>
                </>
              )}
            </div>
          </div>
        )}

        {/* Preview Grid */}
        <div className="flex-1 overflow-y-auto p-4 bg-gray-50/40 dark:bg-transparent" ref={printRef}>
          {isLoading ? (
            <div className="flex flex-col items-center justify-center h-48 gap-2">
              <Loader2 className="animate-spin text-teal-600" size={28} />
              <p className="text-xs text-gray-500">Memuat data akun dan membuat QR Code...</p>
            </div>
          ) : validStudents.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-40 text-center text-gray-500">
              <KeyRound size={28} className="text-gray-300 mb-2" />
              <p className="text-xs font-semibold">Tidak ada siswa dengan NISN valid untuk dicetak.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {validStudents.map((s) => {
                const acc = accountMap[s.id];
                const classLabel = acc?.className || s.className || '-';
                const nisLabel = acc?.nis || s.nis || '-';

                return (
                  <div
                    key={s.id}
                    className="bg-white dark:bg-[#161616] border border-gray-200 dark:border-[#333] rounded-xl p-3.5 shadow-sm"
                  >
                    <div className="flex items-center gap-2 pb-2 mb-2.5 border-b border-gray-100 dark:border-[#262626]">
                      <img src={logoUrl} alt="" className="w-6 h-6 object-contain shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="text-[9px] font-extrabold text-teal-700 dark:text-teal-400 uppercase tracking-wider">
                          Kartu Akses Portal Wali
                        </p>
                        <p className="text-[10px] font-bold text-gray-500 truncate">{schoolName}</p>
                      </div>
                    </div>

                    <p className="text-xs font-extrabold text-gray-900 dark:text-white truncate">{s.fullName}</p>
                    <p className="text-[10px] text-gray-500 mb-2.5">
                      {classLabel} • NIS: {nisLabel}
                    </p>

                    <div className="flex items-center gap-3">
                      {qrDataUrls[s.id] ? (
                        <img
                          src={qrDataUrls[s.id]}
                          alt="QR"
                          className="w-24 h-24 rounded-lg border border-gray-100 dark:border-[#333] p-1 bg-white shrink-0"
                        />
                      ) : (
                        <div className="w-24 h-24 rounded-lg bg-gray-100 shrink-0" />
                      )}

                      <div className="flex-1 min-w-0 space-y-1.5">
                        <div className="rounded-lg bg-teal-50/70 dark:bg-teal-900/20 border border-teal-100 dark:border-teal-800/40 px-2.5 py-1.5">
                          <p className="text-[8.5px] font-extrabold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                            Username (NISN)
                          </p>
                          <p className="text-xs font-mono font-extrabold text-teal-950 dark:text-teal-100 truncate">
                            {s.nisn}
                          </p>
                        </div>

                        <div className="rounded-lg bg-slate-50 dark:bg-[#1f1f1f] border border-slate-200/80 dark:border-[#333] px-2.5 py-1.5">
                          <p className="text-[8.5px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            Password Awal
                          </p>
                          {acc?.hasAccount ? (
                            acc.initialPassword ? (
                              <p className="text-xs font-mono font-extrabold text-slate-900 dark:text-white">
                                {acc.initialPassword}
                              </p>
                            ) : (
                              <p className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                                Sudah diubah wali murid
                              </p>
                            )
                          ) : (
                            <p className="text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                              Akun belum dibuat
                            </p>
                          )}
                        </div>
                      </div>
                    </div>

                    <p className="text-[9px] text-gray-400 mt-2.5 pt-2 border-t border-dashed border-gray-100 dark:border-[#262626] break-all">
                      Akses: {portalLoginUrl}?nisn={s.nisn}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3 border-t border-gray-100 dark:border-[#222] bg-gray-50/60 dark:bg-white/[0.02] flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] text-gray-500">
            Wali murid cukup scan QR Code (NISN terisi otomatis) lalu masukkan Password Awal di atas.
          </p>
        </div>
      </div>
    </div>
  );
};
