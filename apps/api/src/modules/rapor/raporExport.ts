import ExcelJS from "exceljs";
import {
  escapeHtml,
  formatTanggalIndo,
  renderHtmlToPdfBuffer,
  sanitizeFilename,
} from "../../utils/exportHelpers";

export interface RaporExportPayload {
  meta: {
    schoolName: string;
    tahunAjaran: string;
    semester: string;
    className: string;
    subjectName: string;
    subjectKode: string | null;
    teacherName: string;
    teacherNip: string | null;
    isLocked: boolean;
  };
  tpList: Array<{ id: string; nomorTp: number; judul: string; deskripsi?: string | null; tingkat?: string | null }>;
  config: { bobotTp: number; bobotSas: number; kktp: number };
  students: Array<{
    no: number;
    nisn: string | null;
    nis: string | null;
    fullName: string;
    nilaiTp: Record<string, number>;
    nilaiSas: number | null;
    rerataTp: string | null;
    nilaiAkhir: string | null;
    predikat: string | null;
    deskripsiCapaian: string | null;
    isLocked: boolean;
  }>;
}

export function buildRaporExportFilename(payload: RaporExportPayload, ext: "xlsx" | "pdf" | "csv"): string {
  const subj = sanitizeFilename(payload.meta.subjectKode || payload.meta.subjectName || "Mapel", "Mapel");
  const cls = sanitizeFilename(payload.meta.className || "Kelas", "Kelas");
  const ay = sanitizeFilename((payload.meta.tahunAjaran || "TA").replace(/\//g, "-"), "TA");
  const sem = sanitizeFilename(payload.meta.semester || "Ganjil", "Ganjil");
  return `Nilai_${subj}_${cls}_${ay}_${sem}.${ext}`;
}

function columnLetter(colIndex: number): string {
  let col = colIndex;
  let letter = "";
  while (col > 0) {
    const rem = (col - 1) % 26;
    letter = String.fromCharCode(65 + rem) + letter;
    col = Math.floor((col - 1) / 26);
  }
  return letter;
}

/**
 * Menghasilkan workbook Excel (.xlsx) resmi e-Nilai per Kelas & Mata Pelajaran.
 */
export async function buildRaporExcelBuffer(payload: RaporExportPayload): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "MandaApp - MAN 2 Lombok Timur";
  wb.created = new Date();

  const { meta, tpList, config, students } = payload;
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
  // SHEET 1 — Ledger Nilai
  // ═══════════════════════════════════════════════════════════════
  const ws = wb.addWorksheet("Ledger Nilai", {
    views: [{ state: "frozen", ySplit: 8 }],
  });

  const totalCols = 4 + tpList.length + 5; // No, NISN, NIS, Nama Siswa, TP1..N, Rerata TP, SAS, NA, Predikat, Deskripsi
  ws.mergeCells(1, 1, 1, totalCols);
  ws.getCell(1, 1).value = `LEDGER NILAI SUMATIF — ${(meta.schoolName || "MAN 2 LOMBOK TIMUR").toUpperCase()}`;
  ws.getCell(1, 1).font = { bold: true, size: 13, color: { argb: "FF065F46" } };

  ws.mergeCells(2, 1, 2, totalCols);
  ws.getCell(2, 1).value = `Kurikulum Merdeka (KMA 450/2024) • Tahun Ajaran ${meta.tahunAjaran} • Semester ${meta.semester}`;
  ws.getCell(2, 1).font = { size: 10, color: { argb: "FF4B5563" } };

  ws.getCell(4, 1).value = "Mata Pelajaran";
  ws.getCell(4, 1).font = { bold: true, size: 10 };
  ws.getCell(4, 3).value = `: ${meta.subjectKode ? `${meta.subjectKode} — ` : ""}${meta.subjectName}`;
  ws.getCell(4, 6).value = "Bobot TP / SAS";
  ws.getCell(4, 6).font = { bold: true, size: 10 };
  ws.getCell(4, 7).value = `: ${config.bobotTp}% / ${config.bobotSas}%`;

  ws.getCell(5, 1).value = "Kelas";
  ws.getCell(5, 1).font = { bold: true, size: 10 };
  ws.getCell(5, 3).value = `: ${meta.className}`;
  ws.getCell(5, 6).value = "KKTP";
  ws.getCell(5, 6).font = { bold: true, size: 10 };
  ws.getCell(5, 7).value = `: ${config.kktp}`;

  ws.getCell(6, 1).value = "Guru Pengampu";
  ws.getCell(6, 1).font = { bold: true, size: 10 };
  ws.getCell(6, 3).value = `: ${meta.teacherName}${meta.teacherNip ? ` (NIP. ${meta.teacherNip})` : ""}`;
  ws.getCell(6, 6).value = "Status Nilai";
  ws.getCell(6, 6).font = { bold: true, size: 10 };
  ws.getCell(6, 7).value = `: ${meta.isLocked ? "Terkunci (Final)" : "Draft"}`;

  // Header Row 8
  const headers = [
    "No", "NISN", "NIS", "Nama Siswa",
    ...tpList.map((tp) => `TP ${tp.nomorTp}`),
    "Rerata TP", "Nilai SAS", "Nilai Akhir (NA)", "Predikat / Status", "Deskripsi Capaian",
  ];
  const widths = [
    6, 14, 12, 30,
    ...tpList.map(() => 9),
    12, 11, 15, 19, 44,
  ];
  ws.columns = widths.map((w) => ({ width: w }));

  const hdrRow = ws.getRow(8);
  hdrRow.values = headers;
  hdrRow.height = 24;
  hdrRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10 };
    cell.fill = headerFill;
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    cell.border = thinBorder;
  });

  const firstTpCol = 5;
  const lastTpCol = 4 + tpList.length;
  const rerataCol = lastTpCol + 1;
  const sasCol = lastTpCol + 2;
  const naCol = lastTpCol + 3;

  students.forEach((s, idx) => {
    const rNum = 9 + idx;
    const row = ws.getRow(rNum);
    row.getCell(1).value = idx + 1;
    row.getCell(2).value = s.nisn || "";
    row.getCell(3).value = s.nis || "";
    row.getCell(4).value = s.fullName;

    tpList.forEach((tp, tpIdx) => {
      const val = s.nilaiTp?.[String(tp.nomorTp)];
      const cell = row.getCell(firstTpCol + tpIdx);
      cell.value = val !== null && val !== undefined && !isNaN(Number(val)) ? Number(val) : null;
      if (cell.value !== null) cell.numFmt = "0.##";
      cell.alignment = { horizontal: "center", vertical: "middle" };
    });

    const rerataCell = row.getCell(rerataCol);
    if (tpList.length > 0) {
      const startL = columnLetter(firstTpCol);
      const endL = columnLetter(lastTpCol);
      rerataCell.value = {
        formula: `IF(COUNT(${startL}${rNum}:${endL}${rNum})>0,AVERAGE(${startL}${rNum}:${endL}${rNum}),"")`,
      };
      rerataCell.numFmt = "0.0";
    } else {
      rerataCell.value = s.rerataTp !== null ? Number(s.rerataTp) : null;
    }
    rerataCell.alignment = { horizontal: "center", vertical: "middle" };

    const sasCell = row.getCell(sasCol);
    sasCell.value = s.nilaiSas !== null && s.nilaiSas !== undefined ? Number(s.nilaiSas) : null;
    if (sasCell.value !== null) sasCell.numFmt = "0.##";
    sasCell.alignment = { horizontal: "center", vertical: "middle" };

    const naCell = row.getCell(naCol);
    const rerataL = columnLetter(rerataCol);
    const sasL = columnLetter(sasCol);
    naCell.value = {
      formula: `IF(AND(ISNUMBER(${rerataL}${rNum}),ISNUMBER(${sasL}${rNum})),ROUND((${rerataL}${rNum}*${config.bobotTp}/100)+(${sasL}${rNum}*${config.bobotSas}/100),1),"")`,
    };
    naCell.numFmt = "0.0";
    naCell.font = { bold: true };
    naCell.alignment = { horizontal: "center", vertical: "middle" };

    row.getCell(naCol + 1).value = s.predikat || (Object.keys(s.nilaiTp || {}).length > 0 || s.nilaiSas !== null ? "Belum Lengkap" : "");
    row.getCell(naCol + 1).alignment = { horizontal: "center", vertical: "middle" };

    row.getCell(naCol + 2).value = s.deskripsiCapaian || "";
    row.getCell(naCol + 2).alignment = { vertical: "middle", wrapText: true };

    row.getCell(1).alignment = { horizontal: "center", vertical: "middle" };
    row.getCell(2).alignment = { horizontal: "center", vertical: "middle" };
    row.getCell(3).alignment = { horizontal: "center", vertical: "middle" };

    for (let c = 1; c <= totalCols; c++) {
      row.getCell(c).border = thinBorder;
    }
  });

  if (students.length > 0) {
    ws.autoFilter = {
      from: { row: 8, column: 1 },
      to: { row: 8 + students.length, column: totalCols },
    };
  }

  // ═══════════════════════════════════════════════════════════════
  // SHEET 2 — Daftar TP & Statistik
  // ═══════════════════════════════════════════════════════════════
  const wsMeta = wb.addWorksheet("Daftar TP & Statistik");
  wsMeta.columns = [{ width: 14 }, { width: 38 }, { width: 52 }];

  wsMeta.getCell("A1").value = "DAFTAR TUJUAN PEMBELAJARAN (TP)";
  wsMeta.getCell("A1").font = { bold: true, size: 12, color: { argb: "FF065F46" } };

  const tpHdr = wsMeta.getRow(3);
  tpHdr.values = ["Kode TP", "Judul Tujuan Pembelajaran", "Deskripsi / Lingkup Materi"];
  tpHdr.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10 };
    cell.fill = headerFill;
    cell.border = thinBorder;
  });

  let rowCursor = 4;
  if (tpList.length === 0) {
    wsMeta.getCell(rowCursor, 1).value = "-";
    wsMeta.getCell(rowCursor, 2).value = "Belum ada TP didefinisikan";
    rowCursor++;
  } else {
    for (const tp of tpList) {
      const r = wsMeta.getRow(rowCursor++);
      r.values = [`TP ${tp.nomorTp}`, tp.judul, tp.deskripsi || "-"];
      for (let c = 1; c <= 3; c++) {
        r.getCell(c).border = thinBorder;
        r.getCell(c).alignment = { vertical: "top", wrapText: true };
      }
    }
  }

  rowCursor += 2;
  wsMeta.getCell(rowCursor, 1).value = "RINGKASAN STATISTIK KELAS";
  wsMeta.getCell(rowCursor, 1).font = { bold: true, size: 12, color: { argb: "FF065F46" } };
  rowCursor += 1;

  const completeGrades = students.filter((s) => s.nilaiAkhir !== null && !isNaN(Number(s.nilaiAkhir)));
  const completeNums = completeGrades.map((s) => Number(s.nilaiAkhir));
  const tuntasCount = completeNums.filter((n) => n >= config.kktp).length;
  const remidiCount = completeNums.filter((n) => n < config.kktp).length;
  const incompleteCount = students.length - completeGrades.length;
  const avgVal = completeNums.length > 0 ? completeNums.reduce((a, b) => a + b, 0) / completeNums.length : null;
  const maxVal = completeNums.length > 0 ? Math.max(...completeNums) : null;
  const minVal = completeNums.length > 0 ? Math.min(...completeNums) : null;

  const statRows: [string, number | string][] = [
    ["Total Siswa", students.length],
    ["Nilai Lengkap", completeGrades.length],
    ["Belum Lengkap (TP / SAS Kosong)", incompleteCount],
    [`Tuntas (NA ≥ ${config.kktp})`, tuntasCount],
    [`Perlu Bimbingan (NA < ${config.kktp})`, remidiCount],
    ["Rata-rata Nilai Akhir Kelas", avgVal !== null ? Number(avgVal.toFixed(1)) : "-"],
    ["Nilai Akhir Tertinggi", maxVal !== null ? Number(maxVal.toFixed(1)) : "-"],
    ["Nilai Akhir Terendah", minVal !== null ? Number(minVal.toFixed(1)) : "-"],
  ];

  for (const [k, v] of statRows) {
    const r = wsMeta.getRow(rowCursor++);
    r.getCell(1).value = k;
    r.getCell(1).font = { bold: true };
    r.getCell(2).value = v;
    for (let c = 1; c <= 2; c++) r.getCell(c).border = thinBorder;
  }

  const out = await wb.xlsx.writeBuffer();
  return Buffer.from(out);
}

