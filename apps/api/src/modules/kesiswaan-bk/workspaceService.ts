import fs from "fs";
import path from "path";
import crypto from "crypto";
import { and, desc, eq, gte, inArray, lt, or, sql } from "drizzle-orm";
import { db } from "../../db";
import {
  attendanceRecords,
  classes,
  employees,
  gpBukuTamu,
  gpKelasKosongLog,
  gwPenugasanGuruWali,
  gwRencanaStudi,
  gwTargetPengembangan,
  kbkAbsensiFinalHarian,
  kbkBkBinaanKelas,
  kbkBkHomeVisit,
  kbkBkMasalahKasus,
  kbkBkSesiKonseling,
  kbkBkTopik,
  kbkPelanggaranKategori,
  kbkPelanggaranSiswa,
  kbkPenerimaanPt,
  kbkPengaturan,
  kbkPerizinan,
  kbkPiketJadwal,
  kbkPiketLog,
  kbkPrivateAttachments,
  kbkPsikotesHasil,
  kbkSuratPeringatan,
  lkhEntries,
  masterSubjects,
  parentProfiles,
  studentProfiles,
  teachingSubjects,
  wkJurnalPembinaan,
  wkPengurusKelas,
  wkPiketKebersihan,
} from "../../db/schema";
import { AnalyticsService } from "../analytics/service";
import { KesiswaanBkService } from "./service";
import type { KbkAccessProfile } from "./permissions";
import {
  encryptBkText,
  getActiveAcademicYearId,
  nowWitaTimeStr,
  PRIVATE_KBK_UPLOAD_DIR,
  todayWitaStr,
  witaDayOfWeek,
} from "./helpers";

export class KbkWorkspaceService {
  // ══════════════════════════════════════════════════════════════════
  // 1. MODUL WALI KELAS (Class Management & Monitoring)
  // ══════════════════════════════════════════════════════════════════

