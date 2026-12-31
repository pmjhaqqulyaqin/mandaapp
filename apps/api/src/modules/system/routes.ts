import { Router } from 'express';
import * as systemController from './controller';
import { requireStaff } from '../auth/middleware';
import { requireMenuPermission } from '../users/controller';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import { validateFilenameParam } from '../../middlewares/sanitize';
import rateLimit from 'express-rate-limit';

const router = Router();

// SEC-02: Dedicated rate limiter for public file serving (more permissive than API)
const fileRateLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 100, // 100 requests per minute per IP
  standardHeaders: true,
  legacyHeaders: false,
});

// Configure storage
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(process.cwd(), 'uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueName = `${uuidv4()}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 25 * 1024 * 1024 }, // 25MB max
});

// Public
router.get('/status', systemController.getSystemStatus);
router.get('/mobile-app-version', systemController.getMobileAppVersion);

// Staff — image upload for Jodit/Editor
router.post('/upload/image', requireStaff, upload.any(), systemController.uploadImageHandler);

// Staff — serve files (SEC-01: validateFilenameParam + rate limit)
router.get('/file/:filename', fileRateLimiter, validateFilenameParam, systemController.serveFileHandler);

// System updates (Super Admin or staff granted "updates" menu access)
router.get('/check-updates', requireStaff, requireMenuPermission('updates'), systemController.checkForUpdates);
router.post('/sync-github', requireStaff, requireMenuPermission('updates'), systemController.syncGithubUpdate);
router.post('/upload-update', requireStaff, requireMenuPermission('updates'), upload.single('package'), systemController.uploadUpdatePackage);
router.post('/rollback', requireStaff, requireMenuPermission('updates'), systemController.rollbackUpdatePackage);

// Audit & Backup (follows "users" & "settings" menu permissions)
router.get('/audit-logs', requireStaff, requireMenuPermission('users'), systemController.getAuditLogs);
router.get('/backup', requireStaff, requireMenuPermission('settings'), systemController.downloadBackup);

export const systemRoutes = router;
