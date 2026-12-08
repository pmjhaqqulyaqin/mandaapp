import { Request, Response } from "express";
import { ClassService } from "./service";

export class ClassController {
  static async getAll(req: Request, res: Response) {
    try {
      const allClasses = await ClassService.getAllClasses();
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
      const { name, homeroomTeacherId } = req.body;
      const classData = await ClassService.createClass({ name, homeroomTeacherId });
      res.status(201).json(classData);
    } catch (error: any) {
      const msg = error?.message || "Gagal membuat kelas";
      const isValidation = /tidak dapat|tidak bisa|sudah memiliki|wali kelas|tidak ditemukan/i.test(msg);
      res.status(isValidation ? 400 : 500).json({ error: msg });
    }
  }

  static async update(req: Request, res: Response) {
    try {
      const classData = await ClassService.updateClass(req.params.id, req.body);
      if (!classData) return res.status(404).json({ error: "Class not found" });
      res.json(classData);
    } catch (error: any) {
      const msg = error?.message || "Gagal memperbarui kelas";
      const isValidation = /tidak dapat|tidak bisa|sudah memiliki|wali kelas|tidak ditemukan/i.test(msg);
      res.status(isValidation ? 400 : 500).json({ error: msg });
    }
  }

  static async delete(req: Request, res: Response) {
    try {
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
      const { slots } = req.body;
      const result = await ClassService.bulkSetSlotAvailability(req.params.id, slots || []);
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }

  static async setAllAvailable(req: Request, res: Response) {
    try {
      const result = await ClassService.setAllAvailable(req.params.id);
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
}
