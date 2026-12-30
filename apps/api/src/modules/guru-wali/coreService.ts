import { and, desc, eq, inArray, or } from "drizzle-orm";
import { db } from "../../db";
import {
  attendanceRecords,
  bukuIndukExtracurriculars,
  bukuIndukGrades,
  bukuIndukP5,
  classes,
  employees,
  gwJurnalPendampingan,
  gwKonsultasiOrtu,
  gwMasterBeasiswa,
  gwMasterJalurSeleksi,
  gwMasterPtProdi,
  gwMonitoringPeriode,
  gwPendampinganBeasiswa,
  gwPenugasanGuruWali,
  gwPersiapanStudi,
  gwPortofolioItem,
  gwProfilMinatPotensi,
  gwProgresTarget,
  gwRencanaStudi,
  gwRiwayatPerubahanRencana,
  gwStudentSelfTokens,
  gwTargetPengembangan,
  kbkBkMasalahKasus,
  kbkPelanggaranKategori,
  kbkPelanggaranSiswa,
  kbkPenerimaanPt,
  kbkPengaturan,
  kbkPsikotesHasil,
  lkhEntries,
  masterSubjects,
  parentProfiles,
  raporNilai,
  studentProfiles,
} from "../../db/schema";
import { getActiveAcademicYear, isClassTwelveName, todayWitaStr } from "./helpers";
import { AcademicPeriodService } from "../academic-periods/service";
import { ClassService } from "../classes/service";
import {
  assertAssignedStudent,
  GuruWaliAccessProfile,
  GwAccessError,
  logGwAudit,
} from "./permissions";
import { isGuruWaliEligibleEmployeeType, MAX_TUGAS_TAMBAHAN } from "../users/roleConstants";
import {
  getMasterRolesMap,
  getRoleExclusivityMode,
  normalizeAndValidateTugasTambahan,
  parseTugasTambahanArray,
  syncEmployeeAndUserRole,
} from "../users/roleSyncService";

function inferTingkat(className?: string | null): "X" | "XI" | "XII" | "Lainnya" {
  const upper = (className || "").trim().toUpperCase();
  if (/^XII(\b|\s|-|_|\.)/.test(upper) || upper === "12") return "XII";
  if (/^XI(\b|\s|-|_|\.)/.test(upper) || upper === "11") return "XI";
  if (/^X(\b|\s|-|_|\.)/.test(upper) || upper === "10") return "X";
  return "Lainnya";
}

export class GuruWaliCoreService {
  /**
   * Dashboard KPIs, prioritas tindak lanjut, jadwal pendampingan & distribusi jalur pasca-lulus.
   */
  static async getDashboard(
    access: GuruWaliAccessProfile,
    filters: { academicYearId?: string; classLevel?: string; guruEmployeeId?: string } = {}
  ) {
    const activeAy = await getActiveAcademicYear();
    const ayId = filters.academicYearId || activeAy?.id || null;

    // Determine target assignment scope
    let assignmentWhere: any = eq(gwPenugasanGuruWali.status, "aktif");
    if (filters.guruEmployeeId && access.canViewAllAggregates) {
      assignmentWhere = and(
        eq(gwPenugasanGuruWali.status, "aktif"),
        eq(gwPenugasanGuruWali.guruEmployeeId, filters.guruEmployeeId)
      );
    } else if (!access.canViewAllAggregates || (access.isGuruWali && !filters.guruEmployeeId && !access.isKamad && !access.isWakamad && !access.isAdmin)) {
      if (!access.employeeId) {
        return {
          totalMurid: 0,
          perTingkat: { X: 0, XI: 0, XII: 0, Lainnya: 0 },
          belumProfilMinat: 0,
          belumRencanaStudi: 0,
          targetPerluPerhatian: 0,
          kesiapanStudiXiiPct: 0,
          prioritasTindakLanjut: [],
          jadwalTerdekat: [],
          sebaranJalur: [],
        };
      }
      assignmentWhere = and(
        eq(gwPenugasanGuruWali.status, "aktif"),
        eq(gwPenugasanGuruWali.guruEmployeeId, access.employeeId)
      );
    }

    const assignedRows = await db
      .select({
        penugasanId: gwPenugasanGuruWali.id,
        studentId: studentProfiles.id,
        fullName: studentProfiles.fullName,
        nisn: studentProfiles.nisn,
        className: studentProfiles.className,
        classId: studentProfiles.classId,
        guruEmployeeId: gwPenugasanGuruWali.guruEmployeeId,
        guruName: employees.name,
      })
      .from(gwPenugasanGuruWali)
      .innerJoin(studentProfiles, eq(gwPenugasanGuruWali.studentId, studentProfiles.id))
      .leftJoin(employees, eq(gwPenugasanGuruWali.guruEmployeeId, employees.id))
      .where(assignmentWhere);

    const filteredRows = assignedRows.filter((row) => {
      if (!filters.classLevel || filters.classLevel === "ALL") return true;
      return inferTingkat(row.className) === filters.classLevel;
    });

    const studentIds = filteredRows.map((r) => r.studentId);
    const perTingkat = { X: 0, XI: 0, XII: 0, Lainnya: 0 };
    for (const r of filteredRows) {
      perTingkat[inferTingkat(r.className)] += 1;
    }

    if (studentIds.length === 0) {
      return {
        totalMurid: 0,
        perTingkat,
        belumProfilMinat: 0,
        belumRencanaStudi: 0,
        targetPerluPerhatian: 0,
        kesiapanStudiXiiPct: 0,
        prioritasTindakLanjut: [],
        jadwalTerdekat: [],
        sebaranJalur: [],
      };
    }

    const [profiles, rencanas, targets, persiapanXii, jurnals, konsultasiRows] = await Promise.all([
      db.select({ studentId: gwProfilMinatPotensi.studentId, diisiMandiriAt: gwProfilMinatPotensi.diisiMandiriAt, ditinjauGwAt: gwProfilMinatPotensi.ditinjauGwAt })
        .from(gwProfilMinatPotensi)
        .where(inArray(gwProfilMinatPotensi.studentId, studentIds)),
      db.select({
        studentId: gwRencanaStudi.studentId,
        prioritasPilihan: gwRencanaStudi.prioritasPilihan,
        jalurPascaLulus: gwRencanaStudi.jalurPascaLulus,
      }).from(gwRencanaStudi).where(inArray(gwRencanaStudi.studentId, studentIds)),
      db.select({
        id: gwTargetPengembangan.id,
        studentId: gwTargetPengembangan.studentId,
        namaTarget: gwTargetPengembangan.namaTarget,
        status: gwTargetPengembangan.status,
        targetTanggal: gwTargetPengembangan.targetTanggal,
      }).from(gwTargetPengembangan).where(inArray(gwTargetPengembangan.studentId, studentIds)),
      db.select({
        studentId: gwPersiapanStudi.studentId,
        status: gwPersiapanStudi.status,
      }).from(gwPersiapanStudi).where(inArray(gwPersiapanStudi.studentId, studentIds)),
      db.select({
        id: gwJurnalPendampingan.id,
        studentId: gwJurnalPendampingan.studentId,
        topikPembahasan: gwJurnalPendampingan.topikPembahasan,
        jadwalPertemuanBerikutnya: gwJurnalPendampingan.jadwalPertemuanBerikutnya,
        perluPerhatianKhusus: gwJurnalPendampingan.perluPerhatianKhusus,
      }).from(gwJurnalPendampingan).where(inArray(gwJurnalPendampingan.studentId, studentIds)).orderBy(desc(gwJurnalPendampingan.tanggal)),
      db.select({
        id: gwKonsultasiOrtu.id,
        studentId: gwKonsultasiOrtu.studentId,
        jenisAktivitas: gwKonsultasiOrtu.jenisAktivitas,
        tanggapanStatus: gwKonsultasiOrtu.tanggapanStatus,
        jadwalKonsultasi: gwKonsultasiOrtu.jadwalKonsultasi,
      }).from(gwKonsultasiOrtu).where(inArray(gwKonsultasiOrtu.studentId, studentIds)).orderBy(desc(gwKonsultasiOrtu.createdAt)).limit(20),
    ]);

    const profileSet = new Set(profiles.map((p) => p.studentId));
    const primaryPlanByStudent = new Map<string, string>();
    const jalurCount = new Map<string, number>();

    for (const r of rencanas) {
      if (r.prioritasPilihan === "utama") {
        primaryPlanByStudent.set(r.studentId, r.jalurPascaLulus);
        jalurCount.set(r.jalurPascaLulus, (jalurCount.get(r.jalurPascaLulus) || 0) + 1);
      }
    }

    const belumProfilMinat = studentIds.filter((id) => !profileSet.has(id)).length;
    const belumRencanaStudi = studentIds.filter((id) => {
      const p = primaryPlanByStudent.get(id);
      return !p || p === "Belum Menentukan Pilihan";
    }).length;
    const unchosenCount = Math.max(0, studentIds.length - Array.from(jalurCount.values()).reduce((a, b) => a + b, 0));
    if (unchosenCount > 0) {
      jalurCount.set("Belum Ada Data", (jalurCount.get("Belum Ada Data") || 0) + unchosenCount);
    }

    const today = todayWitaStr();
    const targetPerluPerhatianList = targets.filter(
      (t) =>
        t.status === "perlu_penyesuaian" ||
        (t.status !== "tercapai" && t.status !== "dihentikan" && t.targetTanggal && t.targetTanggal < today)
    );

    const xiiStudentIds = new Set(filteredRows.filter((r) => isClassTwelveName(r.className)).map((r) => r.studentId));
    const xiiItems = persiapanXii.filter((i) => xiiStudentIds.has(i.studentId));
    const kesiapanStudiXiiPct =
      xiiItems.length > 0
        ? Math.round((xiiItems.filter((i) => i.status === "selesai").length / xiiItems.length) * 100)
        : 0;

    // Supportive follow-up priorities (non-stigmatizing)
    const studentMap = new Map(filteredRows.map((s) => [s.studentId, s]));
    const perhatianMap = new Map<string, { studentId: string; fullName: string; className: string | null; alasan: string[] }>();
    const addReason = (sid: string, msg: string) => {
      const stu = studentMap.get(sid);
      if (!stu) return;
      if (!perhatianMap.has(sid)) {
        perhatianMap.set(sid, {
          studentId: sid,
          fullName: stu.fullName || "-",
          className: stu.className,
          alasan: [],
        });
      }
      const entry = perhatianMap.get(sid)!;
      if (!entry.alasan.includes(msg)) entry.alasan.push(msg);
    };

    for (const r of filteredRows) {
      if (!profileSet.has(r.studentId)) addReason(r.studentId, "Belum mengisi Profil Potensi & Minat");
      if (isClassTwelveName(r.className) && (!primaryPlanByStudent.get(r.studentId) || primaryPlanByStudent.get(r.studentId) === "Belum Menentukan Pilihan")) {
        addReason(r.studentId, "Kelas XII belum menentukan rencana studi lanjut");
      }
    }
    for (const t of targetPerluPerhatianList) {
      addReason(t.studentId, `Target "${t.namaTarget}" memerlukan tindak lanjut`);
    }
    for (const j of jurnals) {
      if (j.perluPerhatianKhusus) addReason(j.studentId, `Catatan pendampingan: ${j.topikPembahasan}`);
    }

    const jadwalTerdekat = jurnals
      .filter((j) => j.jadwalPertemuanBerikutnya && j.jadwalPertemuanBerikutnya >= today)
      .sort((a, b) => (a.jadwalPertemuanBerikutnya! < b.jadwalPertemuanBerikutnya! ? -1 : 1))
      .slice(0, 8)
      .map((j) => ({
        jurnalId: j.id,
        studentId: j.studentId,
        fullName: studentMap.get(j.studentId)?.fullName || "-",
        className: studentMap.get(j.studentId)?.className || "-",
        tanggal: j.jadwalPertemuanBerikutnya,
        topik: j.topikPembahasan,
        jenis: "pendampingan_gw",
      }));

    for (const k of konsultasiRows) {
      if (k.tanggapanStatus === "perlu_diskusi" || k.jadwalKonsultasi) {
        jadwalTerdekat.push({
          jurnalId: k.id,
          studentId: k.studentId,
          fullName: studentMap.get(k.studentId)?.fullName || "-",
          className: studentMap.get(k.studentId)?.className || "-",
          tanggal: k.jadwalKonsultasi || "Menunggu Penjadwalan",
          topik: "Koordinasi Orang Tua / Wali",
          jenis: "konsultasi_ortu",
        });
      }
    }

    return {
      academicYearId: ayId,
      totalMurid: filteredRows.length,
      perTingkat,
      belumProfilMinat,
      belumRencanaStudi,
      targetPerluPerhatian: targetPerluPerhatianList.length,
      kesiapanStudiXiiPct,
      prioritasTindakLanjut: Array.from(perhatianMap.values()).slice(0, 12),
      jadwalTerdekat: jadwalTerdekat.slice(0, 10),
      sebaranJalur: Array.from(jalurCount.entries()).map(([jalur, jumlah]) => ({ jalur, jumlah })),
    };
  }

