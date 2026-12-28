import { Request, Response } from "express";
import * as raporService from "./service";
import { RaporHttpError } from "./service";
import { AcademicPeriodError, AcademicPeriodService } from "../academic-periods/service";
import { AuditLogger } from "../../utils/auditLogger";
import { sendBinaryAttachment } from "../../utils/exportHelpers";
import {
  buildRaporExcelBuffer,
  buildRaporExportFilename,
  buildRaporPdfBuffer,
} from "./raporExport";

async function resolveRaporActor(req: Request) {
  const userId = req.authUser?.id || "";
  const role = req.authUser?.role || "";
  const isAdmin = role === "admin";
  const employee = userId ? await raporService.getEmployeeByUserId(userId) : null;
  return { userId, role, isAdmin, employee };
}

function handleControllerError(res: Response, error: any, label: string) {
  if (error instanceof AcademicPeriodError) {
    return res.status(error.statusCode).json({ error: error.message });
  }
  if (error instanceof RaporHttpError) {
    return res.status(error.status).json({ error: error.message });
  }
  console.error(`[Rapor] ${label} error:`, error);
  return res.status(500).json({ error: error?.message || "Internal server error" });
}

// ═══════════════════════════════════════════════════════════════
// e-Rapor Controller — Nilai Sumatif Kurikulum Merdeka
// ═══════════════════════════════════════════════════════════════

export class RaporController {

  // ── My Assignments (khusus guru bersangkutan) ──────

  static async getMyAssignments(req: Request, res: Response) {
    try {
      const actor = await resolveRaporActor(req);
      const { employeeId, semester, academicYearId } = req.query;
      const targetEmployeeId = actor.isAdmin
        ? ((employeeId as string) || actor.employee?.id || "")
        : (actor.employee?.id || "");

      if (!targetEmployeeId) {
        return res.status(403).json({ error: "Akun Anda belum tertaut dengan data pegawai." });
      }

      const result = await raporService.getMyTeachingAssignments(
        targetEmployeeId,
        semester as string | undefined,
        academicYearId as string | undefined,
      );
      res.json(result);
    } catch (error: any) {
      return handleControllerError(res, error, "getMyAssignments");
    }
  }

  // ── Config ─────────────────────────────────────────────────

  static async getConfig(req: Request, res: Response) {
    try {
      const actor = await resolveRaporActor(req);
      const { academicYearId, semester, classId, subjectId } = req.query;
      if (!academicYearId || !semester) {
        return res.status(400).json({ error: "academicYearId dan semester wajib diisi" });
      }
      if (subjectId) {
        await raporService.verifyTeacherScope({
          employeeId: actor.employee?.id,
          isAdmin: actor.isAdmin,
          subjectId: subjectId as string,
          classId: classId as string | undefined,
          academicYearId: academicYearId as string,
        });
      }
      const config = await raporService.getConfig(
        academicYearId as string,
        semester as string,
        classId as string | undefined,
        subjectId as string | undefined,
      );
      res.json(config);
    } catch (error: any) {
      return handleControllerError(res, error, "getConfig");
    }
  }

  static async upsertConfig(req: Request, res: Response) {
    try {
      const actor = await resolveRaporActor(req);
      const { academicYearId, semester, classId, subjectId, bobotTp, bobotSas, kktp } = req.body;
      if (!academicYearId || !semester) {
        return res.status(400).json({ error: "academicYearId dan semester wajib diisi" });
      }
      await AcademicPeriodService.assertSemesterUnlocked({ academicYearId, semester });
      if (!actor.isAdmin && !subjectId) {
        return res.status(403).json({ error: "Pilih mata pelajaran Anda untuk mengubah konfigurasi bobot." });
      }
      if (subjectId) {
        await raporService.verifyTeacherScope({
          employeeId: actor.employee?.id,
          isAdmin: actor.isAdmin,
          subjectId,
          classId: classId || undefined,
          academicYearId,
        });
      }
      const result = await raporService.upsertConfig({
        academicYearId,
        semester,
        classId: classId || null,
        subjectId: subjectId || null,
        bobotTp: Number(bobotTp),
        bobotSas: Number(bobotSas),
        kktp: Number(kktp),
      });
      res.json(result);
    } catch (error: any) {
      return handleControllerError(res, error, "upsertConfig");
    }
  }

  // ── Tujuan Pembelajaran ────────────────────────────────────

