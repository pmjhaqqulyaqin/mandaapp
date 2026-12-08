import { and, desc, eq, gte, inArray, sql } from "drizzle-orm";
import ExcelJS from "exceljs";
import { db } from "../../db";
import {
  attendanceRecords,
  classes,
  employees,
  jenisSurats,
  kbkAbsensiFinalHarian,
  kbkAbsensiKoreksi,
  kbkAuditAksesSensitif,
  kbkBkBinaanKelas,
  kbkBkHomeVisit,
  kbkBkMasalahKasus,
  kbkBkSesiKonseling,
  kbkBkTopik,
  kbkImportBatch,
  kbkPelanggaranKategori,
  kbkPelanggaranSiswa,
  kbkPenerimaanPt,
  kbkPengaturan,
  kbkPerizinan,
  kbkPetugasAkses,
  kbkPiketJadwal,
  kbkPiketLog,
  kbkPsikotesHasil,
  kbkSuratPeringatan,
  masterDutyTypes,
  studentProfiles,
  teacherDuties,
  teachingSubjects,
} from "../../db/schema";
import { EOfficeService } from "../eoffice/service";
import type { KbkAccessProfile } from "./permissions";

function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

export class KesiswaanBkService {
  static async logAudit(access: KbkAccessProfile, modul: string, aksi: string, targetId?: string, studentId?: string, keterangan?: string) {
    try {
      await db.insert(kbkAuditAksesSensitif).values({
        userId: access.userId,
        roleSaatAkses: access.userRole,
        modul,
        aksi,
        targetId: targetId || null,
        studentId: studentId || null,
        keterangan: keterangan || null,
      });
    } catch (_e) {
      // non-blocking audit
    }
  }

  static async getSettings() {
    const [existing] = await db.select().from(kbkPengaturan).limit(1);
    if (existing) return existing;
    const [created] = await db.insert(kbkPengaturan).values({}).returning();
    return created;
  }

