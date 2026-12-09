import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { admin } from "better-auth/plugins";
import { db } from "../../db";
import { user, session, account, verification } from "../../db/schema";
import {
  ac,
  adminRole,
  kepalaMadrasahRole,
  wakilKepalaRole,
  kepalaUnitRole,
  waliKelasRole,
  pembinaEkstraRole,
  guruRole,
  guruBKRole,
  guruWaliRole,
  kepalaTURole,
  pegawaiTURole,
  operatorRole,
  orangTuaRole,
} from "./permissions";
import logger from "../../lib/logger";

if (!process.env.BETTER_AUTH_SECRET) {
  logger.error("[AUTH] BETTER_AUTH_SECRET is not set! Authentication will fail.");
} else {
  logger.info("[AUTH] BETTER_AUTH_SECRET is configured.");
}

if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
  logger.error("[AUTH] Google OAuth credentials (ID or SECRET) are missing!");
} else {
  logger.info("[AUTH] Google OAuth credentials are configured.");
}

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user,
      session,
      account,
      verification,
    },
  }),
  emailAndPassword: {
    enabled: true,
  },
  baseURL: (() => {
    const defaultBaseUrl =
      process.env.NODE_ENV === "production"
        ? (process.env.APP_URL || "https://app.mandualotim.sch.id")
        : "http://localhost:3001";
    const rawUrl = process.env.BETTER_AUTH_URL || defaultBaseUrl;
    // baseURL must include the /api/auth path
    const base = rawUrl.replace(/\/+$/, "").replace(/\/api\/auth$/, "");
    const finalUrl = base + "/api/auth";
    console.log(`[AUTH CONFIG] Final baseURL: ${finalUrl}`);
    return finalUrl;
  })(),

  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID || "not-configured",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || "not-configured",
      prompt: "select_account",
    },
  },
  onAPIError: {
    errorURL:
      (
        process.env.APP_URL ||
        process.env.FRONTEND_URL ||
        (process.env.NODE_ENV === "production"
          ? "https://app.mandualotim.sch.id"
          : "http://localhost:5173")
      ).replace(/\/+$/, "") + "/login",
  },
  trustedOrigins: Array.from(
    new Set(
      [
        "https://mandualotim.sch.id",
        "https://app.mandualotim.sch.id",
        ...(process.env.NODE_ENV !== "production"
          ? [
              "http://mandualotim.sch.id",
              "http://app.mandualotim.sch.id",
              "http://localhost:5173",
              "http://localhost:5174",
            ]
          : []),
        (process.env.FRONTEND_URL || "").replace(/\/+$/, ""),
        (process.env.APP_URL || "").replace(/\/+$/, ""),
        (process.env.BETTER_AUTH_URL || "").replace(/\/+$/, "").replace(/\/api\/auth$/, ""),
      ].filter(Boolean)
    )
  ),
  user: {
    additionalFields: {
      role: {
        type: "string",
        required: false,
        defaultValue: "",
      },
      approvalStatus: {
        type: "string",
        required: false,
        defaultValue: "pending",
      },
    },
  },
  databaseHooks: {
    user: {
      create: {
        before: async (newUser: any) => {
          const rawRole = typeof newUser.role === "string" ? newUser.role.trim() : "";
          const isUnassignedOAuth = !rawRole || rawRole === "student" || rawRole === "user";
          return {
            data: {
              ...newUser,
              role: isUnassignedOAuth ? "" : rawRole,
              approvalStatus: isUnassignedOAuth
                ? "pending"
                : (newUser.approvalStatus || "approved"),
            },
          };
        },
      },
    },
  },
  plugins: [
    admin({
      ac,
      roles: {
        admin: adminRole,
        kepala_madrasah: kepalaMadrasahRole,
        wakil_kepala: wakilKepalaRole,
        kepala_unit: kepalaUnitRole,
        wali_kelas: waliKelasRole,
        pembina_ekstra: pembinaEkstraRole,
        guru: guruRole,
        guru_bk: guruBKRole,
        guru_wali: guruWaliRole,
        kepala_tu: kepalaTURole,
        pegawai_tu: pegawaiTURole,
        operator: operatorRole,
        orang_tua: orangTuaRole,
      },
      defaultRole: "",
      adminRoles: ["admin"],
      defaultBanReason: "Pelanggaran aturan",
      bannedUserMessage:
        "Akun Anda telah diblokir. Silakan hubungi administrator jika Anda merasa ini adalah kesalahan.",
    }),
  ],
  session: {
    expiresIn: 60 * 60 * 24 * 30, // 30 days in seconds
    updateAge: 60 * 60 * 24, // Refresh session token every 1 day
    cookieCache: {
      enabled: true,
      maxAge: 60 * 5, // Cache cookie for 5 minutes to reduce DB lookups
    },
  },
  advanced: {
    useSecureCookies: true,
    crossDomain: true, // Crucial for cross-domain cookie handling
    defaultCookieAttributes: {
      sameSite: "None",
      secure: true,
      httpOnly: true,
      maxAge: 60 * 60 * 24 * 30, // 30 days - persist cookie across browser restarts
    }
  }
});

// Create Express handler for better-auth (initialized once)
import { toNodeHandler } from "better-auth/node";
export const authHandler = toNodeHandler(auth);
