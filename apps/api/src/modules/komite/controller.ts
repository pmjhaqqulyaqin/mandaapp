import { Request, Response } from "express";
import { AuditLogger } from "../../utils/auditLogger";
import { KomiteAccessProfile, resolveKomiteAccess } from "./permissions";
import { AcademicPeriodError } from "../academic-periods/service";
import { KomiteError, KomiteService, SNP_CATEGORIES } from "./service";
import {
  arusKasCreateSchema,
  assignPetugasSchema,
  confirmDirectSetoranSchema,
  confirmSetoranSchema,
  createQrisSchema,
  createRekeningSchema,
  createTarifSchema,
  expireKontanSchema,
  generateTagihanSchema,
  kasirPaymentSchema,
  koreksiTransaksiSchema,
  submitSetoranSchema,
  updatePetugasSchema,
  updateSettingsSchema,
  updateTagihanSchema,
  updateTarifSchema,
  verifyOnlineSchema,
  waliPaymentSchema,
} from "./validation";

function handleErr(res: Response, err: any, fallback = "Terjadi kesalahan pada modul Komite.") {
  if (err instanceof AcademicPeriodError) {
    return res.status(err.statusCode).json({ error: err.message });
  }
  if (err instanceof KomiteError) {
    return res.status(err.statusCode).json({ error: err.message });
  }
  if (err?.name === "ZodError") {
    return res.status(400).json({ error: err.issues?.[0]?.message || "Data tidak valid." });
  }
  console.error("[KomiteController]", err);
  return res.status(500).json({ error: err?.message || fallback });
}

function acc(req: Request): KomiteAccessProfile {
  return (req as any).komiteAccess;
}

export class KomiteController {
  static async getMyAccess(req: Request, res: Response) {
    try {
      const access = await resolveKomiteAccess(req.authUser!.id, req.authUser!.role);
      return res.json({ access, snpCategories: SNP_CATEGORIES });
    } catch (err) {
      return handleErr(res, err);
    }
  }

  static async getActiveChannels(_req: Request, res: Response) {
    try {
      return res.json(await KomiteService.getActiveChannels());
    } catch (err) {
      return handleErr(res, err);
    }
  }

  static async getDashboard(req: Request, res: Response) {
    try {
      const data = await KomiteService.getDashboardSummary(acc(req), {
        academicYearId: req.query.academicYearId as string | undefined,
        startDate: req.query.startDate as string | undefined,
        endDate: req.query.endDate as string | undefined,
      });
      return res.json(data);
    } catch (err) {
      return handleErr(res, err);
    }
  }

  static async listTarif(_req: Request, res: Response) {
    try {
      return res.json(await KomiteService.listTarif());
    } catch (err) {
      return handleErr(res, err);
    }
  }

  static async createTarif(req: Request, res: Response) {
    try {
      const data = createTarifSchema.parse(req.body);
      const created = await KomiteService.createTarif(data);
      await AuditLogger.log(req, "KOMITE_TAGIHAN", "komite_tarif_master", created.id, data);
      return res.status(201).json(created);
    } catch (err) {
      return handleErr(res, err);
    }
  }

  static async updateTarif(req: Request, res: Response) {
    try {
      const data = updateTarifSchema.parse(req.body);
      const updated = await KomiteService.updateTarif(req.params.id, data);
      await AuditLogger.log(req, "KOMITE_TAGIHAN", "komite_tarif_master", updated.id, data);
      return res.json(updated);
    } catch (err) {
      return handleErr(res, err);
    }
  }

  static async deleteTarif(req: Request, res: Response) {
    try {
      const deleted = await KomiteService.deleteTarif(req.params.id);
      await AuditLogger.log(req, "KOMITE_TAGIHAN", "komite_tarif_master", req.params.id, { deleted: true });
      return res.json(deleted);
    } catch (err) {
      return handleErr(res, err);
    }
  }

  static async listTagihan(req: Request, res: Response) {
    try {
      const data = await KomiteService.listTagihan(acc(req), {
        kategori: req.query.kategori as string | undefined,
        academicYearId: req.query.academicYearId as string | undefined,
        classId: req.query.classId as string | undefined,
        status: req.query.status as string | undefined,
        search: req.query.search as string | undefined,
      });
      return res.json(data);
    } catch (err) {
      return handleErr(res, err);
    }
  }

  static async generateTagihan(req: Request, res: Response) {
    try {
      const input = generateTagihanSchema.parse(req.body);
      const result = await KomiteService.generateTagihan(input);
      await AuditLogger.log(req, "KOMITE_TAGIHAN", "komite_tagihan_siswa", null, { input, result });
      return res.status(201).json(result);
    } catch (err) {
      return handleErr(res, err);
    }
  }