  static async updateSettings(userId: string, body: any) {
    const current = await this.getSettings();
    const [updated] = await db
      .update(kbkPengaturan)
      .set({
        ambangPoinSp1: body.ambangPoinSp1 ?? current.ambangPoinSp1,
        ambangPoinSp2: body.ambangPoinSp2 ?? current.ambangPoinSp2,
        ambangPoinSp3: body.ambangPoinSp3 ?? current.ambangPoinSp3,
        jendelaRisikoHari: body.jendelaRisikoHari ?? current.jendelaRisikoHari,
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
    const [existing] = await db.select().from(kbkPetugasAkses).where(eq(kbkPetugasAkses.userId, emp.userId)).limit(1);
    if (existing) {
      const [upd] = await db
        .update(kbkPetugasAkses)
        .set({ peranKesiswaan: body.peranKesiswaan, isActive: true, updatedAt: new Date() })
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
    const today = todayStr();
    const isScopedWali = access.isWaliKelas && !access.isWakamadKesiswaan && !access.isAdmin && !access.isKamad && !access.isPetugasKesiswaan;

    const studentConds: any[] = [eq(studentProfiles.status, "active")];
    if (isScopedWali && access.ownedClassIds.length > 0) {
      studentConds.push(inArray(studentProfiles.classId, access.ownedClassIds));
    }

    const students = await db
      .select({ id: studentProfiles.id, classId: studentProfiles.classId })
      .from(studentProfiles)
      .where(and(...studentConds));

    const openPerms = await db
      .select({ id: kbkPerizinan.id, status: kbkPerizinan.status })
      .from(kbkPerizinan)
      .where(inArray(kbkPerizinan.status, ["sedang_keluar", "terlambat_kembali"]));

    const activeSp = await db
      .select({ id: kbkSuratPeringatan.id })
      .from(kbkSuratPeringatan)
      .where(inArray(kbkSuratPeringatan.status, ["draft", "menunggu_ttd", "terbit", "diterima_ortu"]));

    const openBk = await db
      .select({ id: kbkBkMasalahKasus.id })
      .from(kbkBkMasalahKasus)
      .where(inArray(kbkBkMasalahKasus.status, ["terbuka", "dalam_konseling", "pemantauan"]));

    const koreksiToday = await db
      .select({ id: kbkAbsensiFinalHarian.id })
      .from(kbkAbsensiFinalHarian)
      .where(eq(kbkAbsensiFinalHarian.tanggal, today));

    const ptRows = await db.select({ studentId: kbkPenerimaanPt.studentId }).from(kbkPenerimaanPt);
    const ptUniqueCount = new Set(ptRows.map((r) => r.studentId)).size;

    return {
      totalSiswaDipantau: students.length,
      koreksiHariIni: koreksiToday.length,
      izinKeluarAktif: openPerms.length,
      izinTerlambatKembali: openPerms.filter((p) => p.status === "terlambat_kembali").length,
      spAktif: activeSp.length,
      kasusBkAktif: openBk.length,
      ptUnikDiterima: ptUniqueCount,
      ptTotalTawaran: ptRows.length,
    };
  }

  static async listKelasBinaan(access: KbkAccessProfile) {
    const allClasses = await db
      .select({
        id: classes.id,
        name: classes.name,
        homeroomTeacherId: classes.homeroomTeacherId,
        waliName: employees.name,
      })
      .from(classes)
      .leftJoin(employees, eq(classes.homeroomTeacherId, employees.id))
      .orderBy(classes.name);

    const isScopedWali = access.isWaliKelas && !access.isWakamadKesiswaan && !access.isAdmin && !access.isKamad && !access.isPetugasKesiswaan && !access.isGuruBk;
    if (isScopedWali && access.ownedClassIds.length > 0) {
      return allClasses.filter((c) => access.ownedClassIds.includes(c.id));
    }
    return allClasses;
  }

  static async listRiwayatAbsensi(access: KbkAccessProfile, tanggal?: string, classId?: string) {
    const tgl = tanggal || todayStr();
    const conds: any[] = [eq(studentProfiles.status, "active")];
    if (classId) conds.push(eq(studentProfiles.classId, classId));
    else if (access.isWaliKelas && !access.isWakamadKesiswaan && !access.isAdmin && access.ownedClassIds.length > 0) {
      conds.push(inArray(studentProfiles.classId, access.ownedClassIds));
    }

    const students = await db
      .select({
        studentId: studentProfiles.id,
        fullName: studentProfiles.fullName,
        nis: studentProfiles.nis,
        classId: studentProfiles.classId,
        className: studentProfiles.className,
      })
      .from(studentProfiles)
      .where(and(...conds))
      .orderBy(studentProfiles.fullName)
      .limit(120);

    const recMap = new Map<string, any>();
    const rawRecs = await db.select().from(attendanceRecords).where(eq(attendanceRecords.date, tgl));
    rawRecs.forEach((r) => recMap.set(r.studentId, r));

    const finalMap = new Map<string, any>();
    const finals = await db.select().from(kbkAbsensiFinalHarian).where(eq(kbkAbsensiFinalHarian.tanggal, tgl));
    finals.forEach((f) => finalMap.set(f.studentId, f));

    return students.map((s) => {
      const raw = recMap.get(s.studentId);
      const fin = finalMap.get(s.studentId);
      const statusAsli = raw?.status || "Belum Scan";
      return {
        ...s,
        tanggal: tgl,
        attendanceRecordId: raw?.id || null,
        checkIn: raw?.checkIn || null,
        statusAsli,
        statusFinal: fin?.statusFinal || statusAsli,
        sumberFinal: fin?.sumberFinal || (raw ? "scan_gerbang" : "belum_ada"),
      };
    });
  }

  static async submitKoreksiAbsensi(access: KbkAccessProfile, body: { studentId: string; tanggal: string; statusSesudah: string; alasanKoreksi: string; lampiranUrl?: string }) {
    const [stu] = await db.select().from(studentProfiles).where(eq(studentProfiles.id, body.studentId)).limit(1);
    if (!stu) throw new Error("Siswa tidak ditemukan.");

    const [raw] = await db
      .select()
      .from(attendanceRecords)
      .where(and(eq(attendanceRecords.studentId, body.studentId), eq(attendanceRecords.date, body.tanggal)))
      .limit(1);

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
        statusPersetujuan: "disetujui",
      })
      .returning();

    const [existingFinal] = await db
      .select()
      .from(kbkAbsensiFinalHarian)
      .where(and(eq(kbkAbsensiFinalHarian.studentId, body.studentId), eq(kbkAbsensiFinalHarian.tanggal, body.tanggal)))
      .limit(1);

    if (existingFinal) {
      await db
        .update(kbkAbsensiFinalHarian)
        .set({
          statusFinal: body.statusSesudah,
          sumberFinal: "koreksi_wali",
          koreksiTerakhirId: koreksi.id,
          updatedAt: new Date(),
        })
        .where(eq(kbkAbsensiFinalHarian.id, existingFinal.id));
    } else {
      await db.insert(kbkAbsensiFinalHarian).values({
        studentId: body.studentId,
        classId: stu.classId,
        tanggal: body.tanggal,
        statusAsli: statusAsliSnapshot,
        statusFinal: body.statusSesudah,
        sumberFinal: "koreksi_wali",
        koreksiTerakhirId: koreksi.id,
      });
    }

    await this.logAudit(access, "koreksi_absensi", "create", koreksi.id, body.studentId, `Asli: ${statusAsliSnapshot} -> Final: ${body.statusSesudah}`);
    return koreksi;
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

  static async createPiketJadwal(body: { employeeId: string; hariKe: number; shiftNama: string; jamMulai?: string; jamSelesai?: string; lokasiPos: string }) {
    const conflicts = await db
      .select({ id: teachingSubjects.id, jamKe: teachingSubjects.jamKe })
      .from(teachingSubjects)
      .where(and(eq(teachingSubjects.employeeId, body.employeeId), eq(teachingSubjects.dayOfWeek, Number(body.hariKe)), eq(teachingSubjects.isActive, true)));

    // Sync with teacher_duties for LKH additional task integration
    let dutyTypeId: string | null = null;
    const [piketType] = await db.select().from(masterDutyTypes).where(sql`lower(${masterDutyTypes.name}) like '%piket%'`).limit(1);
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
          dutyDate: todayStr(),
          teacherId: body.employeeId,
          dutyTypeId,
          notes: `Piket ${body.shiftNama} - ${body.lokasiPos}`,
        })
        .returning();
      teacherDutyId = td.id;
    }

