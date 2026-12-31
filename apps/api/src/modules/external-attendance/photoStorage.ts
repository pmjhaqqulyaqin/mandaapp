import fs from "fs";
import path from "path";
import sharp from "sharp";

export const PHOTO_RETENTION_MIN_DAYS = 7;
export const PHOTO_RETENTION_MAX_DAYS = 730;

export const GPS_SELFIE_MAX_DIM = 640;
export const GPS_SELFIE_WEBP_QUALITY = 65;

export const MANUAL_EVIDENCE_MAX_DIM = 720;
export const MANUAL_EVIDENCE_WEBP_QUALITY = 68;

export const ORPHAN_GRACE_AGE_MS = 5 * 60_000;

export type AttendancePhotoKind = "gps_selfie" | "manual_evidence";

export interface CompressedWebpResult {
  buffer: Buffer;
  mimeType: "image/webp";
  extension: "webp";
}

export async function compressAttendancePhotoToWebp(
  inputBuffer: Buffer,
  kind: AttendancePhotoKind = "gps_selfie"
): Promise<CompressedWebpResult> {
  const maxDim = kind === "manual_evidence" ? MANUAL_EVIDENCE_MAX_DIM : GPS_SELFIE_MAX_DIM;
  const quality = kind === "manual_evidence" ? MANUAL_EVIDENCE_WEBP_QUALITY : GPS_SELFIE_WEBP_QUALITY;

  const buffer = await sharp(inputBuffer)
    .rotate()
    .resize(maxDim, maxDim, { fit: "inside", withoutEnlargement: true })
    .webp({ quality, effort: 5 })
    .toBuffer();

  return {
    buffer,
    mimeType: "image/webp",
    extension: "webp",
  };
}

export function isInsideUploadRoot(uploadRoot: string, targetPath: string): boolean {
  if (!targetPath) return false;
  const resolvedRoot = path.resolve(uploadRoot);
  const resolvedTarget = path.resolve(targetPath);
  const relative = path.relative(resolvedRoot, resolvedTarget);
  return Boolean(relative && !relative.startsWith("..") && !path.isAbsolute(relative));
}

export function safeUnlinkPhotoFile(
  uploadRoot: string,
  targetPath: string | null | undefined
): { removed: boolean; freedBytes: number } {
  if (!targetPath || !isInsideUploadRoot(uploadRoot, targetPath)) {
    return { removed: false, freedBytes: 0 };
  }
  try {
    if (!fs.existsSync(targetPath)) {
      return { removed: false, freedBytes: 0 };
    }
    const stat = fs.statSync(targetPath);
    if (!stat.isFile()) {
      return { removed: false, freedBytes: 0 };
    }
    const freedBytes = stat.size;
    fs.unlinkSync(targetPath);
    return { removed: true, freedBytes };
  } catch {
    return { removed: false, freedBytes: 0 };
  }
}

