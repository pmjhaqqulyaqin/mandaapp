import { Router } from "express";
import multer from "multer";
import rateLimit from "express-rate-limit";
import { requireAuth, requireStaff } from "../auth/middleware";
import { ExternalAttendanceController } from "./controller";
import { EXT_ATTENDANCE_SUPERVISOR_ROLES } from "./service";

const router = Router();

const requireSupervisor = requireAuth(EXT_ATTENDANCE_SUPERVISOR_ROLES);

// Limiter berbasis userId agar 60-150 guru yang presensi serentak di lokasi/Wi-Fi sama tidak terkena false-block IP NAT!
const extTxUserLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  keyGenerator: (req) => (req.authUser?.id ? `user:${req.authUser.id}` : req.ip || "anon"),
  message: { error: "Terlalu banyak percobaan presensi. Silakan tunggu beberapa saat." },
  validate: { trustProxy: false },
});

const uploadSelfie = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 3 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (["image/jpeg", "image/jpg", "image/png", "image/webp"].includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Format foto selfie harus JPG, PNG, atau WebP."));
    }
  },
});

// Seluruh route wajib terautentikasi staf (menolak orang_tua, student, pending)
router.use(requireStaff);

// ─── Participant / Guru & Pegawai Flow ───
router.get("/events", ExternalAttendanceController.listEvents);
router.get("/active-reminders", ExternalAttendanceController.getActiveReminders);
router.get("/my-history", ExternalAttendanceController.getMyHistory);
router.get("/devices/status", ExternalAttendanceController.getDeviceStatus);
router.post("/devices/challenge", extTxUserLimiter, ExternalAttendanceController.requestDeviceChallenge);
router.post("/devices/register", extTxUserLimiter, ExternalAttendanceController.registerDevice);

router.post("/events/:eventId/challenge", extTxUserLimiter, ExternalAttendanceController.requestAttendanceChallenge);
router.post("/events/:eventId/validate-location", extTxUserLimiter, ExternalAttendanceController.validateLocation);
router.post(
  "/events/:eventId/submit",
  extTxUserLimiter,
  uploadSelfie.single("selfie"),
  ExternalAttendanceController.submitAttendance
);
router.post(
  "/events/:eventId/manual-requests",
  extTxUserLimiter,
  uploadSelfie.single("evidencePhoto"),
  ExternalAttendanceController.submitManualRequest
);

// ─── Protected Selfie Photo Stream (Owner OR Admin/Kamad/Wakamad) ───
router.get("/photos/:photoId", ExternalAttendanceController.servePhoto);

// ─── Pimpinan (Kamad + Wakamad disamakan) & Admin Monitoring / Verification / PDF ───
router.get("/monitoring/events/:eventId", requireSupervisor, ExternalAttendanceController.getMonitoringEventDetail);
router.post("/manual-requests/:reqId/review", requireSupervisor, ExternalAttendanceController.reviewManualRequest);
router.get("/reports/events/:eventId/pdf", requireSupervisor, ExternalAttendanceController.exportEventPdf);

// ─── Realtime Notifications (SSE) & FCM Token Registration ───
router.post("/notifications/fcm-token", ExternalAttendanceController.registerFcmToken);
router.get("/notifications/recent", requireSupervisor, ExternalAttendanceController.listRecentNotifications);
router.get("/notifications/stream", ExternalAttendanceController.streamNotifications);

// ─── Admin & Pimpinan Governance: Events, Locations, Security Policy, Devices ───
router.get("/admin/events", requireSupervisor, ExternalAttendanceController.listAdminEvents);
router.post("/admin/events", requireSupervisor, ExternalAttendanceController.createEvent);
router.put("/admin/events/:id", requireSupervisor, ExternalAttendanceController.updateEvent);
router.post("/admin/events/:id/duplicate", requireSupervisor, ExternalAttendanceController.duplicateEvent);
router.delete("/admin/events/:id", requireSupervisor, ExternalAttendanceController.deleteEvent);

router.get("/admin/locations", requireSupervisor, ExternalAttendanceController.listLocations);
router.post("/admin/locations", requireSupervisor, ExternalAttendanceController.createLocation);
router.put("/admin/locations/:id", requireSupervisor, ExternalAttendanceController.updateLocation);
router.delete("/admin/locations/:id", requireSupervisor, ExternalAttendanceController.deleteLocation);

router.get("/admin/settings", requireSupervisor, ExternalAttendanceController.getSettings);
router.put("/admin/settings", requireSupervisor, ExternalAttendanceController.updateSettings);
router.post("/admin/maintenance/purge-retention", requireSupervisor, ExternalAttendanceController.runRetentionCleanup);
router.get("/admin/storage/stats", requireSupervisor, ExternalAttendanceController.getStorageStats);
router.post("/admin/maintenance/optimize-photos", requireSupervisor, ExternalAttendanceController.optimizeLegacyPhotos);
router.delete("/admin/events/:eventId/photos", requireSupervisor, ExternalAttendanceController.purgeEventPhotos);
router.delete("/admin/photos/:photoId", requireSupervisor, ExternalAttendanceController.purgeSinglePhoto);

router.get("/admin/devices", requireSupervisor, ExternalAttendanceController.listDevices);
router.post("/admin/devices/:deviceId/approve", requireSupervisor, ExternalAttendanceController.approveDevice);
router.post("/admin/devices/:deviceId/block", requireSupervisor, ExternalAttendanceController.blockDevice);
router.post("/admin/devices/:deviceId/reset", requireSupervisor, ExternalAttendanceController.resetDevice);

export { router as externalAttendanceRoutes };