  /**
   * References for assignment/filters (Teachers, Classes, Active AY)
   */
  static async getAdminRefs() {
    const [teachers, classRows, ay, roleMap] = await Promise.all([
      db
        .select({
          id: employees.id,
          userId: employees.userId,
          name: employees.name,
          nip: employees.nip,
          type: employees.type,
          task: employees.task,
          tugasTambahan: employees.tugasTambahan,
          status: employees.status,
        })
        .from(employees)
        .where(eq(employees.status, "active")),
      ClassService.getAllClasses().then((rows) =>
        rows.map((c) => ({ id: c.id, name: c.name, homeroomTeacherId: c.homeroomTeacherId }))
      ),
      getActiveAcademicYear(),
      getMasterRolesMap(),
    ]);

    const homeroomTeacherSet = new Set(
      classRows.map((c) => c.homeroomTeacherId).filter((v): v is string => Boolean(v))
    );
    const educatorTeachers = teachers.filter((t) => isGuruWaliEligibleEmployeeType(t.type));
    const activeAssignments = await db
      .select({
        guruEmployeeId: gwPenugasanGuruWali.guruEmployeeId,
        studentId: gwPenugasanGuruWali.studentId,
      })
      .from(gwPenugasanGuruWali)
      .where(eq(gwPenugasanGuruWali.status, "aktif"));

    const countByGuru = new Map<string, number>();
    for (const a of activeAssignments) {
      countByGuru.set(a.guruEmployeeId, (countByGuru.get(a.guruEmployeeId) || 0) + 1);
    }

    const assignedSet = new Set(activeAssignments.map((a) => a.studentId));
    const allActiveStudents = await db
      .select({
        id: studentProfiles.id,
        fullName: studentProfiles.fullName,
        nis: studentProfiles.nis,
        nisn: studentProfiles.nisn,
        classId: studentProfiles.classId,
        className: studentProfiles.className,
        status: studentProfiles.status,
      })
      .from(studentProfiles)
      .where(eq(studentProfiles.status, "active"));

    return {
      academicYear: ay,
      teachers: educatorTeachers.map((t) => {
        const tugasTambahanArr = parseTugasTambahanArray(t.tugasTambahan);
        const isHomeroom = homeroomTeacherSet.has(t.id);
        const effectiveSet = new Set(tugasTambahanArr);
        if (isHomeroom) effectiveSet.add("wali_kelas");
        const effectiveList = Array.from(effectiveSet);

        let canAssignGuruWali = true;
        let ineligibleReason: string | null = null;
        if (!effectiveSet.has("guru_wali")) {
          const strictRole = effectiveList.find((s) => getRoleExclusivityMode(s, roleMap) === "strict");
          const gwOnlyRole = effectiveList.find((s) => getRoleExclusivityMode(s, roleMap) === "guru_wali_only");
          if (strictRole) {
            canAssignGuruWali = false;
            ineligibleReason = `${roleMap.get(strictRole)?.name || strictRole} mutlak tidak dapat dirangkap dengan Guru Wali.`;
          } else if (gwOnlyRole && isHomeroom) {
            canAssignGuruWali = false;
            ineligibleReason = "Aktif sebagai Wali Kelas sekaligus jabatan struktural.";
          } else if (!gwOnlyRole && effectiveList.length >= MAX_TUGAS_TAMBAHAN) {
            canAssignGuruWali = false;
            ineligibleReason = `Slot tugas tambahan penuh (${effectiveList.length}/${MAX_TUGAS_TAMBAHAN}).`;
          }
        }

        return {
          ...t,
          tugasTambahanArr,
          tugasMeta: effectiveList.map((slug) => ({
            slug,
            name: roleMap.get(slug)?.name || slug,
            color: roleMap.get(slug)?.color || "emerald",
            exclusivityMode: getRoleExclusivityMode(slug, roleMap),
          })),
          canAssignGuruWali,
          ineligibleReason,
          activeStudentCount: countByGuru.get(t.id) || 0,
        };
      }),
      classes: classRows.map(({ id, name }) => ({ id, name })),
      unassignedStudents: allActiveStudents.filter((s) => !assignedSet.has(s.id)),
      totalActiveStudents: allActiveStudents.length,
    };
  }

  /**
   * List penugasan Guru Wali
   */
  static async listPenugasan(access: GuruWaliAccessProfile, filters: { guruEmployeeId?: string; status?: string } = {}) {
    const statusFilter = filters.status || "aktif";
    const conditions: any[] = [];
    if (statusFilter !== "ALL") {
      conditions.push(eq(gwPenugasanGuruWali.status, statusFilter));
    }
    if (!access.canViewAllAggregates && !access.canManagePenugasan) {
      if (!access.employeeId) return [];
      conditions.push(eq(gwPenugasanGuruWali.guruEmployeeId, access.employeeId));
    } else if (filters.guruEmployeeId) {
      conditions.push(eq(gwPenugasanGuruWali.guruEmployeeId, filters.guruEmployeeId));
    }

    return db
      .select({
        id: gwPenugasanGuruWali.id,
        guruEmployeeId: gwPenugasanGuruWali.guruEmployeeId,
        guruName: employees.name,
        guruNip: employees.nip,
        studentId: gwPenugasanGuruWali.studentId,
        studentName: studentProfiles.fullName,
        nis: studentProfiles.nis,
        nisn: studentProfiles.nisn,
        className: studentProfiles.className,
        nomorSk: gwPenugasanGuruWali.nomorSk,
        tanggalSk: gwPenugasanGuruWali.tanggalSk,
        tanggalMulai: gwPenugasanGuruWali.tanggalMulai,
        tanggalSelesai: gwPenugasanGuruWali.tanggalSelesai,
        status: gwPenugasanGuruWali.status,
        alasanPengalihan: gwPenugasanGuruWali.alasanPengalihan,
        createdAt: gwPenugasanGuruWali.createdAt,
      })
      .from(gwPenugasanGuruWali)
      .innerJoin(employees, eq(gwPenugasanGuruWali.guruEmployeeId, employees.id))
      .innerJoin(studentProfiles, eq(gwPenugasanGuruWali.studentId, studentProfiles.id))
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(employees.name, studentProfiles.className, studentProfiles.fullName);
  }

