import crypto from "crypto";

const ALGORITHM = "aes-256-gcm";
const PREFIX = "v1:";

function getEncryptionKey(): Buffer {
  const secret =
    process.env.BETTER_AUTH_SECRET ||
    process.env.DATABASE_URL ||
    "mandaapp-registration-fallback-key";
  return crypto.createHash("sha256").update(secret, "utf8").digest();
}

/**
 * Encrypts a short-lived credential password with AES-256-GCM while awaiting admin approval.
 * Must be wiped (set to NULL in DB) immediately once the approval email is sent or registration is rejected.
 */
export function encryptPendingSecret(plaintext: string): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${PREFIX}${iv.toString("base64")}:${tag.toString("base64")}:${encrypted.toString("base64")}`;
}

export function decryptPendingSecret(payload: string | null | undefined): string | null {
  if (!payload || !payload.startsWith(PREFIX)) return null;
  try {
    const body = payload.slice(PREFIX.length);
    const parts = body.split(":");
    if (parts.length !== 3) return null;
    const [ivB64, tagB64, dataB64] = parts;
    const iv = Buffer.from(ivB64, "base64");
    const tag = Buffer.from(tagB64, "base64");
    const encrypted = Buffer.from(dataB64, "base64");
    const key = getEncryptionKey();
    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
    return decrypted.toString("utf8");
  } catch {
    return null;
  }
}
