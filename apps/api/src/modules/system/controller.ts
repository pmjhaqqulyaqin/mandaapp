import { Request, Response } from 'express';
import * as systemService from './service';
import sharp from 'sharp';
import fs from 'fs';
import path from 'path';
import { AuditLogger } from '../../utils/auditLogger';
import { sanitizeFilename, isPathWithinDir } from '../../middlewares/sanitize';
import logger from '../../lib/logger';

// Allowed origins for CORS on file serving (mirrors main CORS config)
const ALLOWED_FILE_ORIGINS = [
  process.env.FRONTEND_URL,
  process.env.APP_URL,
  'https://mandualotim.sch.id',
  'https://app.mandualotim.sch.id',
  ...(process.env.NODE_ENV !== 'production'
    ? [
      'http://localhost:5173',
      'http://localhost:5174',
      'http://mandualotim.sch.id',
      'http://app.mandualotim.sch.id',
    ]
    : []),
].filter(Boolean) as string[];

export const serveFileHandler = async (req: Request, res: Response) => {
  try {
    // Use sanitized filename from middleware, or sanitize here as fallback
    const filename = (req as any).sanitizedFilename || sanitizeFilename(req.params.filename);

    if (!filename) {
      return res.status(400).json({ error: 'Invalid filename' });
    }

    const uploadsDir = path.join(process.cwd(), 'uploads');
    const filePath = path.resolve(uploadsDir, filename);

    // Double-check resolved path stays within uploads directory
    if (!isPathWithinDir(filePath, uploadsDir)) {
      return res.status(400).json({ error: 'Invalid filename' });
    }

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'File not found' });
    }

    if (filename.toLowerCase().endsWith('.pdf')) {
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
      // Use specific origin instead of wildcard CORS
      const requestOrigin = req.get('Origin') || '';
      if (ALLOWED_FILE_ORIGINS.includes(requestOrigin)) {
        res.setHeader('Access-Control-Allow-Origin', requestOrigin);
      }
      res.setHeader('Access-Control-Allow-Methods', 'GET');
      res.setHeader('X-Frame-Options', 'SAMEORIGIN');
      res.setHeader('Content-Security-Policy', "frame-ancestors 'self'");
    }

    res.sendFile(filePath);
  } catch (error: any) {
    logger.error({ err: error }, 'Failed to serve file');
    res.status(500).json({ error: 'Failed to serve file' });
  }
};

export const getSystemStatus = async (req: Request, res: Response) => {
  try {
    const status = await systemService.getSystemStatus();
    res.json(status);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const getMobileAppVersion = async (_req: Request, res: Response) => {
  try {
    const config = await systemService.getMobileAppVersionConfig();
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.json(config);
  } catch (error: any) {
    res.status(500).json({ error: error?.message || 'Gagal memuat info versi aplikasi.' });
  }
};

export const syncGithubUpdate = async (req: Request, res: Response) => {
  try {
    const result = await systemService.syncGithubUpdate();
    res.json(result);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const checkForUpdates = async (req: Request, res: Response) => {
  try {
    const updateInfo = await systemService.checkForUpdates();
    res.json(updateInfo);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const uploadUpdatePackage = async (req: Request, res: Response) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }
    const result = await systemService.processUpdatePackage(req.file.path);
    res.json(result);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const rollbackUpdatePackage = async (req: Request, res: Response) => {
  try {
    const result = await systemService.rollbackUpdatePackage();
    res.json(result);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const uploadImageHandler = async (req: Request, res: Response) => {
  try {
    const uploadedFile: Express.Multer.File | undefined =
      req.file || (req.files && Array.isArray(req.files) ? req.files[0] : undefined);

    if (!uploadedFile) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const originalPath = uploadedFile.path;
    const parsedPath = path.parse(originalPath);
    let finalFilename = uploadedFile.filename;

    const isImage = /\.(jpg|jpeg|png|gif|webp)$/i.test(parsedPath.ext);
    if (!isImage) {
      fs.unlink(originalPath, () => { });
      return res.status(400).json({ error: 'Hanya file gambar (JPG, PNG, GIF, WebP) yang diperbolehkan' });
    }

    if (parsedPath.ext.toLowerCase() !== '.webp') {
      const webpFilename = `${parsedPath.name}.webp`;
      const webpPath = path.join(parsedPath.dir, webpFilename);

      await sharp(originalPath)
        .webp({ quality: 80, effort: 4 })
        .toFile(webpPath);

      fs.unlink(originalPath, (err) => {
        if (err) console.error("Failed to delete original system image after WebP conversion:", err);
      });

      finalFilename = webpFilename;
    }

    const protocol = req.protocol;
    const host = req.get('host');
    const effectiveProtocol = host?.includes('localhost') ? protocol : 'https';
    // Use the API route to serve the file so we can explicitly inject Content-Disposition: inline headers
    // bypassing any Nginx static location blocks that force octet-stream downloads.
    const fileUrl = `${effectiveProtocol}://${host}/api/system/file/${finalFilename}`;

    const filePathToStat = path.join(parsedPath.dir, finalFilename);

    res.status(200).json({
      success: true,
      data: {
        url: fileUrl,
        name: finalFilename,
        size: fs.statSync(filePathToStat).size
      }
    });
  } catch (error: any) {
    res.status(500).json({ error: 'Failed to upload image', details: error.message });
  }
};

export const getAuditLogs = async (req: Request, res: Response) => {
  try {
    const logs = await systemService.getAuditLogs();
    res.json(logs);
  } catch (error: any) {
    res.status(500).json({ error: 'Failed to fetch audit logs', details: error.message });
  }
};

export const downloadBackup = async (req: Request, res: Response) => {
  try {
    const jsonString = await systemService.generateDatabaseBackup();
    const backupNodeBuffer = Buffer.from(jsonString, 'utf-8');
    const dateStr = new Date().toISOString().split('T')[0];

    await AuditLogger.log(req, 'BACKUP_DB', 'system');

    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Length', backupNodeBuffer.length.toString());
    res.setHeader('Content-Disposition', `attachment; filename="MANDALOTIM_App_Backup_${dateStr}.json"`);
    res.end(backupNodeBuffer);
  } catch (error: any) {
    res.status(500).json({ error: 'Failed to generate backup', details: error.message });
  }
};
