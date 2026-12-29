import { and, desc, eq, gte, isNull, lte, ne } from "drizzle-orm";
import { db } from "../../db";
import {
  academicYears,
  classes,
  mutationRecords,
  semesters,
  studentProfiles,
} from "../../db/schema";
import {
  getSystemActivePeriodKey,
  normalizeSemesterKey,
  resolvePeriodByYearOrActive,
} from "../academic-periods/enrollmentSync";
import { isStudentStatusActive, isStudentStatusMutatedOut } from "../classes/rombelHelpers";
import { ensureEofficeSuratPindahNumber } from "./suratPindahGenerator";

export const DAPODIK_EXIT_REASON_OPTIONS = [
  {
    code: "MUTASI",
    studentStatus: "Mutasi",
    label: "Pindah Sekolah / Mutasi",
    description: "Peserta didik pindah ke sekolah/madrasah lain (dapat diterbitkan Surat Keterangan Pindah).",
    requiresSuratPindah: true,
  },
  {
    code: "MENGUNDURKAN_DIRI",
    studentStatus: "Keluar",
    label: "Mengundurkan Diri",
    description: "Peserta didik berhenti atas permohonan orang tua/wali.",
    requiresSuratPindah: false,
  },
  {
    code: "DIKELUARKAN_DO",
    studentStatus: "DO",
    label: "Dikeluarkan (Drop Out / DO)",
    description: "Peserta didik dikeluarkan oleh satuan pendidikan sesuai tata tertib.",
    requiresSuratPindah: false,
  },
  {
    code: "PUTUS_SEKOLAH",
    studentStatus: "DO",
    label: "Putus Sekolah",
    description: "Peserta didik berhenti belajar di tengah semester tanpa keterangan pindah resmi.",
    requiresSuratPindah: false,
  },
  {
    code: "WAFAT",
    studentStatus: "Keluar",
    label: "Wafat / Meninggal Dunia",
    description: "Peserta didik meninggal dunia.",
    requiresSuratPindah: false,
  },
  {
    code: "HILANG",
    studentStatus: "Keluar",
    label: "Hilang / Tidak Diketahui Keberadaannya",
    description: "Peserta didik tidak aktif dan tidak dapat dihubungi dalam waktu lama.",
    requiresSuratPindah: false,
  },
] as const;

export type DapodikExitReasonCode = (typeof DAPODIK_EXIT_REASON_OPTIONS)[number]["code"];

const VALID_EXIT_CODES = new Set<string>(DAPODIK_EXIT_REASON_OPTIONS.map((o) => o.code));

/**
 * Pure helper (unit-testable): resolves standardized Dapodik/EMIS exit reason code
 * and compatible student_profiles.status string.
 */
export function resolveExitReasonMetadata(params: {
  reasonCode?: string | null;
  keluarStatus?: string | null;
  reasonText?: string | null;
}): {
  reasonCode: string;
  studentStatus: string;
  label: string;
  requiresSuratPindah: boolean;
} {
  const rawCode = String(params.reasonCode || "").trim().toUpperCase();
  if (VALID_EXIT_CODES.has(rawCode)) {
    const found = DAPODIK_EXIT_REASON_OPTIONS.find((o) => o.code === rawCode)!;
    return {
      reasonCode: found.code,
      studentStatus:
        params.keluarStatus && isStudentStatusMutatedOut(params.keluarStatus)
          ? params.keluarStatus.trim()
          : found.studentStatus,
      label: found.label,
      requiresSuratPindah: found.requiresSuratPindah,
    };
  }

  const st = String(params.keluarStatus || "").trim().toLowerCase();
  const rText = String(params.reasonText || "").toLowerCase();

  if (/wafat|meninggal/.test(rText)) {
    return { reasonCode: "WAFAT", studentStatus: "Keluar", label: "Wafat / Meninggal Dunia", requiresSuratPindah: false };
  }
  if (/hilang/.test(rText)) {
    return { reasonCode: "HILANG", studentStatus: "Keluar", label: "Hilang", requiresSuratPindah: false };
  }
  if (/putus/.test(rText)) {
    return { reasonCode: "PUTUS_SEKOLAH", studentStatus: "DO", label: "Putus Sekolah", requiresSuratPindah: false };
  }
  if (st === "do" || /drop\s*out|dikeluarkan/.test(rText)) {
    return { reasonCode: "DIKELUARKAN_DO", studentStatus: "DO", label: "Dikeluarkan (Drop Out / DO)", requiresSuratPindah: false };
  }
  if (st === "keluar" && !/pindah|mutasi/.test(rText)) {
    return { reasonCode: "MENGUNDURKAN_DIRI", studentStatus: "Keluar", label: "Mengundurkan Diri", requiresSuratPindah: false };
  }
  return {
    reasonCode: "MUTASI",
    studentStatus: st === "pindah" ? "Pindah" : "Mutasi",
    label: "Pindah Sekolah / Mutasi",
    requiresSuratPindah: true,
  };
}

