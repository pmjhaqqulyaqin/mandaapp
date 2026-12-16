import ExcelJS from "exceljs";
import {
  enumerateDatesYmd,
  formatYmd,
  getDayOfWeekYmd,
  parseYmd,
  type CanonicalAttendanceStatus,
  type ReconciledRecapRow,
} from "./recapEngine";
import { formatTanggalIndo, sanitizeFilename } from "../../utils/exportHelpers";

const SHORT_DAY_ID = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: "FFD1D5DB" } },
  bottom: { style: "thin", color: { argb: "FFD1D5DB" } },
  left: { style: "thin", color: { argb: "FFD1D5DB" } },
  right: { style: "thin", color: { argb: "FFD1D5DB" } },
};

const HEADER_FILL: ExcelJS.Fill = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FF065F46" },
};

const TOTAL_FILL: ExcelJS.Fill = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FFECFDF5" },
};

const ZEBRA_FILL: ExcelJS.Fill = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FFF8FAF9" },
};

function makeUniqueSheetName(raw: string, used: Set<string>): string {
  const cleaned = (raw || "Kelas")
    .replace(/[\\/*?:\[\]]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const base = cleaned.slice(0, 31) || "Kelas";
  if (!used.has(base.toLowerCase())) {
    used.add(base.toLowerCase());
    return base;
  }
  let idx = 2;
  while (idx < 100) {
    const suffix = `_${idx}`;
    const cand = `${base.slice(0, 31 - suffix.length)}${suffix}`;
    if (!used.has(cand.toLowerCase())) {
      used.add(cand.toLowerCase());
      return cand;
    }
    idx++;
  }
  return `Sheet_${Date.now().toString().slice(-4)}`;
}

function statusToInitial(st?: string | null): string {
  switch (st) {
    case "Hadir":
    case "Pulang":
      return "H";
    case "Terlambat":
      return "T";
    case "Sakit":
      return "S";
    case "Izin":
      return "I";
    case "Alpa":
      return "A";
    case "Bolos":
      return "B";
    default:
      return "-";
  }
}

function statusInitialColor(init: string): { font: string; fill?: string } {
  switch (init) {
    case "H":
      return { font: "FF065F46", fill: "FFD1FAE5" };
    case "T":
      return { font: "FFB45309", fill: "FFFEF3C7" };
    case "S":
      return { font: "FF7E22CE", fill: "FFF3E8FF" };
    case "I":
      return { font: "FF1D4ED8", fill: "FFDBEAFE" };
    case "A":
      return { font: "FFB91C1C", fill: "FFFEE2E2" };
    case "B":
      return { font: "FFBE123C", fill: "FFFFE4E6" };
    default:
      return { font: "FF9CA3AF" };
  }
}

export function buildRecapLengkapFilename(params: {
  className: string;
  classId?: string;
  periodLabel: string;
}): string {
  const suffix = sanitizeFilename(
    !params.classId || params.classId === "all" ? "Semua_Kelas" : params.className || "Kelas",
    "Kelas"
  );
  const period = sanitizeFilename(params.periodLabel, "Rekap");
  return `Rekap_Presensi_${suffix}_${period}.xlsx`;
}

interface StudentAgg {
  studentId: string;
  nis: string;
  nama: string;
  kelas: string;
  dates: Record<string, CanonicalAttendanceStatus>;
  stats: { H: number; T: number; S: number; I: number; A: number; B: number };
}

export async function buildRecapLengkapExcelBuffer(params: {
  schoolName: string;
  classId?: string;
  className: string;
  rangeStart: string;
  rangeEnd: string;
  mode: "monthly" | "range";
  month?: number;
  year?: number;
  rows: ReconciledRecapRow[];
  holidayDates: string[];
}): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "MandaApp - MAN 2 Lombok Timur";
  wb.created = new Date();

  const dateKeys =
    params.mode === "monthly" && params.year && params.month
      ? enumerateDatesYmd(
          formatYmd(params.year, params.month, 1),
          formatYmd(
            params.year,
            params.month,
            new Date(Date.UTC(params.year, params.month, 0)).getUTCDate()
          )
        )
      : enumerateDatesYmd(params.rangeStart, params.rangeEnd);

  const studentMap = new Map<string, StudentAgg>();
  for (const r of params.rows) {
    if (!studentMap.has(r.studentId)) {
      studentMap.set(r.studentId, {
        studentId: r.studentId,
        nis: r.nis || "-",
        nama: r.nama || "-",
        kelas: r.kelas || "Tanpa Kelas",
        dates: {},
        stats: { H: 0, T: 0, S: 0, I: 0, A: 0, B: 0 },
      });
    }
    if (!r.date || !r.status) continue;
    const s = studentMap.get(r.studentId)!;
    s.dates[r.date] = r.status;
    const init = statusToInitial(r.status);
    if (init === "H") s.stats.H++;
    else if (init === "T") s.stats.T++;
    else if (init === "S") s.stats.S++;
    else if (init === "I") s.stats.I++;
    else if (init === "A") s.stats.A++;
    else if (init === "B") s.stats.B++;
  }

  const allStudents = Array.from(studentMap.values()).sort((a, b) =>
    a.nama.localeCompare(b.nama, "id")
  );
  const holidaySet = new Set(params.holidayDates || []);
  const usedNames = new Set<string>();

  const populateSheet = (
    ws: ExcelJS.Worksheet,
    sheetClassLabel: string,
    students: StudentAgg[]
  ) => {
    const totalCols = 3 + dateKeys.length + 6;
    ws.views = [{ state: "frozen", xSplit: 3, ySplit: 6 }];
    ws.pageSetup = {
      paperSize: 9,
      orientation: "landscape",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      printTitlesRow: "6:6",
    };

    ws.getColumn(1).width = 5;
    ws.getColumn(2).width = 14;
    ws.getColumn(3).width = 27;
    for (let i = 0; i < dateKeys.length; i++) {
      ws.getColumn(4 + i).width = 4.2;
    }
    for (let i = 0; i < 6; i++) {
      ws.getColumn(4 + dateKeys.length + i).width = 5;
    }

    ws.mergeCells(1, 1, 1, totalCols);
    ws.getCell(1, 1).value = (params.schoolName || "MAN 2 LOMBOK TIMUR").toUpperCase();
    ws.getCell(1, 1).font = { name: "Arial", size: 13, bold: true };
    ws.getCell(1, 1).alignment = { horizontal: "center", vertical: "middle" };
    ws.getRow(1).height = 22;

    ws.mergeCells(2, 1, 2, totalCols);
    ws.getCell(2, 1).value = `REKAPITULASI PRESENSI HARIAN — ${sheetClassLabel.toUpperCase()}`;
    ws.getCell(2, 1).font = { name: "Arial", size: 11, bold: true, color: { argb: "FF065F46" } };
    ws.getCell(2, 1).alignment = { horizontal: "center", vertical: "middle" };
    ws.getRow(2).height = 20;

    ws.mergeCells(3, 1, 3, totalCols);
    ws.getCell(3, 1).value = `Periode: ${formatTanggalIndo(params.rangeStart, false)} s.d. ${formatTanggalIndo(params.rangeEnd, false)}`;
    ws.getCell(3, 1).font = { name: "Arial", size: 9.5, italic: true, color: { argb: "FF4B5563" } };
    ws.getCell(3, 1).alignment = { horizontal: "center", vertical: "middle" };
    ws.getRow(3).height = 17;

    ws.mergeCells(4, 1, 4, totalCols);
    ws.getCell(4, 1).value = "Keterangan: H = Hadir • T = Terlambat • S = Sakit • I = Izin • A = Alpa (Otomatis & Manual) • B = Bolos";
    ws.getCell(4, 1).font = { name: "Arial", size: 8.5, bold: true, color: { argb: "FF065F46" } };
    ws.getCell(4, 1).fill = TOTAL_FILL;
    ws.getCell(4, 1).alignment = { horizontal: "center", vertical: "middle" };
    ws.getCell(4, 1).border = THIN_BORDER;
    ws.getRow(4).height = 18;

    ws.getRow(5).height = 6;

    const dateHeaders = dateKeys.map((dk) => {
      const p = parseYmd(dk);
      const dow = getDayOfWeekYmd(dk);
      return `${p ? p.day : dk}\n${SHORT_DAY_ID[dow] || ""}`;
    });
    const headers = ["No", "NIS", "Nama Siswa", ...dateHeaders, "H", "T", "S", "I", "A", "B"];
    const headerRow = ws.getRow(6);
    headerRow.height = 28;
    headers.forEach((h, idx) => {
      const c = headerRow.getCell(idx + 1);
      c.value = h;
      c.font = { name: "Arial", size: 8.5, bold: true, color: { argb: "FFFFFFFF" } };
      c.fill = HEADER_FILL;
      c.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
      c.border = THIN_BORDER;
    });

    students.forEach((stu, idx) => {
      const row = ws.getRow(7 + idx);
      row.height = 20;
      const isEven = idx % 2 === 1;

      const c1 = row.getCell(1);
      c1.value = idx + 1;
      c1.alignment = { horizontal: "center", vertical: "middle" };
      c1.font = { name: "Arial", size: 9 };
      c1.border = THIN_BORDER;
      if (isEven) c1.fill = ZEBRA_FILL;

      const c2 = row.getCell(2);
      c2.value = stu.nis;
      c2.alignment = { horizontal: "center", vertical: "middle" };
      c2.font = { name: "Arial", size: 9 };
      c2.border = THIN_BORDER;
      if (isEven) c2.fill = ZEBRA_FILL;

      const c3 = row.getCell(3);
      c3.value = stu.nama;
      c3.alignment = { horizontal: "left", vertical: "middle" };
      c3.font = { name: "Arial", size: 9, bold: true };
      c3.border = THIN_BORDER;
      if (isEven) c3.fill = ZEBRA_FILL;

      dateKeys.forEach((dk, dIdx) => {
        const init = statusToInitial(stu.dates[dk]);
        const cell = row.getCell(4 + dIdx);
        const isHol = holidaySet.has(dk);
        cell.value = init !== "-" ? init : "";
        cell.alignment = { horizontal: "center", vertical: "middle" };
        const tone = statusInitialColor(init);
        cell.font = { name: "Arial", size: 8.5, bold: init !== "-", color: { argb: tone.font } };
        if (tone.fill) {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: tone.fill } };
        } else if (isHol) {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF3F4F6" } };
        } else if (isEven) {
          cell.fill = ZEBRA_FILL;
        }
        cell.border = THIN_BORDER;
      });

      const statVals = [stu.stats.H, stu.stats.T, stu.stats.S, stu.stats.I, stu.stats.A, stu.stats.B];
      const statColors = ["FF065F46", "FFB45309", "FF7E22CE", "FF1D4ED8", "FFB91C1C", "FFBE123C"];
      statVals.forEach((v, sIdx) => {
        const cell = row.getCell(4 + dateKeys.length + sIdx);
        cell.value = v;
        cell.alignment = { horizontal: "center", vertical: "middle" };
        cell.font = { name: "Arial", size: 9, bold: true, color: { argb: statColors[sIdx] } };
        cell.fill = TOTAL_FILL;
        cell.border = THIN_BORDER;
      });
    });
  };

  if (!params.classId || params.classId === "all") {
    const classGroups = new Map<string, StudentAgg[]>();
    for (const s of allStudents) {
      if (!classGroups.has(s.kelas)) classGroups.set(s.kelas, []);
      classGroups.get(s.kelas)!.push(s);
    }
    const sorted = Array.from(classGroups.entries()).sort((a, b) => a[0].localeCompare(b[0], "id"));

    const sumWs = wb.addWorksheet(makeUniqueSheetName("Ringkasan", usedNames));
    sumWs.getColumn(1).width = 6;
    sumWs.getColumn(2).width = 22;
    sumWs.getColumn(3).width = 14;
    for (let c = 4; c <= 9; c++) sumWs.getColumn(c).width = 12;

    sumWs.mergeCells(1, 1, 1, 9);
    sumWs.getCell(1, 1).value = (params.schoolName || "MAN 2 LOMBOK TIMUR").toUpperCase();
    sumWs.getCell(1, 1).font = { name: "Arial", size: 13, bold: true };
    sumWs.getCell(1, 1).alignment = { horizontal: "center", vertical: "middle" };
    sumWs.getRow(1).height = 22;

    sumWs.mergeCells(2, 1, 2, 9);
    sumWs.getCell(2, 1).value = `RINGKASAN PRESENSI SEMUA KELAS (${formatTanggalIndo(params.rangeStart, false)} s.d. ${formatTanggalIndo(params.rangeEnd, false)})`;
    sumWs.getCell(2, 1).font = { name: "Arial", size: 10.5, bold: true, color: { argb: "FF065F46" } };
    sumWs.getCell(2, 1).alignment = { horizontal: "center", vertical: "middle" };
    sumWs.getRow(2).height = 20;

    const sHeaders = ["No", "Kelas", "Jumlah Siswa", "Hadir", "Terlambat", "Sakit", "Izin", "Alpa", "Bolos"];
    const hRow = sumWs.getRow(4);
    hRow.height = 24;
    sHeaders.forEach((h, idx) => {
      const c = hRow.getCell(idx + 1);
      c.value = h;
      c.font = { name: "Arial", size: 9.5, bold: true, color: { argb: "FFFFFFFF" } };
      c.fill = HEADER_FILL;
      c.alignment = { horizontal: "center", vertical: "middle" };
      c.border = THIN_BORDER;
    });

    const grand = { students: 0, H: 0, T: 0, S: 0, I: 0, A: 0, B: 0 };
    sorted.forEach(([kelas, list], idx) => {
      const tot = list.reduce(
        (acc, x) => ({
          H: acc.H + x.stats.H,
          T: acc.T + x.stats.T,
          S: acc.S + x.stats.S,
          I: acc.I + x.stats.I,
          A: acc.A + x.stats.A,
          B: acc.B + x.stats.B,
        }),
        { H: 0, T: 0, S: 0, I: 0, A: 0, B: 0 }
      );
      grand.students += list.length;
      grand.H += tot.H;
      grand.T += tot.T;
      grand.S += tot.S;
      grand.I += tot.I;
      grand.A += tot.A;
      grand.B += tot.B;

      const row = sumWs.getRow(5 + idx);
      row.height = 20;
      [idx + 1, kelas, list.length, tot.H, tot.T, tot.S, tot.I, tot.A, tot.B].forEach((val, cIdx) => {
        const cell = row.getCell(cIdx + 1);
        cell.value = val;
        cell.font = { name: "Arial", size: 9.5, bold: cIdx === 1 };
        cell.alignment = { horizontal: cIdx === 1 ? "left" : "center", vertical: "middle" };
        cell.border = THIN_BORDER;
      });
    });

    const gRow = sumWs.getRow(5 + sorted.length);
    gRow.height = 22;
    ["", "TOTAL", grand.students, grand.H, grand.T, grand.S, grand.I, grand.A, grand.B].forEach((val, cIdx) => {
      const cell = gRow.getCell(cIdx + 1);
      cell.value = val;
      cell.font = { name: "Arial", size: 9.5, bold: true, color: { argb: "FF065F46" } };
      cell.fill = TOTAL_FILL;
      cell.alignment = { horizontal: cIdx === 1 ? "left" : "center", vertical: "middle" };
      cell.border = THIN_BORDER;
    });

    for (const [kelas, list] of sorted) {
      const ws = wb.addWorksheet(makeUniqueSheetName(kelas, usedNames));
      populateSheet(ws, kelas, list);
    }
  } else {
    const ws = wb.addWorksheet(makeUniqueSheetName(params.className || "Kelas", usedNames));
    populateSheet(ws, params.className || "Kelas", allStudents);
  }

  const out = await wb.xlsx.writeBuffer();
  return Buffer.from(out as ArrayBuffer);
}

export async function buildBelumAbsenExcelBuffer(data: {
  date: string;
  totalStudents: number;
  totalHadir: number;
  totalBelumAbsen: number;
  classSummary: {
    className: string;
    totalStudents: number;
    hadirCount: number;
    belumAbsenCount: number;
    absentStudents: { fullName: string; nis: string; className: string }[];
  }[];
}): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "MandaApp - MAN 2 Lombok Timur";
  wb.created = new Date();

  const usedNames = new Set<string>();
  const dateText = formatTanggalIndo(data.date, true);

  const sumWs = wb.addWorksheet(makeUniqueSheetName("Ringkasan", usedNames));
  sumWs.getColumn(1).width = 6;
  sumWs.getColumn(2).width = 22;
  sumWs.getColumn(3).width = 14;
  sumWs.getColumn(4).width = 14;
  sumWs.getColumn(5).width = 18;
  sumWs.getColumn(6).width = 20;

  sumWs.mergeCells(1, 1, 1, 6);
  sumWs.getCell(1, 1).value = "LAPORAN SISWA BELUM ABSEN / ALPA HARI INI";
  sumWs.getCell(1, 1).font = { name: "Arial", size: 12, bold: true, color: { argb: "FF065F46" } };
  sumWs.getCell(1, 1).alignment = { horizontal: "center", vertical: "middle" };
  sumWs.getRow(1).height = 22;

  sumWs.mergeCells(2, 1, 2, 6);
  sumWs.getCell(2, 1).value = `Tanggal: ${dateText}`;
  sumWs.getCell(2, 1).font = { name: "Arial", size: 10, italic: true };
  sumWs.getCell(2, 1).alignment = { horizontal: "center", vertical: "middle" };
  sumWs.getRow(2).height = 18;

  const sumHeaders = ["No", "Kelas", "Jumlah Siswa", "Sudah Absen", "Belum Absen", "Persentase Hadir"];
  const hRow = sumWs.getRow(4);
  hRow.height = 24;
  sumHeaders.forEach((h, idx) => {
    const c = hRow.getCell(idx + 1);
    c.value = h;
    c.font = { name: "Arial", size: 9.5, bold: true, color: { argb: "FFFFFFFF" } };
    c.fill = HEADER_FILL;
    c.alignment = { horizontal: "center", vertical: "middle" };
    c.border = THIN_BORDER;
  });

  data.classSummary.forEach((cls, idx) => {
    const pct = cls.totalStudents > 0 ? `${((cls.hadirCount / cls.totalStudents) * 100).toFixed(1)}%` : "0%";
    const row = sumWs.getRow(5 + idx);
    row.height = 20;
    [idx + 1, cls.className, cls.totalStudents, cls.hadirCount, cls.belumAbsenCount, pct].forEach((val, cIdx) => {
      const c = row.getCell(cIdx + 1);
      c.value = val;
      c.font = {
        name: "Arial",
        size: 9.5,
        bold: cIdx === 1 || (cIdx === 4 && Number(val) > 0),
        color: cIdx === 4 && Number(val) > 0 ? { argb: "FFB91C1C" } : { argb: "FF1F2937" },
      };
      c.alignment = { horizontal: cIdx === 1 ? "left" : "center", vertical: "middle" };
      c.border = THIN_BORDER;
    });
  });

  const totRow = sumWs.getRow(5 + data.classSummary.length);
  totRow.height = 22;
  const totalPct = data.totalStudents > 0 ? `${((data.totalHadir / data.totalStudents) * 100).toFixed(1)}%` : "0%";
  ["", "TOTAL", data.totalStudents, data.totalHadir, data.totalBelumAbsen, totalPct].forEach((val, cIdx) => {
    const c = totRow.getCell(cIdx + 1);
    c.value = val;
    c.font = { name: "Arial", size: 9.5, bold: true, color: { argb: "FF065F46" } };
    c.fill = TOTAL_FILL;
    c.alignment = { horizontal: cIdx === 1 ? "left" : "center", vertical: "middle" };
    c.border = THIN_BORDER;
  });

  const classesWithAbsent = data.classSummary.filter((c) => c.belumAbsenCount > 0);
  classesWithAbsent.forEach((cls) => {
    const ws = wb.addWorksheet(makeUniqueSheetName(cls.className, usedNames));
    ws.getColumn(1).width = 6;
    ws.getColumn(2).width = 16;
    ws.getColumn(3).width = 34;

    ws.mergeCells(1, 1, 1, 3);
    ws.getCell(1, 1).value = `Siswa Belum Absen — ${cls.className}`;
    ws.getCell(1, 1).font = { name: "Arial", size: 12, bold: true, color: { argb: "FF065F46" } };
    ws.getCell(1, 1).alignment = { horizontal: "center", vertical: "middle" };
    ws.getRow(1).height = 22;

    ws.mergeCells(2, 1, 2, 3);
    ws.getCell(2, 1).value = `Tanggal: ${dateText} | Belum absen: ${cls.belumAbsenCount} dari ${cls.totalStudents}`;
    ws.getCell(2, 1).font = { name: "Arial", size: 9.5, italic: true };
    ws.getCell(2, 1).alignment = { horizontal: "center", vertical: "middle" };
    ws.getRow(2).height = 18;

    const hr = ws.getRow(4);
    hr.height = 22;
    ["No", "NIS", "Nama Siswa"].forEach((h, idx) => {
      const c = hr.getCell(idx + 1);
      c.value = h;
      c.font = { name: "Arial", size: 9.5, bold: true, color: { argb: "FFFFFFFF" } };
      c.fill = HEADER_FILL;
      c.alignment = { horizontal: "center", vertical: "middle" };
      c.border = THIN_BORDER;
    });

    cls.absentStudents.forEach((stu, idx) => {
      const r = ws.getRow(5 + idx);
      r.height = 20;
      [idx + 1, stu.nis, stu.fullName].forEach((val, cIdx) => {
        const c = r.getCell(cIdx + 1);
        c.value = val;
        c.font = { name: "Arial", size: 9.5 };
        c.alignment = { horizontal: cIdx === 2 ? "left" : "center", vertical: "middle" };
        c.border = THIN_BORDER;
      });
    });
  });

  const out = await wb.xlsx.writeBuffer();
  return Buffer.from(out as ArrayBuffer);
}
