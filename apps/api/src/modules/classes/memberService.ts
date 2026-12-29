import { and, asc, desc, eq, inArray, ne, or, sql } from "drizzle-orm";
import { db } from "../../db";
import {
  classes,
  educationHistory,
  mutationRecords,
  parentProfiles,
  ppdbConfig,
  ppdbDaftarUlang,
  ppdbDataDiri,
  ppdbDataSekolah,
  ppdbJalur,
  ppdbPendaftar,
  studentEnrollments,
  studentProfiles,
} from "../../db/schema";
import {
  getSystemActivePeriodKey,
  normalizeSemesterKey,
  resolvePeriodByYearOrActive,
  transferStudentEnrollmentIntraPeriod,
  upsertStudentEnrollmentForPeriod,
} from "../academic-periods/enrollmentSync";
import { AcademicPeriodService } from "../academic-periods/service";
import { ClassService } from "./service";
import {
  ClassRombelValidationError,
  computeBalancedDistribution,
  evaluateClassQuotaHardLimit,
  resolveEffectiveClassQuota,
} from "./rombelHelpers";
import { carryOverRaporGradesOnClassTransfer } from "../rapor/gradeCarryOver";

const NON_ACTIVE_STATUSES = new Set([
  "lulus",
  "graduated",
  "pindah",
  "keluar",
  "nonaktif",
  "tidak aktif",
  "do",
  "mutasi",
]);

function isStudentEligibleActive(status?: string | null): boolean {
  return !NON_ACTIVE_STATUSES.has(String(status || "active").trim().toLowerCase());
}

export class ClassMemberService {
  /**
   * Mendapatkan anggota aktif & histori mutasi tengah semester untuk 1 rombel pada periode terpilih.
   */
  static async getClassMembers(
    classId: string,
    periodFilter?: { academicYearId?: string; semester?: string }
  ) {
    const period = await resolvePeriodByYearOrActive({
      academicYearId: periodFilter?.academicYearId,
      semester: periodFilter?.semester,
    });
    if (!period) {
      throw new ClassRombelValidationError("Periode akademik belum tersedia.", 400);
    }

    const clsMeta = await ClassService.getEffectiveClassCapacity(classId, period);
    if (!clsMeta) {
      throw new ClassRombelValidationError("Rombel tidak ditemukan.", 404);
    }

    const rows = await db
      .select({
        enrollmentId: studentEnrollments.id,
        studentId: studentProfiles.id,
        fullName: studentProfiles.fullName,
        nis: studentProfiles.nis,
        nisn: studentProfiles.nisn,
        gender: studentProfiles.gender,
        status: studentProfiles.status,
        createdSource: studentProfiles.createdSource,
        enrollmentStatus: studentEnrollments.enrollmentStatus,
        isActive: studentEnrollments.isActive,
        tanggalMasuk: studentEnrollments.tanggalMasuk,
        tanggalKeluar: studentEnrollments.tanggalKeluar,
        transferReason: studentEnrollments.transferReason,
        notes: studentEnrollments.notes,
      })
      .from(studentEnrollments)
      .innerJoin(studentProfiles, eq(studentEnrollments.studentId, studentProfiles.id))
      .where(
        and(
          eq(studentEnrollments.classId, classId),
          eq(studentEnrollments.academicYearId, period.academicYearId),
          eq(studentEnrollments.semester, period.semester)
        )
      )
      .orderBy(desc(studentEnrollments.isActive), asc(studentProfiles.fullName));

    const activeMembers = rows.filter(
      (r) => r.isActive && !["pindah", "keluar"].includes(String(r.enrollmentStatus || "").toLowerCase())
    );
    const historyMembers = rows.filter((r) => !r.isActive || r.enrollmentStatus === "pindah");

    return {
      classId: clsMeta.classId,
      className: clsMeta.className,
      kapasitas: clsMeta.kapasitas,
      activeCount: activeMembers.length,
      remainingQuota: Math.max(0, clsMeta.kapasitas - activeMembers.length),
      period,
      members: activeMembers,
      transferredOut: historyMembers,
    };
  }