/**
 * Menghasilkan PDF Ledger Nilai Sumatif resmi via Puppeteer.
 */
export async function buildRaporPdfBuffer(payload: RaporExportPayload): Promise<Buffer> {
  const { meta, tpList, config, students } = payload;
  const isLandscape = tpList.length > 4;

  const completeNums = students
    .filter((s) => s.nilaiAkhir !== null && !isNaN(Number(s.nilaiAkhir)))
    .map((s) => Number(s.nilaiAkhir));
  const tuntasCount = completeNums.filter((n) => n >= config.kktp).length;
  const remidiCount = completeNums.filter((n) => n < config.kktp).length;
  const incompleteCount = students.length - completeNums.length;
  const avgStr = completeNums.length > 0
    ? (completeNums.reduce((a, b) => a + b, 0) / completeNums.length).toFixed(1)
    : "-";

  const tpHeadersHtml = tpList
    .map((tp) => `<th style="width:32px;" title="${escapeHtml(tp.judul)}">TP ${escapeHtml(tp.nomorTp)}</th>`)
    .join("");

  const rowsHtml = students.length === 0
    ? `<tr><td colspan="${9 + tpList.length}" class="tc" style="padding:14px;color:#64748b;">Tidak ada siswa aktif di kelas ini.</td></tr>`
    : students
        .map((s, idx) => {
          const tpCols = tpList
            .map((tp) => {
              const val = s.nilaiTp?.[String(tp.nomorTp)];
              const isLow = val !== null && val !== undefined && Number(val) < config.kktp;
              return `<td class="tc ${isLow ? "red" : ""}">${val !== null && val !== undefined ? escapeHtml(val) : "-"}</td>`;
            })
            .join("");
          const hasAny = Object.keys(s.nilaiTp || {}).length > 0 || s.nilaiSas !== null;
          const predikatText = s.predikat || (hasAny ? "Belum Lengkap" : "-");
          const predClass = predikatText === "Belum Lengkap"
            ? "badge-amber"
            : predikatText === "Perlu Bimbingan"
            ? "badge-red"
            : s.nilaiAkhir !== null
            ? "badge-green"
            : "";

          return `
            <tr>
              <td class="tc">${idx + 1}</td>
              <td class="tc">${escapeHtml(s.nisn || s.nis || "-")}</td>
              <td>${escapeHtml(s.fullName)}</td>
              ${tpCols}
              <td class="tc" style="background:#f8fafc;font-weight:600;">${s.rerataTp !== null ? escapeHtml(s.rerataTp) : "-"}</td>
              <td class="tc">${s.nilaiSas !== null && s.nilaiSas !== undefined ? escapeHtml(s.nilaiSas) : "-"}</td>
              <td class="tc" style="background:#ecfdf5;font-weight:700;color:#065f46;">${s.nilaiAkhir !== null ? escapeHtml(s.nilaiAkhir) : "-"}</td>
              <td class="tc">${predClass ? `<span class="badge ${predClass}">${escapeHtml(predikatText)}</span>` : "-"}</td>
              <td>${escapeHtml(s.deskripsiCapaian || "-")}</td>
            </tr>
          `;
        })
        .join("");

  const todayStr = formatTanggalIndo(new Date().toISOString().split("T")[0], false);

  const html = `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8">
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: Arial, Helvetica, sans-serif; font-size: 9px; color: #1f2937; line-height: 1.35; }
  .header { border-bottom: 2px solid #047857; padding-bottom: 6px; margin-bottom: 10px; display: flex; justify-content: space-between; align-items: flex-end; }
  .header h1 { font-size: 13px; color: #065f46; text-transform: uppercase; }
  .header p { font-size: 9.5px; color: #475569; margin-top: 2px; }
  .meta-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px 12px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 5px; padding: 7px 10px; margin-bottom: 10px; font-size: 8.5px; }
  .stats-bar { display: flex; gap: 14px; font-size: 8.5px; margin-bottom: 8px; padding: 5px 8px; background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 4px; color: #065f46; }
  table { width: 100%; border-collapse: collapse; font-size: 8px; }
  thead { display: table-header-group; }
  tr { break-inside: avoid; page-break-inside: avoid; }
  th, td { border: 1px solid #cbd5e1; padding: 3.5px 4px; vertical-align: middle; }
  th { background: #047857; color: #fff; font-weight: 700; text-align: center; }
  .tc { text-align: center; }
  .red { color: #b91c1c; font-weight: 700; }
  .badge { display: inline-block; padding: 1px 4px; border-radius: 3px; font-size: 7px; font-weight: 700; }
  .badge-green { background: #dcfce7; color: #166534; }
  .badge-amber { background: #fef3c7; color: #92400e; }
  .badge-red { background: #fee2e2; color: #991b1b; }
  .sign-row { margin-top: 18px; display: flex; justify-content: space-between; break-inside: avoid; font-size: 9px; padding: 0 12px; }
  .sign-col { width: 210px; }
</style>
</head>
<body>
  <div class="header">
    <div>
      <h1>Ledger Nilai Sumatif Siswa (e-Nilai)</h1>
      <p>${escapeHtml(meta.schoolName || "MAN 2 Lombok Timur")} &bull; Kurikulum Merdeka (KMA 450/2024)</p>
    </div>
    <div style="text-align:right;font-size:8.5px;color:#64748b;">
      <div>TA ${escapeHtml(meta.tahunAjaran)} &bull; Semester ${escapeHtml(meta.semester)}</div>
      <div>Status: <strong>${meta.isLocked ? "TERKUNCI (FINAL)" : "DRAFT"}</strong></div>
    </div>
  </div>

  <div class="meta-grid">
    <div><strong>Mata Pelajaran:</strong> ${escapeHtml(meta.subjectKode ? `${meta.subjectKode} — ` : "")}${escapeHtml(meta.subjectName)}</div>
    <div><strong>Kelas:</strong> ${escapeHtml(meta.className)}</div>
    <div><strong>Guru Pengampu:</strong> ${escapeHtml(meta.teacherName)}</div>
    <div><strong>Bobot Penilaian:</strong> TP ${escapeHtml(config.bobotTp)}% + SAS ${escapeHtml(config.bobotSas)}%</div>
    <div><strong>KKTP:</strong> ${escapeHtml(config.kktp)}</div>
    <div><strong>Total Siswa:</strong> ${escapeHtml(students.length)} Siswa</div>
  </div>

  <div class="stats-bar">
    <span><strong>Tuntas (&ge;${escapeHtml(config.kktp)}):</strong> ${escapeHtml(tuntasCount)} Siswa</span>
    <span><strong>Perlu Bimbingan:</strong> ${escapeHtml(remidiCount)} Siswa</span>
    <span><strong>Belum Lengkap:</strong> ${escapeHtml(incompleteCount)} Siswa</span>
    <span><strong>Rata-rata Kelas:</strong> ${escapeHtml(avgStr)}</span>
  </div>

  <table>
    <thead>
      <tr>
        <th style="width:24px;">No</th>
        <th style="width:68px;">NISN/NIS</th>
        <th style="width:130px;">Nama Siswa</th>
        ${tpHeadersHtml}
        <th style="width:38px;">Rerata TP</th>
        <th style="width:32px;">SAS</th>
        <th style="width:38px;">NA</th>
        <th style="width:72px;">Predikat</th>
        <th>Deskripsi Capaian</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>

  <div class="sign-row">
    <div class="sign-col">
      <div>Mengetahui,</div>
      <div>Kepala Madrasah</div>
      <div style="height:44px;"></div>
      <div style="border-top:1px solid #475569;padding-top:2px;">NIP. .......................................</div>
    </div>
    <div class="sign-col">
      <div>Lombok Timur, ${escapeHtml(todayStr)}</div>
      <div>Guru Mata Pelajaran</div>
      <div style="height:44px;"></div>
      <div style="font-weight:700;text-decoration:underline;">${escapeHtml(meta.teacherName)}</div>
      ${meta.teacherNip ? `<div>NIP. ${escapeHtml(meta.teacherNip)}</div>` : ""}
    </div>
  </div>
</body>
</html>`;

  return renderHtmlToPdfBuffer(html, {
    format: "A4",
    landscape: isLandscape,
    margin: { top: "12mm", bottom: "15mm", left: "10mm", right: "10mm" },
  });
}
