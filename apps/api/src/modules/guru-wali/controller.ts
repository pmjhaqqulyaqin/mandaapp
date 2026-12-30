import fs from "fs";
import { Request, Response } from "express";
import { eq } from "drizzle-orm";
import { db } from "../../db";
import { kbkPrivateAttachments, masterSubjects } from "../../db/schema";
import { GuruWaliCoreService } from "./coreService";
import { AcademicPeriodError } from "../academic-periods/service";
import { GuruWaliStudiService } from "./studiService";
import {
  assertAssignedStudent,
  GuruWaliAccessProfile,
  GwAccessError,
  logGwAudit,
} from "./permissions";
import {
  BIDANG_JURUSAN_LIST,
  JALUR_PASCA_LULUS_LIST,
  MONITORING_11_ASPEK,
  MONITORING_RATING_NETRAL,
  PDP_KATEGORI_LIST,
} from "./helpers";

function getAccess(req: Request): GuruWaliAccessProfile {
  return (req as any).gwAccess as GuruWaliAccessProfile;
}

function handleError(res: Response, err: any, fallback = "Terjadi kesalahan pada modul Guru Wali.") {
  if (err instanceof AcademicPeriodError) {
    return res.status(err.statusCode).json({ error: err.message });
  }
  if (err instanceof GwAccessError) {
    return res.status(err.statusCode).json({ error: err.message });
  }
  console.error("[GuruWaliController]", err);
  return res.status(500).json({ error: err?.message || fallback });
}

