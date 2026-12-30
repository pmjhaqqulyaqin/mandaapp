import crypto from "crypto";

export interface KeyAttestationSummary {
  securityLevel: "strongbox" | "trusted_environment" | "software" | "unknown";
  attestationVerified: boolean;
  challengeMatched: boolean;
  chainLength: number;
  subjectSummary?: string;
}

/**
 * Menormalkan Public Key X.509 SPKI menjadi format PEM standar.
 */
export function normalizePublicKeyPem(input: string): string {
  const trimmed = String(input || "").trim();
  if (trimmed.includes("BEGIN PUBLIC KEY")) {
    return trimmed.replace(/\r\n/g, "\n");
  }
  const cleanB64 = trimmed.replace(/\s+/g, "");
  const wrapped = cleanB64.match(/.{1,64}/g)?.join("\n") || cleanB64;
  return `-----BEGIN PUBLIC KEY-----\n${wrapped}\n-----END PUBLIC KEY-----`;
}

/**
 * Menghitung Device Key ID stabil (SHA-256 SPKI DER bytes) untuk identifikasi perangkat non-IMEI.
 */
export function computeDeviceKeyId(publicKeyPemOrB64: string): string {
  const pem = normalizePublicKeyPem(publicKeyPemOrB64);
  const keyObj = crypto.createPublicKey(pem);
  const der = keyObj.export({ type: "spki", format: "der" });
  return crypto.createHash("sha256").update(der).digest("hex");
}

export function maskDeviceKeyId(deviceKeyId?: string | null): string {
  const clean = String(deviceKeyId || "").trim().toUpperCase();
  if (!clean || clean.length < 10) return clean ? `DEV-${clean}` : "-";
  return `DEV-${clean.slice(0, 4)}••${clean.slice(-4)}`;
}

export function canonicalDeviceRegisterPayload(params: {
  userId: string;
  challengeId: string;
  nonce: string;
  deviceKeyId: string;
}): string {
  return `REGISTER|${params.userId}|${params.challengeId}|${params.nonce}|${params.deviceKeyId}`;
}

export function canonicalLocationCheckPayload(params: {
  userId: string;
  eventId: string;
  challengeId: string;
  nonce: string;
  deviceKeyId: string;
  lat: number;
  lng: number;
  accuracy: number;
  locationCapturedAtMs: number;
  isMock: boolean;
}): string {
  return [
    "LOCCHECK",
    params.userId,
    params.eventId,
    params.challengeId,
    params.nonce,
    params.deviceKeyId,
    params.lat.toFixed(7),
    params.lng.toFixed(7),
    params.accuracy.toFixed(2),
    String(params.locationCapturedAtMs),
    params.isMock ? "1" : "0",
  ].join("|");
}

export function canonicalAttendanceSubmitPayload(params: {
  userId: string;
  eventId: string;
  challengeId: string;
  nonce: string;
  idempotencyKey: string;
  deviceKeyId: string;
  lat: number;
  lng: number;
  accuracy: number;
  locationCapturedAtMs: number;
  isMock: boolean;
  photoHash: string;
}): string {
  return [
    "SUBMIT",
    params.userId,
    params.eventId,
    params.challengeId,
    params.nonce,
    params.idempotencyKey,
    params.deviceKeyId,
    params.lat.toFixed(7),
    params.lng.toFixed(7),
    params.accuracy.toFixed(2),
    String(params.locationCapturedAtMs),
    params.isMock ? "1" : "0",
    params.photoHash.toLowerCase(),
  ].join("|");
}

export function computeIntegrityRequestHash(canonicalPayload: string): string {
  return crypto.createHash("sha256").update(canonicalPayload, "utf8").digest("base64url");
}

/**
 * Memverifikasi tanda tangan SHA256withECDSA dari Android Keystore menggunakan Node built-in crypto.
 * Mendukung DER/ASN.1 (standar Java/Android Signature) maupun IEEE P1363 raw r||s 64 bytes.
 */
