import fs from "fs";
import path from "path";
import { eq } from "drizzle-orm";
import { db } from "../../db";
import { academicYears } from "../../db/schema";
import { decryptPendingSecret, encryptPendingSecret } from "../../lib/crypto";

export const PRIVATE_KBK_UPLOAD_DIR = path.resolve(process.cwd(), "private_uploads", "kbk");

export function ensurePrivateUploadDir() {
  if (!fs.existsSync(PRIVATE_KBK_UPLOAD_DIR)) {
    fs.mkdirSync(PRIVATE_KBK_UPLOAD_DIR, { recursive: true });
  }
}

/**
 * Current date in WITA (Asia/Makassar, UTC+8) formatted as YYYY-MM-DD.
 */
export function todayWitaStr(date: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Makassar",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/**
 * Current time in WITA formatted as HH:mm.
 */
export function nowWitaTimeStr(date: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Makassar",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

/**
 * Day of week in WITA (0=Minggu, 1=Senin..6=Sabtu) matching teachingSubjects convention.
 */
export function witaDayOfWeek(date: Date = new Date()): number {
  const [y, m, d] = todayWitaStr(date).split("-").map(Number);
  return new Date(y, m - 1, d).getDay();
}

/**
 * Difference in calendar days between targetDate ("YYYY-MM-DD") and baseDate ("YYYY-MM-DD").
 */
export function diffDaysDate(targetDate: string, baseDate: string): number {
  const [y1, m1, d1] = targetDate.split("-").map(Number);
  const [y2, m2, d2] = baseDate.split("-").map(Number);
  if (!y1 || !y2) return 0;
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.floor((t2 - t1) / (24 * 60 * 60 * 1000));
}

export async function getActiveAcademicYearId(): Promise<string | null> {
  const [ay] = await db
    .select({ id: academicYears.id })
    .from(academicYears)
    .where(eq(academicYears.isActive, true))
    .limit(1);
  return ay?.id || null;
}

/**
 * Encrypt sensitive counseling / home visit / case-conference text using AES-256-GCM.
 */
export function encryptBkText(plaintext: string): string {
  const raw = (plaintext || "").trim();
  if (!raw) return "";
  if (raw.startsWith("v1:")) return raw;
  return encryptPendingSecret(raw);
}

/**
 * Decrypt sensitive text gracefully (handles legacy pre-encryption plaintext rows safely).
 */
export function decryptBkText(payload: string | null | undefined): string {
  if (!payload) return "";
  if (!payload.startsWith("v1:")) return payload;
  const dec = decryptPendingSecret(payload);
  return dec ?? "[Gagal mendekripsi catatan terproteksi]";
}