  static async updateTagihan(req: Request, res: Response) {
    try {
      const patch = updateTagihanSchema.parse(req.body);
      const updated = await KomiteService.updateTagihan(req.params.id, patch);
      await AuditLogger.log(req, "KOMITE_TAGIHAN", "komite_tagihan_siswa", updated.id, patch);
      return res.json(updated);
    } catch (err) {
      return handleErr(res, err);
    }
  }

  static async deactivateStudentBills(req: Request, res: Response) {
    try {
      const reason = String(req.body?.reason || "Mutasi / Nonaktif siswa");
      const deactivated = await KomiteService.deactivateBillsOnStudentMutation(req.params.studentId, reason);
      await AuditLogger.log(req, "KOMITE_TAGIHAN", "student_profiles", req.params.studentId, { deactivatedCount: deactivated.length, reason });
      return res.json({ deactivatedCount: deactivated.length });
    } catch (err) {
      return handleErr(res, err);
    }
  }

  static async getStudentDetail(req: Request, res: Response) {
    try {
      return res.json(await KomiteService.getStudentFinanceDetail(acc(req), req.params.studentId));
    } catch (err) {
      return handleErr(res, err);
    }
  }

  static async recordKasirPayment(req: Request, res: Response) {
    try {
      const input = kasirPaymentSchema.parse(req.body);
      const result = await KomiteService.recordKasirPayment(acc(req), input);
      await AuditLogger.log(req, "KOMITE_TRANSAKSI", "komite_transaksi", result.transaction.id, {
        nomorTransaksi: result.transaction.nomorTransaksi,
        totalBayar: result.transaction.totalBayar,
        totalDiskon: result.transaction.totalDiskon,
      });
      return res.status(201).json(result);
    } catch (err) {
      return handleErr(res, err);
    }
  }

  static async recordWaliPayment(req: Request, res: Response) {
    try {
      const input = waliPaymentSchema.parse(req.body);
      const result = await KomiteService.recordWaliPayment(acc(req), input);
      await AuditLogger.log(req, "KOMITE_TRANSAKSI", "komite_transaksi", result.transaction.id, {
        sumber: "wali_kelas",
        nomorTransaksi: result.transaction.nomorTransaksi,
        totalBayar: result.transaction.totalBayar,
      });
      return res.status(201).json(result);
    } catch (err) {
      return handleErr(res, err);
    }
  }

  static async getWaliWorkspace(req: Request, res: Response) {
    try {
      return res.json(await KomiteService.getWaliWorkspace(acc(req), req.query.waliId as string | undefined));
    } catch (err) {
      return handleErr(res, err);
    }
  }

  static async submitWaliSetoran(req: Request, res: Response) {
    try {
      const input = submitSetoranSchema.parse(req.body);
      const batch = await KomiteService.submitWaliSetoran(acc(req), input);
      await AuditLogger.log(req, "KOMITE_SETORAN_WALI", "komite_setoran_wali", batch.id, {
        kodeSetoran: batch.kodeSetoran,
        totalNominal: batch.totalNominal,
      });
      return res.status(201).json(batch);
    } catch (err) {
      return handleErr(res, err);
    }
  }

  static async confirmWaliSetoran(req: Request, res: Response) {
    try {
      const input = confirmSetoranSchema.parse(req.body);
      const result = await KomiteService.confirmWaliSetoran(acc(req), req.params.id, input.approve, input.catatanBendahara);
      await AuditLogger.log(req, "KOMITE_SETORAN_WALI", "komite_setoran_wali", req.params.id, result);
      return res.json(result);
    } catch (err) {
      return handleErr(res, err);
    }
  }

  static async confirmDirectWaliSetoran(req: Request, res: Response) {
    try {
      const input = confirmDirectSetoranSchema.parse(req.body);
      const result = await KomiteService.confirmDirectWaliSetoran(acc(req), input);
      await AuditLogger.log(req, "KOMITE_SETORAN_WALI", "komite_setoran_wali", result.id, {
        mode: "direct_confirm",
        ...result,
      });
      return res.status(201).json(result);
    } catch (err) {
      return handleErr(res, err);
    }
  }

  static async listOnlineVerifications(req: Request, res: Response) {
    try {
      return res.json(await KomiteService.listOnlineVerifications(req.query.status as string | undefined));
    } catch (err) {
      return handleErr(res, err);
    }
  }

