import { Router } from "express";
import { ContactController } from "./controller";
import { requireStaff } from "../auth/middleware";
import { requireMenuPermission } from "../users/controller";

const router = Router();

// Public - anyone can submit contact form
router.post("/", ContactController.submit);

// Protected (staff with "contacts" menu access) - view messages
router.get("/", requireStaff, requireMenuPermission("contacts"), ContactController.getAll);

export const contactsRoutes = router;
