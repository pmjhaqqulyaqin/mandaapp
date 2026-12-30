import crypto from "crypto";
import { AcademicPeriodService } from "../academic-periods/service";
import { ClassService } from "../classes/service";
import { and, desc, eq, gte, inArray, lt, or, sql } from "drizzle-orm";
import ExcelJS from "exceljs";
import { db } from "../../db";
import {
  attendanceRecords,
  classes,
  employees,
  jenisSurats,
  jurnalEntries,
  jurnalStudentAttendance,
  kbkAbsensiFinalHarian,
  kbkAbsensiKoreksi,
  kbkAuditAksesSensitif,
  kbkBkBinaanKelas,
  kbkBkHomeVisit,
  kbkBkKonferensiKasus,
  kbkBkMasalahKasus,
  kbkBkSesiKonseling,
  kbkBkTopik,
  kbkImportBatch,
  masterKkas,
  kbkPelanggaranKategori,
  kbkPelanggaranSiswa,
  kbkPenerimaanPt,
  kbkPengaturan,
  kbkPerizinan,
  kbkPetugasAkses,
  kbkPiketJadwal,
  kbkSuratPeringatan,
  kbkPsikotesHasil,
  masterDutyTypes,
  masterSubjects,
  parentLinks,
  parentProfiles,
  studentProfiles,
  teacherDuties,
  teachingSubjects,
  user,
  waNotificationLog,
} from "../../db/schema";
import { sendWhatsApp, normalizePhone } from "../../lib/whatsapp";
import { EOfficeService } from "../eoffice/service";
import type { KbkAccessProfile } from "./permissions";
import {
  decryptBkText,
  diffDaysDate,
  encryptBkText,
  getActiveAcademicYearId,
  nowWitaTimeStr,
  todayWitaStr,
} from "./helpers";

export class KesiswaanBkService {
  static async logAudit(
    access: KbkAccessProfile,
    modul: string,
    aksi: string,
    targetId?: string,
    studentId?: string,
    keterangan?: string
  ) {
    try {
      await db.insert(kbkAuditAksesSensitif).values({
        userId: access.userId,
        roleSaatAkses: access.userRole,
        modul,
        aksi,
        targetId: targetId || null,
        studentId: studentId || null,
        ipAddress: access.clientIp || null,
        keterangan: keterangan || null,
      });
    } catch (_e) {
      // non-blocking audit
    }
  }

  static isWaliOnlyScoped(access: KbkAccessProfile): boolean {
    return (
      access.isWaliKelas &&
      !access.isWakamadKesiswaan &&
      !access.isAdmin &&
      !access.isKamad &&
      !access.isPetugasKesiswaan &&
      !access.isGuruBk
    );
  }

  static async getSettings() {
    const [existing] = await db.select().from(kbkPengaturan).limit(1);
    if (existing) return existing;
    const ayId = await getActiveAcademicYearId();
    const [created] = await db
      .insert(kbkPengaturan)
      .values({ academicYearId: ayId })
      .returning();
    return created;
  }

  static async updateSettings(userId: string, body: any) {
    const current = await this.getSettings();
    await AcademicPeriodService.assertAcademicYearWritable(current.academicYearId);
    if (body.academicYearId !== undefined && body.academicYearId !== current.academicYearId) {
      await AcademicPeriodService.assertAcademicYearWritable(body.academicYearId);
    }
    const [updated] = await db
      .update(kbkPengaturan)
      .set({
        academicYearId: body.academicYearId !== undefined ? body.academicYearId || null : current.academicYearId,
        ambangPoinSp1: body.ambangPoinSp1 ?? current.ambangPoinSp1,
        ambangPoinSp2: body.ambangPoinSp2 ?? current.ambangPoinSp2,
        ambangPoinSp3: body.ambangPoinSp3 ?? current.ambangPoinSp3,
        jendelaRisikoHari: body.jendelaRisikoHari ?? current.jendelaRisikoHari,
        koreksiBatasHari: body.koreksiBatasHari ?? current.koreksiBatasHari,
        bukuTamuRetensiHari: body.bukuTamuRetensiHari ?? current.bukuTamuRetensiHari,
        eofficeJenisSuratId: body.eofficeJenisSuratId !== undefined ? body.eofficeJenisSuratId || null : current.eofficeJenisSuratId,
        eofficeKkaKode: body.eofficeKkaKode !== undefined ? (body.eofficeKkaKode ? String(body.eofficeKkaKode).trim() : 'KS.05') : current.eofficeKkaKode,
        eofficeDerajatKode: body.eofficeDerajatKode !== undefined ? (body.eofficeDerajatKode ? String(body.eofficeDerajatKode).trim().toUpperCase() : 'B') : current.eofficeDerajatKode,
        izinkanWaliLihatMinatPsikotes: body.izinkanWaliLihatMinatPsikotes ?? current.izinkanWaliLihatMinatPsikotes,
        izinkanOrtuLihatMinatPsikotes: body.izinkanOrtuLihatMinatPsikotes ?? current.izinkanOrtuLihatMinatPsikotes,
        ortuTampilKehadiran: body.ortuTampilKehadiran ?? current.ortuTampilKehadiran,
        ortuTampilPerizinan: body.ortuTampilPerizinan ?? current.ortuTampilPerizinan,
        ortuTampilKedisiplinan: body.ortuTampilKedisiplinan ?? current.ortuTampilKedisiplinan,
        ortuTampilSp: body.ortuTampilSp ?? current.ortuTampilSp,
        ortuTampilPt: body.ortuTampilPt ?? current.ortuTampilPt,
        integrasiEofficeSp: body.integrasiEofficeSp ?? current.integrasiEofficeSp,
        kirimWaPerizinan: body.kirimWaPerizinan ?? current.kirimWaPerizinan,
        kirimWaSp: body.kirimWaSp ?? current.kirimWaSp,
        updatedBy: userId,
        updatedAt: new Date(),
      })
      .where(eq(kbkPengaturan.id, current.id))
      .returning();
    return updated;
  }

  static async listOfficers() {
    return db
      .select({
        id: kbkPetugasAkses.id,
        userId: kbkPetugasAkses.userId,
        employeeId: kbkPetugasAkses.employeeId,
        peranKesiswaan: kbkPetugasAkses.peranKesiswaan,
        isActive: kbkPetugasAkses.isActive,
        employeeName: employees.name,
        nip: employees.nip,
      })
      .from(kbkPetugasAkses)
      .leftJoin(employees, eq(kbkPetugasAkses.employeeId, employees.id))
      .orderBy(desc(kbkPetugasAkses.createdAt));
  }

  static async upsertOfficer(body: { employeeId: string; peranKesiswaan: string }) {
    const [emp] = await db.select().from(employees).where(eq(employees.id, body.employeeId)).limit(1);
    if (!emp || !emp.userId) {
      throw new Error("Pegawai belum memiliki akun login (userId) di MandaApp.");
    }
    const [existing] = await db
      .select()
      .from(kbkPetugasAkses)
      .where(
        and(
          or(eq(kbkPetugasAkses.employeeId, emp.id), eq(kbkPetugasAkses.userId, emp.userId)),
          eq(kbkPetugasAkses.peranKesiswaan, body.peranKesiswaan)
        )
      )
      .limit(1);
    if (existing) {
      const [upd] = await db
        .update(kbkPetugasAkses)
        .set({ userId: emp.userId, employeeId: emp.id, isActive: true, updatedAt: new Date() })
        .where(eq(kbkPetugasAkses.id, existing.id))
        .returning();
      return upd;
    }
    const [ins] = await db
      .insert(kbkPetugasAkses)
      .values({ userId: emp.userId, employeeId: emp.id, peranKesiswaan: body.peranKesiswaan, isActive: true })
      .returning();
    return ins;
  }

  static async deleteOfficer(id: string) {
    await db.delete(kbkPetugasAkses).where(eq(kbkPetugasAkses.id, id));
    return { success: true };
  }

  static async getDashboardSummary(access: KbkAccessProfile) {
    const today = todayWitaStr();
    const isScopedWali = this.isWaliOnlyScoped(access);
    const hasScopedClasses = isScopedWali && access.ownedClassIds.length > 0;
    const emptyWali = isScopedWali && access.ownedClassIds.length === 0;

    if (emptyWali) {
      return {
        totalSiswaDipantau: 0,
        koreksiHariIni: 0,
        izinKeluarAktif: 0,
        izinTerlambatKembali: 0,
        spAktif: 0,
        kasusBkAktif: 0,
        ptUnikDiterima: 0,
        ptTotalTawaran: 0,
      };
    }

    const stuConds: any[] = [inArray(studentProfiles.status, ["active", "Aktif", "aktif"])];
    if (hasScopedClasses) stuConds.push(inArray(studentProfiles.classId, access.ownedClassIds));

    const permConds: any[] = [inArray(kbkPerizinan.status, ["sedang_keluar", "terlambat_kembali"])];
    if (hasScopedClasses) permConds.push(inArray(kbkPerizinan.classId, access.ownedClassIds));

    const spConds: any[] = [inArray(kbkSuratPeringatan.status, ["diusulkan_bk", "draft", "menunggu_ttd", "terbit", "diterima_ortu"])];
    if (hasScopedClasses) spConds.push(inArray(kbkSuratPeringatan.classId, access.ownedClassIds));

    const bkConds: any[] = [inArray(kbkBkMasalahKasus.status, ["terbuka", "dalam_konseling", "pemantauan"])];
    if (hasScopedClasses) bkConds.push(inArray(kbkBkMasalahKasus.classId, access.ownedClassIds));

    const korConds: any[] = [eq(kbkAbsensiFinalHarian.tanggal, today)];
    if (hasScopedClasses) korConds.push(inArray(kbkAbsensiFinalHarian.classId, access.ownedClassIds));

    const ptConds: any[] = [];
    if (hasScopedClasses) ptConds.push(inArray(kbkPenerimaanPt.classId, access.ownedClassIds));

    const [students, openPerms, activeSp, openBk, koreksiToday, ptRows] = await Promise.all([
      db.select({ id: studentProfiles.id }).from(studentProfiles).where(and(...stuConds)),
      db.select({ id: kbkPerizinan.id, status: kbkPerizinan.status }).from(kbkPerizinan).where(and(...permConds)),
      db.select({ id: kbkSuratPeringatan.id }).from(kbkSuratPeringatan).where(and(...spConds)),
      db.select({ id: kbkBkMasalahKasus.id }).from(kbkBkMasalahKasus).where(and(...bkConds)),
      db.select({ id: kbkAbsensiFinalHarian.id }).from(kbkAbsensiFinalHarian).where(and(...korConds)),
      db
        .select({ studentId: kbkPenerimaanPt.studentId })
        .from(kbkPenerimaanPt)
        .where(ptConds.length ? and(...ptConds) : undefined),
    ]);

    return {
      totalSiswaDipantau: students.length,
      koreksiHariIni: koreksiToday.length,
      izinKeluarAktif: openPerms.length,
      izinTerlambatKembali: openPerms.filter((p) => p.status === "terlambat_kembali").length,
      spAktif: activeSp.length,
      kasusBkAktif: openBk.length,
      ptUnikDiterima: new Set(ptRows.map((r) => r.studentId)).size,
      ptTotalTawaran: ptRows.length,
    };
  }