  static async verifyOnlinePayment(req: Request, res: Response) {
    try {
      const input = verifyOnlineSchema.parse(req.body);
      const result = await KomiteService.verifyOnlinePayment(acc(req), req.params.transaksiId, input.approve, input.alasanPenolakan);
      await AuditLogger.log(req, "KOMITE_VERIFIKASI", "komite_transaksi", req.params.transaksiId, {
        approved: result.approved,
        alasanPenolakan: input.alasanPenolakan || null,
      });
      return res.json(result);
    } catch (err) {
      return handleErr(res, err);
    }
  }

  static async expireKontanPayment(req: Request, res: Response) {
    try {
      const input = expireKontanSchema.parse(req.body || {});
      const result = await KomiteService.expireKontanPayment(acc(req), req.params.transaksiId, input.alasan);
      await AuditLogger.log(req, "KOMITE_VERIFIKASI", "komite_transaksi", req.params.transaksiId, {
        expiredKontan: true,
        alasan: result.alasan,
      });
      return res.json(result);
    } catch (err) {
      return handleErr(res, err);
    }
  }

  static async listTransactions(req: Request, res: Response) {
    try {
      const rows = await KomiteService.listTransactions(acc(req), {
        sumber: req.query.sumber as string | undefined,
        status: req.query.status as string | undefined,
        classId: req.query.classId as string | undefined,
        academicYearId: req.query.academicYearId as string | undefined,
        search: req.query.search as string | undefined,
      });
      return res.json(rows);
    } catch (err) {
      return handleErr(res, err);
    }
  }

  static async koreksiTransaksi(req: Request, res: Response) {
    try {
      const input = koreksiTransaksiSchema.parse(req.body);
      const result = await KomiteService.koreksiTransaksi(acc(req), req.params.id, input.alasanKoreksi);
      await AuditLogger.log(req, "KOMITE_KOREKSI", "komite_transaksi", req.params.id, {
        alasanKoreksi: input.alasanKoreksi,
        totalReversed: result.totalReversed,
      });
      return res.json(result);
    } catch (err) {
      return handleErr(res, err);
    }
  }

  static async getReceipt(req: Request, res: Response) {
    try {
      return res.json(await KomiteService.getReceipt(acc(req), req.params.transaksiId));
    } catch (err) {
      return handleErr(res, err);
    }
  }

  static async listArusKas(req: Request, res: Response) {
    try {
      return res.json(
        await KomiteService.listArusKas({
          kategoriArus: req.query.kategoriArus as string | undefined,
          startDate: req.query.startDate as string | undefined,
          endDate: req.query.endDate as string | undefined,
        })
      );
    } catch (err) {
      return handleErr(res, err);
    }
  }

  static async getArusKasBalances(_req: Request, res: Response) {
    try {
      return res.json(await KomiteService.getAccountBalances());
    } catch (err) {
      return handleErr(res, err);
    }
  }

  static async createArusKas(req: Request, res: Response) {
    try {
      const input = arusKasCreateSchema.parse(req.body);
      const entry = await KomiteService.createArusKas(acc(req), input);
      await AuditLogger.log(req, "KOMITE_ARUS_KAS", "komite_arus_kas", entry.id, {
        jenisMutasi: entry.jenisMutasi,
        snpKode: entry.snpKode,
        nominal: entry.nominal,
      });
      return res.status(201).json(entry);
    } catch (err) {
      return handleErr(res, err);
    }
  }

  static async getReports(req: Request, res: Response) {
    try {
      return res.json(
        await KomiteService.getBkuAndReports(acc(req), {
          academicYearId: req.query.academicYearId as string | undefined,
          startDate: req.query.startDate as string | undefined,
          endDate: req.query.endDate as string | undefined,
        })
      );
    } catch (err) {
      return handleErr(res, err);
    }
  }

  static async exportBkuExcel(req: Request, res: Response) {
    try {
      const buf = await KomiteService.buildBkuExcelBuffer(acc(req), {
        academicYearId: req.query.academicYearId as string | undefined,
        startDate: req.query.startDate as string | undefined,
        endDate: req.query.endDate as string | undefined,
      });
      await AuditLogger.log(req, "DATA_EXPORT", "komite_bku", null, { type: "xlsx" });
      res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
      res.setHeader("Content-Disposition", `attachment; filename="BKU_Komite_MandaApp.xlsx"`);
      return res.send(buf);
    } catch (err) {
      return handleErr(res, err);
    }
  }

  static async getSettings(_req: Request, res: Response) {
    try {
      return res.json(await KomiteService.getSettingsAndStaff());
    } catch (err) {
      return handleErr(res, err);
    }
  }