  /**
   * Menambahkan daftar siswa ke rombel tujuan pada periode terkait.
   * Menegakkan validasi Blokir Keras Kuota & mencegah duplikasi rombel aktif pada periode sama.
   */
  static async assignMembers(
    classId: string,
    input: {
      studentIds: string[];
      academicYearId?: string;
      semester?: string;
      transferExisting?: boolean;
      effectiveDate?: string;
      reason?: string;
    }
  ) {
    const period = await resolvePeriodByYearOrActive({
      academicYearId: input.academicYearId,
      semester: input.semester,
    });
    if (!period) throw new ClassRombelValidationError("Periode akademik aktif belum ditetapkan.", 400);

    await AcademicPeriodService.assertSemesterUnlocked({
      academicYearId: period.academicYearId,
      semester: period.semester,
    });

    const clsMeta = await ClassService.getEffectiveClassCapacity(classId, period);
    if (!clsMeta) throw new ClassRombelValidationError("Rombel tujuan tidak ditemukan.", 404);

    const uniqueStudentIds = Array.from(new Set(input.studentIds || [])).filter(Boolean);
    if (uniqueStudentIds.length === 0) {
      throw new ClassRombelValidationError("Pilih minimal satu siswa terlebih dahulu.", 400);
    }

    const activeSystem = await getSystemActivePeriodKey();
    const isTargetSystemActive =
      Boolean(activeSystem) &&
      activeSystem!.academicYearId === period.academicYearId &&
      activeSystem!.semester === period.semester;

    // Fetch existing active enrollments in target class + all active enrollments for incoming students in this period
    const [targetActiveRows, incomingExistingActive] = await Promise.all([
      db
        .select({ studentId: studentEnrollments.studentId })
        .from(studentEnrollments)
        .where(
          and(
            eq(studentEnrollments.classId, classId),
            eq(studentEnrollments.academicYearId, period.academicYearId),
            eq(studentEnrollments.semester, period.semester),
            eq(studentEnrollments.isActive, true)
          )
        ),
      db
        .select({
          studentId: studentEnrollments.studentId,
          classId: studentEnrollments.classId,
          className: classes.name,
          fullName: studentProfiles.fullName,
        })
        .from(studentEnrollments)
        .innerJoin(studentProfiles, eq(studentEnrollments.studentId, studentProfiles.id))
        .leftJoin(classes, eq(studentEnrollments.classId, classes.id))
        .where(
          and(
            inArray(studentEnrollments.studentId, uniqueStudentIds),
            eq(studentEnrollments.academicYearId, period.academicYearId),
            eq(studentEnrollments.semester, period.semester),
            eq(studentEnrollments.isActive, true)
          )
        ),
    ]);

    const alreadyInTarget = new Set(targetActiveRows.map((r) => r.studentId));
    const toProcessIds = uniqueStudentIds.filter((id) => !alreadyInTarget.has(id));
    if (toProcessIds.length === 0) {
      return { success: true, assignedCount: 0, message: "Semua siswa terpilih sudah berada di rombel ini." };
    }

    const conflicts = incomingExistingActive.filter((r) => r.classId && r.classId !== classId);
    if (conflicts.length > 0 && !input.transferExisting) {
      const sample = conflicts
        .slice(0, 3)
        .map((c) => `${c.fullName || "Siswa"} (${c.className || "Rombel lain"})`)
        .join(", ");
      throw new ClassRombelValidationError(
        `${conflicts.length} siswa sudah aktif di rombel lain pada periode ini (${sample}). Gunakan fitur "Pindah Kelas" agar riwayat rombel asal tercatat sebagai Pindah.`,
        409,
        "DUPLICATE_ACTIVE_ENROLLMENT"
      );
    }

    const quotaCheck = evaluateClassQuotaHardLimit({
      className: clsMeta.className,
      currentActiveCount: alreadyInTarget.size,
      addingCount: toProcessIds.length,
      kapasitas: clsMeta.kapasitas,
    });
    if (!quotaCheck.allowed) {
      throw new ClassRombelValidationError(quotaCheck.errorMessage || "Kuota rombel penuh.", 400, "QUOTA_EXCEEDED");
    }

    const conflictMap = new Map(conflicts.map((c) => [c.studentId, c]));
    const todayYmd = (input.effectiveDate || new Date().toISOString().slice(0, 10)).slice(0, 10);

    await db.transaction(async (tx) => {
      for (const sid of toProcessIds) {
        const conflict = conflictMap.get(sid);
        if (conflict && input.transferExisting) {
          await transferStudentEnrollmentIntraPeriod({
            studentId: sid,
            fromClassId: conflict.classId,
            toClassId: classId,
            academicYearId: period.academicYearId,
            semester: period.semester,
            effectiveDate: todayYmd,
            reason: input.reason || "Pemindahan rombel",
            txDb: tx,
          });
          await carryOverRaporGradesOnClassTransfer({
            studentId: sid,
            fromClassId: conflict.classId,
            targetClassId: classId,
            academicYearId: period.academicYearId,
            semester: period.semester,
            txDb: tx,
          });
        } else {
          await upsertStudentEnrollmentForPeriod({
            studentId: sid,
            classId,
            academicYearId: period.academicYearId,
            semester: period.semester,
            enrollmentStatus: "aktif",
            tanggalMasuk: todayYmd,
            txDb: tx,
          });
        }

        if (isTargetSystemActive) {
          await tx
            .update(studentProfiles)
            .set({
              classId,
              className: clsMeta.className,
              status: "active",
              updatedAt: new Date(),
            })
            .where(eq(studentProfiles.id, sid));
        }
      }
    });

    return {
      success: true,
      assignedCount: toProcessIds.length,
      className: clsMeta.className,
      kapasitas: clsMeta.kapasitas,
      projectedCount: alreadyInTarget.size + toProcessIds.length,
    };
  }

