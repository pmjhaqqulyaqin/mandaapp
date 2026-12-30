import crypto from "crypto";
import fs from "fs";
import type { IntegrityCheckResult } from "./geofence";

interface ServiceAccountCreds {
  client_email: string;
  private_key: string;
  project_id?: string;
}

let cachedAccessToken: { token: string; expiresAtMs: number; scope: string } | null = null;

export function loadGoogleServiceAccount(
  envJsonKey = "PLAY_INTEGRITY_SERVICE_ACCOUNT_JSON",
  envPathKey = "PLAY_INTEGRITY_SERVICE_ACCOUNT_PATH"
): ServiceAccountCreds | null {
  try {
    const rawJson = process.env[envJsonKey] || process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    if (rawJson && rawJson.trim().startsWith("{")) {
      const parsed = JSON.parse(rawJson);
      if (parsed?.client_email && parsed?.private_key) return parsed;
    }

    const filePath = process.env[envPathKey] || process.env.FIREBASE_SERVICE_ACCOUNT_PATH;
    if (filePath && fs.existsSync(filePath)) {
      const parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
      if (parsed?.client_email && parsed?.private_key) return parsed;
    }
  } catch {
    // Ignore malformed credentials
  }
  return null;
}

export async function mintGoogleOAuthAccessToken(
  creds: ServiceAccountCreds,
  scope: string
): Promise<string> {
  if (
    cachedAccessToken &&
    cachedAccessToken.scope === scope &&
    cachedAccessToken.expiresAtMs - Date.now() > 60_000
  ) {
    return cachedAccessToken.token;
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
  const claim = Buffer.from(
    JSON.stringify({
      iss: creds.client_email,
      scope,
      aud: "https://oauth2.googleapis.com/token",
      iat: nowSec,
      exp: nowSec + 3600,
    })
  ).toString("base64url");

  const signInput = `${header}.${claim}`;
  const signature = crypto
    .createSign("RSA-SHA256")
    .update(signInput)
    .sign(creds.private_key, "base64url");

  const assertion = `${signInput}.${signature}`;
  const resp = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });

  if (!resp.ok) {
    const errText = await resp.text().catch(() => resp.statusText);
    throw new Error(`Google OAuth gagal (${resp.status}): ${errText}`);
  }

  const data = (await resp.json()) as { access_token: string; expires_in?: number };
  cachedAccessToken = {
    token: data.access_token,
    scope,
    expiresAtMs: Date.now() + (data.expires_in || 3500) * 1000,
  };
  return data.access_token;
}

/**
 * Mendekode dan mengevaluasi Google Play Integrity Token di backend.
 * Membedakan kegagalan teknis (service account belum terpasang / Google API unreachable)
 * dari kegagalan integritas nyata (deviceIntegrity kosong / appRecognitionVerdict ditolak / requestHash tidak cocok).
 */