  static async listKelasBinaan(access: KbkAccessProfile) {
    const periodClasses = await ClassService.getAllClasses();
    const allClasses = periodClasses.map((c) => ({
      id: c.id,
      name: c.name,
      homeroomTeacherId: c.homeroomTeacherId,
      waliName: c.homeroomTeacherName || null,
    }));

    if (this.isWaliOnlyScoped(access)) {
      return allClasses.filter((c) => access.ownedClassIds.includes(c.id));
    }
    return allClasses;
  }

  static async listRiwayatAbsensi(access: KbkAccessProfile, tanggal?: string, classId?: string) {
    const tgl = tanggal || todayWitaStr();
    const isScopedWali = this.isWaliOnlyScoped(access);
    if (isScopedWali && access.ownedClassIds.length === 0) return [];
    if (isScopedWali && classId && !access.ownedClassIds.includes(classId)) {
      throw new Error("Akses ditolak: Anda hanya dapat melihat absensi kelas binaan Anda.");
    }

    const conds: any[] = [inArray(studentProfiles.status, ["active", "Aktif", "aktif"])];
    if (classId) conds.push(eq(studentProfiles.classId, classId));
    else if (isScopedWali) conds.push(inArray(studentProfiles.classId, access.ownedClassIds));

    const students = await db
      .select({
        studentId: studentProfiles.id,
        fullName: studentProfiles.fullName,
        nis: studentProfiles.nis,
        nisn: studentProfiles.nisn,
        classId: studentProfiles.classId,
        className: studentProfiles.className,
      })
      .from(studentProfiles)
      .where(and(...conds))
      .orderBy(studentProfiles.fullName)
      .limit(200);

    if (students.length === 0) return [];
    const stuIds = students.map((s) => s.studentId);

    const [rawRecs, finals, koreksis, jurnalAtts] = await Promise.all([
      db
        .select()
        .from(attendanceRecords)
        .where(and(eq(attendanceRecords.date, tgl), inArray(attendanceRecords.studentId, stuIds))),
      db
        .select()
        .from(kbkAbsensiFinalHarian)
        .where(and(eq(kbkAbsensiFinalHarian.tanggal, tgl), inArray(kbkAbsensiFinalHarian.studentId, stuIds))),
      db
        .select({
          id: kbkAbsensiKoreksi.id,
          studentId: kbkAbsensiKoreksi.studentId,
          statusSesudah: kbkAbsensiKoreksi.statusSesudah,
          alasanKoreksi: kbkAbsensiKoreksi.alasanKoreksi,
          statusPersetujuan: kbkAbsensiKoreksi.statusPersetujuan,
          createdAt: kbkAbsensiKoreksi.createdAt,
        })
        .from(kbkAbsensiKoreksi)
        .where(and(eq(kbkAbsensiKoreksi.tanggal, tgl), inArray(kbkAbsensiKoreksi.studentId, stuIds)))
        .orderBy(desc(kbkAbsensiKoreksi.createdAt)),
      db
        .select({
          studentId: jurnalStudentAttendance.studentId,
          status: jurnalStudentAttendance.status,
          jamKe: jurnalEntries.jamKe,
          subjectName: masterSubjects.nama,
        })
        .from(jurnalStudentAttendance)
        .innerJoin(jurnalEntries, eq(jurnalStudentAttendance.jurnalEntryId, jurnalEntries.id))
        .leftJoin(masterSubjects, eq(jurnalEntries.subjectId, masterSubjects.id))
        .where(and(eq(jurnalEntries.date, tgl), inArray(jurnalStudentAttendance.studentId, stuIds))),
    ]);

    const recMap = new Map(rawRecs.map((r) => [r.studentId, r]));
    const finalMap = new Map(finals.map((f) => [f.studentId, f]));
    const koreksiMap = new Map<string, any>();
    koreksis.forEach((k) => {
      if (!koreksiMap.has(k.studentId)) koreksiMap.set(k.studentId, k);
    });
    const jurnalMap = new Map<string, any[]>();
    jurnalAtts.forEach((ja) => {
      const arr = jurnalMap.get(ja.studentId) || [];
      arr.push({ jamKe: ja.jamKe, subjectName: ja.subjectName, status: ja.status });
      jurnalMap.set(ja.studentId, arr);
    });

    return students.map((s) => {
      const raw = recMap.get(s.studentId);
      const fin = finalMap.get(s.studentId);
      const kor = koreksiMap.get(s.studentId);
      const statusAsli = raw?.status || "Belum Scan";
      return {
        ...s,
        tanggal: tgl,
        attendanceRecordId: raw?.id || null,
        checkIn: raw?.checkIn || null,
        statusAsli,
        statusFinal: fin?.statusFinal || statusAsli,
        sumberFinal: fin?.sumberFinal || (raw ? "scan_gerbang" : "belum_ada"),
        latestKoreksi: kor || null,
        jurnalMapelList: jurnalMap.get(s.studentId) || [],
      };
    });
  }

  static async submitKoreksiAbsensi(
    access: KbkAccessProfile,
    body: {
      studentId: string;
      tanggal: string;
      statusSesudah: string;
      alasanKoreksi: string;
      lampiranUrl?: string;
    }
  ) {
    const [stu] = await db.select().from(studentProfiles).where(eq(studentProfiles.id, body.studentId)).limit(1);
    if (!stu) throw new Error("Siswa tidak ditemukan.");
    if (this.isWaliOnlyScoped(access) && (!stu.classId || !access.ownedClassIds.includes(stu.classId))) {
      throw new Error("Akses ditolak: Anda hanya dapat mengoreksi absensi siswa kelas binaan Anda.");
    }

    const [cfg, raw] = await Promise.all([
      this.getSettings(),
      db
        .select()
        .from(attendanceRecords)
        .where(and(eq(attendanceRecords.studentId, body.studentId), eq(attendanceRecords.date, body.tanggal)))
        .limit(1)
        .then((rows) => rows[0]),
    ]);

    const today = todayWitaStr();
    const ageDays = diffDaysDate(body.tanggal, today);
    const maxSelfDays = cfg.koreksiBatasHari ?? 3;
    // Decision #6: > H+3 requires Wakamad or BK approval
    const needsApproval = ageDays > maxSelfDays && !access.canApproveKoreksiAbsensi;
    const statusAsliSnapshot = raw?.status || "Belum Scan";

    // Non-destructive: attendance_records is NEVER modified or deleted
    const [koreksi] = await db
      .insert(kbkAbsensiKoreksi)
      .values({
        studentId: body.studentId,
        attendanceRecordId: raw?.id || null,
        tanggal: body.tanggal,
        statusAsliSnapshot,
        statusSesudah: body.statusSesudah,
        alasanKoreksi: body.alasanKoreksi,
        lampiranUrl: body.lampiranUrl || null,
        dikoreksiOlehUserId: access.userId,
        statusPersetujuan: needsApproval ? "menunggu_wakamad" : "disetujui",
        approvedByUserId: needsApproval ? null : access.userId,
        approvedAt: needsApproval ? null : new Date(),
      })
      .returning();

    if (!needsApproval) {
      await this.upsertFinalHarian(stu, body.tanggal, statusAsliSnapshot, body.statusSesudah, koreksi.id);
    }

    await this.logAudit(
      access,
      "koreksi_absensi",
      "create",
      koreksi.id,
      body.studentId,
      `Asli: ${statusAsliSnapshot} -> ${body.statusSesudah} (${koreksi.statusPersetujuan})`
    );
    return koreksi;
  }

  private static async upsertFinalHarian(
    stu: { id: string; classId: string | null },
    tanggal: string,
    statusAsli: string,
    statusFinal: string,
    koreksiId: string
  ) {
    const [existingFinal] = await db
      .select()
      .from(kbkAbsensiFinalHarian)
      .where(and(eq(kbkAbsensiFinalHarian.studentId, stu.id), eq(kbkAbsensiFinalHarian.tanggal, tanggal)))
      .limit(1);

    if (existingFinal) {
      await db
        .update(kbkAbsensiFinalHarian)
        .set({
          statusFinal,
          sumberFinal: "koreksi_wali",
          koreksiTerakhirId: koreksiId,
          updatedAt: new Date(),
        })
        .where(eq(kbkAbsensiFinalHarian.id, existingFinal.id));
    } else {
      await db.insert(kbkAbsensiFinalHarian).values({
        studentId: stu.id,
        classId: stu.classId,
        tanggal,
        statusAsli,
        statusFinal,
        sumberFinal: "koreksi_wali",
        koreksiTerakhirId: koreksiId,
      });
    }
  }

  static async listKoreksiPending(access: KbkAccessProfile) {
    const isScopedWali = this.isWaliOnlyScoped(access);
    const conds: any[] = [];
    if (isScopedWali && access.ownedClassIds.length > 0) {
      conds.push(inArray(studentProfiles.classId, access.ownedClassIds));
    } else if (isScopedWali) {
      return [];
    }

    return db
      .select({
        id: kbkAbsensiKoreksi.id,
        studentId: kbkAbsensiKoreksi.studentId,
        studentName: studentProfiles.fullName,
        className: studentProfiles.className,
        tanggal: kbkAbsensiKoreksi.tanggal,
        statusAsliSnapshot: kbkAbsensiKoreksi.statusAsliSnapshot,
        statusSesudah: kbkAbsensiKoreksi.statusSesudah,
        alasanKoreksi: kbkAbsensiKoreksi.alasanKoreksi,
        statusPersetujuan: kbkAbsensiKoreksi.statusPersetujuan,
        createdAt: kbkAbsensiKoreksi.createdAt,
      })
      .from(kbkAbsensiKoreksi)
      .leftJoin(studentProfiles, eq(kbkAbsensiKoreksi.studentId, studentProfiles.id))
      .where(conds.length ? and(...conds) : undefined)
      .orderBy(desc(kbkAbsensiKoreksi.createdAt))
      .limit(100);
  }

  static async approveKoreksiAbsensi(access: KbkAccessProfile, id: string, approve: boolean, note?: string) {
    const [kor] = await db.select().from(kbkAbsensiKoreksi).where(eq(kbkAbsensiKoreksi.id, id)).limit(1);
    if (!kor) throw new Error("Data koreksi tidak ditemukan.");
    const [stu] = await db.select().from(studentProfiles).where(eq(studentProfiles.id, kor.studentId)).limit(1);
    if (!stu) throw new Error("Siswa tidak ditemukan.");

    const newStatus = approve ? "disetujui" : "ditolak";
    const [updated] = await db
      .update(kbkAbsensiKoreksi)
      .set({
        statusPersetujuan: newStatus,
        approvedByUserId: access.userId,
        approvedAt: new Date(),
        approvalNote: note || null,
      })
      .where(eq(kbkAbsensiKoreksi.id, id))
      .returning();

    if (approve) {
      await this.upsertFinalHarian(stu, kor.tanggal, kor.statusAsliSnapshot, kor.statusSesudah, kor.id);
    }

    await this.logAudit(
      access,
      "koreksi_absensi",
      approve ? "approve" : "reject",
      id,
      kor.studentId,
      `Persetujuan koreksi lewat batas H+3: ${newStatus}`
    );
    return updated;
  }