  /**
   * Mutasi / Pindah Kelas Tengah Semester yang menjaga histori rombel asal (status `'pindah'`, `tanggal_keluar`)
   * serta tidak merusak catatan absensi dan jurnal sebelum tanggal efektif pindah.
   */
  static async transferMembers(
    sourceClassId: string,
    input: {
      studentIds: string[];
      targetClassId: string;
      effectiveDate?: string;
      reason?: string;
      suratNumber?: string;
      academicYearId?: string;
      semester?: string;
      userId?: string | null;
      skipMutationRecord?: boolean;
    }
  ) {
    if (!input.targetClassId) {
      throw new ClassRombelValidationError("Rombel tujuan wajib dipilih.", 400);
    }
    if (sourceClassId && sourceClassId === input.targetClassId) {
      throw new ClassRombelValidationError("Rombel asal dan rombel tujuan tidak boleh sama.", 400);
    }

    const period = await resolvePeriodByYearOrActive({
      academicYearId: input.academicYearId,
      semester: input.semester,
    });
    if (!period) throw new ClassRombelValidationError("Periode akademik tidak ditemukan.", 400);

    await AcademicPeriodService.assertSemesterUnlocked({
      academicYearId: period.academicYearId,
      semester: period.semester,
    });

    const [srcClass, dstMeta] = await Promise.all([
      sourceClassId ? ClassService.getClassById(sourceClassId) : Promise.resolve(null),
      ClassService.getEffectiveClassCapacity(input.targetClassId, period),
    ]);
    if (!dstMeta) throw new ClassRombelValidationError("Rombel tujuan tidak ditemukan.", 404);

    const uniqueStudentIds = Array.from(new Set(input.studentIds || [])).filter(Boolean);
    if (uniqueStudentIds.length === 0) {
      throw new ClassRombelValidationError("Pilih minimal satu siswa untuk dipindahkan.", 400);
    }

    const dstActiveRows = await db
      .select({ studentId: studentEnrollments.studentId })
      .from(studentEnrollments)
      .where(
        and(
          eq(studentEnrollments.classId, input.targetClassId),
          eq(studentEnrollments.academicYearId, period.academicYearId),
          eq(studentEnrollments.semester, period.semester),
          eq(studentEnrollments.isActive, true)
        )
      );
    const dstSet = new Set(dstActiveRows.map((r) => r.studentId));
    const movableIds = uniqueStudentIds.filter((id) => !dstSet.has(id));
    if (movableIds.length === 0) {
      throw new ClassRombelValidationError("Siswa terpilih sudah berada di rombel tujuan.", 400);
    }

    const quotaCheck = evaluateClassQuotaHardLimit({
      className: dstMeta.className,
      currentActiveCount: dstSet.size,
      addingCount: movableIds.length,
      kapasitas: dstMeta.kapasitas,
    });
    if (!quotaCheck.allowed) {
      throw new ClassRombelValidationError(quotaCheck.errorMessage || "Kuota rombel tujuan penuh.", 400, "QUOTA_EXCEEDED");
    }

    const activeSystem = await getSystemActivePeriodKey();
    const isTargetSystemActive =
      Boolean(activeSystem) &&
      activeSystem!.academicYearId === period.academicYearId &&
      activeSystem!.semester === period.semester;

    const effectiveDate = (input.effectiveDate || new Date().toISOString().slice(0, 10)).slice(0, 10);
    const reasonText = (input.reason || "Mutasi pindah rombel tengah semester").trim();

    const studentsPrevInfo = await db
      .select({ id: studentProfiles.id, className: studentProfiles.className })
      .from(studentProfiles)
      .where(inArray(studentProfiles.id, movableIds));
    const prevNameMap = new Map(studentsPrevInfo.map((s) => [s.id, s.className]));

    let gradeCarryOver = { carriedCount: 0, mergedCount: 0 };

    await db.transaction(async (tx) => {
      for (const sid of movableIds) {
        await transferStudentEnrollmentIntraPeriod({
          studentId: sid,
          fromClassId: sourceClassId || null,
          toClassId: input.targetClassId,
          academicYearId: period.academicYearId,
          semester: period.semester,
          effectiveDate,
          reason: reasonText,
          txDb: tx,
        });

        const carried = await carryOverRaporGradesOnClassTransfer({
          studentId: sid,
          fromClassId: sourceClassId || null,
          targetClassId: input.targetClassId,
          academicYearId: period.academicYearId,
          semester: period.semester,
          txDb: tx,
        });
        gradeCarryOver.carriedCount += carried.carriedCount;
        gradeCarryOver.mergedCount += carried.mergedCount;

        if (isTargetSystemActive) {
          await tx
            .update(studentProfiles)
            .set({
              classId: input.targetClassId,
              className: dstMeta.className,
              updatedAt: new Date(),
            })
            .where(eq(studentProfiles.id, sid));
        }

        if (!input.skipMutationRecord) {
          await tx.insert(mutationRecords).values({
            studentId: sid,
            type: "internal",
            reasonCode: "PINDAH_ROMBEL",
            fromClass: srcClass?.name || prevNameMap.get(sid) || "-",
            toClass: dstMeta.className,
            reason: reasonText,
            suratNumber: input.suratNumber || null,
            effectiveDate,
            status: "aktif",
            academicYearId: period.academicYearId,
            semester: period.semester,
            createdBy: input.userId || null,
          });
        }
      }
    });

    return {
      success: true,
      transferredCount: movableIds.length,
      sourceClassName: srcClass?.name || "-",
      targetClassName: dstMeta.className,
      effectiveDate,
      gradeCarryOver,
    };
  }