export function verifyEcdsaSha256Signature(
  publicKeyPemOrB64: string,
  canonicalMessage: string,
  signatureBase64: string
): boolean {
  try {
    if (!publicKeyPemOrB64 || !canonicalMessage || !signatureBase64) return false;
    const pem = normalizePublicKeyPem(publicKeyPemOrB64);
    const sigBuf = Buffer.from(signatureBase64.replace(/\s+/g, ""), "base64");
    if (sigBuf.length === 0) return false;

    const okDer = crypto.verify("sha256", Buffer.from(canonicalMessage, "utf8"), pem, sigBuf);
    if (okDer) return true;

    if (sigBuf.length === 64) {
      const okP1363 = crypto.verify(
        "sha256",
        Buffer.from(canonicalMessage, "utf8"),
        { key: pem, dsaEncoding: "ieee-p1363" },
        sigBuf
      );
      if (okP1363) return true;
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Menginspeksi rantai sertifikat Android Key Attestation (OID 1.3.6.1.4.1.11129.2.1.17)
 * untuk membaca attestationSecurityLevel (Software / TEE / StrongBox) dan mencocokkan challenge nonce.
 */
export function inspectKeyAttestationChain(
  chainBase64: string[] | undefined | null,
  expectedChallengeNonce?: string
): KeyAttestationSummary {
  if (!Array.isArray(chainBase64) || chainBase64.length === 0) {
    return {
      securityLevel: "unknown",
      attestationVerified: false,
      challengeMatched: false,
      chainLength: 0,
    };
  }

  try {
    const certs = chainBase64.map((b64) => {
      const der = Buffer.from(String(b64).replace(/\s+/g, ""), "base64");
      return new crypto.X509Certificate(der);
    });

    const leaf = certs[0];
    // Verifikasi rantai tanda tangan antar-sertifikat berurutan (leaf -> intermediate -> root)
    let signatureChainValid = certs.length >= 2;
    for (let i = 0; i < certs.length - 1; i++) {
      if (!certs[i].verify(certs[i + 1].publicKey)) {
        signatureChainValid = false;
        break;
      }
    }

    // Android Key Attestation extension OID 1.3.6.1.4.1.11129.2.1.17
    const rawBuf = Buffer.from(leaf.raw);
    const challengeFound = expectedChallengeNonce
      ? rawBuf.includes(Buffer.from(expectedChallengeNonce, "utf8"))
      : false;

    // Deteksi OID Android Key Attestation pada bytes X.509 DER (06 0A 2B 06 01 04 01 D6 79 02 01 11)
    const androidAttestationOidBytes = Buffer.from("060a2b06010401d679020111", "hex");
    const oidPos = rawBuf.indexOf(androidAttestationOidBytes);

    let securityLevel: KeyAttestationSummary["securityLevel"] = "unknown";
    if (oidPos !== -1) {
      // Di dalam KeyDescription SEQUENCE: attestationVersion (INTEGER), attestationSecurityLevel (ENUMERATED 0=Software, 1=TEE, 2=StrongBox)
      const slice = rawBuf.subarray(oidPos, Math.min(rawBuf.length, oidPos + 64));
      // Cari pola ENUMERATED length 1 byte (0x0A 0x01 <val>)
      let foundEnumCount = 0;
      for (let i = 0; i < slice.length - 3; i++) {
        if (slice[i] === 0x0a && slice[i + 1] === 0x01) {
          foundEnumCount++;
          if (foundEnumCount === 1) {
            const val = slice[i + 2];
            if (val === 2) securityLevel = "strongbox";
            else if (val === 1) securityLevel = "trusted_environment";
            else if (val === 0) securityLevel = "software";
            break;
          }
        }
      }
    }

    return {
      securityLevel,
      attestationVerified: signatureChainValid && oidPos !== -1,
      challengeMatched: challengeFound,
      chainLength: certs.length,
      subjectSummary: leaf.subject,
    };
  } catch {
    return {
      securityLevel: "unknown",
      attestationVerified: false,
      challengeMatched: false,
      chainLength: chainBase64.length,
    };
  }
}
