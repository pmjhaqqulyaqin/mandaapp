import { Router } from "express";
import { ParentPortalController } from "./controller";
import { requireAuth, requireStaff } from "../auth/middleware";

const router = Router();

const requireParent = requireAuth(["orang_tua"]);
const requireAccountManager = requireAuth([
  "admin",
  "kepala_madrasah",
  "wakil_kepala",
  "kepala_tu",
  "pegawai_tu",
  "operator",
]);

// ─── Public Login Endpoint ───────────────────────────────────
router.post("/login", ParentPortalController.login);

// ─── Parent Endpoints ────────────────────────────────────────
router.post("/pair", requireParent, ParentPortalController.pairChild);
router.post("/change-password", requireParent, ParentPortalController.changePassword);
router.get("/children", requireParent, ParentPortalController.getChildren);
router.get("/student/:studentId", requireParent, ParentPortalController.getStudentDetail);
router.get("/student/:studentId/attendance", requireParent, ParentPortalController.getAttendance);
router.get("/student/:studentId/jurnal", requireParent, ParentPortalController.getJurnal);
router.get("/student/:studentId/schedule", requireParent, ParentPortalController.getSchedule);
router.get("/student/:studentId/trend", requireParent, ParentPortalController.getWeeklyTrend);
router.delete("/link/:linkId", requireParent, ParentPortalController.unlinkChild);
router.put("/link/:linkId/notification", requireParent, ParentPortalController.updateNotification);

// ─── Admin Endpoints ─────────────────────────────────────────
router.get("/admin/student/:studentId/parents", requireStaff, ParentPortalController.getLinksForStudent);
router.get("/admin/notif-settings", requireStaff, ParentPortalController.getNotifSettings);
router.put("/admin/notif-settings", requireStaff, ParentPortalController.updateNotifSettings);

router.get("/admin/accounts", requireAccountManager, ParentPortalController.getAccounts);
router.post("/admin/accounts-lookup", requireAccountManager, ParentPortalController.lookupAccounts);
router.post("/admin/generate-accounts", requireAccountManager, ParentPortalController.generateAccounts);
router.put("/admin/reset-password", requireAccountManager, ParentPortalController.resetPassword);
router.delete("/admin/account/:linkId", requireAccountManager, ParentPortalController.deleteAccount);

export const parentPortalRoutes = router;