  static async getWaliDashboard(access: KbkAccessProfile, classIdParam?: string) {
    const today = todayWitaStr();
    const isScopedWali = KesiswaanBkService.isWaliOnlyScoped(access);
    const allClasses = await KesiswaanBkService.listKelasBinaan(access);
    if (allClasses.length === 0) {
      return {
        selectedClass: null,
        classes: [],
        metrics: { totalSiswa: 0, hadir: 0, terlambat: 0, izinAtauSakit: 0, belumScan: 0, koreksiPending: 0, rujukanTerbuka: 0 },
        earlyWarningStudents: [],
      };
    }

    const selectedClass =
      (classIdParam ? allClasses.find((c) => c.id === classIdParam) : null) || allClasses[0];
    if (isScopedWali && !access.ownedClassIds.includes(selectedClass.id)) {
      throw new Error("Akses ditolak: Bukan kelas binaan Anda.");
    }

    const [cfg, ayId, classStudents] = await Promise.all([
      KesiswaanBkService.getSettings(),
      getActiveAcademicYearId(),
      db
        .select({
          id: studentProfiles.id,
          fullName: studentProfiles.fullName,
          nis: studentProfiles.nis,
          nisn: studentProfiles.nisn,
          gender: studentProfiles.gender,
          photoUrl: studentProfiles.photoUrl,
        })
        .from(studentProfiles)
        .where(and(eq(studentProfiles.classId, selectedClass.id), inArray(studentProfiles.status, ["active", "Aktif", "aktif"])))
        .orderBy(studentProfiles.fullName),
    ]);

    const stuIds = classStudents.map((s) => s.id);
    if (stuIds.length === 0) {
      return {
        selectedClass,
        classes: allClasses,
        metrics: { totalSiswa: 0, hadir: 0, terlambat: 0, izinAtauSakit: 0, belumScan: 0, koreksiPending: 0, rujukanTerbuka: 0 },
        earlyWarningStudents: [],
      };
    }

    const riskDays = cfg.jendelaRisikoHari ?? 30;
    const riskSinceDate = new Date(Date.now() - riskDays * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

    const [rawAtt, finalAtt, riskViolations, openBk, activePerms] = await Promise.all([
      db.select().from(attendanceRecords).where(and(eq(attendanceRecords.date, today), inArray(attendanceRecords.studentId, stuIds))),
      db.select().from(kbkAbsensiFinalHarian).where(and(eq(kbkAbsensiFinalHarian.tanggal, today), inArray(kbkAbsensiFinalHarian.studentId, stuIds))),
      db
        .select({
          studentId: kbkPelanggaranSiswa.studentId,
          tipe: kbkPelanggaranSiswa.tipe,
          poinSnapshot: kbkPelanggaranSiswa.poinSnapshot,
        })
        .from(kbkPelanggaranSiswa)
        .where(
          and(
            inArray(kbkPelanggaranSiswa.studentId, stuIds),
            gte(kbkPelanggaranSiswa.tanggal, riskSinceDate),
            ...(ayId ? [or(eq(kbkPelanggaranSiswa.academicYearId, ayId), sql`${kbkPelanggaranSiswa.academicYearId} IS NULL`)] : [])
          )
        ),
      db
        .select({ id: kbkBkMasalahKasus.id })
        .from(kbkBkMasalahKasus)
        .where(and(eq(kbkBkMasalahKasus.classId, selectedClass.id), inArray(kbkBkMasalahKasus.status, ["terbuka", "dalam_konseling", "pemantauan"]))),
      db
        .select({ id: kbkPerizinan.id })
        .from(kbkPerizinan)
        .where(and(eq(kbkPerizinan.classId, selectedClass.id), eq(kbkPerizinan.tanggal, today), inArray(kbkPerizinan.status, ["disetujui", "sedang_keluar"]))),
    ]);

    const rawMap = new Map(rawAtt.map((r) => [r.studentId, r.status]));
    const finalMap = new Map(finalAtt.map((f) => [f.studentId, f.statusFinal]));

    let hadir = 0, terlambat = 0, izinAtauSakit = 0, belumScan = 0;
    stuIds.forEach((id) => {
      const st = finalMap.get(id) || rawMap.get(id) || "Belum Scan";
      if (st === "Hadir") hadir++;
      else if (st === "Terlambat") terlambat++;
      else if (["Sakit", "Izin", "Dispensasi"].includes(st)) izinAtauSakit++;
      else belumScan++;
    });

    const poinByStu = new Map<string, { pelanggaran: number; apresiasi: number }>();
    riskViolations.forEach((v) => {
      const cur = poinByStu.get(v.studentId) || { pelanggaran: 0, apresiasi: 0 };
      if (v.tipe === "apresiasi") cur.apresiasi += Number(v.poinSnapshot || 0);
      else cur.pelanggaran += Number(v.poinSnapshot || 0);
      poinByStu.set(v.studentId, cur);
    });

    const earlyWarningStudents = classStudents
      .map((s) => {
        const pts = poinByStu.get(s.id) || { pelanggaran: 0, apresiasi: 0 };
        const label =
          pts.pelanggaran >= (cfg.ambangPoinSp2 ?? 50)
            ? "Prioritas Pendampingan"
            : pts.pelanggaran >= (cfg.ambangPoinSp1 ?? 25)
              ? "Perlu Perhatian"
              : "Aman";
        return {
          ...s,
          poinPelanggaran: pts.pelanggaran,
          poinApresiasi: pts.apresiasi,
          indikatorRisiko: label,
          statusHariIni: finalMap.get(s.id) || rawMap.get(s.id) || "Belum Scan",
        };
      })
      .filter((s) => s.poinPelanggaran > 0 || s.statusHariIni === "Belum Scan" || s.statusHariIni === "Alpa")
      .sort((a, b) => b.poinPelanggaran - a.poinPelanggaran)
      .slice(0, 15);

    return {
      selectedClass,
      classes: allClasses,
      students: classStudents,
      metrics: {
        totalSiswa: classStudents.length,
        hadir,
        terlambat,
        izinAtauSakit,
        belumScan,
        izinHariIni: activePerms.length,
        rujukanTerbuka: openBk.length,
      },
      earlyWarningStudents,
    };
  }

  static async listPengurusKelas(access: KbkAccessProfile, classId: string) {
    if (KesiswaanBkService.isWaliOnlyScoped(access) && !access.ownedClassIds.includes(classId)) {
      throw new Error("Akses ditolak.");
    }
    return db
      .select({
        id: wkPengurusKelas.id,
        classId: wkPengurusKelas.classId,
        studentId: wkPengurusKelas.studentId,
        studentName: studentProfiles.fullName,
        nis: studentProfiles.nis,
        jabatan: wkPengurusKelas.jabatan,
        periode: wkPengurusKelas.periode,
      })
      .from(wkPengurusKelas)
      .leftJoin(studentProfiles, eq(wkPengurusKelas.studentId, studentProfiles.id))
      .where(and(eq(wkPengurusKelas.classId, classId), eq(wkPengurusKelas.isActive, true)));
  }

  static async addPengurusKelas(access: KbkAccessProfile, body: { classId: string; studentId: string; jabatan: string; periode?: string }) {
    if (KesiswaanBkService.isWaliOnlyScoped(access) && !access.ownedClassIds.includes(body.classId)) {
      throw new Error("Akses ditolak: Hanya untuk kelas binaan Anda.");
    }
    const ayId = await getActiveAcademicYearId();
    const [created] = await db
      .insert(wkPengurusKelas)
      .values({
        classId: body.classId,
        studentId: body.studentId,
        academicYearId: ayId,
        jabatan: body.jabatan,
        periode: body.periode || "TA Berjalan",
      })
      .returning();
    return created;
  }

  static async deletePengurusKelas(id: string) {
    await db.delete(wkPengurusKelas).where(eq(wkPengurusKelas.id, id));
    return { success: true };
  }

  static async listPiketKebersihan(access: KbkAccessProfile, classId: string) {
    if (KesiswaanBkService.isWaliOnlyScoped(access) && !access.ownedClassIds.includes(classId)) {
      throw new Error("Akses ditolak.");
    }
    return db
      .select({
        id: wkPiketKebersihan.id,
        classId: wkPiketKebersihan.classId,
        studentId: wkPiketKebersihan.studentId,
        studentName: studentProfiles.fullName,
        hariKe: wkPiketKebersihan.hariKe,
        areaTugas: wkPiketKebersihan.areaTugas,
      })
      .from(wkPiketKebersihan)
      .leftJoin(studentProfiles, eq(wkPiketKebersihan.studentId, studentProfiles.id))
      .where(eq(wkPiketKebersihan.classId, classId))
      .orderBy(wkPiketKebersihan.hariKe, studentProfiles.fullName);
  }

  static async addPiketKebersihan(access: KbkAccessProfile, body: { classId: string; studentId: string; hariKe: number; areaTugas?: string }) {
    if (KesiswaanBkService.isWaliOnlyScoped(access) && !access.ownedClassIds.includes(body.classId)) {
      throw new Error("Akses ditolak: Hanya untuk kelas binaan Anda.");
    }
    const [created] = await db
      .insert(wkPiketKebersihan)
      .values({
        classId: body.classId,
        studentId: body.studentId,
        hariKe: Number(body.hariKe),
        areaTugas: body.areaTugas || "Ruang Kelas",
      })
      .returning();
    return created;
  }

  static async deletePiketKebersihan(id: string) {
    await db.delete(wkPiketKebersihan).where(eq(wkPiketKebersihan.id, id));
    return { success: true };
  }

  static async listJurnalPembinaan(access: KbkAccessProfile, classId?: string) {
    const isScopedWali = KesiswaanBkService.isWaliOnlyScoped(access);
    if (isScopedWali && access.ownedClassIds.length === 0) return [];
    const conds: any[] = [];
    if (classId) {
      if (isScopedWali && !access.ownedClassIds.includes(classId)) throw new Error("Akses ditolak.");
      conds.push(eq(wkJurnalPembinaan.classId, classId));
    } else if (isScopedWali) {
      conds.push(inArray(wkJurnalPembinaan.classId, access.ownedClassIds));
    }

    return db
      .select({
        id: wkJurnalPembinaan.id,
        studentId: wkJurnalPembinaan.studentId,
        studentName: studentProfiles.fullName,
        className: studentProfiles.className,
        tanggal: wkJurnalPembinaan.tanggal,
        kategori: wkJurnalPembinaan.kategori,
        judul: wkJurnalPembinaan.judul,
        catatan: wkJurnalPembinaan.catatan,
        tindakLanjut: wkJurnalPembinaan.tindakLanjut,
        rujukBk: wkJurnalPembinaan.rujukBk,
        createdAt: wkJurnalPembinaan.createdAt,
      })
      .from(wkJurnalPembinaan)
      .leftJoin(studentProfiles, eq(wkJurnalPembinaan.studentId, studentProfiles.id))
      .where(conds.length ? and(...conds) : undefined)
      .orderBy(desc(wkJurnalPembinaan.createdAt))
      .limit(120);
  }

  static async createJurnalPembinaan(access: KbkAccessProfile, body: any) {
    const [stu] = await db.select().from(studentProfiles).where(eq(studentProfiles.id, body.studentId)).limit(1);
    if (!stu) throw new Error("Siswa tidak ditemukan.");
    if (KesiswaanBkService.isWaliOnlyScoped(access) && (!stu.classId || !access.ownedClassIds.includes(stu.classId))) {
      throw new Error("Akses ditolak: Hanya untuk kelas binaan Anda.");
    }
    const ayId = await getActiveAcademicYearId();
    const [created] = await db
      .insert(wkJurnalPembinaan)
      .values({
        studentId: body.studentId,
        classId: stu.classId,
        waliUserId: access.userId,
        academicYearId: ayId,
        tanggal: body.tanggal || todayWitaStr(),
        kategori: body.kategori || "Pembinaan",
        judul: body.judul,
        catatan: body.catatan,
        tindakLanjut: body.tindakLanjut || null,
        rujukBk: Boolean(body.rujukBk),
      })
      .returning();

    if (body.rujukBk) {
      await db.insert(kbkBkMasalahKasus).values({
        studentId: body.studentId,
        classId: stu.classId,
        sumberRujukan: "Wali Kelas",
        judulKasusUmum: `Rujukan Pembinaan Wali: ${body.judul}`,
        prioritas: "sedang",
        status: "terbuka",
        statusKoordinasiPublik: "Rujukan dari Jurnal Pembinaan Wali Kelas, menunggu jadwal konseling BK.",
        pengirimUserId: access.userId,
      });
    }
    return created;
  }

  // ══════════════════════════════════════════════════════════════════
  // 2. MODUL GURU PIKET (Daily Operations: Field Scan, Empty Class, Log->LKH, Buku Tamu 90d)
  // ══════════════════════════════════════════════════════════════════

  static async getPiketDashboard(access: KbkAccessProfile) {
    const today = todayWitaStr();
    const dow = witaDayOfWeek();

    const [todaySchedules, openPerms, todayTardies, monitor, logs] = await Promise.all([
      dow >= 1 && dow <= 6
        ? db
            .select({
              id: kbkPiketJadwal.id,
              employeeId: kbkPiketJadwal.employeeId,
              teacherName: employees.name,
              shiftNama: kbkPiketJadwal.shiftNama,
              jamMulai: kbkPiketJadwal.jamMulai,
              jamSelesai: kbkPiketJadwal.jamSelesai,
              lokasiPos: kbkPiketJadwal.lokasiPos,
            })
            .from(kbkPiketJadwal)
            .leftJoin(employees, eq(kbkPiketJadwal.employeeId, employees.id))
            .where(and(eq(kbkPiketJadwal.hariKe, dow), eq(kbkPiketJadwal.isActive, true)))
        : Promise.resolve([]),
      db
        .select({
          id: kbkPerizinan.id,
          studentName: studentProfiles.fullName,
          className: studentProfiles.className,
          jenisIzin: kbkPerizinan.jenisIzin,
          jamKeluarAktual: kbkPerizinan.jamKeluarAktual,
          estimasiKembali: kbkPerizinan.estimasiKembali,
          status: kbkPerizinan.status,
          qrToken: kbkPerizinan.qrToken,
        })
        .from(kbkPerizinan)
        .leftJoin(studentProfiles, eq(kbkPerizinan.studentId, studentProfiles.id))
        .where(inArray(kbkPerizinan.status, ["sedang_keluar", "terlambat_kembali"])),
      db
        .select({ id: kbkPelanggaranSiswa.id })
        .from(kbkPelanggaranSiswa)
        .where(and(eq(kbkPelanggaranSiswa.tanggal, today), eq(kbkPelanggaranSiswa.tipe, "pelanggaran"))),
      AnalyticsService.getClassroomMonitor().catch(() => ({ totalKelas: 0, totalTerisi: 0, totalKosong: 0, schedules: [] })),
      db
        .select()
        .from(kbkPiketLog)
        .where(eq(kbkPiketLog.tanggal, today))
        .orderBy(desc(kbkPiketLog.createdAt)),
    ]);

    return {
      tanggal: today,
      hariKe: dow,
      jadwalHariIni: todaySchedules,
      izinKeluarAktif: openPerms,
      jumlahPelanggaranHariIni: todayTardies.length,
      kelasKosongCount: monitor.totalKosong || 0,
      currentJamKe: (monitor as any).currentJamKe || null,
      logsHariIni: logs,
    };
  }

  static async quickFieldAction(
    access: KbkAccessProfile,
    body: {
      nisOrNisn?: string;
      studentId?: string;
      kategoriId: string;
      mode?: "terlambat" | "atribut" | "pelanggaran";
      deskripsi?: string;
      lokasi?: string;
      rujukBk?: boolean;
    }
  ) {
    let stu: any;
    if (body.studentId) {
      [stu] = await db.select().from(studentProfiles).where(eq(studentProfiles.id, body.studentId)).limit(1);
    } else if (body.nisOrNisn) {
      const code = body.nisOrNisn.trim();
      [stu] = await db
        .select()
        .from(studentProfiles)
        .where(or(eq(studentProfiles.nis, code), eq(studentProfiles.nisn, code)))
        .limit(1);
    }
    if (!stu) throw new Error("Siswa tidak ditemukan (periksa NIS/NISN/QR).");

    const today = todayWitaStr();
    const nowTime = nowWitaTimeStr();

    // If keterlambatan & no gate scan record today, write gate attendance_records non-destructively as Terlambat
    if (body.mode === "terlambat") {
      const [existingAtt] = await db
        .select({ id: attendanceRecords.id })
        .from(attendanceRecords)
        .where(and(eq(attendanceRecords.studentId, stu.id), eq(attendanceRecords.date, today)))
        .limit(1);
      if (!existingAtt) {
        await db.insert(attendanceRecords).values({
          studentId: stu.id,
          date: today,
          checkIn: nowTime,
          status: "Terlambat",
          method: "piket_mobile",
          note: body.deskripsi || "Dicatat Guru Piket",
          recordedBy: access.userId,
        });
      }
    }

    const created = await KesiswaanBkService.createPelanggaran(access, {
      studentId: stu.id,
      kategoriId: body.kategoriId,
      tanggal: today,
      lokasi: body.lokasi || "Gerbang / Area Piket",
      deskripsiKejadian: body.deskripsi || undefined,
      rujukBk: Boolean(body.rujukBk),
    });

    return { student: { id: stu.id, fullName: stu.fullName, className: stu.className }, record: created };
  }

  static async listPiketLogs() {
    return db
      .select({
        id: kbkPiketLog.id,
        piketJadwalId: kbkPiketLog.piketJadwalId,
        employeeId: kbkPiketLog.employeeId,
        teacherName: employees.name,
        tanggal: kbkPiketLog.tanggal,
        jamCheckin: kbkPiketLog.jamCheckin,
        jamCheckout: kbkPiketLog.jamCheckout,
        ringkasanKejadian: kbkPiketLog.ringkasanKejadian,
        keamananCatatan: kbkPiketLog.keamananCatatan,
        kebersihanCatatan: kbkPiketLog.kebersihanCatatan,
        insidenCatatan: kbkPiketLog.insidenCatatan,
        jumlahTerlambatDitangani: kbkPiketLog.jumlahTerlambatDitangani,
        jumlahIzinDiproses: kbkPiketLog.jumlahIzinDiproses,
        jumlahKelasKosongDitangani: kbkPiketLog.jumlahKelasKosongDitangani,
        syncedToLkh: kbkPiketLog.syncedToLkh,
        lkhEntryId: kbkPiketLog.lkhEntryId,
      })
      .from(kbkPiketLog)
      .leftJoin(employees, eq(kbkPiketLog.employeeId, employees.id))
      .orderBy(desc(kbkPiketLog.tanggal), desc(kbkPiketLog.createdAt))
      .limit(60);
  }

  static async saveAndSyncPiketLog(access: KbkAccessProfile, body: any) {
    if (!access.employeeId) throw new Error("Akun Anda belum terhubung ke Data Pegawai (employees.id).");
    const tgl = body.tanggal || todayWitaStr();
    const nowTime = nowWitaTimeStr();

    const [tardyRows, permRows, emptyRows] = await Promise.all([
      db.select({ id: kbkPelanggaranSiswa.id }).from(kbkPelanggaranSiswa).where(eq(kbkPelanggaranSiswa.tanggal, tgl)),
      db.select({ id: kbkPerizinan.id }).from(kbkPerizinan).where(eq(kbkPerizinan.tanggal, tgl)),
      db.select({ id: gpKelasKosongLog.id }).from(gpKelasKosongLog).where(eq(gpKelasKosongLog.tanggal, tgl)),
    ]);

    const [created] = await db
      .insert(kbkPiketLog)
      .values({
        piketJadwalId: body.piketJadwalId || null,
        employeeId: access.employeeId,
        tanggal: tgl,
        jamCheckin: body.jamCheckin || "06:30",
        jamCheckout: body.checkout ? body.jamCheckout || nowTime : body.jamCheckout || null,
        ringkasanKejadian: body.ringkasanKejadian,
        keamananCatatan: body.keamananCatatan || null,
        kebersihanCatatan: body.kebersihanCatatan || null,
        insidenCatatan: body.insidenCatatan || null,
        jumlahTerlambatDitangani: tardyRows.length,
        jumlahIzinDiproses: permRows.length,
        jumlahKelasKosongDitangani: emptyRows.length,
        syncedToLkh: false,
      })
      .returning();

    // Decision #4: Auto-sync to LKH Generator upon checkout / request
    if (body.syncToLkh !== false) {
      const clientUid = `piket-log:${created.id}`;
      const uraian =
        `Melaksanakan tugas Guru Piket Harian: ${body.ringkasanKejadian}. ` +
        `Menangani ${tardyRows.length} kedisiplinan, ${permRows.length} perizinan siswa, dan ${emptyRows.length} pemantauan kelas kosong.` +
        (body.insidenCatatan ? ` Insiden: ${body.insidenCatatan}.` : "");

      const [existingLkh] = await db
        .select({ id: lkhEntries.id })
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

      let lkhId = existingLkh?.id || null;
      if (!lkhId) {
        const [insertedLkh] = await db
          .insert(lkhEntries)
          .values({
            userId: access.userId,
            employeeId: access.employeeId,
            entryDate: tgl,
            groupLabel: "Guru Piket",
            kegiatan: "Tugas Guru Piket Harian",
            uraian,
            outputText: "Laporan Piket Harian & Jurnal Kejadian Madrasah",
            status: "saved",
            sourceType: "tugas",
            sourceRefKey: clientUid,
            clientUid,
          })
          .returning();
        lkhId = insertedLkh.id;
      }
      const [updated] = await db
        .update(kbkPiketLog)
        .set({ syncedToLkh: true, lkhEntryId: lkhId })
        .where(eq(kbkPiketLog.id, created.id))
        .returning();
      return updated;
    }

    return created;
  }

  static async getKelasKosongToday(overrideJamKe?: number) {
    const today = todayWitaStr();
    const monitor = await AnalyticsService.getClassroomMonitor(overrideJamKe);
    const logs = await db
      .select({
        id: gpKelasKosongLog.id,
        classId: gpKelasKosongLog.classId,
        jamKe: gpKelasKosongLog.jamKe,
        statusGuru: gpKelasKosongLog.statusGuru,
        tindakan: gpKelasKosongLog.tindakan,
        penggantiEmployeeId: gpKelasKosongLog.penggantiEmployeeId,
        penggantiName: employees.name,
        catatanTugas: gpKelasKosongLog.catatanTugas,
      })
      .from(gpKelasKosongLog)
      .leftJoin(employees, eq(gpKelasKosongLog.penggantiEmployeeId, employees.id))
      .where(eq(gpKelasKosongLog.tanggal, today))
      .orderBy(desc(gpKelasKosongLog.createdAt));

    const logByClass = new Map<string, any>();
    logs.forEach((l) => {
      if (!logByClass.has(`${l.classId}:${l.jamKe}`)) {
        logByClass.set(`${l.classId}:${l.jamKe}`, l);
      }
    });

    return {
      ...monitor,
      schedules: (monitor.schedules || []).map((s: any) => ({
        ...s,
        penanganan:
          logByClass.get(`${s.classId}:${s.jamKe}`) ||
          logByClass.get(`${s.classId}:${monitor.currentJamKe}`) ||
          null,
      })),
      handledLogsToday: logs,
    };
  }

  // Decision #5: Guru Piket directly assigns substitute/task without Wakamad approval
  static async assignKelasKosong(access: KbkAccessProfile, body: any) {
    const [created] = await db
      .insert(gpKelasKosongLog)
      .values({
        tanggal: body.tanggal || todayWitaStr(),
        jamKe: String(body.jamKe || "-"),
        classId: body.classId,
        teachingSubjectId: body.teachingSubjectId || null,
        guruAsalId: body.guruAsalId || null,
        statusGuru: body.statusGuru || "Belum Hadir",
        tindakan: body.tindakan || "Tugas Mandiri",
        penggantiEmployeeId: body.penggantiEmployeeId || null,
        catatanTugas: body.catatanTugas || null,
        pencatatUserId: access.userId,
      })
      .returning();
    return created;
  }

  // Decision #3: Buku Tamu di Pos Depan Lobi dengan retensi 90 hari otomatis (UU PDP)
  static async purgeExpiredBukuTamu() {
    try {
      await db.delete(gpBukuTamu).where(lt(gpBukuTamu.retensiHapusPada, new Date()));
    } catch {}
  }

  static async listBukuTamu() {
    await this.purgeExpiredBukuTamu();
    return db
      .select({
        id: gpBukuTamu.id,
        namaTamu: gpBukuTamu.namaTamu,
        instansi: gpBukuTamu.instansi,
        noHp: gpBukuTamu.noHp,
        kategoriTamu: gpBukuTamu.kategoriTamu,
        keperluan: gpBukuTamu.keperluan,
        pihakDitujuEmployeeId: gpBukuTamu.pihakDitujuEmployeeId,
        pihakDitujuNama: gpBukuTamu.pihakDitujuNama,
        waktuMasuk: gpBukuTamu.waktuMasuk,
        waktuKeluar: gpBukuTamu.waktuKeluar,
        status: gpBukuTamu.status,
        retensiHapusPada: gpBukuTamu.retensiHapusPada,
      })
      .from(gpBukuTamu)
      .orderBy(desc(gpBukuTamu.waktuMasuk))
      .limit(100);
  }

  static async createBukuTamu(access: KbkAccessProfile, body: any) {
    await this.purgeExpiredBukuTamu();
    const cfg = await KesiswaanBkService.getSettings();
    const retentionDays = cfg.bukuTamuRetensiHari ?? 90;
    const retensiHapusPada = new Date(Date.now() + retentionDays * 24 * 60 * 60 * 1000);

    let tujuanNama = body.pihakDitujuNama || null;
    if (body.pihakDitujuEmployeeId && !tujuanNama) {
      const [emp] = await db.select({ name: employees.name }).from(employees).where(eq(employees.id, body.pihakDitujuEmployeeId)).limit(1);
      tujuanNama = emp?.name || null;
    }

    const [created] = await db
      .insert(gpBukuTamu)
      .values({
        namaTamu: body.namaTamu,
        instansi: body.instansi || null,
        noHp: body.noHp || null,
        kategoriTamu: body.kategoriTamu || "Umum",
        keperluan: body.keperluan,
        pihakDitujuEmployeeId: body.pihakDitujuEmployeeId || null,
        pihakDitujuNama: tujuanNama,
        retensiHapusPada,
        pencatatUserId: access.userId,
      })
      .returning();
    return created;
  }

  static async checkoutBukuTamu(id: string) {
    const [upd] = await db
      .update(gpBukuTamu)
      .set({ status: "keluar", waktuKeluar: new Date() })
      .where(eq(gpBukuTamu.id, id))
      .returning();
    return upd;
  }

  // ══════════════════════════════════════════════════════════════════
  // 3. PROFIL SISWA 360° (Shared Single Source + Role-Based DTO Projection)
  // ══════════════════════════════════════════════════════════════════

  static async getStudentProfile360(access: KbkAccessProfile, studentId: string) {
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
        address: studentProfiles.address,
        status: studentProfiles.status,
      })
      .from(studentProfiles)
      .where(eq(studentProfiles.id, studentId))
      .limit(1);