  static async listPiketJadwal() {
    return db
      .select({
        id: kbkPiketJadwal.id,
        hariKe: kbkPiketJadwal.hariKe,
        shiftNama: kbkPiketJadwal.shiftNama,
        jamMulai: kbkPiketJadwal.jamMulai,
        jamSelesai: kbkPiketJadwal.jamSelesai,
        lokasiPos: kbkPiketJadwal.lokasiPos,
        employeeId: kbkPiketJadwal.employeeId,
        teacherName: employees.name,
        teacherDutyId: kbkPiketJadwal.teacherDutyId,
      })
      .from(kbkPiketJadwal)
      .leftJoin(employees, eq(kbkPiketJadwal.employeeId, employees.id))
      .where(eq(kbkPiketJadwal.isActive, true))
      .orderBy(kbkPiketJadwal.hariKe);
  }

  static async createPiketJadwal(body: {
    employeeId: string;
    hariKe: number;
    shiftNama: string;
    jamMulai?: string;
    jamSelesai?: string;
    lokasiPos: string;
  }) {
    const conflicts = await db
      .select({ id: teachingSubjects.id, jamKe: teachingSubjects.jamKe })
      .from(teachingSubjects)
      .where(
        and(
          eq(teachingSubjects.employeeId, body.employeeId),
          eq(teachingSubjects.dayOfWeek, Number(body.hariKe)),
          eq(teachingSubjects.isActive, true)
        )
      );

    let dutyTypeId: string | null = null;
    const [piketType] = await db
      .select()
      .from(masterDutyTypes)
      .where(sql`lower(${masterDutyTypes.name}) like '%piket%'`)
      .limit(1);
    if (piketType) {
      dutyTypeId = piketType.id;
    } else {
      const [createdType] = await db
        .insert(masterDutyTypes)
        .values({ name: "Guru Piket Harian", color: "#059669", icon: "📋", isActive: true })
        .returning();
      dutyTypeId = createdType.id;
    }

    let teacherDutyId: string | null = null;
    if (dutyTypeId) {
      const [td] = await db
        .insert(teacherDuties)
        .values({
          dutyDate: todayWitaStr(),
          teacherId: body.employeeId,
          dutyTypeId,
          notes: `Piket ${body.shiftNama} - ${body.lokasiPos}`,
        })
        .returning();
      teacherDutyId = td.id;
    }

    const ayId = await getActiveAcademicYearId();
    const [created] = await db
      .insert(kbkPiketJadwal)
      .values({
        academicYearId: ayId,
        employeeId: body.employeeId,
        hariKe: Number(body.hariKe),
        shiftNama: body.shiftNama,
        jamMulai: body.jamMulai || "06:30",
        jamSelesai: body.jamSelesai || "13:00",
        lokasiPos: body.lokasiPos,
        teacherDutyId,
      })
      .returning();

    return {
      jadwal: created,
      warningBentrokKbm:
        conflicts.length > 0
          ? `Catatan: Guru ini memiliki ${conflicts.length} jadwal KBM pada hari ke-${body.hariKe}.`
          : null,
    };
  }

  static async deletePiketJadwal(id: string) {
    await db.update(kbkPiketJadwal).set({ isActive: false }).where(eq(kbkPiketJadwal.id, id));
    return { success: true };
  }

  static async listPerizinan(access: KbkAccessProfile, jenis?: string) {
    const isScopedWali = this.isWaliOnlyScoped(access);
    if (isScopedWali && access.ownedClassIds.length === 0) return [];

    const conds: any[] = [];
    if (jenis && jenis !== "semua") conds.push(eq(kbkPerizinan.jenisIzin, jenis));
    if (isScopedWali) conds.push(inArray(kbkPerizinan.classId, access.ownedClassIds));

    return db
      .select({
        id: kbkPerizinan.id,
        studentId: kbkPerizinan.studentId,
        classId: kbkPerizinan.classId,
        studentName: studentProfiles.fullName,
        className: studentProfiles.className,
        tanggal: kbkPerizinan.tanggal,
        jenisIzin: kbkPerizinan.jenisIzin,
        alasan: kbkPerizinan.alasan,
        jamKeMulai: kbkPerizinan.jamKeMulai,
        jamKeSelesai: kbkPerizinan.jamKeSelesai,
        jamKeluarAktual: kbkPerizinan.jamKeluarAktual,
        estimasiKembali: kbkPerizinan.estimasiKembali,
        jamKembaliAktual: kbkPerizinan.jamKembaliAktual,
        status: kbkPerizinan.status,
        qrToken: kbkPerizinan.qrToken,
        attachmentId: kbkPerizinan.attachmentId,
      })
      .from(kbkPerizinan)
      .leftJoin(studentProfiles, eq(kbkPerizinan.studentId, studentProfiles.id))
      .where(conds.length > 0 ? and(...conds) : undefined)
      .orderBy(desc(kbkPerizinan.createdAt))
      .limit(120);
  }

  static async listActivePerizinanForClass(classId: string, tanggal?: string) {
    const tgl = tanggal || todayWitaStr();
    return db
      .select({
        studentId: kbkPerizinan.studentId,
        jenisIzin: kbkPerizinan.jenisIzin,
        alasan: kbkPerizinan.alasan,
        status: kbkPerizinan.status,
        jamKeMulai: kbkPerizinan.jamKeMulai,
        jamKeSelesai: kbkPerizinan.jamKeSelesai,
      })
      .from(kbkPerizinan)
      .where(
        and(
          eq(kbkPerizinan.classId, classId),
          eq(kbkPerizinan.tanggal, tgl),
          inArray(kbkPerizinan.status, ["disetujui", "sedang_keluar", "terlambat_kembali"])
        )
      );
  }

  static async createPerizinan(access: KbkAccessProfile, body: any) {
    const [stu] = await db.select().from(studentProfiles).where(eq(studentProfiles.id, body.studentId)).limit(1);
    if (!stu) throw new Error("Siswa tidak ditemukan.");
    if (this.isWaliOnlyScoped(access) && (!stu.classId || !access.ownedClassIds.includes(stu.classId))) {
      throw new Error("Akses ditolak: Anda hanya dapat mencatat izin siswa kelas binaan Anda.");
    }
    const isOut = body.jenisIzin !== "tidak_masuk";
    const qrToken = isOut ? `IZN-${crypto.randomBytes(4).toString("hex").toUpperCase()}` : null;
    const [created] = await db
      .insert(kbkPerizinan)
      .values({
        studentId: body.studentId,
        classId: stu.classId,
        tanggal: body.tanggal || todayWitaStr(),
        jenisIzin: body.jenisIzin,
        alasan: body.alasan,
        jamKeMulai: body.jamKeMulai ? Number(body.jamKeMulai) : null,
        jamKeSelesai: body.jamKeSelesai ? Number(body.jamKeSelesai) : null,
        jamKeluarAktual: isOut ? body.jamKeluarAktual || nowWitaTimeStr() : null,
        estimasiKembali: isOut ? body.estimasiKembali || "12:00" : null,
        status: isOut ? "sedang_keluar" : "disetujui",
        pencatatUserId: access.userId,
        penyetujuEmployeeId: access.employeeId,
        attachmentId: body.attachmentId || null,
        qrToken,
      })
      .returning();
    return created;
  }

  static async markPermissionReturned(id: string) {
    const nowTime = nowWitaTimeStr();
    const [upd] = await db
      .update(kbkPerizinan)
      .set({ status: "kembali", jamKembaliAktual: nowTime, updatedAt: new Date() })
      .where(eq(kbkPerizinan.id, id))
      .returning();
    return upd;
  }

  static async listKamusPelanggaran() {
    const rows = await db
      .select()
      .from(kbkPelanggaranKategori)
      .where(eq(kbkPelanggaranKategori.isActive, true))
      .orderBy(kbkPelanggaranKategori.tipe, kbkPelanggaranKategori.kode);
    if (rows.length > 0) {
      const hasApresiasi = rows.some((r) => r.tipe === "apresiasi");
      if (hasApresiasi) return rows;
      // Seed default appreciation catalog once when migrating from v1
      const apDefaults = [
        {
          kode: "APR-01",
          tipe: "apresiasi",
          kategori: "Kebaikan & Akhlak",
          namaPelanggaran: "Membantu ketertiban / sikap teladan di kelas atau madrasah",
          tingkat: "positif",
          poinDefault: 5,
          pedomanPembinaan: "Berikan pujian tertulis & catat di apresiasi wali kelas",
        },
        {
          kode: "APR-02",
          tipe: "apresiasi",
          kategori: "Prestasi & Partisipasi",
          namaPelanggaran: "Berprestasi dalam lomba / kegiatan keagamaan / kepemimpinan siswa",
          tingkat: "positif",
          poinDefault: 15,
          pedomanPembinaan: "Sertakan dalam catatan prestasi non-akademik",
        },
      ];
      const inserted = await db.insert(kbkPelanggaranKategori).values(apDefaults).onConflictDoNothing().returning();
      return [...rows, ...inserted];
    }

    const defaults = [
      { kode: "KDS-01", tipe: "pelanggaran", kategori: "Kedisiplinan Waktu", namaPelanggaran: "Terlambat hadir > 15 menit tanpa alasan sah", tingkat: "ringan", poinDefault: 5, pedomanPembinaan: "Pembinaan guru piket & catat alasan" },
      { kode: "KDS-02", tipe: "pelanggaran", kategori: "Kerapian", namaPelanggaran: "Atribut seragam tidak lengkap", tingkat: "ringan", poinDefault: 5, pedomanPembinaan: "Teguran persuasif" },
      { kode: "KDS-03", tipe: "pelanggaran", kategori: "Ketertiban KBM", namaPelanggaran: "Menggunakan gawai di luar instruksi KBM", tingkat: "sedang", poinDefault: 15, pedomanPembinaan: "Titip sementara di wali kelas" },
      { kode: "KDS-04", tipe: "pelanggaran", kategori: "Kehadiran", namaPelanggaran: "Meninggalkan madrasah tanpa izin (Bolos)", tingkat: "berat", poinDefault: 25, pedomanPembinaan: "Pemanggilan orang tua & rujuk BK" },
      { kode: "APR-01", tipe: "apresiasi", kategori: "Kebaikan & Akhlak", namaPelanggaran: "Membantu ketertiban / sikap teladan di kelas atau madrasah", tingkat: "positif", poinDefault: 5, pedomanPembinaan: "Berikan pujian tertulis & catat di apresiasi wali kelas" },
      { kode: "APR-02", tipe: "apresiasi", kategori: "Prestasi & Partisipasi", namaPelanggaran: "Berprestasi dalam lomba / kegiatan keagamaan / kepemimpinan siswa", tingkat: "positif", poinDefault: 15, pedomanPembinaan: "Sertakan dalam catatan prestasi non-akademik" },
    ];
    return db.insert(kbkPelanggaranKategori).values(defaults).returning();
  }

  static async createKamusPelanggaran(body: any) {
    const [created] = await db
      .insert(kbkPelanggaranKategori)
      .values({
        kode: body.kode,
        tipe: body.tipe || "pelanggaran",
        kategori: body.kategori,
        namaPelanggaran: body.namaPelanggaran,
        tingkat: body.tipe === "apresiasi" ? "positif" : body.tingkat || "ringan",
        poinDefault: Number(body.poinDefault ?? body.bobotPoin ?? 5),
        pedomanPembinaan: body.pedomanPembinaan ?? body.tindakanDefault ?? null,
      })
      .returning();
    return created;
  }