  private static async ensureGuruWaliRoleOnEmployee(guruEmployeeId: string) {
    const [emp] = await db.select().from(employees).where(eq(employees.id, guruEmployeeId)).limit(1);
    if (!emp) throw new GwAccessError("Data pegawai Guru Wali tidak ditemukan.", 404);
    if (!isGuruWaliEligibleEmployeeType(emp.type)) {
      throw new GwAccessError("Tugas tambahan Guru Wali hanya berlaku untuk pegawai berjenis Guru atau Guru BK.", 400);
    }
    const currTugas = parseTugasTambahanArray(emp.tugasTambahan);
    if (!currTugas.includes("guru_wali")) {
      const homeroomClasses = await db
        .select({ id: classes.id })
        .from(classes)
        .where(eq(classes.homeroomTeacherId, emp.id))
        .limit(1);
      const isHomeroomTeacher = homeroomClasses.length > 0;
      const nextTugas = [...currTugas, "guru_wali"];
      let validated: { tugasTambahan: string[]; baseRole: string };
      try {
        validated = await normalizeAndValidateTugasTambahan({
          employeeType: emp.type,
          requestedTugas: nextTugas,
          isHomeroomTeacher,
          strict: true,
        });
      } catch (err: any) {
        throw new GwAccessError(err?.message || "Pegawai tidak dapat merangkap tugas Guru Wali.", 400);
      }
      await db
        .update(employees)
        .set({ tugasTambahan: validated.tugasTambahan, updatedAt: new Date() })
        .where(eq(employees.id, emp.id));
      await syncEmployeeAndUserRole(emp.id);
    }
  }

  /**
   * Assign or reassign a student to a Guru Wali (non-destructive history).
   */
  static async assignStudent(
    access: GuruWaliAccessProfile,
    payload: {
      guruEmployeeId: string;
      studentId: string;
      nomorSk?: string;
      tanggalSk?: string;
      tanggalMulai?: string;
      alasanPengalihan?: string;
    }
  ) {
    await GuruWaliCoreService.ensureGuruWaliRoleOnEmployee(payload.guruEmployeeId);
    const ay = await getActiveAcademicYear();
    const today = todayWitaStr();

    const created = await db.transaction(async (tx) => {
      await tx
        .update(gwPenugasanGuruWali)
        .set({
          status: "dialihkan",
          tanggalSelesai: today,
          alasanPengalihan: payload.alasanPengalihan || "Pemetaan ulang oleh Admin/Wakamad",
          updatedAt: new Date(),
        })
        .where(and(eq(gwPenugasanGuruWali.studentId, payload.studentId), eq(gwPenugasanGuruWali.status, "aktif")));

      const [row] = await tx
        .insert(gwPenugasanGuruWali)
        .values({
          guruEmployeeId: payload.guruEmployeeId,
          studentId: payload.studentId,
          academicYearMulaiId: ay?.id || null,
          nomorSk: payload.nomorSk || null,
          tanggalSk: payload.tanggalSk || null,
          tanggalMulai: payload.tanggalMulai || today,
          status: "aktif",
          assignedBy: access.userId,
        })
        .returning();
      return row;
    });

    await logGwAudit(access, "assign_guru_wali", created.id, payload.studentId, `Tetapkan Guru Wali ${payload.guruEmployeeId}`);
    return created;
  }

  /**
   * Decision #4: Balanced Auto-Distribute across selected Guru Mapel / BK
   */
  static async autoDistribute(
    access: GuruWaliAccessProfile,
    payload: {
      guruEmployeeIds: string[];
      classIds?: string[];
      nomorSk?: string;
      tanggalSk?: string;
    }
  ) {
    const guruIds = Array.from(new Set(payload.guruEmployeeIds || [])).filter(Boolean);
    if (guruIds.length === 0) {
      throw new GwAccessError("Pilih minimal satu Guru untuk pembagian murid dampingan.", 400);
    }

    for (const gid of guruIds) {
      await GuruWaliCoreService.ensureGuruWaliRoleOnEmployee(gid);
    }

    const ay = await getActiveAcademicYear();
    const today = todayWitaStr();

    const [activeStudents, activeAssigns] = await Promise.all([
      db
        .select({
          id: studentProfiles.id,
          classId: studentProfiles.classId,
          className: studentProfiles.className,
          fullName: studentProfiles.fullName,
        })
        .from(studentProfiles)
        .where(eq(studentProfiles.status, "active"))
        .orderBy(studentProfiles.className, studentProfiles.fullName),
      db
        .select({
          studentId: gwPenugasanGuruWali.studentId,
          guruEmployeeId: gwPenugasanGuruWali.guruEmployeeId,
        })
        .from(gwPenugasanGuruWali)
        .where(eq(gwPenugasanGuruWali.status, "aktif")),
    ]);

    const alreadyAssigned = new Set(activeAssigns.map((a) => a.studentId));
    const workload = new Map<string, number>();
    for (const gid of guruIds) workload.set(gid, 0);
    for (const a of activeAssigns) {
      if (workload.has(a.guruEmployeeId)) {
        workload.set(a.guruEmployeeId, (workload.get(a.guruEmployeeId) || 0) + 1);
      }
    }

    const candidates = activeStudents.filter((s) => {
      if (alreadyAssigned.has(s.id)) return false;
      if (payload.classIds && payload.classIds.length > 0) {
        return !!s.classId && payload.classIds.includes(s.classId);
      }
      return true;
    });

    if (candidates.length === 0) {
      return { assignedCount: 0, message: "Seluruh siswa aktif pada filter kelas sudah memiliki Guru Wali aktif." };
    }

    await db.transaction(async (tx) => {
      for (const stu of candidates) {
        // Pick guru with lowest current active student count
        let bestGuru = guruIds[0];
        let minLoad = workload.get(bestGuru) ?? 0;
        for (const gid of guruIds) {
          const load = workload.get(gid) ?? 0;
          if (load < minLoad) {
            minLoad = load;
            bestGuru = gid;
          }
        }
        await tx.insert(gwPenugasanGuruWali).values({
          guruEmployeeId: bestGuru,
          studentId: stu.id,
          academicYearMulaiId: ay?.id || null,
          nomorSk: payload.nomorSk || null,
          tanggalSk: payload.tanggalSk || null,
          tanggalMulai: today,
          status: "aktif",
          assignedBy: access.userId,
        });
        workload.set(bestGuru, minLoad + 1);
      }
    });

    await logGwAudit(access, "auto_distribute_guru_wali", undefined, undefined, `Auto-distribute ${candidates.length} murid ke ${guruIds.length} guru.`);
    return {
      assignedCount: candidates.length,
      guruCount: guruIds.length,
      message: `${candidates.length} murid berhasil dibagi rata kepada ${guruIds.length} Guru Wali.`,
    };
  }

  static async updatePenugasanStatus(access: GuruWaliAccessProfile, penugasanId: string, status: "selesai" | "dialihkan", alasan?: string) {
    const [existing] = await db.select().from(gwPenugasanGuruWali).where(eq(gwPenugasanGuruWali.id, penugasanId)).limit(1);
    if (!existing) throw new GwAccessError("Data penugasan tidak ditemukan.", 404);
    const [updated] = await db
      .update(gwPenugasanGuruWali)
      .set({
        status,
        tanggalSelesai: todayWitaStr(),
        alasanPengalihan: alasan || existing.alasanPengalihan || null,
        updatedAt: new Date(),
      })
      .where(eq(gwPenugasanGuruWali.id, penugasanId))
      .returning();
    await logGwAudit(access, "update_penugasan_status", penugasanId, existing.studentId, `Status -> ${status}`);
    return updated;
  }

