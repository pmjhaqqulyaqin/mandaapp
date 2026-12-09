import { Router } from "express";
import fs from "fs";
import multer from "multer";
import path from "path";
import { ParentPortalController } from "./controller";
import { requireAuth, requireStaff } from "../auth/middleware";

const parentProofDir = path.resolve(__dirname, "../../../uploads/komite");
if (!fs.existsSync(parentProofDir)) {
  fs.mkdirSync(parentProofDir, { recursive: true });
}
const parentProofUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, parentProofDir),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `ortu_${Date.now()}_${Math.random().toString(36).slice(2, 7)}${ext}`);
    },
  }),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (/\.(jpg|jpeg|png|webp|pdf)$/i.test(path.extname(file.originalname))) cb(null, true);
    else cb(new Error("Format bukti pembayaran harus JPG, PNG, WebP, atau PDF."));
  },
});

const router = Router();

const requireParent = requireAuth(["orang_tua"]);
const requireAccountManager = requireAuth([
  "admin",
  "kepala_madrasah",
  "wakil_kepala",
  "kepala_tu",
  "pegawai_tu",
  "operator",
  "wali_kelas",
]);

// ─── Public Login Endpoint ───────────────────────────────────
router.post("/login", ParentPortalController.login);

// ─── Parent Endpoints ────────────────────────────────────────
router.post("/pair", requireParent, ParentPortalController.pairChild);
router.post("/change-password", requireParent, ParentPortalController.changePassword);
router.get("/children", requireParent, ParentPortalController.getChildren);
router.get("/student/:studentId", requireParent, ParentPortalController.getStudentDetail);
router.get("/student/:studentId/attendance", requireParent, ParentPortalController.getAttendance);
router.get("/student/:studentId/jurnal", requireParent, ParentPortalController.getJurnal);
router.get("/student/:studentId/schedule", requireParent, ParentPortalController.getSchedule);
router.get("/student/:studentId/trend", requireParent, ParentPortalController.getWeeklyTrend);
router.get("/student/:studentId/komite", requireParent, ParentPortalController.getKomiteFinance);
router.post("/student/:studentId/komite/upload", requireParent, parentProofUpload.single("file"), ParentPortalController.uploadKomiteProof);
router.post("/student/:studentId/komite/pay", requireParent, ParentPortalController.submitKomitePayment);
router.get("/student/:studentId/komite/receipt/:transaksiId", requireParent, ParentPortalController.getKomiteReceipt);
router.get("/student/:studentId/kesiswaan", requireParent, ParentPortalController.getKesiswaanSummary);
router.post("/student/:studentId/kesiswaan/sp/:spId/respond", requireParent, ParentPortalController.respondKesiswaanSp);
router.post("/student/:studentId/kesiswaan/bk-appointment", requireParent, ParentPortalController.requestBkAppointment);
router.post("/student/:studentId/kesiswaan/kesepakatan/:jenis/:id/confirm", requireParent, ParentPortalController.confirmKesepakatan);
router.get("/student/:studentId/guru-wali", requireParent, ParentPortalController.getGuruWaliSummary);
router.post("/student/:studentId/guru-wali/confirm", requireParent, ParentPortalController.confirmGuruWali);
router.delete("/link/:linkId", requireParent, ParentPortalController.unlinkChild);
router.put("/link/:linkId/notification", requireParent, ParentPortalController.updateNotification);

// ─── Admin Endpoints ─────────────────────────────────────────
router.get("/admin/student/:studentId/parents", requireStaff, ParentPortalController.getLinksForStudent);
router.get("/admin/notif-settings", requireStaff, ParentPortalController.getNotifSettings);
router.put("/admin/notif-settings", requireStaff, ParentPortalController.updateNotifSettings);

router.get("/admin/accounts", requireAccountManager, ParentPortalController.getAccounts);
router.post("/admin/accounts-lookup", requireAccountManager, ParentPortalController.lookupAccounts);
router.post("/admin/generate-accounts", requireAccountManager, ParentPortalController.generateAccounts);
router.put("/admin/reset-password", requireAccountManager, ParentPortalController.resetPassword);
router.delete("/admin/account/:linkId", requireAccountManager, ParentPortalController.deleteAccount);

export const parentPortalRoutes = router;
