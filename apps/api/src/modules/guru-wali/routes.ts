import crypto from "crypto";
import path from "path";
import { Router } from "express";
import multer from "multer";
import rateLimit from "express-rate-limit";
import { requireStaff } from "../auth/middleware";
import { ensurePrivateGwUploadDir, PRIVATE_GW_UPLOAD_DIR } from "./helpers";
import {
  attachGwAccess,
  requireMasterCatalogManager,
  requirePenugasanManager,
} from "./permissions";
import { GuruWaliController } from "./controller";

const uploadPrivateGw = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      ensurePrivateGwUploadDir();
      cb(null, PRIVATE_GW_UPLOAD_DIR);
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

const router = Router();
router.use(requireStaff, attachGwAccess);

// 0. Akses, Dashboard & Referensi
router.get("/access", GuruWaliController.getAccess);
router.get("/dashboard", GuruWaliController.getDashboard);

// 1. Penugasan & Auto-Distribute Merata (Khusus Admin, Operator, Kamad, Wakamad)
router.get("/admin/refs", requirePenugasanManager, GuruWaliController.getAdminRefs);
router.get("/penugasan", GuruWaliController.listPenugasan);
router.post("/penugasan", requirePenugasanManager, GuruWaliController.assignStudent);
router.post("/penugasan/auto-distribute", requirePenugasanManager, GuruWaliController.autoDistribute);
router.put("/penugasan/:id/status", requirePenugasanManager, GuruWaliController.updatePenugasanStatus);

// 2. Murid Dampingan, Student 360° & Profil Potensi Minat
router.get("/students", GuruWaliController.listStudents);
router.get("/students/:studentId/profile-360", GuruWaliController.getStudentProfile360);
router.put("/students/:studentId/profil-minat", GuruWaliController.upsertProfilMinat);
router.post("/students/:studentId/self-token", GuruWaliController.issueStudentSelfToken);
router.delete("/self-tokens/:tokenId", GuruWaliController.revokeStudentSelfToken);

// 3. Jurnal Pendampingan (+ Auto LKH + Referral BK)
router.get("/jurnal", GuruWaliController.listJurnal);
router.post("/jurnal", GuruWaliController.createJurnal);
router.put("/jurnal/:id", GuruWaliController.updateJurnal);
router.post("/jurnal/:id/refer-bk", GuruWaliController.referJurnalToBk);

// 4. Rencana Pengembangan Diri (PDP) & Monitoring Periodik 11 Aspek
router.get("/targets", GuruWaliController.listTargets);
router.post("/targets", GuruWaliController.createTarget);
router.put("/targets/:id", GuruWaliController.updateTarget);
router.post("/targets/:id/progress", GuruWaliController.addTargetProgress);
router.get("/monitoring", GuruWaliController.listMonitoring);
router.put("/monitoring/:studentId", GuruWaliController.upsertMonitoring);

// 5. Master Katalog PT/Prodi, Jalur Seleksi & Beasiswa (CRUD khusus Guru BK & Admin/Operator)
router.get("/master/pt-prodi", GuruWaliController.listMasterPt);
router.post("/master/pt-prodi", requireMasterCatalogManager, GuruWaliController.saveMasterPt);
router.put("/master/pt-prodi/:id", requireMasterCatalogManager, GuruWaliController.saveMasterPt);
router.delete("/master/pt-prodi/:id", requireMasterCatalogManager, GuruWaliController.deleteMasterPt);

router.get("/master/jalur-seleksi", GuruWaliController.listMasterJalur);
router.post("/master/jalur-seleksi", requireMasterCatalogManager, GuruWaliController.saveMasterJalur);
router.put("/master/jalur-seleksi/:id", requireMasterCatalogManager, GuruWaliController.saveMasterJalur);

router.get("/master/beasiswa", GuruWaliController.listMasterBeasiswa);
router.post("/master/beasiswa", requireMasterCatalogManager, GuruWaliController.saveMasterBeasiswa);
router.put("/master/beasiswa/:id", requireMasterCatalogManager, GuruWaliController.saveMasterBeasiswa);

// 6. Rencana Studi (11 Jalur), Kompas Kesesuaian, Persiapan XII & Beasiswa
router.get("/rencana-studi", GuruWaliController.listRencanaStudi);
router.put("/rencana-studi/:studentId", GuruWaliController.saveRencanaStudi);
router.get("/rencana-studi/:studentId/riwayat", GuruWaliController.getRiwayatRencana);
router.get("/students/:studentId/eksplorasi-kesesuaian", GuruWaliController.getKompasKesesuaian);

router.post("/persiapan-studi/:studentId/init", GuruWaliController.initChecklistPersiapan);
router.put("/persiapan-studi/item/:id", GuruWaliController.updatePersiapanItem);

router.post("/beasiswa/:studentId", GuruWaliController.saveBeasiswaSiswa);
router.put("/beasiswa/:studentId/:recordId", GuruWaliController.saveBeasiswaSiswa);

// 7. Portofolio X-XII, Upload Privat, Tanggapan Konsultasi Ortu & Laporan
router.get("/portofolio/:studentId", GuruWaliController.getPortofolioLengkap);
router.post("/portofolio/:studentId", GuruWaliController.savePortofolioItem);
router.delete("/portofolio/item/:id", GuruWaliController.deletePortofolioItem);
router.post("/attachments/private", uploadPrivateGw.single("file"), GuruWaliController.uploadPrivateAttachment);
router.get("/attachments/private/:id", GuruWaliController.downloadPrivateAttachment);

router.put("/konsultasi-ortu/:id/reply", GuruWaliController.replyKonsultasiOrtu);
router.get("/reports", GuruWaliController.getReports);
router.get("/reports/export-excel", GuruWaliController.exportReportsExcel);

// ─── Public Tokenized Student Self-Service (/api/gw-public) — Opsi A ───
const gwPublicLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: { error: "Terlalu banyak percobaan akses mandiri murid. Coba lagi nanti." },
  standardHeaders: true,
  legacyHeaders: false,
});

const publicRouter = Router();
publicRouter.use(gwPublicLimiter);
publicRouter.post("/verify", GuruWaliController.publicVerifyToken);
publicRouter.post("/submit", GuruWaliController.publicSubmitSelfData);

export const guruWaliRoutes = router;
export const publicGuruWaliRoutes = publicRouter;
