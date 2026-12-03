import { Router } from "express";
import {
  getAuditLogsHandler,
  getRolesHandler,
  selectOwnRoleHandler,
  getSetupStatusHandler,
  setupAccountHandler,
  getMyMenuPermissionsHandler,
  getRoleMenuPermissionsHandler,
  updateRoleMenuPermissionsHandler,
  getUserMenuPermissionsHandler,
  updateUserMenuPermissionsHandler,
  getUsersDropdownHandler,
  deleteUserHandler,
} from "./controller";
import { requireAuth, requireAdmin, requireStaff } from "../auth/middleware";

const router = Router();

// Authenticated (any logged-in user can select their own role / set password / read own menu permissions)
router.get("/setup-status", requireAuth(), getSetupStatusHandler);
router.get("/my-permissions", requireAuth(), getMyMenuPermissionsHandler);
router.post("/select-role", requireAuth(), selectOwnRoleHandler);
router.post("/setup-account", requireAuth(), setupAccountHandler);

// Staff only
router.get("/audit-logs", requireStaff, getAuditLogsHandler);
router.get("/roles", requireStaff, getRolesHandler);
router.get("/dropdown", requireStaff, getUsersDropdownHandler);

// Admin only
router.get("/role-permissions", requireAdmin, getRoleMenuPermissionsHandler);
router.get("/user-permissions", requireAdmin, getUserMenuPermissionsHandler);
router.put("/role-permissions", requireAdmin, updateRoleMenuPermissionsHandler);
router.put("/user-permissions", requireAdmin, updateUserMenuPermissionsHandler);
router.delete("/:id", requireAdmin, deleteUserHandler);

export const usersRoutes = router;