  /**
   * Menghapus keanggotaan rombel (khusus koreksi salah penempatan pada periode yang tidak dikunci).
   */
  static async removeMember(
    classId: string,
    studentId: string,
    periodFilter?: { academicYearId?: string; semester?: string }
  ) {
    const period = await resolvePeriodByYearOrActive({
      academicYearId: periodFilter?.academicYearId,
      semester: periodFilter?.semester,
    });
    if (!period) throw new ClassRombelValidationError("Periode akademik tidak ditemukan.", 400);

    await AcademicPeriodService.assertSemesterUnlocked({
      academicYearId: period.academicYearId,
      semester: period.semester,
    });

    const activeSystem = await getSystemActivePeriodKey();
    const isTargetSystemActive =
      Boolean(activeSystem) &&
      activeSystem!.academicYearId === period.academicYearId &&
      activeSystem!.semester === period.semester;

    await db.transaction(async (tx) => {
      await tx
        .delete(studentEnrollments)
        .where(
          and(
            eq(studentEnrollments.classId, classId),
            eq(studentEnrollments.studentId, studentId),
            eq(studentEnrollments.academicYearId, period.academicYearId),
            eq(studentEnrollments.semester, period.semester),
            eq(studentEnrollments.isActive, true)
          )
        );

      if (isTargetSystemActive) {
        await tx
          .update(studentProfiles)
          .set({ classId: null, className: null, updatedAt: new Date() })
          .where(and(eq(studentProfiles.id, studentId), eq(studentProfiles.classId, classId)));
      }
    });

    return { success: true };
  }

  // ═══ Kandidat Belum Masuk Rombel (PPDB Diterima + Bank NIS + Tanpa Kelas) ═