export class GuruWaliController {
  // ═══ Akses & Referensi Konstanta + Mapel ═══
  static async getAccess(req: Request, res: Response) {
    try {
      const access = getAccess(req);
      const subjects = await db
        .select({ id: masterSubjects.id, kode: masterSubjects.kode, nama: masterSubjects.nama })
        .from(masterSubjects)
        .where(eq(masterSubjects.isActive, true));
      return res.json({
        access,
        constants: {
          jalurPascaLulus: JALUR_PASCA_LULUS_LIST,
          bidangJurusan: BIDANG_JURUSAN_LIST,
          pdpKategori: PDP_KATEGORI_LIST,
          monitoringAspek: MONITORING_11_ASPEK,
          monitoringRating: MONITORING_RATING_NETRAL,
          subjects,
        },
      });
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async getDashboard(req: Request, res: Response) {
    try {
      const data = await GuruWaliCoreService.getDashboard(getAccess(req), {
        academicYearId: req.query.academicYearId as string | undefined,
        classLevel: req.query.classLevel as string | undefined,
        guruEmployeeId: req.query.guruEmployeeId as string | undefined,
      });
      return res.json(data);
    } catch (err) {
      return handleError(res, err);
    }
  }

  // ═══ Penugasan & Auto-Distribute (Decision #4) ═══
  static async getAdminRefs(_req: Request, res: Response) {
    try {
      const refs = await GuruWaliCoreService.getAdminRefs();
      return res.json(refs);
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async listPenugasan(req: Request, res: Response) {
    try {
      const rows = await GuruWaliCoreService.listPenugasan(getAccess(req), {
        guruEmployeeId: req.query.guruEmployeeId as string | undefined,
        status: req.query.status as string | undefined,
      });
      return res.json(rows);
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async assignStudent(req: Request, res: Response) {
    try {
      const created = await GuruWaliCoreService.assignStudent(getAccess(req), req.body || {});
      return res.status(201).json(created);
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async autoDistribute(req: Request, res: Response) {
    try {
      const result = await GuruWaliCoreService.autoDistribute(getAccess(req), req.body || {});
      return res.json(result);
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async updatePenugasanStatus(req: Request, res: Response) {
    try {
      const { status, alasanPengalihan } = req.body || {};
      const updated = await GuruWaliCoreService.updatePenugasanStatus(
        getAccess(req),
        req.params.id,
        status === "selesai" ? "selesai" : "dialihkan",
        alasanPengalihan
      );
      return res.json(updated);
    } catch (err) {
      return handleError(res, err);
    }
  }

  // ═══ Murid Dampingan & Student 360° ═══
  static async listStudents(req: Request, res: Response) {
    try {
      const rows = await GuruWaliCoreService.listStudents(getAccess(req), {
        search: req.query.search as string | undefined,
        classLevel: req.query.classLevel as string | undefined,
        guruEmployeeId: req.query.guruEmployeeId as string | undefined,
      });
      return res.json(rows);
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async getStudentProfile360(req: Request, res: Response) {
    try {
      const data = await GuruWaliCoreService.getStudentProfile360(getAccess(req), req.params.studentId);
      return res.json(data);
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async upsertProfilMinat(req: Request, res: Response) {
    try {
      const row = await GuruWaliCoreService.upsertProfilMinat(getAccess(req), req.params.studentId, req.body || {});
      return res.json(row);
    } catch (err) {
      return handleError(res, err);
    }
  }

  // ═══ Jurnal Pendampingan + Rujuk BK + Auto LKH ═══
  static async listJurnal(req: Request, res: Response) {
    try {
      const rows = await GuruWaliCoreService.listJurnal(getAccess(req), {
        studentId: req.query.studentId as string | undefined,
        guruEmployeeId: req.query.guruEmployeeId as string | undefined,
      });
      return res.json(rows);
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async createJurnal(req: Request, res: Response) {
    try {
      const saved = await GuruWaliCoreService.saveJurnal(getAccess(req), req.body || {});
      return res.status(201).json(saved);
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async updateJurnal(req: Request, res: Response) {
    try {
      const saved = await GuruWaliCoreService.saveJurnal(getAccess(req), req.body || {}, req.params.id);
      return res.json(saved);
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async referJurnalToBk(req: Request, res: Response) {
    try {
      const updated = await GuruWaliCoreService.referJurnalToBk(getAccess(req), req.params.id, req.body || {});
      return res.json(updated);
    } catch (err) {
      return handleError(res, err);
    }
  }

  // ═══ Target PDP & Monitoring Periodik ═══
  static async listTargets(req: Request, res: Response) {
    try {
      const rows = await GuruWaliCoreService.listTargets(getAccess(req), {
        studentId: req.query.studentId as string | undefined,
      });
      return res.json(rows);
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async createTarget(req: Request, res: Response) {
    try {
      const row = await GuruWaliCoreService.saveTarget(getAccess(req), req.body || {});
      return res.status(201).json(row);
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async updateTarget(req: Request, res: Response) {
    try {
      const row = await GuruWaliCoreService.saveTarget(getAccess(req), req.body || {}, req.params.id);
      return res.json(row);
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async addTargetProgress(req: Request, res: Response) {
    try {
      const row = await GuruWaliCoreService.addTargetProgress(getAccess(req), req.params.id, req.body || {});
      return res.status(201).json(row);
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async listMonitoring(req: Request, res: Response) {
    try {
      const rows = await GuruWaliCoreService.listMonitoring(getAccess(req), {
        studentId: req.query.studentId as string | undefined,
      });
      return res.json(rows);
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async upsertMonitoring(req: Request, res: Response) {
    try {
      const row = await GuruWaliCoreService.upsertMonitoring(getAccess(req), req.params.studentId, req.body || {});
      return res.json(row);
    } catch (err) {
      return handleError(res, err);
    }
  }

  // ═══ Master Katalog PT, Jalur Seleksi & Beasiswa (Decision #5: BK & Admin) ═══
  static async listMasterPt(req: Request, res: Response) {
    try {
      const rows = await GuruWaliStudiService.listMasterPtProdi({
        q: req.query.q as string | undefined,
        jenisPt: req.query.jenisPt as string | undefined,
        bidang: req.query.bidang as string | undefined,
        activeOnly: req.query.activeOnly === "true",
      });
      return res.json(rows);
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async saveMasterPt(req: Request, res: Response) {
    try {
      const row = await GuruWaliStudiService.saveMasterPtProdi(getAccess(req), req.body || {}, req.params.id);
      return res.json(row);
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async deleteMasterPt(req: Request, res: Response) {
    try {
      const result = await GuruWaliStudiService.deleteMasterPtProdi(getAccess(req), req.params.id);
      return res.json(result);
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async listMasterJalur(req: Request, res: Response) {
    try {
      const rows = await GuruWaliStudiService.listMasterJalurSeleksi(req.query.activeOnly === "true");
      return res.json(rows);
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async saveMasterJalur(req: Request, res: Response) {
    try {
      const row = await GuruWaliStudiService.saveMasterJalurSeleksi(getAccess(req), req.body || {}, req.params.id);
      return res.json(row);
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async listMasterBeasiswa(req: Request, res: Response) {
    try {
      const rows = await GuruWaliStudiService.listMasterBeasiswa(req.query.activeOnly === "true");
      return res.json(rows);
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async saveMasterBeasiswa(req: Request, res: Response) {
    try {
      const row = await GuruWaliStudiService.saveMasterBeasiswa(getAccess(req), req.body || {}, req.params.id);
      return res.json(row);
    } catch (err) {
      return handleError(res, err);
    }
  }

  // ═══ Rencana Studi, Kompas Kesesuaian, Kesiapan XII & Beasiswa ═══
  static async listRencanaStudi(req: Request, res: Response) {
    try {
      const rows = await GuruWaliStudiService.listRencanaStudi(getAccess(req), {
        studentId: req.query.studentId as string | undefined,
      });
      return res.json(rows);
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async saveRencanaStudi(req: Request, res: Response) {
    try {
      const row = await GuruWaliStudiService.saveRencanaStudi(getAccess(req), req.params.studentId, req.body || {});
      return res.json(row);
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async getRiwayatRencana(req: Request, res: Response) {
    try {
      const rows = await GuruWaliStudiService.getRiwayatPerubahanRencana(getAccess(req), req.params.studentId);
      return res.json(rows);
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async getKompasKesesuaian(req: Request, res: Response) {
    try {
      const data = await GuruWaliStudiService.getKompasKesesuaian(getAccess(req), req.params.studentId);
      return res.json(data);
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async initChecklistPersiapan(req: Request, res: Response) {
    try {
      const rows = await GuruWaliStudiService.initChecklistPersiapan(
        getAccess(req),
        req.params.studentId,
        req.body?.jalurSeleksiId
      );
      return res.json(rows);
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async updatePersiapanItem(req: Request, res: Response) {
    try {
      const row = await GuruWaliStudiService.updatePersiapanItem(getAccess(req), req.params.id, req.body || {});
      return res.json(row);
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async saveBeasiswaSiswa(req: Request, res: Response) {
    try {
      const row = await GuruWaliStudiService.saveBeasiswaSiswa(
        getAccess(req),
        req.params.studentId,
        req.body || {},
        req.params.recordId
      );
      return res.json(row);
    } catch (err) {
      return handleError(res, err);
    }
  }

  // ═══ Portofolio X-XII, Upload Privat, Konsultasi Ortu & Laporan ═══
  static async getPortofolioLengkap(req: Request, res: Response) {
    try {
      const data = await GuruWaliStudiService.getPortofolioLengkap(getAccess(req), req.params.studentId);
      return res.json(data);
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async savePortofolioItem(req: Request, res: Response) {
    try {
      const row = await GuruWaliStudiService.savePortofolioItem(getAccess(req), req.params.studentId, req.body || {});
      return res.status(201).json(row);
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async deletePortofolioItem(req: Request, res: Response) {
    try {
      const resDel = await GuruWaliStudiService.deletePortofolioItem(getAccess(req), req.params.id);
      return res.json(resDel);
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async uploadPrivateAttachment(req: Request, res: Response) {
    try {
      if (!req.file) return res.status(400).json({ error: "File lampiran belum dipilih." });
      const row = await GuruWaliStudiService.createPrivateAttachmentRecord(getAccess(req), req.file, {
        modul: req.body?.modul || "gw_portofolio",
        studentId: req.body?.studentId,
        ownerRecordId: req.body?.ownerRecordId,
      });
      return res.status(201).json(row);
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async downloadPrivateAttachment(req: Request, res: Response) {
    try {
      const access = getAccess(req);
      const [att] = await db
        .select()
        .from(kbkPrivateAttachments)
        .where(eq(kbkPrivateAttachments.id, req.params.id))
        .limit(1);
      if (!att) return res.status(404).json({ error: "Lampiran tidak ditemukan." });
      if (att.studentId) {
        await assertAssignedStudent(access, att.studentId, { allowSupervisorRead: true });
      }
      if (!fs.existsSync(att.storedPath)) {
        return res.status(404).json({ error: "Berkas fisik tidak ditemukan di penyimpanan." });
      }
      await logGwAudit(access, "download_private_attachment", att.id, att.studentId, att.fileName);
      res.setHeader("Content-Type", att.mimeType);
      res.setHeader("Content-Disposition", `inline; filename="${encodeURIComponent(att.fileName)}"`);
      return res.sendFile(att.storedPath);
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async replyKonsultasiOrtu(req: Request, res: Response) {
    try {
      const row = await GuruWaliStudiService.replyKonsultasiOrtu(getAccess(req), req.params.id, req.body || {});
      return res.json(row);
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async getReports(req: Request, res: Response) {
    try {
      const data = await GuruWaliStudiService.getReportsData(getAccess(req), {
        classLevel: req.query.classLevel as string | undefined,
        statusTahap: req.query.statusTahap as string | undefined,
        guruEmployeeId: req.query.guruEmployeeId as string | undefined,
      });
      return res.json(data);
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async exportReportsExcel(req: Request, res: Response) {
    try {
      const buf = await GuruWaliStudiService.buildReportExcelBuffer(getAccess(req), {
        classLevel: req.query.classLevel as string | undefined,
        statusTahap: req.query.statusTahap as string | undefined,
        guruEmployeeId: req.query.guruEmployeeId as string | undefined,
      });
      res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
      res.setHeader("Content-Disposition", `attachment; filename="Laporan_Guru_Wali_${Date.now()}.xlsx"`);
      return res.send(buf);
    } catch (err) {
      return handleError(res, err);
    }
  }

  // ═══ Opsi A Token Endpoints (Staff issue/revoke + Public verify/submit) ═══
  static async issueStudentSelfToken(req: Request, res: Response) {
    try {
      const result = await GuruWaliStudiService.issueStudentSelfToken(
        getAccess(req),
        req.params.studentId,
        req.body?.expiresDays
      );
      return res.status(201).json(result);
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async revokeStudentSelfToken(req: Request, res: Response) {
    try {
      const result = await GuruWaliStudiService.revokeStudentSelfToken(getAccess(req), req.params.tokenId);
      return res.json(result);
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async publicVerifyToken(req: Request, res: Response) {
    try {
      const data = await GuruWaliStudiService.verifyPublicTokenSession(req.body || {});
      return res.json(data);
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async publicSubmitSelfData(req: Request, res: Response) {
    try {
      const data = await GuruWaliStudiService.submitPublicSelfData(req.body || {});
      return res.json(data);
    } catch (err) {
      return handleError(res, err);
    }
  }
}