    const [created] = await db
      .insert(kbkPiketJadwal)
      .values({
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
      warningBentrokKbm: conflicts.length > 0 ? `Catatan: Guru ini memiliki ${conflicts.length} jadwal KBM pada hari ke-${body.hariKe}.` : null,
    };
  }

  static async deletePiketJadwal(id: string) {
    await db.update(kbkPiketJadwal).set({ isActive: false }).where(eq(kbkPiketJadwal.id, id));
    return { success: true };
  }

  static async listPerizinan(jenis?: string) {
    const conds: any[] = [];
    if (jenis && jenis !== "semua") conds.push(eq(kbkPerizinan.jenisIzin, jenis));
    return db
      .select({
        id: kbkPerizinan.id,
        studentId: kbkPerizinan.studentId,
        studentName: studentProfiles.fullName,
        className: studentProfiles.className,
        tanggal: kbkPerizinan.tanggal,
        jenisIzin: kbkPerizinan.jenisIzin,
        alasan: kbkPerizinan.alasan,
        jamKeluarAktual: kbkPerizinan.jamKeluarAktual,
        estimasiKembali: kbkPerizinan.estimasiKembali,
        jamKembaliAktual: kbkPerizinan.jamKembaliAktual,
        status: kbkPerizinan.status,
      })
      .from(kbkPerizinan)
      .leftJoin(studentProfiles, eq(kbkPerizinan.studentId, studentProfiles.id))
      .where(conds.length > 0 ? and(...conds) : undefined)
      .orderBy(desc(kbkPerizinan.createdAt))
      .limit(100);
  }

  static async createPerizinan(access: KbkAccessProfile, body: any) {
    const [stu] = await db.select().from(studentProfiles).where(eq(studentProfiles.id, body.studentId)).limit(1);
    if (!stu) throw new Error("Siswa tidak ditemukan.");
    const isOut = body.jenisIzin !== "tidak_masuk";
    const [created] = await db
      .insert(kbkPerizinan)
      .values({
        studentId: body.studentId,
        classId: stu.classId,
        tanggal: body.tanggal || todayStr(),
        jenisIzin: body.jenisIzin,
        alasan: body.alasan,
        jamKeluarAktual: isOut ? body.jamKeluarAktual || "10:00" : null,
        estimasiKembali: isOut ? body.estimasiKembali || "12:00" : null,
        status: isOut ? "sedang_keluar" : "disetujui",
        pencatatUserId: access.userId,
        penyetujuEmployeeId: access.employeeId,
      })
      .returning();
    return created;
  }

