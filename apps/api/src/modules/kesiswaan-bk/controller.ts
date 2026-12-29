import { Request, Response } from "express";
import { and, asc, eq, ilike, inArray, or } from "drizzle-orm";
import { db } from "../../db";
import { classes, employees, jenisSurats, kbkPetugasAkses, masterKkas, studentProfiles, user } from "../../db/schema";
import { resolveKbkAccess, type KbkAccessProfile } from "./permissions";
import { AcademicPeriodError } from "../academic-periods/service";
import { ClassService } from "../classes/service";
import { KesiswaanBkService } from "./service";
import { KbkWorkspaceService } from "./workspaceService";

async function getAccess(req: Request): Promise<KbkAccessProfile> {
  const cached = (req as any).kbkAccess as KbkAccessProfile | undefined;
  if (cached) return cached;
  return resolveKbkAccess(req.authUser!.id, req.authUser!.role, req.ip || null);
}

export class KesiswaanBkController {
  // ── 0. Akses, Dashboard & Reference Dropdowns ───────────────────────────────────────────
  static async getAccessProfile(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      return res.json(access);
    } catch (e: any) {
      return res.status(500).json({ error: e.message });
    }
  }

  static async getDashboard(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      const summary = await KesiswaanBkService.getDashboardSummary(access);
      return res.json(summary);
    } catch (e: any) {
      return res.status(500).json({ error: e.message });
    }
  }

  static async listRefEmployees(_req: Request, res: Response) {
    try {
      const rows = await db
        .select({
          id: employees.id,
          name: employees.name,
          nip: employees.nip,
          position: employees.position,
          type: employees.type,
          userId: employees.userId,
        })
        .from(employees)
        .orderBy(asc(employees.name));
      return res.json(rows);
    } catch (e: any) {
      return res.status(500).json({ error: e.message });
    }
  }

  static async listRefClasses(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      const academicYearId = typeof req.query.academicYearId === "string" && req.query.academicYearId.trim()
        ? req.query.academicYearId.trim()
        : undefined;
      const semester = typeof req.query.semester === "string" && req.query.semester.trim()
        ? req.query.semester.trim()
        : undefined;
      if (req.query.all === "1" && (access.canOperatePiket || access.canManagePt || access.canViewBkSecret || access.canManageSettings)) {
        const rows = await ClassService.getAllClasses(academicYearId ? { academicYearId, semester } : undefined);
        return res.json(rows.map((c) => ({ id: c.id, name: c.name, homeroomTeacherId: c.homeroomTeacherId })));
      }
      const rows = await KesiswaanBkService.listKelasBinaan(access);
      return res.json(rows);
    } catch (e: any) {
      return res.status(500).json({ error: e.message });
    }
  }

  static async listRefStudents(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      const classId = typeof req.query.classId === "string" ? req.query.classId : undefined;
      const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
      const isGlobalRole =
        access.canOperatePiket ||
        access.canViewBkSecret ||
        access.canManagePt ||
        access.isWakamadKesiswaan ||
        access.isPetugasKesiswaan ||
        access.isKamad ||
        access.isAdmin;

      const conds: any[] = [inArray(studentProfiles.status, ["active", "Aktif", "aktif"])];
      if (!isGlobalRole && KesiswaanBkService.isWaliOnlyScoped(access)) {
        if (access.ownedClassIds.length === 0) return res.json([]);
        conds.push(inArray(studentProfiles.classId, access.ownedClassIds));
      }
      if (classId) conds.push(eq(studentProfiles.classId, classId));
      if (q) {
        conds.push(
          or(
            ilike(studentProfiles.fullName, `%${q}%`),
            ilike(studentProfiles.nis, `%${q}%`),
            ilike(studentProfiles.nisn, `%${q}%`)
          )
        );
      }

      const rows = await db
        .select({
          id: studentProfiles.id,
          fullName: studentProfiles.fullName,
          nis: studentProfiles.nis,
          nisn: studentProfiles.nisn,
          classId: studentProfiles.classId,
          className: studentProfiles.className,
          gender: studentProfiles.gender,
        })
        .from(studentProfiles)
        .where(and(...conds))
        .orderBy(asc(studentProfiles.fullName))
        .limit(200);
      return res.json(rows);
    } catch (e: any) {
      return res.status(500).json({ error: e.message });
    }
  }

  static async listRefSigners(_req: Request, res: Response) {
    try {
      const [kamadRows, wakamadRows] = await Promise.all([
        db
          .select({ name: employees.name, nip: employees.nip })
          .from(employees)
          .innerJoin(user, eq(employees.userId, user.id))
          .where(eq(user.role, "kepala_madrasah"))
          .limit(1),
        db
          .select({ name: employees.name, nip: employees.nip })
          .from(kbkPetugasAkses)
          .innerJoin(employees, eq(kbkPetugasAkses.employeeId, employees.id))
          .where(and(eq(kbkPetugasAkses.peranKesiswaan, "wakamad_kesiswaan"), eq(kbkPetugasAkses.isActive, true)))
          .limit(1),
      ]);
      return res.json({
        kepalaMadrasah: kamadRows[0] || { name: "Kepala MAN 2 Lombok Timur", nip: "-" },
        wakamadKesiswaan: wakamadRows[0] || { name: "Wakamad Kesiswaan", nip: "-" },
      });
    } catch (e: any) {
      return res.status(500).json({ error: e.message });
    }
  }

  static async listRefEofficeJenisSurat(_req: Request, res: Response) {
    try {
      const rows = await db
        .select({ id: jenisSurats.id, nama: jenisSurats.namaJenis, kode: jenisSurats.kodeJenis })
        .from(jenisSurats)
        .orderBy(asc(jenisSurats.namaJenis));
      return res.json(rows);
    } catch (e: any) {
      return res.status(500).json({ error: e.message });
    }
  }

  static async listRefEofficeKka(_req: Request, res: Response) {
    try {
      const rows = await db
        .select({
          id: masterKkas.id,
          kode: masterKkas.kode,
          keterangan: masterKkas.keterangan,
          bidang: masterKkas.bidang,
          isKesiswaan: masterKkas.isKesiswaan,
        })
        .from(masterKkas)
        .where(eq(masterKkas.aktif, true))
        .orderBy(asc(masterKkas.kode));
      return res.json(rows);
    } catch (e: any) {
      return res.status(500).json({ error: e.message });
    }
  }

  // ── 1. Profil Siswa 360° & Private Attachments ──────────────────────────────────────────
  static async getStudentProfile360(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      const data = await KbkWorkspaceService.getStudentProfile360(access, req.params.studentId);
      if (!data) return res.status(404).json({ error: "Siswa tidak ditemukan." });
      return res.json(data);
    } catch (e: any) {
      return res.status(e.message?.includes("ditolak") ? 403 : 400).json({ error: e.message });
    }
  }

  static async uploadPrivateAttachment(req: Request, res: Response) {
    try {
      if (!req.file) return res.status(400).json({ error: "File lampiran wajib diunggah." });
      const access = await getAccess(req);
      const modul = String(req.body.modul || "koreksi_absensi");
      if (["home_visit", "sesi_bk"].includes(modul) && !access.canViewBkSecret) {
        return res.status(403).json({ error: "Hanya Guru BK yang dapat mengunggah lampiran rahasia BK." });
      }
      const created = await KbkWorkspaceService.savePrivateAttachment(
        access,
        req.file,
        modul,
        req.body.studentId || undefined
      );
      return res.status(201).json(created);
    } catch (e: any) {
      return res.status(400).json({ error: e.message });
    }
  }

  static async downloadPrivateAttachment(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      const resolved = await KbkWorkspaceService.resolvePrivateAttachmentForDownload(access, req.params.id);
      if (!resolved) return res.status(404).json({ error: "Lampiran tidak ditemukan." });
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
      res.setHeader("Content-Type", resolved.att.mimeType || "application/octet-stream");
      res.setHeader("Content-Disposition", `inline; filename="${encodeURIComponent(resolved.att.fileName)}"`);
      return res.sendFile(resolved.fullPath);
    } catch (e: any) {
      if (e.message?.startsWith("FORBIDDEN")) {
        return res.status(403).json({ error: "Akses ditolak untuk dokumen privat ini." });
      }
      return res.status(500).json({ error: e.message });
    }
  }

  // ── 2. Pengaturan, Delegasi Petugas & Audit ─────────────────────────────────────────────
  static async getSettings(_req: Request, res: Response) {
    try {
      const settings = await KesiswaanBkService.getSettings();
      return res.json(settings);
    } catch (e: any) {
      return res.status(500).json({ error: e.message });
    }
  }

  static async updateSettings(req: Request, res: Response) {
    try {
      const updated = await KesiswaanBkService.updateSettings(req.authUser!.id, req.body);
      return res.json(updated);
    } catch (e: any) {
      if (e instanceof AcademicPeriodError) {
        return res.status(e.statusCode).json({ error: e.message });
      }
      return res.status(400).json({ error: e.message });
    }
  }

  static async listOfficers(_req: Request, res: Response) {
    try {
      const rows = await KesiswaanBkService.listOfficers();
      return res.json(rows);
    } catch (e: any) {
      return res.status(500).json({ error: e.message });
    }
  }

  static async upsertOfficer(req: Request, res: Response) {
    try {
      const created = await KesiswaanBkService.upsertOfficer(req.body);
      return res.json(created);
    } catch (e: any) {
      return res.status(400).json({ error: e.message });
    }
  }

  static async deleteOfficer(req: Request, res: Response) {
    try {
      await KesiswaanBkService.deleteOfficer(req.params.id);
      return res.json({ success: true });
    } catch (e: any) {
      return res.status(400).json({ error: e.message });
    }
  }

  static async listAuditSensitif(_req: Request, res: Response) {
    try {
      const rows = await KesiswaanBkService.listAuditSensitif();
      return res.json(rows);
    } catch (e: any) {
      return res.status(500).json({ error: e.message });
    }
  }

  // ── 3. Modul Wali Kelas (Kelas Binaan, Absensi H+3, Pengurus, Piket Kebersihan, Pembinaan) ──
  static async getWaliDashboard(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      const classId = typeof req.query.classId === "string" ? req.query.classId : undefined;
      const data = await KbkWorkspaceService.getWaliDashboard(access, classId);
      return res.json(data);
    } catch (e: any) {
      return res.status(e.message?.includes("ditolak") ? 403 : 400).json({ error: e.message });
    }
  }

  static async listKelasBinaan(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      const rows = await KesiswaanBkService.listKelasBinaan(access);
      return res.json(rows);
    } catch (e: any) {
      return res.status(500).json({ error: e.message });
    }
  }

  static async listAbsensiRiwayat(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      const tanggal = typeof req.query.tanggal === "string" ? req.query.tanggal : undefined;
      const classId = typeof req.query.classId === "string" ? req.query.classId : undefined;
      const rows = await KesiswaanBkService.listRiwayatAbsensi(access, tanggal, classId);
      return res.json(rows);
    } catch (e: any) {
      return res.status(e.message?.includes("ditolak") ? 403 : 400).json({ error: e.message });
    }
  }

  static async submitKoreksiAbsensi(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      const created = await KesiswaanBkService.submitKoreksiAbsensi(access, req.body);
      return res.status(201).json(created);
    } catch (e: any) {
      return res.status(e.message?.includes("ditolak") ? 403 : 400).json({ error: e.message });
    }
  }

  static async listKoreksiPending(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      const rows = await KesiswaanBkService.listKoreksiPending(access);
      return res.json(rows);
    } catch (e: any) {
      return res.status(500).json({ error: e.message });
    }
  }

  static async approveKoreksiAbsensi(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      const updated = await KesiswaanBkService.approveKoreksiAbsensi(
        access,
        req.params.id,
        req.body.approve !== false,
        req.body.note
      );
      return res.json(updated);
    } catch (e: any) {
      return res.status(400).json({ error: e.message });
    }
  }

  static async listPengurusKelas(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      const rows = await KbkWorkspaceService.listPengurusKelas(access, req.params.classId);
      return res.json(rows);
    } catch (e: any) {
      return res.status(e.message?.includes("ditolak") ? 403 : 400).json({ error: e.message });
    }
  }

  static async addPengurusKelas(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      const created = await KbkWorkspaceService.addPengurusKelas(access, req.body);
      return res.status(201).json(created);
    } catch (e: any) {
      return res.status(e.message?.includes("ditolak") ? 403 : 400).json({ error: e.message });
    }
  }

  static async deletePengurusKelas(req: Request, res: Response) {
    try {
      await KbkWorkspaceService.deletePengurusKelas(req.params.id);
      return res.json({ success: true });
    } catch (e: any) {
      return res.status(400).json({ error: e.message });
    }
  }

  static async listPiketKebersihan(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      const rows = await KbkWorkspaceService.listPiketKebersihan(access, req.params.classId);
      return res.json(rows);
    } catch (e: any) {
      return res.status(e.message?.includes("ditolak") ? 403 : 400).json({ error: e.message });
    }
  }

  static async addPiketKebersihan(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      const created = await KbkWorkspaceService.addPiketKebersihan(access, req.body);
      return res.status(201).json(created);
    } catch (e: any) {
      return res.status(e.message?.includes("ditolak") ? 403 : 400).json({ error: e.message });
    }
  }

  static async deletePiketKebersihan(req: Request, res: Response) {
    try {
      await KbkWorkspaceService.deletePiketKebersihan(req.params.id);
      return res.json({ success: true });
    } catch (e: any) {
      return res.status(400).json({ error: e.message });
    }
  }

  static async listJurnalPembinaan(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      const classId = typeof req.query.classId === "string" ? req.query.classId : undefined;
      const rows = await KbkWorkspaceService.listJurnalPembinaan(access, classId);
      return res.json(rows);
    } catch (e: any) {
      return res.status(e.message?.includes("ditolak") ? 403 : 400).json({ error: e.message });
    }
  }

  static async createJurnalPembinaan(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      const created = await KbkWorkspaceService.createJurnalPembinaan(access, req.body);
      return res.status(201).json(created);
    } catch (e: any) {
      return res.status(e.message?.includes("ditolak") ? 403 : 400).json({ error: e.message });
    }
  }

  // ── 4. Modul Guru Piket (Operasional Harian, Scan Cepat, Kelas Kosong, LKH, Buku Tamu 90h) ──
  static async getPiketDashboard(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      const data = await KbkWorkspaceService.getPiketDashboard(access);
      return res.json(data);
    } catch (e: any) {
      return res.status(500).json({ error: e.message });
    }
  }

  static async listPiketJadwal(_req: Request, res: Response) {
    try {
      const rows = await KesiswaanBkService.listPiketJadwal();
      return res.json(rows);
    } catch (e: any) {
      return res.status(500).json({ error: e.message });
    }
  }

  static async createPiketJadwal(req: Request, res: Response) {
    try {
      const created = await KesiswaanBkService.createPiketJadwal(req.body);
      return res.status(201).json(created);
    } catch (e: any) {
      return res.status(400).json({ error: e.message });
    }
  }

  static async deletePiketJadwal(req: Request, res: Response) {
    try {
      await KesiswaanBkService.deletePiketJadwal(req.params.id);
      return res.json({ success: true });
    } catch (e: any) {
      return res.status(400).json({ error: e.message });
    }
  }

  static async quickFieldAction(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      const result = await KbkWorkspaceService.quickFieldAction(access, req.body);
      return res.status(201).json(result);
    } catch (e: any) {
      return res.status(400).json({ error: e.message });
    }
  }

  static async listPiketLogs(_req: Request, res: Response) {
    try {
      const rows = await KbkWorkspaceService.listPiketLogs();
      return res.json(rows);
    } catch (e: any) {
      return res.status(500).json({ error: e.message });
    }
  }

  static async saveAndSyncPiketLog(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      const created = await KbkWorkspaceService.saveAndSyncPiketLog(access, req.body);
      return res.status(201).json(created);
    } catch (e: any) {
      return res.status(400).json({ error: e.message });
    }
  }

  static async getKelasKosongToday(req: Request, res: Response) {
    try {
      const jamKe = req.query.jamKe ? Number(req.query.jamKe) : undefined;
      const data = await KbkWorkspaceService.getKelasKosongToday(jamKe);
      return res.json(data);
    } catch (e: any) {
      return res.status(500).json({ error: e.message });
    }
  }

  static async assignKelasKosong(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      const created = await KbkWorkspaceService.assignKelasKosong(access, req.body);
      return res.status(201).json(created);
    } catch (e: any) {
      return res.status(400).json({ error: e.message });
    }
  }

  static async listBukuTamu(_req: Request, res: Response) {
    try {
      const rows = await KbkWorkspaceService.listBukuTamu();
      return res.json(rows);
    } catch (e: any) {
      return res.status(500).json({ error: e.message });
    }
  }

  static async createBukuTamu(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      const created = await KbkWorkspaceService.createBukuTamu(access, req.body);
      return res.status(201).json(created);
    } catch (e: any) {
      return res.status(400).json({ error: e.message });
    }
  }

  static async checkoutBukuTamu(req: Request, res: Response) {
    try {
      const updated = await KbkWorkspaceService.checkoutBukuTamu(req.params.id);
      return res.json(updated);
    } catch (e: any) {
      return res.status(400).json({ error: e.message });
    }
  }

  // ── 5. Perizinan Siswa (Shared Guru Piket & Wali Kelas & Jurnal Mapel) ──────────────────
  static async listPerizinan(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      const jenis = typeof req.query.jenis === "string" ? req.query.jenis : undefined;
      const rows = await KesiswaanBkService.listPerizinan(access, jenis);
      return res.json(rows);
    } catch (e: any) {
      return res.status(500).json({ error: e.message });
    }
  }

  static async listActivePerizinanForClass(req: Request, res: Response) {
    try {
      const tanggal = typeof req.query.tanggal === "string" ? req.query.tanggal : undefined;
      const rows = await KesiswaanBkService.listActivePerizinanForClass(req.params.classId, tanggal);
      return res.json(rows);
    } catch (e: any) {
      return res.status(500).json({ error: e.message });
    }
  }

  static async createPerizinan(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      const created = await KesiswaanBkService.createPerizinan(access, req.body);
      return res.status(201).json(created);
    } catch (e: any) {
      return res.status(e.message?.includes("ditolak") ? 403 : 400).json({ error: e.message });
    }
  }

  static async markPermissionReturned(req: Request, res: Response) {
    try {
      const updated = await KesiswaanBkService.markPermissionReturned(req.params.id);
      return res.json(updated);
    } catch (e: any) {
      return res.status(400).json({ error: e.message });
    }
  }

  // ── 6. Kedisiplinan (Pelanggaran + Apresiasi Per TA) & Surat Peringatan (E-Office + Kamad) ─
  static async listKamusPelanggaran(_req: Request, res: Response) {
    try {
      const rows = await KesiswaanBkService.listKamusPelanggaran();
      return res.json(rows);
    } catch (e: any) {
      return res.status(500).json({ error: e.message });
    }
  }

  static async createKamusPelanggaran(req: Request, res: Response) {
    try {
      const created = await KesiswaanBkService.createKamusPelanggaran(req.body);
      return res.status(201).json(created);
    } catch (e: any) {
      return res.status(400).json({ error: e.message });
    }
  }

  static async listPelanggaran(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      const rows = await KesiswaanBkService.listPelanggaran(access);
      return res.json(rows);
    } catch (e: any) {
      return res.status(500).json({ error: e.message });
    }
  }

  static async createPelanggaran(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      const created = await KesiswaanBkService.createPelanggaran(access, req.body);
      return res.status(201).json(created);
    } catch (e: any) {
      return res.status(e.message?.includes("ditolak") ? 403 : 400).json({ error: e.message });
    }
  }

  static async updatePelanggaranStatus(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      const updated = await KesiswaanBkService.updatePelanggaranStatus(access, req.params.id, req.body.statusPenanganan);
      return res.json(updated);
    } catch (e: any) {
      return res.status(400).json({ error: e.message });
    }
  }

  static async listSp(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      const rows = await KesiswaanBkService.listSp(access);
      return res.json(rows);
    } catch (e: any) {
      return res.status(500).json({ error: e.message });
    }
  }

  static async createSp(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      const created = await KesiswaanBkService.createSp(access, req.body);
      return res.status(201).json(created);
    } catch (e: any) {
      return res.status(e.message?.includes("ditolak") ? 403 : 400).json({ error: e.message });
    }
  }

  static async approveSp(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      const updated = await KesiswaanBkService.approveSp(access, req.params.id);
      return res.json(updated);
    } catch (e: any) {
      return res.status(400).json({ error: e.message });
    }
  }

  static async bkReviewSp(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      const updated = await KesiswaanBkService.bkReviewSp(access, req.params.id, req.body || {});
      return res.json(updated);
    } catch (e: any) {
      return res.status(e.message?.startsWith("Akses ditolak") ? 403 : 400).json({ error: e.message });
    }
  }

  static async tarikNomorSp(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      const updated = await KesiswaanBkService.tarikNomorSp(access, req.params.id, req.body || {});
      return res.json(updated);
    } catch (e: any) {
      return res.status(400).json({ error: e.message });
    }
  }

  static async deleteSpProposal(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      const result = await KesiswaanBkService.deleteSpProposal(access, req.params.id);
      return res.json(result);
    } catch (e: any) {
      return res.status(e.message?.includes("ditolak") ? 403 : 400).json({ error: e.message });
    }
  }

  // ── 7. Bimbingan & Konseling (Kelas Binaan, Topik, Kasus AES-256-GCM, Home Visit, Konferensi) ─
  static async listBkBinaanKelas(_req: Request, res: Response) {
    try {
      const rows = await KesiswaanBkService.listBkBinaanKelas();
      return res.json(rows);
    } catch (e: any) {
      return res.status(500).json({ error: e.message });
    }
  }

  static async upsertBkBinaanKelas(req: Request, res: Response) {
    try {
      const created = await KesiswaanBkService.upsertBkBinaanKelas(req.body);
      return res.status(201).json(created);
    } catch (e: any) {
      return res.status(400).json({ error: e.message });
    }
  }

  static async deleteBkBinaanKelas(req: Request, res: Response) {
    try {
      await KesiswaanBkService.deleteBkBinaanKelas(req.params.id);
      return res.json({ success: true });
    } catch (e: any) {
      return res.status(400).json({ error: e.message });
    }
  }

  static async listBkTopik(_req: Request, res: Response) {
    try {
      const rows = await KesiswaanBkService.listBkTopik();
      return res.json(rows);
    } catch (e: any) {
      return res.status(500).json({ error: e.message });
    }
  }

  static async createBkTopik(req: Request, res: Response) {
    try {
      const created = await KesiswaanBkService.createBkTopik(req.body);
      return res.status(201).json(created);
    } catch (e: any) {
      return res.status(400).json({ error: e.message });
    }
  }

  static async listBkCases(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      const rows = await KesiswaanBkService.listBkCases(access);
      return res.json(rows);
    } catch (e: any) {
      return res.status(500).json({ error: e.message });
    }
  }

  static async createBkCase(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      const created = await KesiswaanBkService.createBkCase(access, req.body);
      return res.status(201).json(created);
    } catch (e: any) {
      return res.status(e.message?.includes("ditolak") ? 403 : 400).json({ error: e.message });
    }
  }

  static async updateBkCaseStatus(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      const updated = await KesiswaanBkService.updateBkCaseStatus(access, req.params.id, req.body);
      return res.json(updated);
    } catch (e: any) {
      return res.status(400).json({ error: e.message });
    }
  }

  static async getBkCaseDetail(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      const detail = await KesiswaanBkService.getBkCaseDetail(access, req.params.id);
      if (!detail) return res.status(404).json({ error: "Kasus BK tidak ditemukan." });
      return res.json(detail);
    } catch (e: any) {
      return res.status(e.message?.includes("ditolak") ? 403 : 400).json({ error: e.message });
    }
  }

  static async addBkSession(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      const created = await KesiswaanBkService.addBkSession(access, {
        ...req.body,
        kasusId: req.params.id || req.body.kasusId,
      });
      return res.status(201).json(created);
    } catch (e: any) {
      return res.status(400).json({ error: e.message });
    }
  }

  static async listHomeVisits(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      const rows = await KesiswaanBkService.listHomeVisits(access);
      return res.json(rows);
    } catch (e: any) {
      return res.status(500).json({ error: e.message });
    }
  }

  static async createHomeVisit(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      const created = await KesiswaanBkService.createHomeVisit(access, req.body);
      return res.status(201).json(created);
    } catch (e: any) {
      return res.status(400).json({ error: e.message });
    }
  }

  static async listKonferensiKasus(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      const rows = await KesiswaanBkService.listKonferensiKasus(access);
      return res.json(rows);
    } catch (e: any) {
      return res.status(500).json({ error: e.message });
    }
  }

  static async createKonferensiKasus(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      const created = await KesiswaanBkService.createKonferensiKasus(access, req.body);
      return res.status(201).json(created);
    } catch (e: any) {
      return res.status(400).json({ error: e.message });
    }
  }

  // ── 8. Psikotes, Import Excel & Penerimaan Perguruan Tinggi ──────────────────────────────
  static async listPsikotes(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      const rows = await KesiswaanBkService.listPsikotes(access);
      return res.json(rows);
    } catch (e: any) {
      return res.status(500).json({ error: e.message });
    }
  }

  static async createPsikotesManual(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      const created = await KesiswaanBkService.createPsikotesManual(access, req.body);
      return res.status(201).json(created);
    } catch (e: any) {
      return res.status(400).json({ error: e.message });
    }
  }

  static async previewImportExcel(req: Request, res: Response) {
    try {
      if (!req.file?.buffer) return res.status(400).json({ error: "File Excel (.xlsx) wajib diunggah." });
      const kind = req.body.kind === "penerimaan_pt" ? "penerimaan_pt" : "psikotes";
      const result = await KesiswaanBkService.previewImportExcel(kind, req.file.buffer);
      return res.json(result);
    } catch (e: any) {
      return res.status(400).json({ error: e.message });
    }
  }

  static async commitImportExcel(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      const kind = req.body.kind === "penerimaan_pt" ? "penerimaan_pt" : "psikotes";
      const result = await KesiswaanBkService.commitImportExcel(
        access,
        kind,
        req.body.fileName || "import.xlsx",
        req.body.rows || []
      );
      return res.status(201).json(result);
    } catch (e: any) {
      return res.status(400).json({ error: e.message });
    }
  }

  static async listPenerimaanPt(req: Request, res: Response) {
    try {
      const access = await getAccess(req);
      const rows = await KesiswaanBkService.listPenerimaanPt(access);
      return res.json(rows);
    } catch (e: any) {
      return res.status(500).json({ error: e.message });
    }
  }

  static async createPenerimaanPt(req: Request, res: Response) {
    try {
      const created = await KesiswaanBkService.createPenerimaanPt(req.body);
      return res.status(201).json(created);
    } catch (e: any) {
      return res.status(400).json({ error: e.message });
    }
  }

  static async setPtFinalChoice(req: Request, res: Response) {
    try {
      const updated = await KesiswaanBkService.setPtFinalChoice(req.params.id);
      return res.json(updated);
    } catch (e: any) {
      return res.status(400).json({ error: e.message });
    }
  }

  // ── 9. Option B Public Student BK Endpoint (No Login Required; Verified NISN + DOB) ─────
  static async verifyStudentPublicBk(req: Request, res: Response) {
    try {
      const result = await KbkWorkspaceService.verifyStudentPublicBk(req.body.nisn, req.body.birthDate);
      return res.json(result);
    } catch (e: any) {
      return res.status(400).json({ error: e.message });
    }
  }

  static async submitStudentPublicBkTicket(req: Request, res: Response) {
    try {
      const result = await KbkWorkspaceService.submitStudentPublicBkTicket(req.body);
      return res.status(201).json(result);
    } catch (e: any) {
      return res.status(400).json({ error: e.message });
    }
  }
}
