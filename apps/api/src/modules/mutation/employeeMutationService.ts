import { and, desc, eq, ilike, isNull, ne, or } from "drizzle-orm";
import { db } from "../../db";
import {
  classHomeroomAssignments,
  classes,
  distribusiJam,
  employeeMutationRecords,
  employees,
  gwPenugasanGuruWali,
  jadwalUjian,
  kbkBkBinaanKelas,
  kbkPiketJadwal,
  lkhWorkSchedules,
  masterSubjects,
  panitiaUjian,
  penugasanPengawas,
  teachingSubjects,
  tugasTambahan,
  tugasTambahanMaster,
  ujian,
  user as userTable,
} from "../../db/schema";
import {
  getSystemActivePeriodKey,
  resolvePeriodByYearOrActive,
} from "../academic-periods/enrollmentSync";
import { AcademicPeriodService } from "../academic-periods/service";
import { resolveMutationPeriodForDate } from "./periodSync";

export const EMPLOYEE_MUTATION_REASON_OPTIONS = [
  { code: "GTK_MASUK_BARU", type: "masuk", label: "Pengangkatan / Mutasi Masuk Baru" },
  { code: "GTK_MUTASI_KELUAR", type: "keluar", label: "Mutasi Keluar / Pindah Tugas" },
  { code: "GTK_PENSIUN", type: "pensiun", label: "Pensiun / Purnabakti" },
  { code: "GTK_BERHENTI", type: "keluar", label: "Mengundurkan Diri / Habis Kontrak" },
  { code: "GTK_WAFAT", type: "wafat", label: "Wafat / Meninggal Dunia" },
  { code: "GTK_PROMOSI_JABATAN", type: "mutasi_jabatan", label: "Promosi / Mutasi Jabatan Internal" },
] as const;

export interface ActiveDutyItem {
  category: "wali_kelas" | "kbm" | "tugas_tambahan" | "guru_wali" | "piket_bk" | "ujian" | "lkh";
  label: string;
  count: number;
  details: string[];
}

export interface ActiveDutiesSummary {
  hasActiveDuties: boolean;
  totalActiveCount: number;
  items: ActiveDutyItem[];
}

/**
 * Pure helper (unit-testable): formats raw dependency rows across 6 educational subsystems
 * into structured warnings before processing Employee Exit / Retirement.
 */
export function summarizeEmployeeActiveDuties(raw: {
  homeroomClasses: string[];
  teachingSubjectCount: number;
  distribusiJamCount: number;
  tugasTambahanNames: string[];
  guruWaliCount: number;
  piketCount: number;
  bkBinaanCount: number;
  ujianNames: string[];
  lkhCount: number;
}): ActiveDutiesSummary {
  const items: ActiveDutyItem[] = [];

  if (raw.homeroomClasses.length > 0) {
    items.push({
      category: "wali_kelas",
      label: "Wali Kelas Aktif",
      count: raw.homeroomClasses.length,
      details: raw.homeroomClasses,
    });
  }

  const kbmCount = raw.teachingSubjectCount + raw.distribusiJamCount;
  if (kbmCount > 0) {
    const details: string[] = [];
    if (raw.distribusiJamCount > 0) details.push(`${raw.distribusiJamCount} alokasi KBM semester berjalan`);
    if (raw.teachingSubjectCount > 0) details.push(`${raw.teachingSubjectCount} jadwal mengajar aktif`);
    items.push({
      category: "kbm",
      label: "Jadwal Mengajar & Distribusi KBM",
      count: kbmCount,
      details,
    });
  }

  if (raw.tugasTambahanNames.length > 0) {
    items.push({
      category: "tugas_tambahan",
      label: "Tugas Tambahan KBM",
      count: raw.tugasTambahanNames.length,
      details: raw.tugasTambahanNames,
    });
  }

  if (raw.guruWaliCount > 0) {
    items.push({
      category: "guru_wali",
      label: "Guru Wali (Pendampingan Murid)",
      count: raw.guruWaliCount,
      details: [`${raw.guruWaliCount} murid bimbingan berstatus aktif`],
    });
  }

  const piketBkCount = raw.piketCount + raw.bkBinaanCount;
  if (piketBkCount > 0) {
    const details: string[] = [];
    if (raw.piketCount > 0) details.push(`${raw.piketCount} jadwal Guru Piket`);
    if (raw.bkBinaanCount > 0) details.push(`${raw.bkBinaanCount} kelas binaan BK`);
    items.push({
      category: "piket_bk",
      label: "Jadwal Piket & Binaan BK",
      count: piketBkCount,
      details,
    });
  }

  if (raw.ujianNames.length > 0) {
    items.push({
      category: "ujian",
      label: "Panitia / Pengawas Ujian Aktif",
      count: raw.ujianNames.length,
      details: raw.ujianNames,
    });
  }

  if (raw.lkhCount > 0) {
    items.push({
      category: "lkh",
      label: "Jadwal Kerja Rutin LKH",
      count: raw.lkhCount,
      details: [`${raw.lkhCount} template jadwal aktif`],
    });
  }

  const totalActiveCount = items.reduce((acc, it) => acc + it.count, 0);
  return {
    hasActiveDuties: items.length > 0,
    totalActiveCount,
    items,
  };
}