    if (!stu) return null;
    if (KesiswaanBkService.isWaliOnlyScoped(access) && (!stu.classId || !access.ownedClassIds.includes(stu.classId))) {
      throw new Error("Akses ditolak: Siswa tidak berada di kelas binaan Anda.");
    }

    const ayId = await getActiveAcademicYearId();
    const isPiketOnly = access.isGuruPiket && !access.isWaliKelas && !access.isGuruBk && !access.isWakamadKesiswaan && !access.isKamad && !access.isAdmin;

    // Basic emergency parent contact (only phone/name)
    const parentContacts = await db
      .select({ type: parentProfiles.type, name: parentProfiles.name, phone: parentProfiles.phone })
      .from(parentProfiles)
      .where(eq(parentProfiles.studentId, studentId));

    const [perms, attRecent] = await Promise.all([
      db.select().from(kbkPerizinan).where(eq(kbkPerizinan.studentId, studentId)).orderBy(desc(kbkPerizinan.tanggal)).limit(15),
      db.select().from(attendanceRecords).where(eq(attendanceRecords.studentId, studentId)).orderBy(desc(attendanceRecords.date)).limit(15),
    ]);

    // Guru Piket field projection: basic identity, emergency contact, today/recent permissions & discipline
    if (isPiketOnly) {
      const recentViolations = await db
        .select({
          id: kbkPelanggaranSiswa.id,
          tanggal: kbkPelanggaranSiswa.tanggal,
          deskripsiKejadian: kbkPelanggaranSiswa.deskripsiKejadian,
          tipe: kbkPelanggaranSiswa.tipe,
          poinSnapshot: kbkPelanggaranSiswa.poinSnapshot,
        })
        .from(kbkPelanggaranSiswa)
        .where(eq(kbkPelanggaranSiswa.studentId, studentId))
        .orderBy(desc(kbkPelanggaranSiswa.tanggal))
        .limit(10);

      return {
        projection: "guru_piket",
        student: stu,
        kontakDarurat: parentContacts,
        perizinan: perms,
        kehadiranTerbaru: attRecent,
        kedisiplinanRingkas: recentViolations,
      };
    }

