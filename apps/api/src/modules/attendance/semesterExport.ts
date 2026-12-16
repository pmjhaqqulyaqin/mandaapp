import ExcelJS from "exceljs";
import {
  emptyCounter,
  type SemesterMonthDef,
  type SemesterStudentRow,
  type StatusCounter,
} from "./recapEngine";
import { formatTanggalIndo, sanitizeFilename } from "../../utils/exportHelpers";

export interface SemesterRecapPayload {
  meta: {
    schoolName: string;
    academicYearId: string;
    tahunAjaran: string;
    semester: "ganjil" | "genap";
    semesterLabel: "Ganjil" | "Genap";
    classId: string;
    className: string;
    effectiveStart: string;
    effectiveEnd: string;
    effectiveDaysCount: number;
    autoAlpaEligibleDaysCount: number;
    workingDaysMode: "mon_sat" | "mon_fri";
    todayWita: string;
    checkOutTime: string;
    generatedAt: string;
  };
  months: SemesterMonthDef[];
  students: SemesterStudentRow[];
}

const STATUS_KEYS: Array<keyof StatusCounter> = ["H", "T", "S", "I", "A", "B"];

const STATUS_FONT_COLORS: Record<keyof StatusCounter, string> = {
  H: "FF065F46",
  T: "FFB45309",
  S: "FF7E22CE",
  I: "FF1D4ED8",
  A: "FFDC2626",
  B: "FFBE123C",
};