  /**
   * List assigned students enriched with attendance, profile, PDP, & primary study plan summary.
   */
  static async listStudents(
    access: GuruWaliAccessProfile,
    filters: { search?: string; classLevel?: string; guruEmployeeId?: string } = {}
  ) {
    const canSeeAll = access.canViewAllAggregates && (!access.isGuruWali || Boolean(filters.guruEmployeeId));
    let whereCond: any = eq(gwPenugasanGuruWali.status, "aktif");
    if (filters.guruEmployeeId && access.canViewAllAggregates) {
      whereCond = and(eq(gwPenugasanGuruWali.status, "aktif"), eq(gwPenugasanGuruWali.guruEmployeeId, filters.guruEmployeeId));
    } else if (!canSeeAll) {
      if (!access.employeeId) return [];
      whereCond = and(eq(gwPenugasanGuruWali.status, "aktif"), eq(gwPenugasanGuruWali.guruEmployeeId, access.employeeId));
    }

    const rows = await db
      .select({
        penugasanId: gwPenugasanGuruWali.id,
        guruEmployeeId: gwPenugasanGuruWali.guruEmployeeId,
        guruName: employees.name,
        studentId: studentProfiles.id,
        fullName: studentProfiles.fullName,
        nis: studentProfiles.nis,
        nisn: studentProfiles.nisn,
        classId: studentProfiles.classId,
        className: studentProfiles.className,
        gender: studentProfiles.gender,
        photoUrl: studentProfiles.photoUrl,
        tanggalMulai: gwPenugasanGuruWali.tanggalMulai,
      })
      .from(gwPenugasanGuruWali)
      .innerJoin(studentProfiles, eq(gwPenugasanGuruWali.studentId, studentProfiles.id))
      .leftJoin(employees, eq(gwPenugasanGuruWali.guruEmployeeId, employees.id))
      .where(whereCond)
      .orderBy(studentProfiles.className, studentProfiles.fullName);

    const q = (filters.search || "").trim().toLowerCase();
    const filtered = rows.filter((r) => {
      if (filters.classLevel && filters.classLevel !== "ALL" && inferTingkat(r.className) !== filters.classLevel) return false;
      if (q && !(r.fullName || "").toLowerCase().includes(q) && !(r.nisn || "").includes(q) && !(r.nis || "").includes(q)) return false;
      return true;
    });

    const studentIds = filtered.map((r) => r.studentId);
    if (studentIds.length === 0) return [];

    const [profiles, targets, plans, attStats] = await Promise.all([
      db.select({ studentId: gwProfilMinatPotensi.studentId, citaCita: gwProfilMinatPotensi.citaCita, diisiMandiriAt: gwProfilMinatPotensi.diisiMandiriAt })
        .from(gwProfilMinatPotensi).where(inArray(gwProfilMinatPotensi.studentId, studentIds)),
      db.select({ studentId: gwTargetPengembangan.studentId, status: gwTargetPengembangan.status })
        .from(gwTargetPengembangan).where(inArray(gwTargetPengembangan.studentId, studentIds)),
      db.select({
        studentId: gwRencanaStudi.studentId,
        prioritasPilihan: gwRencanaStudi.prioritasPilihan,
        jalurPascaLulus: gwRencanaStudi.jalurPascaLulus,
        namaProdiMinat: gwRencanaStudi.namaProdiMinat,
        namaPtCustom: gwRencanaStudi.namaPtCustom,
        statusPersetujuanOrtu: gwRencanaStudi.statusPersetujuanOrtu,
      }).from(gwRencanaStudi).where(inArray(gwRencanaStudi.studentId, studentIds)),
      db.select({
        studentId: attendanceRecords.studentId,
        status: attendanceRecords.status,
      }).from(attendanceRecords).where(inArray(attendanceRecords.studentId, studentIds)),
    ]);

    const profMap = new Map(profiles.map((p) => [p.studentId, p]));
    const planMap = new Map(plans.filter((p) => p.prioritasPilihan === "utama").map((p) => [p.studentId, p]));
    const targetStats = new Map<string, { total: number; tercapai: number; perluPerhatian: number }>();
    for (const t of targets) {
      if (!targetStats.has(t.studentId)) targetStats.set(t.studentId, { total: 0, tercapai: 0, perluPerhatian: 0 });
      const st = targetStats.get(t.studentId)!;
      st.total += 1;
      if (t.status === "tercapai") st.tercapai += 1;
      if (t.status === "perlu_penyesuaian") st.perluPerhatian += 1;
    }

    const attMap = new Map<string, { hadir: number; total: number }>();
    for (const a of attStats) {
      if (!attMap.has(a.studentId)) attMap.set(a.studentId, { hadir: 0, total: 0 });
      const s = attMap.get(a.studentId)!;
      s.total += 1;
      if (a.status === "Hadir" || a.status === "Terlambat") s.hadir += 1;
    }

    return filtered.map((r) => {
      const att = attMap.get(r.studentId);
      const kehadiranPct = att && att.total > 0 ? Math.round((att.hadir / att.total) * 100) : 100;
      const plan = planMap.get(r.studentId);
      const pdp = targetStats.get(r.studentId) || { total: 0, tercapai: 0, perluPerhatian: 0 };
      const prof = profMap.get(r.studentId);
      return {
        ...r,
        tingkat: inferTingkat(r.className),
        kehadiranPct,
        profilLengkap: Boolean(prof),
        diisiMandiriAt: prof?.diisiMandiriAt || null,
        citaCita: prof?.citaCita || null,
        pdp,
        rencanaUtama: plan || null,
      };
    });
  }

