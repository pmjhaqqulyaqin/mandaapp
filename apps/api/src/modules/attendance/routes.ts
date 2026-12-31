import { Router } from "express";
import { AttendanceController } from "./controller";
import { requireStaff, requireAdminOrLeadership } from "../auth/middleware";

const router = Router();

// ─── Public endpoint (NO AUTH - for gate scanner devices) ─────────────────
router.post("/scan", AttendanceController.scan);

// ─── Stats & Log (public read for scanner dashboard) ─────────────────────
router.get("/today/stats", AttendanceController.getStatsToday);
router.get("/today/log", AttendanceController.getLogToday);
router.get("/today/belum", AttendanceController.getBelumList);
router.get("/today/belum-export", requireStaff, AttendanceController.getBelumAbsenExportData);
router.get("/today/belum-export-xlsx", requireStaff, AttendanceController.exportBelumAbsenExcel);

router.post("/retroactive-fill", requireAdminOrLeadership, AttendanceController.retroactiveFillHadir);
router.post("/manual/bulk", requireStaff, AttendanceController.manualBulkInput);
router.post("/manual", requireStaff, AttendanceController.manualInput);
router.get("/weekly-stats", requireStaff, AttendanceController.getWeeklyStats);
router.get("/recap/daily", requireStaff, AttendanceController.getRecapDaily);
router.get("/recap/monthly", requireStaff, AttendanceController.getRecapMonthly);
router.get("/recap/export-excel", requireStaff, AttendanceController.exportRecapLengkapExcel);
router.get("/recap/semester", requireStaff, AttendanceController.getSemesterRecap);
router.get("/recap/semester-export", requireStaff, AttendanceController.exportSemesterExcel);
router.get("/student/:id", requireStaff, AttendanceController.getStudentHistory);

// ─── Settings (Admin + Pimpinan) ──────────────────────────────────────────
// NOTE: Settings routes MUST be defined BEFORE /:id to prevent Express
// from matching "/settings" as a parameter value for /:id
router.get("/settings", requireStaff, AttendanceController.getSettings);
router.put("/settings", requireAdminOrLeadership, AttendanceController.updateSettings);

router.put("/:id", requireStaff, AttendanceController.updateRecord);
router.delete("/:id", requireStaff, AttendanceController.deleteRecord);

export const attendanceRoutes = router;