export async function resolveMutationPeriodForDate(params?: {
  effectiveDate?: string | null;
  academicYearId?: string | null;
  semester?: string | null;
  txDb?: any;
}): Promise<{ academicYearId: string; semester: "ganjil" | "genap" } | null> {
  const executor = params?.txDb || db;
  if (params?.academicYearId) {
    const resolved = await resolvePeriodByYearOrActive(
      {
        academicYearId: params.academicYearId,
        semester: params.semester,
      },
      executor
    );
    if (resolved) return { academicYearId: resolved.academicYearId, semester: resolved.semester };
  }

  const cleanDate = params?.effectiveDate ? String(params.effectiveDate).slice(0, 10) : "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
    const matchedSems = await executor
      .select({
        academicYearId: semesters.academicYearId,
        semester: semesters.semester,
        tanggalMulai: semesters.tanggalMulai,
        tanggalSelesai: semesters.tanggalSelesai,
        isActive: semesters.isActive,
      })
      .from(semesters)
      .where(and(lte(semesters.tanggalMulai, cleanDate), gte(semesters.tanggalSelesai, cleanDate)));

    if (matchedSems.length > 0) {
      // If overlapping ranges exist (e.g. Ganjil ends Dec 31 and Genap was edited to start earlier),
      // prefer the semester whose span is narrower or whose natural calendar side matches the month (Jul-Dec -> ganjil, Jan-Jun -> genap).
      const m = Number(cleanDate.slice(5, 7));
      const naturalSem = m >= 7 ? "ganjil" : "genap";
      const sorted = [...matchedSems].sort((a: any, b: any) => {
        const aNat = normalizeSemesterKey(a.semester) === naturalSem ? 0 : 1;
        const bNat = normalizeSemesterKey(b.semester) === naturalSem ? 0 : 1;
        if (aNat !== bNat) return aNat - bNat;
        const aSpan =
          a.tanggalMulai && a.tanggalSelesai
            ? Math.abs(new Date(a.tanggalSelesai).getTime() - new Date(a.tanggalMulai).getTime())
            : Number.MAX_SAFE_INTEGER;
        const bSpan =
          b.tanggalMulai && b.tanggalSelesai
            ? Math.abs(new Date(b.tanggalSelesai).getTime() - new Date(b.tanggalMulai).getTime())
            : Number.MAX_SAFE_INTEGER;
        if (aSpan !== bSpan) return aSpan - bSpan;
        return Number(Boolean(b.isActive)) - Number(Boolean(a.isActive));
      });
      return {
        academicYearId: sorted[0].academicYearId,
        semester: normalizeSemesterKey(sorted[0].semester),
      };
    }

    const [matchedYear] = await executor
      .select({ id: academicYears.id })
      .from(academicYears)
      .where(and(lte(academicYears.tanggalMulai, cleanDate), gte(academicYears.tanggalSelesai, cleanDate)))
      .orderBy(desc(academicYears.isActive))
      .limit(1);
    if (matchedYear) {
      const m = Number(cleanDate.slice(5, 7));
      const guessedSem: "ganjil" | "genap" = m >= 7 ? "ganjil" : "genap";
      return { academicYearId: matchedYear.id, semester: guessedSem };
    }
  }

  const active = await getSystemActivePeriodKey(executor);
  if (!active) return null;
  return { academicYearId: active.academicYearId, semester: active.semester };
}

/**
 * Menjaga sinkronisasi otomatis dua arah antara perubahan status di Menu Data Siswa
 * (`UpdateStatusModal`, `AddStudentModal`, `bulkUpdateStudents`, `StudentDetailPage`)
 * dan Menu Data Mutasi (`mutation_records`).
 */