  static async getUnassignedCandidates(params: {
    academicYearId?: string;
    semester?: string;
    source?: "all" | "ppdb" | "nis" | "students";
    search?: string;
    ppdbConfigId?: string;
  }) {
    const period = await resolvePeriodByYearOrActive({
      academicYearId: params.academicYearId,
      semester: params.semester,
    });
    if (!period) {
      throw new ClassRombelValidationError("Periode akademik belum tersedia.", 400);
    }

    const q = String(params.search || "").trim().toLowerCase();
    const srcMode = params.source || "all";

    // Enrolled students on this period (so we exclude them from unassigned pool)
    const enrolledRows = await db
      .select({
        studentId: studentEnrollments.studentId,
        nisn: studentProfiles.nisn,
        ppdbPendaftarId: studentProfiles.ppdbPendaftarId,
      })
      .from(studentEnrollments)
      .innerJoin(studentProfiles, eq(studentEnrollments.studentId, studentProfiles.id))
      .where(
        and(
          eq(studentEnrollments.academicYearId, period.academicYearId),
          eq(studentEnrollments.semester, period.semester),
          eq(studentEnrollments.isActive, true)
        )
      );

    const enrolledStudentIds = new Set(enrolledRows.map((r) => r.studentId));
    const enrolledNisns = new Set(enrolledRows.map((r) => String(r.nisn || "").trim()).filter(Boolean));
    const enrolledPpdbIds = new Set(enrolledRows.map((r) => r.ppdbPendaftarId).filter(Boolean) as string[]);

    const [allStudents, configs] = await Promise.all([
      db
        .select({
          id: studentProfiles.id,
          fullName: studentProfiles.fullName,
          nis: studentProfiles.nis,
          nisn: studentProfiles.nisn,
          gender: studentProfiles.gender,
          status: studentProfiles.status,
          classId: studentProfiles.classId,
          createdSource: studentProfiles.createdSource,
          ppdbPendaftarId: studentProfiles.ppdbPendaftarId,
        })
        .from(studentProfiles)
        .orderBy(asc(studentProfiles.fullName)),
      db.select().from(ppdbConfig).orderBy(desc(ppdbConfig.tahunAjaran), desc(ppdbConfig.createdAt)),
    ]);

    const studentCandidates = allStudents
      .filter((s) => {
        if (!isStudentEligibleActive(s.status)) return false;
        if (enrolledStudentIds.has(s.id)) return false;
        // Also respect profile classId if student already mapped in studentProfiles when period matches active
        if (srcMode === "nis" && s.createdSource !== "nis_module") return false;
        if (srcMode === "ppdb") return false;
        if (q) {
          const match =
            String(s.fullName || "").toLowerCase().includes(q) ||
            String(s.nis || "").toLowerCase().includes(q) ||
            String(s.nisn || "").toLowerCase().includes(q);
          if (!match) return false;
        }
        return true;
      })
      .map((s) => ({
        candidateKey: `student:${s.id}`,
        kind: "student" as const,
        studentId: s.id,
        ppdbPendaftarId: null as string | null,
        fullName: s.fullName || "-",
        nis: s.nis || "-",
        nisn: s.nisn || "-",
        gender: s.gender || "-",
        sourceLabel: s.createdSource === "nis_module" ? "Bank NIS" : "Data Siswa (Tanpa Rombel)",
        asalSekolah: null as string | null,
        daftarUlangStatus: null as string | null,
        jalurNama: null as string | null,
      }));

    let ppdbCandidates: Array<{
      candidateKey: string;
      kind: "ppdb";
      studentId: null;
      ppdbPendaftarId: string;
      fullName: string;
      nis: string;
      nisn: string;
      gender: string;
      sourceLabel: string;
      asalSekolah: string | null;
      daftarUlangStatus: string | null;
      jalurNama: string | null;
    }> = [];

    if (srcMode === "all" || srcMode === "ppdb") {
      const ppdbConds: any[] = [eq(ppdbPendaftar.status, "diterima")];
      if (params.ppdbConfigId) {
        ppdbConds.push(eq(ppdbJalur.configId, params.ppdbConfigId));
      }

      const acceptedRows = await db
        .select({
          pendaftarId: ppdbPendaftar.id,
          noPendaftaran: ppdbPendaftar.noPendaftaran,
          nisn: ppdbPendaftar.nisn,
          namaLengkap: ppdbDataDiri.namaLengkap,
          jenisKelamin: ppdbDataDiri.jenisKelamin,
          asalSekolah: ppdbDataSekolah.namaSekolah,
          jalurNama: ppdbJalur.namaJalur,
          configTahun: ppdbConfig.tahunAjaran,
          daftarUlangStatus: ppdbDaftarUlang.status,
        })
        .from(ppdbPendaftar)
        .innerJoin(ppdbJalur, eq(ppdbPendaftar.jalurId, ppdbJalur.id))
        .innerJoin(ppdbConfig, eq(ppdbJalur.configId, ppdbConfig.id))
        .leftJoin(ppdbDataDiri, eq(ppdbPendaftar.id, ppdbDataDiri.pendaftarId))
        .leftJoin(ppdbDataSekolah, eq(ppdbPendaftar.id, ppdbDataSekolah.pendaftarId))
        .leftJoin(ppdbDaftarUlang, eq(ppdbPendaftar.id, ppdbDaftarUlang.pendaftarId))
        .where(and(...ppdbConds))
        .orderBy(asc(ppdbDataDiri.namaLengkap));

      ppdbCandidates = acceptedRows
        .filter((p) => {
          const cleanNisn = String(p.nisn || "").trim();
          if (enrolledPpdbIds.has(p.pendaftarId)) return false;
          if (cleanNisn && enrolledNisns.has(cleanNisn)) return false;
          if (q) {
            const match =
              String(p.namaLengkap || "").toLowerCase().includes(q) ||
              cleanNisn.toLowerCase().includes(q) ||
              String(p.noPendaftaran || "").toLowerCase().includes(q);
            if (!match) return false;
          }
          return true;
        })
        .map((p) => ({
          candidateKey: `ppdb:${p.pendaftarId}`,
          kind: "ppdb" as const,
          studentId: null,
          ppdbPendaftarId: p.pendaftarId,
          fullName: p.namaLengkap || p.noPendaftaran,
          nis: "-",
          nisn: p.nisn,
          gender: p.jenisKelamin || "-",
          sourceLabel: `PPDB Diterima (${p.jalurNama} • ${p.configTahun})`,
          asalSekolah: p.asalSekolah || null,
          daftarUlangStatus: p.daftarUlangStatus || "belum_daftar_ulang",
          jalurNama: p.jalurNama || null,
        }));
    }

    return {
      period,
      ppdbConfigs: configs.map((c) => ({
        id: c.id,
        tahunAjaran: c.tahunAjaran,
        namaSistem: c.namaSistem,
        isActive: c.isActive,
      })),
      counts: {
        total: ppdbCandidates.length + studentCandidates.length,
        ppdb: ppdbCandidates.length,
        nis: studentCandidates.filter((s) => s.sourceLabel === "Bank NIS").length,
        otherStudents: studentCandidates.filter((s) => s.sourceLabel !== "Bank NIS").length,
      },
      candidates: [...ppdbCandidates, ...studentCandidates],
    };
  }

