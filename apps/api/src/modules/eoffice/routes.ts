import { Router } from 'express';
import { EOfficeController } from './controller';
import { EOFFICE_DISPOSISI_CREATOR_ROLES, EOFFICE_TU_ADMIN_ROLES } from './service';
import { requireAuth, requireStaff } from '../auth/middleware';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { randomUUID } from 'crypto';

const router = Router();

const requireTuAdmin = requireAuth(EOFFICE_TU_ADMIN_ROLES);
const requireDisposisiCreator = requireAuth(EOFFICE_DISPOSISI_CREATOR_ROLES);

// Configure storage for E-Office uploads
const ALLOWED_EOFFICE_EXT = /\.(pdf|doc|docx|xls|xlsx|jpg|jpeg|png|webp)$/i;
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    const uploadDir = path.join(process.cwd(), 'uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeExt = ALLOWED_EOFFICE_EXT.test(ext) ? ext : '';
    cb(null, `eoffice_${Date.now()}_${randomUUID().slice(0, 8)}${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 20 * 1024 * 1024 }, // 20MB max
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_EOFFICE_EXT.test(path.extname(file.originalname))) {
      cb(null, true);
    } else {
      cb(new Error('Format file surat tidak didukung. Gunakan PDF, dokumen Office, atau gambar.'));
    }
  },
});

// Pengaturan, Kode Jabatan & Summary
router.get('/settings', requireStaff, EOfficeController.getSettings);
router.put('/settings', requireTuAdmin, EOfficeController.updateSettings);
router.get('/kode-jabatan', requireStaff, EOfficeController.listKodeJabatans);
router.post('/kode-jabatan', requireTuAdmin, EOfficeController.createKodeJabatan);
router.put('/kode-jabatan/:id', requireTuAdmin, EOfficeController.updateKodeJabatan);
router.delete('/kode-jabatan/:id', requireTuAdmin, EOfficeController.deleteKodeJabatan);
router.get('/summary', requireStaff, EOfficeController.getSummary);
router.get('/ref/penerima-disposisi', requireStaff, EOfficeController.listDisposisiRecipients);

// Jenis Surat & Preset PMA 12/2026
router.get('/jenis-surat', requireStaff, EOfficeController.getJenisSurat);
router.post('/jenis-surat', requireTuAdmin, EOfficeController.createJenisSurat);
router.put('/jenis-surat/:id', requireTuAdmin, EOfficeController.updateJenisSurat);
router.delete('/jenis-surat/:id', requireTuAdmin, EOfficeController.deleteJenisSurat);
router.post('/jenis-surat/seed', requireTuAdmin, EOfficeController.seedTemplates);

// Surat Keluar (generate dibuka untuk staf; mutasi arsip lain dicek kepemilikan/TU di service)
router.get('/surat-keluar', requireStaff, EOfficeController.getSuratKeluar);
router.post('/surat-keluar/preview', requireStaff, EOfficeController.previewNomorKeluar);
router.post('/surat-keluar/generate', requireStaff, EOfficeController.generateNomorKeluar);
router.get('/surat-keluar/export', requireStaff, EOfficeController.exportSuratKeluar);
router.delete('/surat-keluar/:id', requireStaff, EOfficeController.deleteSuratKeluar);
router.put('/surat-keluar/:id', requireStaff, EOfficeController.updateSuratKeluar);
router.put('/surat-keluar/:id/upload', requireStaff, upload.single('file'), EOfficeController.uploadSuratKeluar);

// Surat Masuk & Disposisi Digital (pencatatan/edit/hapus khusus TU/Admin, disposisi oleh Kamad/Ka.TU/Admin)
router.get('/surat-masuk', requireStaff, EOfficeController.getSuratMasuk);
router.post('/surat-masuk', requireTuAdmin, EOfficeController.createSuratMasuk);
router.get('/surat-masuk/export', requireStaff, EOfficeController.exportSuratMasuk);
router.delete('/surat-masuk/:id', requireTuAdmin, EOfficeController.deleteSuratMasuk);
router.put('/surat-masuk/:id', requireTuAdmin, EOfficeController.updateSuratMasuk);
router.put('/surat-masuk/:id/upload', requireTuAdmin, upload.single('file'), EOfficeController.uploadSuratMasuk);
router.post('/surat-masuk/:id/disposisi', requireDisposisiCreator, EOfficeController.createDisposisi);
router.put('/disposisi/:logId/status', requireStaff, EOfficeController.updateDisposisiStatus);

// Master KKA
router.get('/kka', requireStaff, EOfficeController.getKka);
router.post('/kka', requireTuAdmin, EOfficeController.createKka);
router.put('/kka/:id', requireTuAdmin, EOfficeController.updateKka);
router.delete('/kka/:id', requireTuAdmin, EOfficeController.deleteKka);

export const eofficeRouter = router;
