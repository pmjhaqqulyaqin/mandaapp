import { Request, Response } from "express";
import { ClassService } from "./service";
import { ClassMemberService } from "./memberService";
import { ClassRombelValidationError } from "./rombelHelpers";
import { resolveWaliHomeroomScope } from "../../utils/homeroomScope";
import { AcademicPeriodError } from "../academic-periods/service";

function handleClassError(res: Response, error: any, fallbackMessage: string) {
  if (error instanceof AcademicPeriodError || error instanceof ClassRombelValidationError) {
    return res.status(error.statusCode).json({
      error: error.message,
      code: error instanceof ClassRombelValidationError ? error.code : undefined,
    });
  }
  const msg = error?.message || fallbackMessage;
  const isValidation = /tidak dapat|tidak bisa|sudah memiliki|wali kelas|tidak ditemukan|kuota|penuh|kapasitas|sudah terdaftar/i.test(msg);
  return res.status(isValidation ? 400 : 500).json({ error: msg });
}

export class ClassController {
  // ═══ Master Tingkat & Peminatan ═══════════════════════════════════════════

  static async getMasters(_req: Request, res: Response) {
    try {
      const data = await ClassService.getMasters();
      res.json(data);
    } catch (error: any) {
      handleClassError(res, error, "Gagal memuat data master tingkat & peminatan.");
    }
  }

  static async createJurusan(req: Request, res: Response) {
    try {
      if (req.authUser?.role === "wali_kelas") {
        return res.status(403).json({ error: "Wali Kelas tidak berwenang menambah peminatan." });
      }
      const created = await ClassService.createJurusan(req.body);
      res.status(201).json(created);
    } catch (error: any) {
      handleClassError(res, error, "Gagal menambah peminatan.");
    }
  }

  static async updateJurusan(req: Request, res: Response) {
    try {
      if (req.authUser?.role === "wali_kelas") {
        return res.status(403).json({ error: "Wali Kelas tidak berwenang mengubah peminatan." });
      }
      const updated = await ClassService.updateJurusan(req.params.id, req.body);
      if (!updated) return res.status(404).json({ error: "Peminatan tidak ditemukan." });
      res.json(updated);
    } catch (error: any) {
      handleClassError(res, error, "Gagal memperbarui peminatan.");
    }
  }

  static async deleteJurusan(req: Request, res: Response) {
    try {
      if (req.authUser?.role === "wali_kelas") {
        return res.status(403).json({ error: "Wali Kelas tidak berwenang menghapus peminatan." });
      }
      const deleted = await ClassService.deleteJurusan(req.params.id);
      if (!deleted) return res.status(404).json({ error: "Peminatan tidak ditemukan." });
      res.json({ success: true, deleted });
    } catch (error: any) {
      handleClassError(res, error, "Gagal menghapus peminatan.");
    }
  }

  // ═══ Classes / Rombel CRUD ════════════════════════════════════════════════

