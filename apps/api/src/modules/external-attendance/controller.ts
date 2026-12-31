import crypto from "crypto";
import { Request, Response } from "express";
import { sendBinaryAttachment } from "../../utils/exportHelpers";
import {
  EXT_ATTENDANCE_SUPERVISOR_ROLES,
  ExtAttendanceError,
  ExternalAttendanceService,
} from "./service";
import { registerSseClient, unregisterSseClient } from "./notifier";

function handleError(res: Response, err: any, fallbackMessage: string) {
  if (err instanceof ExtAttendanceError) {
    return res.status(err.statusCode).json({
      error: err.message,
      code: err.code,
      ...(err.extra || {}),
    });
  }
  return res.status(500).json({ error: err?.message || fallbackMessage });
}

export class ExternalAttendanceController {
  // ─── Staff Portal & Participant Flow ────────────────────────────────────

  static async listEvents(req: Request, res: Response) {
    try {
      const deviceKeyId =
        (req.get("X-Device-Key-Id") || (req.query.deviceKeyId as string) || "").trim() || null;
      const data = await ExternalAttendanceService.listEventsForUser(req.authUser!, deviceKeyId);
      res.json(data);
    } catch (err) {
      handleError(res, err, "Gagal memuat daftar kegiatan eksternal.");
    }
  }

  static async getActiveReminders(req: Request, res: Response) {
    try {
      const data = await ExternalAttendanceService.getActiveRemindersForUser(req.authUser!);
      res.json(data);
    } catch (err) {
      handleError(res, err, "Gagal memeriksa pengingat presensi kegiatan.");
    }
  }

  static async getMyHistory(req: Request, res: Response) {
    try {
      const data = await ExternalAttendanceService.getMyHistory(req.authUser!);
      res.json(data);
    } catch (err) {
      handleError(res, err, "Gagal memuat riwayat presensi kegiatan.");
    }
  }

  static async getDeviceStatus(req: Request, res: Response) {
    try {
      const deviceKeyId =
        (req.get("X-Device-Key-Id") || (req.query.deviceKeyId as string) || "").trim() || undefined;
      const status = await ExternalAttendanceService.getDeviceStatusForUser(req.authUser!.id, deviceKeyId);
      res.json(status);
    } catch (err) {
      handleError(res, err, "Gagal memeriksa status perangkat.");
    }
  }

  static async requestDeviceChallenge(req: Request, res: Response) {
    try {
      const data = await ExternalAttendanceService.createChallenge(
        req.authUser!.id,
        "device_register",
        null,
        req.body?.deviceKeyId || null,
        { name: req.authUser!.name, email: req.authUser!.email }
      );
      res.json(data);
    } catch (err) {
      handleError(res, err, "Gagal membuat challenge registrasi perangkat.");
    }
  }

  static async registerDevice(req: Request, res: Response) {
    try {
      const data = await ExternalAttendanceService.registerDevice(req.authUser!, req.body, req.ip);
      res.status(201).json(data);
    } catch (err) {
      handleError(res, err, "Gagal mendaftarkan perangkat.");
    }
  }

  static async requestAttendanceChallenge(req: Request, res: Response) {
    try {
      const deviceKeyId =
        (req.get("X-Device-Key-Id") || req.body?.deviceKeyId || "").trim() || null;
      const data = await ExternalAttendanceService.requestAttendanceChallenge(
        req.authUser!,
        req.params.eventId,
        deviceKeyId
      );
      res.json(data);
    } catch (err) {
      handleError(res, err, "Gagal membuat challenge presensi.");
    }
  }

  static async validateLocation(req: Request, res: Response) {
    try {
      const data = await ExternalAttendanceService.validateLocationPrecheck(
        req.authUser!,
        req.params.eventId,
        req.body,
        req.ip
      );
      res.json(data);
    } catch (err) {
      handleError(res, err, "Gagal memvalidasi lokasi GPS.");
    }
  }

  static async submitAttendance(req: Request, res: Response) {
    try {
      let payload = req.body;
      if (typeof req.body?.payloadJson === "string") {
        try {
          payload = JSON.parse(req.body.payloadJson);
        } catch {
          return res.status(400).json({ error: "Format payload presensi tidak valid." });
        }
      }
      const data = await ExternalAttendanceService.submitAttendance(
        req.authUser!,
        req.params.eventId,
        payload,
        req.file,
        req.ip
      );
      res.status(201).json(data);
    } catch (err) {
      handleError(res, err, "Gagal mengirim presensi kegiatan.");
    }
  }

  static async submitManualRequest(req: Request, res: Response) {
    try {
      const data = await ExternalAttendanceService.submitManualRequest(
        req.authUser!,
        req.params.eventId,
        {
          technicalIssueType: req.body?.technicalIssueType,
          reason: req.body?.reason,
          reportedLat: req.body?.reportedLat ? Number(req.body.reportedLat) : undefined,
          reportedLng: req.body?.reportedLng ? Number(req.body.reportedLng) : undefined,
        },
        req.file,
        req.ip
      );
      res.status(201).json(data);
    } catch (err) {
      handleError(res, err, "Gagal mengirim pengajuan verifikasi manual.");
    }
  }

