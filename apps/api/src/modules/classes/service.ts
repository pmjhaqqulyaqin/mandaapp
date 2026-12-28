import { db } from "../../db";
import { academicYears, classes, classHomeroomAssignments, employees, classSlotAvailability } from "../../db/schema";
import { and, eq } from "drizzle-orm";
import { syncEmployeeAndUserRole, validateHomeroomCandidate } from "../users/roleSyncService";
import {
  getSystemActivePeriodKey,
  normalizeSemesterKey,
  upsertClassHomeroomForPeriod,
} from "../academic-periods/enrollmentSync";
import { AcademicPeriodService } from "../academic-periods/service";

export class ClassService {
  static async getAllClasses(periodFilter?: { academicYearId?: string; semester?: string }) {
    const baseRows = await db
      .select({
        id: classes.id,
        name: classes.name,
        homeroomTeacherId: classes.homeroomTeacherId,
        homeroomTeacherName: employees.name,
        lunchBreakStart: classes.lunchBreakStart,
        lunchBreakEnd: classes.lunchBreakEnd,
        minLessonsPerDay: classes.minLessonsPerDay,
        maxLessonsPerDay: classes.maxLessonsPerDay,
        numTeachingDays: classes.numTeachingDays,
        createdAt: classes.createdAt,
        updatedAt: classes.updatedAt
      })
      .from(classes)
      .leftJoin(employees, eq(classes.homeroomTeacherId, employees.id));

    const active = await getSystemActivePeriodKey();
    const targetAyId = periodFilter?.academicYearId || active?.academicYearId;
    const targetSem = periodFilter?.semester ? normalizeSemesterKey(periodFilter.semester) : active?.semester;
    if (!targetAyId || !targetSem) {
      return baseRows;
    }

    const periodRows = await db
      .select({
        classId: classHomeroomAssignments.classId,
        employeeId: classHomeroomAssignments.employeeId,
        employeeName: employees.name,
        isActive: classHomeroomAssignments.isActive,
      })
      .from(classHomeroomAssignments)
      .leftJoin(employees, eq(classHomeroomAssignments.employeeId, employees.id))
      .where(
        and(
          eq(classHomeroomAssignments.academicYearId, targetAyId),
          eq(classHomeroomAssignments.semester, targetSem)
        )
      );

    if (periodRows.length === 0) {
      return baseRows;
    }

    const periodMap = new Map(periodRows.map((r) => [r.classId, r]));
    return baseRows.map((cls) => {
      const assigned = periodMap.get(cls.id);
      if (!assigned) return cls;
      return {
        ...cls,
        homeroomTeacherId: assigned.isActive ? assigned.employeeId : null,
        homeroomTeacherName: assigned.isActive ? assigned.employeeName : null,
      };
    });
  }

  static async getClassById(id: string) {
    const results = await db.select().from(classes).where(eq(classes.id, id));
    return results[0] || null;
  }

  static async createClass(data: { name: string; homeroomTeacherId?: string | null; academicYearId?: string; semester?: string }) {
    const teacherId = data.homeroomTeacherId || null;
    const active = await getSystemActivePeriodKey();
    const targetAyId = data.academicYearId || active?.academicYearId;
    const targetSem = data.semester ? normalizeSemesterKey(data.semester) : active?.semester;
    const isTargetingActivePeriod =
      !active || !targetAyId || (targetAyId === active.academicYearId && targetSem === active.semester);

    if (targetAyId && targetSem) {
      await AcademicPeriodService.assertSemesterUnlocked({ academicYearId: targetAyId, semester: targetSem });
    }
    if (teacherId) {
      await validateHomeroomCandidate(teacherId, undefined, targetAyId && targetSem ? { academicYearId: targetAyId, semester: targetSem } : undefined);
    }

    const { academicYearId: _ay, semester: _sem, ...insertPayload } = data;
    const results = await db
      .insert(classes)
      .values({ ...insertPayload, homeroomTeacherId: isTargetingActivePeriod ? teacherId : null })
      .returning();
    const created = results[0];

    if (created && targetAyId && targetSem && teacherId) {
      await upsertClassHomeroomForPeriod({
        classId: created.id,
        employeeId: teacherId,
        academicYearId: targetAyId,
        semester: targetSem,
      });
    }
    if (created && isTargetingActivePeriod && teacherId) {
      await syncEmployeeAndUserRole(teacherId);
    }
    return created;
  }

