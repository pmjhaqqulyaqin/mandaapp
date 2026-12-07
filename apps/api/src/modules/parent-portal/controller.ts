import { Request, Response } from "express";
import { ParentPortalError, ParentPortalService } from "./service";
import { KomiteError, KomiteService } from "../komite/service";
import { parentPaymentSchema } from "../komite/validation";
import { db } from "../../db";
import { komiteKuitansi, komiteTransaksi } from "../../db/schema";
import { and, eq } from "drizzle-orm";

function handleControllerError(res: Response, error: any, fallbackMsg: string) {
  if (error instanceof ParentPortalError) {
    return res.status(error.statusCode).json({ error: error.message });
  }
  if (typeof error?.statusCode === "number" && error?.message) {
    return res.status(error.statusCode).json({ error: error.message });
  }
  console.error("[ParentPortalController]", error);
  return res.status(500).json({ error: fallbackMsg });
}

export class ParentPortalController {

  /** Public: Parent login via NISN + password */
  static async login(req: Request, res: Response) {
    try {
      const { nisn, username, password, rememberMe } = req.body || {};
      const identifier = nisn || username || "";
      const result = await ParentPortalService.loginByNisn(
        identifier,
        password || "",
        req.headers,
        rememberMe !== false
      );

      if (result.headers) {
        const setCookies =
          typeof (result.headers as any).getSetCookie === "function"
            ? (result.headers as any).getSetCookie()
            : [];
        if (setCookies.length > 0) {
          for (const cookie of setCookies) {
            res.append("Set-Cookie", cookie);
          }
        } else {
          const single = result.headers.get("set-cookie");
          if (single) res.append("Set-Cookie", single);
        }
      }

      return res.json({
        user: result.user,
        token: result.token,
        redirect: false,
        student: result.student,
      });
    } catch (error: any) {
      return handleControllerError(res, error, "Gagal melakukan login. Silakan coba lagi.");
    }
  }

  /** Parent: change own password */
  static async changePassword(req: Request, res: Response) {
    try {
      const { currentPassword, newPassword } = req.body || {};
      await ParentPortalService.changeOwnPassword(req.authUser!.id, currentPassword, newPassword);
      return res.json({ message: "Password berhasil diperbarui." });
    } catch (error: any) {
      return handleControllerError(res, error, "Gagal memperbarui password.");
    }
  }

  /** Pair parent to child via NISN */
  static async pairChild(req: Request, res: Response) {
    try {
      const userId = req.authUser!.id;
      const { nisn, relation, phone } = req.body;
      if (!nisn) return res.status(400).json({ error: "NISN wajib diisi." });

      const result = await ParentPortalService.pairByNisn(userId, nisn, relation, phone);
      return res.json({ message: "Berhasil terhubung dengan siswa.", ...result });
    } catch (error: any) {
      return res.status(400).json({ error: error.message });
    }
  }

  /** Get linked children */
  static async getChildren(req: Request, res: Response) {
    try {
      const children = await ParentPortalService.getLinkedChildren(req.authUser!.id);
      return res.json(children);
    } catch (error: any) {
      return res.status(500).json({ error: "Gagal mengambil data anak." });
    }
  }

  /** Get student detail */
  static async getStudentDetail(req: Request, res: Response) {
    try {
      await ParentPortalService.assertParentLinked(req.authUser!.id, req.params.studentId);
      const detail = await ParentPortalService.getStudentDetail(req.params.studentId);
      if (!detail) return res.status(404).json({ error: "Siswa tidak ditemukan." });
      return res.json(detail);
    } catch (error: any) {
      return handleControllerError(res, error, "Gagal mengambil detail siswa.");
    }
  }

  /** Get attendance summary */
  static async getAttendance(req: Request, res: Response) {
    try {
      await ParentPortalService.assertParentLinked(req.authUser!.id, req.params.studentId);
      const month = parseInt(req.query.month as string) || new Date().getMonth() + 1;
      const year = parseInt(req.query.year as string) || new Date().getFullYear();
      const data = await ParentPortalService.getAttendanceSummary(req.params.studentId, month, year);
      return res.json(data);
    } catch (error: any) {
      return handleControllerError(res, error, "Gagal mengambil data kehadiran.");
    }
  }