  static async listPelanggaran(access: KbkAccessProfile) {
    const isScopedWali = this.isWaliOnlyScoped(access);
    if (isScopedWali && access.ownedClassIds.length === 0) return [];
    const activeAyId = await getActiveAcademicYearId();

    const conds: any[] = [];
    if (isScopedWali) conds.push(inArray(kbkPelanggaranSiswa.classId, access.ownedClassIds));
    // Decision #8: Per tahun ajaran aktif (include rows matching active AY or legacy null AY)
    if (activeAyId) {
      conds.push(or(eq(kbkPelanggaranSiswa.academicYearId, activeAyId), sql`${kbkPelanggaranSiswa.academicYearId} IS NULL`));
    }

    return db
      .select({
        id: kbkPelanggaranSiswa.id,
        studentId: kbkPelanggaranSiswa.studentId,
        classId: kbkPelanggaranSiswa.classId,
        studentName: studentProfiles.fullName,
        className: studentProfiles.className,
        tanggal: kbkPelanggaranSiswa.tanggal,
        lokasi: kbkPelanggaranSiswa.lokasi,
        deskripsiKejadian: kbkPelanggaranSiswa.deskripsiKejadian,
        tipe: kbkPelanggaranSiswa.tipe,
        poinSnapshot: kbkPelanggaranSiswa.poinSnapshot,
        sanksiPembinaan: kbkPelanggaranSiswa.sanksiPembinaan,
        statusPenanganan: kbkPelanggaranSiswa.statusPenanganan,
        namaPelanggaran: kbkPelanggaranKategori.namaPelanggaran,
        tingkat: kbkPelanggaranKategori.tingkat,
        kategori: kbkPelanggaranKategori.kategori,
      })
      .from(kbkPelanggaranSiswa)
      .leftJoin(studentProfiles, eq(kbkPelanggaranSiswa.studentId, studentProfiles.id))
      .leftJoin(kbkPelanggaranKategori, eq(kbkPelanggaranSiswa.kategoriId, kbkPelanggaranKategori.id))
      .where(conds.length ? and(...conds) : undefined)
      .orderBy(desc(kbkPelanggaranSiswa.createdAt))
      .limit(150);
  }

  static async createPelanggaran(access: KbkAccessProfile, body: any) {
    const [stu] = await db.select().from(studentProfiles).where(eq(studentProfiles.id, body.studentId)).limit(1);
    if (!stu) throw new Error("Siswa tidak ditemukan.");
    const [kat] = await db
      .select()
      .from(kbkPelanggaranKategori)
      .where(eq(kbkPelanggaranKategori.id, body.kategoriId))
      .limit(1);
    const tipe = body.tipe || kat?.tipe || "pelanggaran";
    const poin = Number(body.poinCustom || kat?.poinDefault || 5);
    const ayId = await getActiveAcademicYearId();

    const [created] = await db
      .insert(kbkPelanggaranSiswa)
      .values({
        studentId: body.studentId,
        classId: stu.classId,
        academicYearId: ayId,
        kategoriId: body.kategoriId,
        tipe,
        tanggal: body.tanggal || todayWitaStr(),
        lokasi: body.lokasi || "Area Madrasah",
        deskripsiKejadian: body.deskripsiKejadian || kat?.namaPelanggaran || "",
        poinSnapshot: poin,
        sanksiPembinaan:
          body.sanksiPembinaan ||
          kat?.pedomanPembinaan ||
          (tipe === "apresiasi" ? "Apresiasi pembinaan positif" : "Pembinaan wali kelas"),
        pelaporUserId: access.userId,
        statusPenanganan: body.rujukBk ? "dirujuk_bk" : tipe === "apresiasi" ? "selesai" : "pembinaan_wali",
        attachmentId: body.attachmentId || null,
      })
      .returning();

    if (body.rujukBk && tipe === "pelanggaran") {
      await db.insert(kbkBkMasalahKasus).values({
        studentId: body.studentId,
        classId: stu.classId,
        sumberRujukan: access.isWaliKelas ? "Wali Kelas" : access.isGuruPiket ? "Guru Piket" : "Kesiswaan / Guru",
        judulKasusUmum: `Rujukan Pembinaan: ${kat?.kategori || "Kedisiplinan"}`,
        prioritas: kat?.tingkat === "berat" ? "tinggi" : "sedang",
        status: "terbuka",
        statusKoordinasiPublik: "Rujukan baru menunggu penjadwalan sesi konseling awal oleh Guru BK.",
        pengirimUserId: access.userId,
      });
    }

    return created;
  }

  static async updatePelanggaranStatus(access: KbkAccessProfile, id: string, statusPenanganan: string) {
    const [row] = await db.select().from(kbkPelanggaranSiswa).where(eq(kbkPelanggaranSiswa.id, id)).limit(1);
    if (!row) throw new Error("Catatan kedisiplinan tidak ditemukan.");
    if (this.isWaliOnlyScoped(access) && (!row.classId || !access.ownedClassIds.includes(row.classId))) {
      throw new Error("Akses ditolak.");
    }
    const [upd] = await db
      .update(kbkPelanggaranSiswa)
      .set({ statusPenanganan })
      .where(eq(kbkPelanggaranSiswa.id, id))
      .returning();
    if (statusPenanganan === "dirujuk_bk") {
      await db.insert(kbkBkMasalahKasus).values({
        studentId: row.studentId,
        classId: row.classId,
        sumberRujukan: access.isWaliKelas ? "Wali Kelas" : "Kesiswaan / Guru",
        judulKasusUmum: `Rujukan Pembinaan: ${row.deskripsiKejadian || "Kedisiplinan"}`,
        prioritas: "sedang",
        status: "terbuka",
        statusKoordinasiPublik: "Rujukan tindak lanjut dari catatan disiplin, menunggu penjadwalan Guru BK.",
        pengirimUserId: access.userId,
      });
    }
    return upd;
  }

  static async listSp(access: KbkAccessProfile) {
    const isScopedWali = this.isWaliOnlyScoped(access);
    if (isScopedWali && access.ownedClassIds.length === 0) return [];
    const conds: any[] = [];
    if (isScopedWali) conds.push(inArray(kbkSuratPeringatan.classId, access.ownedClassIds));

    const rows = await db
      .select({
        id: kbkSuratPeringatan.id,
        studentId: kbkSuratPeringatan.studentId,
        classId: kbkSuratPeringatan.classId,
        studentName: studentProfiles.fullName,
        className: studentProfiles.className,
        sumberPengajuan: kbkSuratPeringatan.sumberPengajuan,
        jenisSp: kbkSuratPeringatan.jenisSp,
        nomorSurat: kbkSuratPeringatan.nomorSurat,
        eofficeSuratKeluarId: kbkSuratPeringatan.eofficeSuratKeluarId,
        verifyToken: kbkSuratPeringatan.verifyToken,
        tanggalTerbit: kbkSuratPeringatan.tanggalTerbit,
        tanggalPemanggilan: kbkSuratPeringatan.tanggalPemanggilan,
        lokasiPertemuan: kbkSuratPeringatan.lokasiPertemuan,
        ringkasanAlasan: kbkSuratPeringatan.ringkasanAlasan,
        poinSaatTerbit: kbkSuratPeringatan.poinSaatTerbit,
        status: kbkSuratPeringatan.status,
        pengusulUserId: kbkSuratPeringatan.pengusulUserId,
        penerbitBkUserId: kbkSuratPeringatan.penerbitBkUserId,
        disetujuiBkAt: kbkSuratPeringatan.disetujuiBkAt,
        catatanBk: kbkSuratPeringatan.catatanBk,
        penandatanganUserId: kbkSuratPeringatan.penandatanganUserId,
        ditandatanganiAt: kbkSuratPeringatan.ditandatanganiAt,
        konfirmasiOrtuStatus: kbkSuratPeringatan.konfirmasiOrtuStatus,
        konfirmasiOrtuCatatan: kbkSuratPeringatan.konfirmasiOrtuCatatan,
        createdAt: kbkSuratPeringatan.createdAt,
      })
      .from(kbkSuratPeringatan)
      .leftJoin(studentProfiles, eq(kbkSuratPeringatan.studentId, studentProfiles.id))
      .where(conds.length ? and(...conds) : undefined)
      .orderBy(desc(kbkSuratPeringatan.createdAt));

    const actorIds = Array.from(
      new Set(
        rows
          .flatMap((r) => [r.pengusulUserId, r.penerbitBkUserId, r.penandatanganUserId])
          .filter((v): v is string => Boolean(v))
      )
    );
    const userMap = new Map<string, string>();
    if (actorIds.length > 0) {
      const actorRows = await db
        .select({ id: user.id, name: user.name })
        .from(user)
        .where(inArray(user.id, actorIds));
      for (const a of actorRows) {
        userMap.set(a.id, a.name);
      }
    }

    return rows.map((r) => ({
      ...r,
      pengusulName: r.pengusulUserId ? userMap.get(r.pengusulUserId) || null : null,
      penerbitBkName: r.penerbitBkUserId ? userMap.get(r.penerbitBkUserId) || null : null,
      penandatanganName: r.penandatanganUserId ? userMap.get(r.penandatanganUserId) || null : null,
    }));
  }

  private static async pullEofficeNumberForSp(
    userId: string,
    stu: { fullName: string | null; className: string | null },
    jenisSp: string,
    preferredJenisSuratId?: string | null
  ): Promise<{ nomorSurat: string; eofficeSuratKeluarId: string | null }> {
    const studentName = stu.fullName || "Peserta Didik";
    const cfg = await this.getSettings();
    let nomorSurat = `SP-KBK/${Date.now().toString().slice(-4)}/${new Date().getFullYear()}`;
    let eofficeSuratKeluarId: string | null = null;

    if (cfg.integrasiEofficeSp !== false || preferredJenisSuratId) {
      try {
        let targetJenisId = preferredJenisSuratId || cfg.eofficeJenisSuratId;
        if (!targetJenisId) {
          const allJenis = await db.select().from(jenisSurats).where(eq(jenisSurats.aktif, true));
          const matched =
            allJenis.find((j) => /peringatan|panggilan|kesiswaan|siswa|sp/i.test(j.namaJenis || "")) || allJenis[0];
          targetJenisId = matched?.id || null;
        }
        if (targetJenisId) {
          const eofficeCfg = await EOfficeService.getSettings();
          let kkaKode = (cfg as any).eofficeKkaKode || eofficeCfg?.kkaKesiswaanDefault || "";
          if (!kkaKode) {
            const kkaRows = await db.select().from(masterKkas).where(eq(masterKkas.isKesiswaan, true)).limit(1);
            kkaKode = kkaRows[0]?.kode || "KS.05";
          }
          const generated = await EOfficeService.generateNomor({
            jenisSuratId: targetJenisId,
            derajatKode: (cfg as any).eofficeDerajatKode || "B",
            kodeSatker: eofficeCfg?.kodeJabatanDefault || "MA.18.07",
            mandatJenis: "langsung",
            kkaKode,
            sifat: "Segera",
            perihal: `${jenisSp} - ${studentName} (${stu.className || "-"})`,
            tujuan: `Orang Tua / Wali ${studentName}`,
            userId,
          });
          nomorSurat = generated.nomorLengkap;
          eofficeSuratKeluarId = generated.id;
        }
      } catch (_e) {
        // Fallback safe if E-Office jenis surat not configured yet
      }
    }

    return { nomorSurat, eofficeSuratKeluarId };
  }