  static async getTujuanPembelajaran(req: Request, res: Response) {
    try {
      const actor = await resolveRaporActor(req);
      const { academicYearId, semester, subjectId, tingkat } = req.query;
      if (!academicYearId || !semester || !subjectId) {
        return res.status(400).json({ error: "academicYearId, semester, dan subjectId wajib diisi" });
      }
      await raporService.verifyTeacherScope({
        employeeId: actor.employee?.id,
        isAdmin: actor.isAdmin,
        subjectId: subjectId as string,
        academicYearId: academicYearId as string,
      });
      const result = await raporService.getTujuanPembelajaran(
        academicYearId as string,
        semester as string,
        subjectId as string,
        tingkat as string | undefined,
      );
      res.json(result);
    } catch (error: any) {
      return handleControllerError(res, error, "getTujuanPembelajaran");
    }
  }

  static async upsertTujuanPembelajaran(req: Request, res: Response) {
    try {
      const actor = await resolveRaporActor(req);
      const { academicYearId, semester, subjectId, tingkat, items } = req.body;
      if (!academicYearId || !semester || !subjectId || !items?.length) {
        return res.status(400).json({ error: "Data tidak lengkap" });
      }
      await AcademicPeriodService.assertSemesterUnlocked({ academicYearId, semester });
      await raporService.verifyTeacherScope({
        employeeId: actor.employee?.id,
        isAdmin: actor.isAdmin,
        subjectId,
        academicYearId,
      });
      const result = await raporService.upsertTujuanPembelajaran({
        academicYearId,
        semester,
        subjectId,
        tingkat,
        items,
      });
      res.json(result);
    } catch (error: any) {
      return handleControllerError(res, error, "upsertTujuanPembelajaran");
    }
  }

  static async deleteTujuanPembelajaran(req: Request, res: Response) {
    try {
      const actor = await resolveRaporActor(req);
      const { id } = req.params;
      if (!actor.isAdmin && !actor.employee?.id) {
        return res.status(403).json({ error: "Unauthorized" });
      }
      const outcome = await raporService.deleteTujuanPembelajaran(id);
      res.json({ success: true, ...outcome });
    } catch (error: any) {
      return handleControllerError(res, error, "deleteTujuanPembelajaran");
    }
  }

  // ── Nilai ──────────────────────────────────────────────────

  static async getNilai(req: Request, res: Response) {
    try {
      const actor = await resolveRaporActor(req);
      const { academicYearId, semester, classId, subjectId } = req.query;
      if (!academicYearId || !semester || !classId || !subjectId) {
        return res.status(400).json({ error: "academicYearId, semester, classId, dan subjectId wajib diisi" });
      }
      await raporService.verifyTeacherScope({
        employeeId: actor.employee?.id,
        isAdmin: actor.isAdmin,
        classId: classId as string,
        subjectId: subjectId as string,
        academicYearId: academicYearId as string,
      });
      const result = await raporService.getNilai({
        academicYearId: academicYearId as string,
        semester: semester as string,
        classId: classId as string,
        subjectId: subjectId as string,
      });
      res.json(result);
    } catch (error: any) {
      return handleControllerError(res, error, "getNilai");
    }
  }

  static async saveNilai(req: Request, res: Response) {
    try {
      const actor = await resolveRaporActor(req);
      const { academicYearId, semester, classId, subjectId, bobotTp, bobotSas, kktp, rows } = req.body;
      if (!academicYearId || !semester || !classId || !subjectId || !Array.isArray(rows) || !rows.length) {
        return res.status(400).json({ error: "Data tidak lengkap" });
      }
      await AcademicPeriodService.assertSemesterUnlocked({ academicYearId, semester });
      await raporService.verifyTeacherScope({
        employeeId: actor.employee?.id,
        isAdmin: actor.isAdmin,
        classId,
        subjectId,
        academicYearId,
      });
      const result = await raporService.saveNilai({
        academicYearId,
        semester,
        classId,
        subjectId,
        guruId: actor.employee?.id || null, // selalu turunkan dari akun terautentikasi
        bobotTp: Number(bobotTp ?? 60),
        bobotSas: Number(bobotSas ?? 40),
        kktp: Number(kktp ?? 75),
        rows,
      });
      res.json({ success: true, count: result.length });
    } catch (error: any) {
      return handleControllerError(res, error, "saveNilai");
    }
  }

  static async lockNilai(req: Request, res: Response) {
    try {
      const actor = await resolveRaporActor(req);
      const { academicYearId, semester, classId, subjectId, locked } = req.body;
      if (!academicYearId || !semester || !classId || !subjectId) {
        return res.status(400).json({ error: "Data tidak lengkap" });
      }
      await AcademicPeriodService.assertSemesterUnlocked({ academicYearId, semester });
      // Keputusan #3: Guru pengampu bersangkutan (+ admin) boleh mengunci & membuka kunci nilainya
      await raporService.verifyTeacherScope({
        employeeId: actor.employee?.id,
        isAdmin: actor.isAdmin,
        classId,
        subjectId,
        academicYearId,
      });
      const targetLocked = locked === undefined ? true : Boolean(locked);
      const result = await raporService.lockNilai({
        academicYearId,
        semester,
        classId,
        subjectId,
        locked: targetLocked,
        userId: actor.userId,
        guruId: actor.employee?.id || null,
      });
      await AuditLogger.log(
        req,
        targetLocked ? "RAPOR_LOCK" : "RAPOR_UNLOCK",
        "rapor_nilai",
        `${classId}:${subjectId}`,
        { academicYearId, semester, locked: targetLocked }
      );
      res.json({ success: true, ...result });
    } catch (error: any) {
      return handleControllerError(res, error, "lockNilai");
    }
  }

