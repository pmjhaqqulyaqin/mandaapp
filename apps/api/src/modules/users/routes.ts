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
  listUsersHandler,
  createUserHandler,
  setUserPasswordHandler,
  banUserHandler,
  unbanUserHandler,
  listUserSessionsHandler,
  revokeSessionByIdHandler,
  revokeAllUserSessionsHandler,
  getMyMenuUsageHandler,
  trackMyMenuUsageHandler,
  requireMenuPermission,
} from "./controller";
import { requireAuth, requireStaff } from "../auth/middleware";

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

// Authenticated roles metadata + staff dropdown
router.get("/roles", requireAuth(), getRolesHandler);
router.get("/dropdown", requireStaff, getUsersDropdownHandler);

// Staff with "users" menu access (enforces anti-privilege-escalation against Super Admin targets in controller)
const requireUsersMenu = [requireStaff, requireMenuPermission("users")];

router.get("/audit-logs", ...requireUsersMenu, getAuditLogsHandler);
router.get("/registrations", ...requireUsersMenu, getRegistrationsHandler);
router.post("/registrations/:id/approve", ...requireUsersMenu, approveRegistrationHandler);
router.post("/registrations/:id/reject", ...requireUsersMenu, rejectRegistrationHandler);
router.post("/roles", ...requireUsersMenu, createMasterRoleHandler);
router.put("/roles/:slug", ...requireUsersMenu, updateMasterRoleHandler);
router.delete("/roles/:slug", ...requireUsersMenu, deleteMasterRoleHandler);
router.get("/role-permissions", ...requireUsersMenu, getRoleMenuPermissionsHandler);
router.get("/user-permissions", ...requireUsersMenu, getUserMenuPermissionsHandler);
router.put("/role-permissions", ...requireUsersMenu, updateRoleMenuPermissionsHandler);
router.put("/user-permissions", ...requireUsersMenu, updateUserMenuPermissionsHandler);
router.delete("/sessions/:sessionId", ...requireUsersMenu, revokeSessionByIdHandler);

router.get("/", ...requireUsersMenu, listUsersHandler);
router.post("/", ...requireUsersMenu, createUserHandler);
router.put("/:id/role", ...requireUsersMenu, adminSetUserRoleHandler);
router.put("/:id/password", ...requireUsersMenu, setUserPasswordHandler);
router.post("/:id/ban", ...requireUsersMenu, banUserHandler);
router.post("/:id/unban", ...requireUsersMenu, unbanUserHandler);
router.get("/:id/sessions", ...requireUsersMenu, listUserSessionsHandler);
router.delete("/:id/sessions", ...requireUsersMenu, revokeAllUserSessionsHandler);
router.delete("/:id", ...requireUsersMenu, deleteUserHandler);

export const usersRoutes = router;
