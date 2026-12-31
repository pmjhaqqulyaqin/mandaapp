import { Router } from "express";
import { AcademicPeriodController } from "./controller";
import { requireAuth, requireStaff } from "../auth/middleware";
import { requireMenuPermission } from "../users/controller";

const requirePeriodReader = requireAuth();
const requirePeriodManager = requireMenuPermission("academic-periods");

// Mounted at /api/academic-periods
const academicPeriodsRouter = Router();
academicPeriodsRouter.get("/", requirePeriodReader, AcademicPeriodController.listAll);
academicPeriodsRouter.get("/active", requirePeriodReader, AcademicPeriodController.getActive);
academicPeriodsRouter.post("/", requireStaff, requirePeriodManager, AcademicPeriodController.createYear);
academicPeriodsRouter.put("/:id", requireStaff, requirePeriodManager, AcademicPeriodController.updateYear);
academicPeriodsRouter.put("/:id/activate", requireStaff, requirePeriodManager, AcademicPeriodController.activateYear);
academicPeriodsRouter.put("/semesters/:semesterId/activate", requireStaff, requirePeriodManager, AcademicPeriodController.activateSemester);
academicPeriodsRouter.put("/semesters/:semesterId/lock", requireStaff, requirePeriodManager, AcademicPeriodController.toggleSemesterLock);

// Fase 4: Transition & Promotion Wizard endpoints
academicPeriodsRouter.get("/transition/preview-semester", requireStaff, requirePeriodManager, AcademicPeriodController.previewSemesterTransition);
academicPeriodsRouter.post("/transition/semester-ganjil-to-genap", requireStaff, requirePeriodManager, AcademicPeriodController.executeSemesterGanjilToGenap);
academicPeriodsRouter.get("/transition/preview-year", requireStaff, requirePeriodManager, AcademicPeriodController.previewYearTransition);
academicPeriodsRouter.post("/transition/graduate", requireStaff, requirePeriodManager, AcademicPeriodController.executeYearGraduate);
academicPeriodsRouter.post("/transition/promote", requireStaff, requirePeriodManager, AcademicPeriodController.executeYearPromote);
academicPeriodsRouter.post("/transition/homerooms", requireStaff, requirePeriodManager, AcademicPeriodController.executeYearHomerooms);

// Alias mounted at /api/academic-years (returns flat array for callers expecting Year[])
const academicYearsAliasRouter = Router();
academicYearsAliasRouter.get("/", requirePeriodReader, AcademicPeriodController.listYearsArray);
academicYearsAliasRouter.get("/active", requirePeriodReader, AcademicPeriodController.getActive);
academicYearsAliasRouter.post("/", requireStaff, requirePeriodManager, AcademicPeriodController.createYear);
academicYearsAliasRouter.put("/:id", requireStaff, requirePeriodManager, AcademicPeriodController.updateYear);
academicYearsAliasRouter.put("/:id/activate", requireStaff, requirePeriodManager, AcademicPeriodController.activateYear);

export { academicPeriodsRouter, academicYearsAliasRouter };