export async function verifyPlayIntegrityOnServer(params: {
  integrityToken?: string | null;
  expectedRequestHash?: string;
  expectedPackageName?: string;
  policy: string;
}): Promise<IntegrityCheckResult> {
  const pkgName = params.expectedPackageName || "id.sch.mandualotim.app";
  const token = String(params.integrityToken || "").trim();

  if (!token) {
    return {
      status: "unavailable_technical",
      verdictLabel: "TOKEN_TIDAK_TERSEDIA",
      packageMatches: false,
      requestHashMatches: false,
      deviceIntegrity: [],
      reason:
        "Token Play Integrity dari perangkat tidak diterima. Periksa Google Play Services atau ajukan Verifikasi Manual jika perangkat tidak mendukung GMS.",
    };
  }

  const creds = loadGoogleServiceAccount();
  if (!creds) {
    return {
      status: "unavailable_technical",
      verdictLabel: "PLAY_INTEGRITY_NOT_CONFIGURED",
      packageMatches: false,
      requestHashMatches: false,
      deviceIntegrity: [],
      reason:
        "Kredensial backend Google Play Integrity belum dikonfigurasi oleh Administrator.",
    };
  }

  try {
    const accessToken = await mintGoogleOAuthAccessToken(
      creds,
      "https://www.googleapis.com/auth/playintegrity"
    );

    const apiUrl = `https://playintegrity.googleapis.com/v1/${encodeURIComponent(pkgName)}:decodeIntegrityToken`;
    const apiRes = await fetch(apiUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ integrity_token: token }),
    });

    if (!apiRes.ok) {
      return {
        status: "unavailable_technical",
        verdictLabel: `API_HTTP_${apiRes.status}`,
        packageMatches: false,
        requestHashMatches: false,
        deviceIntegrity: [],
        reason: `Server verifikasi Google Play Integrity tidak merespons normal (${apiRes.status}).`,
      };
    }

    const body = (await apiRes.json()) as {
      tokenPayloadExternal?: {
        requestDetails?: {
          requestPackageName?: string;
          requestHash?: string;
          nonce?: string;
          timestampMillis?: string;
        };
        appIntegrity?: {
          appRecognitionVerdict?: string;
          packageName?: string;
          certificateSha256Digest?: string[];
        };
        deviceIntegrity?: {
          deviceRecognitionVerdict?: string[];
        };
      };
    };

    const payload = body?.tokenPayloadExternal;
    if (!payload) {
      return {
        status: "rejected",
        verdictLabel: "MALFORMED_INTEGRITY_PAYLOAD",
        packageMatches: false,
        requestHashMatches: false,
        deviceIntegrity: [],
        reason: "Payload token integritas tidak sah.",
      };
    }

    const reqDetails = payload.requestDetails || {};
    const appInt = payload.appIntegrity || {};
    const devList = payload.deviceIntegrity?.deviceRecognitionVerdict || [];

    const actualPkg = reqDetails.requestPackageName || appInt.packageName || "";
    const packageMatches = actualPkg === pkgName;
    const requestHashMatches = !params.expectedRequestHash
      ? true
      : reqDetails.requestHash === params.expectedRequestHash ||
        reqDetails.nonce === params.expectedRequestHash;

    if (!packageMatches || !requestHashMatches) {
      return {
        status: "rejected",
        verdictLabel: "INTEGRITY_BINDING_MISMATCH",
        packageMatches,
        requestHashMatches,
        deviceIntegrity: devList,
        appRecognitionVerdict: appInt.appRecognitionVerdict,
        reason: "Bukti integritas tidak cocok dengan aplikasi atau transaksi presensi saat ini.",
      };
    }

    const hasStrong = devList.includes("MEETS_STRONG_INTEGRITY");
    const hasDevice = devList.includes("MEETS_DEVICE_INTEGRITY");
    const hasBasic = devList.includes("MEETS_BASIC_INTEGRITY");
    const appVerdict = appInt.appRecognitionVerdict || "UNKNOWN";

    // Evaluasi kebijakan Play Integrity dari ext_attendance_settings
    if (params.policy === "require_strong") {
      if (hasStrong && appVerdict === "PLAY_RECOGNIZED") {
        return {
          status: "verified",
          verdictLabel: "MEETS_STRONG_INTEGRITY",
          packageMatches,
          requestHashMatches,
          deviceIntegrity: devList,
          appRecognitionVerdict: appVerdict,
        };
      }
      return {
        status: "rejected",
        verdictLabel: devList.join(",") || appVerdict,
        packageMatches,
        requestHashMatches,
        deviceIntegrity: devList,
        appRecognitionVerdict: appVerdict,
        reason: "Kebijakan mensyaratkan MEETS_STRONG_INTEGRITY dan aplikasi resmi Play.",
      };
    }

    if (params.policy === "require_device") {
      if (hasDevice || hasStrong) {
        if (appVerdict === "UNEVALUATED") {
          return {
            status: "rejected",
            verdictLabel: `${devList.join(",") || "NONE"}|APP_UNEVALUATED`,
            packageMatches,
            requestHashMatches,
            deviceIntegrity: devList,
            appRecognitionVerdict: appVerdict,
            reason: "Keaslian aplikasi gagal dievaluasi.",
          };
        }
        return {
          status: "verified",
          verdictLabel: devList.join(",") || "MEETS_DEVICE_INTEGRITY",
          packageMatches,
          requestHashMatches,
          deviceIntegrity: devList,
          appRecognitionVerdict: appVerdict,
        };
      }
      return {
        status: "rejected",
        verdictLabel: devList.join(",") || "DEVICE_INTEGRITY_EMPTY",
        packageMatches,
        requestHashMatches,
        deviceIntegrity: devList,
        appRecognitionVerdict: appVerdict,
        reason:
          "Perangkat tidak lolos pemeriksaan integritas Android resmi (terindikasi root/bootloader/modifikasi).",
      };
    }

    // Policy: require_basic_or_review / lenient_staging
    if (hasDevice || hasStrong) {
      return {
        status: "verified",
        verdictLabel: devList.join(","),
        packageMatches,
        requestHashMatches,
        deviceIntegrity: devList,
        appRecognitionVerdict: appVerdict,
      };
    }
    if (hasBasic) {
      return {
        status: params.policy === "lenient_staging" ? "verified" : "warning_review",
        verdictLabel: "MEETS_BASIC_INTEGRITY",
        packageMatches,
        requestHashMatches,
        deviceIntegrity: devList,
        appRecognitionVerdict: appVerdict,
        reason: "Perangkat hanya memenuhi integritas dasar; membutuhkan verifikasi tambahan.",
      };
    }

    return {
      status: "rejected",
      verdictLabel: "DEVICE_INTEGRITY_EMPTY",
      packageMatches,
      requestHashMatches,
      deviceIntegrity: devList,
      appRecognitionVerdict: appVerdict,
      reason: "Integritas perangkat tidak memenuhi syarat keamanan.",
    };
  } catch (err: any) {
    return {
      status: "unavailable_technical",
      verdictLabel: "PLAY_INTEGRITY_FETCH_ERROR",
      packageMatches: false,
      requestHashMatches: false,
      deviceIntegrity: [],
      reason: `Gagal menghubungi layanan verifikasi Google Play Integrity: ${err?.message || "Network error"}.`,
    };
  }
}