  static async sendSpWhatsAppNotification(studentId: string, sp: { jenisSp: string; nomorSurat: string; tanggalPemanggilan: string | null; lokasiPertemuan: string | null }) {
    try {
      const cfg = await this.getSettings();
      if (!cfg.kirimWaSp) return;

      const [stu] = await db
        .select({ fullName: studentProfiles.fullName, className: studentProfiles.className })
        .from(studentProfiles)
        .where(eq(studentProfiles.id, studentId))
        .limit(1);
      if (!stu) return;

      const phones: { phone: string; name: string }[] = [];
      const seen = new Set<string>();
      const links = await db
        .select({ phone: parentLinks.phone, name: user.name })
        .from(parentLinks)
        .innerJoin(user, eq(parentLinks.userId, user.id))
        .where(and(eq(parentLinks.studentId, studentId), eq(parentLinks.notificationWa, true)));

      for (const l of links) {
        if (!l.phone) continue;
        const n = normalizePhone(l.phone);
        if (!seen.has(n)) {
          seen.add(n);
          phones.push({ phone: l.phone, name: l.name || "Orang Tua/Wali" });
        }
      }
      const profiles = await db
        .select({ phone: parentProfiles.phone, name: parentProfiles.name })
        .from(parentProfiles)
        .where(eq(parentProfiles.studentId, studentId));
      for (const p of profiles) {
        if (!p.phone) continue;
        const n = normalizePhone(p.phone);
        if (!seen.has(n)) {
          seen.add(n);
          phones.push({ phone: p.phone, name: p.name || "Orang Tua/Wali" });
        }
      }

      if (phones.length === 0) return;

      // Strictly NO sensitive BK counseling details in outgoing WA messages
      const label = sp.jenisSp === "Pemanggilan_Ortu" ? "Surat Pemanggilan Orang Tua" : `Surat Peringatan (${sp.jenisSp})`;
      const message =
        `Assalamu'alaikum Wr. Wb.\n` +
        `Yth. Bapak/Ibu Orang Tua/Wali dari *${stu.fullName}* (${stu.className || "-"}).\n\n` +
        `Madrasah menerbitkan *${label}* (No: ${sp.nomorSurat}).\n` +
        (sp.tanggalPemanggilan && sp.tanggalPemanggilan !== "-" ? `Jadwal Pertemuan: ${sp.tanggalPemanggilan} di ${sp.lokasiPertemuan || "Madrasah"}.\n` : "") +
        `Mohon kesediaan Bapak/Ibu membuka *Portal Orang Tua* di https://app.mandualotim.sch.id/portal-ortu untuk membaca keterangan resmi serta melakukan konfirmasi kehadiran.\n\n` +
        `Terima kasih — MAN 2 Lombok Timur`;

      for (const recipient of phones) {
        sendWhatsApp(recipient.phone, message)
          .then(async (res) => {
            try {
              await db.insert(waNotificationLog).values({
                studentId,
                phone: normalizePhone(recipient.phone),
                parentName: recipient.name,
                messageType: "sp_pemanggilan",
                statusSent: sp.jenisSp,
                deliveryStatus: res.success ? "sent" : "failed",
                errorMessage: res.error || null,
                gatewayMessageId: res.messageId || null,
              });
            } catch {}
          })
          .catch(() => {});
      }
    } catch {}
  }

  static async createSp(access: KbkAccessProfile, body: any) {
    const [stu] = await db.select().from(studentProfiles).where(eq(studentProfiles.id, body.studentId)).limit(1);
    if (!stu) throw new Error("Siswa tidak ditemukan.");

    // Strict mode determination:
    // - Wali Kelas (bukan BK/Admin) selalu berstatus "wali_kelas" (diusulkan_bk)
    // - Guru BK / Admin bisa memilih mode "guru_bk" (terbitkan ke TTD Kamad) atau "wali_kelas" (saat simulasi dari tab Wali Kelas)
    const canIssueDirect = access.canIssueSpByBk;
    const effectiveMode: "wali_kelas" | "guru_bk" =
      !canIssueDirect || body.modePengajuan === "wali_kelas" ? "wali_kelas" : "guru_bk";

    if (effectiveMode === "wali_kelas" && !access.isAdmin && !access.isGuruBk) {
      if (!access.isWaliKelas || !stu.classId || !access.ownedClassIds.includes(stu.classId)) {
        throw new Error("Akses ditolak: Wali Kelas hanya dapat mengusulkan SP untuk siswa kelas binaannya.");
      }
    }

    const ayId = await getActiveAcademicYearId();

    // Calculate current academic-year violation points if poinSaatTerbit not given
    let currentPoints = Number(body.poinSaatTerbit || 0);
    if (!currentPoints) {
      const pRows = await db
        .select({ poinSnapshot: kbkPelanggaranSiswa.poinSnapshot })
        .from(kbkPelanggaranSiswa)
        .where(
          and(
            eq(kbkPelanggaranSiswa.studentId, body.studentId),
            eq(kbkPelanggaranSiswa.tipe, "pelanggaran"),
            ...(ayId ? [or(eq(kbkPelanggaranSiswa.academicYearId, ayId), sql`${kbkPelanggaranSiswa.academicYearId} IS NULL`)] : [])
          )
        );
      currentPoints = pRows.reduce((s, r) => s + Number(r.poinSnapshot || 0), 0);
    }

    if (effectiveMode === "wali_kelas") {
      const [created] = await db
        .insert(kbkSuratPeringatan)
        .values({
          studentId: body.studentId,
          classId: stu.classId,
          academicYearId: ayId,
          sumberPengajuan: "wali_kelas",
          jenisSp: body.jenisSp,
          nomorSurat: "USULAN (Menunggu Guru BK)",
          eofficeSuratKeluarId: null,
          verifyToken: null,
          tanggalTerbit: todayWitaStr(),
          tanggalPemanggilan: body.tanggalPemanggilan || "-",
          lokasiPertemuan: body.lokasiPertemuan || "Ruang BK MAN 2 Lombok Timur",
          ringkasanAlasan: body.ringkasanAlasan || body.alasanSp || "-",
          poinSaatTerbit: currentPoints,
          status: "diusulkan_bk",
          pengusulUserId: access.userId,
          penerbitBkUserId: null,
          penandatanganUserId: null,
        })
        .returning();

      await this.logAudit(access, "sp", "propose", created.id, body.studentId, `Usulan ${body.jenisSp} oleh Wali Kelas`);
      return created;
    }

    // Direct issuance by Guru BK (no Wali Kelas proposal required -> menunggu TTD Kepala Madrasah)
    let nomorSurat = "SIAP TTD (Belum Tarik Nomor E-Office)";
    let eofficeSuratKeluarId: string | null = null;
    if (body.tarikNomorEoffice !== false) {
      const pulled = await this.pullEofficeNumberForSp(access.userId, stu, body.jenisSp, body.eofficeJenisSuratId);
      nomorSurat = pulled.nomorSurat;
      eofficeSuratKeluarId = pulled.eofficeSuratKeluarId;
    }

    const verifyToken = `SP-${crypto.randomBytes(5).toString("hex").toUpperCase()}`;
    const [created] = await db
      .insert(kbkSuratPeringatan)
      .values({
        studentId: body.studentId,
        classId: stu.classId,
        academicYearId: ayId,
        sumberPengajuan: "guru_bk",
        jenisSp: body.jenisSp,
        nomorSurat,
        eofficeSuratKeluarId,
        verifyToken,
        tanggalTerbit: todayWitaStr(),
        tanggalPemanggilan: body.tanggalPemanggilan || "-",
        lokasiPertemuan: body.lokasiPertemuan || "Ruang BK MAN 2 Lombok Timur",
        ringkasanAlasan: body.ringkasanAlasan || body.alasanSp || "-",
        poinSaatTerbit: currentPoints,
        status: "menunggu_ttd",
        pengusulUserId: access.userId,
        penerbitBkUserId: access.userId,
        disetujuiBkAt: new Date(),
        catatanBk: body.catatanBk || null,
        penandatanganUserId: null,
      })
      .returning();

    await this.logAudit(access, "sp", "issue_bk", created.id, body.studentId, `Terbit oleh BK ${body.jenisSp}: ${nomorSurat}`);
    return created;
  }

  static async bkReviewSp(access: KbkAccessProfile, id: string, body: any) {
    const [existing] = await db.select().from(kbkSuratPeringatan).where(eq(kbkSuratPeringatan.id, id)).limit(1);
    if (!existing) throw new Error("Usulan Surat Peringatan tidak ditemukan.");
    if (existing.status !== "diusulkan_bk" && existing.status !== "draft") {
      throw new Error(`Usulan SP sudah diproses sebelumnya (status: ${existing.status}).`);
    }

    const approve = body?.approve !== false;
    if (!approve) {
      const catatan = typeof body?.catatanBk === "string" && body.catatanBk.trim()
        ? body.catatanBk.trim()
        : "Usulan ditolak / dikembalikan oleh Guru BK untuk pembinaan lebih lanjut.";
      const [rejected] = await db
        .update(kbkSuratPeringatan)
        .set({
          status: "ditolak_bk",
          penerbitBkUserId: access.userId,
          disetujuiBkAt: new Date(),
          catatanBk: catatan,
        })
        .where(eq(kbkSuratPeringatan.id, id))
        .returning();
      await this.logAudit(access, "sp", "reject_bk", id, existing.studentId, `Usulan SP ditolak BK: ${catatan}`);
      return rejected;
    }

    const [stu] = await db.select().from(studentProfiles).where(eq(studentProfiles.id, existing.studentId)).limit(1);
    if (!stu) throw new Error("Data siswa tidak ditemukan.");

    const finalJenisSp = body?.jenisSp || existing.jenisSp;
    let nomorSurat = existing.nomorSurat;
    let eofficeSuratKeluarId = existing.eofficeSuratKeluarId;

    if (body?.tarikNomorEoffice !== false) {
      if (!eofficeSuratKeluarId) {
        const pulled = await this.pullEofficeNumberForSp(access.userId, stu, finalJenisSp, body?.eofficeJenisSuratId);
        nomorSurat = pulled.nomorSurat;
        eofficeSuratKeluarId = pulled.eofficeSuratKeluarId;
      }
    } else {
      nomorSurat = "SIAP TTD (Belum Tarik Nomor E-Office)";
      eofficeSuratKeluarId = null;
    }

    const verifyToken = existing.verifyToken || `SP-${crypto.randomBytes(5).toString("hex").toUpperCase()}`;
    const [updated] = await db
      .update(kbkSuratPeringatan)
      .set({
        jenisSp: finalJenisSp,
        nomorSurat,
        eofficeSuratKeluarId,
        verifyToken,
        tanggalTerbit: todayWitaStr(),
        tanggalPemanggilan: body?.tanggalPemanggilan !== undefined ? body.tanggalPemanggilan || "-" : existing.tanggalPemanggilan,
        lokasiPertemuan: body?.lokasiPertemuan !== undefined ? body.lokasiPertemuan || "Ruang BK MAN 2 Lombok Timur" : existing.lokasiPertemuan,
        ringkasanAlasan: body?.ringkasanAlasan !== undefined ? body.ringkasanAlasan || existing.ringkasanAlasan : existing.ringkasanAlasan,
        catatanBk: typeof body?.catatanBk === "string" && body.catatanBk.trim() ? body.catatanBk.trim() : null,
        penerbitBkUserId: access.userId,
        disetujuiBkAt: new Date(),
        status: "menunggu_ttd",
      })
      .where(eq(kbkSuratPeringatan.id, id))
      .returning();

    await this.logAudit(access, "sp", "approve_bk", id, existing.studentId, `Disetujui & diterbitkan BK (${finalJenisSp}: ${nomorSurat})`);
    return updated;
  }

