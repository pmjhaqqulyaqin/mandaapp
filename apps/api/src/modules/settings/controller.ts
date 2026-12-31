import { Request, Response } from "express";
import { SettingsService } from "./service";
import { invalidateCache } from "../../middlewares/cache";
import { AcademicPeriodError, AcademicPeriodService, PERIOD_MANAGER_ROLES } from "../academic-periods/service";
import { resolveAllowedMenusForUser } from "../users/controller";
import fs from "fs";
import path from "path";

const PUBLIC_SETTING_KEYS = new Set([
  "school_name",
  "school_subtitle",
  "address",
  "postal_code",
  "district_city",
  "province",
  "phone",
  "email",
  "npsn",
  "nsm",
  "accreditation",
  "year_established",
  "logo_url",
  "favicon_url",
  "facebook_url",
  "instagram_url",
  "twitter_url",
  "youtube_url",
  "tiktok_url",
  "whatsapp_number",
  "admin_registration_wa",
  "telegram_url",
  "latitude",
  "longitude",
  "map_embed_url",
  "related_websites",
  "site_description",
  "meta_keywords",
  "footer_credit_text",
  "primary_color",
  "items_per_page",
  "maintenance_mode",
  "maintenance_title",
  "maintenance_message",
  "maintenance_estimate",
  "maintenance_contact_text",
  "maintenance_contact_url",
  "allow_guest_contact",
  "hero_animation_enabled",
  "hero_slider_duration",
  "hero_image_1",
  "hero_image_2",
  "hero_image_3",
  "hero_image_4",
  "hero_background_url",
  "mobile_update_enabled",
  "mobile_latest_version_code",
  "mobile_latest_version_name",
  "mobile_min_supported_version_code",
  "mobile_update_title",
  "mobile_update_message",
  "mobile_update_changelog",
  "mobile_playstore_url",
]);

export class SettingsController {
  /**
   * GET /api/settings/serve-favicon
   * Serves the favicon/logo as an actual image file (not JSON).
   * Google crawler reads this to display the favicon in search results.
   * Priority: favicon_url → logo_url → 404
   */
  static async serveFavicon(req: Request, res: Response) {
    try {
      const allSettings = await SettingsService.getAll();
      const settingsMap: Record<string, string> = {};
      allSettings.forEach((s: any) => {
        if (s.value) settingsMap[s.key] = s.value;
      });

      const dataUri = settingsMap['favicon_url'] || settingsMap['logo_url'];

      if (!dataUri || !dataUri.startsWith('data:')) {
        return res.status(404).send('No favicon configured');
      }

      // Parse data URI: data:image/png;base64,iVBOR...
      const match = dataUri.match(/^data:(image\/[^;]+);base64,(.+)$/);
      if (!match) {
        return res.status(404).send('Invalid favicon data');
      }

      const mimeType = match[1];
      const base64Data = match[2];
      const buffer = Buffer.from(base64Data, 'base64');

      // Set headers for browser & crawler caching (24 hours)
      res.setHeader('Content-Type', mimeType);
      res.setHeader('Content-Length', buffer.length);
      res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=86400');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send(buffer);
    } catch (error: any) {
      console.error("Serve favicon error:", error);
      res.status(500).send('Failed to serve favicon');
    }
  }

  static async getPublic(req: Request, res: Response) {
    try {
      const settings = await SettingsService.getAll();
      const publicSettings = settings.filter((s: any) => PUBLIC_SETTING_KEYS.has(s.key));
      res.json(publicSettings);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch public settings" });
    }
  }

  static async getAll(req: Request, res: Response) {
    try {
      const settings = await SettingsService.getAll();
      res.json(settings);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch settings" });
    }
  }

  static async getByGroup(req: Request, res: Response) {
    try {
      const settings = await SettingsService.getByGroup(req.params.group);
      res.json(settings);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch settings" });
    }
  }

  static async bulkUpdate(req: Request, res: Response) {
    try {
      const { settings } = req.body;
      if (!Array.isArray(settings)) {
        return res.status(400).json({ error: "Settings must be an array" });
      }

      const periodKeys = new Set(["active_academic_year", "active_semester"]);
      const periodItems = settings.filter((s: any) => periodKeys.has(s?.key));
      const regularItems = settings.filter((s: any) => !periodKeys.has(s?.key));

      const authUser = req.authUser;
      const userRole = authUser?.role || "";
      const allowedMenus =
        authUser && userRole !== "admin"
          ? (await resolveAllowedMenusForUser(authUser.id, userRole)).allowedMenus
          : null;

      if (regularItems.length > 0 && userRole !== "admin" && !allowedMenus?.includes("settings")) {
        return res.status(403).json({ error: "Anda tidak memiliki hak akses untuk mengubah pengaturan situs." });
      }

      const results = regularItems.length > 0 ? await SettingsService.bulkUpsert(regularItems) : [];

      if (periodItems.length > 0) {
        const canManagePeriod =
          userRole === "admin" ||
          PERIOD_MANAGER_ROLES.includes(userRole) ||
          Boolean(allowedMenus?.includes("academic-periods"));
        if (!canManagePeriod) {
          return res.status(403).json({ error: "Anda tidak berwenang mengubah periode akademik aktif." });
        }
        const currentActive = await AcademicPeriodService.getActivePeriod();
        const ayVal = periodItems.find((i: any) => i.key === "active_academic_year")?.value ?? currentActive.tahunAjaran;
        const semVal = periodItems.find((i: any) => i.key === "active_semester")?.value ?? currentActive.semesterLabel;
        await AcademicPeriodService.trySyncFromSettingsPayload(ayVal, semVal);
      }

      invalidateCache('settings');
      res.json(results);
    } catch (error: any) {
      console.error("Settings update error:", error);
      const status = error instanceof AcademicPeriodError ? error.statusCode : 500;
      res.status(status).json({ error: error?.message || "Failed to update settings", details: error?.message || String(error) });
    }
  }

  static async uploadLogo(req: Request, res: Response) {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      // Read file and convert to Base64
      const filePath = req.file.path;
      const fileBuffer = fs.readFileSync(filePath);
      const base64Data = fileBuffer.toString("base64");
      const mimeType = req.file.mimetype;
      const dataUri = `data:${mimeType};base64,${base64Data}`;

      // Save the Base64 data to settings
      await SettingsService.upsert("logo_url", dataUri, "logo");
      invalidateCache('settings');

      // Cleanup: delete the temporary file
      try {
        fs.unlinkSync(filePath);
      } catch (err) {
        console.error("Failed to delete temporary logo file:", err);
      }

      res.json({ url: dataUri });
    } catch (error: any) {
      console.error("Logo upload error:", error);
      res.status(500).json({ error: "Failed to upload logo", details: error?.message || String(error) });
    }
  }

  static async uploadFavicon(req: Request, res: Response) {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      // Read file and convert to Base64
      const filePath = req.file.path;
      const fileBuffer = fs.readFileSync(filePath);
      const base64Data = fileBuffer.toString("base64");
      const mimeType = req.file.mimetype;
      const dataUri = `data:${mimeType};base64,${base64Data}`;

      // Save the Base64 data to settings
      await SettingsService.upsert("favicon_url", dataUri, "system");
      invalidateCache('settings');

      // Cleanup: delete the temporary file
      try {
        fs.unlinkSync(filePath);
      } catch (err) {
        console.error("Failed to delete temporary favicon file:", err);
      }

      res.json({ url: dataUri });
    } catch (error: any) {
      console.error("Favicon upload error:", error);
      res.status(500).json({ error: "Failed to upload favicon", details: error?.message || String(error) });
    }
  }
}
