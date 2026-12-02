import { Router } from "express";
import { TracerController } from "./controller";
import { requireStaff } from "../auth/middleware";

import multer from "multer";
import path from "path";

const ALLOWED_TRACER_EXT = /\.(pdf|jpg|jpeg|png|webp)$/i;
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB max
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_TRACER_EXT.test(path.extname(file.originalname))) {
      cb(null, true);
    } else {
      cb(new Error("Hanya file PDF atau gambar (JPG, PNG, WebP) yang diizinkan."));
    }
  },
});
const router = Router();

// Public endpoints
router.post("/:id/responses", TracerController.submitResponse);
router.post("/upload-bukti", upload.single("file"), TracerController.uploadBukti);

// Protected endpoints
router.get("/", requireStaff, TracerController.getAllStudies);
router.post("/", requireStaff, TracerController.createStudy);
router.get("/:id", requireStaff, TracerController.getStudyById);
router.put("/:id", requireStaff, TracerController.updateStudy);
router.delete("/:id", requireStaff, TracerController.deleteStudy);
router.get("/:id/responses", requireStaff, TracerController.getResponses);

export const tracerRoutes = router;
