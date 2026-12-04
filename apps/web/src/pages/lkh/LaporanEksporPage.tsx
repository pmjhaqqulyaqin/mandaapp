import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import * as XLSX from 'xlsx';
import { toast } from 'sonner';
import {
  AlertCircle,
  FileDown,
  FileSpreadsheet,
  FileText,
  PenTool,
  Printer,
  SlidersHorizontal,
} from 'lucide-react';
import { API_BASE_URL } from '../../lib/api';
import { normalizeGelar } from '../../lib/normalizeGelar';
import { computeMonthlyMetrics, useLkh } from '../../hooks/api/useLkh';
import type { LkhEntryRecord } from './types';

const BULAN_NAMES = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];
const HARI_LONG = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

function escapeHtml(s: string): string {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatDateIndonesian(ymd: string): string {
  const d = new Date(`${ymd}T00:00:00`);
  if (isNaN(d.getTime())) return ymd;
  return `${d.getDate()} ${BULAN_NAMES[d.getMonth()]} ${d.getFullYear()}`;
}

function formatDayAndDate(ymd: string): string {
  const d = new Date(`${ymd}T00:00:00`);
  if (isNaN(d.getTime())) return ymd;
  return `${HARI_LONG[d.getDay()]},\n${d.getDate()} ${BULAN_NAMES[d.getMonth()]} ${d.getFullYear()}`;
}

function resolveFileUrl(url?: string | null): string {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) return url;
  const originBase = API_BASE_URL.replace(/\/api$/, '');
  return `${originBase}${url.startsWith('/') ? '' : '/'}${url}`;
}

function computeAutoEndDate(year: number, month: number, holidayDates: Set<string>, workingDaysMode: string): string {
  const totalDays = new Date(year, month + 1, 0).getDate();
  const mStr = String(month + 1).padStart(2, '0');
  for (let d = totalDays; d >= 1; d--) {
    const dt = new Date(year, month, d);
    const dow = dt.getDay();
    if (dow === 0) continue;
    if (workingDaysMode === 'mon_fri' && dow === 6) continue;
    const ds = `${year}-${mStr}-${String(d).padStart(2, '0')}`;
    if (holidayDates.has(ds)) continue;
    return ds;
  }
  return `${year}-${mStr}-${String(totalDays).padStart(2, '0')}`;
}