  static async markPermissionReturned(id: string) {
    const nowTime = new Date().toTimeString().slice(0, 5);
    const [upd] = await db
      .update(kbkPerizinan)
      .set({ status: "kembali", jamKembaliAktual: nowTime, updatedAt: new Date() })
      .where(eq(kbkPerizinan.id, id))
      .returning();
    return upd;
  }

  static async listKamusPelanggaran() {
    const rows = await db.select().from(kbkPelanggaranKategori).where(eq(kbkPelanggaranKategori.isActive, true)).orderBy(kbkPelanggaranKategori.kode);
    if (rows.length > 0) return rows;
    // Seed default dictionary on first access
    const defaults = [
      { kode: "KDS-01", kategori: "Kedisiplinan Waktu", namaPelanggaran: "Terlambat hadir > 15 menit tanpa alasan sah", tingkat: "ringan", poinDefault: 5, pedomanPembinaan: "Pembinaan guru piket & catat alasan" },
      { kode: "KDS-02", kategori: "Kerapian", namaPelanggaran: "Atribut seragam tidak lengkap", tingkat: "ringan", poinDefault: 5, pedomanPembinaan: "Teguran persuasif" },
      { kode: "KDS-03", kategori: "Ketertiban KBM", namaPelanggaran: "Menggunakan gawai di luar instruksi KBM", tingkat: "sedang", poinDefault: 15, pedomanPembinaan: "Titip sementara di wali kelas" },
      { kode: "KDS-04", kategori: "Kehadiran", namaPelanggaran: "Meninggalkan madrasah tanpa izin (Bolos)", tingkat: "berat", poinDefault: 25, pedomanPembinaan: "Pemanggilan orang tua & rujuk BK" },
    ];
    return db.insert(kbkPelanggaranKategori).values(defaults).returning();
  }

  static async createKamusPelanggaran(body: any) {
    const [created] = await db.insert(kbkPelanggaranKategori).values(body).returning();
    return created;
  }

  static async listPelanggaran() {
    return db
      .select({
        id: kbkPelanggaranSiswa.id,
        studentId: kbkPelanggaranSiswa.studentId,
        studentName: studentProfiles.fullName,
        className: studentProfiles.className,
        tanggal: kbkPelanggaranSiswa.tanggal,
        lokasi: kbkPelanggaranSiswa.lokasi,
        deskripsiKejadian: kbkPelanggaranSiswa.deskripsiKejadian,
        poinSnapshot: kbkPelanggaranSiswa.poinSnapshot,
        sanksiPembinaan: kbkPelanggaranSiswa.sanksiPembinaan,
        statusPenanganan: kbkPelanggaranSiswa.statusPenanganan,
        namaPelanggaran: kbkPelanggaranKategori.namaPelanggaran,
        tingkat: kbkPelanggaranKategori.tingkat,
      })
      .from(kbkPelanggaranSiswa)
      .leftJoin(studentProfiles, eq(kbkPelanggaranSiswa.studentId, studentProfiles.id))
      .leftJoin(kbkPelanggaranKategori, eq(kbkPelanggaranSiswa.kategoriId, kbkPelanggaranKategori.id))
      .orderBy(desc(kbkPelanggaranSiswa.createdAt))
      .limit(120);
  }

