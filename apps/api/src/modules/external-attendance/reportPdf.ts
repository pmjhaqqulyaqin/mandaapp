import fs from "fs";
import path from "path";
import {
  escapeHtml,
  formatTanggalIndo,
  renderHtmlToPdfBuffer,
  sanitizeFilename,
} from "../../utils/exportHelpers";

export interface PdfAttendanceParticipantRow {
  no: number;
  name: string;
  nip: string;
  position: string;
  statusLabel: string;
  attendanceMode: string;
  checkedInTimeWita: string;
  distanceMeters: number | null;
  photoDataUrl?: string | null;
}

export interface PdfAttendanceReportInput {
  schoolName: string;
  schoolAddress: string;
  schoolPhone: string;
  schoolWebsite: string;
  kankemenagLine: string;
  headmasterName: string;
  headmasterNip: string;
  kemenagLogoDataUrl?: string | null;
  event: {
    title: string;
    organizer: string;
    eventDate: string;
    startTime: string;
    endTime: string;
    locationName: string;
    locationAddress: string;
    radiusMeters: number;
  };
  summary: {
    totalParticipants: number;
    presentGpsCount: number;
    presentManualCount: number;
    absentCount: number;
  };
  rows: PdfAttendanceParticipantRow[];
  includePhotoAnnex?: boolean;
}

export function loadLocalImageAsDataUrl(rawUrl?: string | null): string | null {
  try {
    if (!rawUrl) return null;
    if (rawUrl.startsWith("data:image/")) return rawUrl;
    const rel = rawUrl.replace(/^\/+/, "");
    const candidates = [
      path.join(process.cwd(), rel),
      path.join(process.cwd(), "uploads", path.basename(rel)),
    ];
    for (const p of candidates) {
      if (fs.existsSync(p) && fs.statSync(p).isFile()) {
        const ext = path.extname(p).toLowerCase();
        const mime =
          ext === ".png"
            ? "image/png"
            : ext === ".webp"
            ? "image/webp"
            : ext === ".svg"
            ? "image/svg+xml"
            : "image/jpeg";
        const buf = fs.readFileSync(p);
        return `data:${mime};base64,${buf.toString("base64")}`;
      }
    }
  } catch {
    // Ignore unreadable asset
  }
  return null;
}

export function buildExternalAttendancePdfFilename(eventTitle: string, eventDate: string): string {
  return `Daftar_Hadir_${sanitizeFilename(eventTitle, "Kegiatan")}_${sanitizeFilename(
    eventDate,
    "Tanggal"
  )}.pdf`;
}

/**
 * Menghasilkan PDF Daftar Hadir Resmi Kegiatan Eksternal Kop MAN 2 Lombok Timur.
 * Format ringkas dan formal tanpa foto selfie besar di lembar tanda tangan.
 */