export function mapEmployeeMutationTypeToStatus(type: string): string {
  const t = String(type || "").toLowerCase();
  if (t === "pensiun") return "pensiun";
  if (t === "wafat") return "wafat";
  if (t === "keluar") return "mutasi_keluar";
  return "active";
}

export class EmployeeMutationService {
  static async getActiveDuties(employeeId: string): Promise<ActiveDutiesSummary> {
    const activePeriod = await getSystemActivePeriodKey();

    const [
      homeroomAssignRows,
      legacyHomeroomRows,
      tsRows,
      distRows,
      tugasRows,
      gwRows,
      piketRows,
      bkRows,
      panitiaRows,
      pengawasRows,
      lkhRows,
    ] = await Promise.all([
      activePeriod
        ? db
            .select({ className: classes.name })
            .from(classHomeroomAssignments)
            .innerJoin(classes, eq(classHomeroomAssignments.classId, classes.id))
            .where(
              and(
                eq(classHomeroomAssignments.employeeId, employeeId),
                eq(classHomeroomAssignments.academicYearId, activePeriod.academicYearId),
                eq(classHomeroomAssignments.semester, activePeriod.semester),
                eq(classHomeroomAssignments.isActive, true)
              )
            )
        : Promise.resolve([]),
      db.select({ className: classes.name }).from(classes).where(eq(classes.homeroomTeacherId, employeeId)),
      db
        .select({ id: teachingSubjects.id, subjectName: masterSubjects.nama })
        .from(teachingSubjects)
        .leftJoin(masterSubjects, eq(teachingSubjects.subjectId, masterSubjects.id))
        .where(and(eq(teachingSubjects.employeeId, employeeId), eq(teachingSubjects.isActive, true))),
      activePeriod
        ? db
            .select({ id: distribusiJam.id })
            .from(distribusiJam)
            .where(
              and(
                eq(distribusiJam.guruId, employeeId),
                eq(distribusiJam.academicYearId, activePeriod.academicYearId),
                eq(distribusiJam.semester, activePeriod.semester)
              )
            )
        : Promise.resolve([]),
      activePeriod
        ? db
            .select({ namaTugas: tugasTambahanMaster.namaTugas })
            .from(tugasTambahan)
            .leftJoin(tugasTambahanMaster, eq(tugasTambahan.masterId, tugasTambahanMaster.id))
            .where(
              and(
                eq(tugasTambahan.guruId, employeeId),
                eq(tugasTambahan.academicYearId, activePeriod.academicYearId),
                eq(tugasTambahan.semester, activePeriod.semester)
              )
            )
        : Promise.resolve([]),
      db
        .select({ id: gwPenugasanGuruWali.id })
        .from(gwPenugasanGuruWali)
        .where(and(eq(gwPenugasanGuruWali.guruEmployeeId, employeeId), eq(gwPenugasanGuruWali.status, "aktif"))),
      db
        .select({ id: kbkPiketJadwal.id })
        .from(kbkPiketJadwal)
        .where(and(eq(kbkPiketJadwal.employeeId, employeeId), eq(kbkPiketJadwal.isActive, true))),
      activePeriod
        ? db
            .select({ id: kbkBkBinaanKelas.id })
            .from(kbkBkBinaanKelas)
            .where(
              and(
                eq(kbkBkBinaanKelas.employeeId, employeeId),
                eq(kbkBkBinaanKelas.academicYearId, activePeriod.academicYearId)
              )
            )
        : Promise.resolve([]),
      db
        .select({ namaUjian: ujian.namaUjian })
        .from(panitiaUjian)
        .innerJoin(ujian, eq(panitiaUjian.ujianId, ujian.id))
        .where(and(eq(panitiaUjian.pegawaiId, employeeId), eq(ujian.status, "aktif"))),
      db
        .select({ namaUjian: ujian.namaUjian })
        .from(penugasanPengawas)
        .innerJoin(jadwalUjian, eq(penugasanPengawas.jadwalId, jadwalUjian.id))
        .innerJoin(ujian, eq(jadwalUjian.ujianId, ujian.id))
        .where(and(eq(penugasanPengawas.pengawasId, employeeId), eq(ujian.status, "aktif"))),
      db
        .select({ id: lkhWorkSchedules.id })
        .from(lkhWorkSchedules)
        .where(
          and(
            eq(lkhWorkSchedules.employeeId, employeeId),
            eq(lkhWorkSchedules.isActive, true),
            isNull(lkhWorkSchedules.deletedAt)
          )
        ),
    ]);

    const homeroomClasses = Array.from(
      new Set([
        ...homeroomAssignRows.map((r) => r.className),
        ...(homeroomAssignRows.length === 0 ? legacyHomeroomRows.map((r) => r.className) : []),
      ])
    ).filter(Boolean);

    const ujianNames = Array.from(
      new Set([...panitiaRows.map((r) => `Panitia: ${r.namaUjian}`), ...pengawasRows.map((r) => `Pengawas: ${r.namaUjian}`)])
    );

    return summarizeEmployeeActiveDuties({
      homeroomClasses,
      teachingSubjectCount: tsRows.length,
      distribusiJamCount: distRows.length,
      tugasTambahanNames: tugasRows.map((r) => r.namaTugas || "Tugas Tambahan").filter(Boolean),
      guruWaliCount: gwRows.length,
      piketCount: piketRows.length,
      bkBinaanCount: bkRows.length,
      ujianNames,
      lkhCount: lkhRows.length,
    });
  }

