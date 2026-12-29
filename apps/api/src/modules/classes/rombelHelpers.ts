export const DEFAULT_CLASS_CAPACITY = 36;

export const NON_ACTIVE_STUDENT_STATUSES = new Set([
  "lulus",
  "graduated",
  "keluar",
  "pindah",
  "mutasi",
  "nonaktif",
  "tidak aktif",
  "do",
]);

export const MUTATED_OUT_STUDENT_STATUSES = new Set([
  "keluar",
  "pindah",
  "mutasi",
  "do",
]);

export function isStudentStatusActive(status?: string | null): boolean {
  return !NON_ACTIVE_STUDENT_STATUSES.has(String(status || "active").trim().toLowerCase());
}

/**
 * Pure helper (unit-testable): determines whether a student status represents a departure/mutation out
 * (e.g. 'Mutasi', 'DO', 'Pindah', 'Keluar') as opposed to active or graduated ('Lulus').
 */
export function isStudentStatusMutatedOut(status?: string | null): boolean {
  return MUTATED_OUT_STUDENT_STATUSES.has(String(status || "").trim().toLowerCase());
}

/**
 * Pure helper (unit-testable): checks whether a source semester enrollment row is eligible
 * to be carried over into the next semester (excludes Mutasi/DO/Pindah/Keluar/Lulus & archived classes).
 */
export function isEnrollmentEligibleForSemesterCopy(params: {
  enrollmentStatus?: string | null;
  studentStatus?: string | null;
  isActive?: boolean | null;
  classIsActiveInPeriod?: boolean | null;
}): boolean {
  if (params.isActive === false) return false;
  if (!isStudentStatusActive(params.studentStatus)) return false;
  const es = String(params.enrollmentStatus || "aktif").trim().toLowerCase();
  if (["pindah", "keluar", "lulus", "mutasi", "do"].includes(es)) return false;
  if (params.classIsActiveInPeriod === false) return false;
  return true;
}

/**
 * Pure helper (unit-testable): determines whether `GET /api/students` without explicit
 * `academicYearId` should automatically scope to `systemActivePeriod`.
 * Keeps Alumni (`?status=Lulus` / `?includeAll=1`) and Mutasi (`?status=Keluar` / `?includeAll=1`) queries intact.
 */
export function shouldDefaultStudentQueryToActivePeriod(params: {
  academicYearId?: string | null;
  statusFilter?: string | null;
  includeAll?: boolean;
}): boolean {
  if (params.includeAll) return false;
  if (params.academicYearId && String(params.academicYearId).trim() !== "") return false;
  if (params.statusFilter && String(params.statusFilter).trim() !== "" && !isStudentStatusActive(params.statusFilter)) {
    return false;
  }
  return true;
}

/**
 * Pure helper (unit-testable): determines whether an enrollment snapshot row should be returned
 * for the requested period & filters.
 */
export function shouldIncludeEnrollmentRowForPeriod(params: {
  enrollmentStatus?: string | null;
  studentStatus?: string | null;
  isActive?: boolean | null;
  isSystemActivePeriod: boolean;
  includeInactive?: boolean;
  explicitStatusFilter?: string | null;
}): boolean {
  if (params.isActive === false) return false;
  if (params.explicitStatusFilter && String(params.explicitStatusFilter).trim() !== "") {
    return (
      String(params.studentStatus || "active").trim().toLowerCase() ===
      String(params.explicitStatusFilter).trim().toLowerCase()
    );
  }
  return shouldCountEnrollmentInClassOccupancy({
    enrollmentStatus: params.enrollmentStatus,
    studentStatus: params.studentStatus,
    isActive: params.isActive,
    isSystemActivePeriod: params.isSystemActivePeriod && !params.includeInactive,
  });
}

/**
 * Pure helper (unit-testable): determines whether an enrollment row counts toward current class occupancy.
 * - On the system's active running period: excludes lulus/pindah/keluar & non-active student profiles.
 * - On historical archive periods: keeps students who completed/promoted/graduated at end of that period
 *   (excluding only moved-out mid-semester `pindah`/`keluar`).
 */