export async function buildExternalAttendancePdfBuffer(
  input: PdfAttendanceReportInput
): Promise<Buffer> {
  const tanggalIndo = formatTanggalIndo(input.event.eventDate, true);
  const tanggalSingkatIndo = formatTanggalIndo(input.event.eventDate, false);
  const ratePct =
    input.summary.totalParticipants > 0
      ? (
          ((input.summary.presentGpsCount + input.summary.presentManualCount) /
            input.summary.totalParticipants) *
          100
        ).toFixed(1)
      : "0.0";

  const rowsHtml = input.rows
    .map((r, idx) => {
      const signNum = `${idx + 1}.`;
      const isLeftSign = idx % 2 === 0;
      const modeBadge =
        r.attendanceMode === "gps_native"
          ? `<span class="badge badge-gps">Hadir (GPS${
              r.distanceMeters !== null ? ` • ${Math.round(r.distanceMeters)} m` : ""
            })</span>`
          : r.attendanceMode === "manual_approved"
          ? `<span class="badge badge-manual">Hadir (Manual Disetujui)</span>`
          : `<span class="badge badge-absent">${escapeHtml(r.statusLabel)}</span>`;

      return `
        <tr>
          <td class="tc">${r.no}</td>
          <td>
            <div class="emp-name">${escapeHtml(r.name)}</div>
          </td>
          <td class="tc mono">${escapeHtml(r.nip || "-")}</td>
          <td>${escapeHtml(r.position || "-")}</td>
          <td class="tc">${escapeHtml(r.checkedInTimeWita || "-")}</td>
          <td class="tc">${modeBadge}</td>
          <td class="sign-cell ${isLeftSign ? "sign-left" : "sign-right"}">${signNum}</td>
        </tr>
      `;
    })
    .join("");

  const photoItems = input.rows.filter((r) => Boolean(r.photoDataUrl));
  const photoAnnexHtml =
    input.includePhotoAnnex && photoItems.length > 0
      ? `
    <div style="page-break-before: always;">
      <div class="annex-header">
        <h2>LAMPIRAN DOKUMENTASI PRESENSI SELFIE KEGIATAN</h2>
        <p>${escapeHtml(input.event.title)} — ${escapeHtml(tanggalIndo)}</p>
      </div>
      <div class="photo-grid">
        ${photoItems
          .map(
            (r) => `
          <div class="photo-card">
            <img src="${r.photoDataUrl}" alt="Selfie ${escapeHtml(r.name)}" />
            <div class="photo-meta">
              <div class="photo-name">${escapeHtml(r.name)}</div>
              <div class="photo-sub">${escapeHtml(r.checkedInTimeWita)} WITA &bull; ${
              r.distanceMeters !== null ? `${Math.round(r.distanceMeters)} m` : "Manual"
            }</div>
            </div>
          </div>
        `
          )
          .join("")}
      </div>
    </div>
  `
      : "";

  const logoBlock = input.kemenagLogoDataUrl
    ? `<img src="${input.kemenagLogoDataUrl}" alt="Logo Kemenag" style="width:62px;height:62px;object-fit:contain;" />`
    : `<div style="width:58px;height:58px;border:1px solid #94a3b8;display:flex;align-items:center;justify-content:center;font-size:8pt;font-weight:700;color:#475569;">KEMENAG</div>`;

  const html = `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8" />
<style>
  @page { size: A4 portrait; margin: 14mm 14mm 16mm 14mm; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    font-family: Arial, Helvetica, sans-serif;
    color: #0f172a;
    font-size: 9.5pt;
    line-height: 1.35;
  }
  .kop {
    display: flex;
    align-items: center;
    gap: 12px;
    padding-bottom: 8px;
    border-bottom: 3px double #0f172a;
    margin-bottom: 12px;
  }
  .kop-logo { flex: 0 0 66px; display: flex; justify-content: center; }
  .kop-text { flex: 1; text-align: center; }
  .kop-1 { font-size: 13pt; font-weight: 700; letter-spacing: 0.3px; }
  .kop-2 { font-size: 11.5pt; font-weight: 700; }
  .kop-3 { font-size: 10.5pt; font-weight: 700; }
  .kop-4 { font-size: 8.5pt; color: #334155; margin-top: 2px; }

  .doc-title { text-align: center; margin-bottom: 10px; }
  .doc-title h1 { margin: 0; font-size: 11.5pt; font-weight: 700; text-transform: uppercase; text-decoration: underline; }
  .doc-title p { margin: 3px 0 0; font-size: 9.5pt; font-weight: 700; color: #065f46; }

  .meta-box {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 4px 16px;
    background: #f8fafc;
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    padding: 8px 10px;
    margin-bottom: 10px;
    font-size: 8.8pt;
  }
  .meta-row { display: flex; gap: 6px; }
  .meta-lbl { width: 105px; flex-shrink: 0; font-weight: 700; color: #334155; }

  .recap-strip {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 8px;
    margin-bottom: 10px;
    font-size: 8.5pt;
  }
  .recap-pill {
    border: 1px solid #cbd5e1;
    border-radius: 5px;
    padding: 5px 8px;
    text-align: center;
    background: #ffffff;
  }
  .recap-val { font-size: 11pt; font-weight: 700; color: #065f46; }

  table { width: 100%; border-collapse: collapse; font-size: 8.5pt; }
  thead { display: table-header-group; }
  tr { break-inside: avoid; page-break-inside: avoid; }
  th, td { border: 1px solid #475569; padding: 5px 6px; vertical-align: middle; }
  th { background: #065f46; color: #ffffff; font-weight: 700; text-align: center; font-size: 8.3pt; }
  .tc { text-align: center; }
  .mono { font-family: "Courier New", monospace; font-size: 8pt; }
  .emp-name { font-weight: 600; }
  .sign-cell { width: 92px; height: 24px; font-size: 8pt; color: #475569; vertical-align: top; }
  .sign-left { text-align: left; }
  .sign-right { text-align: left; padding-left: 42px; }

  .badge { display: inline-block; padding: 1.5px 5px; border-radius: 4px; font-size: 7.5pt; font-weight: 700; }
  .badge-gps { background: #dcfce7; color: #166534; }
  .badge-manual { background: #fef3c7; color: #92400e; }
  .badge-absent { background: #fee2e2; color: #991b1b; }

  .sign-footer {
    margin-top: 22px;
    display: flex;
    justify-content: flex-end;
    break-inside: avoid;
  }
  .sign-box { width: 235px; font-size: 9pt; }
  .sign-space { height: 54px; }
  .sign-name { font-weight: 700; text-decoration: underline; }

  .annex-header { text-align: center; margin-bottom: 12px; border-bottom: 1px solid #cbd5e1; padding-bottom: 6px; }
  .annex-header h2 { margin: 0; font-size: 11pt; }
  .annex-header p { margin: 3px 0 0; font-size: 9pt; color: #475569; }
  .photo-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
  .photo-card { border: 1px solid #cbd5e1; border-radius: 6px; overflow: hidden; break-inside: avoid; }
  .photo-card img { width: 100%; height: 150px; object-fit: cover; display: block; background: #f1f5f9; }
  .photo-meta { padding: 6px 8px; font-size: 8pt; }
  .photo-name { font-weight: 700; color: #0f172a; }
  .photo-sub { color: #475569; margin-top: 2px; }
</style>
</head>
<body>
  <div class="kop">
    <div class="kop-logo">${logoBlock}</div>
    <div class="kop-text">
      <div class="kop-1">KEMENTERIAN AGAMA REPUBLIK INDONESIA</div>
      <div class="kop-2">${escapeHtml(input.kankemenagLine)}</div>
      <div class="kop-3">${escapeHtml(input.schoolName.toUpperCase())}</div>
      <div class="kop-4">${escapeHtml(input.schoolAddress)} &bull; Telp. ${escapeHtml(input.schoolPhone)} &bull; ${escapeHtml(input.schoolWebsite)}</div>
    </div>
  </div>

  <div class="doc-title">
    <h1>DAFTAR HADIR KEGIATAN EKSTERNAL GURU DAN PEGAWAI</h1>
    <p>${escapeHtml(input.event.title)}</p>
  </div>

  <div class="meta-box">
    <div class="meta-row"><span class="meta-lbl">Hari / Tanggal</span><span>: ${escapeHtml(tanggalIndo)}</span></div>
    <div class="meta-row"><span class="meta-lbl">Penyelenggara</span><span>: ${escapeHtml(input.event.organizer || input.schoolName)}</span></div>
    <div class="meta-row"><span class="meta-lbl">Jam Pelaksanaan</span><span>: ${escapeHtml(input.event.startTime)} – ${escapeHtml(input.event.endTime)} WITA</span></div>
    <div class="meta-row"><span class="meta-lbl">Lokasi Kegiatan</span><span>: ${escapeHtml(input.event.locationName)}</span></div>
    <div class="meta-row"><span class="meta-lbl">Radius Geofence</span><span>: ${escapeHtml(input.event.radiusMeters)} meter</span></div>
    <div class="meta-row"><span class="meta-lbl">Alamat Lokasi</span><span>: ${escapeHtml(input.event.locationAddress || "-")}</span></div>
  </div>

  <div class="recap-strip">
    <div class="recap-pill"><div>Total Peserta</div><div class="recap-val">${input.summary.totalParticipants}</div></div>
    <div class="recap-pill"><div>Hadir (GPS Valid)</div><div class="recap-val">${input.summary.presentGpsCount}</div></div>
    <div class="recap-pill"><div>Hadir (Manual Disetujui)</div><div class="recap-val" style="color:#92400e;">${input.summary.presentManualCount}</div></div>
    <div class="recap-pill"><div>Belum Hadir / Persentase</div><div class="recap-val">${input.summary.absentCount} (${ratePct}%)</div></div>
  </div>

  <table>
    <thead>
      <tr>
        <th style="width:28px;">No</th>
        <th>Nama Guru / Pegawai</th>
        <th style="width:115px;">NIP / Identitas</th>
        <th style="width:115px;">Jabatan / Tugas</th>
        <th style="width:68px;">Waktu</th>
        <th style="width:125px;">Status Kehadiran</th>
        <th style="width:94px;">Tanda Tangan</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml || `<tr><td colspan="7" class="tc">Belum ada peserta terdaftar pada kegiatan ini.</td></tr>`}
    </tbody>
  </table>

  <div class="sign-footer">
    <div class="sign-box">
      <div>Lombok Timur, ${escapeHtml(tanggalSingkatIndo)}</div>
      <div style="margin-top:2px;">Mengetahui,</div>
      <div>Kepala ${escapeHtml(input.schoolName)},</div>
      <div class="sign-space"></div>
      <div class="sign-name">${escapeHtml(input.headmasterName)}</div>
      <div>NIP. ${escapeHtml(input.headmasterNip || "-")}</div>
    </div>
  </div>

  ${photoAnnexHtml}
</body>
</html>`;

  return renderHtmlToPdfBuffer(html, {
    format: "A4",
    landscape: false,
    margin: { top: "12mm", bottom: "14mm", left: "12mm", right: "12mm" },
  });
}