  static async list(params?: {
    academicYearId?: string;
    semester?: string;
    includeAll?: boolean;
    type?: string;
    search?: string;
  }) {
    const conds: any[] = [ne(employeeMutationRecords.status, "batal"), isNull(employeeMutationRecords.deletedAt)];

    if (!params?.includeAll) {
      const resolved = await resolvePeriodByYearOrActive({
        academicYearId: params?.academicYearId,
        semester: params?.semester,
      });
      if (resolved) {
        conds.push(eq(employeeMutationRecords.academicYearId, resolved.academicYearId));
        conds.push(eq(employeeMutationRecords.semester, resolved.semester));
      }
    }

    if (params?.type && params.type !== "all") {
      conds.push(eq(employeeMutationRecords.type, params.type));
    }

    if (params?.search) {
      const q = `%${params.search.trim()}%`;
      conds.push(
        or(
          ilike(employees.name, q),
          ilike(employees.nip, q),
          ilike(employeeMutationRecords.skNumber, q)
        )
      );
    }

    return db
      .select({
        id: employeeMutationRecords.id,
        employeeId: employeeMutationRecords.employeeId,
        type: employeeMutationRecords.type,
        reasonCode: employeeMutationRecords.reasonCode,
        effectiveDate: employeeMutationRecords.effectiveDate,
        skNumber: employeeMutationRecords.skNumber,
        originInstitution: employeeMutationRecords.originInstitution,
        destinationInstitution: employeeMutationRecords.destinationInstitution,
        reason: employeeMutationRecords.reason,
        handoverNotes: employeeMutationRecords.handoverNotes,
        academicYearId: employeeMutationRecords.academicYearId,
        semester: employeeMutationRecords.semester,
        status: employeeMutationRecords.status,
        createdAt: employeeMutationRecords.createdAt,
        employee: {
          id: employees.id,
          name: employees.name,
          nip: employees.nip,
          type: employees.type,
          employmentStatus: employees.employmentStatus,
          position: employees.position,
          rank: employees.rank,
          grade: employees.grade,
          status: employees.status,
        },
      })
      .from(employeeMutationRecords)
      .innerJoin(employees, eq(employeeMutationRecords.employeeId, employees.id))
      .where(and(...conds))
      .orderBy(desc(employeeMutationRecords.effectiveDate), desc(employeeMutationRecords.createdAt));
  }

