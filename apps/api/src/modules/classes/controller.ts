import { Request, Response } from "express";
import { ClassService } from "./service";
import { resolveWaliHomeroomScope } from "../../utils/homeroomScope";
import { AcademicPeriodError } from "../academic-periods/service";

export class ClassController {
  static async getAll(req: Request, res: Response) {
    try {
      const academicYearId = req.query.academicYearId as string | undefined;
      const semester = req.query.semester as string | undefined;
      const allClasses = await ClassService.getAllClasses(
        academicYearId || semester ? { academicYearId, semester } : undefined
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
      const { name, homeroomTeacherId, academicYearId, semester } = req.body;
      const classData = await ClassService.createClass({ name, homeroomTeacherId, academicYearId, semester });
      res.status(201).json(classData);
    } catch (error: any) {
      if (error instanceof AcademicPeriodError) {
        return res.status(error.statusCode).json({ error: error.message });
      }
      const msg = error?.message || "Gagal membuat kelas";
      const isValidation = /tidak dapat|tidak bisa|sudah memiliki|wali kelas|tidak ditemukan/i.test(msg);
      res.status(isValidation ? 400 : 500).json({ error: msg });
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
      if (error instanceof AcademicPeriodError) {
        return res.status(error.statusCode).json({ error: error.message });
      }
      const msg = error?.message || "Gagal memperbarui kelas";
      const isValidation = /tidak dapat|tidak bisa|sudah memiliki|wali kelas|tidak ditemukan/i.test(msg);
      res.status(isValidation ? 400 : 500).json({ error: msg });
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
      res.status(500).json({ error: error.message });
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