  /**
   * Student 360° Guru Wali — Strict scope guard + Single Source of Truth + Zero BK Secrets
   */
  static async getStudentProfile360(access: GuruWaliAccessProfile, studentId: string) {
    await assertAssignedStudent(access, studentId, { allowSupervisorRead: true });

    const [stu] = await db
      .select({
        id: studentProfiles.id,
        fullName: studentProfiles.fullName,
        nis: studentProfiles.nis,
        nisn: studentProfiles.nisn,
        classId: studentProfiles.classId,
        className: studentProfiles.className,
        gender: studentProfiles.gender,
        birthPlace: studentProfiles.birthPlace,
        birthDate: studentProfiles.birthDate,
        photoUrl: studentProfiles.photoUrl,
        status: studentProfiles.status,
      })
      .from(studentProfiles)
      .where(eq(studentProfiles.id, studentId))
      .limit(1);

    if (!stu) throw new GwAccessError("Data siswa tidak ditemukan.", 404);

    let waliKelasNama: string | null = null;
    if (stu.classId) {
      const [cls] = await db
        .select({ waliName: employees.name })
        .from(classes)
        .leftJoin(employees, eq(classes.homeroomTeacherId, employees.id))
        .where(eq(classes.id, stu.classId))
        .limit(1);
      waliKelasNama = cls?.waliName || null;
    }

    const [
      assignment,
      parents,
      attRows,
      raporRows,
      biGrades,
      ekskulRows,
      p5Rows,
      disiplinRows,
      bkCasesPublic,
      cfgRows,
      psikotesRows,
      ptAccepted,
      profilMinat,
      jurnals,
      targets,
      monitoringRows,
      rencanas,
      persiapanRows,
      beasiswaRows,
      konsultasiRows,
      portofolioRows,
      tokenRows,
    ] = await Promise.all([
      db.select({
        id: gwPenugasanGuruWali.id,
        guruEmployeeId: gwPenugasanGuruWali.guruEmployeeId,
        guruName: employees.name,
        guruPhone: employees.phone,
        nomorSk: gwPenugasanGuruWali.nomorSk,
        tanggalMulai: gwPenugasanGuruWali.tanggalMulai,
      }).from(gwPenugasanGuruWali)
        .leftJoin(employees, eq(gwPenugasanGuruWali.guruEmployeeId, employees.id))
        .where(and(eq(gwPenugasanGuruWali.studentId, studentId), eq(gwPenugasanGuruWali.status, "aktif")))
        .limit(1),
      db.select({ type: parentProfiles.type, name: parentProfiles.name, phone: parentProfiles.phone, occupation: parentProfiles.occupation })
        .from(parentProfiles).where(eq(parentProfiles.studentId, studentId)),
      db.select({ status: attendanceRecords.status, date: attendanceRecords.date })
        .from(attendanceRecords).where(eq(attendanceRecords.studentId, studentId)).orderBy(desc(attendanceRecords.date)).limit(120),
      db.select({
        semester: raporNilai.semester,
        nilaiAkhir: raporNilai.nilaiAkhir,
        nilaiSas: raporNilai.nilaiSas,
        predikat: raporNilai.predikat,
        subjectName: masterSubjects.nama,
        subjectKode: masterSubjects.kode,
        academicYear: raporNilai.academicYearId,
      }).from(raporNilai)
        .leftJoin(masterSubjects, eq(raporNilai.subjectId, masterSubjects.id))
        .where(eq(raporNilai.studentId, studentId)),
      db.select().from(bukuIndukGrades).where(eq(bukuIndukGrades.studentId, studentId)),
      db.select().from(bukuIndukExtracurriculars).where(eq(bukuIndukExtracurriculars.studentId, studentId)),
      db.select().from(bukuIndukP5).where(eq(bukuIndukP5.studentId, studentId)),
      db.select({
        id: kbkPelanggaranSiswa.id,
        tanggal: kbkPelanggaranSiswa.tanggal,
        tipe: kbkPelanggaranSiswa.tipe,
        deskripsiKejadian: kbkPelanggaranSiswa.deskripsiKejadian,
        poinSnapshot: kbkPelanggaranSiswa.poinSnapshot,
        kategori: kbkPelanggaranKategori.kategori,
      }).from(kbkPelanggaranSiswa)
        .leftJoin(kbkPelanggaranKategori, eq(kbkPelanggaranSiswa.kategoriId, kbkPelanggaranKategori.id))
        .where(eq(kbkPelanggaranSiswa.studentId, studentId))
        .orderBy(desc(kbkPelanggaranSiswa.tanggal)).limit(20),
      // Strictly NON-PRIVATE status metadata from BK — NEVER query kbkBkSesiKonseling or kbkBkHomeVisit
      db.select({
        id: kbkBkMasalahKasus.id,
        judulKasusUmum: kbkBkMasalahKasus.judulKasusUmum,
        sumberRujukan: kbkBkMasalahKasus.sumberRujukan,
        status: kbkBkMasalahKasus.status,
        prioritas: kbkBkMasalahKasus.prioritas,
        jadwalTemu: kbkBkMasalahKasus.jadwalTemu,
        statusKoordinasiPublik: kbkBkMasalahKasus.statusKoordinasiPublik,
        createdAt: kbkBkMasalahKasus.createdAt,
      }).from(kbkBkMasalahKasus).where(eq(kbkBkMasalahKasus.studentId, studentId)).orderBy(desc(kbkBkMasalahKasus.createdAt)),
      db.select().from(kbkPengaturan).limit(1),
      db.select({
        id: kbkPsikotesHasil.id,
        tanggalTes: kbkPsikotesHasil.tanggalTes,
        gayaBelajar: kbkPsikotesHasil.gayaBelajar,
        bakatUtama: kbkPsikotesHasil.bakatUtama,
        riasecKode: kbkPsikotesHasil.riasecKode,
        rekomendasiJurusan: kbkPsikotesHasil.rekomendasiJurusan,
      }).from(kbkPsikotesHasil).where(eq(kbkPsikotesHasil.studentId, studentId)).orderBy(desc(kbkPsikotesHasil.tanggalTes)).limit(2),
      db.select().from(kbkPenerimaanPt).where(eq(kbkPenerimaanPt.studentId, studentId)),
      db.select().from(gwProfilMinatPotensi).where(eq(gwProfilMinatPotensi.studentId, studentId)).orderBy(desc(gwProfilMinatPotensi.updatedAt)).limit(1),
      db.select().from(gwJurnalPendampingan).where(eq(gwJurnalPendampingan.studentId, studentId)).orderBy(desc(gwJurnalPendampingan.tanggal), desc(gwJurnalPendampingan.createdAt)),
      db.select().from(gwTargetPengembangan).where(eq(gwTargetPengembangan.studentId, studentId)).orderBy(desc(gwTargetPengembangan.createdAt)),
      db.select().from(gwMonitoringPeriode).where(eq(gwMonitoringPeriode.studentId, studentId)).orderBy(desc(gwMonitoringPeriode.createdAt)),
      db.select().from(gwRencanaStudi).where(eq(gwRencanaStudi.studentId, studentId)).orderBy(gwRencanaStudi.prioritasPilihan),
      db.select().from(gwPersiapanStudi).where(eq(gwPersiapanStudi.studentId, studentId)).orderBy(gwPersiapanStudi.itemKode),
      db.select({
        id: gwPendampinganBeasiswa.id,
        beasiswaId: gwPendampinganBeasiswa.beasiswaId,
        namaBeasiswa: gwMasterBeasiswa.namaBeasiswa,
        penyelenggara: gwMasterBeasiswa.penyelenggara,
        tautanResmi: gwMasterBeasiswa.tautanResmi,
        statusKelayakanAwal: gwPendampinganBeasiswa.statusKelayakanAwal,
        statusPendaftaran: gwPendampinganBeasiswa.statusPendaftaran,
        hasilSeleksi: gwPendampinganBeasiswa.hasilSeleksi,
        catatanPendampingan: gwPendampinganBeasiswa.catatanPendampingan,
      }).from(gwPendampinganBeasiswa)
        .leftJoin(gwMasterBeasiswa, eq(gwPendampinganBeasiswa.beasiswaId, gwMasterBeasiswa.id))
        .where(eq(gwPendampinganBeasiswa.studentId, studentId)),
      db.select().from(gwKonsultasiOrtu).where(eq(gwKonsultasiOrtu.studentId, studentId)).orderBy(desc(gwKonsultasiOrtu.createdAt)),
      db.select().from(gwPortofolioItem).where(eq(gwPortofolioItem.studentId, studentId)).orderBy(desc(gwPortofolioItem.createdAt)),
      db.select({
        id: gwStudentSelfTokens.id,
        scope: gwStudentSelfTokens.scope,
        expiresAt: gwStudentSelfTokens.expiresAt,
        usedCount: gwStudentSelfTokens.usedCount,
        revoked: gwStudentSelfTokens.revoked,
        createdAt: gwStudentSelfTokens.createdAt,
      }).from(gwStudentSelfTokens).where(eq(gwStudentSelfTokens.studentId, studentId)).orderBy(desc(gwStudentSelfTokens.createdAt)).limit(5),
    ]);

    const allowMinatPsikotes = cfgRows[0]?.izinkanWaliLihatMinatPsikotes ?? true;
    const attCounts = { Hadir: 0, Terlambat: 0, Sakit: 0, Izin: 0, Alpa: 0, Bolos: 0, total: attRows.length };
    for (const a of attRows) {
      if (a.status in attCounts) (attCounts as any)[a.status] += 1;
    }
    const hadirPct = attCounts.total > 0 ? Math.round(((attCounts.Hadir + attCounts.Terlambat) / attCounts.total) * 100) : 100;

    const targetIds = targets.map((t) => t.id);
    const progresLogs = targetIds.length
      ? await db.select().from(gwProgresTarget).where(inArray(gwProgresTarget.targetId, targetIds)).orderBy(desc(gwProgresTarget.tanggal))
      : [];

    const targetsWithProgress = targets.map((t) => ({
      ...t,
      progresLogs: progresLogs.filter((p) => p.targetId === t.id),
    }));

    const poinApresiasi = disiplinRows.filter((d) => d.tipe === "apresiasi").reduce((acc, r) => acc + Number(r.poinSnapshot || 0), 0);
    const poinPelanggaran = disiplinRows.filter((d) => d.tipe !== "apresiasi").reduce((acc, r) => acc + Number(r.poinSnapshot || 0), 0);

    await logGwAudit(access, "view_student_360", studentId, studentId, "Membuka Profil Murid 360° Guru Wali");

    return {
      student: { ...stu, tingkat: inferTingkat(stu.className), waliKelasNama },
      penugasanAktif: assignment[0] || null,
      kontakOrtu: parents,
      ringkasanKehadiran: { ...attCounts, hadirPct },
      nilaiRapor: raporRows,
      nilaiBukuInduk: biGrades,
      ekstrakurikuler: ekskulRows,
      p5: p5Rows,
      apresiasiDanDisiplin: { poinApresiasi, poinPelanggaran, catatan: disiplinRows },
      statusBkPublik: bkCasesPublic,
      ringkasanPsikotesNonRaw: allowMinatPsikotes ? psikotesRows : [],
      penerimaanPtResmi: ptAccepted,
      profilMinat: profilMinat[0] || null,
      jurnalPendampingan: jurnals,
      targetsPdp: targetsWithProgress,
      monitoringPeriode: monitoringRows,
      rencanaStudi: rencanas,
      persiapanStudi: persiapanRows,
      pendampinganBeasiswa: beasiswaRows,
      konsultasiOrtu: konsultasiRows,
      portofolio: portofolioRows,
      selfTokens: tokenRows,
    };
  }

  /**
   * Profil Potensi & Minat (8.C)
   */
  static async upsertProfilMinat(access: GuruWaliAccessProfile, studentId: string, payload: any) {
    await assertAssignedStudent(access, studentId, { requireWriter: true });
    const ay = await getActiveAcademicYear();
    const [existing] = await db
      .select()
      .from(gwProfilMinatPotensi)
      .where(eq(gwProfilMinatPotensi.studentId, studentId))
      .limit(1);

    const fields = {
      academicYearId: payload.academicYearId || ay?.id || existing?.academicYearId || null,
      updatedByUserId: access.userId,
      mapelDiminati: Array.isArray(payload.mapelDiminati) ? payload.mapelDiminati : existing?.mapelDiminati || [],
      mapelSulit: Array.isArray(payload.mapelSulit) ? payload.mapelSulit : existing?.mapelSulit || [],
      bidangAkademik: Array.isArray(payload.bidangAkademik) ? payload.bidangAkademik : existing?.bidangAkademik || [],
      bidangNonakademik: Array.isArray(payload.bidangNonakademik) ? payload.bidangNonakademik : existing?.bidangNonakademik || [],
      hobiAktivitas: payload.hobiAktivitas ?? existing?.hobiAktivitas ?? null,
      keterampilan: Array.isArray(payload.keterampilan) ? payload.keterampilan : existing?.keterampilan || [],
      pengalamanOrganisasi: Array.isArray(payload.pengalamanOrganisasi) ? payload.pengalamanOrganisasi : existing?.pengalamanOrganisasi || [],
      kegiatanSosialKeagamaan: payload.kegiatanSosialKeagamaan ?? existing?.kegiatanSosialKeagamaan ?? null,
      prestasiRingkas: Array.isArray(payload.prestasiRingkas) ? payload.prestasiRingkas : existing?.prestasiRingkas || [],
      citaCita: payload.citaCita ?? existing?.citaCita ?? null,
      bidangPekerjaanMinat: payload.bidangPekerjaanMinat ?? existing?.bidangPekerjaanMinat ?? null,
      halInginDikembangkan: payload.halInginDikembangkan ?? existing?.halInginDikembangkan ?? null,
      refleksiMurid: payload.refleksiMurid ?? existing?.refleksiMurid ?? null,
      catatanObservasiGw: payload.catatanObservasiGw ?? existing?.catatanObservasiGw ?? null,
      ditinjauGwAt: new Date(),
      sumberIsian: existing?.diisiMandiriAt ? "kolaborasi" : "guru_wali",
      updatedAt: new Date(),
    };

    if (existing) {
      const [updated] = await db.update(gwProfilMinatPotensi).set(fields).where(eq(gwProfilMinatPotensi.id, existing.id)).returning();
      return updated;
    }
    const [inserted] = await db.insert(gwProfilMinatPotensi).values({ studentId, ...fields }).returning();
    return inserted;
  }