  static async createMutasiMasuk(
    input: {
      employeeId?: string;
      name?: string;
      nip?: string;
      employeeType?: string;
      employmentStatus?: string;
      position?: string;
      rank?: string;
      grade?: string;
      gender?: string;
      birthPlace?: string;
      birthDate?: string;
      task?: string;
      phone?: string;
      tmtMasuk?: string;
      effectiveDate?: string;
      skNumber?: string;
      originInstitution?: string;
      reason?: string;
      academicYearId?: string;
      semester?: string;
    },
    userId?: string | null
  ) {
    const period = await resolveMutationPeriodForDate({
      academicYearId: input.academicYearId,
      semester: input.semester,
      effectiveDate: input.effectiveDate || input.tmtMasuk,
    });
    if (!period) throw new Error("Periode akademik aktif belum ditetapkan.");

    await AcademicPeriodService.assertSemesterUnlocked({
      academicYearId: period.academicYearId,
      semester: period.semester,
    });

    const effDate = (input.effectiveDate || input.tmtMasuk || new Date().toISOString().slice(0, 10)).slice(0, 10);

    return db.transaction(async (tx) => {
      let targetEmpId = input.employeeId || null;

      if (!targetEmpId) {
        if (!input.name?.trim() || !input.nip?.trim()) {
          throw new Error("Nama lengkap dan NIP/NUPTK/NPK pegawai wajib diisi.");
        }
        const [dup] = await tx
          .select({ id: employees.id })
          .from(employees)
          .where(eq(employees.nip, input.nip.trim()))
          .limit(1);

        if (dup) {
          targetEmpId = dup.id;
          await tx
            .update(employees)
            .set({
              status: "active",
              deletedAt: null,
              employmentStatus: input.employmentStatus || "GTT/Honorer",
              tmtMasuk: effDate,
              skPengangkatan: input.skNumber || null,
              updatedAt: new Date(),
            })
            .where(eq(employees.id, dup.id));
        } else {
          const [insertedEmp] = await tx
            .insert(employees)
            .values({
              name: input.name.trim(),
              nip: input.nip.trim(),
              type: input.employeeType || "Guru",
              employmentStatus: input.employmentStatus || "GTT/Honorer",
              position: input.position || null,
              rank: input.rank || null,
              grade: input.grade || null,
              gender: input.gender || null,
              birthPlace: input.birthPlace || null,
              birthDate: input.birthDate || null,
              task: input.task || null,
              phone: input.phone || null,
              tmtMasuk: effDate,
              skPengangkatan: input.skNumber || null,
              status: "active",
            })
            .returning();
          targetEmpId = insertedEmp.id;
        }
      } else {
        await tx
          .update(employees)
          .set({
            status: "active",
            deletedAt: null,
            tmtMasuk: effDate,
            ...(input.skNumber ? { skPengangkatan: input.skNumber } : {}),
            ...(input.employmentStatus ? { employmentStatus: input.employmentStatus } : {}),
            updatedAt: new Date(),
          })
          .where(eq(employees.id, targetEmpId));
      }

      const [record] = await tx
        .insert(employeeMutationRecords)
        .values({
          employeeId: targetEmpId,
          type: "masuk",
          reasonCode: "GTK_MASUK_BARU",
          effectiveDate: effDate,
          skNumber: input.skNumber || null,
          originInstitution: input.originInstitution || null,
          reason: input.reason || "Mutasi masuk / penempatan baru GTK",
          academicYearId: period.academicYearId,
          semester: period.semester,
          status: "aktif",
          createdBy: userId || null,
        })
        .returning();

      return record;
    });
  }