    const [violations, spList, pembinaan, cases, ptList, psikotes] = await Promise.all([
      db
        .select({
          id: kbkPelanggaranSiswa.id,
          tanggal: kbkPelanggaranSiswa.tanggal,
          tipe: kbkPelanggaranSiswa.tipe,
          deskripsiKejadian: kbkPelanggaranSiswa.deskripsiKejadian,
          poinSnapshot: kbkPelanggaranSiswa.poinSnapshot,
          statusPenanganan: kbkPelanggaranSiswa.statusPenanganan,
          kategori: kbkPelanggaranKategori.kategori,
        })
        .from(kbkPelanggaranSiswa)
        .leftJoin(kbkPelanggaranKategori, eq(kbkPelanggaranSiswa.kategoriId, kbkPelanggaranKategori.id))
        .where(
          and(
            eq(kbkPelanggaranSiswa.studentId, studentId),
            ...(ayId ? [or(eq(kbkPelanggaranSiswa.academicYearId, ayId), sql`${kbkPelanggaranSiswa.academicYearId} IS NULL`)] : [])
          )
        )
        .orderBy(desc(kbkPelanggaranSiswa.tanggal)),
      db.select().from(kbkSuratPeringatan).where(eq(kbkSuratPeringatan.studentId, studentId)).orderBy(desc(kbkSuratPeringatan.createdAt)),
      db.select().from(wkJurnalPembinaan).where(eq(wkJurnalPembinaan.studentId, studentId)).orderBy(desc(wkJurnalPembinaan.tanggal)).limit(20),
      db.select().from(kbkBkMasalahKasus).where(eq(kbkBkMasalahKasus.studentId, studentId)).orderBy(desc(kbkBkMasalahKasus.createdAt)),
      db.select().from(kbkPenerimaanPt).where(eq(kbkPenerimaanPt.studentId, studentId)).orderBy(desc(kbkPenerimaanPt.createdAt)),
      access.canViewPsikotesSummary
        ? db.select().from(kbkPsikotesHasil).where(eq(kbkPsikotesHasil.studentId, studentId)).orderBy(desc(kbkPsikotesHasil.tanggalTes)).limit(3)
        : Promise.resolve([]),
    ]);