  /**
   * Helper internal: konversi pendaftar PPDB `diterima` menjadi `student_profiles`
   * dengan tetap menjaga keunikan `nisn` + menyalin biodata diri, ortu, & asal sekolah.
   */
  private static async convertPpdbPendaftarToStudentId(
    tx: any,
    pendaftarId: string,
    entryAcademicYearId: string
  ): Promise<string> {
    const [pendaftar] = await tx
      .select()
      .from(ppdbPendaftar)
      .where(eq(ppdbPendaftar.id, pendaftarId))
      .limit(1);
    if (!pendaftar) {
      throw new ClassRombelValidationError("Data pendaftar PPDB tidak ditemukan.", 404);
    }
    if (pendaftar.status !== "diterima") {
      throw new ClassRombelValidationError(`Pendaftar ${pendaftar.noPendaftaran} belum berstatus Diterima.`, 400);
    }

    const [dataDiri] = await tx.select().from(ppdbDataDiri).where(eq(ppdbDataDiri.pendaftarId, pendaftarId)).limit(1);
    const [dataSekolah] = await tx
      .select()
      .from(ppdbDataSekolah)
      .where(eq(ppdbDataSekolah.pendaftarId, pendaftarId))
      .limit(1);
    const [daftarUlang] = await tx
      .select()
      .from(ppdbDaftarUlang)
      .where(eq(ppdbDaftarUlang.pendaftarId, pendaftarId))
      .limit(1);

    const [existingByPpdbOrNisn] = await tx
      .select({ id: studentProfiles.id })
      .from(studentProfiles)
      .where(
        or(
          eq(studentProfiles.ppdbPendaftarId, pendaftarId),
          eq(studentProfiles.nisn, pendaftar.nisn)
        )
      )
      .limit(1);

    if (existingByPpdbOrNisn) {
      await tx
        .update(studentProfiles)
        .set({
          ppdbPendaftarId: pendaftarId,
          status: "active",
          entryAcademicYearId,
          updatedAt: new Date(),
        })
        .where(eq(studentProfiles.id, existingByPpdbOrNisn.id));
      return existingByPpdbOrNisn.id;
    }

    const [created] = await tx
      .insert(studentProfiles)
      .values({
        fullName: dataDiri?.namaLengkap || pendaftar.noPendaftaran,
        nisn: pendaftar.nisn,
        nik: dataDiri?.nik || null,
        birthPlace: dataDiri?.tempatLahir || null,
        birthDate: dataDiri?.tanggalLahir || null,
        gender: dataDiri?.jenisKelamin || null,
        address: dataDiri?.alamat || null,
        photoUrl: daftarUlang?.photoUrl || null,
        status: "active",
        entryAcademicYearId,
        ppdbPendaftarId: pendaftarId,
        createdSource: "ppdb",
      })
      .returning({ id: studentProfiles.id });

    const studentId = created.id;

    if (dataDiri) {
      const parentsToInsert: any[] = [];
      if (dataDiri.namaAyah) {
        parentsToInsert.push({
          studentId,
          type: "ayah",
          name: dataDiri.namaAyah,
          pekerjaan: dataDiri.pekerjaanAyah || null,
          phone: dataDiri.noHpOrtu || null,
        });
      }
      if (dataDiri.namaIbu) {
        parentsToInsert.push({
          studentId,
          type: "ibu",
          name: dataDiri.namaIbu,
          pekerjaan: dataDiri.pekerjaanIbu || null,
          phone: dataDiri.noHpOrtu || null,
        });
      }
      if (parentsToInsert.length > 0) {
        await tx.insert(parentProfiles).values(parentsToInsert);
      }
    }

    if (dataSekolah?.namaSekolah) {
      await tx.insert(educationHistory).values({
        studentId,
        previousSchoolName: dataSekolah.namaSekolah,
      });
    }

    return studentId;
  }