  // ─── Protected Photo Access ─────────────────────────────────────────────

  static async servePhoto(req: Request, res: Response) {
    try {
      const { filePath, mimeType } = await ExternalAttendanceService.getProtectedPhoto(
        req.params.photoId,
        { id: req.authUser!.id, role: req.authUser!.role },
        req.ip
      );
      res.setHeader("Content-Type", mimeType);
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
      res.setHeader("X-Content-Type-Options", "nosniff");
      return res.sendFile(filePath);
    } catch (err) {
      handleError(res, err, "Gagal memuat foto presensi.");
    }
  }

  // ─── Pimpinan & Admin Monitoring + Verification + PDF ───────────────────

  static async getMonitoringEventDetail(req: Request, res: Response) {
    try {
      const data = await ExternalAttendanceService.getMonitoringEventDetail(req.params.eventId);
      res.json(data);
    } catch (err) {
      handleError(res, err, "Gagal memuat data monitoring presensi.");
    }
  }

  static async reviewManualRequest(req: Request, res: Response) {
    try {
      const decision = req.body?.decision === "approved" ? "approved" : "rejected";
      const data = await ExternalAttendanceService.reviewManualRequest(
        req.params.reqId,
        { id: req.authUser!.id, name: req.authUser!.name },
        decision,
        req.body?.notes || "",
        req.ip
      );
      res.json(data);
    } catch (err) {
      handleError(res, err, "Gagal memproses verifikasi manual.");
    }
  }

  static async exportEventPdf(req: Request, res: Response) {
    try {
      const includePhotoAnnex = req.query.includePhotos === "1" || req.query.includePhotos === "true";
      const statusFilter = typeof req.query.status === "string" ? req.query.status : undefined;

      if (req.query.dryRun === "1") {
        const detail = await ExternalAttendanceService.getMonitoringEventDetail(req.params.eventId);
        return res.json({
          ok: true,
          filename: `Daftar_Hadir_${detail.event.eventDate}.pdf`,
        });
      }

      const { filename, pdfBuffer } = await ExternalAttendanceService.buildEventReportPdf(
        req.params.eventId,
        { includePhotoAnnex, statusFilter }
      );
      return sendBinaryAttachment(res, pdfBuffer, "application/pdf", filename);
    } catch (err) {
      handleError(res, err, "Gagal menyusun dokumen PDF Daftar Hadir.");
    }
  }

  // ─── Notifications (SSE & FCM) ─────────────────────────────────────────

  static async registerFcmToken(req: Request, res: Response) {
    try {
      const data = await ExternalAttendanceService.registerFcmToken(req.authUser!.id, req.body);
      res.json(data);
    } catch (err) {
      handleError(res, err, "Gagal mendaftarkan token notifikasi perangkat.");
    }
  }

  static async listRecentNotifications(_req: Request, res: Response) {
    try {
      const data = await ExternalAttendanceService.listRecentNotifications();
      res.json(data);
    } catch (err) {
      handleError(res, err, "Gagal memuat riwayat notifikasi.");
    }
  }

  static streamNotifications(req: Request, res: Response) {
    const role = req.authUser!.role;

    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders?.();

    const clientId = crypto.randomUUID();
    registerSseClient({
      id: clientId,
      userId: req.authUser!.id,
      role,
      res,
    });

    res.write(`event: connected\ndata: ${JSON.stringify({ ok: true, serverNowIso: new Date().toISOString() })}\n\n`);

    const keepAlive = setInterval(() => {
      try {
        res.write(`: ping ${Date.now()}\n\n`);
      } catch {
        clearInterval(keepAlive);
        unregisterSseClient(clientId);
      }
    }, 25_000);

    req.on("close", () => {
      clearInterval(keepAlive);
      unregisterSseClient(clientId);
    });
  }

  // ─── Admin Management Routes ────────────────────────────────────────────

  static async getSettings(_req: Request, res: Response) {
    try {
      const data = await ExternalAttendanceService.getSettings();
      res.json(data);
    } catch (err) {
      handleError(res, err, "Gagal memuat pengaturan keamanan presensi.");
    }
  }

  static async updateSettings(req: Request, res: Response) {
    try {
      const data = await ExternalAttendanceService.updateSettings(req.authUser!.id, req.body, req.ip);
      res.json(data);
    } catch (err) {
      handleError(res, err, "Gagal menyimpan pengaturan keamanan presensi.");
    }
  }

  static async runRetentionCleanup(req: Request, res: Response) {
    try {
      const result = await ExternalAttendanceService.purgeExpiredPiiRetention();
      res.json(result);
    } catch (err) {
      handleError(res, err, "Gagal menjalankan pembersihan retensi data.");
    }
  }

  static async listLocations(req: Request, res: Response) {
    try {
      const onlyActive = req.query.onlyActive === "1";
      const data = await ExternalAttendanceService.listLocations(onlyActive);
      res.json(data);
    } catch (err) {
      handleError(res, err, "Gagal memuat master lokasi.");
    }
  }

