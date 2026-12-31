import { Router } from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import { AnnouncementController } from "./controller";
import { requireStaff } from "../auth/middleware";
import { requireMenuPermission } from "../users/controller";

const router = Router();

// Configure multer for announcement image upload
const uploadDir = path.join(process.cwd(), 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `announcement_${Date.now()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB max
  fileFilter: (_req, file, cb) => {
    const allowed = /\.(jpg|jpeg|png|svg|webp)$/i;
    if (allowed.test(path.extname(file.originalname))) {
      cb(null, true);
    } else {
      cb(new Error("Only image files are allowed"));
    }
  },
});

// Public
router.get("/active", AnnouncementController.getActive);

// Protected (staff with "announcements" menu access)
const requireAnnouncementsMenu = [requireStaff, requireMenuPermission("announcements")];
router.get("/", ...requireAnnouncementsMenu, AnnouncementController.getAll);
router.post("/", ...requireAnnouncementsMenu, AnnouncementController.create);
router.put("/:id", ...requireAnnouncementsMenu, AnnouncementController.update);
router.delete("/:id", ...requireAnnouncementsMenu, AnnouncementController.delete);
router.patch("/:id/toggle", ...requireAnnouncementsMenu, AnnouncementController.toggleActive);
router.post("/upload", ...requireAnnouncementsMenu, upload.single("image"), AnnouncementController.uploadImage);

export const announcementsRoutes = router;