  static async createPelanggaran(access: KbkAccessProfile, body: any) {
    const [stu] = await db.select().from(studentProfiles).where(eq(studentProfiles.id, body.studentId)).limit(1);
    if (!stu) throw new Error("Siswa tidak ditemukan.");
    const [kat] = await db.select().from(kbkPelanggaranKategori).where(eq(kbkPelanggaranKategori.id, body.kategoriId)).limit(1);
    const poin = kat?.poinDefault ?? 5;

    const [created] = await db
      .insert(kbkPelanggaranSiswa)
      .values({
        studentId: body.studentId,
        classId: stu.classId,
        kategoriId: body.kategoriId,
        tanggal: body.tanggal || todayStr(),
        lokasi: body.lokasi || "Area Madrasah",
        deskripsiKejadian: body.deskripsiKejadian || kat?.namaPelanggaran || "",
        poinSnapshot: poin,
        sanksiPembinaan: body.sanksiPembinaan || kat?.pedomanPembinaan || "Pembinaan wali kelas",
        pelaporUserId: access.userId,
        statusPenanganan: body.rujukBk ? "dirujuk_bk" : "pembinaan_wali",
      })
      .returning();

    if (body.rujukBk) {
      await db.insert(kbkBkMasalahKasus).values({
        studentId: body.studentId,
        classId: stu.classId,
        sumberRujukan: access.isWaliKelas ? "Wali Kelas" : "Kesiswaan / Guru",
        judulKasusUmum: `Rujukan Pembinaan: ${kat?.kategori || "Kedisiplinan"}`,
        prioritas: kat?.tingkat === "berat" ? "tinggi" : "sedang",
        status: "terbuka",
        statusKoordinasiPublik: "Rujukan baru menunggu penjadwalan sesi konseling awal oleh Guru BK.",
      });
    }

    return created;
  }

  static async listSp() {
    return db
      .select({
        id: kbkSuratPeringatan.id,
        studentId: kbkSuratPeringatan.studentId,
        studentName: studentProfiles.fullName,
        className: studentProfiles.className,
        jenisSp: kbkSuratPeringatan.jenisSp,
        nomorSurat: kbkSuratPeringatan.nomorSurat,
        tanggalTerbit: kbkSuratPeringatan.tanggalTerbit,
        tanggalPemanggilan: kbkSuratPeringatan.tanggalPemanggilan,
        lokasiPertemuan: kbkSuratPeringatan.lokasiPertemuan,
        ringkasanAlasan: kbkSuratPeringatan.ringkasanAlasan,
        poinSaatTerbit: kbkSuratPeringatan.poinSaatTerbit,
        status: kbkSuratPeringatan.status,
        konfirmasiOrtuStatus: kbkSuratPeringatan.konfirmasiOrtuStatus,
        konfirmasiOrtuCatatan: kbkSuratPeringatan.konfirmasiOrtuCatatan,
      })
      .from(kbkSuratPeringatan)
      .leftJoin(studentProfiles, eq(kbkSuratPeringatan.studentId, studentProfiles.id))
      .orderBy(desc(kbkSuratPeringatan.createdAt));
  }

  static async createSp(access: KbkAccessProfile, body: any) {
    const [stu] = await db.select().from(studentProfiles).where(eq(studentProfiles.id, body.studentId)).limit(1);
    if (!stu) throw new Error("Siswa tidak ditemukan.");
    const cfg = await this.getSettings();

    let nomorSurat = `SP-KBK/${Date.now().toString().slice(-4)}/${new Date().getFullYear()}`;
    let eofficeSuratKeluarId: string | null = null;

    // Integrasi E-Office sesuai kebijakan user ("ambil dari eoffice")
    if (cfg.integrasiEofficeSp) {
      try {
        const [jenis] = await db.select().from(jenisSurats).where(eq(jenisSurats.aktif, true)).limit(1);
        if (jenis) {
          const generated = await EOfficeService.generateNomor({
            jenisSuratId: jenis.id,
            perihal: `${body.jenisSp} - ${stu.fullName} (${stu.className || "-"})`,
            tujuan: `Orang Tua / Wali ${stu.fullName}`,
            userId: access.userId,
          });
          nomorSurat = generated.nomorLengkap;
          eofficeSuratKeluarId = generated.id;
        }
      } catch (_e) {
        // Fallback aman jika template E-Office belum disiapkan admin
      }
    }

    const [created] = await db
      .insert(kbkSuratPeringatan)
      .values({
        studentId: body.studentId,
        classId: stu.classId,
        jenisSp: body.jenisSp,
        nomorSurat,
        eofficeSuratKeluarId,
        tanggalTerbit: todayStr(),
        tanggalPemanggilan: body.tanggalPemanggilan || "-",
        lokasiPertemuan: body.lokasiPertemuan || "Ruang Wakamad Kesiswaan",
        ringkasanAlasan: body.ringkasanAlasan,
        poinSaatTerbit: Number(body.poinSaatTerbit || 0),
        status: access.canApproveSp ? "terbit" : "menunggu_ttd",
        penandatanganUserId: access.canApproveSp ? access.userId : null,
      })
      .returning();

    await this.logAudit(access, "sp", "create", created.id, body.studentId, `Terbitkan ${body.jenisSp}: ${nomorSurat}`);
    return created;
  }