  /**
   * Jurnal Pendampingan (8.D) + Auto-Sync Draf LKH (Decision #8) + Referral BK
   */
  static async listJurnal(access: GuruWaliAccessProfile, filters: { studentId?: string; guruEmployeeId?: string } = {}) {
    if (filters.studentId) {
      await assertAssignedStudent(access, filters.studentId, { allowSupervisorRead: true });
    }
    const conds: any[] = [];
    if (filters.studentId) conds.push(eq(gwJurnalPendampingan.studentId, filters.studentId));
    if (!access.canViewAllAggregates) {
      if (!access.employeeId) return [];
      conds.push(eq(gwJurnalPendampingan.guruEmployeeId, access.employeeId));
    } else if (filters.guruEmployeeId) {
      conds.push(eq(gwJurnalPendampingan.guruEmployeeId, filters.guruEmployeeId));
    }

    return db
      .select({
        id: gwJurnalPendampingan.id,
        studentId: gwJurnalPendampingan.studentId,
        studentName: studentProfiles.fullName,
        className: studentProfiles.className,
        guruEmployeeId: gwJurnalPendampingan.guruEmployeeId,
        guruName: employees.name,
        tanggal: gwJurnalPendampingan.tanggal,
        semester: gwJurnalPendampingan.semester,
        metodePertemuan: gwJurnalPendampingan.metodePertemuan,
        topikPembahasan: gwJurnalPendampingan.topikPembahasan,
        kondisiPerkembangan: gwJurnalPendampingan.kondisiPerkembangan,
        halPositif: gwJurnalPendampingan.halPositif,
        kendalaDihadapi: gwJurnalPendampingan.kendalaDihadapi,
        arahanRekomendasi: gwJurnalPendampingan.arahanRekomendasi,
        kesepakatanMurid: gwJurnalPendampingan.kesepakatanMurid,
        rencanaTindakLanjut: gwJurnalPendampingan.rencanaTindakLanjut,
        jadwalPertemuanBerikutnya: gwJurnalPendampingan.jadwalPertemuanBerikutnya,
        statusPenyelesaian: gwJurnalPendampingan.statusPenyelesaian,
        perluPerhatianKhusus: gwJurnalPendampingan.perluPerhatianKhusus,
        bagikanRingkasanOrtu: gwJurnalPendampingan.bagikanRingkasanOrtu,
        syncedToLkh: gwJurnalPendampingan.syncedToLkh,
        lkhEntryId: gwJurnalPendampingan.lkhEntryId,
        referralBkKasusId: gwJurnalPendampingan.referralBkKasusId,
        createdAt: gwJurnalPendampingan.createdAt,
      })
      .from(gwJurnalPendampingan)
      .innerJoin(studentProfiles, eq(gwJurnalPendampingan.studentId, studentProfiles.id))
      .leftJoin(employees, eq(gwJurnalPendampingan.guruEmployeeId, employees.id))
      .where(conds.length > 0 ? and(...conds) : undefined)
      .orderBy(desc(gwJurnalPendampingan.tanggal), desc(gwJurnalPendampingan.createdAt));
  }

  private static async syncJurnalToLkhDraft(access: GuruWaliAccessProfile, jurnalId: string, studentName: string, className: string | null, data: {
    tanggal: string;
    topikPembahasan: string;
    halPositif: string;
    kesepakatanMurid?: string | null;
    rencanaTindakLanjut?: string | null;
  }) {
    if (!access.userId) return null;
    const clientUid = `gw_jurnal_${jurnalId}`;
    const uraianParts = [
      `Pendampingan Guru Wali a.n. ${studentName} (${className || "-"}).`,
      `Topik: ${data.topikPembahasan}.`,
      `Hal positif: ${data.halPositif}.`,
    ];
    if (data.kesepakatanMurid) uraianParts.push(`Kesepakatan: ${data.kesepakatanMurid}.`);
    if (data.rencanaTindakLanjut) uraianParts.push(`Tindak lanjut: ${data.rencanaTindakLanjut}.`);
    const uraian = uraianParts.join(" ");

    const [existing] = await db
      .select({ id: lkhEntries.id, serverVersion: lkhEntries.serverVersion })
      .from(lkhEntries)
      .where(
        and(
          access.employeeId
            ? or(eq(lkhEntries.employeeId, access.employeeId), eq(lkhEntries.userId, access.userId))
            : eq(lkhEntries.userId, access.userId),
          eq(lkhEntries.clientUid, clientUid)
        )
      )
      .limit(1);

    if (existing) {
      const [upd] = await db
        .update(lkhEntries)
        .set({
          entryDate: data.tanggal,
          uraian,
          updatedAt: new Date(),
          serverVersion: existing.serverVersion + 1,
        })
        .where(eq(lkhEntries.id, existing.id))
        .returning();
      return upd.id;
    }

    const [ins] = await db
      .insert(lkhEntries)
      .values({
        userId: access.userId,
        employeeId: access.employeeId,
        entryDate: data.tanggal,
        groupLabel: "Guru Wali",
        kegiatan: `Pendampingan Murid (${studentName})`,
        uraian,
        outputText: "Catatan Jurnal Pendampingan & Rencana Tindak Lanjut Murid",
        status: "draft",
        sourceType: "guru_wali",
        sourceRefKey: jurnalId,
        clientUid,
      })
      .returning();
    return ins.id;
  }