  static async generateDescriptions(req: Request, res: Response) {
    try {
      const actor = await resolveRaporActor(req);
      const { academicYearId, semester, classId, subjectId, kktp } = req.body;
      if (!academicYearId || !semester || !classId || !subjectId) {
        return res.status(400).json({ error: "Data tidak lengkap" });
      }
      await AcademicPeriodService.assertSemesterUnlocked({ academicYearId, semester });
      await raporService.verifyTeacherScope({
        employeeId: actor.employee?.id,
        isAdmin: actor.isAdmin,
        classId,
        subjectId,
        academicYearId,
      });
      const result = await raporService.generateDescriptions({
        academicYearId, semester, classId, subjectId, kktp: Number(kktp ?? 75),
      });
      res.json(result);
    } catch (error: any) {
      return handleControllerError(res, error, "generateDescriptions");
    }
  }

  static async exportExcel(req: Request, res: Response) {
    try {
      const actor = await resolveRaporActor(req);
      const { academicYearId, semester, classId, subjectId } = req.query;
      if (!academicYearId || !semester || !classId || !subjectId) {
        return res.status(400).json({ error: "Data tidak lengkap" });
      }
      await raporService.verifyTeacherScope({
        employeeId: actor.employee?.id,
        isAdmin: actor.isAdmin,
        classId: classId as string,
        subjectId: subjectId as string,
        academicYearId: academicYearId as string,
      });
      const payload = await raporService.getNilaiExportPayload({
        academicYearId: academicYearId as string,
        semester: semester as string,
        classId: classId as string,
        subjectId: subjectId as string,
      }, actor.employee || undefined);

      const buffer = await buildRaporExcelBuffer(payload);
      const fileName = buildRaporExportFilename(payload, "xlsx");
      await AuditLogger.log(req, "DATA_EXPORT", "rapor_excel", `${classId}:${subjectId}`);
      sendBinaryAttachment(
        res,
        buffer,
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        fileName
      );
    } catch (error: any) {
      return handleControllerError(res, error, "exportExcel");
    }
  }

  static async exportPdf(req: Request, res: Response) {
    try {
      const actor = await resolveRaporActor(req);
      const { academicYearId, semester, classId, subjectId } = req.query;
      if (!academicYearId || !semester || !classId || !subjectId) {
        return res.status(400).json({ error: "Data tidak lengkap" });
      }
      await raporService.verifyTeacherScope({
        employeeId: actor.employee?.id,
        isAdmin: actor.isAdmin,
        classId: classId as string,
        subjectId: subjectId as string,
        academicYearId: academicYearId as string,
      });
      const payload = await raporService.getNilaiExportPayload({
        academicYearId: academicYearId as string,
        semester: semester as string,
        classId: classId as string,
        subjectId: subjectId as string,
      }, actor.employee || undefined);

      const buffer = await buildRaporPdfBuffer(payload);
      const fileName = buildRaporExportFilename(payload, "pdf");
      await AuditLogger.log(req, "DATA_EXPORT", "rapor_pdf", `${classId}:${subjectId}`);
      sendBinaryAttachment(res, buffer, "application/pdf", fileName);
    } catch (error: any) {
      return handleControllerError(res, error, "exportPdf");
    }
  }

  static async exportCsv(req: Request, res: Response) {
    try {
      const actor = await resolveRaporActor(req);
      const { academicYearId, semester, classId, subjectId } = req.query;
      if (!academicYearId || !semester || !classId || !subjectId) {
        return res.status(400).json({ error: "Data tidak lengkap" });
      }
      await raporService.verifyTeacherScope({
        employeeId: actor.employee?.id,
        isAdmin: actor.isAdmin,
        classId: classId as string,
        subjectId: subjectId as string,
        academicYearId: academicYearId as string,
      });
      const csv = await raporService.exportCsv({
        academicYearId: academicYearId as string,
        semester: semester as string,
        classId: classId as string,
        subjectId: subjectId as string,
      });
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="Ledger_Nilai_eRapor.csv"');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send('\uFEFF' + csv);
    } catch (error: any) {
      return handleControllerError(res, error, "exportCsv");
    }
  }
}
