import { Request, Response } from "express";
import path from "path";
import fs from "fs";
import sharp from "sharp";
import { db } from "../../db";
import { siteSettings, employees } from "../../db/schema";
import { eq } from "drizzle-orm";
import { isAdminOrLeadershipRole } from "../auth/middleware";
import { EmployeeService } from "../employees/service";
import { logAuditEvent } from "../users/service";
import { LkhService } from "./service";

async function resolveActorEmployeeId(req: Request): Promise<string | null> {
  const u = req.authUser!;
  const emp = await EmployeeService.resolveEmployeeForUser(u.id, u.name, u.email);
  return emp?.id || null;
}

export class LkhController {
  // ═══ Bootstrap, Dashboard & Sources ═══

  static async bootstrap(req: Request, res: Response) {
    try {
      const data = await LkhService.getBootstrap(req.authUser!.id);
      res.json(data);
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Gagal memuat data LKH Generator" });
    }
  }

  static async dashboard(req: Request, res: Response) {
    try {
      const now = new Date();
      const month = req.query.month !== undefined ? parseInt(String(req.query.month), 10) : now.getMonth();
      const year = req.query.year !== undefined ? parseInt(String(req.query.year), 10) : now.getFullYear();
      if (isNaN(month) || month < 0 || month > 11 || isNaN(year) || year < 2000 || year > 2100) {
        return res.status(400).json({ error: "Parameter bulan atau tahun tidak valid" });
      }
      const data = await LkhService.getDashboardData(req.authUser!.id, month, year);
      res.json(data);
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Gagal memuat dashboard LKH" });
    }
  }