  static async saveJurnal(access: GuruWaliAccessProfile, payload: any, jurnalId?: string) {
    const studentId = payload.studentId;
    if (!studentId) throw new GwAccessError("studentId wajib diisi.", 400);
    await assertAssignedStudent(access, studentId, { requireWriter: true });

    if (!payload.halPositif || !String(payload.halPositif).trim()) {
      throw new GwAccessError("Kolom 'Hal Positif yang Ditemukan' wajib diisi (pendekatan apresiatif).", 400);
    }
    if (!payload.topikPembahasan || !String(payload.topikPembahasan).trim()) {
      throw new GwAccessError("Topik pembahasan wajib diisi.", 400);
    }

    const ay = await getActiveAcademicYear();
    const [stu] = await db
      .select({ fullName: studentProfiles.fullName, className: studentProfiles.className, classId: studentProfiles.classId })
      .from(studentProfiles).where(eq(studentProfiles.id, studentId)).limit(1);
    if (!stu) throw new GwAccessError("Siswa tidak ditemukan.", 404);

    const [penugasan] = await db
      .select({ id: gwPenugasanGuruWali.id, guruEmployeeId: gwPenugasanGuruWali.guruEmployeeId })
      .from(gwPenugasanGuruWali)
      .where(and(eq(gwPenugasanGuruWali.studentId, studentId), eq(gwPenugasanGuruWali.status, "aktif")))
      .limit(1);

    const guruEmployeeId = access.employeeId || penugasan?.guruEmployeeId;
    if (!guruEmployeeId) throw new GwAccessError("Profil pegawai Guru Wali belum tertaut.", 400);

    const tanggal = payload.tanggal || todayWitaStr();
    const statusPenyelesaian = payload.statusPenyelesaian || "selesai";

    let saved: any;
    if (jurnalId) {
      const [existing] = await db.select().from(gwJurnalPendampingan).where(eq(gwJurnalPendampingan.id, jurnalId)).limit(1);
      if (!existing) throw new GwAccessError("Jurnal tidak ditemukan.", 404);
      const targetAyId = payload.academicYearId || ay?.id;
      const targetSem = payload.semester || existing.semester || ay?.semester;
      if (targetAyId && targetSem) {
        await AcademicPeriodService.assertSemesterUnlocked({ academicYearId: targetAyId, semester: targetSem });
      }
      const [upd] = await db
        .update(gwJurnalPendampingan)
        .set({
          tanggal,
          semester: payload.semester || ay?.semester || existing.semester,
          metodePertemuan: payload.metodePertemuan || existing.metodePertemuan,
          topikPembahasan: payload.topikPembahasan,
          kondisiPerkembangan: payload.kondisiPerkembangan || "",
          halPositif: payload.halPositif,
          kendalaDihadapi: payload.kendalaDihadapi ?? null,
          arahanRekomendasi: payload.arahanRekomendasi ?? null,
          kesepakatanMurid: payload.kesepakatanMurid ?? null,
          rencanaTindakLanjut: payload.rencanaTindakLanjut ?? null,
          jadwalPertemuanBerikutnya: payload.jadwalPertemuanBerikutnya || null,
          statusPenyelesaian,
          perluPerhatianKhusus: Boolean(payload.perluPerhatianKhusus),
          bagikanRingkasanOrtu: Boolean(payload.bagikanRingkasanOrtu),
          updatedAt: new Date(),
        })
        .where(eq(gwJurnalPendampingan.id, jurnalId))
        .returning();
      saved = upd;
    } else {
      const [ins] = await db
        .insert(gwJurnalPendampingan)
        .values({
          penugasanId: penugasan?.id || null,
          studentId,
          guruEmployeeId,
          academicYearId: ay?.id || null,
          semester: payload.semester || ay?.semester || "Ganjil",
          tanggal,
          metodePertemuan: payload.metodePertemuan || "tatap_muka",
          topikPembahasan: payload.topikPembahasan,
          kondisiPerkembangan: payload.kondisiPerkembangan || "",
          halPositif: payload.halPositif,
          kendalaDihadapi: payload.kendalaDihadapi ?? null,
          arahanRekomendasi: payload.arahanRekomendasi ?? null,
          kesepakatanMurid: payload.kesepakatanMurid ?? null,
          rencanaTindakLanjut: payload.rencanaTindakLanjut ?? null,
          jadwalPertemuanBerikutnya: payload.jadwalPertemuanBerikutnya || null,
          statusPenyelesaian,
          perluPerhatianKhusus: Boolean(payload.perluPerhatianKhusus),
          bagikanRingkasanOrtu: Boolean(payload.bagikanRingkasanOrtu),
        })
        .returning();
      saved = ins;
    }

    // Decision #8: Auto-sync draft to lkh_entries when status === 'selesai'
    if (statusPenyelesaian === "selesai") {
      try {
        const lkhId = await GuruWaliCoreService.syncJurnalToLkhDraft(access, saved.id, stu.fullName || "-", stu.className, {
          tanggal,
          topikPembahasan: payload.topikPembahasan,
          halPositif: payload.halPositif,
          kesepakatanMurid: payload.kesepakatanMurid,
          rencanaTindakLanjut: payload.rencanaTindakLanjut,
        });
        if (lkhId) {
          const [updLkh] = await db
            .update(gwJurnalPendampingan)
            .set({ syncedToLkh: true, lkhEntryId: lkhId })
            .where(eq(gwJurnalPendampingan.id, saved.id))
            .returning();
          saved = updLkh;
        }
      } catch {
        // Non-blocking sync warning
      }
    }

    // Optional inline referral to BK
    if (payload.rujukBk && !saved.referralBkKasusId) {
      saved = await GuruWaliCoreService.referJurnalToBk(access, saved.id, {
        judulUmum: payload.judulRujukanBk || `Rujukan Pendampingan: ${payload.topikPembahasan}`,
        prioritas: payload.prioritasRujukan || "sedang",
      });
    }

    return saved;
  }

  static async referJurnalToBk(
    access: GuruWaliAccessProfile,
    jurnalId: string,
    payload: { judulUmum?: string; prioritas?: string } = {}
  ) {
    const [jurnal] = await db.select().from(gwJurnalPendampingan).where(eq(gwJurnalPendampingan.id, jurnalId)).limit(1);
    if (!jurnal) throw new GwAccessError("Jurnal tidak ditemukan.", 404);
    await assertAssignedStudent(access, jurnal.studentId, { requireWriter: true });

    if (jurnal.referralBkKasusId) return jurnal;
    const [stu] = await db.select({ classId: studentProfiles.classId }).from(studentProfiles).where(eq(studentProfiles.id, jurnal.studentId)).limit(1);

    const [bkCase] = await db
      .insert(kbkBkMasalahKasus)
      .values({
        studentId: jurnal.studentId,
        classId: stu?.classId || null,
        sumberRujukan: "Referral Guru Wali",
        judulKasusUmum: (payload.judulUmum || `Rujukan dari Guru Wali: ${jurnal.topikPembahasan}`).slice(0, 250),
        tingkatKerahasiaan: "rahasia",
        prioritas: payload.prioritas || "sedang",
        status: "terbuka",
        statusKoordinasiPublik: "Diterima dari rujukan Guru Wali; menunggu peninjauan Guru BK.",
        pengirimUserId: access.userId,
      })
      .returning();

    const [updated] = await db
      .update(gwJurnalPendampingan)
      .set({ referralBkKasusId: bkCase.id, updatedAt: new Date() })
      .where(eq(gwJurnalPendampingan.id, jurnalId))
      .returning();

    await logGwAudit(access, "refer_jurnal_to_bk", bkCase.id, jurnal.studentId, `Rujukan BK dibuat dari jurnal ${jurnalId}`);
    return updated;
  }

  /**
   * Target PDP & Progres Kronologis (8.E)
   */
  static async listTargets(access: GuruWaliAccessProfile, filters: { studentId?: string } = {}) {
    if (filters.studentId) {
      await assertAssignedStudent(access, filters.studentId, { allowSupervisorRead: true });
    }
    const conds: any[] = [];
    if (filters.studentId) conds.push(eq(gwTargetPengembangan.studentId, filters.studentId));
    if (!access.canViewAllAggregates) {
      if (!access.employeeId) return [];
      conds.push(eq(gwTargetPengembangan.guruEmployeeId, access.employeeId));
    }

    const targets = await db
      .select({
        id: gwTargetPengembangan.id,
        studentId: gwTargetPengembangan.studentId,
        studentName: studentProfiles.fullName,
        className: studentProfiles.className,
        guruEmployeeId: gwTargetPengembangan.guruEmployeeId,
        jangka: gwTargetPengembangan.jangka,
        kategori: gwTargetPengembangan.kategori,
        namaTarget: gwTargetPengembangan.namaTarget,
        latarBelakang: gwTargetPengembangan.latarBelakang,
        kondisiAwal: gwTargetPengembangan.kondisiAwal,
        targetCapai: gwTargetPengembangan.targetCapai,
        langkahKegiatan: gwTargetPengembangan.langkahKegiatan,
        dukunganDiperlukan: gwTargetPengembangan.dukunganDiperlukan,
        indikatorKeberhasilan: gwTargetPengembangan.indikatorKeberhasilan,
        mulaiTanggal: gwTargetPengembangan.mulaiTanggal,
        targetTanggal: gwTargetPengembangan.targetTanggal,
        persentaseProgres: gwTargetPengembangan.persentaseProgres,
        status: gwTargetPengembangan.status,
        hasilEvaluasi: gwTargetPengembangan.hasilEvaluasi,
        catatanGuruWali: gwTargetPengembangan.catatanGuruWali,
        createdAt: gwTargetPengembangan.createdAt,
      })
      .from(gwTargetPengembangan)
      .innerJoin(studentProfiles, eq(gwTargetPengembangan.studentId, studentProfiles.id))
      .where(conds.length > 0 ? and(...conds) : undefined)
      .orderBy(desc(gwTargetPengembangan.createdAt));

    const ids = targets.map((t) => t.id);
    const logs = ids.length
      ? await db.select().from(gwProgresTarget).where(inArray(gwProgresTarget.targetId, ids)).orderBy(desc(gwProgresTarget.tanggal))
      : [];

    return targets.map((t) => ({
      ...t,
      progresLogs: logs.filter((l) => l.targetId === t.id),
    }));
  }

