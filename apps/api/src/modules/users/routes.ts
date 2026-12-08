import { Router } from "express";
import {
  getAuditLogsHandler,
  getRolesHandler,
  createMasterRoleHandler,
  updateMasterRoleHandler,
  deleteMasterRoleHandler,
  adminSetUserRoleHandler,
  getRoleContextHandler,
  switchActiveRoleHandler,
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

// Authenticated (any logged-in user can select their own role / switch role / set password / read own menu permissions)
router.get("/setup-status", requireAuth(), getSetupStatusHandler);
router.get("/role-context", requireAuth(), getRoleContextHandler);
router.post("/switch-role", requireAuth(), switchActiveRoleHandler);
router.get("/my-permissions", requireAuth(), getMyMenuPermissionsHandler);
router.post("/select-role", requireAuth(), selectOwnRoleHandler);
router.post("/setup-account", requireAuth(), setupAccountHandler);

// Authenticated roles metadata + staff operations
router.get("/roles", requireAuth(), getRolesHandler);
router.get("/audit-logs", requireStaff, getAuditLogsHandler);
router.get("/dropdown", requireStaff, getUsersDropdownHandler);

// Admin only — Master Roles CRUD & User Role Override & Permissions
router.post("/roles", requireAdmin, createMasterRoleHandler);
router.put("/roles/:slug", requireAdmin, updateMasterRoleHandler);
router.delete("/roles/:slug", requireAdmin, deleteMasterRoleHandler);
router.put("/:id/role", requireAdmin, adminSetUserRoleHandler);
router.get("/role-permissions", requireAdmin, getRoleMenuPermissionsHandler);
router.get("/user-permissions", requireAdmin, getUserMenuPermissionsHandler);
router.put("/role-permissions", requireAdmin, updateRoleMenuPermissionsHandler);
router.put("/user-permissions", requireAdmin, updateUserMenuPermissionsHandler);
router.delete("/:id", requireAdmin, deleteUserHandler);

export const usersRoutes = router;
