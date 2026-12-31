import { Router } from "express";
import { WaController } from "./controller";
import { requireStaff } from "../auth/middleware";
import { requireMenuPermission } from "../users/controller";

const router = Router();
const requireWaMenu = [requireStaff, requireMenuPermission("wa-settings")];

// All WA settings routes require staff authentication + "wa-settings" menu permission
router.get("/settings",            ...requireWaMenu, WaController.getSettings);
router.put("/settings",            ...requireWaMenu, WaController.saveSettings);
router.get("/status",              ...requireWaMenu, WaController.getStatus);
router.get("/stats",               ...requireWaMenu, WaController.getStats);
router.get("/logs",                ...requireWaMenu, WaController.getLogs);
router.post("/test",               ...requireWaMenu, WaController.testSend);
router.post("/retry/:logId",       ...requireWaMenu, WaController.retryFailed);
router.get("/coverage",            ...requireWaMenu, WaController.getCoverage);
router.get("/template",            ...requireWaMenu, WaController.getTemplate);
router.put("/template",            ...requireWaMenu, WaController.saveTemplate);
router.post("/template/reset",     ...requireWaMenu, WaController.resetTemplate);
router.post("/template/preview",   ...requireWaMenu, WaController.previewTemplate);
router.get("/diagnose",            ...requireWaMenu, WaController.diagnose);

export default router;