  static async updateSettings(req: Request, res: Response) {
    try {
      const patch = updateSettingsSchema.parse(req.body);
      const updated = await KomiteService.updateSettings(acc(req), patch);
      await AuditLogger.log(req, "KOMITE_SETTINGS", "komite_pengaturan", updated.id, patch);
      return res.json(updated);
    } catch (err) {
      return handleErr(res, err);
    }
  }

  static async assignPetugas(req: Request, res: Response) {
    try {
      const input = assignPetugasSchema.parse(req.body);
      const row = await KomiteService.assignPetugas(acc(req), input);
      await AuditLogger.log(req, "KOMITE_AKSES", "komite_petugas_akses", row.userId, input);
      return res.json(row);
    } catch (err) {
      return handleErr(res, err);
    }
  }

  static async updatePetugas(req: Request, res: Response) {
    try {
      const input = updatePetugasSchema.parse(req.body);
      const row = await KomiteService.updatePetugas(acc(req), req.params.id, input);
      await AuditLogger.log(req, "KOMITE_AKSES", "komite_petugas_akses", row.id, input);
      return res.json(row);
    } catch (err) {
      return handleErr(res, err);
    }
  }

  static async deletePetugas(req: Request, res: Response) {
    try {
      const result = await KomiteService.deletePetugas(req.params.id);
      await AuditLogger.log(req, "KOMITE_AKSES", "komite_petugas_akses", req.params.id, { deleted: true });
      return res.json(result);
    } catch (err) {
      return handleErr(res, err);
    }
  }

  static async createRekening(req: Request, res: Response) {
    try {
      const input = createRekeningSchema.parse(req.body);
      const row = await KomiteService.createRekening(input);
      await AuditLogger.log(req, "KOMITE_SETTINGS", "komite_rekening", row.id, input);
      return res.status(201).json(row);
    } catch (err) {
      return handleErr(res, err);
    }
  }

  static async updateRekening(req: Request, res: Response) {
    try {
      const input = createRekeningSchema.partial().parse(req.body);
      const row = await KomiteService.updateRekening(req.params.id, input);
      await AuditLogger.log(req, "KOMITE_SETTINGS", "komite_rekening", row.id, input);
      return res.json(row);
    } catch (err) {
      return handleErr(res, err);
    }
  }

  static async deleteRekening(req: Request, res: Response) {
    try {
      const result = await KomiteService.deleteRekening(req.params.id);
      await AuditLogger.log(req, "KOMITE_SETTINGS", "komite_rekening", req.params.id, { deleted: true });
      return res.json(result);
    } catch (err) {
      return handleErr(res, err);
    }
  }

  static async toggleRekening(req: Request, res: Response) {
    try {
      const row = await KomiteService.toggleRekening(req.params.id);
      await AuditLogger.log(req, "KOMITE_SETTINGS", "komite_rekening", row.id, { isActive: row.isActive });
      return res.json(row);
    } catch (err) {
      return handleErr(res, err);
    }
  }

  static async createQris(req: Request, res: Response) {
    try {
      const input = createQrisSchema.parse(req.body);
      const row = await KomiteService.createQris(input);
      await AuditLogger.log(req, "KOMITE_SETTINGS", "komite_qris", row.id, input);
      return res.status(201).json(row);
    } catch (err) {
      return handleErr(res, err);
    }
  }

  static async updateQris(req: Request, res: Response) {
    try {
      const input = createQrisSchema.partial().parse(req.body);
      const row = await KomiteService.updateQris(req.params.id, input);
      await AuditLogger.log(req, "KOMITE_SETTINGS", "komite_qris", row.id, input);
      return res.json(row);
    } catch (err) {
      return handleErr(res, err);
    }
  }

  static async deleteQris(req: Request, res: Response) {
    try {
      const result = await KomiteService.deleteQris(req.params.id);
      await AuditLogger.log(req, "KOMITE_SETTINGS", "komite_qris", req.params.id, { deleted: true });
      return res.json(result);
    } catch (err) {
      return handleErr(res, err);
    }
  }

  static async toggleQris(req: Request, res: Response) {
    try {
      const row = await KomiteService.toggleQris(req.params.id);
      await AuditLogger.log(req, "KOMITE_SETTINGS", "komite_qris", row.id, { isActive: row.isActive });
      return res.json(row);
    } catch (err) {
      return handleErr(res, err);
    }
  }

  static async uploadFile(req: Request, res: Response) {
    if (!req.file) {
      return res.status(400).json({ error: "Tidak ada berkas yang diunggah." });
    }
    return res.json({ url: `/uploads/komite/${req.file.filename}`, filename: req.file.originalname });
  }
}