  static async updateClass(id: string, data: any) {
    const existing = await this.getClassById(id);
    if (!existing) return null;

    const active = await getSystemActivePeriodKey();
    const targetAyId = data.academicYearId || active?.academicYearId;
    const targetSem = data.semester ? normalizeSemesterKey(data.semester) : active?.semester;
    const isTargetingActivePeriod =
      !active || !targetAyId || (targetAyId === active.academicYearId && targetSem === active.semester);

    if ("homeroomTeacherId" in data && targetAyId && targetSem) {
      await AcademicPeriodService.assertSemesterUnlocked({ academicYearId: targetAyId, semester: targetSem });
    }

    const { academicYearId: _ay, semester: _sem, ...rest } = data;
    const payload: any = { ...rest, updatedAt: new Date() };
    let nextTeacherId: string | null | undefined = undefined;
    let prevTeacherId: string | null = existing.homeroomTeacherId;

    if ("homeroomTeacherId" in data) {
      nextTeacherId = data.homeroomTeacherId || null;
      if (targetAyId && targetSem) {
        const [curAssign] = await db
          .select({ employeeId: classHomeroomAssignments.employeeId })
          .from(classHomeroomAssignments)
          .where(
            and(
              eq(classHomeroomAssignments.classId, id),
              eq(classHomeroomAssignments.academicYearId, targetAyId),
              eq(classHomeroomAssignments.semester, targetSem)
            )
          )
          .limit(1);
        if (curAssign) prevTeacherId = curAssign.employeeId;
      }

      if (nextTeacherId && nextTeacherId !== prevTeacherId) {
        await validateHomeroomCandidate(
          nextTeacherId,
          id,
          targetAyId && targetSem ? { academicYearId: targetAyId, semester: targetSem } : undefined
        );
      }
      if (!isTargetingActivePeriod) {
        delete payload.homeroomTeacherId;
      } else {
        payload.homeroomTeacherId = nextTeacherId;
      }
    }

    const results = await db.update(classes).set(payload).where(eq(classes.id, id)).returning();
    const updated = results[0];

    if ("homeroomTeacherId" in data && targetAyId && targetSem) {
      await upsertClassHomeroomForPeriod({
        classId: id,
        employeeId: nextTeacherId ?? null,
        academicYearId: targetAyId,
        semester: targetSem,
      });
    }

    if (isTargetingActivePeriod && "homeroomTeacherId" in data) {
      const idsToSync = new Set<string>();
      if (existing.homeroomTeacherId) idsToSync.add(existing.homeroomTeacherId);
      if (prevTeacherId) idsToSync.add(prevTeacherId);
      if (nextTeacherId) idsToSync.add(nextTeacherId);
      for (const empId of idsToSync) {
        await syncEmployeeAndUserRole(empId);
      }
    }

    return updated;
  }

  static async deleteClass(id: string) {
    const existing = await this.getClassById(id);
    const results = await db.delete(classes).where(eq(classes.id, id)).returning();
    const deleted = results[0];
    if (existing?.homeroomTeacherId) {
      await syncEmployeeAndUserRole(existing.homeroomTeacherId);
    }
    return deleted;
  }

  // ═══ Class Slot Availability (Waktu Kosong Kelas) ═════════════════════════

  static async getSlotAvailability(classId: string) {
    return db.select({
      id: classSlotAvailability.id,
      classId: classSlotAvailability.classId,
      dayOfWeek: classSlotAvailability.dayOfWeek,
      jamKe: classSlotAvailability.jamKe,
      status: classSlotAvailability.status,
      reason: classSlotAvailability.reason,
    })
      .from(classSlotAvailability)
      .where(eq(classSlotAvailability.classId, classId))
      .orderBy(classSlotAvailability.dayOfWeek, classSlotAvailability.jamKe);
  }

  static async bulkSetSlotAvailability(
    classId: string,
    slots: { dayOfWeek: number; jamKe: number; status: string; reason?: string }[]
  ) {
    await db.delete(classSlotAvailability).where(
      eq(classSlotAvailability.classId, classId)
    );
    const nonDefault = slots.filter(s => s.status !== 'available');
    if (nonDefault.length === 0) return { count: 0, message: 'Semua slot tersedia (default)' };
    const values = nonDefault.map(s => ({
      classId,
      dayOfWeek: s.dayOfWeek,
      jamKe: s.jamKe,
      status: s.status,
      reason: s.reason || null,
    }));
    await db.insert(classSlotAvailability).values(values);
    return { count: nonDefault.length, message: `${nonDefault.length} slot constraint disimpan` };
  }

  static async setAllAvailable(classId: string) {
    const result = await db.delete(classSlotAvailability).where(
      eq(classSlotAvailability.classId, classId)
    ).returning();
    return { cleared: result.length, message: `${result.length} constraint dihapus` };
  }
}