  static async getAll(req: Request, res: Response) {
    try {
      const academicYearId = req.query.academicYearId as string | undefined;
      const semester = req.query.semester as string | undefined;
      const includeInactive = req.query.includeInactive === "1" || req.query.includeInactive === "true";
      const allClasses = await ClassService.getAllClasses(
        academicYearId || semester || includeInactive ? { academicYearId, semester, includeInactive } : undefined
      );
      const homeroomOnly = req.query.homeroomOnly === "1" || req.query.homeroomOnly === "true";
      if (homeroomOnly) {
        const scope = await resolveWaliHomeroomScope(req);
        if (scope.isWaliRole) {
          const ownedSet = new Set(scope.classIds);
          return res.json(allClasses.filter((c: any) => ownedSet.has(c.id)));
        }
      }
      res.json(allClasses);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }

  static async getById(req: Request, res: Response) {
    try {
      const classData = await ClassService.getClassById(req.params.id);
      if (!classData) {
        return res.status(404).json({ error: "Class not found" });
      }
      res.json(classData);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }

  static async create(req: Request, res: Response) {
    try {
      if (req.authUser?.role === "wali_kelas") {
        return res.status(403).json({ error: "Wali Kelas tidak berwenang menambah kelas." });
      }
      const classData = await ClassService.createClass(req.body || {});
      res.status(201).json(classData);
    } catch (error: any) {
      handleClassError(res, error, "Gagal membuat kelas");
    }
  }

  static async update(req: Request, res: Response) {
    try {
      if (req.authUser?.role === "wali_kelas") {
        return res.status(403).json({ error: "Wali Kelas tidak berwenang mengubah kelas/rombel." });
      }
      const classData = await ClassService.updateClass(req.params.id, req.body);
      if (!classData) return res.status(404).json({ error: "Class not found" });
      res.json(classData);
    } catch (error: any) {
      handleClassError(res, error, "Gagal memperbarui kelas");
    }
  }

  static async delete(req: Request, res: Response) {
    try {
      if (req.authUser?.role === "wali_kelas") {
        return res.status(403).json({ error: "Wali Kelas tidak berwenang menghapus kelas." });
      }
      const classData = await ClassService.deleteClass(req.params.id);
      if (!classData) return res.status(404).json({ error: "Class not found" });
      res.json({ message: "Class deleted successfully", classData });
    } catch (error: any) {
      handleClassError(res, error, "Gagal menghapus kelas");
    }
  }

  static async copyPeriodStructure(req: Request, res: Response) {
    try {
      if (req.authUser?.role === "wali_kelas") {
        return res.status(403).json({ error: "Wali Kelas tidak berwenang menyalin struktur rombel." });
      }
      const result = await ClassService.copyPeriodStructure(req.body || {});
      res.json(result);
    } catch (error: any) {
      handleClassError(res, error, "Gagal menyalin struktur rombel.");
    }
  }

  // ═══ Anggota Rombel & Pemetaan PPDB/NIS ═══════════════════════════════════

  static async getMembers(req: Request, res: Response) {
    try {
      const academicYearId = req.query.academicYearId as string | undefined;
      const semester = req.query.semester as string | undefined;
      const result = await ClassMemberService.getClassMembers(req.params.id, { academicYearId, semester });
      res.json(result);
    } catch (error: any) {
      handleClassError(res, error, "Gagal memuat anggota rombel.");
    }
  }

  static async assignMembers(req: Request, res: Response) {
    try {
      if (req.authUser?.role === "wali_kelas") {
        return res.status(403).json({ error: "Wali Kelas tidak berwenang mengubah anggota rombel." });
      }
      const result = await ClassMemberService.assignMembers(req.params.id, req.body || {});
      res.json(result);
    } catch (error: any) {
      handleClassError(res, error, "Gagal memasukkan siswa ke rombel.");
    }
  }

  static async transferMembers(req: Request, res: Response) {
    try {
      if (req.authUser?.role === "wali_kelas") {
        return res.status(403).json({ error: "Wali Kelas tidak berwenang memindahkan siswa antar-rombel." });
      }
      const result = await ClassMemberService.transferMembers(req.params.id, {
        ...(req.body || {}),
        userId: req.authUser?.id || null,
      });
      res.json(result);
    } catch (error: any) {
      handleClassError(res, error, "Gagal memindahkan siswa antar-rombel.");
    }
  }

  static async removeMember(req: Request, res: Response) {
    try {
      if (req.authUser?.role === "wali_kelas") {
        return res.status(403).json({ error: "Wali Kelas tidak berwenang mengeluarkan anggota rombel." });
      }
      const academicYearId = req.query.academicYearId as string | undefined;
      const semester = req.query.semester as string | undefined;
      const result = await ClassMemberService.removeMember(req.params.id, req.params.studentId, {
        academicYearId,
        semester,
      });
      res.json(result);
    } catch (error: any) {
      handleClassError(res, error, "Gagal mengeluarkan siswa dari rombel.");
    }
  }

  static async getUnassignedCandidates(req: Request, res: Response) {
    try {
      const result = await ClassMemberService.getUnassignedCandidates({
        academicYearId: req.query.academicYearId as string | undefined,
        semester: req.query.semester as string | undefined,
        source: (req.query.source as any) || "all",
        search: req.query.search as string | undefined,
        ppdbConfigId: req.query.ppdbConfigId as string | undefined,
      });
      res.json(result);
    } catch (error: any) {
      handleClassError(res, error, "Gagal memuat kandidat siswa belum terpetakan.");
    }
  }

  static async mapCandidatesToClass(req: Request, res: Response) {
    try {
      if (req.authUser?.role === "wali_kelas") {
        return res.status(403).json({ error: "Wali Kelas tidak berwenang memetakan siswa baru ke rombel." });
      }
      const result = await ClassMemberService.mapCandidatesToClass(req.params.id, req.body || {});
      res.json(result);
    } catch (error: any) {
      handleClassError(res, error, "Gagal memetakan kandidat siswa ke rombel.");
    }
  }

  static async autoDistributeCandidates(req: Request, res: Response) {
    try {
      if (req.authUser?.role === "wali_kelas") {
        return res.status(403).json({ error: "Wali Kelas tidak berwenang mendistribusikan siswa baru." });
      }
      const result = await ClassMemberService.autoDistributeCandidates(req.body || {});
      res.json(result);
    } catch (error: any) {
      handleClassError(res, error, "Gagal mendistribusikan siswa secara otomatis.");
    }
  }

  // ═══ Slot Availability (Waktu Kosong Kelas) ═══════════════════════════════

  static async getSlotAvailability(req: Request, res: Response) {
    try {
      const result = await ClassService.getSlotAvailability(req.params.id);
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }

  static async bulkSetSlotAvailability(req: Request, res: Response) {
    try {
      if (req.authUser?.role === "wali_kelas") {
        return res.status(403).json({ error: "Wali Kelas tidak berwenang mengubah slot waktu kelas." });
      }
      const { slots } = req.body;
      const result = await ClassService.bulkSetSlotAvailability(req.params.id, slots || []);
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }

  static async setAllAvailable(req: Request, res: Response) {
    try {
      if (req.authUser?.role === "wali_kelas") {
        return res.status(403).json({ error: "Wali Kelas tidak berwenang mengubah slot waktu kelas." });
      }
      const result = await ClassService.setAllAvailable(req.params.id);
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
}
