import { Request, Response } from "express";
import { AcademicPeriodError, AcademicPeriodService } from "./service";
import { AcademicTransitionService } from "./transitionService";

export class AcademicPeriodController {
  static async listAll(_req: Request, res: Response) {
    try {
      const data = await AcademicPeriodService.listAll();
      res.json(data);
    } catch (error: any) {
      res.status(error?.statusCode || 500).json({ error: error.message || "Gagal memuat data periode akademik" });
    }
  }

  static async listYearsArray(_req: Request, res: Response) {
    try {
      const data = await AcademicPeriodService.listAll();
      res.json(data.items);
    } catch (error: any) {
      res.status(error?.statusCode || 500).json({ error: error.message || "Gagal memuat tahun ajaran" });
    }
  }

  static async getActive(_req: Request, res: Response) {
    try {
      const active = await AcademicPeriodService.getActivePeriod();
      res.json(active);
    } catch (error: any) {
      res.status(error?.statusCode || 500).json({ error: error.message || "Gagal memuat periode aktif" });
    }
  }

  static async createYear(req: Request, res: Response) {
    try {
      const {
        tahunAjaran,
        kodeTahun,
        tanggalMulai,
        tanggalSelesai,
        ganjilStart,
        ganjilEnd,
        genapStart,
        genapEnd,
        isActive,
        activeSemester,
      } = req.body;

      const created = await AcademicPeriodService.createAcademicYear({
        tahunAjaran,
        kodeTahun,
        tanggalMulai,
        tanggalSelesai,
        ganjilStart,
        ganjilEnd,
        genapStart,
        genapEnd,
        isActive,
        activeSemester,
      });

      res.status(201).json(created);
    } catch (error: any) {
      const status = error instanceof AcademicPeriodError ? error.statusCode : 500;
      res.status(status).json({ error: error.message || "Gagal membuat tahun ajaran" });
    }
  }

  static async updateYear(req: Request, res: Response) {
    try {
      const updated = await AcademicPeriodService.updateAcademicYear(req.params.id, req.body);
      res.json(updated);
    } catch (error: any) {
      const status = error instanceof AcademicPeriodError ? error.statusCode : 500;
      res.status(status).json({ error: error.message || "Gagal memperbarui tahun ajaran" });
    }
  }

  static async activateYear(req: Request, res: Response) {
    try {
      const preferredSemester = req.body?.semester === "genap" ? "genap" : "ganjil";
      const active = await AcademicPeriodService.activateAcademicYear(req.params.id, preferredSemester);
      res.json(active);
    } catch (error: any) {
      const status = error instanceof AcademicPeriodError ? error.statusCode : 500;
      res.status(status).json({ error: error.message || "Gagal mengaktifkan tahun ajaran" });
    }
  }

  static async activateSemester(req: Request, res: Response) {
    try {
      const active = await AcademicPeriodService.activateSemester(req.params.semesterId);
      res.json(active);
    } catch (error: any) {
      const status = error instanceof AcademicPeriodError ? error.statusCode : 500;
      res.status(status).json({ error: error.message || "Gagal mengaktifkan semester" });
    }
  }

  static async toggleSemesterLock(req: Request, res: Response) {
    try {
      const isLocked = Boolean(req.body?.isLocked);
      const updated = await AcademicPeriodService.setSemesterLock(
        req.params.semesterId,
        isLocked,
        req.authUser?.id
      );
      res.json(updated);
    } catch (error: any) {
      const status = error instanceof AcademicPeriodError ? error.statusCode : 500;
      res.status(status).json({ error: error.message || "Gagal mengubah status kunci semester" });
    }
  }

  // ── Fase 4: Wizard Transisi Semester & Kenaikan Kelas / Kelulusan ─────────

  static async previewSemesterTransition(req: Request, res: Response) {
    try {
      const { sourceSemesterId, targetSemesterId } = req.query;
      if (!sourceSemesterId || !targetSemesterId) {
        return res.status(400).json({ error: "sourceSemesterId dan targetSemesterId wajib diisi." });
      }
      const data = await AcademicTransitionService.previewSemesterTransition(
        String(sourceSemesterId),
        String(targetSemesterId)
      );
      res.json(data);
    } catch (error: any) {
      const status = error instanceof AcademicPeriodError ? error.statusCode : 500;
      res.status(status).json({ error: error.message || "Gagal memuat pratinjau transisi semester" });
    }
  }

