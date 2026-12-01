import { Router, Request, Response } from "express";
import crypto from "crypto";
import { and, eq, gt } from "drizzle-orm";
import { fromNodeHeaders } from "better-auth/node";
import { auth } from "./index";
import { db } from "../../db";
import { verification } from "../../db/schema";
import logger from "../../lib/logger";

const NATIVE_SCHEME = "id.sch.mandualotim.app";
const NATIVE_CALLBACK_HOST = "auth-callback";
const NATIVE_CODE_PREFIX = "native_oauth:";

function getAppOrigin(): string {
  const fallback =
    process.env.NODE_ENV === "production"
      ? "https://app.mandualotim.sch.id"
      : "http://localhost:3001";
  return (process.env.APP_URL || process.env.BETTER_AUTH_URL || fallback)
    .replace(/\/+$/, "")
    .replace(/\/api\/auth$/, "");
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function sendDeepLinkHtml(res: Response, deepLinkUrl: string, title: string, message: string) {
  const nonce = crypto.randomBytes(16).toString("base64");
  const safeUrlAttr = escapeHtmlAttr(deepLinkUrl);
  const jsonUrl = JSON.stringify(deepLinkUrl);

  res.setHeader(
    "Content-Security-Policy",
    `default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}'; frame-ancestors 'none'`
  );
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  res.setHeader("Content-Type", "text/html; charset=utf-8");

  return res.status(200).send(`<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="refresh" content="0;url=${safeUrlAttr}" />
  <title>${escapeHtmlAttr(title)}</title>
  <style>
    body {
      margin: 0;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: #0a241d;
      color: #f8fafc;
    }
    .card {
      width: 100%;
      max-width: 380px;
      background: #112d24;
      border: 1px solid rgba(74, 222, 128, 0.25);
      border-radius: 20px;
      padding: 28px 22px;
      text-align: center;
      box-shadow: 0 20px 45px rgba(0, 0, 0, 0.35);
    }
    h1 { font-size: 18px; margin: 0 0 10px; }
    p { font-size: 14px; line-height: 1.5; color: #cbd5e1; margin: 0 0 20px; }
    a.btn {
      display: inline-block;
      width: 100%;
      box-sizing: border-box;
      padding: 13px 18px;
      border-radius: 12px;
      background: #16a34a;
      color: #ffffff;
      text-decoration: none;
      font-weight: 700;
      font-size: 15px;
    }
  </style>
</head>
<body>
  <main class="card">
    <h1>${escapeHtmlAttr(title)}</h1>
    <p>${escapeHtmlAttr(message)}</p>
    <a class="btn" href="${safeUrlAttr}">Kembali ke MANDALOTIM App</a>
  </main>
  <script nonce="${nonce}">
    window.location.replace(${jsonUrl});
  </script>
</body>
</html>`);
}

function parseSessionCookies(cookieHeader: string | undefined): Array<{ name: string; value: string }> {
  if (!cookieHeader) return [];
  const results: Array<{ name: string; value: string }> = [];
  for (const part of cookieHeader.split(";")) {
    const eqIdx = part.indexOf("=");
    if (eqIdx <= 0) continue;
    const name = part.slice(0, eqIdx).trim();
    const value = part.slice(eqIdx + 1).trim();
    if (
      name.startsWith("__Secure-better-auth.session") ||
      name.startsWith("better-auth.session") ||
      name.startsWith("__Secure-better-auth.dont_remember") ||
      name.startsWith("better-auth.dont_remember")
    ) {
      results.push({ name, value });
    }
  }
  return results;
}

const router = Router();

// 1. Entry point opened in Chrome Custom Tabs from Capacitor native APK
router.get("/google", async (req: Request, res: Response) => {
  try {
    const appOrigin = getAppOrigin();
    const headers = fromNodeHeaders(req.headers);
    headers.set("origin", appOrigin);

    const response = await auth.api.signInSocial({
      body: {
        provider: "google",
        callbackURL: `${appOrigin}/api/native-auth/callback`,
        errorCallbackURL: `${appOrigin}/api/native-auth/callback?error=oauth_failed`,
        disableRedirect: true,
      },
      headers,
      asResponse: true,
    });

    const getSetCookie = (response.headers as Headers & { getSetCookie?: () => string[] }).getSetCookie;
    const setCookies = typeof getSetCookie === "function" ? getSetCookie.call(response.headers) : [];
    if (setCookies.length > 0) {
      res.setHeader("Set-Cookie", setCookies);
    }

    const payload = (await response.json().catch(() => ({}))) as { url?: string };
    if (!response.ok || !payload?.url) {
      logger.error({ status: response.status, payload }, "[NATIVE AUTH] Failed to initialize Google OAuth");
      return sendDeepLinkHtml(
        res,
        `${NATIVE_SCHEME}://${NATIVE_CALLBACK_HOST}?error=oauth_start_failed`,
        "Login Google Gagal",
        "Tidak dapat memulai autentikasi Google. Ketuk tombol di bawah untuk kembali ke aplikasi."
      );
    }

    return res.redirect(302, payload.url);
  } catch (err) {
    logger.error({ err }, "[NATIVE AUTH] Google start error");
    return sendDeepLinkHtml(
      res,
      `${NATIVE_SCHEME}://${NATIVE_CALLBACK_HOST}?error=oauth_start_failed`,
      "Login Google Gagal",
      "Terjadi kendala saat menghubungkan ke Google. Ketuk tombol di bawah untuk kembali."
    );
  }
});

// 2. OAuth completion callback inside Chrome Custom Tabs — issues 1-time exchange code & returns to app
router.get("/callback", async (req: Request, res: Response) => {
  const errParam = typeof req.query.error === "string" ? req.query.error : "";
  if (errParam) {
    return sendDeepLinkHtml(
      res,
      `${NATIVE_SCHEME}://${NATIVE_CALLBACK_HOST}?error=${encodeURIComponent(errParam)}`,
      "Autentikasi Dibatalkan",
      "Proses login Google dibatalkan atau gagal. Ketuk tombol di bawah untuk kembali ke MANDALOTIM App."
    );
  }

  try {
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });

    if (!session?.user) {
      return sendDeepLinkHtml(
        res,
        `${NATIVE_SCHEME}://${NATIVE_CALLBACK_HOST}?error=state_not_found`,
        "Sesi Tidak Ditemukan",
        "Autentikasi Google belum menghasilkan sesi aktif. Silakan coba lagi di aplikasi."
      );
    }

    const sessionCookies = parseSessionCookies(req.headers.cookie);
    if (sessionCookies.length === 0) {
      return sendDeepLinkHtml(
        res,
        `${NATIVE_SCHEME}://${NATIVE_CALLBACK_HOST}?error=session_cookie_missing`,
        "Sesi Tidak Lengkap",
        "Cookie sesi tidak ditemukan. Silakan ulangi login Google dari MANDALOTIM App."
      );
    }

    const code = crypto.randomBytes(32).toString("hex");
    await db.insert(verification).values({
      id: crypto.randomUUID(),
      identifier: `${NATIVE_CODE_PREFIX}${code}`,
      value: JSON.stringify({ cookies: sessionCookies, userId: session.user.id }),
      expiresAt: new Date(Date.now() + 90_000),
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const deepLink = `${NATIVE_SCHEME}://${NATIVE_CALLBACK_HOST}?code=${encodeURIComponent(code)}`;
    return sendDeepLinkHtml(
      res,
      deepLink,
      "Login Google Berhasil",
      "Mengalihkan Anda kembali ke MANDALOTIM App..."
    );
  } catch (err) {
    logger.error({ err }, "[NATIVE AUTH] Callback error");
    return sendDeepLinkHtml(
      res,
      `${NATIVE_SCHEME}://${NATIVE_CALLBACK_HOST}?error=oauth_callback_failed`,
      "Terjadi Kesalahan",
      "Gagal menyelesaikan login Google. Ketuk tombol di bawah untuk kembali."
    );
  }
});

// 3. Called inside Capacitor WebView with credentials: 'include' to bind session cookie into WebView
router.post("/exchange", async (req: Request, res: Response) => {
  try {
    const rawCode = typeof req.body?.code === "string" ? req.body.code.trim() : "";
    if (!/^[a-f0-9]{64}$/.test(rawCode)) {
      return res.status(400).json({ error: "Kode login tidak valid." });
    }

    const deleted = await db
      .delete(verification)
      .where(
        and(
          eq(verification.identifier, `${NATIVE_CODE_PREFIX}${rawCode}`),
          gt(verification.expiresAt, new Date())
        )
      )
      .returning();

    if (!deleted || deleted.length === 0) {
      return res.status(401).json({ error: "Kode login sudah kedaluwarsa atau sudah digunakan." });
    }

    const payload = JSON.parse(deleted[0].value) as {
      cookies?: Array<{ name: string; value: string }>;
    };
    const cookies = payload?.cookies || [];
    if (cookies.length === 0) {
      return res.status(401).json({ error: "Data sesi tidak valid." });
    }

    const isProd = process.env.NODE_ENV === "production";
    for (const c of cookies) {
      res.cookie(c.name, c.value, {
        httpOnly: true,
        secure: isProd,
        sameSite: isProd ? "none" : "lax",
        path: "/",
        maxAge: 30 * 24 * 60 * 60 * 1000,
        encode: (v: string) => v,
      });
    }

    return res.json({ ok: true });
  } catch (err) {
    logger.error({ err }, "[NATIVE AUTH] Exchange error");
    return res.status(500).json({ error: "Gagal menukar sesi login." });
  }
});

export const nativeAuthRoutes = router;