  static async approveSp(access: KbkAccessProfile, id: string) {
    const [upd] = await db
      .update(kbkSuratPeringatan)
      .set({ status: "terbit", penandatanganUserId: access.userId })
      .where(eq(kbkSuratPeringatan.id, id))
      .returning();
    await this.logAudit(access, "sp", "approve", id, upd?.studentId, `Setujui SP ${upd?.nomorSurat}`);
    return upd;
  }

  static async listBkCases(access: KbkAccessProfile) {
    const rows = await db
      .select({
        id: kbkBkMasalahKasus.id,
        studentId: kbkBkMasalahKasus.studentId,
        studentName: studentProfiles.fullName,
        className: studentProfiles.className,
        sumberRujukan: kbkBkMasalahKasus.sumberRujukan,
        judulKasusUmum: kbkBkMasalahKasus.judulKasusUmum,
        tingkatKerahasiaan: kbkBkMasalahKasus.tingkatKerahasiaan,
        prioritas: kbkBkMasalahKasus.prioritas,
        status: kbkBkMasalahKasus.status,
        statusKoordinasiPublik: kbkBkMasalahKasus.statusKoordinasiPublik,
        createdAt: kbkBkMasalahKasus.createdAt,
      })
      .from(kbkBkMasalahKasus)
      .leftJoin(studentProfiles, eq(kbkBkMasalahKasus.studentId, studentProfiles.id))
      .orderBy(desc(kbkBkMasalahKasus.createdAt));

    return rows;
  }

  static async getBkCaseDetail(access: KbkAccessProfile, kasusId: string) {
    const [kasus] = await db.select().from(kbkBkMasalahKasus).where(eq(kbkBkMasalahKasus.id, kasusId)).limit(1);
    if (!kasus) return null;

    if (!access.canViewBkSecret) {
      await this.logAudit(access, "bk_konseling", "blocked_read", kasusId, kasus.studentId, "Percobaan akses catatan privat BK oleh non-konselor");
      return {
        ...kasus,
        masked: true,
        sesiList: [],
      };
    }

    const sesiList = await db
      .select()
      .from(kbkBkSesiKonseling)
      .where(eq(kbkBkSesiKonseling.kasusId, kasusId))
      .orderBy(desc(kbkBkSesiKonseling.createdAt));

    await this.logAudit(access, "bk_konseling", "view_detail", kasusId, kasus.studentId, "Membuka catatan sesi konseling rahasia");
    return {
      ...kasus,
      masked: false,
      sesiList,
    };
  }