export function shouldCountEnrollmentInClassOccupancy(params: {
  enrollmentStatus?: string | null;
  studentStatus?: string | null;
  isActive?: boolean | null;
  isSystemActivePeriod: boolean;
}): boolean {
  if (params.isActive === false) return false;
  const es = String(params.enrollmentStatus || "aktif").trim().toLowerCase();
  if (es === "pindah" || es === "keluar") return false;
  if (params.isSystemActivePeriod) {
    if (es === "lulus") return false;
    if (!isStudentStatusActive(params.studentStatus)) return false;
  }
  return true;
}

/**
 * Pure helper (unit-testable): resolves whether a master class belongs to & is active in a requested period.
 * Enforces strict period isolation once a period has explicit `class_period_configs` or enrollments.
 */
export function resolvePeriodClassVisibility(params: {
  classIsActive: boolean;
  periodConfigIsActive?: boolean | null;
  hasAnyPeriodConfigs: boolean;
  hasAnyPeriodEnrollments: boolean;
  hasEnrollmentsInClass: boolean;
  isSystemActivePeriod: boolean;
}): boolean {
  if (params.periodConfigIsActive !== undefined && params.periodConfigIsActive !== null) {
    return Boolean(params.periodConfigIsActive);
  }
  if (params.hasAnyPeriodConfigs) {
    return false;
  }
  if (params.hasAnyPeriodEnrollments) {
    return params.hasEnrollmentsInClass;
  }
  return params.isSystemActivePeriod ? Boolean(params.classIsActive) : false;
}

export class ClassRombelValidationError extends Error {
  statusCode: number;
  code: string;
  meta?: Record<string, any>;

  constructor(
    message: string,
    statusCode = 400,
    code = "ROMBEL_VALIDATION_ERROR",
    meta?: Record<string, any>
  ) {
    super(message);
    this.name = "ClassRombelValidationError";
    this.statusCode = statusCode;
    this.code = code;
    this.meta = meta;
  }
}

export function resolveEffectiveClassQuota(
  classKapasitas?: number | null,
  periodKapasitas?: number | null
): number {
  const candidate = periodKapasitas ?? classKapasitas ?? DEFAULT_CLASS_CAPACITY;
  const n = Number(candidate);
  if (!Number.isFinite(n) || n < 1) return DEFAULT_CLASS_CAPACITY;
  return Math.floor(n);
}

export interface QuotaCheckResult {
  allowed: boolean;
  kapasitas: number;
  currentCount: number;
  addingCount: number;
  projectedCount: number;
  remainingSlots: number;
  excessCount: number;
  errorMessage?: string;
}

/**
 * Pure helper enforcing Permendikbudristek 47/2023 hard quota limit (`<= kapasitas`).
 */
export function evaluateClassQuotaHardLimit(params: {
  className: string;
  currentActiveCount: number;
  addingCount: number;
  kapasitas?: number | null;
}): QuotaCheckResult {
  const kapasitas = resolveEffectiveClassQuota(params.kapasitas);
  const currentCount = Math.max(0, Math.floor(params.currentActiveCount || 0));
  const addingCount = Math.max(0, Math.floor(params.addingCount || 0));
  const projectedCount = currentCount + addingCount;
  const remainingSlots = Math.max(0, kapasitas - currentCount);
  const excessCount = Math.max(0, projectedCount - kapasitas);
  const allowed = projectedCount <= kapasitas;

  if (!allowed) {
    const label = params.className || "tujuan";
    const errorMessage =
      remainingSlots <= 0
        ? `Kuota rombel ${label} sudah penuh (${currentCount}/${kapasitas} siswa). Penambahan ${addingCount} siswa diblokir.`
        : `Kuota rombel ${label} tidak mencukupi: terisi ${currentCount}/${kapasitas}, tersisa ${remainingSlots} kursi untuk ${addingCount} siswa baru (melebihi ${excessCount} siswa).`;
    return {
      allowed: false,
      kapasitas,
      currentCount,
      addingCount,
      projectedCount,
      remainingSlots,
      excessCount,
      errorMessage,
    };
  }

  return {
    allowed: true,
    kapasitas,
    currentCount,
    addingCount,
    projectedCount,
    remainingSlots: Math.max(0, kapasitas - projectedCount),
    excessCount: 0,
  };
}