  static async createMutasiKeluarOrJabatan(
    input: {
      employeeId: string;
      type: "keluar" | "pensiun" | "wafat" | "mutasi_jabatan";
      reasonCode?: string;
      effectiveDate?: string;
      skNumber?: string;
      destinationInstitution?: string;
      newPosition?: string;
      reason?: string;
      handoverNotes?: string;
      confirmWithReleaseDuties?: boolean;
      autoReleaseDuties?: boolean;
      deactivateUserAccount?: boolean;
      academicYearId?: string;
      semester?: string;
    },
    userId?: string | null
  ) {
    if (!input.employeeId) throw new Error("Pegawai wajib dipilih.");

    const period = await resolveMutationPeriodForDate({
      academicYearId: input.academicYearId,
      semester: input.semester,
      effectiveDate: input.effectiveDate,
    });
    if (!period) throw new Error("Periode akademik aktif belum ditetapkan.");

    await AcademicPeriodService.assertSemesterUnlocked({
      academicYearId: period.academicYearId,
      semester: period.semester,
    });

    const [emp] = await db.select().from(employees).where(eq(employees.id, input.employeeId)).limit(1);
    if (!emp) throw new Error("Data pegawai tidak ditemukan.");

    const isLeaving = ["keluar", "pensiun", "wafat"].includes(input.type);
    const activeDuties = isLeaving
      ? await this.getActiveDuties(input.employeeId)
      : { hasActiveDuties: false, totalActiveCount: 0, items: [] };

    if (isLeaving && activeDuties.hasActiveDuties && !input.confirmWithReleaseDuties) {
      const err: any = new Error(
        `Pegawai ${emp.name} masih memiliki ${activeDuties.totalActiveCount} tugas aktif (${activeDuties.items.map((i) => i.label).join(", ")}). Mohon konfirmasi pengalihan tugas.`
      );
      err.statusCode = 409;
      err.code = "ACTIVE_DUTIES_EXIST";
      err.duties = activeDuties;
      throw err;
    }

    const effDate = (input.effectiveDate || new Date().toISOString().slice(0, 10)).slice(0, 10);

    return db.transaction(async (tx) => {
      if (isLeaving) {
        if (input.autoReleaseDuties) {
          await tx
            .update(classHomeroomAssignments)
            .set({ isActive: false, updatedAt: new Date() })
            .where(
              and(
                eq(classHomeroomAssignments.employeeId, emp.id),
                eq(classHomeroomAssignments.academicYearId, period.academicYearId),
                eq(classHomeroomAssignments.semester, period.semester)
              )
            );
          await tx
            .update(classes)
            .set({ homeroomTeacherId: null, updatedAt: new Date() })
            .where(eq(classes.homeroomTeacherId, emp.id));
          await tx
            .update(teachingSubjects)
            .set({ isActive: false, updatedAt: new Date() })
            .where(eq(teachingSubjects.employeeId, emp.id));
          await tx
            .update(kbkPiketJadwal)
            .set({ isActive: false })
            .where(eq(kbkPiketJadwal.employeeId, emp.id));
          await tx
            .update(lkhWorkSchedules)
            .set({ isActive: false, updatedAt: new Date() })
            .where(eq(lkhWorkSchedules.employeeId, emp.id));
        }

        const nextStatus = mapEmployeeMutationTypeToStatus(input.type);
        await tx
          .update(employees)
          .set({ status: nextStatus, updatedAt: new Date() })
          .where(eq(employees.id, emp.id));

        if (input.deactivateUserAccount && emp.userId) {
          await tx
            .update(userTable)
            .set({
              banned: true,
              banReason: `Mutasi GTK (${input.type}) per ${effDate}`,
              updatedAt: new Date(),
            })
            .where(eq(userTable.id, emp.userId));
        }
      } else if (input.type === "mutasi_jabatan" && input.newPosition) {
        await tx
          .update(employees)
          .set({ position: input.newPosition.trim(), updatedAt: new Date() })
          .where(eq(employees.id, emp.id));
      }

      const [record] = await tx
        .insert(employeeMutationRecords)
        .values({
          employeeId: emp.id,
          type: input.type,
          reasonCode: input.reasonCode || (input.type === "pensiun" ? "GTK_PENSIUN" : input.type === "wafat" ? "GTK_WAFAT" : input.type === "mutasi_jabatan" ? "GTK_PROMOSI_JABATAN" : "GTK_MUTASI_KELUAR"),
          effectiveDate: effDate,
          skNumber: input.skNumber || null,
          destinationInstitution: input.destinationInstitution || null,
          reason: input.reason || null,
          handoverNotes: input.handoverNotes || null,
          academicYearId: period.academicYearId,
          semester: period.semester,
          status: "aktif",
          createdBy: userId || null,
        })
        .returning();

      return { record, activeDuties };
    });
  }

  static async softCancel(id: string) {
    const [existing] = await db
      .select()
      .from(employeeMutationRecords)
      .where(eq(employeeMutationRecords.id, id))
      .limit(1);
    if (!existing) throw new Error("Catatan mutasi pegawai tidak ditemukan.");

    if (existing.academicYearId && existing.semester) {
      await AcademicPeriodService.assertSemesterUnlocked({
        academicYearId: existing.academicYearId,
        semester: existing.semester,
      });
    }

    const active = await getSystemActivePeriodKey();
    const isTargetActive =
      !existing.academicYearId ||
      (active && existing.academicYearId === active.academicYearId && existing.semester === active.semester);

    return db.transaction(async (tx) => {
      const [cancelled] = await tx
        .update(employeeMutationRecords)
        .set({ status: "batal", deletedAt: new Date(), updatedAt: new Date() })
        .where(eq(employeeMutationRecords.id, id))
        .returning();

      if (isTargetActive && ["keluar", "pensiun", "wafat"].includes(existing.type)) {
        await tx
          .update(employees)
          .set({ status: "active", deletedAt: null, updatedAt: new Date() })
          .where(eq(employees.id, existing.employeeId));
      }

      return cancelled;
    });
  }
}
