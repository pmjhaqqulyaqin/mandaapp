import crypto from "crypto";
import path from "path";
import { NextFunction, Request, Response, Router } from "express";
import multer from "multer";
import { requireStaff } from "../auth/middleware";
import { ensurePrivateUploadDir, PRIVATE_KBK_UPLOAD_DIR } from "./helpers";
import { requireKbkCap, resolveKbkAccess } from "./permissions";
import { KesiswaanBkController } from "./controller";

const uploadExcel = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase();
    if ([".xlsx", ".xls", ".csv"].includes(ext)) cb(null, true);
    else cb(new Error("Hanya file Excel (.xlsx/.xls) atau CSV yang diizinkan."));
  },
});

const uploadPrivate = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      ensurePrivateUploadDir();
      cb(null, PRIVATE_KBK_UPLOAD_DIR);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || "").toLowerCase();
      const safeExt = [".pdf", ".jpg", ".jpeg", ".png", ".webp"].includes(ext) ? ext : ".bin";
      cb(null, `${Date.now()}-${crypto.randomBytes(10).toString("hex")}${safeExt}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase();
    if ([".pdf", ".jpg", ".jpeg", ".png", ".webp"].includes(ext)) cb(null, true);
    else cb(new Error("Format lampiran hanya mendukung PDF, JPG, JPEG, PNG, atau WebP."));
  },
});

async function requireBkOrManager(req: Request, res: Response, next: NextFunction) {
  try {
    const access = await resolveKbkAccess(req.authUser!.id, req.authUser!.role, req.ip || null);
    (req as any).kbkAccess = access;
    if (!access.canViewBkSecret && !access.canManageSettings) {
      return res.status(403).json({ error: "Akses ditolak: hanya Guru BK atau Pengelola Kesiswaan." });
    }
    next();
  } catch (e: any) {
    return res.status(500).json({ error: e.message });
  }
}

const router = Router();
router.use(requireStaff);

// 0. Akses, Ringkasan & Referensi Dropdown
router.get("/access", KesiswaanBkController.getAccessProfile);
router.get("/dashboard", KesiswaanBkController.getDashboard);
router.get("/ref/employees", KesiswaanBkController.listRefEmployees);
router.get("/ref/classes", KesiswaanBkController.listRefClasses);
router.get("/ref/students", KesiswaanBkController.listRefStudents);
router.get("/ref/signers", KesiswaanBkController.listRefSigners);
router.get("/ref/eoffice-jenis-surat", KesiswaanBkController.listRefEofficeJenisSurat);
router.get("/ref/eoffice-kka", KesiswaanBkController.listRefEofficeKka);

// 1. Profil Siswa 360° & Private Attachments
router.get("/student/:studentId/profile-360", KesiswaanBkController.getStudentProfile360);
router.post("/attachments/private", uploadPrivate.single("file"), KesiswaanBkController.uploadPrivateAttachment);
router.get("/attachments/private/:id", KesiswaanBkController.downloadPrivateAttachment);

// 2. Pengaturan, Delegasi Petugas & Audit
router.get("/settings", KesiswaanBkController.getSettings);
router.put("/settings", requireKbkCap("canManageSettings"), KesiswaanBkController.updateSettings);
router.get("/officers", requireKbkCap("canManageSettings"), KesiswaanBkController.listOfficers);
router.post("/officers", requireKbkCap("canManageSettings"), KesiswaanBkController.upsertOfficer);
router.delete("/officers/:id", requireKbkCap("canManageSettings"), KesiswaanBkController.deleteOfficer);
router.get("/audit", requireKbkCap("canViewAuditSensitif"), KesiswaanBkController.listAuditSensitif);

// 3. Modul Wali Kelas
router.get("/wali/dashboard", KesiswaanBkController.getWaliDashboard);
router.get("/kelas", KesiswaanBkController.listKelasBinaan);
router.get("/absensi", KesiswaanBkController.listAbsensiRiwayat);
router.post("/absensi/koreksi", requireKbkCap("canKoreksiAbsensi"), KesiswaanBkController.submitKoreksiAbsensi);
router.get("/absensi/koreksi", KesiswaanBkController.listKoreksiPending);
router.put("/absensi/koreksi/:id/approve", requireKbkCap("canApproveKoreksiAbsensi"), KesiswaanBkController.approveKoreksiAbsensi);
router.get("/wali/pengurus/:classId", KesiswaanBkController.listPengurusKelas);
router.post("/wali/pengurus", requireKbkCap("canKoreksiAbsensi"), KesiswaanBkController.addPengurusKelas);
router.delete("/wali/pengurus/:id", requireKbkCap("canKoreksiAbsensi"), KesiswaanBkController.deletePengurusKelas);
router.get("/wali/piket-kebersihan/:classId", KesiswaanBkController.listPiketKebersihan);
router.post("/wali/piket-kebersihan", requireKbkCap("canKoreksiAbsensi"), KesiswaanBkController.addPiketKebersihan);
router.delete("/wali/piket-kebersihan/:id", requireKbkCap("canKoreksiAbsensi"), KesiswaanBkController.deletePiketKebersihan);
router.get("/wali/pembinaan", KesiswaanBkController.listJurnalPembinaan);
router.post("/wali/pembinaan", requireKbkCap("canKoreksiAbsensi"), KesiswaanBkController.createJurnalPembinaan);

// 4. Modul Guru Piket
router.get("/piket/dashboard", requireKbkCap("canOperatePiket"), KesiswaanBkController.getPiketDashboard);
router.get("/piket/jadwal", KesiswaanBkController.listPiketJadwal);
router.post("/piket/jadwal", requireKbkCap("canManagePiket"), KesiswaanBkController.createPiketJadwal);
router.delete("/piket/jadwal/:id", requireKbkCap("canManagePiket"), KesiswaanBkController.deletePiketJadwal);
router.post("/piket/quick-action", requireKbkCap("canOperatePiket"), KesiswaanBkController.quickFieldAction);
router.get("/piket/logs", requireKbkCap("canOperatePiket"), KesiswaanBkController.listPiketLogs);
router.post("/piket/logs", requireKbkCap("canOperatePiket"), KesiswaanBkController.saveAndSyncPiketLog);
router.get("/piket/kelas-kosong", requireKbkCap("canOperatePiket"), KesiswaanBkController.getKelasKosongToday);
router.post("/piket/kelas-kosong/assign", requireKbkCap("canOperatePiket"), KesiswaanBkController.assignKelasKosong);
router.get("/piket/buku-tamu", requireKbkCap("canOperatePiket"), KesiswaanBkController.listBukuTamu);
router.post("/piket/buku-tamu", requireKbkCap("canOperatePiket"), KesiswaanBkController.createBukuTamu);
router.put("/piket/buku-tamu/:id/checkout", requireKbkCap("canOperatePiket"), KesiswaanBkController.checkoutBukuTamu);

// 5. Perizinan Siswa
router.get("/perizinan", KesiswaanBkController.listPerizinan);
router.get("/perizinan/class/:classId", KesiswaanBkController.listActivePerizinanForClass);
router.post("/perizinan", requireKbkCap("canManagePerizinan"), KesiswaanBkController.createPerizinan);
router.put("/perizinan/:id/kembali", requireKbkCap("canManagePerizinan"), KesiswaanBkController.markPermissionReturned);

// 6. Disiplin (Pelanggaran + Apresiasi Per Tahun Ajaran) & Surat Peringatan
router.get("/kamus-pelanggaran", KesiswaanBkController.listKamusPelanggaran);
router.post("/kamus-pelanggaran", requireKbkCap("canManageSettings"), KesiswaanBkController.createKamusPelanggaran);
router.get("/pelanggaran", KesiswaanBkController.listPelanggaran);
router.post("/pelanggaran", requireKbkCap("canManageDisiplin"), KesiswaanBkController.createPelanggaran);
router.put("/pelanggaran/:id/status", requireKbkCap("canManageDisiplin"), KesiswaanBkController.updatePelanggaranStatus);
router.get("/sp", KesiswaanBkController.listSp);
router.post("/sp", requireKbkCap("canProposeSp"), KesiswaanBkController.createSp);
router.put("/sp/:id/bk-review", requireKbkCap("canIssueSpByBk"), KesiswaanBkController.bkReviewSp);
router.post("/sp/:id/tarik-nomor", requireKbkCap("canIssueSpByBk"), KesiswaanBkController.tarikNomorSp);
router.delete("/sp/:id", requireKbkCap("canProposeSp"), KesiswaanBkController.deleteSpProposal);
router.put("/sp/:id/sign", requireKbkCap("canSignSpKamad"), KesiswaanBkController.approveSp);
router.put("/sp/:id/approve", requireKbkCap("canSignSpKamad"), KesiswaanBkController.approveSp);

// 7. Bimbingan & Konseling (Strict Confidentiality)
router.get("/bk/binaan", KesiswaanBkController.listBkBinaanKelas);
router.post("/bk/binaan", requireBkOrManager, KesiswaanBkController.upsertBkBinaanKelas);
router.delete("/bk/binaan/:id", requireBkOrManager, KesiswaanBkController.deleteBkBinaanKelas);
router.get("/bk/topik", KesiswaanBkController.listBkTopik);
router.post("/bk/topik", requireBkOrManager, KesiswaanBkController.createBkTopik);
router.get("/bk/kasus", KesiswaanBkController.listBkCases);
router.post("/bk/kasus", KesiswaanBkController.createBkCase);
router.put("/bk/kasus/:id", requireKbkCap("canViewBkSecret"), KesiswaanBkController.updateBkCaseStatus);
router.get("/bk/kasus/:id", KesiswaanBkController.getBkCaseDetail);
router.post("/bk/kasus/:id/sesi", requireKbkCap("canViewBkSecret"), KesiswaanBkController.addBkSession);
router.get("/bk/home-visit", requireKbkCap("canViewBkSecret"), KesiswaanBkController.listHomeVisits);
router.post("/bk/home-visit", requireKbkCap("canViewBkSecret"), KesiswaanBkController.createHomeVisit);
router.get("/bk/konferensi", requireKbkCap("canViewBkSecret"), KesiswaanBkController.listKonferensiKasus);
router.post("/bk/konferensi", requireKbkCap("canViewBkSecret"), KesiswaanBkController.createKonferensiKasus);

// 8. Psikotes, Import Excel & Penerimaan PT
router.get("/psikotes", requireKbkCap("canViewPsikotesSummary"), KesiswaanBkController.listPsikotes);
router.post("/psikotes", requireKbkCap("canViewPsikotesRaw"), KesiswaanBkController.createPsikotesManual);
router.post("/import/preview", requireKbkCap("canImportExcel"), uploadExcel.single("file"), KesiswaanBkController.previewImportExcel);
router.post("/import/commit", requireKbkCap("canImportExcel"), KesiswaanBkController.commitImportExcel);
router.get("/penerimaan-pt", KesiswaanBkController.listPenerimaanPt);
router.post("/penerimaan-pt", requireKbkCap("canManagePt"), KesiswaanBkController.createPenerimaanPt);
router.put("/penerimaan-pt/:id/final", requireKbkCap("canManagePt"), KesiswaanBkController.setPtFinalChoice);

// 9. Option B Public Student BK Endpoint (Verified NISN + DOB, Mounted at /api/bk-public)
export const publicBkRoutes = Router();
publicBkRoutes.post("/verify", KesiswaanBkController.verifyStudentPublicBk);
publicBkRoutes.post("/submit", KesiswaanBkController.submitStudentPublicBkTicket);

export const kesiswaanBkRoutes = router;
export default router;
