import { Router } from 'express';
import { EOfficeController } from './controller';
import { requireStaff } from '../auth/middleware';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { randomUUID } from 'crypto';

const router = Router();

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

// All E-Office routes require staff auth
router.get('/jenis-surat', requireStaff, EOfficeController.getJenisSurat);
router.post('/jenis-surat', requireStaff, EOfficeController.createJenisSurat);
router.delete('/jenis-surat/:id', requireStaff, EOfficeController.deleteJenisSurat);
router.post('/jenis-surat/seed', requireStaff, EOfficeController.seedTemplates);

router.get('/surat-keluar', requireStaff, EOfficeController.getSuratKeluar);
router.post('/surat-keluar/generate', requireStaff, EOfficeController.generateNomorKeluar);
router.get('/surat-keluar/export', requireStaff, EOfficeController.exportSuratKeluar);
router.delete('/surat-keluar/:id', requireStaff, EOfficeController.deleteSuratKeluar);
router.put('/surat-keluar/:id', requireStaff, EOfficeController.updateSuratKeluar);
router.put('/surat-keluar/:id/upload', requireStaff, upload.single('file'), EOfficeController.uploadSuratKeluar);

router.get('/surat-masuk', requireStaff, EOfficeController.getSuratMasuk);
router.post('/surat-masuk', requireStaff, EOfficeController.createSuratMasuk);
router.get('/surat-masuk/export', requireStaff, EOfficeController.exportSuratMasuk);
router.delete('/surat-masuk/:id', requireStaff, EOfficeController.deleteSuratMasuk);
router.put('/surat-masuk/:id', requireStaff, EOfficeController.updateSuratMasuk);
router.put('/surat-masuk/:id/upload', requireStaff, upload.single('file'), EOfficeController.uploadSuratMasuk);

router.get('/kka', requireStaff, EOfficeController.getKka);
router.post('/kka', requireStaff, EOfficeController.createKka);
router.delete('/kka/:id', requireStaff, EOfficeController.deleteKka);

export const eofficeRouter = router;