    const poinPelanggaran = violations.filter((v) => v.tipe !== "apresiasi").reduce((s, r) => s + Number(r.poinSnapshot || 0), 0);
    const poinApresiasi = violations.filter((v) => v.tipe === "apresiasi").reduce((s, r) => s + Number(r.poinSnapshot || 0), 0);

    // Mask BK case content strictly unless access.canViewBkSecret
    const safeCases = cases.map((c) => ({
      id: c.id,
      judulKasusUmum: c.judulKasusUmum,
      sumberRujukan: c.sumberRujukan,
      status: c.status,
      prioritas: c.prioritas,
      jadwalTemu: c.jadwalTemu,
      statusKoordinasiPublik: c.statusKoordinasiPublik,
      createdAt: c.createdAt,
    }));

    const safePsikotes = psikotes.map((p) =>
      access.canViewPsikotesRaw
        ? { ...p, maskedRaw: false }
        : {
            id: p.id,
            tanggalTes: p.tanggalTes,
            gayaBelajar: p.gayaBelajar,
            bakatUtama: p.bakatUtama,
            riasecKode: p.riasecKode,
            rekomendasiJurusan: p.rekomendasiJurusan,
            maskedRaw: true,
          }
    );

    let guruWaliRingkas: {
      guruWaliNama: string | null;
      rencanaStudi: any[];
      targetPdp: any[];
    } | null = null;
    const isKelasDuaBelas = /^XII(\b|\s|-|_|\.)/i.test((stu.className || "").trim()) || (stu.className || "").trim() === "12";
    if (access.canViewBkSecret || (access.isWaliKelas && isKelasDuaBelas)) {
      const [gwAssign, gwPlans, gwTargets] = await Promise.all([
        db.select({ guruName: employees.name })
          .from(gwPenugasanGuruWali)
          .leftJoin(employees, eq(gwPenugasanGuruWali.guruEmployeeId, employees.id))
          .where(and(eq(gwPenugasanGuruWali.studentId, studentId), eq(gwPenugasanGuruWali.status, "aktif")))
          .limit(1),
        db.select({
          id: gwRencanaStudi.id,
          prioritasPilihan: gwRencanaStudi.prioritasPilihan,
          jalurPascaLulus: gwRencanaStudi.jalurPascaLulus,
          kategoriBidangUtama: gwRencanaStudi.kategoriBidangUtama,
          namaPtCustom: gwRencanaStudi.namaPtCustom,
          namaProdiMinat: gwRencanaStudi.namaProdiMinat,
          statusTahap: gwRencanaStudi.statusTahap,
          statusPersetujuanOrtu: gwRencanaStudi.statusPersetujuanOrtu,
        }).from(gwRencanaStudi).where(eq(gwRencanaStudi.studentId, studentId)),
        db.select({
          id: gwTargetPengembangan.id,
          jangka: gwTargetPengembangan.jangka,
          kategori: gwTargetPengembangan.kategori,
          namaTarget: gwTargetPengembangan.namaTarget,
          persentaseProgres: gwTargetPengembangan.persentaseProgres,
          status: gwTargetPengembangan.status,
        }).from(gwTargetPengembangan).where(eq(gwTargetPengembangan.studentId, studentId)),
      ]);
      guruWaliRingkas = {
        guruWaliNama: gwAssign[0]?.guruName || null,
        rencanaStudi: gwPlans,
        targetPdp: gwTargets,
      };
    }