  /** Get today's jurnal */
  static async getJurnal(req: Request, res: Response) {
    try {
      await ParentPortalService.assertParentLinked(req.authUser!.id, req.params.studentId);
      const jurnals = await ParentPortalService.getJurnalToday(req.params.studentId);
      return res.json(jurnals);
    } catch (error: any) {
      return handleControllerError(res, error, "Gagal mengambil jurnal.");
    }
  }

  /** Get today's schedule */
  static async getSchedule(req: Request, res: Response) {
    try {
      await ParentPortalService.assertParentLinked(req.authUser!.id, req.params.studentId);
      const schedule = await ParentPortalService.getScheduleToday(req.params.studentId);
      return res.json(schedule);
    } catch (error: any) {
      return handleControllerError(res, error, "Gagal mengambil jadwal.");
    }
  }

  /** Get weekly trend */
  static async getWeeklyTrend(req: Request, res: Response) {
    try {
      await ParentPortalService.assertParentLinked(req.authUser!.id, req.params.studentId);
      const trend = await ParentPortalService.getWeeklyTrend(req.params.studentId);
      return res.json(trend);
    } catch (error: any) {
      return handleControllerError(res, error, "Gagal mengambil tren.");
    }
  }

  /** Unlink child */
  static async unlinkChild(req: Request, res: Response) {
    try {
      await ParentPortalService.unlinkChild(req.params.linkId, req.authUser!.id);
      return res.json({ message: "Berhasil memutus koneksi." });
    } catch (error: any) {
      return res.status(500).json({ error: "Gagal memutus koneksi." });
    }
  }

  /** Update notification preferences */
  static async updateNotification(req: Request, res: Response) {
    try {
      const { emailEnabled, waEnabled } = req.body;
      await ParentPortalService.updateNotification(
        req.params.linkId, req.authUser!.id,
        emailEnabled ?? true, waEnabled ?? false
      );
      return res.json({ message: "Preferensi notifikasi diperbarui." });
    } catch (error: any) {
      return res.status(500).json({ error: "Gagal update notifikasi." });
    }
  }

  /** Admin: get parent links for student */
  static async getLinksForStudent(req: Request, res: Response) {
    try {
      const links = await ParentPortalService.getLinksForStudent(req.params.studentId);
      return res.json(links);
    } catch (error: any) {
      return res.status(500).json({ error: "Gagal mengambil data orang tua." });
    }
  }

  /** Admin: get global notification settings */
  static async getNotifSettings(_req: Request, res: Response) {
    try {
      const settings = await ParentPortalService.getNotifSettings();
      return res.json(settings);
    } catch (error: any) {
      return res.status(500).json({ error: "Gagal mengambil pengaturan notifikasi." });
    }
  }

  /** Admin: update global notification settings */
  static async updateNotifSettings(req: Request, res: Response) {
    try {
      const { emailEnabled, waEnabled } = req.body;
      await ParentPortalService.updateNotifSettings(emailEnabled ?? true, waEnabled ?? false);
      return res.json({ message: "Pengaturan notifikasi diperbarui." });
    } catch (error: any) {
      return res.status(500).json({ error: "Gagal memperbarui pengaturan." });
    }
  }

  /** Admin: list students and parent account status */
  static async getAccounts(req: Request, res: Response) {
    try {
      const classId = req.query.classId as string | undefined;
      const search = req.query.search as string | undefined;
      const onlyWithAccount = req.query.onlyWithAccount === "true";
      const rows = await ParentPortalService.getParentAccounts({ classId, search, onlyWithAccount });
      return res.json(rows);
    } catch (error: any) {
      return handleControllerError(res, error, "Gagal memuat daftar akun orang tua.");
    }
  }

  /** Admin: lookup parent accounts by studentIds array (used by PrintQRPortal) */
  static async lookupAccounts(req: Request, res: Response) {
    try {
      const { studentIds } = req.body || {};
      if (!Array.isArray(studentIds) || studentIds.length === 0) {
        return res.json([]);
      }
      const rows = await ParentPortalService.getParentAccounts({ studentIds });
      return res.json(rows);
    } catch (error: any) {
      return handleControllerError(res, error, "Gagal memuat akun orang tua.");
    }
  }