  static async addBkSession(access: KbkAccessProfile, body: any) {
    const [created] = await db
      .insert(kbkBkSesiKonseling)
      .values({
        kasusId: body.kasusId,
        tanggalSesi: body.tanggalSesi || `${todayStr()} • ${new Date().toTimeString().slice(0, 5)}`,
        metode: body.metode || "Tatap Muka Individual",
        catatanPrivat: body.catatanPrivat,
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
    await this.logAudit(access, "bk_konseling", "create", created.id, undefined, "Menambahkan sesi konseling privat");
    return created;
  }

  static async listHomeVisits(access: KbkAccessProfile) {
    if (!access.canViewBkSecret) {
      await this.logAudit(access, "bk_home_visit", "blocked_read", undefined, undefined, "Akses Home Visit dibatasi khusus Guru BK");
      return [];
    }
    return db
      .select({
        id: kbkBkHomeVisit.id,
        studentId: kbkBkHomeVisit.studentId,
        studentName: studentProfiles.fullName,
        className: studentProfiles.className,
        tanggalKunjungan: kbkBkHomeVisit.tanggalKunjungan,
        timKunjungan: kbkBkHomeVisit.timKunjungan,
        pihakDitemui: kbkBkHomeVisit.pihakDitemui,
        laporanPrivat: kbkBkHomeVisit.laporanPrivat,
        rekomendasiUmum: kbkBkHomeVisit.rekomendasiUmum,
      })
      .from(kbkBkHomeVisit)
      .leftJoin(studentProfiles, eq(kbkBkHomeVisit.studentId, studentProfiles.id))
      .orderBy(desc(kbkBkHomeVisit.createdAt));
  }

  static async createHomeVisit(access: KbkAccessProfile, body: any) {
    const [created] = await db
      .insert(kbkBkHomeVisit)
      .values({
        kasusId: body.kasusId || null,
        studentId: body.studentId,
        tanggalKunjungan: body.tanggalKunjungan || todayStr(),
        timKunjungan: body.timKunjungan || access.employeeName || "Guru BK & Wali Kelas",
        pihakDitemui: body.pihakDitemui,
        alamatKunjungan: body.alamatKunjungan || null,
        laporanPrivat: body.laporanPrivat,
        rekomendasiUmum: body.rekomendasiUmum || null,
        createdByUserId: access.userId,
      })
      .returning();
    await this.logAudit(access, "bk_home_visit", "create", created.id, body.studentId, "Mencatat Home Visit rahasia");
    return created;
  }

  static async listPsikotes(access: KbkAccessProfile) {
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

  static async previewImportExcel(kind: "psikotes" | "penerimaan_pt", buffer: Buffer) {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer as any);
    const ws = wb.worksheets[0];
    if (!ws) throw new Error("Sheet Excel kosong.");

    const students = await db
      .select({ id: studentProfiles.id, nisn: studentProfiles.nisn, nis: studentProfiles.nis, fullName: studentProfiles.fullName, className: studentProfiles.className, classId: studentProfiles.classId })
      .from(studentProfiles);

    const byNisn = new Map(students.map((s) => [String(s.nisn || "").trim(), s]));
    const rows: any[] = [];

    ws.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return; // header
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
        rows.push({
          rowNo: rowNumber,
          nisn,
          namaFile: nama,
          matchedStudentId: matched?.id || null,
          matchedClass: matched?.className || "-",
          jalurMasuk: String(row.getCell(3).value || "SNBP"),
          namaKampus: String(row.getCell(4).value || ""),
          programStudi: String(row.getCell(5).value || ""),
          valid: Boolean(matched),
          note: matched ? "Cocok via NISN" : "NISN tidak ditemukan di Data Master",
        });
      }
    });

    return { kind, total: rows.length, validCount: rows.filter((r) => r.valid).length, rows };
  }

  static async commitImportExcel(access: KbkAccessProfile, kind: "psikotes" | "penerimaan_pt", fileName: string, rows: any[]) {
    const validRows = (rows || []).filter((r) => r.valid && r.matchedStudentId);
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
          tanggalTes: todayStr(),
          lembagaPenyelenggara: "Impor Excel",
          iqSkor: r.iqSkor || null,
          gayaBelajar: r.gayaBelajar || null,
          riasecKode: r.riasecKode || null,
          rekomendasiJurusan: r.rekomendasiJurusan || null,
          batchId: batch.id,
        });
      } else {
        await db.insert(kbkPenerimaanPt).values({
          studentId: r.matchedStudentId,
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

  static async listPenerimaanPt() {
    return db
      .select({
        id: kbkPenerimaanPt.id,
        studentId: kbkPenerimaanPt.studentId,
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
      .orderBy(desc(kbkPenerimaanPt.createdAt));
  }

  static async createPenerimaanPt(body: any) {
    const [stu] = await db.select().from(studentProfiles).where(eq(studentProfiles.id, body.studentId)).limit(1);
    if (!stu) throw new Error("Siswa tidak ditemukan.");
    if (body.isPilihanFinal) {
      await db.update(kbkPenerimaanPt).set({ isPilihanFinal: false }).where(eq(kbkPenerimaanPt.studentId, body.studentId));
    }
    const [created] = await db
      .insert(kbkPenerimaanPt)
      .values({
        studentId: body.studentId,
        classId: stu.classId,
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
}
