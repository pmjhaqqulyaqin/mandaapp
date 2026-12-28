import { Request, Response } from "express";
import { CardSettingsService } from "./settingsService";
import { CardPrintHistoryService } from "./service";
import { resolveWaliHomeroomScope } from "../../utils/homeroomScope";
import { AcademicPeriodService } from "../academic-periods/service";

// Whitelist of columns that exist in the card_settings table.
// Any other field sent by the frontend will be stripped to prevent Drizzle errors.
const ALLOWED_FIELDS = [
  'schoolName', 'schoolSubtitle', 'schoolLogoUrl', 'academicYear', 'useGlobalAcademicYear',
  'selectedTemplate', 'orientation', 'showQrCode', 'qrCodeContent',
  'termsText', 'headmasterSignatureUrl', 'kemenagLogoUrl', 'schoolStampUrl',
  'customTemplateHorizontalFrontUrl', 'customTemplateHorizontalBackUrl',
  'customTemplateVerticalFrontUrl', 'customTemplateVerticalBackUrl',
];

function sanitizeCardSettings(data: any): Record<string, any> {
  const sanitized: Record<string, any> = {};
  for (const key of ALLOWED_FIELDS) {
    if (data[key] !== undefined) {
      sanitized[key] = data[key];
    }
  }
  return sanitized;
}

export class CardSettingsController {
  static async get(req: Request, res: Response) {
    try {
      const settings = await CardSettingsService.getSettings();
      const activePeriod = await AcademicPeriodService.getActivePeriod();
      if (!settings) {
        return res.json({
          academicYear: activePeriod.tahunAjaran,
          useGlobalAcademicYear: true,
        });
      }
      const useGlobal = settings.useGlobalAcademicYear !== false;
      res.json({
        ...settings,
        useGlobalAcademicYear: useGlobal,
        academicYear: useGlobal ? activePeriod.tahunAjaran : settings.academicYear,
        globalAcademicYear: activePeriod.tahunAjaran,
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch card settings" });
    }
  }

  static async update(req: Request, res: Response) {
    try {
      if (req.authUser?.role === "wali_kelas") {
        return res.status(403).json({ error: "Wali Kelas tidak berwenang mengubah pengaturan/templat kartu pelajar." });
      }
      const sanitized = sanitizeCardSettings(req.body);
      const current = await CardSettingsService.getSettings();
      const activePeriod = await AcademicPeriodService.getActivePeriod();

      const useGlobal = sanitized.useGlobalAcademicYear !== undefined
        ? Boolean(sanitized.useGlobalAcademicYear)
        : (current?.useGlobalAcademicYear !== false);

      sanitized.useGlobalAcademicYear = useGlobal;
      if (useGlobal) {
        sanitized.academicYear = activePeriod.tahunAjaran;
      }

      if (current?.id) {
        // UPDATE existing row
        const updated = await CardSettingsService.updateSettings(current.id, sanitized);
        res.json({
          ...updated,
          globalAcademicYear: activePeriod.tahunAjaran,
        });
      } else {
        // INSERT new row — ensure NOT NULL columns have defaults
        const insertData = {
          schoolName: sanitized.schoolName || 'Sekolah',
          schoolSubtitle: sanitized.schoolSubtitle || '-',
          academicYear: sanitized.academicYear || activePeriod.tahunAjaran,
          useGlobalAcademicYear: useGlobal,
          ...sanitized,
        };
        const created = await CardSettingsService.updateSettings('', insertData);
        res.json({
          ...created,
          globalAcademicYear: activePeriod.tahunAjaran,
        });
      }
    } catch (error: any) {
      console.error("Card settings update error:", error?.message || error, error?.stack);
      res.status(500).json({ error: "Failed to update card settings", details: error?.message });
    }
  }
}

export class CardPrintHistoryController {
  static async getHistory(req: Request, res: Response) {
    try {
      const limit = parseInt(req.query.limit as string) || 50;
      const scope = await resolveWaliHomeroomScope(req);
      const history = await CardPrintHistoryService.getHistory(
        limit,
        scope.isWaliRole
          ? { printedBy: req.authUser?.id, classNames: scope.classNames }
          : undefined
      );
      res.json(history);
    } catch (error: any) {
      res.status(500).json({ error: "Failed to fetch print history", details: error?.message });
    }
  }

  static async getStats(req: Request, res: Response) {
    try {
      const scope = await resolveWaliHomeroomScope(req);
      const stats = await CardPrintHistoryService.getStats(
        scope.isWaliRole
          ? { printedBy: req.authUser?.id, classNames: scope.classNames }
          : undefined
      );
      res.json(stats);
    } catch (error: any) {
      res.status(500).json({ error: "Failed to fetch print stats", details: error?.message });
    }
  }

  static async logPrint(req: Request, res: Response) {
    try {
      const userId = req.authUser?.id;
      const scope = await resolveWaliHomeroomScope(req);
      const { printType, studentCount, classFilter, orientation, templateUsed, studentNames } = req.body;
      let effectiveClassFilter = classFilter;
      if (scope.isWaliRole) {
        if (effectiveClassFilter && !scope.classNames.includes(effectiveClassFilter)) {
          return res.status(403).json({ error: "Wali Kelas hanya boleh mencetak kartu untuk kelas binaannya." });
        }
        if (!effectiveClassFilter && scope.classNames.length === 1) {
          effectiveClassFilter = scope.classNames[0];
        }
      }
      
      const record = await CardPrintHistoryService.logPrint({
        printType: printType || 'single',
        studentCount: studentCount || 1,
        classFilter: effectiveClassFilter,
        orientation,
        templateUsed,
        studentNames,
        printedBy: userId,
      });
      res.json(record);
    } catch (error: any) {
      console.error("Log print error:", error?.message || error);
      res.status(500).json({ error: "Failed to log print", details: error?.message });
    }
  }
}