  /** Admin: bulk-generate NISN-based parent accounts */
  static async generateAccounts(req: Request, res: Response) {
    try {
      const { studentIds, classId, generateAllActive } = req.body || {};
      const result = await ParentPortalService.bulkGenerateAccounts(
        { studentIds, classId, generateAllActive },
        req.authUser?.id
      );
      return res.json({
        message: `${result.createdCount} akun orang tua berhasil dibuat (${result.skippedCount} dilewati).`,
        ...result,
      });
    } catch (error: any) {
      return handleControllerError(res, error, "Gagal membuat akun orang tua.");
    }
  }

  /** Admin: reset parent account password */
  static async resetPassword(req: Request, res: Response) {
    try {
      const { linkId, studentId, customPassword } = req.body || {};
      const result = await ParentPortalService.resetParentPassword(
        { linkId, studentId, customPassword },
        req.authUser?.id
      );
      return res.json({
        message: "Password akun orang tua berhasil direset.",
        ...result,
      });
    } catch (error: any) {
      return handleControllerError(res, error, "Gagal mereset password akun orang tua.");
    }
  }

  /** Admin: delete parent portal link (+ synthetic user if orphan) */
  static async deleteAccount(req: Request, res: Response) {
    try {
      await ParentPortalService.deleteParentAccount(req.params.linkId, req.authUser?.id);
      return res.json({ message: "Akun portal orang tua berhasil dihapus." });
    } catch (error: any) {
      return handleControllerError(res, error, "Gagal menghapus akun orang tua.");
    }
  }

  /** Parent: get separated DSPT/SPP/DU bills, active QRIS/banks, and payment history */
  static async getKomiteFinance(req: Request, res: Response) {
    try {
      await ParentPortalService.assertParentLinked(req.authUser!.id, req.params.studentId);
      const data = await KomiteService.getParentFinanceForStudent(req.authUser!.id, req.params.studentId);
      return res.json(data);
    } catch (error: any) {
      return handleControllerError(res, error, "Gagal memuat data keuangan Komite.");
    }
  }

  /** Parent: upload proof image/PDF for QRIS or transfer */
  static async uploadKomiteProof(req: Request, res: Response) {
    try {
      await ParentPortalService.assertParentLinked(req.authUser!.id, req.params.studentId);
      if (!req.file) return res.status(400).json({ error: "Berkas bukti pembayaran wajib dilampirkan." });
      return res.json({ url: `/uploads/komite/${req.file.filename}`, filename: req.file.originalname });
    } catch (error: any) {
      return handleControllerError(res, error, "Gagal mengunggah bukti pembayaran.");
    }
  }

  /** Parent: submit payment notice (menunggu verifikasi / janji bayar kontan berbatas waktu) */
  static async submitKomitePayment(req: Request, res: Response) {
    try {
      await ParentPortalService.assertParentLinked(req.authUser!.id, req.params.studentId);
      const input = parentPaymentSchema.parse(req.body);
      const result = await KomiteService.submitParentPayment(req.authUser!.id, req.params.studentId, input);
      return res.status(201).json(result);
    } catch (error: any) {
      if (error instanceof KomiteError) return res.status(error.statusCode).json({ error: error.message });
      if (error?.name === "ZodError") return res.status(400).json({ error: error.issues?.[0]?.message || "Data pembayaran tidak valid." });
      return handleControllerError(res, error, "Gagal mengirimkan konfirmasi pembayaran.");
    }
  }

  /** Parent: download/view official receipt ONLY after Komite verification unlocks kuitansi */
  static async getKomiteReceipt(req: Request, res: Response) {
    try {
      await ParentPortalService.assertParentLinked(req.authUser!.id, req.params.studentId);
      const [row] = await db
        .select({ kuitansi: komiteKuitansi, statusPembayaran: komiteTransaksi.statusPembayaran })
        .from(komiteKuitansi)
        .innerJoin(komiteTransaksi, eq(komiteKuitansi.transaksiId, komiteTransaksi.id))
        .where(and(eq(komiteKuitansi.transaksiId, req.params.transaksiId), eq(komiteTransaksi.studentId, req.params.studentId)))
        .limit(1);

      if (!row || row.statusPembayaran !== "sah" || !row.kuitansi.isActive) {
        return res.status(403).json({ error: "Kuitansi masih terkunci sampai pembayaran diverifikasi sah oleh Komite." });
      }
      return res.json(row.kuitansi);
    } catch (error: any) {
      return handleControllerError(res, error, "Gagal mengambil kuitansi resmi.");
    }
  }
}
