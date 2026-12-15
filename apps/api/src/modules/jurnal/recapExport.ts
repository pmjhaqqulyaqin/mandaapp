import ExcelJS from "exceljs";
import {
  escapeHtml,
  formatTanggalIndo,
  formatTanggalShortIndo,
  renderHtmlToPdfBuffer,
  sanitizeFilename,
} from "../../utils/exportHelpers";

const STATUS_LABEL: Record<string, string> = {
  submitted: "Terkirim (Menunggu/Valid)",
  approved: "Disetujui",
  draft: "Draft",
  rejected: "Ditolak",
};

export function buildJurnalRecapFilename(recap: any, ext: "pdf" | "xlsx"): string {
  const guruPart = sanitizeFilename(recap.meta?.teacherName || "Semua_Guru", "Semua_Guru");
  const ayPart = sanitizeFilename((recap.meta?.tahunAjaran || "-").replace(/\//g, "-"), "TA");
  const semPart = sanitizeFilename(recap.meta?.semester || "Ganjil", "Ganjil");
  return `Laporan_Jurnal_Mengajar_${guruPart}_${ayPart}_${semPart}.${ext}`;
}

/**
 * Menghasilkan workbook Excel (.xlsx) valid dengan 3 sheet:
 * 1. Ringkasan  2. Detail Jurnal  3. Statistik Harian
 */
export async function buildJurnalRecapExcelBuffer(recap: any): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "MandaApp - MAN 2 Lombok Timur";
  wb.created = new Date();

  const meta = recap.meta || {};
  const summary = recap.summary || {};
  const entries: any[] = recap.entries || [];
  const dailyBreakdown: any[] = recap.dailyBreakdown || [];
  const dateBreakdown: any[] = recap.dateBreakdown || [];
  const unfilledSessions: any[] = recap.unfilledSessions || [];

  const thinBorder: Partial<ExcelJS.Borders> = {
    top: { style: "thin", color: { argb: "FFD1D5DB" } },
    bottom: { style: "thin", color: { argb: "FFD1D5DB" } },
    left: { style: "thin", color: { argb: "FFD1D5DB" } },
    right: { style: "thin", color: { argb: "FFD1D5DB" } },
  };
  const headerFill: ExcelJS.Fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF047857" },
  };

  // ═══════════════════════════════════════════════════════════════
  // SHEET 1 — Ringkasan
  // ═══════════════════════════════════════════════════════════════
  const wsSum = wb.addWorksheet("Ringkasan");
  wsSum.columns = [{ width: 32 }, { width: 42 }, { width: 22 }];

  wsSum.mergeCells("A1:C1");
  wsSum.getCell("A1").value = `LAPORAN REKAPITULASI JURNAL MENGAJAR`;
  wsSum.getCell("A1").font = { bold: true, size: 14, color: { argb: "FF065F46" } };

  wsSum.mergeCells("A2:C2");
  wsSum.getCell("A2").value = (meta.schoolName || "MAN 2 Lombok Timur").toUpperCase();
  wsSum.getCell("A2").font = { bold: true, size: 11, color: { argb: "FF374151" } };

  const infoRows: [string, string][] = [
    ["Guru / Pengampu", meta.teacherName || "-"],
    ["NIP", meta.teacherNip || "-"],
    ["Tahun Ajaran", meta.tahunAjaran || "-"],
    ["Semester", meta.semester || "-"],
    ["Periode Laporan", `${formatTanggalIndo(meta.dateFrom, false)} s.d. ${formatTanggalIndo(meta.dateTo, false)}`],
    ["Filter Kelas", meta.className || "Semua Kelas"],
    ["Filter Mata Pelajaran", meta.subjectName || "Semua Mata Pelajaran"],
    ["Hari Libur Dikecualikan", `${meta.excludedHolidaysCount ?? 0} hari`],
    ["Tanggal Dibuat", formatTanggalIndo(String(meta.generatedAt || new Date().toISOString()).split("T")[0], true)],
  ];

  let rIdx = 4;
  for (const [label, val] of infoRows) {
    const row = wsSum.getRow(rIdx++);
    row.getCell(1).value = label;
    row.getCell(1).font = { bold: true, size: 10, color: { argb: "FF4B5563" } };
    row.getCell(2).value = val;
    row.getCell(2).font = { size: 10 };
  }

  rIdx += 1;
  const kpiHeader = wsSum.getRow(rIdx++);
  kpiHeader.values = ["Indikator Laporan", "Nilai", "Keterangan"];
  kpiHeader.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10 };
    cell.fill = headerFill;
    cell.border = thinBorder;
  });

  const kpiRows: [string, number | string, string, string?][] = [
    ["Total Sesi Mengajar Terjadwal", Number(summary.totalScheduledSessions || 0), "Hari aktif KBM (Senin–Sabtu, di luar hari libur)", "#,##0"],
    ["Jurnal Terisi (Submitted + Approved)", Number(summary.filledSessions || 0), "Sesi terjadwal yang sudah diajukan/disetujui", "#,##0"],
    ["Belum Mengisi / Belum Diajukan", Number(summary.unfilledCount || 0), "Termasuk sesi yang masih draft atau ditolak", "#,##0"],
    ["Status Submitted (Menunggu Verifikasi)", Number(summary.submitted || 0), "Total entri status submitted", "#,##0"],
    ["Status Approved (Disetujui)", Number(summary.approved || 0), "Total entri status approved", "#,##0"],
    ["Status Draft (Belum Dikirim)", Number(summary.draft || 0), "Belum dihitung sebagai jurnal terisi", "#,##0"],
    ["Status Rejected (Perlu Revisi)", Number(summary.rejected || 0), "Ditolak / butuh perbaikan guru", "#,##0"],
    [
      "Rata-rata Kehadiran Siswa",
      summary.avgAttendancePct !== null && summary.avgAttendancePct !== undefined
        ? Number(summary.avgAttendancePct) / 100
        : "-",
      summary.attendanceTotals?.totalSiswa
        ? `Dari ${summary.attendanceTotals.totalSiswa} total presensi siswa`
        : "Belum ada data kehadiran siswa",
      summary.avgAttendancePct !== null && summary.avgAttendancePct !== undefined ? "0.0%" : undefined,
    ],
  ];

  for (const [label, val, note, numFmt] of kpiRows) {
    const row = wsSum.getRow(rIdx++);
    row.getCell(1).value = label;
    row.getCell(1).font = { bold: true, size: 10 };
    row.getCell(2).value = val;
    if (numFmt && typeof val === "number") row.getCell(2).numFmt = numFmt;
    row.getCell(2).alignment = { horizontal: "right" };
    row.getCell(3).value = note;
    row.getCell(3).font = { size: 9, color: { argb: "FF6B7280" } };
    for (let c = 1; c <= 3; c++) row.getCell(c).border = thinBorder;
  }

  // ═══════════════════════════════════════════════════════════════
  // SHEET 2 — Detail Jurnal
  // ═══════════════════════════════════════════════════════════════
  const wsDet = wb.addWorksheet("Detail Jurnal", {
    views: [{ state: "frozen", ySplit: 1 }],
  });

  const detHeaders = [
    "No", "Tanggal", "Hari", "Nama Guru", "NIP", "Kelas",
    "Mata Pelajaran", "Jam Ke-", "Materi Pembelajaran", "Metode",
    "Hadir", "Sakit", "Izin", "Alpa", "Total Siswa", "% Hadir", "Status", "Catatan / Alasan Penolakan",
  ];
  wsDet.columns = [
    { width: 6 }, { width: 13 }, { width: 10 }, { width: 26 }, { width: 20 }, { width: 14 },
    { width: 24 }, { width: 10 }, { width: 38 }, { width: 20 },
    { width: 8 }, { width: 8 }, { width: 8 }, { width: 8 }, { width: 12 }, { width: 10 }, { width: 18 }, { width: 28 },
  ];

  const detHeaderRow = wsDet.getRow(1);
  detHeaderRow.values = detHeaders;
  detHeaderRow.height = 24;
  detHeaderRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10 };
    cell.fill = headerFill;
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    cell.border = thinBorder;
  });

  if (entries.length === 0) {
    wsDet.mergeCells("A2:R2");
    const emptyCell = wsDet.getCell("A2");
    emptyCell.value = "Tidak ada data jurnal mengajar pada periode dan filter yang dipilih.";
    emptyCell.font = { italic: true, color: { argb: "FF6B7280" } };
    emptyCell.alignment = { horizontal: "center", vertical: "middle" };
    wsDet.getRow(2).height = 24;
  } else {
    entries.forEach((e, idx) => {
      const ymd = String(e.date || "").split("T")[0];
      const parts = ymd.split("-").map(Number);
      const dtObj = parts.length === 3 ? new Date(parts[0], parts[1] - 1, parts[2]) : null;
      const dayNames = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
      const hadir = Number(e.jumlahHadir || 0);
      const sakit = Number(e.jumlahSakit || 0);
      const izin = Number(e.jumlahIzin || 0);
      const alpa = Number(e.jumlahAlpa || 0);
      const total = Number(e.totalSiswa || 0);
      const pctHadir = total > 0 ? hadir / total : null;

      const row = wsDet.addRow([
        idx + 1,
        dtObj || ymd,
        dtObj ? dayNames[dtObj.getDay()] : "-",
        e.teacherName || "-",
        e.teacherNip || "-",
        e.className || "-",
        e.subjectName || "-",
        e.jamKe || "-",
        e.materiPembelajaran || "-",
        e.metode || "-",
        hadir,
        sakit,
        izin,
        alpa,
        total,
        pctHadir,
        STATUS_LABEL[e.status] || e.status || "-",
        e.rejectionNote || e.catatan || "",
      ]);

      row.getCell(1).alignment = { horizontal: "center", vertical: "top" };
      if (dtObj) row.getCell(2).numFmt = "dd/mm/yyyy";
      row.getCell(2).alignment = { horizontal: "center", vertical: "top" };
      row.getCell(8).alignment = { horizontal: "center", vertical: "top" };
      for (let c = 11; c <= 15; c++) {
        row.getCell(c).numFmt = "#,##0";
        row.getCell(c).alignment = { horizontal: "right", vertical: "top" };
      }
      if (pctHadir !== null) {
        row.getCell(16).numFmt = "0.0%";
      } else {
        row.getCell(16).value = "-";
      }
      row.getCell(16).alignment = { horizontal: "right", vertical: "top" };

      row.eachCell((cell) => {
        cell.border = thinBorder;
        if (!cell.alignment) cell.alignment = { vertical: "top", wrapText: true };
        else cell.alignment = { ...cell.alignment, wrapText: true };
      });
    });

    wsDet.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: entries.length + 1, column: detHeaders.length },
    };
  }

  // ═══════════════════════════════════════════════════════════════
  // SHEET 3 — Statistik Harian
  // ═══════════════════════════════════════════════════════════════
  const wsDaily = wb.addWorksheet("Statistik Harian");
  wsDaily.columns = [
    { width: 16 }, { width: 16 }, { width: 18 }, { width: 18 }, { width: 18 }, { width: 18 }, { width: 18 },
  ];

  wsDaily.mergeCells("A1:F1");
  wsDaily.getCell("A1").value = "REKAPITULASI SESI MENGAJAR PER HARI (SENIN–MINGGU)";
  wsDaily.getCell("A1").font = { bold: true, size: 12, color: { argb: "FF065F46" } };

  const dayHdr = wsDaily.getRow(3);
  dayHdr.values = ["Hari", "Sesi Terjadwal", "Terisi (Submitted)", "Draft / Ditolak", "Belum Mengisi", "% Kelengkapan"];
  dayHdr.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10 };
    cell.fill = headerFill;
    cell.alignment = { horizontal: "center", vertical: "middle" };
    cell.border = thinBorder;
  });

  let dRowIdx = 4;
  for (const b of dailyBreakdown) {
    const row = wsDaily.getRow(dRowIdx);
    row.getCell(1).value = b.label;
    row.getCell(2).value = Number(b.scheduled || 0);
    row.getCell(3).value = Number(b.filled || 0);
    row.getCell(4).value = Number((b.draft || 0) + (b.rejected || 0));
    row.getCell(5).value = Number(b.unfilled || 0);
    row.getCell(6).value = { formula: `IF(B${dRowIdx}>0,C${dRowIdx}/B${dRowIdx},0)` };
    for (let c = 2; c <= 5; c++) row.getCell(c).numFmt = "#,##0";
    row.getCell(6).numFmt = "0.0%";
    for (let c = 1; c <= 6; c++) row.getCell(c).border = thinBorder;
    dRowIdx++;
  }

  // Tabel rincian per tanggal pada rentang periode
  dRowIdx += 2;
  wsDaily.mergeCells(`A${dRowIdx}:G${dRowIdx}`);
  wsDaily.getCell(`A${dRowIdx}`).value = "RINCIAN HARIAN BERDASARKAN TANGGAL";
  wsDaily.getCell(`A${dRowIdx}`).font = { bold: true, size: 11, color: { argb: "FF065F46" } };
  dRowIdx++;

  const dateHdr = wsDaily.getRow(dRowIdx++);
  dateHdr.values = ["Tanggal", "Hari", "Keterangan", "Terjadwal", "Terisi", "Draft/Ditolak", "Belum Mengisi"];
  dateHdr.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10 };
    cell.fill = headerFill;
    cell.alignment = { horizontal: "center", vertical: "middle" };
    cell.border = thinBorder;
  });

  for (const d of dateBreakdown) {
    const parts = String(d.date).split("-").map(Number);
    const dtObj = parts.length === 3 ? new Date(parts[0], parts[1] - 1, parts[2]) : d.date;
    const row = wsDaily.getRow(dRowIdx++);
    row.getCell(1).value = dtObj;
    if (dtObj instanceof Date) row.getCell(1).numFmt = "dd/mm/yyyy";
    row.getCell(2).value = d.dayLabel;
    row.getCell(3).value = d.isHoliday ? "Hari Libur / Minggu" : "Hari Efektif";
    row.getCell(4).value = Number(d.scheduled || 0);
    row.getCell(5).value = Number(d.filled || 0);
    row.getCell(6).value = Number(d.draft || 0);
    row.getCell(7).value = Number(d.unfilled || 0);
    for (let c = 4; c <= 7; c++) row.getCell(c).numFmt = "#,##0";
    for (let c = 1; c <= 7; c++) row.getCell(c).border = thinBorder;
  }

  // Bagian sesi belum diisi jika tersedia
  if (unfilledSessions.length > 0) {
    dRowIdx += 2;
    wsDaily.mergeCells(`A${dRowIdx}:F${dRowIdx}`);
    wsDaily.getCell(`A${dRowIdx}`).value = "DAFTAR SESI BELUM TERISI / BELUM DIAJUKAN";
    wsDaily.getCell(`A${dRowIdx}`).font = { bold: true, size: 11, color: { argb: "FF991B1B" } };
    dRowIdx++;

    const uHdr = wsDaily.getRow(dRowIdx++);
    uHdr.values = ["Tanggal", "Nama Guru", "Kelas", "Mata Pelajaran", "Jam Ke-", "Status Saat Ini"];
    uHdr.eachCell((cell) => {
      cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10 };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFB91C1C" } };
      cell.border = thinBorder;
    });

    for (const u of unfilledSessions) {
      const row = wsDaily.getRow(dRowIdx++);
      row.getCell(1).value = u.date;
      row.getCell(2).value = u.teacherName || "-";
      row.getCell(3).value = u.className || "-";
      row.getCell(4).value = u.subjectName || "-";
      row.getCell(5).value = u.jamKe || "-";
      row.getCell(6).value = u.pendingStatus === "draft"
        ? "Masih Draft"
        : u.pendingStatus === "rejected"
        ? "Ditolak"
        : "Belum Mengisi";
      for (let c = 1; c <= 6; c++) row.getCell(c).border = thinBorder;
    }
  }

  const out = await wb.xlsx.writeBuffer();
  return Buffer.from(out);
}

