export type CanonicalAttendanceStatus =
  | "Hadir"
  | "Terlambat"
  | "Alpa"
  | "Sakit"
  | "Izin"
  | "Bolos";

export type AttendanceStatusSource =
  | "koreksi_wali"
  | "presensi"
  | "perizinan"
  | "auto_alpa";

export type WorkingDaysMode = "mon_sat" | "mon_fri";

export interface WitaDateTime {
  dateStr: string;
  timeStr: string;
  hhmm: string;
}

export interface HolidayEventRow {
  eventDate: string | Date | null;
  endDate?: string | Date | null;
}

export interface AcademicYearBound {
  tanggalMulai: string | Date;
  tanggalSelesai: string | Date;
}

export interface StudentBaseInfo {
  id: string;
  fullName: string | null;
  nis: string | null;
  classId: string | null;
  className: string | null;
  status: string | null;
  createdAt?: string | Date | null;
}

export interface StudentMutationInfo {
  studentId: string;
  type: string; // 'masuk' | 'keluar' | 'internal'
  effectiveDate: string | Date | null;
  status: string | null;
}

export interface RawAttendanceRow {
  studentId: string;
  date: string | Date;
  status: string;
}

export interface RawFinalHarianRow {
  studentId: string;
  tanggal: string | Date;
  statusFinal: string;
}

export interface RawPerizinanRow {
  studentId: string;
  tanggal: string | Date;
  jenisIzin: string;
  alasan: string | null;
  status: string;
}

export interface ReconciledRecapRow {
  studentId: string;
  date: string | null;
  status: CanonicalAttendanceStatus | null;
  nama: string;
  nis: string;
  kelas: string;
  classId: string | null;
  isAutoAlpa: boolean;
  source: AttendanceStatusSource | null;
}

export interface RecapCalendarMeta {
  rangeStart: string;
  rangeEnd: string;
  todayWita: string;
  nowWitaTime: string;
  checkOutTime: string;
  afterCheckOutToday: boolean;
  workingDaysMode: WorkingDaysMode;
  effectiveDates: string[];
  autoAlpaEligibleDates: string[];
  holidayDates: string[];
}

export interface StatusCounter {
  H: number;
  T: number;
  S: number;
  I: number;
  A: number;
  B: number;
}

export interface SemesterMonthDef {
  year: number;
  month: number;
  key: string; // YYYY-MM
  label: string;
}

export interface SemesterWindow {
  semester: "ganjil" | "genap";
  semesterLabel: "Ganjil" | "Genap";
  tahunAjaran: string;
  rawStart: string;
  rawEnd: string;
  effectiveStart: string;
  effectiveEnd: string;
  months: SemesterMonthDef[];
}

const VALID_CANONICAL_STATUSES = new Set<string>([
  "Hadir",
  "Terlambat",
  "Alpa",
  "Sakit",
  "Izin",
  "Bolos",
]);

const MONTH_NAMES_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

/**
 * Convert Date into WITA (Asia/Makassar, UTC+8) date and time strings.
 */