export function removeDirIfEmpty(uploadRoot: string, dirPath: string): boolean {
  if (!isInsideUploadRoot(uploadRoot, dirPath)) return false;
  try {
    if (!fs.existsSync(dirPath)) return false;
    const entries = fs.readdirSync(dirPath);
    if (entries.length === 0) {
      fs.rmdirSync(dirPath);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function removeEventUploadDirRecursive(
  uploadRoot: string,
  eventId: string
): { removedFiles: number; freedBytes: number; removedDir: boolean } {
  const safeId = path.basename(String(eventId || "").trim());
  if (!safeId || safeId === "." || safeId === "..") {
    return { removedFiles: 0, freedBytes: 0, removedDir: false };
  }
  const eventDir = path.join(uploadRoot, safeId);
  if (!isInsideUploadRoot(uploadRoot, eventDir) || !fs.existsSync(eventDir)) {
    return { removedFiles: 0, freedBytes: 0, removedDir: false };
  }

  let removedFiles = 0;
  let freedBytes = 0;
  let removedDir = false;

  try {
    const entries = fs.readdirSync(eventDir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(eventDir, entry.name);
      if (entry.isFile()) {
        try {
          const stat = fs.statSync(fullPath);
          freedBytes += stat.size;
          fs.unlinkSync(fullPath);
          removedFiles += 1;
        } catch {
          // ignore locked/missing entry
        }
      }
    }
    fs.rmSync(eventDir, { recursive: true, force: true });
    removedDir = !fs.existsSync(eventDir);
  } catch {
    // ignore cleanup failure
  }

  return { removedFiles, freedBytes, removedDir };
}

export interface ScannedPhotoDiskFile {
  fullPath: string;
  eventDir: string;
  fileName: string;
  size: number;
  mtimeMs: number;
  isWebp: boolean;
}

export interface UploadDirectoryScan {
  totalFiles: number;
  totalBytes: number;
  legacyFiles: number;
  legacyBytes: number;
  files: ScannedPhotoDiskFile[];
  subDirs: string[];
}

export function scanUploadDirectory(uploadRoot: string): UploadDirectoryScan {
  const result: UploadDirectoryScan = {
    totalFiles: 0,
    totalBytes: 0,
    legacyFiles: 0,
    legacyBytes: 0,
    files: [],
    subDirs: [],
  };

  if (!fs.existsSync(uploadRoot)) return result;

  const topEntries = fs.readdirSync(uploadRoot, { withFileTypes: true });
  for (const top of topEntries) {
    const topPath = path.join(uploadRoot, top.name);
    if (top.isDirectory()) {
      result.subDirs.push(topPath);
      let subEntries: fs.Dirent[] = [];
      try {
        subEntries = fs.readdirSync(topPath, { withFileTypes: true });
      } catch {
        continue;
      }
      for (const sub of subEntries) {
        if (!sub.isFile()) continue;
        const fullPath = path.join(topPath, sub.name);
        try {
          const stat = fs.statSync(fullPath);
          const isWebp = sub.name.toLowerCase().endsWith(".webp");
          result.totalFiles += 1;
          result.totalBytes += stat.size;
          if (!isWebp) {
            result.legacyFiles += 1;
            result.legacyBytes += stat.size;
          }
          result.files.push({
            fullPath,
            eventDir: top.name,
            fileName: sub.name,
            size: stat.size,
            mtimeMs: stat.mtimeMs,
            isWebp,
          });
        } catch {
          // ignore
        }
      }
    } else if (top.isFile()) {
      try {
        const stat = fs.statSync(topPath);
        const isWebp = top.name.toLowerCase().endsWith(".webp");
        result.totalFiles += 1;
        result.totalBytes += stat.size;
        if (!isWebp) {
          result.legacyFiles += 1;
          result.legacyBytes += stat.size;
        }
        result.files.push({
          fullPath: topPath,
          eventDir: "",
          fileName: top.name,
          size: stat.size,
          mtimeMs: stat.mtimeMs,
          isWebp,
        });
      } catch {
        // ignore
      }
    }
  }

  return result;
}

export function purgeOrphanUploadFiles(
  uploadRoot: string,
  activeResolvedPaths: Set<string>,
  nowMs = Date.now()
): { orphanFilesDeleted: number; orphanBytesFreed: number; emptyDirsRemoved: number } {
  const scan = scanUploadDirectory(uploadRoot);
  let orphanFilesDeleted = 0;
  let orphanBytesFreed = 0;
  let emptyDirsRemoved = 0;

  for (const file of scan.files) {
    const resolved = path.resolve(file.fullPath);
    const isOldEnough = nowMs - file.mtimeMs >= ORPHAN_GRACE_AGE_MS;
    if (!activeResolvedPaths.has(resolved) && isOldEnough) {
      const res = safeUnlinkPhotoFile(uploadRoot, file.fullPath);
      if (res.removed) {
        orphanFilesDeleted += 1;
        orphanBytesFreed += res.freedBytes;
      }
    }
  }

  for (const subDir of scan.subDirs) {
    if (removeDirIfEmpty(uploadRoot, subDir)) {
      emptyDirsRemoved += 1;
    }
  }

  return { orphanFilesDeleted, orphanBytesFreed, emptyDirsRemoved };
}

export function sanitizeRetentionDays(rawDays: unknown, fallbackDays: number): number {
  if (rawDays === undefined || rawDays === null || rawDays === "") {
    return fallbackDays;
  }
  const num = Number(rawDays);
  if (!Number.isFinite(num)) return fallbackDays;
  return Math.min(PHOTO_RETENTION_MAX_DAYS, Math.max(PHOTO_RETENTION_MIN_DAYS, Math.round(num)));
}
