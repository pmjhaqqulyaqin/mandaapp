import { Router } from "express";
import multer from "multer";
import { requireAdminOrLeadership, requireStaff } from "../auth/middleware";
import { LkhController } from "./controller";

const router = Router();
const uploadSignature = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith("image/")) cb(null, true);
    else cb(new Error("Hanya file gambar PNG/JPG/WebP yang diizinkan untuk tanda tangan"));
  },
});

router.use(requireStaff);

// Bootstrap, monthly dashboard, and multi-source date aggregator
router.get("/bootstrap", LkhController.bootstrap);
router.get("/dashboard", LkhController.dashboard);
router.get("/sources", LkhController.sources);

// LKH entries (Laporan Kinerja Harian)
router.get("/entries", LkhController.listEntries);
router.post("/entries", LkhController.upsertEntries);
router.put("/entries/:id", LkhController.updateEntry);
router.delete("/entries/:id", LkhController.deleteEntry);
router.post("/entries/:id/duplicate", LkhController.duplicateEntry);

// Templates
router.get("/templates", LkhController.listTemplates);
router.post("/templates", LkhController.createTemplate);
router.put("/templates/:id", LkhController.updateTemplate);
router.delete("/templates/:id", LkhController.deleteTemplate);
router.post("/templates/:id/duplicate", LkhController.duplicateTemplate);

// Personal Agendas
router.get("/agendas", LkhController.listAgendas);
router.post("/agendas", LkhController.createAgenda);
router.put("/agendas/:id", LkhController.updateAgenda);
router.delete("/agendas/:id", LkhController.deleteAgenda);

// Additional Tasks & Staff Work Schedules
router.get("/tasks", LkhController.listTasks);
router.post("/tasks", LkhController.createTask);
router.put("/tasks/:id", LkhController.updateTask);
router.delete("/tasks/:id", LkhController.deleteTask);

router.get("/work-schedules", LkhController.listWorkSchedules);
router.post("/work-schedules", LkhController.createWorkSchedule);
router.put("/work-schedules/:id", LkhController.updateWorkSchedule);
router.delete("/work-schedules/:id", LkhController.deleteWorkSchedule);

// Manual Notes
router.get("/notes", LkhController.listNotes);
router.post("/notes", LkhController.createNote);
router.put("/notes/:id", LkhController.updateNote);
router.delete("/notes/:id", LkhController.deleteNote);
router.post("/notes/:id/convert", LkhController.convertNote);

// Preferences & Digital Signature
router.put("/preferences", LkhController.updatePreferences);
router.post("/signature", uploadSignature.single("signature"), LkhController.uploadSignature);
router.delete("/signature", LkhController.deleteSignature);

// Global Admin & Pimpinan LKH Configuration
router.put("/admin/settings", requireAdminOrLeadership, LkhController.updateAdminSettings);

// Batch Offline Sync
router.post("/sync/push", LkhController.syncPush);
router.post("/sync/pull", LkhController.syncPull);

// Optional Verification Workflow
router.post("/entries/submit-month", LkhController.submitMonth);
router.get("/verifications", LkhController.listVerifications);
router.post("/entries/:id/verify", LkhController.verifyEntry);

export const lkhRoutes = router;
