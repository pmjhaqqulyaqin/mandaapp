import { Router } from "express";
import multer from "multer";
import { requireStaff } from "../auth/middleware";
import { KesiswaanBkController } from "./controller";
import { requireKbkCap } from "./permissions";

const excelUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

const router = Router();

router.get("/my-access", requireStaff, KesiswaanBkController.getMyAccess);
router.get("/dashboard", requireStaff, requireKbkCap("canViewDashboard"), KesiswaanBkController.getDashboard);

// Settings & Petugas
router.get("/settings", requireStaff, KesiswaanBkController.getSettings);
router.put("/settings", requireStaff, requireKbkCap("canManageSettings"), KesiswaanBkController.updateSettings);
router.get("/officers", requireStaff, requireKbkCap("canManageSettings"), KesiswaanBkController.listOfficers);
router.post("/officers", requireStaff, requireKbkCap("canManageSettings"), KesiswaanBkController.upsertOfficer);
router.delete("/officers/:id", requireStaff, requireKbkCap("canManageSettings"), KesiswaanBkController.deleteOfficer);

// Kelas Binaan & Absensi Non-Destruktif
router.get("/kelas-binaan", requireStaff, requireKbkCap("canViewDashboard"), KesiswaanBkController.listKelasBinaan);
router.get("/absensi", requireStaff, requireKbkCap("canViewDashboard"), KesiswaanBkController.listRiwayatAbsensi);
router.post("/absensi/koreksi", requireStaff, requireKbkCap("canKoreksiAbsensi"), KesiswaanBkController.submitKoreksiAbsensi);

// Jadwal Guru Piket
router.get("/piket", requireStaff, requireKbkCap("canViewDashboard"), KesiswaanBkController.listPiketJadwal);
router.post("/piket", requireStaff, requireKbkCap("canManagePiket"), KesiswaanBkController.createPiketJadwal);
router.delete("/piket/:id", requireStaff, requireKbkCap("canManagePiket"), KesiswaanBkController.deletePiketJadwal);

// Perizinan Siswa
router.get("/perizinan", requireStaff, requireKbkCap("canViewDashboard"), KesiswaanBkController.listPerizinan);
router.post("/perizinan", requireStaff, requireKbkCap("canManagePerizinan"), KesiswaanBkController.createPerizinan);
router.post("/perizinan/:id/kembali", requireStaff, requireKbkCap("canManagePerizinan"), KesiswaanBkController.markPermissionReturned);

// Kedisiplinan & Kamus
router.get("/kamus-pelanggaran", requireStaff, requireKbkCap("canViewDashboard"), KesiswaanBkController.listKamusPelanggaran);
router.post("/kamus-pelanggaran", requireStaff, requireKbkCap("canManageSettings"), KesiswaanBkController.createKamusPelanggaran);
router.get("/pelanggaran", requireStaff, requireKbkCap("canViewDashboard"), KesiswaanBkController.listPelanggaran);
router.post("/pelanggaran", requireStaff, requireKbkCap("canManageDisiplin"), KesiswaanBkController.createPelanggaran);

// Surat Peringatan (SP)
router.get("/sp", requireStaff, requireKbkCap("canViewDashboard"), KesiswaanBkController.listSp);
router.post("/sp", requireStaff, requireKbkCap("canManageDisiplin"), KesiswaanBkController.createSp);
router.post("/sp/:id/approve", requireStaff, requireKbkCap("canApproveSp"), KesiswaanBkController.approveSp);

// Bimbingan Konseling (Strict Confidentiality)
router.get("/bk/kasus", requireStaff, requireKbkCap("canViewDashboard"), KesiswaanBkController.listBkCases);
router.get("/bk/kasus/:id", requireStaff, requireKbkCap("canViewDashboard"), KesiswaanBkController.getBkCaseDetail);
router.post("/bk/sesi", requireStaff, requireKbkCap("canViewBkSecret"), KesiswaanBkController.addBkSession);
router.get("/bk/home-visit", requireStaff, requireKbkCap("canViewBkSecret"), KesiswaanBkController.listHomeVisits);
router.post("/bk/home-visit", requireStaff, requireKbkCap("canViewBkSecret"), KesiswaanBkController.createHomeVisit);

// Psikotes & Excel Import
router.get("/psikotes", requireStaff, requireKbkCap("canViewPsikotesSummary"), KesiswaanBkController.listPsikotes);
router.post("/import/preview", requireStaff, requireKbkCap("canImportExcel"), excelUpload.single("file"), KesiswaanBkController.previewImport);
router.post("/import/commit", requireStaff, requireKbkCap("canImportExcel"), KesiswaanBkController.commitImport);

// Penerimaan PT
router.get("/penerimaan-pt", requireStaff, requireKbkCap("canViewDashboard"), KesiswaanBkController.listPenerimaanPt);
router.post("/penerimaan-pt", requireStaff, requireKbkCap("canManagePt"), KesiswaanBkController.createPenerimaanPt);
router.post("/penerimaan-pt/:id/final", requireStaff, requireKbkCap("canManagePt"), KesiswaanBkController.setPtFinalChoice);

export const kesiswaanBkRoutes = router;