  static async createLocation(req: Request, res: Response) {
    try {
      const data = await ExternalAttendanceService.createLocation(req.authUser!.id, req.body, req.ip);
      res.status(201).json(data);
    } catch (err) {
      handleError(res, err, "Gagal menambah lokasi baru.");
    }
  }

  static async updateLocation(req: Request, res: Response) {
    try {
      const data = await ExternalAttendanceService.updateLocation(
        req.authUser!.id,
        req.params.id,
        req.body,
        req.ip
      );
      res.json(data);
    } catch (err) {
      handleError(res, err, "Gagal memperbarui lokasi.");
    }
  }

  static async deleteLocation(req: Request, res: Response) {
    try {
      const data = await ExternalAttendanceService.deleteLocation(req.authUser!.id, req.params.id, req.ip);
      res.json(data);
    } catch (err) {
      handleError(res, err, "Gagal menghapus lokasi.");
    }
  }

  static async listAdminEvents(_req: Request, res: Response) {
    try {
      const data = await ExternalAttendanceService.listAllEventsAdmin();
      res.json(data);
    } catch (err) {
      handleError(res, err, "Gagal memuat data kegiatan admin.");
    }
  }

  static async createEvent(req: Request, res: Response) {
    try {
      const data = await ExternalAttendanceService.createEvent(req.authUser!.id, req.body, req.ip);
      res.status(201).json(data);
    } catch (err) {
      handleError(res, err, "Gagal membuat kegiatan eksternal.");
    }
  }

  static async updateEvent(req: Request, res: Response) {
    try {
      const data = await ExternalAttendanceService.updateEvent(
        req.authUser!.id,
        req.params.id,
        req.body,
        req.ip
      );
      res.json(data);
    } catch (err) {
      handleError(res, err, "Gagal memperbarui kegiatan eksternal.");
    }
  }

  static async duplicateEvent(req: Request, res: Response) {
    try {
      const data = await ExternalAttendanceService.duplicateEvent(
        req.authUser!.id,
        req.params.id,
        req.ip
      );
      res.status(201).json(data);
    } catch (err) {
      handleError(res, err, "Gagal menduplikasi kegiatan eksternal.");
    }
  }

  static async deleteEvent(req: Request, res: Response) {
    try {
      const data = await ExternalAttendanceService.deleteEvent(
        req.authUser!.id,
        req.params.id,
        req.ip
      );
      res.json(data);
    } catch (err) {
      handleError(res, err, "Gagal menghapus kegiatan eksternal.");
    }
  }

  static async listDevices(_req: Request, res: Response) {
    try {
      const data = await ExternalAttendanceService.listDevicesAdmin();
      res.json(data);
    } catch (err) {
      handleError(res, err, "Gagal memuat daftar perangkat terdaftar.");
    }
  }

  static async approveDevice(req: Request, res: Response) {
    try {
      const data = await ExternalAttendanceService.approveDevice(
        req.params.deviceId,
        req.authUser!.id,
        req.body?.reason,
        req.ip
      );
      res.json(data);
    } catch (err) {
      handleError(res, err, "Gagal menyetujui perangkat.");
    }
  }

  static async blockDevice(req: Request, res: Response) {
    try {
      const data = await ExternalAttendanceService.blockOrResetDevice(
        req.params.deviceId,
        req.authUser!.id,
        "block",
        req.body?.reason || "",
        req.ip
      );
      res.json(data);
    } catch (err) {
      handleError(res, err, "Gagal memblokir perangkat.");
    }
  }

  static async resetDevice(req: Request, res: Response) {
    try {
      const data = await ExternalAttendanceService.blockOrResetDevice(
        req.params.deviceId,
        req.authUser!.id,
        "reset",
        req.body?.reason || "",
        req.ip
      );
      res.json(data);
    } catch (err) {
      handleError(res, err, "Gagal mereset device binding.");
    }
  }

  static async getStorageStats(_req: Request, res: Response) {
    try {
      const data = await ExternalAttendanceService.getPhotoStorageStats();
      res.json(data);
    } catch (err) {
      handleError(res, err, "Gagal memuat statistik penyimpanan foto presensi.");
    }
  }

  static async optimizeLegacyPhotos(req: Request, res: Response) {
    try {
      const data = await ExternalAttendanceService.optimizeLegacyPhotos(req.authUser!.id, req.ip);
      res.json(data);
    } catch (err) {
      handleError(res, err, "Gagal mengoptimalkan foto presensi ke WebP.");
    }
  }

  static async purgeEventPhotos(req: Request, res: Response) {
    try {
      const data = await ExternalAttendanceService.purgeEventPhotos(
        req.params.eventId,
        req.authUser!.id,
        req.ip
      );
      res.json(data);
    } catch (err) {
      handleError(res, err, "Gagal menghapus arsip foto kegiatan.");
    }
  }

  static async purgeSinglePhoto(req: Request, res: Response) {
    try {
      const data = await ExternalAttendanceService.purgeSinglePhoto(
        req.params.photoId,
        req.authUser!.id,
        req.ip
      );
      res.json(data);
    } catch (err) {
      handleError(res, err, "Gagal menghapus foto presensi.");
    }
  }
}