  /**
   * Memetakan gabungan siswa (`studentIds`) & pendaftar PPDB Diterima (`ppdbPendaftarIds`)
   * ke rombel tujuan dengan validasi Blokir Keras Kuota.
   */
  static async mapCandidatesToClass(
    classId: string,
    input: {
      studentIds?: string[];
      ppdbPendaftarIds?: string[];
      academicYearId?: string;
      semester?: string;
    }
  ) {
    const period = await resolvePeriodByYearOrActive({
      academicYearId: input.academicYearId,
      semester: input.semester,
    });
    if (!period) throw new ClassRombelValidationError("Periode akademik belum tersedia.", 400);

    await AcademicPeriodService.assertSemesterUnlocked({
      academicYearId: period.academicYearId,
      semester: period.semester,
    });

    const clsMeta = await ClassService.getEffectiveClassCapacity(classId, period);
    if (!clsMeta) throw new ClassRombelValidationError("Rombel tujuan tidak ditemukan.", 404);

    const sIds = Array.from(new Set(input.studentIds || [])).filter(Boolean);
    const pIds = Array.from(new Set(input.ppdbPendaftarIds || [])).filter(Boolean);
    const totalAdding = sIds.length + pIds.length;
    if (totalAdding === 0) {
      throw new ClassRombelValidationError("Pilih minimal satu siswa atau pendaftar PPDB.", 400);
    }

    const existingRows = await db
      .select({ studentId: studentEnrollments.studentId })
      .from(studentEnrollments)
      .where(
        and(
          eq(studentEnrollments.classId, classId),
          eq(studentEnrollments.academicYearId, period.academicYearId),
          eq(studentEnrollments.semester, period.semester),
          eq(studentEnrollments.isActive, true)
        )
      );
    const currentSet = new Set(existingRows.map((r) => r.studentId));
    const uniqueNonPresentSIds = sIds.filter((id) => !currentSet.has(id));
    const effectiveAdding = uniqueNonPresentSIds.length + pIds.length;

    const quotaCheck = evaluateClassQuotaHardLimit({
      className: clsMeta.className,
      currentActiveCount: currentSet.size,
      addingCount: effectiveAdding,
      kapasitas: clsMeta.kapasitas,
    });
    if (!quotaCheck.allowed) {
      throw new ClassRombelValidationError(quotaCheck.errorMessage || "Kuota rombel penuh.", 400, "QUOTA_EXCEEDED");
    }

    const activeSystem = await getSystemActivePeriodKey();
    const isTargetSystemActive =
      Boolean(activeSystem) &&
      activeSystem!.academicYearId === period.academicYearId &&
      activeSystem!.semester === period.semester;

    const todayYmd = new Date().toISOString().slice(0, 10);
    let mappedCount = 0;

    await db.transaction(async (tx) => {
      const convertedIds: string[] = [];
      for (const pid of pIds) {
        const sid = await ClassMemberService.convertPpdbPendaftarToStudentId(tx, pid, period.academicYearId);
        convertedIds.push(sid);
      }

      const allStudentIds = Array.from(new Set([...uniqueNonPresentSIds, ...convertedIds]));

      // Verify none of them already has another active rombel in this period
      if (allStudentIds.length > 0) {
        const conflicts = await tx
          .select({
            studentId: studentEnrollments.studentId,
            classId: studentEnrollments.classId,
            className: classes.name,
            fullName: studentProfiles.fullName,
          })
          .from(studentEnrollments)
          .innerJoin(studentProfiles, eq(studentEnrollments.studentId, studentProfiles.id))
          .leftJoin(classes, eq(studentEnrollments.classId, classes.id))
          .where(
            and(
              inArray(studentEnrollments.studentId, allStudentIds),
              eq(studentEnrollments.academicYearId, period.academicYearId),
              eq(studentEnrollments.semester, period.semester),
              eq(studentEnrollments.isActive, true)
            )
          );
        const otherClassConflicts = conflicts.filter((c) => c.classId && c.classId !== classId);
        if (otherClassConflicts.length > 0) {
          throw new ClassRombelValidationError(
            `${otherClassConflicts[0].fullName || "Siswa"} sudah terdaftar di rombel ${otherClassConflicts[0].className}.`,
            409,
            "DUPLICATE_ACTIVE_ENROLLMENT"
          );
        }
      }

      for (const sid of allStudentIds) {
        if (currentSet.has(sid)) continue;
        await upsertStudentEnrollmentForPeriod({
          studentId: sid,
          classId,
          academicYearId: period.academicYearId,
          semester: period.semester,
          enrollmentStatus: "aktif",
          tanggalMasuk: todayYmd,
          txDb: tx,
        });
        if (isTargetSystemActive) {
          await tx
            .update(studentProfiles)
            .set({
              classId,
              className: clsMeta.className,
              status: "active",
              updatedAt: new Date(),
            })
            .where(eq(studentProfiles.id, sid));
        }
        mappedCount++;
      }
    });

    return {
      success: true,
      mappedCount,
      convertedPpdbCount: pIds.length,
      className: clsMeta.className,
      kapasitas: clsMeta.kapasitas,
    };
  }

