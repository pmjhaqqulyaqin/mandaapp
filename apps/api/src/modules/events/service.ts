import { db } from "../../db";
import { schoolEvents } from "../../db/schema";
import { eq, and, gte, lte, desc } from "drizzle-orm";
import { AcademicPeriodService } from "../academic-periods/service";

export class EventService {
  static async getByAcademicYear(academicYear: string) {
    return db
      .select()
      .from(schoolEvents)
      .where(eq(schoolEvents.academicYear, academicYear))
      .orderBy(schoolEvents.eventDate);
  }

  static async getByDateRange(startDate: string, endDate: string) {
    return db
      .select()
      .from(schoolEvents)
      .where(
        and(
          gte(schoolEvents.eventDate, startDate),
          lte(schoolEvents.eventDate, endDate)
        )
      )
      .orderBy(schoolEvents.eventDate);
  }

  static async getAll() {
    return db
      .select()
      .from(schoolEvents)
      .orderBy(desc(schoolEvents.eventDate));
  }

  static async getDistinctYears() {
    const results = await db
      .select({ academicYear: schoolEvents.academicYear })
      .from(schoolEvents)
      .groupBy(schoolEvents.academicYear)
      .orderBy(desc(schoolEvents.academicYear));
    return results.map((r) => r.academicYear);
  }

  static async create(data: {
    title: string;
    description?: string;
    eventDate: string;
    endDate?: string;
    category?: string;
    color?: string;
    academicYear: string;
    createdBy?: string;
  }) {
    await AcademicPeriodService.assertAcademicYearWritable(data.academicYear);
    // Sanitize: convert empty strings to null for optional fields
    const clean = {
      ...data,
      description: data.description || null,
      endDate: data.endDate || null,
      color: data.color || null,
      createdBy: data.createdBy || null,
    };
    const results = await db.insert(schoolEvents).values(clean).returning();
    return results[0];
  }

  static async update(
    id: string,
    data: Partial<{
      title: string;
      description: string;
      eventDate: string;
      endDate: string;
      category: string;
      color: string;
      academicYear: string;
    }>
  ) {
    const [existing] = await db
      .select({ academicYear: schoolEvents.academicYear })
      .from(schoolEvents)
      .where(eq(schoolEvents.id, id))
      .limit(1);
    if (!existing) return undefined;
    await AcademicPeriodService.assertAcademicYearWritable(existing.academicYear);
    if (data.academicYear && data.academicYear !== existing.academicYear) {
      await AcademicPeriodService.assertAcademicYearWritable(data.academicYear);
    }

    // Sanitize: convert empty strings to null for date/optional fields
    const clean: Record<string, any> = { ...data, updatedAt: new Date() };
    if (clean.endDate === '') clean.endDate = null;
    if (clean.description === '') clean.description = null;
    if (clean.color === '') clean.color = null;
    const results = await db
      .update(schoolEvents)
      .set(clean)
      .where(eq(schoolEvents.id, id))
      .returning();
    return results[0];
  }

  static async delete(id: string) {
    const [existing] = await db
      .select({ academicYear: schoolEvents.academicYear })
      .from(schoolEvents)
      .where(eq(schoolEvents.id, id))
      .limit(1);
    if (!existing) return undefined;
    await AcademicPeriodService.assertAcademicYearWritable(existing.academicYear);

    const results = await db
      .delete(schoolEvents)
      .where(eq(schoolEvents.id, id))
      .returning();
    return results[0];
  }
}
