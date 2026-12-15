import { Router } from "express";
import { JurnalController } from "./controller";
import { requireStaff } from "../auth/middleware";
import multer from "multer";
import path from "path";
import { randomUUID } from "crypto";

// Reuse upload config pattern from system module
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, path.join(process.cwd(), "uploads")),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `jurnal-${randomUUID()}${ext}`);
  },
});
const upload = multer({ storage, limits: { fileSize: 20 * 1024 * 1024 } }); // 20MB max
const memoryUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } }); // 5MB for Excel

const router = Router();

// SEC-06: All jurnal routes require staff authentication
router.use(requireStaff);

// Teaching Subjects (Jadwal Mengajar)
router.get("/schedule-today", JurnalController.getScheduleToday);
router.get("/teaching-subjects", JurnalController.getTeachingSubjects);
router.post("/teaching-subjects", JurnalController.createTeachingSubject);
router.put("/teaching-subjects/:id", JurnalController.updateTeachingSubject);
router.delete("/teaching-subjects/:id", JurnalController.deleteTeachingSubject);
router.post("/teaching-subjects/bulk", JurnalController.bulkCreateTeachingSubjects);
router.get("/teaching-subjects/template", JurnalController.downloadTemplate);
router.post("/teaching-subjects/import", memoryUpload.single("file"), JurnalController.importExcel);

// Teacher Codes
router.get("/teacher-codes", JurnalController.getTeacherCodes);
router.put("/teacher-codes", JurnalController.updateTeacherCodes);

// Mapel Codes
router.get("/mapel-codes", JurnalController.getMapelCodes);
router.put("/mapel-codes", JurnalController.upsertMapelCodes);
router.delete("/mapel-codes/:id", JurnalController.deleteMapelCode);

// Jurnal Entries
router.get("/entries", JurnalController.getJurnalEntries);
router.post("/entries", JurnalController.createJurnalEntry);
router.get("/entries/:id", JurnalController.getJurnalById);
router.put("/entries/:id", JurnalController.updateJurnalEntry);
router.delete("/entries/:id", JurnalController.deleteJurnalEntry);
router.post("/entries/:id/submit", JurnalController.submitJurnal);
router.put("/entries/:id/submit", JurnalController.submitJurnal);
router.post("/entries/:id/approve", JurnalController.approveJurnal);
router.post("/entries/:id/reject", JurnalController.rejectJurnal);

// Student Attendance per Mapel
router.get("/entries/:id/attendance", JurnalController.getStudentAttendance);
router.post("/entries/:id/attendance", JurnalController.saveStudentAttendance);
router.get("/class-students/:classId", JurnalController.getClassStudents);

// Attachments
router.post("/attachments", upload.single("file"), JurnalController.addAttachment);
router.delete("/attachments/:id", JurnalController.deleteAttachment);

// Monitoring & Recap
router.get("/monitoring", JurnalController.getMonitoring);
router.get("/recap", JurnalController.getRecap);
router.get("/recap/export-pdf", JurnalController.exportRecapPdf);
router.get("/recap/export-excel", JurnalController.exportRecapExcel);

// Templates
router.get("/templates", JurnalController.getTemplates);
router.post("/templates", JurnalController.createTemplate);
router.post("/templates/:id/use", JurnalController.useTemplate);
router.delete("/templates/:id", JurnalController.deleteTemplate);

// Time Slots (Kelola Waktu Pelajaran)
router.get("/time-slots", JurnalController.getTimeSlots);
router.put("/time-slots", JurnalController.upsertTimeSlots);
router.post("/time-slots/copy", JurnalController.copyTimeSlots);
router.delete("/time-slots/:id", JurnalController.deleteTimeSlot);

// Teaching Methods (Shared metode pembelajaran)
router.get("/methods", JurnalController.getTeachingMethods);
router.post("/methods", JurnalController.createTeachingMethod);

// Reports (Download)
router.get("/report/daily-class", JurnalController.downloadDailyClassReport);
router.get("/report/daily-class-pdf", JurnalController.downloadDailyClassReportPdf);

export const jurnalRoutes = router;