  static async tarikNomorSp(access: KbkAccessProfile, id: string, body: any) {
    const [existing] = await db.select().from(kbkSuratPeringatan).where(eq(kbkSuratPeringatan.id, id)).limit(1);
    if (!existing) throw new Error("Surat Peringatan tidak ditemukan.");
    if (existing.status === "diusulkan_bk" || existing.status === "ditolak_bk") {
      throw new Error("Nomor surat E-Office hanya dapat ditarik setelah SP disetujui oleh Guru BK.");
    }
    if (["terbit", "diterima_ortu", "selesai"].includes(existing.status)) {
      throw new Error("Surat sudah ditandatangani dan terbit, nomor surat resmi tidak dapat diubah.");
    }
    if (existing.eofficeSuratKeluarId && !body?.forceRefresh) {
      throw new Error(`Surat ini sudah memiliki nomor E-Office (${existing.nomorSurat}).`);
    }

    const [stu] = await db.select().from(studentProfiles).where(eq(studentProfiles.id, existing.studentId)).limit(1);
    if (!stu) throw new Error("Data siswa tidak ditemukan.");

    const pulled = await this.pullEofficeNumberForSp(access.userId, stu, existing.jenisSp, body?.eofficeJenisSuratId);
    const verifyToken = existing.verifyToken || `SP-${crypto.randomBytes(5).toString("hex").toUpperCase()}`;

    const [updated] = await db
      .update(kbkSuratPeringatan)
      .set({
        nomorSurat: pulled.nomorSurat,
        eofficeSuratKeluarId: pulled.eofficeSuratKeluarId,
        verifyToken,
      })
      .where(eq(kbkSuratPeringatan.id, id))
      .returning();

    await this.logAudit(access, "sp", "pull_eoffice_number", id, existing.studentId, `Tarik nomor E-Office: ${pulled.nomorSurat}`);
    return updated;
  }

  static async deleteSpProposal(access: KbkAccessProfile, id: string) {
    const [existing] = await db.select().from(kbkSuratPeringatan).where(eq(kbkSuratPeringatan.id, id)).limit(1);
    if (!existing) throw new Error("Surat Peringatan tidak ditemukan.");
    if (existing.status !== "diusulkan_bk" && existing.status !== "ditolak_bk") {
      throw new Error("Hanya usulan yang masih menunggu atau ditolak BK yang dapat dibatalkan/dihapus.");
    }
    if (!access.canIssueSpByBk) {
      const ownsRecord =
        existing.pengusulUserId === access.userId ||
        Boolean(existing.classId && access.ownedClassIds.includes(existing.classId));
      if (!access.isWaliKelas || !ownsRecord) {
        throw new Error("Akses ditolak: hanya Wali Kelas pengusul atau Guru BK yang dapat membatalkan usulan ini.");
      }
    }

    await db.delete(kbkSuratPeringatan).where(eq(kbkSuratPeringatan.id, id));
    await this.logAudit(access, "sp", "cancel_proposal", id, existing.studentId, `Batalkan usulan ${existing.jenisSp}`);
    return { success: true };
  }

  static async approveSp(access: KbkAccessProfile, id: string) {
    const [existing] = await db.select().from(kbkSuratPeringatan).where(eq(kbkSuratPeringatan.id, id)).limit(1);
    if (!existing) throw new Error("Surat Peringatan tidak ditemukan.");
    if (existing.status === "diusulkan_bk") {
      throw new Error("Usulan SP masih menunggu persetujuan & penerbitan oleh Guru BK sebelum dapat ditandatangani Kepala Madrasah.");
    }
    if (existing.status === "ditolak_bk") {
      throw new Error("Usulan SP yang ditolak Guru BK tidak dapat ditandatangani.");
    }
    if (["terbit", "diterima_ortu", "selesai"].includes(existing.status)) {
      throw new Error("Surat Peringatan ini sudah ditandatangani dan terbit sebelumnya.");
    }

    let nomorSurat = existing.nomorSurat;
    let eofficeSuratKeluarId = existing.eofficeSuratKeluarId;
    if (!eofficeSuratKeluarId && (!nomorSurat || /^(USULAN|DRAFT|SIAP)/i.test(nomorSurat))) {
      const [stu] = await db.select().from(studentProfiles).where(eq(studentProfiles.id, existing.studentId)).limit(1);
      if (stu) {
        const pulled = await this.pullEofficeNumberForSp(access.userId, stu, existing.jenisSp);
        nomorSurat = pulled.nomorSurat;
        eofficeSuratKeluarId = pulled.eofficeSuratKeluarId;
      }
    }

    const verifyToken = existing.verifyToken || `SP-${crypto.randomBytes(5).toString("hex").toUpperCase()}`;
    const [upd] = await db
      .update(kbkSuratPeringatan)
      .set({
        status: "terbit",
        nomorSurat,
        eofficeSuratKeluarId,
        verifyToken,
        tanggalTerbit: todayWitaStr(),
        penandatanganUserId: access.userId,
        ditandatanganiAt: new Date(),
      })
      .where(eq(kbkSuratPeringatan.id, id))
      .returning();
    if (!upd) throw new Error("Surat Peringatan tidak ditemukan.");
    await this.logAudit(access, "sp", "sign_kamad", id, upd.studentId, `Ditandatangani Kepala Madrasah & Terbit: ${upd.nomorSurat}`);
    // Decision #11: Auto WA upon SP publication after Kamad signature
    this.sendSpWhatsAppNotification(upd.studentId, upd);
    return upd;
  }

  static async listBkBinaanKelas() {
    return db
      .select({
        id: kbkBkBinaanKelas.id,
        employeeId: kbkBkBinaanKelas.employeeId,
        teacherName: employees.name,
        classId: kbkBkBinaanKelas.classId,
        className: classes.name,
      })
      .from(kbkBkBinaanKelas)
      .leftJoin(employees, eq(kbkBkBinaanKelas.employeeId, employees.id))
      .leftJoin(classes, eq(kbkBkBinaanKelas.classId, classes.id))
      .orderBy(classes.name);
  }

  static async upsertBkBinaanKelas(body: { employeeId: string; classId: string }) {
    const ayId = await getActiveAcademicYearId();
    const [existing] = await db
      .select()
      .from(kbkBkBinaanKelas)
      .where(and(eq(kbkBkBinaanKelas.employeeId, body.employeeId), eq(kbkBkBinaanKelas.classId, body.classId)))
      .limit(1);
    if (existing) return existing;
    const [created] = await db
      .insert(kbkBkBinaanKelas)
      .values({ employeeId: body.employeeId, classId: body.classId, academicYearId: ayId })
      .returning();
    return created;
  }

  static async deleteBkBinaanKelas(id: string) {
    await db.delete(kbkBkBinaanKelas).where(eq(kbkBkBinaanKelas.id, id));
    return { success: true };
  }

  static async listBkTopik() {
    const rows = await db.select().from(kbkBkTopik).orderBy(kbkBkTopik.bidang, kbkBkTopik.judulTopik);
    if (rows.length > 0) return rows;
    const defaults = [
      { bidang: "Pribadi", judulTopik: "Pengelolaan Emosi & Kepercayaan Diri", tingkatSasaran: "X, XI, XII", materiRingkas: "Pendampingan regulasi diri & penyesuaian remaja madrasah." },
      { bidang: "Sosial", judulTopik: "Relasi Sebaya & Anti-Perundungan", tingkatSasaran: "X, XI, XII", materiRingkas: "Komunikasi asertif dan budaya madrasah aman." },
      { bidang: "Belajar", judulTopik: "Kedisiplinan Belajar & Manajemen Waktu", tingkatSasaran: "X, XI, XII", materiRingkas: "Identifikasi hambatan belajar & kehadiran." },
      { bidang: "Karir", judulTopik: "Perencanaan Studi Lanjut & Perguruan Tinggi", tingkatSasaran: "XI, XII", materiRingkas: "Pemetaan jurusan SNBP/SNBT/SPAN-PTKIN sesuai minat bakat." },
    ];
    return db.insert(kbkBkTopik).values(defaults).returning();
  }

  static async createBkTopik(body: any) {
    const [created] = await db
      .insert(kbkBkTopik)
      .values({
        bidang: body.bidang,
        judulTopik: body.judulTopik,
        tingkatSasaran: body.tingkatSasaran || null,
        materiRingkas: body.materiRingkas || null,
      })
      .returning();
    return created;
  }

  static async listBkCases(access: KbkAccessProfile) {
    const isScopedWali = this.isWaliOnlyScoped(access);
    if (isScopedWali && access.ownedClassIds.length === 0) return [];

    const conds: any[] = [];
    if (isScopedWali) {
      conds.push(inArray(kbkBkMasalahKasus.classId, access.ownedClassIds));
    } else if (!access.canViewBkSecret && !access.isWakamadKesiswaan && !access.isKamad && !access.isAdmin) {
      // Non-BK teachers/piket only see referrals they created
      conds.push(eq(kbkBkMasalahKasus.pengirimUserId, access.userId));
    }

    const rows = await db
      .select({
        id: kbkBkMasalahKasus.id,
        studentId: kbkBkMasalahKasus.studentId,
        classId: kbkBkMasalahKasus.classId,
        studentName: studentProfiles.fullName,
        className: studentProfiles.className,
        konselorEmployeeId: kbkBkMasalahKasus.konselorEmployeeId,
        konselorName: employees.name,
        sumberRujukan: kbkBkMasalahKasus.sumberRujukan,
        judulKasusUmum: kbkBkMasalahKasus.judulKasusUmum,
        tingkatKerahasiaan: kbkBkMasalahKasus.tingkatKerahasiaan,
        prioritas: kbkBkMasalahKasus.prioritas,
        status: kbkBkMasalahKasus.status,
        statusKoordinasiPublik: kbkBkMasalahKasus.statusKoordinasiPublik,
        modeSamaran: kbkBkMasalahKasus.modeSamaran,
        aliasNama: kbkBkMasalahKasus.aliasNama,
        jadwalTemu: kbkBkMasalahKasus.jadwalTemu,
        createdAt: kbkBkMasalahKasus.createdAt,
      })
      .from(kbkBkMasalahKasus)
      .leftJoin(studentProfiles, eq(kbkBkMasalahKasus.studentId, studentProfiles.id))
      .leftJoin(employees, eq(kbkBkMasalahKasus.konselorEmployeeId, employees.id))
      .where(conds.length ? and(...conds) : undefined)
      .orderBy(desc(kbkBkMasalahKasus.createdAt));

    return rows.map((r) => ({
      ...r,
      // Mask real student name on non-BK screens if student chose Mode Samaran, while Counselor sees real identity
      displayStudentName: r.modeSamaran && !access.canViewBkSecret ? r.aliasNama || "Siswa (Mode Samaran)" : r.studentName,
    }));
  }