  static async saveTarget(access: GuruWaliAccessProfile, payload: any, targetId?: string) {
    if (targetId) {
      const [existing] = await db.select().from(gwTargetPengembangan).where(eq(gwTargetPengembangan.id, targetId)).limit(1);
      if (!existing) throw new GwAccessError("Target tidak ditemukan.", 404);
      await assertAssignedStudent(access, existing.studentId, { requireWriter: true });

      const [updated] = await db
        .update(gwTargetPengembangan)
        .set({
          jangka: payload.jangka || existing.jangka,
          kategori: payload.kategori || existing.kategori,
          namaTarget: payload.namaTarget || existing.namaTarget,
          latarBelakang: payload.latarBelakang ?? existing.latarBelakang,
          kondisiAwal: payload.kondisiAwal ?? existing.kondisiAwal,
          targetCapai: payload.targetCapai || existing.targetCapai,
          langkahKegiatan: payload.langkahKegiatan ?? existing.langkahKegiatan,
          dukunganDiperlukan: payload.dukunganDiperlukan ?? existing.dukunganDiperlukan,
          indikatorKeberhasilan: payload.indikatorKeberhasilan ?? existing.indikatorKeberhasilan,
          mulaiTanggal: payload.mulaiTanggal || existing.mulaiTanggal,
          targetTanggal: payload.targetTanggal || existing.targetTanggal,
          persentaseProgres: payload.persentaseProgres ?? existing.persentaseProgres,
          status: payload.status || existing.status,
          hasilEvaluasi: payload.hasilEvaluasi ?? existing.hasilEvaluasi,
          catatanGuruWali: payload.catatanGuruWali ?? existing.catatanGuruWali,
          updatedAt: new Date(),
        })
        .where(eq(gwTargetPengembangan.id, targetId))
        .returning();
      return updated;
    }

    const studentId = payload.studentId;
    if (!studentId || !payload.namaTarget || !payload.targetCapai) {
      throw new GwAccessError("studentId, namaTarget, dan targetCapai wajib diisi.", 400);
    }
    await assertAssignedStudent(access, studentId, { requireWriter: true });
    const ay = await getActiveAcademicYear();
    const [penugasan] = await db
      .select({ guruEmployeeId: gwPenugasanGuruWali.guruEmployeeId })
      .from(gwPenugasanGuruWali)
      .where(and(eq(gwPenugasanGuruWali.studentId, studentId), eq(gwPenugasanGuruWali.status, "aktif")))
      .limit(1);

    const guruEmployeeId = access.employeeId || penugasan?.guruEmployeeId;
    if (!guruEmployeeId) throw new GwAccessError("Pegawai Guru Wali belum tertaut.", 400);

    const [created] = await db
      .insert(gwTargetPengembangan)
      .values({
        studentId,
        guruEmployeeId,
        academicYearId: ay?.id || null,
        createdByUserId: access.userId,
        jangka: payload.jangka || "menengah",
        kategori: payload.kategori || "akademik",
        namaTarget: payload.namaTarget,
        latarBelakang: payload.latarBelakang || null,
        kondisiAwal: payload.kondisiAwal || null,
        targetCapai: payload.targetCapai,
        langkahKegiatan: payload.langkahKegiatan || null,
        dukunganDiperlukan: payload.dukunganDiperlukan || null,
        indikatorKeberhasilan: payload.indikatorKeberhasilan || null,
        mulaiTanggal: payload.mulaiTanggal || todayWitaStr(),
        targetTanggal: payload.targetTanggal || null,
        persentaseProgres: Math.max(0, Math.min(100, Number(payload.persentaseProgres || 0))),
        status: payload.status || "aktif",
      })
      .returning();
    return created;
  }

  static async addTargetProgress(access: GuruWaliAccessProfile, targetId: string, payload: any) {
    const [target] = await db.select().from(gwTargetPengembangan).where(eq(gwTargetPengembangan.id, targetId)).limit(1);
    if (!target) throw new GwAccessError("Target tidak ditemukan.", 404);
    await assertAssignedStudent(access, target.studentId, { requireWriter: true });

    const pct = Math.max(0, Math.min(100, Number(payload.persentase ?? target.persentaseProgres)));
    const nextStatus = payload.status || (pct >= 100 ? "tercapai" : pct > 0 ? "dalam_progres" : target.status);

    const [log] = await db
      .insert(gwProgresTarget)
      .values({
        targetId,
        dicatatOlehUserId: access.userId,
        tanggal: payload.tanggal || todayWitaStr(),
        persentase: pct,
        catatanProgres: payload.catatanProgres || "Pembaruan progres",
        hambatan: payload.hambatan || null,
        buktiRef: payload.buktiRef || null,
      })
      .returning();

    await db
      .update(gwTargetPengembangan)
      .set({
        persentaseProgres: pct,
        status: nextStatus,
        updatedAt: new Date(),
      })
      .where(eq(gwTargetPengembangan.id, targetId));

    return log;
  }

  /**
   * Monitoring Perkembangan 11 Aspek per Semester (8.F — Anti-Stigma)
   */
  static async listMonitoring(access: GuruWaliAccessProfile, filters: { studentId?: string } = {}) {
    if (filters.studentId) {
      await assertAssignedStudent(access, filters.studentId, { allowSupervisorRead: true });
    }
    const conds: any[] = [];
    if (filters.studentId) conds.push(eq(gwMonitoringPeriode.studentId, filters.studentId));
    if (!access.canViewAllAggregates) {
      if (!access.employeeId) return [];
      conds.push(eq(gwMonitoringPeriode.guruEmployeeId, access.employeeId));
    }

    return db
      .select({
        id: gwMonitoringPeriode.id,
        studentId: gwMonitoringPeriode.studentId,
        studentName: studentProfiles.fullName,
        className: studentProfiles.className,
        academicYearId: gwMonitoringPeriode.academicYearId,
        semester: gwMonitoringPeriode.semester,
        aspekData: gwMonitoringPeriode.aspekData,
        snapshotAkademik: gwMonitoringPeriode.snapshotAkademik,
        snapshotKehadiran: gwMonitoringPeriode.snapshotKehadiran,
        catatanUmumPeriode: gwMonitoringPeriode.catatanUmumPeriode,
        rekomendasiPeriodeDepan: gwMonitoringPeriode.rekomendasiPeriodeDepan,
        disetujuiPada: gwMonitoringPeriode.disetujuiPada,
        updatedAt: gwMonitoringPeriode.updatedAt,
      })
      .from(gwMonitoringPeriode)
      .innerJoin(studentProfiles, eq(gwMonitoringPeriode.studentId, studentProfiles.id))
      .where(conds.length > 0 ? and(...conds) : undefined)
      .orderBy(desc(gwMonitoringPeriode.updatedAt));
  }

  static async upsertMonitoring(access: GuruWaliAccessProfile, studentId: string, payload: any) {
    await assertAssignedStudent(access, studentId, { requireWriter: true });
    const ay = await getActiveAcademicYear();
    const academicYearId = payload.academicYearId || ay?.id;
    if (!academicYearId) throw new GwAccessError("Tahun pelajaran aktif belum diatur.", 400);
    const semester = payload.semester || ay?.semester || "Ganjil";
    await AcademicPeriodService.assertSemesterUnlocked({ academicYearId, semester });

    const [penugasan] = await db
      .select({ guruEmployeeId: gwPenugasanGuruWali.guruEmployeeId })
      .from(gwPenugasanGuruWali)
      .where(and(eq(gwPenugasanGuruWali.studentId, studentId), eq(gwPenugasanGuruWali.status, "aktif")))
      .limit(1);
    const guruEmployeeId = access.employeeId || penugasan?.guruEmployeeId;
    if (!guruEmployeeId) throw new GwAccessError("Pegawai Guru Wali belum tertaut.", 400);

    // Pull objective read-only snapshot
    const [raporRows, attRows] = await Promise.all([
      db.select({
        subjectName: masterSubjects.nama,
        nilaiAkhir: raporNilai.nilaiAkhir,
        nilaiSas: raporNilai.nilaiSas,
        semester: raporNilai.semester,
      }).from(raporNilai)
        .leftJoin(masterSubjects, eq(raporNilai.subjectId, masterSubjects.id))
        .where(and(eq(raporNilai.studentId, studentId), eq(raporNilai.academicYearId, academicYearId))),
      db.select({ status: attendanceRecords.status }).from(attendanceRecords).where(eq(attendanceRecords.studentId, studentId)),
    ]);

    const scores = raporRows
      .map((r) => Number(r.nilaiAkhir ?? r.nilaiSas))
      .filter((n) => Number.isFinite(n) && n > 0);
    const rerataNilai = scores.length > 0 ? Number((scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1)) : null;

    const totalAtt = attRows.length;
    const hadir = attRows.filter((a) => a.status === "Hadir" || a.status === "Terlambat").length;
    const hadirPct = totalAtt > 0 ? Math.round((hadir / totalAtt) * 100) : 100;

    const snapshotAkademik = { rerataNilai, jumlahMapel: raporRows.length, detail: raporRows.slice(0, 18) };
    const snapshotKehadiran = { totalHariTercatat: totalAtt, hadir, hadirPct };

    const [existing] = await db
      .select()
      .from(gwMonitoringPeriode)
      .where(
        and(
          eq(gwMonitoringPeriode.studentId, studentId),
          eq(gwMonitoringPeriode.academicYearId, academicYearId),
          eq(gwMonitoringPeriode.semester, semester)
        )
      )
      .limit(1);

    if (existing) {
      const [upd] = await db
        .update(gwMonitoringPeriode)
        .set({
          aspekData: payload.aspekData || existing.aspekData,
          snapshotAkademik,
          snapshotKehadiran,
          catatanUmumPeriode: payload.catatanUmumPeriode ?? existing.catatanUmumPeriode,
          rekomendasiPeriodeDepan: payload.rekomendasiPeriodeDepan ?? existing.rekomendasiPeriodeDepan,
          disetujuiPada: payload.disetujui ? new Date() : existing.disetujuiPada,
          updatedAt: new Date(),
        })
        .where(eq(gwMonitoringPeriode.id, existing.id))
        .returning();
      return upd;
    }

    const [ins] = await db
      .insert(gwMonitoringPeriode)
      .values({
        studentId,
        guruEmployeeId,
        academicYearId,
        semester,
        aspekData: payload.aspekData || {},
        snapshotAkademik,
        snapshotKehadiran,
        catatanUmumPeriode: payload.catatanUmumPeriode || null,
        rekomendasiPeriodeDepan: payload.rekomendasiPeriodeDepan || null,
        disetujuiPada: payload.disetujui ? new Date() : null,
      })
      .returning();
    return ins;
  }
}
