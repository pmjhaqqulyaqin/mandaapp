import { Router } from "express";
import fs from "fs";
import multer from "multer";
import path from "path";
import { requireStaff } from "../auth/middleware";
import { KomiteController } from "./controller";
import { requireKomiteCap } from "./permissions";

const komiteUploadDir = path.resolve(__dirname, "../../../uploads/komite");
if (!fs.existsSync(komiteUploadDir)) {
  fs.mkdirSync(komiteUploadDir, { recursive: true });
}

const komiteUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, komiteUploadDir),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `komite_${Date.now()}_${Math.random().toString(36).slice(2, 7)}${ext}`);
    },
  }),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (/\.(jpg|jpeg|png|webp|pdf)$/i.test(path.extname(file.originalname))) {
      cb(null, true);
    } else {
      cb(new Error("Hanya berkas JPG, PNG, WebP, atau PDF yang diizinkan."));
    }
  },
});

const router = Router();

// Profile akses user login saat ini & kanal pembayaran aktif
router.get("/my-access", requireStaff, KomiteController.getMyAccess);
router.get("/channels", requireStaff, requireKomiteCap("canViewDashboard"), KomiteController.getActiveChannels);

// Dashboard
router.get("/dashboard", requireStaff, requireKomiteCap("canViewDashboard"), KomiteController.getDashboard);

// Tarif & Tagihan DSPT / SPP / Daftar Ulang
router.get("/tarif", requireStaff, requireKomiteCap("canViewDashboard"), KomiteController.listTarif);
router.post("/tarif", requireStaff, requireKomiteCap("canManageTagihan"), KomiteController.createTarif);
router.put("/tarif/:id", requireStaff, requireKomiteCap("canManageTagihan"), KomiteController.updateTarif);
router.delete("/tarif/:id", requireStaff, requireKomiteCap("canManageTagihan"), KomiteController.deleteTarif);
router.get("/tagihan", requireStaff, requireKomiteCap("canViewDashboard"), KomiteController.listTagihan);
router.post("/tagihan/generate", requireStaff, requireKomiteCap("canManageTagihan"), KomiteController.generateTagihan);
router.put("/tagihan/:id", requireStaff, requireKomiteCap("canManageTagihan"), KomiteController.updateTagihan);
router.post("/students/:studentId/deactivate-bills", requireStaff, requireKomiteCap("canManageTagihan"), KomiteController.deactivateStudentBills);
router.get("/students/:studentId", requireStaff, requireKomiteCap("canViewDashboard"), KomiteController.getStudentDetail);

// Kasir Daftar Ulang
router.post("/kasir/pay", requireStaff, requireKomiteCap("canKasir"), KomiteController.recordKasirPayment);

// Wali Kelas Pembayaran & Penyetoran
router.get("/wali/workspace", requireStaff, requireKomiteCap("canAccessWaliWorkspace"), KomiteController.getWaliWorkspace);
router.post("/wali/pay", requireStaff, requireKomiteCap("canWaliPay"), KomiteController.recordWaliPayment);
router.post("/wali/setoran", requireStaff, requireKomiteCap("canWaliSetor"), KomiteController.submitWaliSetoran);
router.post("/wali/setoran/confirm-direct", requireStaff, requireKomiteCap("canConfirmSetoran"), KomiteController.confirmDirectWaliSetoran);
router.post("/wali/setoran/:id/confirm", requireStaff, requireKomiteCap("canConfirmSetoran"), KomiteController.confirmWaliSetoran);

// Verifikasi Pembayaran Portal Orang Tua
router.get("/online-verifications", requireStaff, requireKomiteCap("hasGlobalScope"), KomiteController.listOnlineVerifications);
router.post("/online-verifications/:transaksiId", requireStaff, requireKomiteCap("canVerifyOnline"), KomiteController.verifyOnlinePayment);
router.post("/online-verifications/:transaksiId/expire", requireStaff, requireKomiteCap("canVerifyOnline"), KomiteController.expireKontanPayment);

// Daftar Transaksi, Koreksi & Kuitansi
router.get("/transaksi", requireStaff, requireKomiteCap("canViewDashboard"), KomiteController.listTransactions);
router.post("/transaksi/:id/koreksi", requireStaff, requireKomiteCap("canKoreksi"), KomiteController.koreksiTransaksi);
router.get("/kuitansi/:transaksiId", requireStaff, requireKomiteCap("canViewDashboard"), KomiteController.getReceipt);

// Arus Kas & Pengeluaran SNP
router.get("/arus-kas", requireStaff, requireKomiteCap("hasGlobalScope"), KomiteController.listArusKas);
router.get("/arus-kas/balances", requireStaff, requireKomiteCap("hasGlobalScope"), KomiteController.getArusKasBalances);
router.post("/arus-kas", requireStaff, requireKomiteCap("canArusKas"), KomiteController.createArusKas);

// Laporan & BKU
router.get("/laporan", requireStaff, requireKomiteCap("canLaporan"), KomiteController.getReports);
router.get("/laporan/export-bku", requireStaff, requireKomiteCap("canExport"), KomiteController.exportBkuExcel);

// Pengaturan, Rekening, QRIS, Otorisasi Petugas Komite & Upload Lampiran
router.get("/pengaturan", requireStaff, requireKomiteCap("canPengaturan", { allowWhenDisabled: true }), KomiteController.getSettings);
router.put("/pengaturan", requireStaff, requireKomiteCap("canPengaturan", { allowWhenDisabled: true }), KomiteController.updateSettings);
router.post("/petugas", requireStaff, requireKomiteCap("canAssignPetugas", { allowWhenDisabled: true }), KomiteController.assignPetugas);
router.put("/petugas/:id", requireStaff, requireKomiteCap("canAssignPetugas", { allowWhenDisabled: true }), KomiteController.updatePetugas);
router.delete("/petugas/:id", requireStaff, requireKomiteCap("canAssignPetugas", { allowWhenDisabled: true }), KomiteController.deletePetugas);
router.post("/rekening", requireStaff, requireKomiteCap("canManageBankQris", { allowWhenDisabled: true }), KomiteController.createRekening);
router.put("/rekening/:id", requireStaff, requireKomiteCap("canManageBankQris", { allowWhenDisabled: true }), KomiteController.updateRekening);
router.delete("/rekening/:id", requireStaff, requireKomiteCap("canManageBankQris", { allowWhenDisabled: true }), KomiteController.deleteRekening);
router.put("/rekening/:id/toggle", requireStaff, requireKomiteCap("canManageBankQris", { allowWhenDisabled: true }), KomiteController.toggleRekening);
router.post("/qris", requireStaff, requireKomiteCap("canManageBankQris", { allowWhenDisabled: true }), KomiteController.createQris);
router.put("/qris/:id", requireStaff, requireKomiteCap("canManageBankQris", { allowWhenDisabled: true }), KomiteController.updateQris);
router.delete("/qris/:id", requireStaff, requireKomiteCap("canManageBankQris", { allowWhenDisabled: true }), KomiteController.deleteQris);
router.put("/qris/:id/toggle", requireStaff, requireKomiteCap("canManageBankQris", { allowWhenDisabled: true }), KomiteController.toggleQris);
router.post("/upload", requireStaff, requireKomiteCap("canViewDashboard"), komiteUpload.single("file"), KomiteController.uploadFile);

export default router;