  static async createBkCase(access: KbkAccessProfile, body: any) {
    const [stu] = await db.select().from(studentProfiles).where(eq(studentProfiles.id, body.studentId)).limit(1);
    if (!stu) throw new Error("Siswa tidak ditemukan.");
    if (this.isWaliOnlyScoped(access) && (!stu.classId || !access.ownedClassIds.includes(stu.classId))) {
      throw new Error("Akses ditolak: Anda hanya dapat merujuk siswa kelas binaan Anda.");
    }

    const [created] = await db
      .insert(kbkBkMasalahKasus)
      .values({
        studentId: body.studentId,
        classId: stu.classId,
        konselorEmployeeId: body.konselorEmployeeId || (access.isGuruBk ? access.employeeId : null),
        topikId: body.topikId || null,
        sumberRujukan:
          body.sumberRujukan ||
          (access.isWaliKelas ? "Wali Kelas" : access.isGuruPiket ? "Guru Piket" : access.isGuruBk ? "Guru BK" : "Guru"),
        judulKasusUmum: body.judulKasusUmum,
        tingkatKerahasiaan: body.tingkatKerahasiaan || "rahasia",
        prioritas: body.prioritas || "sedang",
        status: body.status || "terbuka",
        statusKoordinasiPublik:
          body.statusKoordinasiPublik || "Rujukan / Janji Temu dicatat, menunggu penjadwalan Guru BK.",
        pengirimUserId: access.userId,
        jadwalTemu: body.jadwalTemu || null,
      })
      .returning();

    await this.logAudit(access, "bk_konseling", "create_case", created.id, body.studentId, `Buat kasus/referral: ${body.judulKasusUmum}`);
    return created;
  }

  static async updateBkCaseStatus(access: KbkAccessProfile, id: string, body: any) {
    const [existing] = await db.select().from(kbkBkMasalahKasus).where(eq(kbkBkMasalahKasus.id, id)).limit(1);
    if (!existing) throw new Error("Kasus BK tidak ditemukan.");
    const [upd] = await db
      .update(kbkBkMasalahKasus)
      .set({
        status: body.status ?? existing.status,
        prioritas: body.prioritas ?? existing.prioritas,
        statusKoordinasiPublik:
          body.statusKoordinasiPublik !== undefined ? body.statusKoordinasiPublik : existing.statusKoordinasiPublik,
        jadwalTemu: body.jadwalTemu !== undefined ? body.jadwalTemu : existing.jadwalTemu,
        konselorEmployeeId:
          body.konselorEmployeeId !== undefined ? body.konselorEmployeeId : existing.konselorEmployeeId || access.employeeId,
        updatedAt: new Date(),
      })
      .where(eq(kbkBkMasalahKasus.id, id))
      .returning();
    await this.logAudit(access, "bk_konseling", "update_case", id, existing.studentId, `Status kasus -> ${upd.status}`);
    return upd;
  }

  static async getBkCaseDetail(access: KbkAccessProfile, kasusId: string) {
    const [kasus] = await db.select().from(kbkBkMasalahKasus).where(eq(kbkBkMasalahKasus.id, kasusId)).limit(1);
    if (!kasus) return null;

    if (this.isWaliOnlyScoped(access) && (!kasus.classId || !access.ownedClassIds.includes(kasus.classId))) {
      await this.logAudit(access, "bk_konseling", "blocked_read", kasusId, kasus.studentId, "Percobaan akses lintas kelas oleh Wali Kelas");
      throw new Error("Akses ditolak: Kasus ini bukan bagian dari kelas binaan Anda.");
    }

    if (!access.canViewBkSecret) {
      await this.logAudit(access, "bk_konseling", "blocked_read", kasusId, kasus.studentId, "Percobaan akses catatan privat BK oleh non-konselor");
      return {
        id: kasus.id,
        studentId: kasus.studentId,
        classId: kasus.classId,
        sumberRujukan: kasus.sumberRujukan,
        judulKasusUmum: kasus.judulKasusUmum,
        status: kasus.status,
        prioritas: kasus.prioritas,
        jadwalTemu: kasus.jadwalTemu,
        statusKoordinasiPublik: kasus.statusKoordinasiPublik,
        masked: true,
        sesiList: [],
      };
    }

    const sesiRows = await db
      .select()
      .from(kbkBkSesiKonseling)
      .where(eq(kbkBkSesiKonseling.kasusId, kasusId))
      .orderBy(desc(kbkBkSesiKonseling.createdAt));

    const sesiList = sesiRows.map((s) => ({
      ...s,
      catatanPrivat: decryptBkText(s.catatanPrivat),
    }));

    await this.logAudit(access, "bk_konseling", "view_detail", kasusId, kasus.studentId, "Membuka catatan sesi konseling rahasia (terenkripsi)");
    return {
      ...kasus,
      masked: false,
      sesiList,
    };
  }

  static async addBkSession(access: KbkAccessProfile, body: any) {
    const encryptedNote = encryptBkText(body.catatanPrivat);
    const [created] = await db
      .insert(kbkBkSesiKonseling)
      .values({
        kasusId: body.kasusId,
        tanggalSesi: body.tanggalSesi || `${todayWitaStr()} • ${nowWitaTimeStr()}`,
        metode: body.metode || "Tatap Muka Individual",
        catatanPrivat: encryptedNote,
        rencanaTindakLanjutUmum: body.rencanaTindakLanjutUmum || null,
        konselorUserId: access.userId,
      })
      .returning();

    if (body.statusKoordinasiPublik || body.statusKasus) {
      await db
        .update(kbkBkMasalahKasus)
        .set({
          ...(body.statusKoordinasiPublik ? { statusKoordinasiPublik: body.statusKoordinasiPublik } : {}),
          ...(body.statusKasus ? { status: body.statusKasus } : {}),
          updatedAt: new Date(),
        })
        .where(eq(kbkBkMasalahKasus.id, body.kasusId));
    }
    await this.logAudit(access, "bk_konseling", "create", created.id, undefined, "Menambahkan sesi konseling privat (terenkripsi AES-256-GCM)");
    return { ...created, catatanPrivat: body.catatanPrivat };
  }

  static async listHomeVisits(access: KbkAccessProfile) {
    if (!access.canViewBkSecret) {
      await this.logAudit(access, "bk_home_visit", "blocked_read", undefined, undefined, "Akses Home Visit dibatasi khusus Guru BK");
      return [];
    }
    const rows = await db
      .select({
        id: kbkBkHomeVisit.id,
        kasusId: kbkBkHomeVisit.kasusId,
        studentId: kbkBkHomeVisit.studentId,
        studentName: studentProfiles.fullName,
        className: studentProfiles.className,
        tanggalKunjungan: kbkBkHomeVisit.tanggalKunjungan,
        timKunjungan: kbkBkHomeVisit.timKunjungan,
        pihakDitemui: kbkBkHomeVisit.pihakDitemui,
        alamatKunjungan: kbkBkHomeVisit.alamatKunjungan,
        laporanPrivat: kbkBkHomeVisit.laporanPrivat,
        rekomendasiUmum: kbkBkHomeVisit.rekomendasiUmum,
        konfirmasiOrtuStatus: kbkBkHomeVisit.konfirmasiOrtuStatus,
        konfirmasiOrtuCatatan: kbkBkHomeVisit.konfirmasiOrtuCatatan,
        konfirmasiOrtuAt: kbkBkHomeVisit.konfirmasiOrtuAt,
        attachmentId: kbkBkHomeVisit.attachmentId,
      })
      .from(kbkBkHomeVisit)
      .leftJoin(studentProfiles, eq(kbkBkHomeVisit.studentId, studentProfiles.id))
      .orderBy(desc(kbkBkHomeVisit.createdAt));

    return rows.map((r) => ({ ...r, laporanPrivat: decryptBkText(r.laporanPrivat) }));
  }

  static async createHomeVisit(access: KbkAccessProfile, body: any) {
    const [created] = await db
      .insert(kbkBkHomeVisit)
      .values({
        kasusId: body.kasusId || null,
        studentId: body.studentId,
        tanggalKunjungan: body.tanggalKunjungan || todayWitaStr(),
        timKunjungan: body.timKunjungan || access.employeeName || "Guru BK & Wali Kelas",
        pihakDitemui: body.pihakDitemui,
        alamatKunjungan: body.alamatKunjungan || null,
        laporanPrivat: encryptBkText(body.laporanPrivat),
        rekomendasiUmum: body.rekomendasiUmum || null,
        attachmentId: body.attachmentId || null,
        createdByUserId: access.userId,
      })
      .returning();
    await this.logAudit(access, "bk_home_visit", "create", created.id, body.studentId, "Mencatat Home Visit rahasia (terenkripsi AES-256-GCM)");
    return { ...created, laporanPrivat: body.laporanPrivat };
  }

  static async listKonferensiKasus(access: KbkAccessProfile) {
    const rows = await db
      .select({
        id: kbkBkKonferensiKasus.id,
        kasusId: kbkBkKonferensiKasus.kasusId,
        studentId: kbkBkKonferensiKasus.studentId,
        studentName: studentProfiles.fullName,
        className: studentProfiles.className,
        tanggalKonferensi: kbkBkKonferensiKasus.tanggalKonferensi,
        pesertaRingkas: kbkBkKonferensiKasus.pesertaRingkas,
        kesepakatanUmum: kbkBkKonferensiKasus.kesepakatanUmum,
        laporanPrivat: kbkBkKonferensiKasus.laporanPrivat,
        konfirmasiOrtuStatus: kbkBkKonferensiKasus.konfirmasiOrtuStatus,
        konfirmasiOrtuAt: kbkBkKonferensiKasus.konfirmasiOrtuAt,
      })
      .from(kbkBkKonferensiKasus)
      .leftJoin(studentProfiles, eq(kbkBkKonferensiKasus.studentId, studentProfiles.id))
      .orderBy(desc(kbkBkKonferensiKasus.createdAt));

    return rows.map((r) => ({
      ...r,
      laporanPrivat: access.canViewBkSecret ? decryptBkText(r.laporanPrivat) : "[Terproteksi khusus Guru BK]",
    }));
  }

  static async createKonferensiKasus(access: KbkAccessProfile, body: any) {
    const [created] = await db
      .insert(kbkBkKonferensiKasus)
      .values({
        kasusId: body.kasusId || null,
        studentId: body.studentId,
        tanggalKonferensi: body.tanggalKonferensi || todayWitaStr(),
        pesertaRingkas: body.pesertaRingkas,
        kesepakatanUmum: body.kesepakatanUmum,
        laporanPrivat: encryptBkText(body.laporanPrivat || body.kesepakatanUmum),
        createdByUserId: access.userId,
      })
      .returning();
    await this.logAudit(access, "bk_home_visit", "create_konferensi", created.id, body.studentId, "Mencatat Konferensi Kasus");
    return { ...created, laporanPrivat: body.laporanPrivat || body.kesepakatanUmum };
  }