export async function syncMutationRecordFromStudentStatus(params: {
  studentId: string;
  nextStatus?: string | null;
  classId?: string | null;
  className?: string | null;
  createdSource?: string | null;
  reasonCode?: string | null;
  reason?: string | null;
  toSchool?: string | null;
  effectiveDate?: string | null;
  suratNumber?: string | null;
  academicYearId?: string | null;
  semester?: string | null;
  preferEffectiveDatePeriod?: boolean;
  userId?: string | null;
  txDb?: any;
}) {
  const executor = params.txDb || db;

  let targetPeriod: { academicYearId: string; semester: "ganjil" | "genap" } | null = null;
  if (params.academicYearId) {
    targetPeriod = await resolveMutationPeriodForDate({
      academicYearId: params.academicYearId,
      semester: params.semester,
      effectiveDate: params.effectiveDate,
      txDb: executor,
    });
  } else if (params.preferEffectiveDatePeriod) {
    targetPeriod = await resolveMutationPeriodForDate({
      effectiveDate: params.effectiveDate,
      txDb: executor,
    });
  } else {
    const active = await getSystemActivePeriodKey(executor);
    targetPeriod = active ? { academicYearId: active.academicYearId, semester: active.semester } : null;
  }

  if (!targetPeriod) return;

  const normalizedNext = String(params.nextStatus || "active").trim().toLowerCase();

  // Do not treat NIS incoming entry without class as a departure mutation
  if (normalizedNext === "mutasi" && params.createdSource === "nis_module" && !params.classId) {
    return;
  }

  if (isStudentStatusMutatedOut(normalizedNext)) {
    const [existingRecord] = await executor
      .select({
        id: mutationRecords.id,
        reason: mutationRecords.reason,
        toSchool: mutationRecords.toSchool,
        reasonCode: mutationRecords.reasonCode,
      })
      .from(mutationRecords)
      .where(
        and(
          eq(mutationRecords.studentId, params.studentId),
          eq(mutationRecords.type, "keluar"),
          eq(mutationRecords.academicYearId, targetPeriod.academicYearId),
          eq(mutationRecords.semester, targetPeriod.semester),
          eq(mutationRecords.status, "aktif"),
          isNull(mutationRecords.deletedAt)
        )
      )
      .limit(1);

    let resolvedClassName = params.className || null;
    if (!resolvedClassName && params.classId) {
      const [cls] = await executor
        .select({ name: classes.name })
        .from(classes)
        .where(eq(classes.id, params.classId))
        .limit(1);
      resolvedClassName = cls?.name || null;
    }

    const effectiveDate = (params.effectiveDate || new Date().toISOString().slice(0, 10)).slice(0, 10);
    const meta = resolveExitReasonMetadata({
      reasonCode: params.reasonCode,
      keluarStatus: params.nextStatus,
      reasonText: params.reason,
    });
    const defaultReason =
      meta.reasonCode === "DIKELUARKAN_DO"
        ? "Dikeluarkan / Drop Out"
        : meta.reasonCode === "PUTUS_SEKOLAH"
          ? "Putus Sekolah"
          : meta.reasonCode === "WAFAT"
            ? "Wafat / Meninggal Dunia"
            : meta.reasonCode === "HILANG"
              ? "Hilang"
              : meta.reasonCode === "MENGUNDURKAN_DIRI"
                ? "Mengundurkan Diri"
                : "Pindah Sekolah (Mutasi Keluar)";

    if (existingRecord) {
      const updates: Record<string, any> = { updatedAt: new Date() };
      if (params.reason) updates.reason = params.reason;
      if (!existingRecord.reasonCode || params.reasonCode) updates.reasonCode = meta.reasonCode;
      if (params.toSchool !== undefined) updates.toSchool = params.toSchool || null;
      if (params.effectiveDate) updates.effectiveDate = effectiveDate;
      if (params.suratNumber !== undefined) updates.suratNumber = params.suratNumber || null;
      if (Object.keys(updates).length > 1) {
        await executor.update(mutationRecords).set(updates).where(eq(mutationRecords.id, existingRecord.id));
      }
      return;
    }

    const [inserted] = await executor
      .insert(mutationRecords)
      .values({
        studentId: params.studentId,
        type: "keluar",
        reasonCode: meta.reasonCode,
        fromClass: resolvedClassName,
        toSchool: params.toSchool || null,
        reason: params.reason || defaultReason,
        suratNumber: params.suratNumber || null,
        effectiveDate,
        status: "aktif",
        academicYearId: targetPeriod.academicYearId,
        semester: targetPeriod.semester,
        createdBy: params.userId || null,
      })
      .returning();

    if (inserted && meta.requiresSuratPindah && !params.suratNumber && params.userId && !params.txDb) {
      const [stuMeta] = await db
        .select({ fullName: studentProfiles.fullName, nisn: studentProfiles.nisn, className: studentProfiles.className })
        .from(studentProfiles)
        .where(eq(studentProfiles.id, params.studentId))
        .limit(1);
      await ensureEofficeSuratPindahNumber({
        mutationRecordId: inserted.id,
        student: {
          fullName: stuMeta?.fullName,
          nisn: stuMeta?.nisn,
          className: resolvedClassName || stuMeta?.className,
        },
        toSchool: params.toSchool,
        userId: params.userId,
      }).catch(() => {});
    }
  } else if (isStudentStatusActive(normalizedNext)) {
    await executor
      .update(mutationRecords)
      .set({ status: "batal", deletedAt: new Date(), updatedAt: new Date() })
      .where(
        and(
          eq(mutationRecords.studentId, params.studentId),
          eq(mutationRecords.type, "keluar"),
          eq(mutationRecords.academicYearId, targetPeriod.academicYearId),
          eq(mutationRecords.semester, targetPeriod.semester),
          eq(mutationRecords.status, "aktif"),
          isNull(mutationRecords.deletedAt)
        )
      );
  }
}

/**
 * Pure helper (unit-testable): builds SQL/domain period metadata filter check for mutation_records.
 */
export function doesMutationRecordMatchPeriod(params: {
  recordAcademicYearId?: string | null;
  recordSemester?: string | null;
  filterAcademicYearId?: string | null;
  filterSemester?: string | null;
}): boolean {
  if (!params.filterAcademicYearId) return true;
  if (params.recordAcademicYearId !== params.filterAcademicYearId) return false;
  if (params.filterSemester) {
    return normalizeSemesterKey(params.recordSemester) === normalizeSemesterKey(params.filterSemester);
  }
  return true;
}

export function isSoftDeletedMutationRow(row: { status?: string | null; deletedAt?: Date | string | null }): boolean {
  return Boolean(row.deletedAt) || String(row.status || "").toLowerCase() === "batal";
}
