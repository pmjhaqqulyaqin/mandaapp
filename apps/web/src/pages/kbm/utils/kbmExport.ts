import * as XLSX from 'xlsx';
import { downloadOrShareBlob } from '@/lib/mobileUtils';

export interface KbmExportColumn<T = Record<string, any>> {
  header: string;
  key: string;
  transform?: (value: any, row: T) => string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildRows<T extends Record<string, any>>(
  data: T[],
  columns: KbmExportColumn<T>[]
): Record<string, string>[] {
  return data.map((row) => {
    const obj: Record<string, string> = {};
    columns.forEach((col) => {
      const raw = col.transform ? col.transform(row[col.key], row) : row[col.key] ?? '-';
      obj[col.header] = String(raw ?? '-');
    });
    return obj;
  });
}

export async function copyKbmRowsToClipboard<T extends Record<string, any>>(
  data: T[],
  columns: KbmExportColumn<T>[]
): Promise<boolean> {
  const exportData = buildRows(data, columns);
  const headers = columns.map((c) => c.header).join('\t');
  const rows = exportData.map((row) => columns.map((c) => row[c.header] ?? '').join('\t'));
  const text = [headers, ...rows].join('\n');

  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  }
}

export function printKbmRows<T extends Record<string, any>>(
  data: T[],
  columns: KbmExportColumn<T>[],
  title: string
): boolean {
  const exportData = buildRows(data, columns);
  const printWindow = window.open('', '_blank');
  if (!printWindow) return false;

  const safeTitle = escapeHtml(title);
  const tableHTML = `
    <table border="1" cellpadding="8" cellspacing="0" style="border-collapse:collapse;width:100%;font-family:system-ui,-apple-system,sans-serif;font-size:12px;">
      <thead>
        <tr style="background:#f3f4f6;">
          <th style="padding:8px 12px;text-align:left;font-weight:600;border:1px solid #d1d5db;">No</th>
          ${columns.map((c) => `<th style="padding:8px 12px;text-align:left;font-weight:600;border:1px solid #d1d5db;">${escapeHtml(c.header)}</th>`).join('')}
        </tr>
      </thead>
      <tbody>
        ${exportData
          .map(
            (row, i) => `
          <tr style="${i % 2 === 0 ? '' : 'background:#f9fafb;'}">
            <td style="padding:6px 12px;border:1px solid #e5e7eb;">${i + 1}</td>
            ${columns.map((c) => `<td style="padding:6px 12px;border:1px solid #e5e7eb;">${escapeHtml(row[c.header] ?? '-')}</td>`).join('')}
          </tr>`
          )
          .join('')}
      </tbody>
    </table>`;

  printWindow.document.write(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>${safeTitle}</title>
      <style>
        @page { margin: 1cm; }
        body { font-family: system-ui, -apple-system, sans-serif; margin: 0; padding: 20px; }
        h2 { margin: 0 0 12px 0; font-size: 16px; color: #111; }
        .meta { font-size: 11px; color: #6b7280; margin-bottom: 16px; }
      </style>
    </head>
    <body>
      <h2>${safeTitle}</h2>
      <p class="meta">Dicetak pada: ${escapeHtml(new Date().toLocaleString('id-ID'))} &bull; Total: ${exportData.length} data</p>
      ${tableHTML}
    </body>
    </html>
  `);
  printWindow.document.close();
  printWindow.focus();
  setTimeout(() => {
    printWindow.print();
    printWindow.close();
  }, 300);
  return true;
}

export async function exportKbmRowsToExcel<T extends Record<string, any>>(
  data: T[],
  columns: KbmExportColumn<T>[],
  title: string
): Promise<void> {
  const exportData = buildRows(data, columns);
  const numbered = exportData.map((row, i) => ({ No: i + 1, ...row }));
  const ws = XLSX.utils.json_to_sheet(numbered);
  const allKeys = Object.keys(numbered[0] || {});
  ws['!cols'] = allKeys.map((key) => ({
    wch: Math.max(
      key.length,
      ...numbered.slice(0, 100).map((r) => String((r as Record<string, any>)[key] ?? '').length)
    ) + 2,
  }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, title.slice(0, 31));
  const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([wbout], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  await downloadOrShareBlob(blob, `${title}_${new Date().toISOString().split('T')[0]}.xlsx`);
}