  static async listPsikotes(access: KbkAccessProfile) {
    const isScopedWali = this.isWaliOnlyScoped(access);
    if (isScopedWali && access.ownedClassIds.length === 0) return [];
    const conds: any[] = [];
    if (isScopedWali) conds.push(inArray(studentProfiles.classId, access.ownedClassIds));

    const rows = await db
      .select({
        id: kbkPsikotesHasil.id,
        studentId: kbkPsikotesHasil.studentId,
        studentName: studentProfiles.fullName,
        className: studentProfiles.className,
        tanggalTes: kbkPsikotesHasil.tanggalTes,
        lembagaPenyelenggara: kbkPsikotesHasil.lembagaPenyelenggara,
        iqSkor: kbkPsikotesHasil.iqSkor,
        iqKategori: kbkPsikotesHasil.iqKategori,
        gayaBelajar: kbkPsikotesHasil.gayaBelajar,
        bakatUtama: kbkPsikotesHasil.bakatUtama,
        riasecKode: kbkPsikotesHasil.riasecKode,
        mbtiTipe: kbkPsikotesHasil.mbtiTipe,
        rekomendasiJurusan: kbkPsikotesHasil.rekomendasiJurusan,
        catatanKonselor: kbkPsikotesHasil.catatanKonselor,
      })
      .from(kbkPsikotesHasil)
      .leftJoin(studentProfiles, eq(kbkPsikotesHasil.studentId, studentProfiles.id))
      .where(conds.length ? and(...conds) : undefined)
      .orderBy(desc(kbkPsikotesHasil.createdAt));

    return rows.map((r) => {
      if (access.canViewPsikotesRaw) return { ...r, maskedRaw: false };
      return {
        ...r,
        iqSkor: null,
        iqKategori: "Terproteksi",
        mbtiTipe: "Terproteksi",
        catatanKonselor: "Khusus Guru BK / Petugas Psikotes",
        maskedRaw: true,
      };
    });
  }

  static async createPsikotesManual(access: KbkAccessProfile, body: any) {
    const [stu] = await db.select().from(studentProfiles).where(eq(studentProfiles.id, body.studentId)).limit(1);
    if (!stu) throw new Error("Siswa tidak ditemukan.");
    const ayId = await getActiveAcademicYearId();
    const [created] = await db
      .insert(kbkPsikotesHasil)
      .values({
        studentId: body.studentId,
        academicYearId: ayId,
        tanggalTes: body.tanggalTes || todayWitaStr(),
        lembagaPenyelenggara: body.lembagaPenyelenggara || "Unit BK MAN 2 Lombok Timur",
        iqSkor: body.iqSkor ? Number(body.iqSkor) : null,
        iqKategori: body.iqKategori || null,
        gayaBelajar: body.gayaBelajar || null,
        bakatUtama: body.bakatUtama || null,
        riasecKode: body.riasecKode || null,
        mbtiTipe: body.mbtiTipe || null,
        rekomendasiJurusan: body.rekomendasiJurusan || null,
        catatanKonselor: body.catatanKonselor || null,
      })
      .returning();
    await this.logAudit(access, "psikotes", "create", created.id, body.studentId, "Input hasil asesmen/psikotes");
    return created;
  }

  static async previewImportExcel(kind: "psikotes" | "penerimaan_pt", buffer: Buffer) {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer as any);
    const ws = wb.worksheets[0];
    if (!ws) throw new Error("Sheet Excel kosong.");

    const students = await db
      .select({
        id: studentProfiles.id,
        nisn: studentProfiles.nisn,
        nis: studentProfiles.nis,
        fullName: studentProfiles.fullName,
        className: studentProfiles.className,
        classId: studentProfiles.classId,
        status: studentProfiles.status,
      })
      .from(studentProfiles);

    const byNisn = new Map(students.map((s) => [String(s.nisn || "").trim(), s]));
    const rows: any[] = [];

    ws.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return;
      const nisn = String(row.getCell(1).value || "").trim();
      const nama = String(row.getCell(2).value || "").trim();
      const matched = byNisn.get(nisn);

      if (kind === "psikotes") {
        rows.push({
          rowNo: rowNumber,
          nisn,
          namaFile: nama,
          matchedStudentId: matched?.id || null,
          matchedClass: matched?.className || "-",
          iqSkor: Number(row.getCell(3).value || 0) || null,
          gayaBelajar: String(row.getCell(4).value || ""),
          riasecKode: String(row.getCell(5).value || ""),
          rekomendasiJurusan: String(row.getCell(6).value || ""),
          valid: Boolean(matched),
          note: matched ? "Cocok via NISN" : "NISN tidak ditemukan di Data Master",
        });
      } else {
        const isXii = Boolean(matched?.className && /^XII\b/i.test(matched.className.trim()));
        const valid = Boolean(matched && isXii);
        rows.push({
          rowNo: rowNumber,
          nisn,
          namaFile: nama,
          matchedStudentId: matched?.id || null,
          matchedClass: matched?.className || "-",
          jalurMasuk: String(row.getCell(3).value || "SNBP"),
          namaKampus: String(row.getCell(4).value || ""),
          programStudi: String(row.getCell(5).value || ""),
          valid,
          note: !matched
            ? "NISN tidak ditemukan di Data Master"
            : isXii
              ? "Cocok Siswa Kelas XII"
              : `Ditolak: Siswa berada di kelas ${matched.className || "-"} (khusus Kelas XII)`,
        });
      }
    });

    return { kind, total: rows.length, validCount: rows.filter((r) => r.valid).length, rows };
  }

  static async commitImportExcel(access: KbkAccessProfile, kind: "psikotes" | "penerimaan_pt", fileName: string, rows: any[]) {
    const validRows = (rows || []).filter((r) => r.valid && r.matchedStudentId);
    const ayId = await getActiveAcademicYearId();
    const [batch] = await db
      .insert(kbkImportBatch)
      .values({
        jenisImport: kind,
        namaFile: fileName || `${kind}_import.xlsx`,
        totalBaris: rows?.length || 0,
        barisValid: validRows.length,
        barisError: (rows?.length || 0) - validRows.length,
        diimporOlehUserId: access.userId,
      })
      .returning();

    for (const r of validRows) {
      if (kind === "psikotes") {
        await db.insert(kbkPsikotesHasil).values({
          studentId: r.matchedStudentId,
          academicYearId: ayId,
          tanggalTes: todayWitaStr(),
          lembagaPenyelenggara: "Impor Excel",
          iqSkor: r.iqSkor || null,
          gayaBelajar: r.gayaBelajar || null,
          riasecKode: r.riasecKode || null,
          rekomendasiJurusan: r.rekomendasiJurusan || null,
          batchId: batch.id,
        });
      } else {
        const [stu] = await db
          .select({ classId: studentProfiles.classId })
          .from(studentProfiles)
          .where(eq(studentProfiles.id, r.matchedStudentId))
          .limit(1);
        await db.insert(kbkPenerimaanPt).values({
          studentId: r.matchedStudentId,
          classId: stu?.classId || null,
          academicYearId: ayId,
          jalurMasuk: r.jalurMasuk || "SNBP",
          namaKampus: r.namaKampus || "-",
          programStudi: r.programStudi || "-",
          statusPenerimaan: "diterima",
          batchId: batch.id,
        });
      }
    }

    return { batch, importedCount: validRows.length };
  }

  static async listPenerimaanPt(access: KbkAccessProfile) {
    const isScopedWali = this.isWaliOnlyScoped(access);
    if (isScopedWali && access.ownedClassIds.length === 0) return [];
    const conds: any[] = [];
    if (isScopedWali) conds.push(inArray(kbkPenerimaanPt.classId, access.ownedClassIds));

    return db
      .select({
        id: kbkPenerimaanPt.id,
        studentId: kbkPenerimaanPt.studentId,
        classId: kbkPenerimaanPt.classId,
        studentName: studentProfiles.fullName,
        className: studentProfiles.className,
        jalurMasuk: kbkPenerimaanPt.jalurMasuk,
        namaKampus: kbkPenerimaanPt.namaKampus,
        jenisKampus: kbkPenerimaanPt.jenisKampus,
        programStudi: kbkPenerimaanPt.programStudi,
        statusPenerimaan: kbkPenerimaanPt.statusPenerimaan,
        isPilihanFinal: kbkPenerimaanPt.isPilihanFinal,
        beasiswaInfo: kbkPenerimaanPt.beasiswaInfo,
      })
      .from(kbkPenerimaanPt)
      .leftJoin(studentProfiles, eq(kbkPenerimaanPt.studentId, studentProfiles.id))
      .where(conds.length ? and(...conds) : undefined)
      .orderBy(desc(kbkPenerimaanPt.createdAt));
  }

  static async createPenerimaanPt(body: any) {
    const [stu] = await db.select().from(studentProfiles).where(eq(studentProfiles.id, body.studentId)).limit(1);
    if (!stu) throw new Error("Siswa tidak ditemukan.");
    if (body.isPilihanFinal) {
      await db.update(kbkPenerimaanPt).set({ isPilihanFinal: false }).where(eq(kbkPenerimaanPt.studentId, body.studentId));
    }
    const ayId = await getActiveAcademicYearId();
    const [created] = await db
      .insert(kbkPenerimaanPt)
      .values({
        studentId: body.studentId,
        classId: stu.classId,
        academicYearId: ayId,
        jalurMasuk: body.jalurMasuk,
        namaKampus: body.namaKampus,
        jenisKampus: body.jenisKampus || "PTN",
        programStudi: body.programStudi,
        statusPenerimaan: body.statusPenerimaan || "diterima",
        isPilihanFinal: Boolean(body.isPilihanFinal),
        beasiswaInfo: body.beasiswaInfo || null,
      })
      .returning();
    return created;
  }

  static async setPtFinalChoice(id: string) {
    const [target] = await db.select().from(kbkPenerimaanPt).where(eq(kbkPenerimaanPt.id, id)).limit(1);
    if (!target) throw new Error("Data PT tidak ditemukan.");
    await db.update(kbkPenerimaanPt).set({ isPilihanFinal: false }).where(eq(kbkPenerimaanPt.studentId, target.studentId));
    const [upd] = await db
      .update(kbkPenerimaanPt)
      .set({ isPilihanFinal: true, statusPenerimaan: "registrasi_ulang" })
      .where(eq(kbkPenerimaanPt.id, id))
      .returning();
    return upd;
  }

  static async listAuditSensitif() {
    return db
      .select({
        id: kbkAuditAksesSensitif.id,
        userId: kbkAuditAksesSensitif.userId,
        userName: user.name,
        roleSaatAkses: kbkAuditAksesSensitif.roleSaatAkses,
        modul: kbkAuditAksesSensitif.modul,
        aksi: kbkAuditAksesSensitif.aksi,
        targetId: kbkAuditAksesSensitif.targetId,
        studentName: studentProfiles.fullName,
        ipAddress: kbkAuditAksesSensitif.ipAddress,
        keterangan: kbkAuditAksesSensitif.keterangan,
        createdAt: kbkAuditAksesSensitif.createdAt,
      })
      .from(kbkAuditAksesSensitif)
      .leftJoin(user, eq(kbkAuditAksesSensitif.userId, user.id))
      .leftJoin(studentProfiles, eq(kbkAuditAksesSensitif.studentId, studentProfiles.id))
      .orderBy(desc(kbkAuditAksesSensitif.createdAt))
      .limit(200);
  }
}
