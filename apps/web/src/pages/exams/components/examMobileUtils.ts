import * as XLSX from 'xlsx';
import { toast } from 'sonner';

export interface MobileTableColumn {
  header: string;
  key: string;
  transform?: (value: any, row: any) => string;
}

const HARI_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

/**
 * Strips trailing seconds from HH:MM:SS time strings so timestamps read crisply on mobile (e.g. "07:45").
 */
export function stripSeconds(timeStr?: string): string {
  if (!timeStr) return '-';
  const m = String(timeStr).trim().match(/^(\d{1,2}:\d{2})/);
  return m ? m[1] : String(timeStr);
}

/**
 * Formats an ISO date string into full Indonesian day & date (e.g. "Senin, 23 November 2026").
 */
export function formatIndoDateFull(dateStr?: string): string {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return `${HARI_ID[d.getDay()]}, ${d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })}`;
}

/**
 * Computes participant exam card number matching PrintKartuPeserta & DaftarHadirTab.
 */
export function formatNomorPeserta(item: any, ujian: any, fallbackIdx: number = 0): string {
  const s = item?.siswa || {};
  const tahunAjaran = ujian?.tahunAjaran || new Date().getFullYear().toString();
  const lastYearStr = tahunAjaran.length >= 2 ? tahunAjaran.slice(-2) : '00';
  const semesterLower = (ujian?.semester || '').toLowerCase();
  const semCode = semesterLower.includes('ganjil') ? '01' : semesterLower.includes('genap') ? '02' : '00';

  const kelasStr = (s.fullClassName || s.className || '').toUpperCase();
  let gradeCode = '00';
  if (kelasStr.includes('XII') || kelasStr.includes('12')) gradeCode = '12';
  else if (kelasStr.includes('XI') || kelasStr.includes('11')) gradeCode = '11';
  else if (kelasStr.includes('X') || kelasStr.includes('10')) gradeCode = '10';

  const ruangName = item?.ruang?.namaRuang || item?.ruangId || '';
  const ruangMatch = String(ruangName).match(/\d+/);
  const ruangNumber = ruangMatch ? parseInt(ruangMatch[0], 10) : 0;
  const ruangCode = ruangNumber.toString().padStart(2, '0');
  const urutCode = (item?.urutRuang || fallbackIdx + 1).toString().padStart(3, '0');

  return `${lastYearStr}-${semCode}-${gradeCode}-${ruangCode}-${urutCode}`;
}

function mapColumns(data: any[], columns: MobileTableColumn[]) {
  return data.map((row) => {
    const obj: Record<string, string> = {};
    columns.forEach((col) => {
      obj[col.header] = col.transform ? col.transform(row[col.key], row) : String(row[col.key] ?? '-');
    });
    return obj;
  });
}

export async function copyRowsToClipboard(data: any[], columns: MobileTableColumn[], label = 'Data') {
  const exportData = mapColumns(data, columns);
  const headers = columns.map((c) => c.header).join('\t');
  const rows = exportData.map((row) => columns.map((c) => String(row[c.header] ?? '')).join('\t'));
  const text = [headers, ...rows].join('\n');
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
  }
  toast.success(`${label} (${data.length} baris) disalin ke clipboard`);
}

export function exportRowsToExcel(data: any[], columns: MobileTableColumn[], fileName: string) {
  const exportData = mapColumns(data, columns);
  const numbered = exportData.map((row, i) => ({ No: i + 1, ...row }));
  const ws = XLSX.utils.json_to_sheet(numbered);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Data');
  XLSX.writeFile(wb, `${fileName}_${new Date().toISOString().slice(0, 10)}.xlsx`);
  toast.success(`File ${fileName}.xlsx diunduh`);
}

export function printRowsTable(data: any[], columns: MobileTableColumn[], title: string) {
  const exportData = mapColumns(data, columns);
  const win = window.open('', '_blank');
  if (!win) {
    toast.error('Pop-up diblokir browser. Izinkan pop-up untuk mencetak.');
    return;
  }
  const rowsHtml = exportData
    .map(
      (row, i) =>
        `<tr><td>${i + 1}</td>${columns.map((c) => `<td>${String(row[c.header] ?? '-')}</td>`).join('')}</tr>`
    )
    .join('');

  win.document.write(`<!DOCTYPE html><html><head><title>${title}</title>
    <style>body{font-family:system-ui,sans-serif;padding:24px;}h2{margin:0 0 12px;}table{width:100%;border-collapse:collapse;font-size:12px;}th,td{border:1px solid #d1d5db;padding:6px 10px;text-align:left;}th{background:#f3f4f6;}@media print{button{display:none;}}</style>
    </head><body><h2>${title}</h2><p style="font-size:11px;color:#666;">Total: ${data.length} entri</p>
    <table><thead><tr><th>No</th>${columns.map((c) => `<th>${c.header}</th>`).join('')}</tr></thead><tbody>${rowsHtml}</tbody></table>
    </body></html>`);
  win.document.close();
  setTimeout(() => win.print(), 250);
}
