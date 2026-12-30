import { Router } from "express";
import { SubjectController } from "./controller";
import { requireStaff } from "../auth/middleware";
import { requireMenuPermission } from "../users/controller";

const router = Router();

// Staff can view subjects
router.get("/", requireStaff, SubjectController.getAll);
router.get("/:id", requireStaff, SubjectController.getById);

// Admin & user/role yang diberi akses menu Master Mapel ("subjects") dapat mengelola mapel
router.post("/", requireStaff, requireMenuPermission("subjects"), SubjectController.create);
router.put("/:id", requireStaff, requireMenuPermission("subjects"), SubjectController.update);
router.delete("/:id", requireStaff, requireMenuPermission("subjects"), SubjectController.delete);

// Slot Availability (Waktu Kosong Mapel)
router.get("/:id/slot-availability", requireStaff, SubjectController.getSlotAvailability);
router.post("/:id/slot-availability/bulk", requireStaff, requireMenuPermission("subjects"), SubjectController.bulkSetSlotAvailability);
router.post("/:id/slot-availability/set-all", requireStaff, requireMenuPermission("subjects"), SubjectController.setAllAvailable);

export default router;