export function canDeleteClassRecord(usageCounts: {
  enrollments: number;
  distribusi: number;
  jurnal: number;
  attendance: number;
  rapor: number;
}): { allowed: boolean; reason?: string } {
  const reasons: string[] = [];
  if ((usageCounts.enrollments || 0) > 0) reasons.push(`${usageCounts.enrollments} riwayat anggota rombel`);
  if ((usageCounts.distribusi || 0) > 0) reasons.push(`${usageCounts.distribusi} distribusi KBM`);
  if ((usageCounts.jurnal || 0) > 0) reasons.push(`${usageCounts.jurnal} entri jurnal mengajar`);
  if ((usageCounts.attendance || 0) > 0) reasons.push(`${usageCounts.attendance} catatan presensi`);
  if ((usageCounts.rapor || 0) > 0) reasons.push(`${usageCounts.rapor} nilai e-Rapor`);

  if (reasons.length > 0) {
    return {
      allowed: false,
      reason: `Rombel memiliki riwayat akademik (${reasons.join(", ")}). Gunakan aksi "Nonaktifkan / Arsipkan Rombel" agar data historis tetap aman.`,
    };
  }
  return { allowed: true };
}

export interface DistributableCandidate {
  candidateKey: string;
  gender?: string | null;
  name?: string | null;
}

export interface DistributableTargetClass {
  id: string;
  name: string;
  kapasitas: number;
  currentCount: number;
}

export interface BalancedDistributionResult {
  placements: Array<{ candidateKey: string; classId: string; className: string }>;
  unplaced: Array<{ candidateKey: string; reason: string }>;
  summaryByClass: Array<{
    classId: string;
    className: string;
    added: number;
    finalCount: number;
    kapasitas: number;
  }>;
}

/**
 * Stratified round-robin distribution by gender respecting hard capacity (`kapasitas`) of each target rombel.
 * Guarantees no target class exceeds its capacity.
 */
export function computeBalancedDistribution(params: {
  candidates: DistributableCandidate[];
  targetClasses: DistributableTargetClass[];
}): BalancedDistributionResult {
  const buckets = params.targetClasses.map((cls) => ({
    id: cls.id,
    name: cls.name,
    kapasitas: resolveEffectiveClassQuota(cls.kapasitas),
    currentCount: Math.max(0, cls.currentCount),
    added: 0,
  }));

  const isFemale = (g?: string | null) => /^p|perempuan|wanita|female/i.test(String(g || "").trim());
  const males = params.candidates
    .filter((c) => !isFemale(c.gender))
    .sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""), "id"));
  const females = params.candidates
    .filter((c) => isFemale(c.gender))
    .sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""), "id"));

  // Interleave male & female lists so every class stays gender-balanced even if quota fills partway
  const ordered: DistributableCandidate[] = [];
  const maxLen = Math.max(males.length, females.length);
  for (let i = 0; i < maxLen; i++) {
    if (i < females.length) ordered.push(females[i]);
    if (i < males.length) ordered.push(males[i]);
  }

  const placements: Array<{ candidateKey: string; classId: string; className: string }> = [];
  const unplaced: Array<{ candidateKey: string; reason: string }> = [];
  let pointer = 0;

  for (const cand of ordered) {
    if (buckets.length === 0) {
      unplaced.push({ candidateKey: cand.candidateKey, reason: "Tidak ada rombel tujuan." });
      continue;
    }

    let placed = false;
    for (let attempt = 0; attempt < buckets.length; attempt++) {
      const idx = (pointer + attempt) % buckets.length;
      const b = buckets[idx];
      if (b.currentCount < b.kapasitas) {
        b.currentCount++;
        b.added++;
        placements.push({ candidateKey: cand.candidateKey, classId: b.id, className: b.name });
        pointer = (idx + 1) % buckets.length;
        placed = true;
        break;
      }
    }

    if (!placed) {
      unplaced.push({
        candidateKey: cand.candidateKey,
        reason: "Seluruh rombel tujuan telah mencapai kapasitas maksimal.",
      });
    }
  }

  return {
    placements,
    unplaced,
    summaryByClass: buckets.map((b) => ({
      classId: b.id,
      className: b.name,
      added: b.added,
      finalCount: b.currentCount,
      kapasitas: b.kapasitas,
    })),
  };
}
