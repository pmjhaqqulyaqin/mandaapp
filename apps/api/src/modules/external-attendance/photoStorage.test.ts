import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import {
  compressAttendancePhotoToWebp,
  isInsideUploadRoot,
  purgeOrphanUploadFiles,
  removeEventUploadDirRecursive,
  sanitizeRetentionDays,
  scanUploadDirectory,
} from "./photoStorage";

async function runPhotoStorageTests() {
  // 1. Retention day clamping (7 .. 730)
  assert.equal(sanitizeRetentionDays(1, 180), 7);
  assert.equal(sanitizeRetentionDays(7, 180), 7);
  assert.equal(sanitizeRetentionDays(30, 180), 30);
  assert.equal(sanitizeRetentionDays(1000, 180), 730);
  assert.equal(sanitizeRetentionDays(undefined, 180), 180);
  assert.equal(sanitizeRetentionDays("invalid", 90), 90);

  // 2. WebP compression downscales & reduces byte footprint significantly
  const rawLargeJpeg = await sharp({
    create: {
      width: 1200,
      height: 1600,
      channels: 3,
      background: { r: 22, g: 128, b: 84 },
    },
  })
    .jpeg({ quality: 92 })
    .toBuffer();

  const selfieWebp = await compressAttendancePhotoToWebp(rawLargeJpeg, "gps_selfie");
  assert.equal(selfieWebp.mimeType, "image/webp");
  assert.equal(selfieWebp.extension, "webp");
  const selfieMeta = await sharp(selfieWebp.buffer).metadata();
  assert.equal(selfieMeta.format, "webp");
  assert.ok((selfieMeta.width || 0) <= 640 && (selfieMeta.height || 0) <= 640);
  assert.ok(selfieWebp.buffer.length < rawLargeJpeg.length, "Expected WebP selfie smaller than source");

  const manualWebp = await compressAttendancePhotoToWebp(rawLargeJpeg, "manual_evidence");
  assert.equal(manualWebp.mimeType, "image/webp");
  const manualMeta = await sharp(manualWebp.buffer).metadata();
  assert.equal(manualMeta.format, "webp");
  assert.ok((manualMeta.width || 0) <= 720 && (manualMeta.height || 0) <= 720);

  // 3. Path traversal safety guard
  const fakeRoot = path.join(os.tmpdir(), "mandaapp-photo-root");
  assert.equal(isInsideUploadRoot(fakeRoot, path.join(fakeRoot, "ev1", "a.webp")), true);
  assert.equal(isInsideUploadRoot(fakeRoot, fakeRoot), false);
  assert.equal(isInsideUploadRoot(fakeRoot, path.join(fakeRoot, "..", "etc", "passwd")), false);

  // 4. Directory scan, orphan grace window, empty folder removal & event recursive purge
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "ext-photo-storage-"));
  try {
    const ev1Dir = path.join(tmpRoot, "event-1");
    const emptyDir = path.join(tmpRoot, "event-empty");
    fs.mkdirSync(ev1Dir, { recursive: true });
    fs.mkdirSync(emptyDir, { recursive: true });

    const activeWebpPath = path.join(ev1Dir, "active.webp");
    const legacyJpgPath = path.join(ev1Dir, "legacy.jpg");
    const orphanOldPath = path.join(ev1Dir, "orphan-old.jpg");
    const orphanFreshPath = path.join(ev1Dir, "orphan-fresh.webp");

    fs.writeFileSync(activeWebpPath, selfieWebp.buffer);
    fs.writeFileSync(legacyJpgPath, rawLargeJpeg);
    fs.writeFileSync(orphanOldPath, Buffer.from("old-orphan-bytes"));
    fs.writeFileSync(orphanFreshPath, Buffer.from("fresh-orphan-bytes"));

    const nowMs = Date.now();
    const tenMinutesAgo = new Date(nowMs - 10 * 60_000);
    fs.utimesSync(orphanOldPath, tenMinutesAgo, tenMinutesAgo);

    const scan = scanUploadDirectory(tmpRoot);
    assert.equal(scan.totalFiles, 4);
    assert.equal(scan.legacyFiles, 2); // legacy.jpg + orphan-old.jpg
    assert.equal(scan.subDirs.length, 2);

    const activeSet = new Set([path.resolve(activeWebpPath), path.resolve(legacyJpgPath)]);
    const orphanResult = purgeOrphanUploadFiles(tmpRoot, activeSet, nowMs);
    assert.equal(orphanResult.orphanFilesDeleted, 1);
    assert.equal(orphanResult.emptyDirsRemoved, 1); // event-empty removed
    assert.equal(fs.existsSync(orphanOldPath), false);
    assert.equal(fs.existsSync(orphanFreshPath), true); // protected by 5-minute grace window
    assert.equal(fs.existsSync(emptyDir), false);

    const evCleanup = removeEventUploadDirRecursive(tmpRoot, "event-1");
    assert.equal(evCleanup.removedDir, true);
    assert.equal(evCleanup.removedFiles, 3); // active.webp, legacy.jpg, orphan-fresh.webp
    assert.equal(fs.existsSync(ev1Dir), false);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }

  console.log("ALL_PHOTO_STORAGE_UNIT_TESTS_PASSED");
}

runPhotoStorageTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
