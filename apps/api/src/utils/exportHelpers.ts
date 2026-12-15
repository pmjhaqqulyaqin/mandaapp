import puppeteer, { PDFOptions } from "puppeteer";

const DAY_NAMES_ID = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const MONTH_NAMES_ID = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

/**
 * Escapes HTML special characters to prevent XSS / HTML injection when building PDF templates.
 */
export function escapeHtml(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Sanitizes strings for safe Content-Disposition filenames across browsers & OSes.
 */
export function sanitizeFilename(raw: string, fallback = "export"): string {
  const cleaned = (raw || fallback)
    .trim()
    .replace(/\s+/g, "_")
    .replace(/[^A-Za-z0-9._-]/g, "");
  return cleaned || fallback;
}

/**
 * Neutralizes spreadsheet formula injection (=, +, -, @, tab, CR) in CSV exports.
 */
export function sanitizeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  let str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Formats "YYYY-MM-DD" safely without timezone shifting into "Senin, 15 Desember 2026".
 */
export function formatTanggalIndo(dateStr: string, withDay = true): string {
  if (!dateStr) return "-";
  const clean = String(dateStr).split("T")[0];
  const parts = clean.split("-").map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return clean;
  const [y, m, d] = parts;
  const dt = new Date(y, m - 1, d);
  const datePart = `${d} ${MONTH_NAMES_ID[m - 1] || ""} ${y}`.trim();
  return withDay ? `${DAY_NAMES_ID[dt.getDay()]}, ${datePart}` : datePart;
}

/**
 * Formats "YYYY-MM-DD" into "DD MMM YYYY" compact Indonesian format.
 */
export function formatTanggalShortIndo(dateStr: string): string {
  if (!dateStr) return "-";
  const clean = String(dateStr).split("T")[0];
  const parts = clean.split("-").map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return clean;
  const [y, m, d] = parts;
  const shortMonth = (MONTH_NAMES_ID[m - 1] || "").slice(0, 3);
  return `${String(d).padStart(2, "0")} ${shortMonth} ${y}`;
}

/**
 * Renders HTML into a PDF Buffer with guaranteed browser cleanup and configurable page options.
 */
export async function renderHtmlToPdfBuffer(
  html: string,
  options?: {
    landscape?: boolean;
    format?: "A4";
    margin?: PDFOptions["margin"];
    headerTemplate?: string;
    footerTemplate?: string;
    displayHeaderFooter?: boolean;
  }
): Promise<Buffer> {
  const launchOptions: any = {
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
  };
  if (process.env.PUPPETEER_EXECUTABLE_PATH) {
    launchOptions.executablePath = process.env.PUPPETEER_EXECUTABLE_PATH;
  }

  const browser = await puppeteer.launch(launchOptions);
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "domcontentloaded", timeout: 30000 });
    const pdf = await page.pdf({
      format: options?.format || "A4",
      landscape: options?.landscape ?? false,
      printBackground: true,
      displayHeaderFooter: options?.displayHeaderFooter ?? true,
      headerTemplate: options?.headerTemplate ?? "<span></span>",
      footerTemplate:
        options?.footerTemplate ??
        `<div style="width:100%;font-size:8px;color:#64748b;padding:0 14mm;display:flex;justify-content:space-between;font-family:Arial,sans-serif;">
          <span>MandaApp • MAN 2 Lombok Timur</span>
          <span>Halaman <span class="pageNumber"></span> dari <span class="totalPages"></span></span>
        </div>`,
      margin: options?.margin || {
        top: "14mm",
        bottom: "16mm",
        left: "12mm",
        right: "12mm",
      },
    });
    return Buffer.from(pdf);
  } finally {
    await browser.close();
  }
}

/**
 * Sends binary file response headers safely (no-store + nosniff).
 */
export function sendBinaryAttachment(
  res: { setHeader: (k: string, v: string) => any; end: (b: Buffer) => any },
  buffer: Buffer,
  contentType: string,
  fileName: string
) {
  const safeName = sanitizeFilename(fileName, "export");
  res.setHeader("Content-Type", contentType);
  res.setHeader("Content-Length", buffer.length.toString());
  res.setHeader("Content-Disposition", `attachment; filename="${safeName}"`);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "no-store");
  res.end(buffer);
}