export const LaporanEksporPage: React.FC = () => {
  const {
    bootstrap,
    entries,
    agendas,
    tasks,
    activeMonth,
    activeYear,
    setActiveMonthYear,
  } = useLkh();

  const workingDaysMode =
    bootstrap?.preferences?.workingDaysMode ||
    bootstrap?.globalLkhConfig?.workingDaysMode ||
    'mon_sat';

  const metrics = useMemo(
    () => computeMonthlyMetrics(activeMonth, activeYear, entries, bootstrap, agendas, tasks),
    [activeMonth, activeYear, entries, bootstrap, agendas, tasks]
  );

  const [reportPlace, setReportPlace] = useState(
    bootstrap?.preferences?.defaultReportPlace || bootstrap?.institution?.districtCity || 'Lombok Timur'
  );
  const [signDate, setSignDate] = useState(() =>
    computeAutoEndDate(activeYear, activeMonth, metrics.holidayDates, workingDaysMode)
  );
  const [includeDrafts, setIncludeDrafts] = useState(false);
  const [showOutputColumn, setShowOutputColumn] = useState(true);

  useEffect(() => {
    setSignDate(computeAutoEndDate(activeYear, activeMonth, metrics.holidayDates, workingDaysMode));
  }, [activeMonth, activeYear, metrics.holidayDates, workingDaysMode]);

  useEffect(() => {
    if (bootstrap?.preferences?.defaultReportPlace) {
      setReportPlace(bootstrap.preferences.defaultReportPlace);
    } else if (bootstrap?.institution?.districtCity) {
      setReportPlace(bootstrap.institution.districtCity);
    }
  }, [bootstrap?.preferences?.defaultReportPlace, bootstrap?.institution?.districtCity]);

  const employeeName = normalizeGelar(
    bootstrap?.employee?.name || bootstrap?.user?.name || 'Nama Pegawai'
  );
  const employeeNip = bootstrap?.employee?.nip || '-';
  const employeeJabatan = bootstrap?.employee?.position || bootstrap?.employee?.task || (bootstrap?.isTendik ? 'Tenaga Kependidikan' : 'Guru');
  const employeeUnitKerja = bootstrap?.preferences?.unitKerja || bootstrap?.institution?.schoolName || 'MAN 2 Lombok Timur';
  const schoolName = bootstrap?.institution?.schoolName || 'MAN 2 Lombok Timur';
  const supervisorName = normalizeGelar(
    bootstrap?.preferences?.supervisorName || bootstrap?.institution?.principalName || 'Kepala Madrasah'
  );
  const supervisorNip = bootstrap?.preferences?.supervisorNip || bootstrap?.institution?.principalNip || '-';
  const signatureUrl = resolveFileUrl(bootstrap?.employee?.signatureUrl || bootstrap?.preferences?.signatureUrl);

  const monthPrefix = `${activeYear}-${String(activeMonth + 1).padStart(2, '0')}`;

  const groupedRows = useMemo(() => {
    const filtered = entries.filter((e) => {
      if (!e.entryDate.startsWith(monthPrefix)) return false;
      if (!includeDrafts && e.status !== 'saved') return false;
      return true;
    });

    const dateMap = new Map<string, LkhEntryRecord[]>();
    for (const row of filtered) {
      const list = dateMap.get(row.entryDate) || [];
      list.push(row);
      dateMap.set(row.entryDate, list);
    }

    return Array.from(dateMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, list]) => ({
        date,
        items: list.sort((a, b) => a.sortOrder - b.sortOrder),
      }));
  }, [entries, monthPrefix, includeDrafts]);

  const totalPrintedActivities = useMemo(
    () => groupedRows.reduce((acc, g) => acc + g.items.length, 0),
    [groupedRows]
  );

  const safeSlugName = employeeName.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '');
  const monthLabel = BULAN_NAMES[activeMonth];

  const handlePrintPdf = () => {
    if (groupedRows.length === 0) {
      toast.warning('Belum ada aktivitas LKH pada filter ini untuk dicetak.');
      return;
    }
    window.print();
  };

  const handleExportWord = () => {
    if (groupedRows.length === 0) {
      toast.warning('Belum ada data LKH pada filter ini untuk diekspor ke Word.');
      return;
    }

    let rowNo = 0;
    const rowsHtml = groupedRows
      .map((grp) => {
        rowNo += 1;
        return grp.items
          .map((item, idx) => {
            const noCell = idx === 0 ? `<td rowspan="${grp.items.length}" style="text-align:center;vertical-align:top;">${rowNo}</td>` : '';
            const dateCell =
              idx === 0
                ? `<td rowspan="${grp.items.length}" style="vertical-align:top;white-space:pre-line;">${escapeHtml(formatDayAndDate(grp.date))}</td>`
                : '';
            const parafCell = idx === 0 ? `<td rowspan="${grp.items.length}" style="text-align:center;vertical-align:bottom;"></td>` : '';
            const outCell = showOutputColumn ? `<td style="vertical-align:top;">${escapeHtml(item.outputText || '-')}</td>` : '';
            return `<tr>
              ${noCell}
              ${dateCell}
              <td style="vertical-align:top;font-weight:bold;">${escapeHtml(item.kegiatan)}</td>
              <td style="vertical-align:top;white-space:pre-line;">${escapeHtml(item.uraian)}</td>
              ${outCell}
              ${parafCell}
            </tr>`;
          })
          .join('\n');
      })
      .join('\n');

    const htmlDoc = `
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head>
<meta charset="utf-8" />
<title>LKH ${escapeHtml(monthLabel)} ${activeYear}</title>
<style>
  @page { size: A4 portrait; margin: 1.5cm; }
  body { font-family: "Times New Roman", Times, serif; font-size: 11pt; color: #000; }
  h1, h2 { text-align: center; margin: 0; }
  h1 { font-size: 13pt; font-weight: bold; text-transform: uppercase; }
  h2 { font-size: 11.5pt; font-weight: bold; margin-bottom: 12pt; }
  .meta-table { width: 100%; border-collapse: collapse; margin-bottom: 12pt; font-size: 10.5pt; }
  .meta-table td { padding: 2pt 4pt; vertical-align: top; }
  .data-table { width: 100%; border-collapse: collapse; font-size: 10pt; }
  .data-table th, .data-table td { border: 1px solid #000; padding: 5pt 6pt; }
  .data-table th { background-color: #f1f5f9; font-weight: bold; text-align: center; }
  .sign-table { width: 100%; border-collapse: collapse; margin-top: 20pt; font-size: 10.5pt; page-break-inside: avoid; }
  .sign-table td { width: 50%; vertical-align: top; padding: 4pt; }
</style>
</head>
<body>
  <h1>LAPORAN KINERJA HARIAN (LKH)</h1>
  <h2>${escapeHtml(schoolName.toUpperCase())} — BULAN ${escapeHtml(monthLabel.toUpperCase())} ${activeYear}</h2>

  <table class="meta-table">
    <tr><td style="width:140pt;">Nama Pegawai</td><td style="width:10pt;">:</td><td><strong>${escapeHtml(employeeName)}</strong></td></tr>
    <tr><td>NIP / NIK</td><td>:</td><td>${escapeHtml(employeeNip)}</td></tr>
    <tr><td>Jabatan / Tugas</td><td>:</td><td>${escapeHtml(employeeJabatan)}</td></tr>
    <tr><td>Unit Kerja</td><td>:</td><td>${escapeHtml(employeeUnitKerja)}</td></tr>
    <tr><td>Bulan / Tahun</td><td>:</td><td>${escapeHtml(monthLabel)} ${activeYear}</td></tr>
  </table>

  <table class="data-table">
    <thead>
      <tr>
        <th style="width:28pt;">No</th>
        <th style="width:95pt;">Hari / Tanggal</th>
        <th style="width:105pt;">Kegiatan</th>
        <th>Uraian Pekerjaan / Aktivitas</th>
        ${showOutputColumn ? '<th style="width:95pt;">Hasil / Output</th>' : ''}
        <th style="width:55pt;">Paraf</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>

  <table class="sign-table">
    <tr>
      <td>
        Mengetahui,<br/>Atasan Langsung / Kepala Madrasah<br/><br/><br/><br/><br/>
        <strong><u>${escapeHtml(supervisorName)}</u></strong><br/>
        NIP. ${escapeHtml(supervisorNip)}
      </td>
      <td style="padding-left:35pt;">
        ${escapeHtml(reportPlace)}, ${escapeHtml(formatDateIndonesian(signDate))}<br/>Pegawai Yang Melaporkan,<br/>
        ${signatureUrl ? `<img src="${escapeHtml(signatureUrl)}" alt="TTD Digital" height="58" style="margin:6pt 0;" /><br/>` : '<br/><br/><br/><br/>'}
        <strong><u>${escapeHtml(employeeName)}</u></strong><br/>
        NIP. ${escapeHtml(employeeNip)}
      </td>
    </tr>
  </table>
</body>
</html>`;

    const blob = new Blob(['\ufeff', htmlDoc], { type: 'application/msword;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `LKH_${safeSlugName}_${monthLabel}_${activeYear}.doc`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast.success(`File Word (.doc) LKH ${monthLabel} ${activeYear} berhasil diunduh`);
  };

  const handleExportExcel = () => {
    if (groupedRows.length === 0) {
      toast.warning('Belum ada data LKH pada filter ini untuk diekspor ke Excel.');
      return;
    }

    const headerCols = showOutputColumn
      ? ['No', 'Hari / Tanggal', 'Kegiatan', 'Uraian Pekerjaan / Aktivitas', 'Hasil / Output', 'Status']
      : ['No', 'Hari / Tanggal', 'Kegiatan', 'Uraian Pekerjaan / Aktivitas', 'Status'];

    const aoa: any[][] = [
      ['LAPORAN KINERJA HARIAN (LKH)'],
      [`${schoolName.toUpperCase()} — BULAN ${monthLabel.toUpperCase()} ${activeYear}`],
      [],
      ['Nama Pegawai', ':', employeeName],
      ['NIP / NIK', ':', employeeNip],
      ['Jabatan', ':', employeeJabatan],
      ['Unit Kerja', ':', employeeUnitKerja],
      [],
      headerCols,
    ];

    let no = 0;
    for (const grp of groupedRows) {
      no += 1;
      for (let i = 0; i < grp.items.length; i++) {
        const item = grp.items[i];
        const statusStr = item.status === 'saved' ? 'Tersimpan' : 'Draft';
        const row = [
          i === 0 ? no : '',
          i === 0 ? formatDayAndDate(grp.date).replace('\n', ' ') : '',
          item.kegiatan,
          item.uraian,
          ...(showOutputColumn ? [item.outputText || '-'] : []),
          statusStr,
        ];
        aoa.push(row);
      }
    }

    aoa.push([]);
    aoa.push(['Mengetahui,', '', '', `${reportPlace}, ${formatDateIndonesian(signDate)}`]);
    aoa.push(['Atasan Langsung / Kepala Madrasah', '', '', 'Pegawai Yang Melaporkan,']);
    aoa.push([]);
    aoa.push([]);
    aoa.push([supervisorName, '', '', employeeName]);
    aoa.push([`NIP. ${supervisorNip}`, '', '', `NIP. ${employeeNip}`]);

    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = showOutputColumn
      ? [{ wch: 6 }, { wch: 24 }, { wch: 24 }, { wch: 52 }, { wch: 26 }, { wch: 13 }]
      : [{ wch: 6 }, { wch: 24 }, { wch: 26 }, { wch: 60 }, { wch: 13 }];
    ws['!merges'] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: headerCols.length - 1 } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: headerCols.length - 1 } },
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, `LKH ${monthLabel}`);
    XLSX.writeFile(wb, `LKH_${safeSlugName}_${monthLabel}_${activeYear}.xlsx`);
    toast.success(`File Excel (.xlsx) LKH ${monthLabel} ${activeYear} berhasil diunduh`);
  };

  let runningRowNo = 0;

  return (
    <div className="space-y-4">
      {/* Dedicated Multi-page Print Stylesheet */}
      <style>{`
        @media print {
          @page { size: A4 portrait; margin: 12mm; }
          body { background: #ffffff !important; color: #000000 !important; }
          aside, header, nav, .no-print { display: none !important; }
          main, #root, .lkh-print-wrapper {
            margin: 0 !important;
            padding: 0 !important;
            max-width: 100% !important;
            width: 100% !important;
            box-shadow: none !important;
            border: none !important;
            background: #ffffff !important;
          }
          #lkh-print-sheet {
            border: none !important;
            box-shadow: none !important;
            padding: 0 !important;
            margin: 0 !important;
            border-radius: 0 !important;
            color: #000000 !important;
            background: #ffffff !important;
          }
          #lkh-print-sheet tr { break-inside: avoid; }
        }
      `}</style>

      {/* Document Control Toolbar */}
      <div className="no-print rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#111916] p-4 shadow-sm space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <FileSpreadsheet size={19} className="text-emerald-600" />
              Laporan Bulanan & Ekspor Dokumen
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Pratinjau resmi A4 LKH bulanan siap cetak PDF, ekspor Word (.doc), atau Excel (.xlsx).
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handlePrintPdf}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-gradient-to-r from-rose-600 to-red-600 text-white text-xs font-extrabold shadow-xs hover:opacity-95 flex items-center gap-1.5"
            >
              <Printer size={15} />
              Cetak PDF
            </button>
            <button
              type="button"
              onClick={handleExportWord}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-xs font-extrabold shadow-xs hover:opacity-95 flex items-center gap-1.5"
            >
              <FileText size={15} />
              Word (.doc)
            </button>
            <button
              type="button"
              onClick={handleExportExcel}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs font-extrabold shadow-xs hover:opacity-95 flex items-center gap-1.5"
            >
              <FileDown size={15} />
              Excel (.xlsx)
            </button>
          </div>
        </div>

        {/* Document Metadata Form */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">Bulan Laporan</label>
            <select
              value={activeMonth}
              onChange={(e) => setActiveMonthYear(Number(e.target.value), activeYear)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-bold"
            >
              {BULAN_NAMES.map((b, idx) => (
                <option key={b} value={idx}>{b}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">Tahun</label>
            <select
              value={activeYear}
              onChange={(e) => setActiveMonthYear(activeMonth, Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-bold"
            >
              {[activeYear - 1, activeYear, activeYear + 1].map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">Tempat Pengesahan</label>
            <input
              type="text"
              value={reportPlace}
              onChange={(e) => setReportPlace(e.target.value)}
              placeholder="Contoh: Selong / Lombok Timur"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">Tanggal Akhir Laporan</label>
            <input
              type="date"
              value={signDate}
              onChange={(e) => setSignDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
            />
          </div>
        </div>

        <div className="flex items-center justify-between flex-wrap gap-2 text-xs pt-1">
          <div className="flex items-center gap-4 flex-wrap">
            <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={includeDrafts}
                onChange={(e) => setIncludeDrafts(e.target.checked)}
                className="rounded text-emerald-600"
              />
              Sertakan entri berstatus Draft ({entries.filter((e) => e.entryDate.startsWith(monthPrefix) && e.status === 'draft').length})
            </label>
            <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={showOutputColumn}
                onChange={(e) => setShowOutputColumn(e.target.checked)}
                className="rounded text-emerald-600"
              />
              Tampilkan kolom Hasil / Output
            </label>
          </div>

          <div className="flex items-center gap-3 text-[11px] font-semibold">
            {!signatureUrl && (
              <Link
                to="/dashboard/lkh-generator/pengaturan"
                className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300 hover:underline"
              >
                <PenTool size={12} /> TTD digital belum diatur — Atur di Pengaturan
              </Link>
            )}
            <span className="text-slate-500">
              Total tercetak: <strong className="text-slate-800 dark:text-white">{groupedRows.length} hari • {totalPrintedActivities} aktivitas</strong>
            </span>
          </div>
        </div>
      </div>

      {/* Warning if unlinked employee */}
      {!bootstrap?.employee && (
        <div className="no-print rounded-xl border border-amber-200 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800/50 p-3 flex items-center justify-between gap-2 flex-wrap text-xs text-amber-900 dark:text-amber-200">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <AlertCircle size={15} className="text-amber-600 shrink-0" />
            Akun Anda belum ditautkan dengan data NIP Pegawai (kolom NIP masih "-"). Tautkan NIP pada Profil MandaApp atau Pengaturan LKH.
          </span>
          <Link to="/dashboard/lkh-generator/pengaturan" className="font-extrabold underline">
            Buka Pengaturan
          </Link>
        </div>
      )}

      {/* A4 Live Preview Sheet */}
      <div className="lkh-print-wrapper overflow-x-auto pb-4">
        <div
          id="lkh-print-sheet"
          className="mx-auto w-full max-w-[210mm] rounded-2xl border border-slate-200 bg-white text-slate-950 p-5 sm:p-10 shadow-md font-serif text-[13px] leading-normal"
        >
          {/* Letterhead / Kop Laporan */}
          <div className="text-center border-b-2 border-slate-900 pb-3 mb-4">
            <h1 className="text-base sm:text-lg font-bold tracking-wide uppercase">
              Laporan Kinerja Harian (LKH)
            </h1>
            <p className="text-xs sm:text-sm font-bold uppercase mt-0.5">
              {schoolName} — Bulan {monthLabel} {activeYear}
            </p>
          </div>

          {/* Employee Metadata Grid */}
          <table className="w-full text-xs sm:text-[13px] mb-4">
            <tbody>
              <tr>
                <td className="py-0.5 w-36 font-medium">Nama Pegawai</td>
                <td className="py-0.5 w-3">:</td>
                <td className="py-0.5 font-bold">{employeeName}</td>
              </tr>
              <tr>
                <td className="py-0.5 font-medium">NIP / NIK</td>
                <td className="py-0.5">:</td>
                <td className="py-0.5">{employeeNip}</td>
              </tr>
              <tr>
                <td className="py-0.5 font-medium">Jabatan / Tugas</td>
                <td className="py-0.5">:</td>
                <td className="py-0.5">{employeeJabatan}</td>
              </tr>
              <tr>
                <td className="py-0.5 font-medium">Unit Kerja</td>
                <td className="py-0.5">:</td>
                <td className="py-0.5">{employeeUnitKerja}</td>
              </tr>
              <tr>
                <td className="py-0.5 font-medium">Periode Laporan</td>
                <td className="py-0.5">:</td>
                <td className="py-0.5">{monthLabel} {activeYear}</td>
              </tr>
            </tbody>
          </table>

          {/* Activity Table */}
          {groupedRows.length === 0 ? (
            <div className="border border-slate-300 p-8 text-center font-sans text-xs text-slate-500">
              Tidak ada aktivitas {includeDrafts ? '' : 'berstatus Tersimpan '}pada bulan {monthLabel} {activeYear}.
              Silakan buat atau simpan LKH melalui menu Generator LKH, atau centang "Sertakan entri berstatus Draft".
            </div>
          ) : (
            <table className="w-full border-collapse border border-slate-900 text-xs">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-900 px-2 py-2 w-9 text-center">No</th>
                  <th className="border border-slate-900 px-2 py-2 w-32 text-left">Hari / Tanggal</th>
                  <th className="border border-slate-900 px-2 py-2 w-32 text-left">Kegiatan</th>
                  <th className="border border-slate-900 px-2 py-2 text-left">Uraian Pekerjaan / Aktivitas</th>
                  {showOutputColumn && (
                    <th className="border border-slate-900 px-2 py-2 w-32 text-left">Hasil / Output</th>
                  )}
                  <th className="border border-slate-900 px-2 py-2 w-16 text-center">Paraf</th>
                </tr>
              </thead>
              <tbody>
                {groupedRows.map((grp) => {
                  runningRowNo += 1;
                  const currentNo = runningRowNo;
                  return grp.items.map((item, idx) => (
                    <tr key={item.clientUid} className="align-top">
                      {idx === 0 && (
                        <>
                          <td
                            rowSpan={grp.items.length}
                            className="border border-slate-900 px-2 py-1.5 text-center font-semibold"
                          >
                            {currentNo}
                          </td>
                          <td
                            rowSpan={grp.items.length}
                            className="border border-slate-900 px-2 py-1.5 whitespace-pre-line font-medium"
                          >
                            {formatDayAndDate(grp.date)}
                          </td>
                        </>
                      )}
                      <td className="border border-slate-900 px-2 py-1.5 font-semibold">{item.kegiatan}</td>
                      <td className="border border-slate-900 px-2 py-1.5 whitespace-pre-line">{item.uraian}</td>
                      {showOutputColumn && (
                        <td className="border border-slate-900 px-2 py-1.5">{item.outputText || '-'}</td>
                      )}
                      {idx === 0 && (
                        <td rowSpan={grp.items.length} className="border border-slate-900 px-2 py-1.5" />
                      )}
                    </tr>
                  ));
                })}
              </tbody>
            </table>
          )}

          {/* Sign-off Block */}
          <div className="grid grid-cols-2 gap-6 mt-8 text-xs sm:text-[13px] break-inside-avoid">
            <div>
              <p>Mengetahui,</p>
              <p>Atasan Langsung / Kepala Madrasah</p>
              <div className="h-16 sm:h-20" />
              <p className="font-bold underline">{supervisorName}</p>
              <p>NIP. {supervisorNip}</p>
            </div>
            <div className="pl-4 sm:pl-10">
              <p>
                {reportPlace}, {formatDateIndonesian(signDate)}
              </p>
              <p>Pegawai Yang Melaporkan,</p>
              <div className="h-16 sm:h-20 flex items-center">
                {signatureUrl ? (
                  <img
                    src={signatureUrl}
                    alt="Tanda Tangan Pegawai"
                    className="max-h-16 sm:max-h-20 w-auto object-contain"
                  />
                ) : null}
              </div>
              <p className="font-bold underline">{employeeName}</p>
              <p>NIP. {employeeNip}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
