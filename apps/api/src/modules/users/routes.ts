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
  submitPegawaiRegistrationHandler,
  cancelPegawaiRegistrationHandler,
  getRegistrationsHandler,
  approveRegistrationHandler,
  rejectRegistrationHandler,
  getMyMenuPermissionsHandler,
  getRoleMenuPermissionsHandler,
  updateRoleMenuPermissionsHandler,
  getUserMenuPermissionsHandler,
  updateUserMenuPermissionsHandler,
  getUsersDropdownHandler,
  deleteUserHandler,
  getMyMenuUsageHandler,
  trackMyMenuUsageHandler,
} from "./controller";
import { requireAuth, requireAdmin, requireStaff } from "../auth/middleware";

const router = Router();

// Authenticated (onboarding / approval wait / role context / switch role / set password / read own menu permissions)
router.get("/setup-status", requireAuth(), getSetupStatusHandler);
router.post("/submit-registration", requireAuth(), submitPegawaiRegistrationHandler);
router.post("/cancel-registration", requireAuth(), cancelPegawaiRegistrationHandler);
router.get("/role-context", requireAuth(), getRoleContextHandler);
router.post("/switch-role", requireAuth(), switchActiveRoleHandler);
router.get("/my-permissions", requireAuth(), getMyMenuPermissionsHandler);
router.get("/menu-usage", requireAuth(), getMyMenuUsageHandler);
router.post("/menu-usage/track", requireAuth(), trackMyMenuUsageHandler);
router.post("/select-role", requireAuth(), selectOwnRoleHandler);
router.post("/setup-account", requireAuth(), setupAccountHandler);

// Authenticated roles metadata + staff operations
router.get("/roles", requireAuth(), getRolesHandler);
router.get("/audit-logs", requireStaff, getAuditLogsHandler);
router.get("/dropdown", requireStaff, getUsersDropdownHandler);

// Admin only — Pegawai Registration Approval, Master Roles CRUD & Permissions
router.get("/registrations", requireAdmin, getRegistrationsHandler);
router.post("/registrations/:id/approve", requireAdmin, approveRegistrationHandler);
router.post("/registrations/:id/reject", requireAdmin, rejectRegistrationHandler);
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