    if (access.canViewBkSecret) {
      await KesiswaanBkService.logAudit(access, "bk_konseling", "view_profil_360", studentId, studentId, "Guru BK membuka Profil Siswa 360°");
    }

    return {
      projection: access.canViewBkSecret ? "guru_bk" : "wali_kelas_atau_pimpinan",
      student: stu,
      kontakOrtu: parentContacts,
      kehadiranTerbaru: attRecent,
      perizinan: perms,
      poinPelanggaran,
      poinApresiasi,
      kedisiplinan: violations,
      suratPeringatan: spList,
      jurnalPembinaan: pembinaan,
      statusReferralBk: safeCases,
      psikotes: safePsikotes,
      penerimaanPt: ptList,
      guruWaliRingkas,
    };
  }

  // ══════════════════════════════════════════════════════════════════
  // 4. PRIVATE ATTACHMENTS (Outside Public /uploads Static Directory)
  // ══════════════════════════════════════════════════════════════════

  static async savePrivateAttachment(
    access: KbkAccessProfile,
    file: Express.Multer.File,
    modul: string,
    studentId?: string
  ) {
    let classId: string | null = null;
    if (studentId) {
      const [stu] = await db.select({ classId: studentProfiles.classId }).from(studentProfiles).where(eq(studentProfiles.id, studentId)).limit(1);
      classId = stu?.classId || null;
    }

    const [created] = await db
      .insert(kbkPrivateAttachments)
      .values({
        modul,
        studentId: studentId || null,
        classId,
        fileName: file.originalname,
        storedPath: file.filename,
        mimeType: file.mimetype,
        fileSize: file.size,
        uploadedByUserId: access.userId,
      })
      .returning();
    return created;
  }

  static async resolvePrivateAttachmentForDownload(access: KbkAccessProfile, attachmentId: string) {
    const [att] = await db
      .select()
      .from(kbkPrivateAttachments)
      .where(eq(kbkPrivateAttachments.id, attachmentId))
      .limit(1);
    if (!att) return null;

    if (["home_visit", "sesi_bk"].includes(att.modul) && !access.canViewBkSecret) {
      await KesiswaanBkService.logAudit(access, "bk_attachment", "blocked_read", attachmentId, att.studentId || undefined, "Blokir akses file rahasia BK");
      throw new Error("FORBIDDEN_BK_FILE");
    }

    if (KesiswaanBkService.isWaliOnlyScoped(access) && att.classId && !access.ownedClassIds.includes(att.classId)) {
      throw new Error("FORBIDDEN_CLASS_FILE");
    }

    const fullPath = path.resolve(PRIVATE_KBK_UPLOAD_DIR, path.basename(att.storedPath));
    if (!fullPath.startsWith(PRIVATE_KBK_UPLOAD_DIR) || !fs.existsSync(fullPath)) {
      return null;
    }

    if (["home_visit", "sesi_bk"].includes(att.modul)) {
      await KesiswaanBkService.logAudit(access, "bk_attachment", "download", attachmentId, att.studentId || undefined, "Unduh lampiran rahasia BK");
    }
    return { att, fullPath };
  }

  // ══════════════════════════════════════════════════════════════════
  // 5. OPTION B — PUBLIC STUDENT BK TICKET / CURHAT MANDIRI (NISN + DOB)
  // ══════════════════════════════════════════════════════════════════

  static async verifyStudentPublicBk(nisn: string, birthDate: string) {
    const cleanNisn = (nisn || "").trim();
    const cleanDob = (birthDate || "").trim();
    if (!cleanNisn || !cleanDob) {
      throw new Error("NISN dan tanggal lahir wajib diisi.");
    }

    const [stu] = await db
      .select({
        id: studentProfiles.id,
        fullName: studentProfiles.fullName,
        nisn: studentProfiles.nisn,
        className: studentProfiles.className,
        birthDate: studentProfiles.birthDate,
      })
      .from(studentProfiles)
      .where(eq(studentProfiles.nisn, cleanNisn))
      .limit(1);

    if (!stu || stu.birthDate !== cleanDob) {
      throw new Error("Data siswa tidak cocok. Periksa kembali NISN dan Tanggal Lahir Anda.");
    }

    const topics = await KesiswaanBkService.listBkTopik();
    return {
      student: {
        id: stu.id,
        fullName: stu.fullName,
        className: stu.className,
        nisn: stu.nisn,
      },
      topics,
    };
  }

  static async submitStudentPublicBkTicket(body: {
    studentId: string;
    birthDate: string;
    topikId?: string;
    judul: string;
    prioritas?: string;
    modeSamaran?: boolean;
    aliasNama?: string;
    jadwalHarapan?: string;
    deskripsi: string;
  }) {
    const [stu] = await db
      .select({
        id: studentProfiles.id,
        classId: studentProfiles.classId,
        birthDate: studentProfiles.birthDate,
      })
      .from(studentProfiles)
      .where(eq(studentProfiles.id, body.studentId))
      .limit(1);

    if (!stu || stu.birthDate !== (body.birthDate || "").trim()) {
      throw new Error("Verifikasi identitas siswa tidak valid.");
    }

    const [binaan] = stu.classId
      ? await db
          .select({ employeeId: kbkBkBinaanKelas.employeeId })
          .from(kbkBkBinaanKelas)
          .where(eq(kbkBkBinaanKelas.classId, stu.classId))
          .limit(1)
      : [];

    const aliasLabel = body.modeSamaran ? body.aliasNama?.trim() || `Anon-${crypto.randomBytes(2).toString("hex").toUpperCase()}` : null;

    const [kasus] = await db
      .insert(kbkBkMasalahKasus)
      .values({
        studentId: stu.id,
        classId: stu.classId,
        konselorEmployeeId: binaan?.employeeId || null,
        topikId: body.topikId || null,
        sumberRujukan: body.modeSamaran ? "Siswa Mandiri (Mode Samaran)" : "Siswa Mandiri (QR/Portal)",
        judulKasusUmum: body.judul.slice(0, 240),
        tingkatKerahasiaan: body.modeSamaran ? "sangat_rahasia" : "rahasia",
        prioritas: body.prioritas === "tinggi" ? "tinggi" : "sedang",
        status: "terbuka",
        statusKoordinasiPublik: "Pengajuan konseling siswa diterima secara rahasia oleh Unit BK.",
        modeSamaran: Boolean(body.modeSamaran),
        aliasNama: aliasLabel,
        jadwalTemu: body.jadwalHarapan || null,
      })
      .returning();

    if (body.deskripsi?.trim()) {
      await db.insert(kbkBkSesiKonseling).values({
        kasusId: kasus.id,
        tanggalSesi: `${todayWitaStr()} • Pengajuan Awal`,
        metode: "Pengajuan Online / Curhat Awal",
        catatanPrivat: encryptBkText(body.deskripsi),
        rencanaTindakLanjutUmum: body.jadwalHarapan ? `Permintaan jadwal: ${body.jadwalHarapan}` : null,
      });
    }

    return {
      success: true,
      ticketCode: `BK-${kasus.id.slice(0, 6).toUpperCase()}`,
      modeSamaran: kasus.modeSamaran,
      aliasNama: kasus.aliasNama,
    };
  }
}