/**
 * Menghasilkan dokumen PDF laporan rekap jurnal mengajar via Puppeteer
 * lengkap dengan grafik batang vektor SVG, KPI, dan tabel rincian terescape aman.
 */
export async function buildJurnalRecapPdfBuffer(recap: any): Promise<Buffer> {
  const meta = recap.meta || {};
  const summary = recap.summary || {};
  const entries: any[] = recap.entries || [];
  const dailyBreakdown: any[] = recap.dailyBreakdown || [];
  const unfilledSessions: any[] = recap.unfilledSessions || [];

  // SVG Bar Chart (7 hari Senin-Minggu)
  const maxVal = Math.max(
    ...dailyBreakdown.map((b) => Math.max(Number(b.scheduled || 0), Number(b.filled || 0), 0)),
    1
  );
  const chartW = 520;
  const chartH = 140;
  const padBottom = 24;
  const plotH = chartH - padBottom - 16;
  const colW = chartW / Math.max(dailyBreakdown.length, 7);

  const svgBars = dailyBreakdown
    .map((b, i) => {
      const xCenter = i * colW + colW / 2;
      const barW = 24;
      const sched = Number(b.scheduled || 0);
      const filled = Number(b.filled || 0);
      const schedH = sched > 0 ? Math.max((sched / maxVal) * plotH, 4) : 0;
      const filledH = filled > 0 ? Math.max((filled / maxVal) * plotH, 4) : 0;
      const baseY = chartH - padBottom;

      return `
        <g>
          ${schedH > 0 ? `<rect x="${xCenter - barW / 2}" y="${baseY - schedH}" width="${barW}" height="${schedH}" rx="4" fill="#fee2e2" stroke="#fca5a5" stroke-width="0.8"/>` : `<rect x="${xCenter - barW / 2}" y="${baseY - 3}" width="${barW}" height="3" rx="1.5" fill="#e5e7eb"/>`}
          ${filledH > 0 ? `<rect x="${xCenter - barW / 2}" y="${baseY - filledH}" width="${barW}" height="${filledH}" rx="4" fill="#059669"/>` : ""}
          <text x="${xCenter}" y="${baseY - Math.max(schedH, filledH, 4) - 4}" text-anchor="middle" font-size="9" font-weight="600" fill="#374151">${filled}/${sched}</text>
          <text x="${xCenter}" y="${chartH - 6}" text-anchor="middle" font-size="10" font-weight="600" fill="#4b5563">${escapeHtml(b.label)}</text>
        </g>
      `;
    })
    .join("");

  const entryRowsHtml = entries.length === 0
    ? `<tr><td colspan="8" style="text-align:center;color:#6b7280;padding:16px;font-style:italic;">Tidak ada data jurnal mengajar pada periode dan filter yang dipilih.</td></tr>`
    : entries
        .map((e, i) => {
          const total = Number(e.totalSiswa || 0);
          const hadir = Number(e.jumlahHadir || 0);
          const attLabel = total > 0
            ? `${hadir}/${total} (${Math.round((hadir / total) * 100)}%)`
            : "-";
          const statusClass =
            e.status === "approved"
              ? "badge-green"
              : e.status === "submitted"
              ? "badge-blue"
              : e.status === "rejected"
              ? "badge-red"
              : "badge-gray";
          const materiText = [
            e.materiPembelajaran ? e.materiPembelajaran : "",
            e.metode ? `Metode: ${e.metode}` : "",
          ]
            .filter(Boolean)
            .join(" | ");

          return `
            <tr>
              <td class="tc">${i + 1}</td>
              <td>${escapeHtml(formatTanggalShortIndo(String(e.date || "")))}</td>
              <td>${escapeHtml(e.teacherName || "-")}</td>
              <td>${escapeHtml(e.className || "-")}</td>
              <td>${escapeHtml(e.subjectName || "-")}</td>
              <td class="tc">${escapeHtml(e.jamKe || "-")}</td>
              <td>${escapeHtml(materiText || "-")}</td>
              <td class="tc">${escapeHtml(attLabel)}<br/><span class="badge ${statusClass}">${escapeHtml((e.status || "-").toUpperCase())}</span></td>
            </tr>
          `;
        })
        .join("");

  const unfilledPreview = unfilledSessions.slice(0, 40);
  const unfilledSectionHtml = unfilledSessions.length > 0
    ? `
      <div class="section-title" style="color:#991b1b;margin-top:16px;">Ringkasan Sesi Belum Terisi / Belum Diajukan (${unfilledSessions.length} sesi${unfilledSessions.length > 40 ? ", menampilkan 40 pertama" : ""})</div>
      <table>
        <thead>
          <tr>
            <th style="width:28px;">No</th>
            <th>Tanggal</th>
            <th>Nama Guru</th>
            <th>Kelas</th>
            <th>Mata Pelajaran</th>
            <th>Jam</th>
            <th>Keterangan</th>
          </tr>
        </thead>
        <tbody>
          ${unfilledPreview
            .map(
              (u, i) => `
              <tr>
                <td class="tc">${i + 1}</td>
                <td>${escapeHtml(formatTanggalShortIndo(u.date))}</td>
                <td>${escapeHtml(u.teacherName || "-")}</td>
                <td>${escapeHtml(u.className || "-")}</td>
                <td>${escapeHtml(u.subjectName || "-")}</td>
                <td class="tc">${escapeHtml(u.jamKe || "-")}</td>
                <td>${escapeHtml(u.pendingStatus === "draft" ? "Masih Draft" : u.pendingStatus === "rejected" ? "Ditolak" : "Belum Mengisi")}</td>
              </tr>`
            )
            .join("")}
        </tbody>
      </table>
    `
    : "";

  const avgAttText = summary.avgAttendancePct !== null && summary.avgAttendancePct !== undefined
    ? `${summary.avgAttendancePct}%`
    : "-";
  const generatedStr = formatTanggalIndo(String(meta.generatedAt || new Date().toISOString()).split("T")[0], true);

  const html = `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8">
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: Arial, Helvetica, sans-serif; font-size: 9.5px; color: #1f2937; line-height: 1.4; }
  .header { border-bottom: 2px solid #047857; padding-bottom: 8px; margin-bottom: 12px; display: flex; justify-content: space-between; align-items: flex-end; }
  .header-title h1 { font-size: 14px; color: #065f46; text-transform: uppercase; letter-spacing: 0.3px; }
  .header-title p { font-size: 10px; color: #4b5563; margin-top: 2px; }
  .meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 4px 16px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 8px 10px; margin-bottom: 12px; font-size: 9px; }
  .meta-row { display: flex; gap: 6px; }
  .meta-label { font-weight: 700; color: #475569; min-width: 105px; }
  .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 12px; }
  .kpi-card { border: 1px solid #e2e8f0; border-radius: 6px; padding: 8px; background: #ffffff; }
  .kpi-val { font-size: 16px; font-weight: 800; color: #111827; }
  .kpi-lbl { font-size: 8.5px; color: #64748b; margin-top: 2px; }
  .chart-box { border: 1px solid #e2e8f0; border-radius: 6px; padding: 8px 10px; margin-bottom: 14px; background: #ffffff; }
  .chart-hdr { display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; font-size: 10px; font-weight: 700; color: #1e293b; }
  .legend { font-size: 8px; font-weight: 400; color: #64748b; display: flex; gap: 10px; }
  .dot-green { display: inline-block; width: 8px; height: 8px; background: #059669; border-radius: 2px; vertical-align: middle; margin-right: 3px; }
  .dot-red { display: inline-block; width: 8px; height: 8px; background: #fee2e2; border: 1px solid #fca5a5; border-radius: 2px; vertical-align: middle; margin-right: 3px; }
  .section-title { font-size: 10.5px; font-weight: 700; color: #065f46; margin-bottom: 6px; }
  table { width: 100%; border-collapse: collapse; font-size: 8.5px; }
  thead { display: table-header-group; }
  tr { break-inside: avoid; page-break-inside: avoid; }
  th, td { border: 1px solid #cbd5e1; padding: 4px 5px; vertical-align: top; }
  th { background: #047857; color: #ffffff; font-weight: 700; text-align: center; }
  .tc { text-align: center; }
  .badge { display: inline-block; padding: 1px 4px; border-radius: 3px; font-size: 7px; font-weight: 700; margin-top: 2px; }
  .badge-green { background: #dcfce7; color: #166534; }
  .badge-blue { background: #dbeafe; color: #1e40af; }
  .badge-red { background: #fee2e2; color: #991b1b; }
  .badge-gray { background: #f1f5f9; color: #475569; }
  .sign-box { margin-top: 20px; display: flex; justify-content: flex-end; break-inside: avoid; }
  .sign-inner { width: 210px; text-align: left; font-size: 9px; }
</style>
</head>
<body>
  <div class="header">
    <div class="header-title">
      <h1>Laporan Jurnal Mengajar &amp; Statistik KBM</h1>
      <p>${escapeHtml(meta.schoolName || "MAN 2 Lombok Timur")}</p>
    </div>
    <div style="text-align:right;font-size:8.5px;color:#64748b;">
      <div>TA ${escapeHtml(meta.tahunAjaran || "-")} &bull; Semester ${escapeHtml(meta.semester || "-")}</div>
      <div>Dicetak: ${escapeHtml(generatedStr)}</div>
    </div>
  </div>

  <div class="meta-grid">
    <div class="meta-row"><span class="meta-label">Guru Pengampu</span><span>: ${escapeHtml(meta.teacherName || "-")}</span></div>
    <div class="meta-row"><span class="meta-label">NIP</span><span>: ${escapeHtml(meta.teacherNip || "-")}</span></div>
    <div class="meta-row"><span class="meta-label">Periode Laporan</span><span>: ${escapeHtml(formatTanggalIndo(meta.dateFrom, false))} s.d. ${escapeHtml(formatTanggalIndo(meta.dateTo, false))}</span></div>
    <div class="meta-row"><span class="meta-label">Filter Kelas / Mapel</span><span>: ${escapeHtml(meta.className || "Semua Kelas")} / ${escapeHtml(meta.subjectName || "Semua Mapel")}</span></div>
    <div class="meta-row"><span class="meta-label">Hari Libur Dikecualikan</span><span>: ${escapeHtml(meta.excludedHolidaysCount ?? 0)} hari efektif</span></div>
    <div class="meta-row"><span class="meta-label">Status Jurnal</span><span>: Submitted (${escapeHtml(summary.submitted || 0)}), Approved (${escapeHtml(summary.approved || 0)}), Draft (${escapeHtml(summary.draft || 0)}), Ditolak (${escapeHtml(summary.rejected || 0)})</span></div>
  </div>

  <div class="kpi-grid">
    <div class="kpi-card">
      <div class="kpi-val">${escapeHtml(summary.totalScheduledSessions || 0)}</div>
      <div class="kpi-lbl">Total Sesi Mengajar</div>
    </div>
    <div class="kpi-card" style="border-color:#a7f3d0;background:#ecfdf5;">
      <div class="kpi-val" style="color:#047857;">${escapeHtml(summary.filledSessions || 0)}</div>
      <div class="kpi-lbl">Jurnal Terisi (Submitted)</div>
    </div>
    <div class="kpi-card" style="border-color:#fecaca;background:#fef2f2;">
      <div class="kpi-val" style="color:#b91c1c;">${escapeHtml(summary.unfilledCount || 0)}</div>
      <div class="kpi-lbl">Belum Mengisi / Diajukan</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-val" style="color:#4338ca;">${escapeHtml(avgAttText)}</div>
      <div class="kpi-lbl">Rata-rata Kehadiran</div>
    </div>
  </div>

  <div class="chart-box">
    <div class="chart-hdr">
      <span>Sesi Mengajar per Hari (Terisi / Terjadwal)</span>
      <span class="legend">
        <span><i class="dot-green"></i>Jurnal Terisi</span>
        <span><i class="dot-red"></i>Total Terjadwal</span>
      </span>
    </div>
    <svg viewBox="0 0 ${chartW} ${chartH}" width="100%" height="125" xmlns="http://www.w3.org/2000/svg">
      ${svgBars}
    </svg>
  </div>

  <div class="section-title">Rincian Entri Jurnal Mengajar (${entries.length} entri)</div>
  <table>
    <thead>
      <tr>
        <th style="width:24px;">No</th>
        <th style="width:66px;">Tanggal</th>
        <th style="width:95px;">Guru</th>
        <th style="width:52px;">Kelas</th>
        <th style="width:80px;">Mata Pelajaran</th>
        <th style="width:36px;">Jam</th>
        <th>Materi &amp; Metode Pembelajaran</th>
        <th style="width:68px;">Hadir / Status</th>
      </tr>
    </thead>
    <tbody>
      ${entryRowsHtml}
    </tbody>
  </table>

  ${unfilledSectionHtml}

  <div class="sign-box">
    <div class="sign-inner">
      <div>Lombok Timur, ${escapeHtml(formatTanggalIndo(String(meta.generatedAt || new Date().toISOString()).split("T")[0], false))}</div>
      <div style="margin-top:4px;">Pembuat Laporan,</div>
      <div style="height:44px;"></div>
      <div style="font-weight:700;text-decoration:underline;">${escapeHtml(meta.teacherName === "Semua Guru Madrasah" ? "Administrator / Kurikulum" : meta.teacherName || "-")}</div>
      ${meta.teacherNip ? `<div>NIP. ${escapeHtml(meta.teacherNip)}</div>` : ""}
    </div>
  </div>
</body>
</html>`;

  return renderHtmlToPdfBuffer(html, {
    format: "A4",
    landscape: false,
    margin: { top: "14mm", bottom: "16mm", left: "12mm", right: "12mm" },
  });
}