  static async executeSemesterGanjilToGenap(req: Request, res: Response) {
    try {
      const {
        sourceSemesterId,
        targetSemesterId,
        copyEnrollments,
        copyHomerooms,
        copyKbm,
        activateTargetSemester,
        lockSourceSemester,
      } = req.body || {};
      if (!sourceSemesterId || !targetSemesterId) {
        return res.status(400).json({ error: "sourceSemesterId dan targetSemesterId wajib diisi." });
      }
      const data = await AcademicTransitionService.executeSemesterGanjilToGenap({
        sourceSemesterId,
        targetSemesterId,
        copyEnrollments,
        copyHomerooms,
        copyKbm,
        activateTargetSemester,
        lockSourceSemester,
        userId: req.authUser?.id,
      });
      res.json(data);
    } catch (error: any) {
      const status = error instanceof AcademicPeriodError ? error.statusCode : 500;
      res.status(status).json({ error: error.message || "Gagal memproses transisi semester" });
    }
  }

  static async previewYearTransition(req: Request, res: Response) {
    try {
      const { sourceAcademicYearId, sourceSemester, targetAcademicYearId } = req.query;
      if (!sourceAcademicYearId) {
        return res.status(400).json({ error: "sourceAcademicYearId wajib diisi." });
      }
      const data = await AcademicTransitionService.previewYearTransition({
        sourceAcademicYearId: String(sourceAcademicYearId),
        sourceSemester: sourceSemester ? String(sourceSemester) : undefined,
        targetAcademicYearId: targetAcademicYearId ? String(targetAcademicYearId) : undefined,
      });
      res.json(data);
    } catch (error: any) {
      const status = error instanceof AcademicPeriodError ? error.statusCode : 500;
      res.status(status).json({ error: error.message || "Gagal memuat pratinjau transisi tahun ajaran" });
    }
  }

  static async executeYearGraduate(req: Request, res: Response) {
    try {
      const {
        sourceAcademicYearId,
        sourceSemester,
        graduationYear,
        studentIds,
        holdBackStudentIds,
        deactivateKomiteBills,
      } = req.body || {};
      if (!sourceAcademicYearId || !Array.isArray(studentIds)) {
        return res.status(400).json({ error: "sourceAcademicYearId dan studentIds wajib diisi." });
      }
      const data = await AcademicTransitionService.executeYearGraduate({
        sourceAcademicYearId,
        sourceSemester,
        graduationYear,
        studentIds,
        holdBackStudentIds,
        deactivateKomiteBills,
      });
      res.json(data);
    } catch (error: any) {
      const status = error instanceof AcademicPeriodError ? error.statusCode : 500;
      res.status(status).json({ error: error.message || "Gagal memproses kelulusan kelas XII" });
    }
  }

  static async executeYearPromote(req: Request, res: Response) {
    try {
      const {
        sourceAcademicYearId,
        sourceSemester,
        targetAcademicYearId,
        targetSemester,
        mappings,
      } = req.body || {};
      if (!sourceAcademicYearId || !targetAcademicYearId || !Array.isArray(mappings)) {
        return res.status(400).json({ error: "sourceAcademicYearId, targetAcademicYearId, dan mappings wajib diisi." });
      }
      const data = await AcademicTransitionService.executeYearPromote({
        sourceAcademicYearId,
        sourceSemester,
        targetAcademicYearId,
        targetSemester,
        mappings,
      });
      res.json(data);
    } catch (error: any) {
      const status = error instanceof AcademicPeriodError ? error.statusCode : 500;
      res.status(status).json({ error: error.message || "Gagal memproses kenaikan kelas" });
    }
  }

  static async executeYearHomerooms(req: Request, res: Response) {
    try {
      const {
        targetAcademicYearId,
        targetSemester,
        assignments,
        activateTargetPeriod,
        lockSourceSemesterId,
      } = req.body || {};
      if (!targetAcademicYearId || !Array.isArray(assignments)) {
        return res.status(400).json({ error: "targetAcademicYearId dan assignments wajib diisi." });
      }
      const data = await AcademicTransitionService.executeYearHomerooms({
        targetAcademicYearId,
        targetSemester,
        assignments,
        activateTargetPeriod,
        lockSourceSemesterId,
        userId: req.authUser?.id,
      });
      res.json(data);
    } catch (error: any) {
      const status = error instanceof AcademicPeriodError ? error.statusCode : 500;
      res.status(status).json({ error: error.message || "Gagal menerapkan wali kelas & periode baru" });
    }
  }
}