export function toWitaDateTime(date: Date = new Date()): WitaDateTime {
  const opts: Intl.DateTimeFormatOptions = {
    timeZone: "Asia/Makassar",
    hour12: false,
  };
  const dateStr = new Intl.DateTimeFormat("en-CA", {
    ...opts,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
  const timeStr = new Intl.DateTimeFormat("en-GB", {
    ...opts,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(date);
  return {
    dateStr,
    timeStr,
    hhmm: timeStr.slice(0, 5),
  };
}

/**
 * Normalize Date or ISO string into "YYYY-MM-DD" without host timezone drift.
 */
export function normalizeDateYmd(value: string | Date | null | undefined): string {
  if (!value) return "";
  if (value instanceof Date) {
    return toWitaDateTime(value).dateStr;
  }
  const str = String(value).trim();
  const match = str.match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : "";
}

export function parseYmd(ymd: string): { year: number; month: number; day: number } | null {
  const match = String(ymd || "").trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { year, month, day };
}

export function formatYmd(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/**
 * Add signed calendar days to a YYYY-MM-DD string using UTC math so browser/server TZ never shifts dates.
 */
export function addDaysYmd(ymd: string, deltaDays: number): string {
  const parsed = parseYmd(ymd);
  if (!parsed) return ymd;
  const dt = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day + deltaDays));
  return formatYmd(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

/**
 * Return 0=Sunday .. 6=Saturday for a YYYY-MM-DD date.
 */
export function getDayOfWeekYmd(ymd: string): number {
  const parsed = parseYmd(ymd);
  if (!parsed) return -1;
  return new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day)).getUTCDay();
}

export function enumerateDatesYmd(startYmd: string, endYmd: string): string[] {
  if (!startYmd || !endYmd || startYmd > endYmd) return [];
  const startParsed = parseYmd(startYmd);
  const endParsed = parseYmd(endYmd);
  if (!startParsed || !endParsed) return [];

  const out: string[] = [];
  let cursor = Date.UTC(startParsed.year, startParsed.month - 1, startParsed.day);
  const endMs = Date.UTC(endParsed.year, endParsed.month - 1, endParsed.day);
  const maxGuard = 1100; // > 3 years guard
  while (cursor <= endMs && out.length < maxGuard) {
    const dt = new Date(cursor);
    out.push(formatYmd(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate()));
    cursor += 86400000;
  }
  return out;
}

export function expandHolidayRanges(
  events: HolidayEventRow[],
  rangeStart: string,
  rangeEnd: string
): Set<string> {
  const holidays = new Set<string>();
  for (const ev of events) {
    const evStart = normalizeDateYmd(ev.eventDate);
    if (!evStart) continue;
    const evEnd = normalizeDateYmd(ev.endDate) || evStart;
    const boundedStart = evStart > rangeStart ? evStart : rangeStart;
    const boundedEnd = evEnd < rangeEnd ? evEnd : rangeEnd;
    if (boundedStart <= boundedEnd) {
      for (const d of enumerateDatesYmd(boundedStart, boundedEnd)) {
        holidays.add(d);
      }
    }
  }
  return holidays;
}

export function normalizeAttendanceStatus(
  rawStatus: string | null | undefined
): CanonicalAttendanceStatus | null {
  if (!rawStatus) return null;
  const trimmed = String(rawStatus).trim();
  if (trimmed === "Pulang") return "Hadir";
  if (VALID_CANONICAL_STATUSES.has(trimmed)) {
    return trimmed as CanonicalAttendanceStatus;
  }
  return null;
}

/**
 * Determine Sakit vs Izin when integrating full-day kbk_perizinan entries.
 */
export function inferPerizinanStatus(alasan: string | null | undefined): "Sakit" | "Izin" {
  const text = String(alasan || "");
  if (/\bsakit\b/i.test(text)) return "Sakit";
  return "Izin";
}

/**
 * Resolve each student's membership date window [start, end] inside a period.
 * - Active 'masuk' mutation sets join date.
 * - Otherwise, profile createdAt (WITA) protects newly registered mid-semester students,
 *   never excluding earlier actual attendance rows if imported backdated.
 * - Active 'keluar' mutation stops auto-Alpa starting at effectiveDate.
 */
export function resolveStudentMembershipBounds(params: {
  student: StudentBaseInfo;
  mutations: StudentMutationInfo[];
  earliestObservedDate?: string | null;
}): { start: string | null; end: string | null } {
  const activeMutations = params.mutations.filter(
    (m) => (m.status || "aktif").toLowerCase() === "aktif"
  );

  const masukDates = activeMutations
    .filter((m) => m.type === "masuk")
    .map((m) => normalizeDateYmd(m.effectiveDate))
    .filter(Boolean)
    .sort();

  const keluarDates = activeMutations
    .filter((m) => m.type === "keluar")
    .map((m) => normalizeDateYmd(m.effectiveDate))
    .filter(Boolean)
    .sort();

  let start: string | null = null;
  if (masukDates.length > 0) {
    start = masukDates[masukDates.length - 1];
  } else {
    const createdWita = normalizeDateYmd(params.student.createdAt);
    start = createdWita || null;
  }

  if (params.earliestObservedDate && (!start || params.earliestObservedDate < start)) {
    start = params.earliestObservedDate;
  }

  let end: string | null = null;
  if (keluarDates.length > 0) {
    // Exclude the exit date onward from mandatory attendance
    const exitDate = keluarDates[keluarDates.length - 1];
    end = addDaysYmd(exitDate, -1);
  }

  return { start, end };
}

export function computeCalendarInfo(params: {
  rangeStart: string;
  rangeEnd: string;
  nowWita: WitaDateTime;
  checkOutTime: string;
  workingDaysMode: WorkingDaysMode;
  holidayEvents: HolidayEventRow[];
  academicYearBounds: AcademicYearBound[];
  schoolActivityDates: Set<string>;
  enforceAcademicYearBounds?: boolean;
}): RecapCalendarMeta {
  const checkOutHHmm = (params.checkOutTime || "13:00").slice(0, 5);
  const afterCheckOutToday = params.nowWita.hhmm >= checkOutHHmm;
  const holidaySet = expandHolidayRanges(
    params.holidayEvents,
    params.rangeStart,
    params.rangeEnd
  );

  const normalizedAyBounds = params.academicYearBounds
    .map((b) => ({
      start: normalizeDateYmd(b.tanggalMulai),
      end: normalizeDateYmd(b.tanggalSelesai),
    }))
    .filter((b) => b.start && b.end);

  const shouldCheckAy =
    params.enforceAcademicYearBounds !== false && normalizedAyBounds.length > 0;

  const allDates = enumerateDatesYmd(params.rangeStart, params.rangeEnd);
  const effectiveDates: string[] = [];
  const autoAlpaEligibleDates: string[] = [];
  const holidayDates: string[] = [];

  for (const d of allDates) {
    const dow = getDayOfWeekYmd(d);
    const isWeekendOff =
      dow === 0 || (params.workingDaysMode === "mon_fri" && dow === 6);
    const isCalendarHoliday = holidaySet.has(d);
    const inAy =
      !shouldCheckAy ||
      normalizedAyBounds.some((b) => d >= b.start && d <= b.end);

    if (isWeekendOff || isCalendarHoliday) {
      holidayDates.push(d);
      continue;
    }

    if (!inAy) {
      continue;
    }

    if (d > params.nowWita.dateStr) {
      continue;
    }

    effectiveDates.push(d);

    const passedCutoff =
      d < params.nowWita.dateStr ||
      (d === params.nowWita.dateStr && afterCheckOutToday);

    // Protect school-wide holidays/emergencies/pre-launch days with 0 activity
    if (passedCutoff && params.schoolActivityDates.has(d)) {
      autoAlpaEligibleDates.push(d);
    }
  }

  return {
    rangeStart: params.rangeStart,
    rangeEnd: params.rangeEnd,
    todayWita: params.nowWita.dateStr,
    nowWitaTime: params.nowWita.timeStr,
    checkOutTime: checkOutHHmm,
    afterCheckOutToday,
    workingDaysMode: params.workingDaysMode,
    effectiveDates,
    autoAlpaEligibleDates,
    holidayDates,
  };
}

/**
 * Reconcile attendance status across:
 * 1) kbk_absensi_final_harian (Wali Kelas official corrections)
 * 2) attendance_records (gate QR scan / manual input / piket)
 * 3) kbk_perizinan (approved full-day leave)
 * 4) Auto-Alpa on eligible school days within student's active membership window
 */
export function buildReconciledRecap(params: {
  students: StudentBaseInfo[];
  rawAttendance: RawAttendanceRow[];
  finalHarian: RawFinalHarianRow[];
  perizinan: RawPerizinanRow[];
  mutations: StudentMutationInfo[];
  calendarMeta: RecapCalendarMeta;
}): ReconciledRecapRow[] {
  const { students, rawAttendance, finalHarian, perizinan, mutations, calendarMeta } = params;

  const autoAlpaDateSet = new Set(calendarMeta.autoAlpaEligibleDates);

  const rawByStudent = new Map<string, Map<string, CanonicalAttendanceStatus>>();
  const earliestByStudent = new Map<string, string>();
  const recordDatesByStudent = new Map<string, Set<string>>();

  const trackEarliest = (studentId: string, d: string) => {
    const prev = earliestByStudent.get(studentId);
    if (!prev || d < prev) earliestByStudent.set(studentId, d);
    if (!recordDatesByStudent.has(studentId)) recordDatesByStudent.set(studentId, new Set());
    recordDatesByStudent.get(studentId)!.add(d);
  };

  for (const r of rawAttendance) {
    const d = normalizeDateYmd(r.date);
    const st = normalizeAttendanceStatus(r.status);
    if (!d || !st) continue;
    if (!rawByStudent.has(r.studentId)) rawByStudent.set(r.studentId, new Map());
    rawByStudent.get(r.studentId)!.set(d, st);
    trackEarliest(r.studentId, d);
  }

  const finalByStudent = new Map<string, Map<string, CanonicalAttendanceStatus>>();
  for (const f of finalHarian) {
    const d = normalizeDateYmd(f.tanggal);
    const st = normalizeAttendanceStatus(f.statusFinal);
    if (!d || !st) continue;
    if (!finalByStudent.has(f.studentId)) finalByStudent.set(f.studentId, new Map());
    finalByStudent.get(f.studentId)!.set(d, st);
    trackEarliest(f.studentId, d);
  }

  const izinByStudent = new Map<string, Map<string, CanonicalAttendanceStatus>>();
  for (const p of perizinan) {
    if (p.jenisIzin !== "tidak_masuk") continue;
    if (!["disetujui", "selesai"].includes(p.status)) continue;
    const d = normalizeDateYmd(p.tanggal);
    if (!d) continue;
    if (!izinByStudent.has(p.studentId)) izinByStudent.set(p.studentId, new Map());
    izinByStudent.get(p.studentId)!.set(d, inferPerizinanStatus(p.alasan));
    trackEarliest(p.studentId, d);
  }

  const mutationsByStudent = new Map<string, StudentMutationInfo[]>();
  for (const m of mutations) {
    if (!mutationsByStudent.has(m.studentId)) mutationsByStudent.set(m.studentId, []);
    mutationsByStudent.get(m.studentId)!.push(m);
  }

  const sortedStudents = [...students].sort((a, b) =>
    (a.fullName || "").localeCompare(b.fullName || "", "id")
  );

  const output: ReconciledRecapRow[] = [];

  for (const stu of sortedStudents) {
    const nama = stu.fullName || "-";
    const nis = stu.nis || "-";
    const kelas = stu.className || "Tanpa Kelas";

    const stuFinal = finalByStudent.get(stu.id);
    const stuRaw = rawByStudent.get(stu.id);
    const stuIzin = izinByStudent.get(stu.id);
    const stuDates = recordDatesByStudent.get(stu.id) || new Set<string>();

    const bounds = resolveStudentMembershipBounds({
      student: stu,
      mutations: mutationsByStudent.get(stu.id) || [],
      earliestObservedDate: earliestByStudent.get(stu.id) || null,
    });

    // Union of dates with explicit records + autoAlpaEligibleDates inside student membership window
    const candidateDates = new Set<string>(stuDates);
    for (const d of autoAlpaDateSet) {
      if (bounds.start && d < bounds.start) continue;
      if (bounds.end && d > bounds.end) continue;
      candidateDates.add(d);
    }

    const sortedDates = Array.from(candidateDates).sort();
    if (sortedDates.length === 0) {
      output.push({
        studentId: stu.id,
        date: null,
        status: null,
        nama,
        nis,
        kelas,
        classId: stu.classId,
        isAutoAlpa: false,
        source: null,
      });
      continue;
    }

    for (const d of sortedDates) {
      // Skip explicit dates completely outside student bounds if we only got here from another source?
      // Never skip explicit recorded attendance (preserves historical accuracy)
      const finalSt = stuFinal?.get(d) || null;
      if (finalSt) {
        output.push({
          studentId: stu.id,
          date: d,
          status: finalSt,
          nama,
          nis,
          kelas,
          classId: stu.classId,
          isAutoAlpa: false,
          source: "koreksi_wali",
        });
        continue;
      }

      const rawSt = stuRaw?.get(d) || null;
      if (rawSt) {
        output.push({
          studentId: stu.id,
          date: d,
          status: rawSt,
          nama,
          nis,
          kelas,
          classId: stu.classId,
          isAutoAlpa: false,
          source: "presensi",
        });
        continue;
      }

      const izinSt = stuIzin?.get(d) || null;
      if (izinSt) {
        output.push({
          studentId: stu.id,
          date: d,
          status: izinSt,
          nama,
          nis,
          kelas,
          classId: stu.classId,
          isAutoAlpa: false,
          source: "perizinan",
        });
        continue;
      }

      if (autoAlpaDateSet.has(d)) {
        output.push({
          studentId: stu.id,
          date: d,
          status: "Alpa",
          nama,
          nis,
          kelas,
          classId: stu.classId,
          isAutoAlpa: true,
          source: "auto_alpa",
        });
      }
    }
  }

  return output;
}

export function resolveSemesterWindow(
  academicYear: {
    tahunAjaran: string;
    tanggalMulai: string | Date;
    tanggalSelesai: string | Date;
  },
  semesterInput: string
): SemesterWindow {
  const isGenap = String(semesterInput || "").toLowerCase() === "genap";
  const ayMatch = String(academicYear.tahunAjaran || "").match(/(\d{4})\s*\/\s*(\d{4})/);
  const fallbackStartYear = Number(normalizeDateYmd(academicYear.tanggalMulai).slice(0, 4)) || new Date().getFullYear();
  const startYear = ayMatch ? Number(ayMatch[1]) : fallbackStartYear;
  const endYear = ayMatch ? Number(ayMatch[2]) : startYear + 1;

  const targetYear = isGenap ? endYear : startYear;
  const monthNumbers = isGenap ? [1, 2, 3, 4, 5, 6] : [7, 8, 9, 10, 11, 12];

  const rawStart = isGenap ? `${endYear}-01-01` : `${startYear}-07-01`;
  const rawEnd = isGenap ? `${endYear}-06-30` : `${startYear}-12-31`;

  const ayStart = normalizeDateYmd(academicYear.tanggalMulai);
  const ayEnd = normalizeDateYmd(academicYear.tanggalSelesai);

  let effectiveStart = ayStart && ayStart > rawStart ? ayStart : rawStart;
  let effectiveEnd = ayEnd && ayEnd < rawEnd ? ayEnd : rawEnd;

  // Fallback safely if academic year bounds don't overlap the chosen semester calendar span
  if (effectiveStart > effectiveEnd) {
    effectiveStart = rawStart;
    effectiveEnd = rawEnd;
  }

  const months: SemesterMonthDef[] = monthNumbers.map((m) => ({
    year: targetYear,
    month: m,
    key: `${targetYear}-${String(m).padStart(2, "0")}`,
    label: MONTH_NAMES_ID[m - 1],
  }));

  return {
    semester: isGenap ? "genap" : "ganjil",
    semesterLabel: isGenap ? "Genap" : "Ganjil",
    tahunAjaran: academicYear.tahunAjaran,
    rawStart,
    rawEnd,
    effectiveStart,
    effectiveEnd,
    months,
  };
}

export function emptyCounter(): StatusCounter {
  return { H: 0, T: 0, S: 0, I: 0, A: 0, B: 0 };
}

export function addStatusToCounter(counter: StatusCounter, status: CanonicalAttendanceStatus) {
  switch (status) {
    case "Hadir":
      counter.H++;
      break;
    case "Terlambat":
      counter.T++;
      break;
    case "Sakit":
      counter.S++;
      break;
    case "Izin":
      counter.I++;
      break;
    case "Alpa":
      counter.A++;
      break;
    case "Bolos":
      counter.B++;
      break;
  }
}

export interface SemesterStudentRow {
  studentId: string;
  nis: string;
  nama: string;
  kelas: string;
  classId: string | null;
  monthly: Record<string, StatusCounter>; // keyed by YYYY-MM
  total: StatusCounter;
}

export function aggregateSemesterStudents(params: {
  rows: ReconciledRecapRow[];
  months: SemesterMonthDef[];
}): SemesterStudentRow[] {
  const map = new Map<string, SemesterStudentRow>();
  const validMonthKeys = new Set(params.months.map((m) => m.key));

  for (const row of params.rows) {
    if (!map.has(row.studentId)) {
      const monthly: Record<string, StatusCounter> = {};
      for (const m of params.months) {
        monthly[m.key] = emptyCounter();
      }
      map.set(row.studentId, {
        studentId: row.studentId,
        nis: row.nis,
        nama: row.nama,
        kelas: row.kelas,
        classId: row.classId,
        monthly,
        total: emptyCounter(),
      });
    }

    if (!row.date || !row.status) continue;
    const monthKey = row.date.slice(0, 7);
    if (!validMonthKeys.has(monthKey)) continue;

    const entry = map.get(row.studentId)!;
    addStatusToCounter(entry.monthly[monthKey], row.status);
    addStatusToCounter(entry.total, row.status);
  }

  return Array.from(map.values()).sort((a, b) => a.nama.localeCompare(b.nama, "id"));
}