  /**
   * Distribusi otomatis kandidat ke beberapa rombel sekaligus (round-robin seimbang L/P)
   * sambil mematuhi Blokir Keras Kuota setiap rombel.
   */
  static async autoDistributeCandidates(input: {
    targetClassIds: string[];
    studentIds?: string[];
    ppdbPendaftarIds?: string[];
    academicYearId?: string;
    semester?: string;
  }) {
    const period = await resolvePeriodByYearOrActive({
      academicYearId: input.academicYearId,
      semester: input.semester,
    });
    if (!period) throw new ClassRombelValidationError("Periode akademik belum tersedia.", 400);

    await AcademicPeriodService.assertSemesterUnlocked({
      academicYearId: period.academicYearId,
      semester: period.semester,
    });

    const targetIds = Array.from(new Set(input.targetClassIds || [])).filter(Boolean);
    if (targetIds.length === 0) {
      throw new ClassRombelValidationError("Pilih minimal satu rombel tujuan untuk distribusi.", 400);
    }

    const sIds = Array.from(new Set(input.studentIds || [])).filter(Boolean);
    const pIds = Array.from(new Set(input.ppdbPendaftarIds || [])).filter(Boolean);
    if (sIds.length + pIds.length === 0) {
      throw new ClassRombelValidationError("Pilih minimal satu kandidat siswa atau PPDB.", 400);
    }

    // Load target class capacities and active member counts
    const allClassRows = await ClassService.getAllClasses({
      academicYearId: period.academicYearId,
      semester: period.semester,
    });
    const targetBuckets = targetIds
      .map((cid) => allClassRows.find((c) => c.id === cid))
      .filter(Boolean)
      .map((c: any) => ({
        id: c.id,
        name: c.name,
        kapasitas: resolveEffectiveClassQuota(c.kapasitas),
        currentCount: c.activeStudentCount || 0,
      }));

    if (targetBuckets.length === 0) {
      throw new ClassRombelValidationError("Rombel tujuan tidak ditemukan.", 404);
    }

    const [stuRows, ppdbRows] = await Promise.all([
      sIds.length > 0
        ? db
            .select({ id: studentProfiles.id, fullName: studentProfiles.fullName, gender: studentProfiles.gender })
            .from(studentProfiles)
            .where(inArray(studentProfiles.id, sIds))
        : Promise.resolve([]),
      pIds.length > 0
        ? db
            .select({
              pendaftarId: ppdbPendaftar.id,
              namaLengkap: ppdbDataDiri.namaLengkap,
              jenisKelamin: ppdbDataDiri.jenisKelamin,
            })
            .from(ppdbPendaftar)
            .leftJoin(ppdbDataDiri, eq(ppdbPendaftar.id, ppdbDataDiri.pendaftarId))
            .where(inArray(ppdbPendaftar.id, pIds))
        : Promise.resolve([]),
    ]);

    const distributable = [
      ...stuRows.map((s) => ({ candidateKey: `student:${s.id}`, name: s.fullName, gender: s.gender })),
      ...ppdbRows.map((p) => ({ candidateKey: `ppdb:${p.pendaftarId}`, name: p.namaLengkap, gender: p.jenisKelamin })),
    ];

    const plan = computeBalancedDistribution({
      candidates: distributable,
      targetClasses: targetBuckets,
    });

    if (plan.placements.length === 0) {
      throw new ClassRombelValidationError(
        "Seluruh rombel tujuan yang dipilih sudah mencapai batas kuota maksimal.",
        400,
        "QUOTA_EXCEEDED"
      );
    }

    const activeSystem = await getSystemActivePeriodKey();
    const isTargetSystemActive =
      Boolean(activeSystem) &&
      activeSystem!.academicYearId === period.academicYearId &&
      activeSystem!.semester === period.semester;
    const todayYmd = new Date().toISOString().slice(0, 10);

    await db.transaction(async (tx) => {
      for (const p of plan.placements) {
        let studentId: string;
        if (p.candidateKey.startsWith("ppdb:")) {
          const ppdbId = p.candidateKey.slice("ppdb:".length);
          studentId = await ClassMemberService.convertPpdbPendaftarToStudentId(tx, ppdbId, period.academicYearId);
        } else {
          studentId = p.candidateKey.slice("student:".length);
        }

        await upsertStudentEnrollmentForPeriod({
          studentId,
          classId: p.classId,
          academicYearId: period.academicYearId,
          semester: period.semester,
          enrollmentStatus: "aktif",
          tanggalMasuk: todayYmd,
          txDb: tx,
        });

        if (isTargetSystemActive) {
          await tx
            .update(studentProfiles)
            .set({
              classId: p.classId,
              className: p.className,
              status: "active",
              updatedAt: new Date(),
            })
            .where(eq(studentProfiles.id, studentId));
        }
      }
    });

    return {
      success: true,
      placedCount: plan.placements.length,
      unplacedCount: plan.unplaced.length,
      summaryByClass: plan.summaryByClass,
    };
  }
}