function colIndexToLetter(colNum: number): string {
  let n = colNum;
  let out = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

function sumCounters(a: StatusCounter, b: StatusCounter): StatusCounter {
  return {
    H: a.H + b.H,
    T: a.T + b.T,
    S: a.S + b.S,
    I: a.I + b.I,
    A: a.A + b.A,
    B: a.B + b.B,
  };
}

function makeUniqueSheetName(raw: string, usedNames: Set<string>): string {
  const cleaned = (raw || "Kelas")
    .replace(/[\\/*?:\[\]]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const base = cleaned.slice(0, 31) || "Kelas";
  if (!usedNames.has(base.toLowerCase())) {
    usedNames.add(base.toLowerCase());
    return base;
  }
  let idx = 2;
  while (idx < 100) {
    const suffix = `_${idx}`;
    const candidate = `${base.slice(0, 31 - suffix.length)}${suffix}`;
    if (!usedNames.has(candidate.toLowerCase())) {
      usedNames.add(candidate.toLowerCase());
      return candidate;
    }
    idx++;
  }
  return `Kelas_${Date.now().toString().slice(-4)}`;
}

export function buildSemesterAttendanceFilename(meta: SemesterRecapPayload["meta"]): string {
  const ayPart = sanitizeFilename((meta.tahunAjaran || "-").replace(/\//g, "-"), "TA");
  const semPart = sanitizeFilename(meta.semesterLabel || "Ganjil", "Ganjil");
  const clsPart = sanitizeFilename(
    meta.classId === "all" ? "Semua_Kelas" : meta.className || "Kelas",
    "Kelas"
  );
  return `Rekap_Kehadiran_Semester_${semPart}_${ayPart}_${clsPart}.xlsx`;
}

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: "FFD1D5DB" } },
  bottom: { style: "thin", color: { argb: "FFD1D5DB" } },
  left: { style: "thin", color: { argb: "FFD1D5DB" } },
  right: { style: "thin", color: { argb: "FFD1D5DB" } },
};

const HEADER_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: "FF022C22" } },
  bottom: { style: "thin", color: { argb: "FF022C22" } },
  left: { style: "thin", color: { argb: "FF022C22" } },
  right: { style: "thin", color: { argb: "FF022C22" } },
};

const MONTH_HEADER_FILL: ExcelJS.Fill = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FF065F46" },
};

const SUBHEADER_FILL: ExcelJS.Fill = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FF0B5D1E" },
};

const TOTAL_HEADER_FILL: ExcelJS.Fill = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FF047857" },
};

const TOTAL_SUBHEADER_FILL: ExcelJS.Fill = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FF065F46" },
};

const TOTAL_CELL_FILL: ExcelJS.Fill = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FFECFDF5" },
};

const ZEBRA_FILL: ExcelJS.Fill = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FFF8FAF9" },
};

function makeBlockBorder(
  isBlockLeft: boolean,
  isBlockRight: boolean,
  isHeader = false
): Partial<ExcelJS.Borders> {
  const thinColor = isHeader ? "FF022C22" : "FFD1D5DB";
  const sepColor = isHeader ? "FF022C22" : "FF6B7280";
  return {
    top: { style: "thin", color: { argb: thinColor } },
    bottom: { style: "thin", color: { argb: thinColor } },
    left: { style: isBlockLeft ? "medium" : "thin", color: { argb: isBlockLeft ? sepColor : thinColor } },
    right: { style: isBlockRight ? "medium" : "thin", color: { argb: isBlockRight ? sepColor : thinColor } },
  };
}

function populateClassSheet(
  ws: ExcelJS.Worksheet,
  classLabel: string,
  meta: SemesterRecapPayload["meta"],
  months: SemesterMonthDef[],
  students: SemesterStudentRow[]
) {
  const subsPerBlock = STATUS_KEYS.length; // 6: H, T, S, I, A, B
  const totalBaseCol = 4 + months.length * subsPerBlock; // 40 (AN)
  const totalCols = totalBaseCol + subsPerBlock - 1; // 45 (AS)

  ws.views = [{ state: "frozen", xSplit: 3, ySplit: 8 }];
  ws.pageSetup = {
    paperSize: 9, // A4
    orientation: "landscape",
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    printTitlesRow: "7:8",
    margins: {
      left: 0.3,
      right: 0.3,
      top: 0.4,
      bottom: 0.4,
      header: 0.2,
      footer: 0.2,
    },
  };

  // Column widths
  ws.getColumn(1).width = 5; // No
  ws.getColumn(2).width = 14; // NIS
  ws.getColumn(3).width = 27; // Nama Siswa
  for (let c = 4; c <= totalCols; c++) {
    ws.getColumn(c).width = 4.2;
  }

  // Row 1: Madrasah Name
  ws.mergeCells(1, 1, 1, totalCols);
  const r1 = ws.getCell(1, 1);
  r1.value = (meta.schoolName || "MAN 2 LOMBOK TIMUR").toUpperCase();
  r1.font = { name: "Arial", size: 13, bold: true, color: { argb: "FF0F1F18" } };
  r1.alignment = { horizontal: "center", vertical: "middle" };
  ws.getRow(1).height = 22;

  // Row 2: Title
  ws.mergeCells(2, 1, 2, totalCols);
  const r2 = ws.getCell(2, 1);
  r2.value = "REKAPITULASI KEHADIRAN SISWA SATU SEMESTER";
  r2.font = { name: "Arial", size: 11, bold: true, color: { argb: "FF065F46" } };
  r2.alignment = { horizontal: "center", vertical: "middle" };
  ws.getRow(2).height = 20;

  // Row 3: Class, Academic Year, Semester
  ws.mergeCells(3, 1, 3, totalCols);
  const r3 = ws.getCell(3, 1);
  r3.value = `Kelas: ${classLabel}   |   Tahun Ajaran: ${meta.tahunAjaran}   |   Semester: ${meta.semesterLabel}`;
  r3.font = { name: "Arial", size: 10, bold: true, color: { argb: "FF1F2937" } };
  r3.alignment = { horizontal: "center", vertical: "middle" };
  ws.getRow(3).height = 18;

  // Row 4: Period & Print Info
  ws.mergeCells(4, 1, 4, totalCols);
  const r4 = ws.getCell(4, 1);
  const periodRange = `${formatTanggalIndo(meta.effectiveStart, false)} s.d. ${formatTanggalIndo(meta.effectiveEnd, false)}`;
  const printDate = formatTanggalIndo(meta.todayWita, true);
  r4.value = `Periode Semester: ${periodRange}   |   Hari Efektif KBM: ${meta.effectiveDaysCount} hari   |   Dicetak: ${printDate}`;
  r4.font = { name: "Arial", size: 9, italic: true, color: { argb: "FF4B5563" } };
  r4.alignment = { horizontal: "center", vertical: "middle" };
  ws.getRow(4).height = 17;

  // Row 5: Legend Banner
  ws.mergeCells(5, 1, 5, totalCols);
  const r5 = ws.getCell(5, 1);
  r5.value = "Keterangan Status:   H = Hadir   •   T = Terlambat   •   S = Sakit   •   I = Izin   •   A = Alpa (Otomatis & Manual)   •   B = Bolos";
  r5.font = { name: "Arial", size: 8.5, bold: true, color: { argb: "FF065F46" } };
  r5.fill = TOTAL_CELL_FILL;
  r5.alignment = { horizontal: "center", vertical: "middle" };
  r5.border = THIN_BORDER;
  ws.getRow(5).height = 18;

  // Row 6: Spacer
  ws.getRow(6).height = 7;

  // Row 7 & Row 8: Multi-level Header
  const headerRowTop = ws.getRow(7);
  const headerRowSub = ws.getRow(8);
  headerRowTop.height = 30;
  headerRowSub.height = 20;

  // Identity columns (No, NIS, Nama Siswa) merged vertically Row 7:8
  const identityHeaders = ["No", "NIS", "Nama Siswa"];
  identityHeaders.forEach((label, idx) => {
    const col = idx + 1;
    ws.mergeCells(7, col, 8, col);
    const topCell = headerRowTop.getCell(col);
    const subCell = headerRowSub.getCell(col);
    topCell.value = label;
    topCell.font = { name: "Arial", size: 9.5, bold: true, color: { argb: "FFFFFFFF" } };
    topCell.fill = MONTH_HEADER_FILL;
    topCell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    topCell.border = HEADER_BORDER;
    subCell.fill = MONTH_HEADER_FILL;
    subCell.border = HEADER_BORDER;
  });

  // Monthly header blocks (Row 7 = "Juli\n2026", Row 8 = H | T | S | I | A | B)
  months.forEach((m, mIdx) => {
    const startCol = 4 + mIdx * subsPerBlock;
    const endCol = startCol + subsPerBlock - 1;
    ws.mergeCells(7, startCol, 7, endCol);

    const monthTitleCell = headerRowTop.getCell(startCol);
    monthTitleCell.value = `${m.label}\n${m.year}`;

    for (let sIdx = 0; sIdx < subsPerBlock; sIdx++) {
      const col = startCol + sIdx;
      const isLeft = sIdx === 0;
      const isRight = sIdx === subsPerBlock - 1;

      const topC = headerRowTop.getCell(col);
      topC.font = { name: "Arial", size: 9.5, bold: true, color: { argb: "FFFFFFFF" } };
      topC.fill = MONTH_HEADER_FILL;
      topC.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
      topC.border = makeBlockBorder(isLeft, isRight, true);

      const subC = headerRowSub.getCell(col);
      subC.value = STATUS_KEYS[sIdx];
      subC.font = { name: "Arial", size: 9, bold: true, color: { argb: "FFFFFFFF" } };
      subC.fill = SUBHEADER_FILL;
      subC.alignment = { horizontal: "center", vertical: "middle" };
      subC.border = makeBlockBorder(isLeft, isRight, true);
    }
  });

  // TOTAL SEMESTER header block (Row 7 = "TOTAL\nSEMESTER", Row 8 = H | T | S | I | A | B)
  ws.mergeCells(7, totalBaseCol, 7, totalCols);
  headerRowTop.getCell(totalBaseCol).value = "TOTAL\nSEMESTER";
  for (let sIdx = 0; sIdx < subsPerBlock; sIdx++) {
    const col = totalBaseCol + sIdx;
    const isLeft = sIdx === 0;
    const isRight = sIdx === subsPerBlock - 1;

    const topC = headerRowTop.getCell(col);
    topC.font = { name: "Arial", size: 9.5, bold: true, color: { argb: "FFFFFFFF" } };
    topC.fill = TOTAL_HEADER_FILL;
    topC.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    topC.border = makeBlockBorder(isLeft, isRight, true);

    const subC = headerRowSub.getCell(col);
    subC.value = STATUS_KEYS[sIdx];
    subC.font = { name: "Arial", size: 9, bold: true, color: { argb: "FFFFFFFF" } };
    subC.fill = TOTAL_SUBHEADER_FILL;
    subC.alignment = { horizontal: "center", vertical: "middle" };
    subC.border = makeBlockBorder(isLeft, isRight, true);
  }

  const firstDataRow = 9;

  if (students.length === 0) {
    const emptyRow = ws.getRow(firstDataRow);
    emptyRow.height = 28;
    ws.mergeCells(firstDataRow, 1, firstDataRow, totalCols);
    const cell = ws.getCell(firstDataRow, 1);
    cell.value = "Tidak ada siswa terdaftar pada kelas dan periode semester ini.";
    cell.font = { name: "Arial", size: 10, italic: true, color: { argb: "FF6B7280" } };
    cell.alignment = { horizontal: "center", vertical: "middle" };
    cell.border = THIN_BORDER;
    return;
  }

  const monthGrandTotals: Record<string, StatusCounter> = {};
  for (const m of months) {
    monthGrandTotals[m.key] = emptyCounter();
  }
  let semesterGrandTotal = emptyCounter();

  students.forEach((stu, idx) => {
    const rowNum = firstDataRow + idx;
    const row = ws.getRow(rowNum);
    row.height = 21;
    const isEven = idx % 2 === 1;

    const noCell = row.getCell(1);
    noCell.value = idx + 1;
    noCell.font = { name: "Arial", size: 9, color: { argb: "FF1F2937" } };
    noCell.alignment = { horizontal: "center", vertical: "middle" };
    noCell.border = THIN_BORDER;
    if (isEven) noCell.fill = ZEBRA_FILL;

    const nisCell = row.getCell(2);
    nisCell.value = String(stu.nis || "-");
    nisCell.font = { name: "Arial", size: 9, color: { argb: "FF374151" } };
    nisCell.alignment = { horizontal: "center", vertical: "middle" };
    nisCell.border = THIN_BORDER;
    if (isEven) nisCell.fill = ZEBRA_FILL;

    const nameCell = row.getCell(3);
    nameCell.value = stu.nama || "-";
    nameCell.font = { name: "Arial", size: 9, bold: true, color: { argb: "FF111827" } };
    nameCell.alignment = { horizontal: "left", vertical: "middle", wrapText: true };
    nameCell.border = THIN_BORDER;
    if (isEven) nameCell.fill = ZEBRA_FILL;

    months.forEach((m, mIdx) => {
      const mStats = stu.monthly[m.key] || emptyCounter();
      monthGrandTotals[m.key] = sumCounters(monthGrandTotals[m.key], mStats);
      const startCol = 4 + mIdx * subsPerBlock;

      STATUS_KEYS.forEach((key, sIdx) => {
        const col = startCol + sIdx;
        const val = mStats[key];
        const cell = row.getCell(col);
        // Blank when 0 per user preference
        cell.value = val > 0 ? val : null;
        cell.font = {
          name: "Arial",
          size: 9,
          bold: key === "A" || key === "B" ? val > 0 : false,
          color: { argb: STATUS_FONT_COLORS[key] },
        };
        cell.alignment = { horizontal: "center", vertical: "middle" };
        cell.border = makeBlockBorder(sIdx === 0, sIdx === subsPerBlock - 1, false);
        if (isEven) cell.fill = ZEBRA_FILL;
      });
    });

    semesterGrandTotal = sumCounters(semesterGrandTotal, stu.total);
    STATUS_KEYS.forEach((key, sIdx) => {
      const col = totalBaseCol + sIdx;
      const totVal = stu.total[key];
      const monthCellRefs = months.map(
        (_, mIdx) => `${colIndexToLetter(4 + mIdx * subsPerBlock + sIdx)}${rowNum}`
      );
      const cell = row.getCell(col);
      // Dynamic SUM across months with cached result; custom numFmt blanks out 0
      cell.value = {
        formula: `SUM(${monthCellRefs.join(",")})`,
        result: totVal,
      };
      cell.numFmt = "0;-0;;@";
      cell.font = {
        name: "Arial",
        size: 9,
        bold: true,
        color: { argb: STATUS_FONT_COLORS[key] },
      };
      cell.fill = TOTAL_CELL_FILL;
      cell.alignment = { horizontal: "center", vertical: "middle" };
      cell.border = makeBlockBorder(sIdx === 0, sIdx === subsPerBlock - 1, false);
    });
  });

  // Grand Total Row at Bottom
  const lastDataRow = firstDataRow + students.length - 1;
  const totalRowNum = lastDataRow + 1;
  const totalRow = ws.getRow(totalRowNum);
  totalRow.height = 24;

  ws.mergeCells(totalRowNum, 1, totalRowNum, 3);
  const labelCell = totalRow.getCell(1);
  labelCell.value = `TOTAL KELAS (${students.length} Siswa)`;
  for (let col = 1; col <= 3; col++) {
    const c = totalRow.getCell(col);
    c.font = { name: "Arial", size: 9.5, bold: true, color: { argb: "FF065F46" } };
    c.fill = TOTAL_CELL_FILL;
    c.alignment = { horizontal: "center", vertical: "middle" };
    c.border = THIN_BORDER;
  }

  months.forEach((m, mIdx) => {
    const startCol = 4 + mIdx * subsPerBlock;
    STATUS_KEYS.forEach((key, sIdx) => {
      const col = startCol + sIdx;
      const colLetter = colIndexToLetter(col);
      const cell = totalRow.getCell(col);
      cell.value = {
        formula: `SUM(${colLetter}${firstDataRow}:${colLetter}${lastDataRow})`,
        result: monthGrandTotals[m.key][key],
      };
      cell.numFmt = "0";
      cell.font = {
        name: "Arial",
        size: 9,
        bold: true,
        color: { argb: STATUS_FONT_COLORS[key] },
      };
      cell.fill = TOTAL_CELL_FILL;
      cell.alignment = { horizontal: "center", vertical: "middle" };
      cell.border = makeBlockBorder(sIdx === 0, sIdx === subsPerBlock - 1, false);
    });
  });

  STATUS_KEYS.forEach((key, sIdx) => {
    const col = totalBaseCol + sIdx;
    const colLetter = colIndexToLetter(col);
    const cell = totalRow.getCell(col);
    cell.value = {
      formula: `SUM(${colLetter}${firstDataRow}:${colLetter}${lastDataRow})`,
      result: semesterGrandTotal[key],
    };
    cell.numFmt = "0";
    cell.font = { name: "Arial", size: 9.5, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = MONTH_HEADER_FILL;
    cell.alignment = { horizontal: "center", vertical: "middle" };
    cell.border = makeBlockBorder(sIdx === 0, sIdx === subsPerBlock - 1, true);
  });
}

function populateSummarySheet(
  ws: ExcelJS.Worksheet,
  meta: SemesterRecapPayload["meta"],
  classGroups: Array<{ className: string; students: SemesterStudentRow[] }>
) {
  const totalCols = 10;
  ws.views = [{ state: "frozen", ySplit: 6 }];
  ws.pageSetup = {
    paperSize: 9,
    orientation: "landscape",
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    printTitlesRow: "6:6",
  };

  ws.getColumn(1).width = 6;
  ws.getColumn(2).width = 22;
  ws.getColumn(3).width = 14;
  ws.getColumn(4).width = 12;
  ws.getColumn(5).width = 12;
  ws.getColumn(6).width = 12;
  ws.getColumn(7).width = 12;
  ws.getColumn(8).width = 12;
  ws.getColumn(9).width = 12;
  ws.getColumn(10).width = 16;

  ws.mergeCells(1, 1, 1, totalCols);
  ws.getCell(1, 1).value = (meta.schoolName || "MAN 2 LOMBOK TIMUR").toUpperCase();
  ws.getCell(1, 1).font = { name: "Arial", size: 13, bold: true };
  ws.getCell(1, 1).alignment = { horizontal: "center", vertical: "middle" };
  ws.getRow(1).height = 22;

  ws.mergeCells(2, 1, 2, totalCols);
  ws.getCell(2, 1).value = `RINGKASAN KEHADIRAN SATU SEMESTER — ${meta.semesterLabel.toUpperCase()} (${meta.tahunAjaran})`;
  ws.getCell(2, 1).font = { name: "Arial", size: 11, bold: true, color: { argb: "FF065F46" } };
  ws.getCell(2, 1).alignment = { horizontal: "center", vertical: "middle" };
  ws.getRow(2).height = 20;

  ws.mergeCells(3, 1, 3, totalCols);
  ws.getCell(3, 1).value = `Periode: ${formatTanggalIndo(meta.effectiveStart, false)} s.d. ${formatTanggalIndo(meta.effectiveEnd, false)}  |  Hari Efektif: ${meta.effectiveDaysCount} hari`;
  ws.getCell(3, 1).font = { name: "Arial", size: 9, italic: true, color: { argb: "FF4B5563" } };
  ws.getCell(3, 1).alignment = { horizontal: "center", vertical: "middle" };
  ws.getRow(3).height = 17;

  ws.getRow(4).height = 8;
  ws.mergeCells(5, 1, 5, totalCols);
  ws.getCell(5, 1).value = "Gunakan tab sheet masing-masing kelas di bagian bawah untuk rincian per siswa per bulan.";
  ws.getCell(5, 1).font = { name: "Arial", size: 8.5, italic: true, color: { argb: "FF065F46" } };
  ws.getCell(5, 1).alignment = { horizontal: "center", vertical: "middle" };
  ws.getRow(5).height = 16;

  const headers = [
    "No",
    "Kelas",
    "Jumlah Siswa",
    "Hadir (H)",
    "Terlambat (T)",
    "Sakit (S)",
    "Izin (I)",
    "Alpa (A)",
    "Bolos (B)",
    "Total Hadir/Telat",
  ];
  const headerRow = ws.getRow(6);
  headerRow.height = 26;
  headers.forEach((h, idx) => {
    const cell = headerRow.getCell(idx + 1);
    cell.value = h;
    cell.font = { name: "Arial", size: 9.5, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = MONTH_HEADER_FILL;
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    cell.border = THIN_BORDER;
  });

  let totalSiswaAll = 0;
  let allCounters = emptyCounter();

  classGroups.forEach((grp, idx) => {
    const rowNum = 7 + idx;
    const row = ws.getRow(rowNum);
    row.height = 21;

    let clsTotal = emptyCounter();
    for (const s of grp.students) {
      clsTotal = sumCounters(clsTotal, s.total);
    }
    totalSiswaAll += grp.students.length;
    allCounters = sumCounters(allCounters, clsTotal);

    const vals: (string | number)[] = [
      idx + 1,
      grp.className,
      grp.students.length,
      clsTotal.H,
      clsTotal.T,
      clsTotal.S,
      clsTotal.I,
      clsTotal.A,
      clsTotal.B,
      clsTotal.H + clsTotal.T,
    ];
    vals.forEach((v, cIdx) => {
      const cell = row.getCell(cIdx + 1);
      cell.value = v;
      cell.font = {
        name: "Arial",
        size: 9.5,
        bold: cIdx === 1 || cIdx === 9,
        color: cIdx === 7 && Number(v) > 0 ? { argb: "FFB91C1C" } : { argb: "FF1F2937" },
      };
      cell.alignment = {
        horizontal: cIdx === 1 ? "left" : "center",
        vertical: "middle",
      };
      cell.border = THIN_BORDER;
      if (idx % 2 === 1) cell.fill = ZEBRA_FILL;
    });
  });

  const totRowNum = 7 + classGroups.length;
  const totRow = ws.getRow(totRowNum);
  totRow.height = 24;
  const totVals: (string | number)[] = [
    "",
    "TOTAL MADRASAH",
    totalSiswaAll,
    allCounters.H,
    allCounters.T,
    allCounters.S,
    allCounters.I,
    allCounters.A,
    allCounters.B,
    allCounters.H + allCounters.T,
  ];
  totVals.forEach((v, cIdx) => {
    const cell = totRow.getCell(cIdx + 1);
    cell.value = v;
    cell.font = { name: "Arial", size: 9.5, bold: true, color: { argb: "FF065F46" } };
    cell.fill = TOTAL_CELL_FILL;
    cell.alignment = { horizontal: cIdx === 1 ? "left" : "center", vertical: "middle" };
    cell.border = THIN_BORDER;
  });
}

export async function buildSemesterAttendanceExcelBuffer(
  payload: SemesterRecapPayload
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "MandaApp - MAN 2 Lombok Timur";
  wb.created = new Date();

  const usedNames = new Set<string>();

  if (payload.meta.classId === "all") {
    const grouped = new Map<string, SemesterStudentRow[]>();
    for (const s of payload.students) {
      const clsName = s.kelas || "Tanpa Kelas";
      if (!grouped.has(clsName)) grouped.set(clsName, []);
      grouped.get(clsName)!.push(s);
    }
    const sortedGroups = Array.from(grouped.entries())
      .sort((a, b) => a[0].localeCompare(b[0], "id"))
      .map(([className, students]) => ({ className, students }));

    const summaryWs = wb.addWorksheet(makeUniqueSheetName("Ringkasan", usedNames));
    populateSummarySheet(summaryWs, payload.meta, sortedGroups);

    for (const grp of sortedGroups) {
      const ws = wb.addWorksheet(makeUniqueSheetName(grp.className, usedNames));
      populateClassSheet(ws, grp.className, payload.meta, payload.months, grp.students);
    }
  } else {
    const sheetName = makeUniqueSheetName(payload.meta.className || "Rekap Semester", usedNames);
    const ws = wb.addWorksheet(sheetName);
    populateClassSheet(ws, payload.meta.className, payload.meta, payload.months, payload.students);
  }

  const out = await wb.xlsx.writeBuffer();
  return Buffer.from(out as ArrayBuffer);
}
