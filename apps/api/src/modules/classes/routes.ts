import { Router } from "express";
import { ClassController } from "./controller";
import { requireStaff } from "../auth/middleware";

const router = Router();

// Static routes MUST be declared before /:id routes
router.get("/masters", requireStaff, ClassController.getMasters);
router.post("/masters/jurusan", requireStaff, ClassController.createJurusan);
router.put("/masters/jurusan/:id", requireStaff, ClassController.updateJurusan);
router.delete("/masters/jurusan/:id", requireStaff, ClassController.deleteJurusan);

router.get("/unassigned-candidates", requireStaff, ClassController.getUnassignedCandidates);
router.post("/copy-period", requireStaff, ClassController.copyPeriodStructure);
router.post("/auto-distribute", requireStaff, ClassController.autoDistributeCandidates);

// Public / dropdowns
router.get("/", ClassController.getAll);
router.get("/:id", ClassController.getById);

// Protected class CRUD (staff only)
router.post("/", requireStaff, ClassController.create);
router.put("/:id", requireStaff, ClassController.update);
router.delete("/:id", requireStaff, ClassController.delete);

// Anggota Rombel & Pemetaan PPDB/NIS
router.get("/:id/members", requireStaff, ClassController.getMembers);
router.post("/:id/members/assign", requireStaff, ClassController.assignMembers);
router.post("/:id/members/map-candidates", requireStaff, ClassController.mapCandidatesToClass);
router.post("/:id/members/transfer", requireStaff, ClassController.transferMembers);
router.delete("/:id/members/:studentId", requireStaff, ClassController.removeMember);

// Slot Availability (Waktu Kosong Kelas)
router.get("/:id/slot-availability", requireStaff, ClassController.getSlotAvailability);
router.post("/:id/slot-availability/bulk", requireStaff, ClassController.bulkSetSlotAvailability);
router.post("/:id/slot-availability/set-all", requireStaff, ClassController.setAllAvailable);

export default router;