  static async sources(req: Request, res: Response) {
    try {
      const dateStr = String(req.query.date || "").trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
        return res.status(400).json({ error: "Format tanggal harus YYYY-MM-DD" });
      }
      const data = await LkhService.getSourcesForDate(req.authUser!.id, dateStr);
      res.json(data);
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Gagal memuat sumber aktivitas" });
    }
  }

  // ═══ Entries (LKH Harian) ═══

  static async listEntries(req: Request, res: Response) {
    try {
      const month = req.query.month !== undefined ? parseInt(String(req.query.month), 10) : undefined;
      const year = req.query.year !== undefined ? parseInt(String(req.query.year), 10) : undefined;
      const date = req.query.date ? String(req.query.date) : undefined;
      const status = req.query.status ? String(req.query.status) : undefined;
      const sourceType = req.query.sourceType ? String(req.query.sourceType) : undefined;
      const q = req.query.q ? String(req.query.q) : undefined;

      const data = await LkhService.listEntries(req.authUser!.id, {
        month: month !== undefined && !isNaN(month) ? month : undefined,
        year: year !== undefined && !isNaN(year) ? year : undefined,
        date,
        status,
        sourceType,
        q,
      });
      res.json(data);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  static async upsertEntries(req: Request, res: Response) {
    try {
      const items = Array.isArray(req.body?.items) ? req.body.items : [req.body];
      if (items.length === 0) {
        return res.status(400).json({ error: "Minimal 1 item aktivitas diperlukan" });
      }
      for (const item of items) {
        if (!item?.entryDate || !/^\d{4}-\d{2}-\d{2}$/.test(item.entryDate)) {
          return res.status(400).json({ error: "Tanggal aktivitas harus berformat YYYY-MM-DD" });
        }
        if (!item?.kegiatan?.trim() || !item?.uraian?.trim()) {
          return res.status(400).json({ error: "Nama kegiatan dan uraian pekerjaan wajib diisi" });
        }
      }

      const employeeId = await resolveActorEmployeeId(req);
      const saved = await LkhService.createOrUpsertEntriesBatch(req.authUser!.id, employeeId, items);

      await logAuditEvent({
        userId: req.authUser!.id,
        action: "lkh_upsert_entries",
        targetType: "lkh_entries",
        targetId: saved[0]?.id,
        details: JSON.stringify({ count: saved.length, dates: [...new Set(saved.map((s) => s.entryDate))] }),
        ipAddress: req.ip,
      });

      res.status(201).json(saved);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  static async updateEntry(req: Request, res: Response) {
    try {
      const { entryDate, groupLabel, kegiatan, uraian, outputText, notes, sortOrder, status } = req.body;
      if (entryDate && !/^\d{4}-\d{2}-\d{2}$/.test(entryDate)) {
        return res.status(400).json({ error: "Format tanggal harus YYYY-MM-DD" });
      }
      const updated = await LkhService.updateEntry(req.authUser!.id, req.params.id, {
        ...(entryDate !== undefined ? { entryDate } : {}),
        ...(groupLabel !== undefined ? { groupLabel } : {}),
        ...(kegiatan !== undefined ? { kegiatan: String(kegiatan).trim() } : {}),
        ...(uraian !== undefined ? { uraian: String(uraian).trim() } : {}),
        ...(outputText !== undefined ? { outputText } : {}),
        ...(notes !== undefined ? { notes } : {}),
        ...(sortOrder !== undefined ? { sortOrder: Number(sortOrder) } : {}),
        ...(status === "draft" || status === "saved" ? { status } : {}),
      });
      if (!updated) return res.status(404).json({ error: "Aktivitas LKH tidak ditemukan" });
      res.json(updated);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  static async deleteEntry(req: Request, res: Response) {
    try {
      const deleted = await LkhService.deleteEntry(req.authUser!.id, req.params.id);
      if (!deleted) return res.status(404).json({ error: "Aktivitas LKH tidak ditemukan" });
      await logAuditEvent({
        userId: req.authUser!.id,
        action: "lkh_delete_entry",
        targetType: "lkh_entries",
        targetId: req.params.id,
        details: JSON.stringify({ entryDate: deleted.entryDate, kegiatan: deleted.kegiatan }),
        ipAddress: req.ip,
      });
      res.json({ success: true, id: req.params.id });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  static async duplicateEntry(req: Request, res: Response) {
    try {
      const targetDate = req.body?.targetDate ? String(req.body.targetDate) : undefined;
      if (targetDate && !/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
        return res.status(400).json({ error: "Format tanggal tujuan harus YYYY-MM-DD" });
      }
      const employeeId = await resolveActorEmployeeId(req);
      const copy = await LkhService.duplicateEntry(req.authUser!.id, employeeId, req.params.id, targetDate);
      if (!copy) return res.status(404).json({ error: "Aktivitas LKH tidak ditemukan" });
      res.status(201).json(copy);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  // ═══ Templates ═══

  static async listTemplates(req: Request, res: Response) {
    try {
      const data = await LkhService.getTemplates(req.authUser!.id);
      res.json(data);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  static async createTemplate(req: Request, res: Response) {
    try {
      const { title, uraianFormat } = req.body;
      if (!title?.trim() || !uraianFormat?.trim()) {
        return res.status(400).json({ error: "Nama template dan format uraian wajib diisi" });
      }
      const isAdmin = isAdminOrLeadershipRole(req.authUser!.role);
      const employeeId = await resolveActorEmployeeId(req);
      const created = await LkhService.createTemplate(req.authUser!.id, isAdmin, req.body, employeeId);
      res.status(201).json(created);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  static async updateTemplate(req: Request, res: Response) {
    try {
      const isAdmin = isAdminOrLeadershipRole(req.authUser!.role);
      const updated = await LkhService.updateTemplate(req.authUser!.id, isAdmin, req.params.id, req.body);
      if (updated === "FORBIDDEN") return res.status(403).json({ error: "Tidak memiliki akses mengubah template ini" });
      if (!updated) return res.status(404).json({ error: "Template tidak ditemukan" });
      res.json(updated);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  static async deleteTemplate(req: Request, res: Response) {
    try {
      const isAdmin = isAdminOrLeadershipRole(req.authUser!.role);
      const deleted = await LkhService.deleteTemplate(req.authUser!.id, isAdmin, req.params.id);
      if (deleted === "FORBIDDEN") return res.status(403).json({ error: "Tidak memiliki akses menghapus template ini" });
      if (!deleted) return res.status(404).json({ error: "Template tidak ditemukan" });
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  static async duplicateTemplate(req: Request, res: Response) {
    try {
      const employeeId = await resolveActorEmployeeId(req);
      const copy = await LkhService.duplicateTemplate(req.authUser!.id, req.params.id, employeeId);
      if (copy === "FORBIDDEN") return res.status(403).json({ error: "Tidak memiliki akses menduplikasi template ini" });
      if (!copy) return res.status(404).json({ error: "Template tidak ditemukan" });
      res.status(201).json(copy);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  // ═══ Agendas ═══

  static async listAgendas(req: Request, res: Response) {
    try {
      const month = req.query.month !== undefined ? parseInt(String(req.query.month), 10) : undefined;
      const year = req.query.year !== undefined ? parseInt(String(req.query.year), 10) : undefined;
      const data = await LkhService.listAgendas(
        req.authUser!.id,
        month !== undefined && !isNaN(month) ? month : undefined,
        year !== undefined && !isNaN(year) ? year : undefined
      );
      res.json(data);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  static async createAgenda(req: Request, res: Response) {
    try {
      if (!req.body?.title?.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(req.body?.eventDate || "")) {
        return res.status(400).json({ error: "Nama kegiatan dan tanggal (YYYY-MM-DD) wajib diisi" });
      }
      const employeeId = await resolveActorEmployeeId(req);
      const created = await LkhService.createAgenda(req.authUser!.id, employeeId, req.body);
      res.status(201).json(created);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  static async updateAgenda(req: Request, res: Response) {
    try {
      const updated = await LkhService.updateAgenda(req.authUser!.id, req.params.id, req.body);
      if (!updated) return res.status(404).json({ error: "Agenda tidak ditemukan" });
      res.json(updated);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  static async deleteAgenda(req: Request, res: Response) {
    try {
      const deleted = await LkhService.deleteAgenda(req.authUser!.id, req.params.id);
      if (!deleted) return res.status(404).json({ error: "Agenda tidak ditemukan" });
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  // ═══ Additional Tasks & Work Schedules ═══

  static async listTasks(req: Request, res: Response) {
    try {
      const ctx = await LkhService.resolveActorContext(req.authUser!.id);
      const data = await LkhService.getTasks(req.authUser!.id, ctx.employee?.id || null, ctx.academicContext);
      res.json(data);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  static async createTask(req: Request, res: Response) {
    try {
      if (!req.body?.namaTugas?.trim()) {
        return res.status(400).json({ error: "Nama tugas tambahan wajib diisi" });
      }
      const employeeId = await resolveActorEmployeeId(req);
      const created = await LkhService.createTask(req.authUser!.id, employeeId, req.body);
      res.status(201).json(created);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  static async updateTask(req: Request, res: Response) {
    try {
      const updated = await LkhService.updateTask(req.authUser!.id, req.params.id, req.body);
      if (!updated) return res.status(404).json({ error: "Tugas tidak ditemukan" });
      res.json(updated);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  static async deleteTask(req: Request, res: Response) {
    try {
      const deleted = await LkhService.deleteTask(req.authUser!.id, req.params.id);
      if (!deleted) return res.status(404).json({ error: "Tugas tidak ditemukan" });
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  static async listWorkSchedules(req: Request, res: Response) {
    try {
      const data = await LkhService.listWorkSchedules(req.authUser!.id);
      res.json(data);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  static async createWorkSchedule(req: Request, res: Response) {
    try {
      if (!req.body?.activityTitle?.trim() || !req.body?.startTime || !req.body?.endTime) {
        return res.status(400).json({ error: "Nama kegiatan, jam mulai, dan jam selesai wajib diisi" });
      }
      const employeeId = await resolveActorEmployeeId(req);
      const created = await LkhService.createWorkSchedule(req.authUser!.id, employeeId, req.body);
      res.status(201).json(created);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  static async updateWorkSchedule(req: Request, res: Response) {
    try {
      const updated = await LkhService.updateWorkSchedule(req.authUser!.id, req.params.id, req.body);
      if (!updated) return res.status(404).json({ error: "Jadwal kerja tidak ditemukan" });
      res.json(updated);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  static async deleteWorkSchedule(req: Request, res: Response) {
    try {
      const deleted = await LkhService.deleteWorkSchedule(req.authUser!.id, req.params.id);
      if (!deleted) return res.status(404).json({ error: "Jadwal kerja tidak ditemukan" });
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  // ═══ Manual Notes ═══

  static async listNotes(req: Request, res: Response) {
    try {
      const data = await LkhService.listNotes(req.authUser!.id);
      res.json(data);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  static async createNote(req: Request, res: Response) {
    try {
      if (!req.body?.title?.trim() || !req.body?.content?.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(req.body?.noteDate || "")) {
        return res.status(400).json({ error: "Tanggal, judul, dan isi catatan wajib diisi" });
      }
      const employeeId = await resolveActorEmployeeId(req);
      const created = await LkhService.createNote(req.authUser!.id, employeeId, req.body);
      res.status(201).json(created);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  static async updateNote(req: Request, res: Response) {
    try {
      const updated = await LkhService.updateNote(req.authUser!.id, req.params.id, req.body);
      if (!updated) return res.status(404).json({ error: "Catatan tidak ditemukan" });
      res.json(updated);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  static async deleteNote(req: Request, res: Response) {
    try {
      const deleted = await LkhService.deleteNote(req.authUser!.id, req.params.id);
      if (!deleted) return res.status(404).json({ error: "Catatan tidak ditemukan" });
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  static async convertNote(req: Request, res: Response) {
    try {
      const targetDate = req.body?.entryDate ? String(req.body.entryDate) : undefined;
      if (targetDate && !/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
        return res.status(400).json({ error: "Format tanggal tujuan harus YYYY-MM-DD" });
      }
      const employeeId = await resolveActorEmployeeId(req);
      const result = await LkhService.convertNoteToEntry(req.authUser!.id, employeeId, req.params.id, targetDate);
      if (!result) return res.status(404).json({ error: "Catatan tidak ditemukan" });
      res.status(201).json(result);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  // ═══ Preferences, Profile Supplement & Digital Signature ═══

  static async updatePreferences(req: Request, res: Response) {
    try {
      const updated = await LkhService.upsertPreferences(req.authUser!.id, req.body);
      if (req.body?.phone !== undefined) {
        await db
          .update(employees)
          .set({ phone: req.body.phone ? String(req.body.phone).trim() : null, updatedAt: new Date() })
          .where(eq(employees.userId, req.authUser!.id));
      }
      res.json(updated);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  static async uploadSignature(req: Request, res: Response) {
    try {
      const userId = req.authUser!.id;
      let buffer: Buffer | null = null;

      if (req.file?.buffer) {
        buffer = req.file.buffer;
      } else if (typeof req.body?.dataUrl === "string" && req.body.dataUrl.startsWith("data:image/")) {
        const base64Part = req.body.dataUrl.split(",")[1];
        if (!base64Part) return res.status(400).json({ error: "Format tanda tangan tidak valid" });
        buffer = Buffer.from(base64Part, "base64");
        if (buffer.length > 2 * 1024 * 1024) {
          return res.status(400).json({ error: "Ukuran tanda tangan terlalu besar (maks 2MB)" });
        }
      }

      if (!buffer) {
        return res.status(400).json({ error: "File atau gambar tanda tangan wajib dikirim" });
      }

      const uploadDir = path.join(process.cwd(), "uploads", "signatures");
      if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

      const safeUserId = userId.replace(/[^a-zA-Z0-9_-]/g, "");
      const filename = `sig_${safeUserId}_${Date.now()}.png`;
      const outputPath = path.join(uploadDir, filename);

      await sharp(buffer)
        .resize({ width: 600, height: 240, fit: "inside", withoutEnlargement: true })
        .png({ compressionLevel: 9 })
        .toFile(outputPath);

      const signatureUrl = `/uploads/signatures/${filename}`;
      const result = await LkhService.saveSignatureUrl(userId, signatureUrl);
      const empId = await resolveActorEmployeeId(req);

      await logAuditEvent({
        userId,
        action: "lkh_signature_update",
        targetType: "employees",
        targetId: empId || userId,
        details: JSON.stringify({ signatureUrl }),
        ipAddress: req.ip,
      });

      res.json(result);
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Gagal menyimpan tanda tangan" });
    }
  }

  static async deleteSignature(req: Request, res: Response) {
    try {
      const result = await LkhService.saveSignatureUrl(req.authUser!.id, null);
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  static async updateAdminSettings(req: Request, res: Response) {
    try {
      const entries: Array<[string, string]> = [];
      if (req.body.workingDaysMode === "mon_sat" || req.body.workingDaysMode === "mon_fri") {
        entries.push(["lkh_working_days_mode", req.body.workingDaysMode]);
      }
      if (req.body.verificationEnabled !== undefined) {
        entries.push(["lkh_verification_enabled", req.body.verificationEnabled ? "true" : "false"]);
      }
      if (Array.isArray(req.body.defaultCategories)) {
        entries.push(["lkh_default_categories", JSON.stringify(req.body.defaultCategories)]);
      }
      if (Array.isArray(req.body.agendaStatuses)) {
        entries.push(["lkh_agenda_statuses", JSON.stringify(req.body.agendaStatuses)]);
      }

      for (const [key, value] of entries) {
        await db
          .insert(siteSettings)
          .values({ key, value, group: "lkh" })
          .onConflictDoUpdate({
            target: siteSettings.key,
            set: { value, group: "lkh", updatedAt: new Date() },
          });
      }

      await logAuditEvent({
        userId: req.authUser!.id,
        action: "lkh_admin_settings_update",
        targetType: "settings",
        details: JSON.stringify(Object.fromEntries(entries)),
        ipAddress: req.ip,
      });

      const sys = await LkhService.getInstitutionAndGlobalConfig();
      res.json(sys.globalLkhConfig);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  // ═══ Offline Sync Endpoints ═══

  static async syncPush(req: Request, res: Response) {
    try {
      const employeeId = await resolveActorEmployeeId(req);
      const result = await LkhService.pushSyncBundle(req.authUser!.id, employeeId, req.body || {});
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Gagal sinkronisasi push" });
    }
  }

  static async syncPull(req: Request, res: Response) {
    try {
      const since = parseInt(String(req.body?.since ?? req.query?.since ?? "0"), 10) || 0;
      const result = await LkhService.pullSyncBundle(req.authUser!.id, since);
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Gagal sinkronisasi pull" });
    }
  }

  // ═══ Optional Verification Endpoints ═══

  static async submitMonth(req: Request, res: Response) {
    try {
      const now = new Date();
      const month = Number(req.body?.month || now.getMonth() + 1);
      const year = Number(req.body?.year || now.getFullYear());
      const result = await LkhService.submitMonthEntries(req.authUser!.id, month, year);
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  static async listVerifications(req: Request, res: Response) {
    try {
      const role = req.authUser!.role;
      if (!["admin", "kepala_madrasah", "wakil_kepala", "kepala_tu"].includes(role)) {
        return res.status(403).json({ error: "Akses verifikasi hanya untuk atasan/administrator" });
      }
      const now = new Date();
      const month = Number(req.query?.month || now.getMonth() + 1);
      const year = Number(req.query?.year || now.getFullYear());
      const rows = await LkhService.listTeamVerifications(month, year);
      res.json(rows);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  static async verifyEntry(req: Request, res: Response) {
    try {
      const role = req.authUser!.role;
      if (!["admin", "kepala_madrasah", "wakil_kepala", "kepala_tu"].includes(role)) {
        return res.status(403).json({ error: "Akses verifikasi hanya untuk atasan/administrator" });
      }
      const decision = req.body?.status;
      if (decision !== "approved" && decision !== "revision") {
        return res.status(400).json({ error: "Status verifikasi harus 'approved' atau 'revision'" });
      }
      const updated = await LkhService.verifyEntry(
        req.authUser!.id,
        req.params.id,
        decision,
        req.body?.verificationNote
      );
      if (!updated) return res.status(404).json({ error: "Entri LKH tidak ditemukan" });

      await logAuditEvent({
        userId: req.authUser!.id,
        action: `lkh_verify_${decision}`,
        targetType: "lkh_entries",
        targetId: req.params.id,
        details: JSON.stringify({ targetUserId: updated.userId, verificationNote: req.body?.verificationNote || null }),
        ipAddress: req.ip,
      });

      res.json(updated);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }
}
