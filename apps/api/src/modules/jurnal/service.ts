import { db } from "../../db";
import {
  teachingSubjects, jurnalEntries, jurnalStudentAttendance,
  jurnalAttachments, jurnalTemplates, employees, classes,
  studentProfiles, attendanceRecords, jurnalTimeSlots, teachingMethods, siteSettings, masterSubjects,
  academicYears, schoolEvents, lkhAgendas
} from "../../db/schema";
import { eq, and, desc, count, sql, inArray, or, ilike, isNull } from "drizzle-orm";
import { AcademicPeriodService } from "../academic-periods/service";
import { getStudentsByClassAndPeriod } from "../academic-periods/enrollmentSync";

async function assertTeachingSubjectUnlocked(teachingSubjectId?: string | null) {
  if (!teachingSubjectId) return;
  const [ts] = await db
    .select({ tahunAjaran: teachingSubjects.tahunAjaran, semester: teachingSubjects.semester })
    .from(teachingSubjects)
    .where(eq(teachingSubjects.id, teachingSubjectId))
    .limit(1);
  if (ts?.tahunAjaran || ts?.semester) {
    await AcademicPeriodService.assertSemesterUnlocked({
      tahunAjaran: ts.tahunAjaran,
      semester: ts.semester,
    });
  }
}

const DAY_LABELS_ID = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const ISO_DAY_ORDER = [1, 2, 3, 4, 5, 6, 0]; // Senin .. Minggu

function normalizeDateYmd(d: unknown): string {
  if (!d) return "";
  if (d instanceof Date) {
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  }
  return String(d).split("T")[0];
}

function parseYmdToLocalDate(ymd: string): Date | null {
  const clean = normalizeDateYmd(ymd);
  const parts = clean.split("-").map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return null;
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

function formatLocalDateYmd(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export interface JurnalRecapFilters {
  dateFrom: string;
  dateTo: string;
  teacherId?: string;
  classId?: string;
  subjectId?: string;
  status?: string;
  academicYearId?: string;
  semester?: string;
}

export class JurnalService {

  static async getEmployeeByUserId(userId: string) {
    const [emp] = await db.select({
      id: employees.id,
      name: employees.name,
      nip: employees.nip,
      type: employees.type,
      userId: employees.userId,
    })
      .from(employees)
      .where(eq(employees.userId, userId))
      .limit(1);
    return emp || null;
  }

  // ─── Teaching Subjects ────────────────────────────────────────────────

  static async getTeachingSubjects(filters?: { employeeId?: string; classId?: string; dayOfWeek?: number }) {
    const conditions: any[] = [eq(teachingSubjects.isActive, true)];
    if (filters?.employeeId) conditions.push(eq(teachingSubjects.employeeId, filters.employeeId));
    if (filters?.classId) conditions.push(eq(teachingSubjects.classId, filters.classId));
    if (filters?.dayOfWeek) conditions.push(eq(teachingSubjects.dayOfWeek, filters.dayOfWeek));

    return db.select({
      id: teachingSubjects.id,
      employeeId: teachingSubjects.employeeId,
      employeeName: employees.name,
      classId: teachingSubjects.classId,
      className: classes.name,
      subjectId: teachingSubjects.subjectId,
      subjectName: masterSubjects.nama,
      dayOfWeek: teachingSubjects.dayOfWeek,
      jamKe: teachingSubjects.jamKe,
      waktuMulai: teachingSubjects.waktuMulai,
      waktuSelesai: teachingSubjects.waktuSelesai,
      semester: teachingSubjects.semester,
      tahunAjaran: teachingSubjects.tahunAjaran,
    })
      .from(teachingSubjects)
      .leftJoin(employees, eq(teachingSubjects.employeeId, employees.id))
      .leftJoin(classes, eq(teachingSubjects.classId, classes.id))
      .leftJoin(masterSubjects, eq(teachingSubjects.subjectId, masterSubjects.id))
      .where(and(...conditions))
      .orderBy(teachingSubjects.dayOfWeek, teachingSubjects.jamKe);
  }

  static async getScheduleToday(employeeId: string, clientDate?: string) {
    // Use client-provided date to avoid server timezone mismatch
    // clientDate should be "YYYY-MM-DD" from the client's local timezone
    const today = clientDate || new Date().toISOString().split("T")[0];
    // Derive day-of-week from the date string (timezone-safe)
    const [y, m, d] = today.split("-").map(Number);
    const jsDay = new Date(y, m - 1, d).getDay(); // 0=Sunday, 1=Monday...
    if (jsDay === 0) return { schedule: [], deadlineMode: 'waktu_tertentu', deadlineTime: '17:00' };

    // Get active academic period (tahunAjaran + semester) to filter current schedules cleanly
    const activePeriod = await AcademicPeriodService.getActivePeriod();

    const conditions: any[] = [
      eq(teachingSubjects.employeeId, employeeId),
      eq(teachingSubjects.dayOfWeek, jsDay),
      eq(teachingSubjects.isActive, true),
    ];
    // Filter by active academic year's tahunAjaran
    if (activePeriod.tahunAjaran) {
      conditions.push(eq(teachingSubjects.tahunAjaran, activePeriod.tahunAjaran));
      // Filter by active semester only when semester-tagged rows already exist for this year
      const hasSemesterTagged = await db
        .select({ id: teachingSubjects.id })
        .from(teachingSubjects)
        .where(
          and(
            eq(teachingSubjects.isActive, true),
            eq(teachingSubjects.tahunAjaran, activePeriod.tahunAjaran),
            sql`LOWER(${teachingSubjects.semester}) = LOWER(${activePeriod.semester})`
          )
        )
        .limit(1);
      if (hasSemesterTagged.length > 0) {
        conditions.push(
          sql`(${teachingSubjects.semester} IS NULL OR LOWER(${teachingSubjects.semester}) = LOWER(${activePeriod.semester}))`
        );
      }
    }

    const results = await db.select({
      id: teachingSubjects.id,
      classId: teachingSubjects.classId,
      className: classes.name,
      subjectId: teachingSubjects.subjectId,
      subjectName: masterSubjects.nama,
      jamKe: teachingSubjects.jamKe,
      waktuMulai: teachingSubjects.waktuMulai,
      waktuSelesai: teachingSubjects.waktuSelesai,
    })
      .from(teachingSubjects)
      .leftJoin(classes, eq(teachingSubjects.classId, classes.id))
      .leftJoin(masterSubjects, eq(teachingSubjects.subjectId, masterSubjects.id))
      .where(and(...conditions))
      .orderBy(teachingSubjects.jamKe);

    const todayJurnals = await db.select({ teachingSubjectId: jurnalEntries.teachingSubjectId })
      .from(jurnalEntries)
      .where(and(eq(jurnalEntries.teacherId, employeeId), eq(jurnalEntries.date, today)));
    const filledIds = new Set(todayJurnals.map(j => j.teachingSubjectId));

    // Fetch deadline settings
    const deadlineSettings = await db.select({ key: siteSettings.key, value: siteSettings.value })
      .from(siteSettings)
      .where(sql`${siteSettings.key} IN ('jurnal_deadline_mode', 'jurnal_deadline_time')`);
    
    const settingsMap: Record<string, string> = {};
    for (const s of deadlineSettings) { if (s.key && s.value) settingsMap[s.key] = s.value; }

    // ── Merge consecutive same-subject same-class slots ──
    // Parse jamKe to get numeric start value for sorting/merging
    const parseJamStart = (jamKe: string | null): number => {
      if (!jamKe) return 0;
      const n = parseInt(jamKe.split('-')[0]);
      return isNaN(n) ? 0 : n;
    };
    const parseJamEnd = (jamKe: string | null): number => {
      if (!jamKe) return 0;
      const parts = jamKe.split('-');
      const n = parseInt(parts[parts.length - 1]);
      return isNaN(n) ? parseJamStart(jamKe) : n;
    };

    // Sort by jamKe numerically
    const sorted = [...results].sort((a, b) => parseJamStart(a.jamKe) - parseJamStart(b.jamKe));

    // Group consecutive items with same subjectId + classId
    const merged: Array<typeof sorted[0] & { allIds: string[] }> = [];
    for (const item of sorted) {
      const last = merged[merged.length - 1];
      if (
        last &&
        last.subjectId && item.subjectId &&
        last.subjectId === item.subjectId &&
        last.classId === item.classId
      ) {
        const itemStart = parseJamStart(item.jamKe);
        const itemEnd = parseJamEnd(item.jamKe);
        const lastStart = parseJamStart(last.jamKe);
        const lastEnd = parseJamEnd(last.jamKe);

        // Merge if overlapping, identical, or consecutive
        if (itemStart <= lastEnd + 1) {
          const newStart = Math.min(itemStart, lastStart);
          const newEnd = Math.max(itemEnd, lastEnd);
          last.jamKe = newStart === newEnd ? String(newStart) : `${newStart}-${newEnd}`;
          last.waktuSelesai = item.waktuSelesai || last.waktuSelesai;
          last.allIds.push(item.id);
        } else {
          merged.push({ ...item, allIds: [item.id] });
        }
      } else {
        merged.push({ ...item, allIds: [item.id] });
      }
    }

    // alreadyFilled: true if ANY id in the group has a jurnal entry
    const schedule = merged.map(r => ({
      id: r.id, // primary ID (first slot)
      classId: r.classId,
      className: r.className,
      subjectId: r.subjectId,
      subjectName: r.subjectName,
      jamKe: r.jamKe,
      waktuMulai: r.waktuMulai,
      waktuSelesai: r.waktuSelesai,
      alreadyFilled: r.allIds.some(id => filledIds.has(id)),
      teachingSubjectIds: r.allIds, // all IDs in this group
    }));

    return {
      schedule,
      deadlineMode: settingsMap['jurnal_deadline_mode'] || 'waktu_tertentu',
      deadlineTime: settingsMap['jurnal_deadline_time'] || '17:00',
    };
  }

  static async createTeachingSubject(data: any) {
    if (data?.tahunAjaran && data?.semester) {
      await AcademicPeriodService.assertSemesterUnlocked({
        tahunAjaran: data.tahunAjaran,
        semester: data.semester,
      });
    } else {
      const active = await AcademicPeriodService.getActivePeriod();
      await AcademicPeriodService.assertSemesterUnlocked({
        academicYearId: active.academicYearId,
        semester: active.semester,
      });
    }
    // Sanitize empty strings to null for time columns
    if (data.waktuMulai === '') data.waktuMulai = null;
    if (data.waktuSelesai === '') data.waktuSelesai = null;
    const results = await db.insert(teachingSubjects).values(data).returning();
    return results[0];
  }

  static async updateTeachingSubject(id: string, data: any) {
    await assertTeachingSubjectUnlocked(id);
    if (data?.tahunAjaran || data?.semester) {
      const [cur] = await db
        .select({ tahunAjaran: teachingSubjects.tahunAjaran, semester: teachingSubjects.semester })
        .from(teachingSubjects)
        .where(eq(teachingSubjects.id, id))
        .limit(1);
      await AcademicPeriodService.assertSemesterUnlocked({
        tahunAjaran: data.tahunAjaran ?? cur?.tahunAjaran,
        semester: data.semester ?? cur?.semester,
      });
    }
    // Sanitize empty strings to null for time columns
    if (data.waktuMulai === '') data.waktuMulai = null;
    if (data.waktuSelesai === '') data.waktuSelesai = null;
    const results = await db.update(teachingSubjects).set({ ...data, updatedAt: new Date() }).where(eq(teachingSubjects.id, id)).returning();
    return results[0];
  }

  static async deleteTeachingSubject(id: string) {
    await assertTeachingSubjectUnlocked(id);
    // Jika masih direferensikan riwayat jurnal, arsipkan agar riwayat & rekap tidak putus
    const [refEntry] = await db.select({ id: jurnalEntries.id })
      .from(jurnalEntries)
      .where(eq(jurnalEntries.teachingSubjectId, id))
      .limit(1);

    if (refEntry) {
      const archived = await db.update(teachingSubjects)
        .set({ isActive: false, updatedAt: new Date() })
        .where(eq(teachingSubjects.id, id))
        .returning();
      return archived[0] || null;
    }

    const results = await db.delete(teachingSubjects).where(eq(teachingSubjects.id, id)).returning();
    return results[0];
  }

  static async bulkCreateTeachingSubjects(data: any[]) {
    if (!data.length) return [];
    const checked = new Set<string>();
    for (const d of data) {
      if (d?.tahunAjaran && d?.semester) {
        const key = `${d.tahunAjaran}::${d.semester}`;
        if (!checked.has(key)) {
          checked.add(key);
          await AcademicPeriodService.assertSemesterUnlocked({
            tahunAjaran: d.tahunAjaran,
            semester: d.semester,
          });
        }
      }
    }
    // Sanitize empty strings to null for time columns
    for (const d of data) {
      if (d.waktuMulai === '') d.waktuMulai = null;
      if (d.waktuSelesai === '') d.waktuSelesai = null;
    }
    return db.insert(teachingSubjects).values(data).returning();
  }

  // ─── Jurnal Entries ───────────────────────────────────────────────────

  static async createJurnalEntry(data: any) {
    const teachingSubjectId = data.teachingSubjectId || null;
    const date = normalizeDateYmd(data.date);
    let teacherId = data.teacherId;
    let classId = data.classId;
    let subjectId = data.subjectId || null;
    let jamKe = data.jamKe || null;
    let waktuMulai = data.waktuMulai || null;
    let waktuSelesai = data.waktuSelesai || null;

    // Lengkapi subjectId, classId, dan jam dari jadwal jika tidak dikirim lengkap
    if (teachingSubjectId) {
      const [ts] = await db.select().from(teachingSubjects).where(eq(teachingSubjects.id, teachingSubjectId)).limit(1);
      if (ts) {
        await AcademicPeriodService.assertSemesterUnlocked({
          tahunAjaran: ts.tahunAjaran,
          semester: ts.semester,
        });
        if (!subjectId && ts.subjectId) subjectId = ts.subjectId;
        if (!classId) classId = ts.classId;
        if (!teacherId) teacherId = ts.employeeId;
        if (!jamKe && ts.jamKe) jamKe = ts.jamKe;
        if (!waktuMulai && ts.waktuMulai) waktuMulai = ts.waktuMulai;
        if (!waktuSelesai && ts.waktuSelesai) waktuSelesai = ts.waktuSelesai;
      }
    }

    // Fallback: bila client legacy mengirim subjectName tanpa subjectId, lookup ke master_subjects
    if (!subjectId && data.subjectName) {
      const targetName = String(data.subjectName).trim();
      if (targetName) {
        const [subj] = await db.select({ id: masterSubjects.id })
          .from(masterSubjects)
          .where(sql`LOWER(TRIM(${masterSubjects.nama})) = LOWER(TRIM(${targetName}))`)
          .limit(1);
        if (subj) subjectId = subj.id;
      }
    }

    // Guard anti-duplikasi untuk pasangan (teachingSubjectId, date)
    if (teachingSubjectId && date) {
      const [existing] = await db.select({ id: jurnalEntries.id, status: jurnalEntries.status })
        .from(jurnalEntries)
        .where(and(eq(jurnalEntries.teachingSubjectId, teachingSubjectId), eq(jurnalEntries.date, date)))
        .limit(1);
      if (existing) {
        return { conflict: true, existingId: existing.id, existingStatus: existing.status };
      }
    }

    const allowedStatus = data.status === "submitted" ? "submitted" : "draft";
    const payload = {
      teachingSubjectId,
      teacherId,
      classId,
      subjectId,
      date,
      jamKe,
      waktuMulai,
      waktuSelesai,
      linkRpp: data.linkRpp || null,
      materiPembelajaran: data.materiPembelajaran || null,
      metode: data.metode || null,
      capaianPembelajaran: data.capaianPembelajaran || null,
      kendalaDanSolusi: data.kendalaDanSolusi || null,
      catatan: data.catatan || null,
      evaluasi: data.evaluasi || null,
      status: allowedStatus,
    };

    try {
      const results = await db.insert(jurnalEntries).values(payload).returning();
      return results[0];
    } catch (err: any) {
      if (err?.code === "23505" && teachingSubjectId && date) {
        const [existing] = await db.select({ id: jurnalEntries.id, status: jurnalEntries.status })
          .from(jurnalEntries)
          .where(and(eq(jurnalEntries.teachingSubjectId, teachingSubjectId), eq(jurnalEntries.date, date)))
          .limit(1);
        if (existing) {
          return { conflict: true, existingId: existing.id, existingStatus: existing.status };
        }
      }
      throw err;
    }
  }

  static async updateJurnalEntry(id: string, data: any) {
    const [existingEntry] = await db
      .select({ teachingSubjectId: jurnalEntries.teachingSubjectId })
      .from(jurnalEntries)
      .where(eq(jurnalEntries.id, id))
      .limit(1);
    if (existingEntry?.teachingSubjectId) {
      await assertTeachingSubjectUnlocked(existingEntry.teachingSubjectId);
    }
    const updatePayload: Record<string, any> = { updatedAt: new Date() };
    const editableKeys = [
      "jamKe", "waktuMulai", "waktuSelesai", "linkRpp",
      "materiPembelajaran", "metode", "capaianPembelajaran",
      "kendalaDanSolusi", "catatan", "evaluasi", "subjectId", "classId",
    ] as const;

    for (const key of editableKeys) {
      if (key in data && data[key] !== undefined) {
        updatePayload[key] = data[key] === "" ? null : data[key];
      }
    }

    if (!updatePayload.subjectId && data.subjectName) {
      const targetName = String(data.subjectName).trim();
      if (targetName) {
        const [subj] = await db.select({ id: masterSubjects.id })
          .from(masterSubjects)
          .where(sql`LOWER(TRIM(${masterSubjects.nama})) = LOWER(TRIM(${targetName}))`)
          .limit(1);
        if (subj) updatePayload.subjectId = subj.id;
      }
    }

    if (data.status === "draft" || data.status === "submitted") {
      updatePayload.status = data.status;
      if (data.status === "submitted") {
        updatePayload.rejectionNote = null;
      }
    }

    const results = await db.update(jurnalEntries).set(updatePayload).where(eq(jurnalEntries.id, id)).returning();
    return results[0];
  }

  static async deleteJurnalEntry(id: string, isAdmin = false) {
    const entry = await db.select().from(jurnalEntries).where(eq(jurnalEntries.id, id)).limit(1);
    if (!entry.length) return null;
    if (entry[0].teachingSubjectId) {
      await assertTeachingSubjectUnlocked(entry[0].teachingSubjectId);
    }
    if (!isAdmin && entry[0].status !== "draft" && entry[0].status !== "rejected") {
      return { error: "Hanya jurnal draft atau ditolak yang bisa dihapus" };
    }
    return (await db.delete(jurnalEntries).where(eq(jurnalEntries.id, id)).returning())[0];
  }

  static async submitJurnal(id: string) {
    const [existing] = await db.select({ teachingSubjectId: jurnalEntries.teachingSubjectId }).from(jurnalEntries).where(eq(jurnalEntries.id, id)).limit(1);
    if (existing?.teachingSubjectId) await assertTeachingSubjectUnlocked(existing.teachingSubjectId);
    return (await db.update(jurnalEntries).set({ status: "submitted", rejectionNote: null, updatedAt: new Date() }).where(eq(jurnalEntries.id, id)).returning())[0];
  }

  static async approveJurnal(id: string, approvedById: string) {
    const [existing] = await db.select({ teachingSubjectId: jurnalEntries.teachingSubjectId }).from(jurnalEntries).where(eq(jurnalEntries.id, id)).limit(1);
    if (existing?.teachingSubjectId) await assertTeachingSubjectUnlocked(existing.teachingSubjectId);
    return (await db.update(jurnalEntries).set({ status: "approved", approvedBy: approvedById, approvedAt: new Date(), rejectionNote: null, updatedAt: new Date() }).where(eq(jurnalEntries.id, id)).returning())[0];
  }

  static async rejectJurnal(id: string, note: string) {
    const [existing] = await db.select({ teachingSubjectId: jurnalEntries.teachingSubjectId }).from(jurnalEntries).where(eq(jurnalEntries.id, id)).limit(1);
    if (existing?.teachingSubjectId) await assertTeachingSubjectUnlocked(existing.teachingSubjectId);
    return (await db.update(jurnalEntries).set({ status: "rejected", rejectionNote: note, updatedAt: new Date() }).where(eq(jurnalEntries.id, id)).returning())[0];
  }

  static async getJurnalEntries(filters: { teacherId?: string; classId?: string; subjectId?: string; date?: string; dateFrom?: string; dateTo?: string; status?: string; search?: string; limit?: number; offset?: number }) {
    const conditions: any[] = [];
    if (filters.teacherId) conditions.push(eq(jurnalEntries.teacherId, filters.teacherId));
    if (filters.classId) conditions.push(eq(jurnalEntries.classId, filters.classId));
    if (filters.subjectId) {
      conditions.push(sql`COALESCE(${jurnalEntries.subjectId}, ${teachingSubjects.subjectId}) = ${filters.subjectId}`);
    }
    if (filters.date) conditions.push(eq(jurnalEntries.date, filters.date));
    if (filters.dateFrom) conditions.push(sql`${jurnalEntries.date} >= ${filters.dateFrom}`);
    if (filters.dateTo) conditions.push(sql`${jurnalEntries.date} <= ${filters.dateTo}`);
    if (filters.status) conditions.push(eq(jurnalEntries.status, filters.status));
    if (filters.search) {
      const q = `%${filters.search.trim()}%`;
      conditions.push(
        or(
          ilike(jurnalEntries.materiPembelajaran, q),
          ilike(employees.name, q),
          ilike(classes.name, q),
          ilike(masterSubjects.nama, q)
        )
      );
    }

    return db.select({
      id: jurnalEntries.id,
      teachingSubjectId: jurnalEntries.teachingSubjectId,
      teacherId: jurnalEntries.teacherId,
      teacherName: employees.name,
      classId: jurnalEntries.classId,
      className: classes.name,
      subjectId: sql<string>`COALESCE(${jurnalEntries.subjectId}, ${teachingSubjects.subjectId})`.as("subjectId"),
      subjectName: sql<string>`COALESCE(${masterSubjects.nama}, ts_subj."nama")`.as("subjectName"),
      date: jurnalEntries.date,
      jamKe: jurnalEntries.jamKe,
      linkRpp: jurnalEntries.linkRpp,
      materiPembelajaran: jurnalEntries.materiPembelajaran,
      metode: jurnalEntries.metode,
      capaianPembelajaran: jurnalEntries.capaianPembelajaran,
      kendalaDanSolusi: jurnalEntries.kendalaDanSolusi,
      catatan: jurnalEntries.catatan,
      evaluasi: jurnalEntries.evaluasi,
      jumlahHadir: jurnalEntries.jumlahHadir,
      jumlahIzin: jurnalEntries.jumlahIzin,
      jumlahSakit: jurnalEntries.jumlahSakit,
      jumlahAlpa: jurnalEntries.jumlahAlpa,
      totalSiswa: jurnalEntries.totalSiswa,
      status: jurnalEntries.status,
      rejectionNote: jurnalEntries.rejectionNote,
      createdAt: jurnalEntries.createdAt,
    })
      .from(jurnalEntries)
      .leftJoin(employees, eq(jurnalEntries.teacherId, employees.id))
      .leftJoin(classes, eq(jurnalEntries.classId, classes.id))
      .leftJoin(masterSubjects, eq(jurnalEntries.subjectId, masterSubjects.id))
      .leftJoin(teachingSubjects, eq(jurnalEntries.teachingSubjectId, teachingSubjects.id))
      .leftJoin(sql`master_subjects as ts_subj`, sql`${teachingSubjects.subjectId} = ts_subj."id"`)
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(desc(jurnalEntries.date), jurnalEntries.jamKe)
      .limit(filters.limit || 50).offset(filters.offset || 0);
  }

  static async getJurnalById(id: string) {
    const entries = await db.select({
      id: jurnalEntries.id, teachingSubjectId: jurnalEntries.teachingSubjectId,
      teacherId: jurnalEntries.teacherId, teacherName: employees.name,
      classId: jurnalEntries.classId, className: classes.name,
      subjectId: jurnalEntries.subjectId, subjectName: masterSubjects.nama, 
      date: jurnalEntries.date,
      jamKe: jurnalEntries.jamKe, waktuMulai: jurnalEntries.waktuMulai, waktuSelesai: jurnalEntries.waktuSelesai,
      linkRpp: jurnalEntries.linkRpp, materiPembelajaran: jurnalEntries.materiPembelajaran,
      metode: jurnalEntries.metode, capaianPembelajaran: jurnalEntries.capaianPembelajaran,
      kendalaDanSolusi: jurnalEntries.kendalaDanSolusi, catatan: jurnalEntries.catatan, evaluasi: jurnalEntries.evaluasi,
      jumlahHadir: jurnalEntries.jumlahHadir, jumlahIzin: jurnalEntries.jumlahIzin,
      jumlahSakit: jurnalEntries.jumlahSakit, jumlahAlpa: jurnalEntries.jumlahAlpa, totalSiswa: jurnalEntries.totalSiswa,
      status: jurnalEntries.status, approvedBy: jurnalEntries.approvedBy, approvedAt: jurnalEntries.approvedAt,
      rejectionNote: jurnalEntries.rejectionNote, createdAt: jurnalEntries.createdAt,
    }).from(jurnalEntries)
      .leftJoin(employees, eq(jurnalEntries.teacherId, employees.id))
      .leftJoin(classes, eq(jurnalEntries.classId, classes.id))
      .leftJoin(masterSubjects, eq(jurnalEntries.subjectId, masterSubjects.id))
      .where(eq(jurnalEntries.id, id)).limit(1);

    if (!entries.length) return null;

    const attachments = await db.select().from(jurnalAttachments).where(eq(jurnalAttachments.jurnalEntryId, id));
    const studentAtt = await db.select({
      id: jurnalStudentAttendance.id, studentId: jurnalStudentAttendance.studentId,
      studentName: studentProfiles.fullName, nis: studentProfiles.nis,
      status: jurnalStudentAttendance.status, note: jurnalStudentAttendance.note,
    }).from(jurnalStudentAttendance)
      .leftJoin(studentProfiles, eq(jurnalStudentAttendance.studentId, studentProfiles.id))
      .where(eq(jurnalStudentAttendance.jurnalEntryId, id)).orderBy(studentProfiles.fullName);

    return { ...entries[0], attachments, studentAttendance: studentAtt };
  }

  // ─── Student Attendance per Mapel ─────────────────────────────────────

  static async getClassStudentsWithDailyAttendance(
    classId: string,
    date: string,
    periodParams?: { teachingSubjectId?: string; academicYearId?: string; semester?: string }
  ) {
    let targetAyId = periodParams?.academicYearId || null;
    let targetSem = periodParams?.semester || null;

    if ((!targetAyId || !targetSem) && periodParams?.teachingSubjectId) {
      const [ts] = await db
        .select({ tahunAjaran: teachingSubjects.tahunAjaran, semester: teachingSubjects.semester })
        .from(teachingSubjects)
        .where(eq(teachingSubjects.id, periodParams.teachingSubjectId))
        .limit(1);
      if (ts) {
        if (ts.semester) targetSem = targetSem || ts.semester;
        if (ts.tahunAjaran && !targetAyId) {
          const [ay] = await db
            .select({ id: academicYears.id })
            .from(academicYears)
            .where(eq(academicYears.tahunAjaran, ts.tahunAjaran))
            .limit(1);
          targetAyId = ay?.id || null;
        }
      }
    }

    const periodRoster = await getStudentsByClassAndPeriod({
      academicYearId: targetAyId,
      semester: targetSem,
      classId,
    });
    const students = periodRoster.map((s) => ({
      id: s.id,
      fullName: s.fullName,
      nis: s.nis,
    }));

    const daily = await db.select({ studentId: attendanceRecords.studentId, status: attendanceRecords.status, checkIn: attendanceRecords.checkIn })
      .from(attendanceRecords)
      .where(and(eq(attendanceRecords.classId, classId), eq(attendanceRecords.date, date)));

    const map = new Map(daily.map(a => [a.studentId, a]));
    return students.map(s => ({ ...s, dailyStatus: map.get(s.id)?.status || null, dailyCheckIn: map.get(s.id)?.checkIn || null }));
  }

  static async saveStudentAttendance(jurnalEntryId: string, records: { studentId: string; status: string; note?: string }[]) {
    await db.delete(jurnalStudentAttendance).where(eq(jurnalStudentAttendance.jurnalEntryId, jurnalEntryId));
    if (!records.length) return { count: 0 };

    await db.insert(jurnalStudentAttendance).values(records.map(r => ({ jurnalEntryId, studentId: r.studentId, status: r.status, note: r.note || null })));

    const summary = { Hadir: 0, Izin: 0, Sakit: 0, Alpa: 0 };
    for (const r of records) { if (r.status in summary) summary[r.status as keyof typeof summary]++; }

    await db.update(jurnalEntries).set({
      jumlahHadir: summary.Hadir, jumlahIzin: summary.Izin, jumlahSakit: summary.Sakit, jumlahAlpa: summary.Alpa,
      totalSiswa: records.length, updatedAt: new Date(),
    }).where(eq(jurnalEntries.id, jurnalEntryId));

    return { count: records.length, summary };
  }

  // ─── Attachments ──────────────────────────────────────────────────────

  static async addAttachment(data: { jurnalEntryId: string; fileType: string; fileUrl: string; fileName?: string; fileSize?: number }) {
    return (await db.insert(jurnalAttachments).values(data).returning())[0];
  }

  static async deleteAttachment(id: string) {
    return (await db.delete(jurnalAttachments).where(eq(jurnalAttachments.id, id)).returning())[0];
  }

  // ─── Monitoring ───────────────────────────────────────────────────────

  static async getMonitoringToday(date?: string) {
    const targetDate = date || new Date().toISOString().split("T")[0];
    // Parse date components to avoid timezone issues with new Date(string)
    const [y, m, d] = targetDate.split("-").map(Number);
    const jsDay = new Date(y, m - 1, d).getDay();
    if (jsDay === 0) return { date: targetDate, teachers: [], summary: { total: 0, filled: 0, notFilled: 0 } };

    const scheduled = await db.select({
      employeeId: teachingSubjects.employeeId, employeeName: employees.name,
      subjectId: teachingSubjects.subjectId,
      subjectName: masterSubjects.nama, className: classes.name,
      classId: teachingSubjects.classId, jamKe: teachingSubjects.jamKe,
      teachingSubjectId: teachingSubjects.id,
    }).from(teachingSubjects)
      .leftJoin(employees, eq(teachingSubjects.employeeId, employees.id))
      .leftJoin(classes, eq(teachingSubjects.classId, classes.id))
      .leftJoin(masterSubjects, eq(teachingSubjects.subjectId, masterSubjects.id))
      .where(and(eq(teachingSubjects.dayOfWeek, jsDay), eq(teachingSubjects.isActive, true)))
      .orderBy(employees.name, teachingSubjects.jamKe);

    const filled = await db.select({ teachingSubjectId: jurnalEntries.teachingSubjectId, status: jurnalEntries.status })
      .from(jurnalEntries).where(eq(jurnalEntries.date, targetDate));
    const filledSet = new Set(filled.map(j => j.teachingSubjectId));

    // ── Merge consecutive same-subject same-class per teacher ──
    const parseJamStart = (jamKe: string | null): number => {
      if (!jamKe) return 0;
      const n = parseInt(jamKe.split('-')[0]);
      return isNaN(n) ? 0 : n;
    };
    const parseJamEnd = (jamKe: string | null): number => {
      if (!jamKe) return 0;
      const parts = jamKe.split('-');
      const n = parseInt(parts[parts.length - 1]);
      return isNaN(n) ? parseJamStart(jamKe) : n;
    };

    const sortedScheduled = [...scheduled].sort((a, b) => {
      const nameCmp = (a.employeeName || "").localeCompare(b.employeeName || "");
      if (nameCmp !== 0) return nameCmp;
      return parseJamStart(a.jamKe) - parseJamStart(b.jamKe);
    });

    const merged: Array<typeof sortedScheduled[0] & { allIds: string[] }> = [];
    for (const item of sortedScheduled) {
      const last = merged[merged.length - 1];
      if (
        last &&
        last.employeeId === item.employeeId &&
        last.subjectId && item.subjectId &&
        last.subjectId === item.subjectId &&
        last.classId === item.classId
      ) {
        const itemStart = parseJamStart(item.jamKe);
        const itemEnd = parseJamEnd(item.jamKe);
        const lastStart = parseJamStart(last.jamKe);
        const lastEnd = parseJamEnd(last.jamKe);

        // Merge if overlapping, identical, or consecutive
        if (itemStart <= lastEnd + 1) {
          const newStart = Math.min(itemStart, lastStart);
          const newEnd = Math.max(itemEnd, lastEnd);
          last.jamKe = newStart === newEnd ? String(newStart) : `${newStart}-${newEnd}`;
          last.allIds.push(item.teachingSubjectId);
        } else {
          merged.push({ ...item, allIds: [item.teachingSubjectId] });
        }
      } else {
        merged.push({ ...item, allIds: [item.teachingSubjectId] });
      }
    }

    const teachers = merged.map(t => ({
      employeeId: t.employeeId,
      employeeName: t.employeeName,
      subjectName: t.subjectName,
      className: t.className,
      classId: t.classId,
      jamKe: t.jamKe,
      teachingSubjectId: t.teachingSubjectId,
      filled: t.allIds.some(id => filledSet.has(id)),
      jurnalStatus: filled.find(j => t.allIds.includes(j.teachingSubjectId!))?.status || null,
    }));

    const filledCount = teachers.filter(t => t.filled).length;
    return { date: targetDate, teachers, summary: { total: teachers.length, filled: filledCount, notFilled: teachers.length - filledCount } };
  }

  // ─── Recap (Single Source of Truth untuk Statistik, Grafik, Tabel, PDF & Excel) ───

  static async getJurnalRecap(filters: JurnalRecapFilters) {
    const dateFromStr = normalizeDateYmd(filters.dateFrom);
    const dateToStr = normalizeDateYmd(filters.dateTo);
    const parsedFrom = parseYmdToLocalDate(dateFromStr);
    const parsedTo = parseYmdToLocalDate(dateToStr);
    if (!parsedFrom || !parsedTo || parsedFrom > parsedTo) {
      throw new Error("Rentang tanggal tidak valid");
    }

    const conditions: any[] = [
      sql`${jurnalEntries.date} >= ${dateFromStr}`,
      sql`${jurnalEntries.date} <= ${dateToStr}`,
    ];
    if (filters.teacherId) conditions.push(eq(jurnalEntries.teacherId, filters.teacherId));
    if (filters.classId) conditions.push(eq(jurnalEntries.classId, filters.classId));
    if (filters.subjectId) {
      conditions.push(sql`COALESCE(${jurnalEntries.subjectId}, ${teachingSubjects.subjectId}) = ${filters.subjectId}`);
    }

    const allScopeEntries = await db.select({
      id: jurnalEntries.id,
      teacherId: jurnalEntries.teacherId,
      teacherName: employees.name,
      teacherNip: employees.nip,
      classId: jurnalEntries.classId,
      className: classes.name,
      subjectId: sql<string>`COALESCE(${jurnalEntries.subjectId}, ${teachingSubjects.subjectId})`.as("subjectId"),
      subjectName: sql<string>`COALESCE(${masterSubjects.nama}, ts_subj."nama")`.as("subjectName"),
      date: jurnalEntries.date,
      jamKe: jurnalEntries.jamKe,
      waktuMulai: jurnalEntries.waktuMulai,
      waktuSelesai: jurnalEntries.waktuSelesai,
      materiPembelajaran: jurnalEntries.materiPembelajaran,
      capaianPembelajaran: jurnalEntries.capaianPembelajaran,
      metode: jurnalEntries.metode,
      catatan: jurnalEntries.catatan,
      evaluasi: jurnalEntries.evaluasi,
      jumlahHadir: jurnalEntries.jumlahHadir,
      jumlahSakit: jurnalEntries.jumlahSakit,
      jumlahIzin: jurnalEntries.jumlahIzin,
      jumlahAlpa: jurnalEntries.jumlahAlpa,
      totalSiswa: jurnalEntries.totalSiswa,
      status: jurnalEntries.status,
      rejectionNote: jurnalEntries.rejectionNote,
      teachingSubjectId: jurnalEntries.teachingSubjectId,
    }).from(jurnalEntries)
      .leftJoin(employees, eq(jurnalEntries.teacherId, employees.id))
      .leftJoin(classes, eq(jurnalEntries.classId, classes.id))
      .leftJoin(masterSubjects, eq(jurnalEntries.subjectId, masterSubjects.id))
      .leftJoin(teachingSubjects, eq(jurnalEntries.teachingSubjectId, teachingSubjects.id))
      .leftJoin(sql`master_subjects as ts_subj`, sql`${teachingSubjects.subjectId} = ts_subj."id"`)
      .where(and(...conditions))
      .orderBy(jurnalEntries.date, jurnalEntries.jamKe);

    const statusCounts = { draft: 0, submitted: 0, approved: 0, rejected: 0 };
    for (const r of allScopeEntries) {
      if (r.status && r.status in statusCounts) {
        statusCounts[r.status as keyof typeof statusCounts]++;
      }
    }

    const filteredEntries = filters.status && filters.status !== "all"
      ? allScopeEntries.filter((r) => r.status === filters.status)
      : allScopeEntries;

    // ── Metadata Lembaga & Tahun Ajaran / Semester ──
    const ayRow = filters.academicYearId
      ? (await db.select().from(academicYears).where(eq(academicYears.id, filters.academicYearId)).limit(1))[0]
      : (await db.select().from(academicYears).where(eq(academicYears.isActive, true)).limit(1))[0];

    const [schoolSetting] = await db.select({ value: siteSettings.value })
      .from(siteSettings)
      .where(eq(siteSettings.key, "school_name"))
      .limit(1);

    let filterTeacherName = "Semua Guru Madrasah";
    let filterTeacherNip: string | null = null;
    if (filters.teacherId) {
      const [emp] = await db.select({ name: employees.name, nip: employees.nip, userId: employees.userId })
        .from(employees).where(eq(employees.id, filters.teacherId)).limit(1);
      if (emp) {
        filterTeacherName = emp.name;
        filterTeacherNip = emp.nip;
      }
    }

    let filterClassName = "Semua Kelas";
    if (filters.classId) {
      const [cls] = await db.select({ name: classes.name }).from(classes).where(eq(classes.id, filters.classId)).limit(1);
      if (cls) filterClassName = cls.name;
    }

    let filterSubjectName = "Semua Mata Pelajaran";
    if (filters.subjectId) {
      const [subj] = await db.select({ nama: masterSubjects.nama }).from(masterSubjects).where(eq(masterSubjects.id, filters.subjectId)).limit(1);
      if (subj) filterSubjectName = subj.nama;
    }

    // ── Kumpulkan Hari Libur (school_events category='holiday' & lkh_agendas is_holiday jika ada) ──
    const holidayDates = new Set<string>();
    const schoolHolidayRows = await db.select({
      eventDate: schoolEvents.eventDate,
      endDate: schoolEvents.endDate,
    })
      .from(schoolEvents)
      .where(
        and(
          eq(schoolEvents.category, "holiday"),
          sql`${schoolEvents.eventDate} <= ${dateToStr}`,
          sql`COALESCE(${schoolEvents.endDate}, ${schoolEvents.eventDate}) >= ${dateFromStr}`
        )
      );

    for (const h of schoolHolidayRows) {
      const hStart = parseYmdToLocalDate(normalizeDateYmd(h.eventDate));
      const hEnd = parseYmdToLocalDate(normalizeDateYmd(h.endDate || h.eventDate));
      if (!hStart || !hEnd) continue;
      const startBound = hStart > parsedFrom ? hStart : parsedFrom;
      const endBound = hEnd < parsedTo ? hEnd : parsedTo;
      for (let dt = new Date(startBound); dt <= endBound; dt.setDate(dt.getDate() + 1)) {
        holidayDates.add(formatLocalDateYmd(dt));
      }
    }

    if (filters.teacherId) {
      const [empUser] = await db.select({ userId: employees.userId }).from(employees).where(eq(employees.id, filters.teacherId)).limit(1);
      const ownerCond = empUser?.userId
        ? or(eq(lkhAgendas.employeeId, filters.teacherId), eq(lkhAgendas.userId, empUser.userId))
        : eq(lkhAgendas.employeeId, filters.teacherId);
      const teacherHolidays = await db.select({
        eventDate: lkhAgendas.eventDate,
        endDate: lkhAgendas.endDate,
      })
        .from(lkhAgendas)
        .where(
          and(
            ownerCond,
            eq(lkhAgendas.isHoliday, true),
            isNull(lkhAgendas.deletedAt),
            sql`${lkhAgendas.eventDate} <= ${dateToStr}`,
            sql`COALESCE(${lkhAgendas.endDate}, ${lkhAgendas.eventDate}) >= ${dateFromStr}`
          )
        );
      for (const h of teacherHolidays) {
        const hStart = parseYmdToLocalDate(normalizeDateYmd(h.eventDate));
        const hEnd = parseYmdToLocalDate(normalizeDateYmd(h.endDate || h.eventDate));
        if (!hStart || !hEnd) continue;
        const startBound = hStart > parsedFrom ? hStart : parsedFrom;
        const endBound = hEnd < parsedTo ? hEnd : parsedTo;
        for (let dt = new Date(startBound); dt <= endBound; dt.setDate(dt.getDate() + 1)) {
          holidayDates.add(formatLocalDateYmd(dt));
        }
      }
    }

    const dateList: { date: string; dayOfWeek: number }[] = [];
    const uniqueDaysSet = new Set<number>();
    let excludedHolidayWorkdays = 0;

    for (let d = new Date(parsedFrom); d <= parsedTo; d.setDate(d.getDate() + 1)) {
      const jsDay = d.getDay(); // 0=Sunday, 1=Mon .. 6=Sat
      const ymd = formatLocalDateYmd(d);
      if (jsDay === 0) continue; // Minggu libur rutin
      if (holidayDates.has(ymd)) {
        excludedHolidayWorkdays++;
        continue;
      }
      uniqueDaysSet.add(jsDay);
      dateList.push({ date: ymd, dayOfWeek: jsDay });
    }

    const uniqueDays = Array.from(uniqueDaysSet);
    let totalScheduledSessions = 0;
    const unfilledSessions: Array<{
      teacherName: string | null;
      subjectName: string | null;
      className: string | null;
      jamKe: string | null;
      date: string;
      teachingSubjectId: string;
      pendingStatus?: "draft" | "rejected" | null;
    }> = [];

    const parseJamStart = (jamKe: string | null): number => {
      if (!jamKe) return 0;
      const n = parseInt(jamKe.split("-")[0]);
      return isNaN(n) ? 0 : n;
    };
    const parseJamEnd = (jamKe: string | null): number => {
      if (!jamKe) return 0;
      const parts = jamKe.split("-");
      const n = parseInt(parts[parts.length - 1]);
      return isNaN(n) ? parseJamStart(jamKe) : n;
    };

    // Siapkan agregat 7 hari (Senin .. Minggu)
    const dayBucketMap = new Map<number, { dayOfWeek: number; label: string; scheduled: number; filled: number; draft: number; rejected: number; unfilled: number }>();
    for (const dow of ISO_DAY_ORDER) {
      dayBucketMap.set(dow, {
        dayOfWeek: dow,
        label: DAY_LABELS_ID[dow],
        scheduled: 0,
        filled: 0,
        draft: 0,
        rejected: 0,
        unfilled: 0,
      });
    }

    const dateDailyMap = new Map<string, { date: string; dayLabel: string; scheduled: number; filled: number; draft: number; unfilled: number; isHoliday: boolean }>();
    for (let d = new Date(parsedFrom); d <= parsedTo; d.setDate(d.getDate() + 1)) {
      const ymd = formatLocalDateYmd(d);
      const jsDay = d.getDay();
      dateDailyMap.set(ymd, {
        date: ymd,
        dayLabel: DAY_LABELS_ID[jsDay],
        scheduled: 0,
        filled: 0,
        draft: 0,
        unfilled: 0,
        isHoliday: jsDay === 0 || holidayDates.has(ymd),
      });
    }

    // Lookup berdasarkan kebijakan pengguna: "Jurnal Terisi" = submitted + approved
    const submittedLookup = new Set<string>();
    const pendingLookup = new Map<string, "draft" | "rejected">();
    for (const r of allScopeEntries) {
      const ymd = normalizeDateYmd(r.date);
      if (r.teachingSubjectId) {
        const key = `${ymd}|${r.teachingSubjectId}`;
        if (r.status === "submitted" || r.status === "approved") {
          submittedLookup.add(key);
        } else if (r.status === "draft" || r.status === "rejected") {
          pendingLookup.set(key, r.status);
        }
      }
    }

    if (uniqueDays.length > 0) {
      const tsConds: any[] = [
        eq(teachingSubjects.isActive, true),
        inArray(teachingSubjects.dayOfWeek, uniqueDays),
      ];
      if (ayRow?.tahunAjaran) {
        tsConds.push(eq(teachingSubjects.tahunAjaran, ayRow.tahunAjaran));
      }
      if (filters.semester) {
        tsConds.push(
          sql`(${teachingSubjects.semester} IS NULL OR LOWER(${teachingSubjects.semester}) = LOWER(${filters.semester}))`
        );
      }
      if (filters.teacherId) tsConds.push(eq(teachingSubjects.employeeId, filters.teacherId));
      if (filters.classId) tsConds.push(eq(teachingSubjects.classId, filters.classId));
      if (filters.subjectId) tsConds.push(eq(teachingSubjects.subjectId, filters.subjectId));

      const scheduleRows = await db.select({
        id: teachingSubjects.id,
        employeeId: teachingSubjects.employeeId,
        teacherName: employees.name,
        classId: teachingSubjects.classId,
        className: classes.name,
        subjectId: teachingSubjects.subjectId,
        subjectName: masterSubjects.nama,
        dayOfWeek: teachingSubjects.dayOfWeek,
        jamKe: teachingSubjects.jamKe,
      })
        .from(teachingSubjects)
        .leftJoin(employees, eq(teachingSubjects.employeeId, employees.id))
        .leftJoin(classes, eq(teachingSubjects.classId, classes.id))
        .leftJoin(masterSubjects, eq(teachingSubjects.subjectId, masterSubjects.id))
        .where(and(...tsConds));

      const scheduleByDay: Record<number, typeof scheduleRows> = {};
      for (const row of scheduleRows) {
        const dow = row.dayOfWeek!;
        if (!scheduleByDay[dow]) scheduleByDay[dow] = [];
        scheduleByDay[dow].push(row);
      }

      type MergedSession = typeof scheduleRows[0] & { allIds: string[] };
      const mergedByDay: Record<number, MergedSession[]> = {};

      for (const [dow, rows] of Object.entries(scheduleByDay)) {
        const sorted = [...rows].sort((a, b) => parseJamStart(a.jamKe) - parseJamStart(b.jamKe));
        const merged: MergedSession[] = [];

        for (const item of sorted) {
          const last = merged[merged.length - 1];
          if (
            last &&
            last.subjectId && item.subjectId &&
            last.subjectId === item.subjectId &&
            last.classId === item.classId &&
            last.employeeId === item.employeeId
          ) {
            const itemStart = parseJamStart(item.jamKe);
            const lastEnd = parseJamEnd(last.jamKe);
            const lastStart = parseJamStart(last.jamKe);

            if (itemStart <= lastEnd + 1) {
              const newStart = Math.min(itemStart, lastStart);
              const newEnd = Math.max(parseJamEnd(item.jamKe), lastEnd);
              last.jamKe = newStart === newEnd ? String(newStart) : `${newStart}-${newEnd}`;
              last.allIds.push(item.id);
            } else {
              merged.push({ ...item, allIds: [item.id] });
            }
          } else {
            merged.push({ ...item, allIds: [item.id] });
          }
        }
        mergedByDay[Number(dow)] = merged;
      }

      for (const { date: dateStr, dayOfWeek } of dateList) {
        const dayMerged = mergedByDay[dayOfWeek] || [];
        totalScheduledSessions += dayMerged.length;
        const bucket = dayBucketMap.get(dayOfWeek);
        const dailyStat = dateDailyMap.get(dateStr);

        for (const session of dayMerged) {
          if (bucket) bucket.scheduled++;
          if (dailyStat) dailyStat.scheduled++;

          const isSubmittedOrApproved = session.allIds.some((id) => submittedLookup.has(`${dateStr}|${id}`));
          if (isSubmittedOrApproved) {
            if (bucket) bucket.filled++;
            if (dailyStat) dailyStat.filled++;
          } else {
            let pendingStatus: "draft" | "rejected" | null = null;
            for (const id of session.allIds) {
              const found = pendingLookup.get(`${dateStr}|${id}`);
              if (found) {
                pendingStatus = found;
                break;
              }
            }
            if (bucket) {
              if (pendingStatus === "draft") bucket.draft++;
              if (pendingStatus === "rejected") bucket.rejected++;
              bucket.unfilled++;
            }
            if (dailyStat) {
              if (pendingStatus === "draft" || pendingStatus === "rejected") dailyStat.draft++;
              dailyStat.unfilled++;
            }
            unfilledSessions.push({
              teacherName: session.teacherName,
              subjectName: session.subjectName,
              className: session.className,
              jamKe: session.jamKe,
              date: dateStr,
              teachingSubjectId: session.id,
              pendingStatus,
            });
          }
        }
      }
    }

    // Hitung sesi tanpa jadwal (misal isi jurnal insidental/pengganti) ke dailyBreakdown bila belum tercatat
    const filledBySchedule = totalScheduledSessions - unfilledSessions.length;
    const submittedEntriesCount = statusCounts.submitted + statusCounts.approved;

    // Rata-rata kehadiran dihitung dari jurnal terisi (submitted+approved) yang memiliki totalSiswa > 0
    const attendancePool = allScopeEntries.filter(
      (r) => (r.status === "submitted" || r.status === "approved") && Number(r.totalSiswa || 0) > 0
    );
    let totalHadir = 0;
    let totalSakit = 0;
    let totalIzin = 0;
    let totalAlpa = 0;
    let totalSiswaSum = 0;
    for (const r of attendancePool) {
      totalHadir += Number(r.jumlahHadir || 0);
      totalSakit += Number(r.jumlahSakit || 0);
      totalIzin += Number(r.jumlahIzin || 0);
      totalAlpa += Number(r.jumlahAlpa || 0);
      totalSiswaSum += Number(r.totalSiswa || 0);
    }
    const avgAttendancePct = totalSiswaSum > 0 ? Math.round((totalHadir / totalSiswaSum) * 1000) / 10 : null;

    // Tentukan semester label dari filter eksplisit atau Master Periode Aktif Global
    const activePeriodForRecap = await AcademicPeriodService.getActivePeriod();
    const semesterLabel = filters.semester
      ? (filters.semester.toLowerCase() === "genap" ? "Genap" : "Ganjil")
      : activePeriodForRecap.semesterLabel;

    return {
      entries: filteredEntries,
      allEntriesCount: allScopeEntries.length,
      unfilledSessions,
      dailyBreakdown: ISO_DAY_ORDER.map((dow) => dayBucketMap.get(dow)!),
      dateBreakdown: Array.from(dateDailyMap.values()),
      meta: {
        schoolName: schoolSetting?.value || "MAN 2 Lombok Timur",
        tahunAjaran: ayRow?.tahunAjaran || "-",
        semester: semesterLabel,
        dateFrom: dateFromStr,
        dateTo: dateToStr,
        teacherName: filterTeacherName,
        teacherNip: filterTeacherNip,
        className: filterClassName,
        subjectName: filterSubjectName,
        statusFilter: filters.status || "all",
        excludedHolidaysCount: excludedHolidayWorkdays,
        generatedAt: new Date().toISOString(),
      },
      summary: {
        totalEntries: allScopeEntries.length,
        filteredEntriesCount: filteredEntries.length,
        totalScheduledSessions,
        filledSessions: filledBySchedule,
        submittedEntriesCount,
        unfilledCount: unfilledSessions.length,
        avgAttendancePct,
        attendanceTotals: {
          hadir: totalHadir,
          sakit: totalSakit,
          izin: totalIzin,
          alpa: totalAlpa,
          totalSiswa: totalSiswaSum,
        },
        ...statusCounts,
      },
    };
  }

  // ─── Templates ────────────────────────────────────────────────────────

  static async getTemplates(teacherId: string) {
    return db.select().from(jurnalTemplates).where(eq(jurnalTemplates.teacherId, teacherId)).orderBy(desc(jurnalTemplates.usageCount));
  }

  static async createTemplate(data: { teacherId: string; subjectName: string; title: string; content: string }) {
    return (await db.insert(jurnalTemplates).values(data).returning())[0];
  }

  static async useTemplate(id: string) {
    await db.update(jurnalTemplates).set({ usageCount: sql`${jurnalTemplates.usageCount} + 1`, updatedAt: new Date() }).where(eq(jurnalTemplates.id, id));
    return (await db.select().from(jurnalTemplates).where(eq(jurnalTemplates.id, id)).limit(1))[0];
  }

  static async deleteTemplate(id: string) {
    return (await db.delete(jurnalTemplates).where(eq(jurnalTemplates.id, id)).returning())[0];
  }

  // ─── Time Slots (Kelola Waktu Pelajaran) ──────────────────────────────

  static async getTimeSlots(dayOfWeek?: number) {
    const conditions: any[] = [eq(jurnalTimeSlots.isActive, true)];
    if (dayOfWeek) conditions.push(eq(jurnalTimeSlots.dayOfWeek, dayOfWeek));
    return db.select().from(jurnalTimeSlots)
      .where(and(...conditions))
      .orderBy(jurnalTimeSlots.dayOfWeek, jurnalTimeSlots.jamKe);
  }

  static async upsertTimeSlots(slots: { dayOfWeek: number; jamKe: number; waktuMulai: string; waktuSelesai: string; label?: string }[]) {
    if (!slots.length) return [];
    const results: any[] = [];
    for (const slot of slots) {
      if (!slot.waktuMulai || !slot.waktuSelesai) continue;
      // Try to find existing
      const existing = await db.select().from(jurnalTimeSlots)
        .where(and(eq(jurnalTimeSlots.dayOfWeek, slot.dayOfWeek), eq(jurnalTimeSlots.jamKe, slot.jamKe)))
        .limit(1);
      if (existing.length > 0) {
        const updated = await db.update(jurnalTimeSlots)
          .set({ waktuMulai: slot.waktuMulai, waktuSelesai: slot.waktuSelesai, label: slot.label || null, updatedAt: new Date() })
          .where(eq(jurnalTimeSlots.id, existing[0].id))
          .returning();
        results.push(updated[0]);
      } else {
        const inserted = await db.insert(jurnalTimeSlots)
          .values({ dayOfWeek: slot.dayOfWeek, jamKe: slot.jamKe, waktuMulai: slot.waktuMulai, waktuSelesai: slot.waktuSelesai, label: slot.label || null })
          .returning();
        results.push(inserted[0]);
      }
    }
    return results;
  }

  static async copyTimeSlots(fromDay: number, toDay: number) {
    const sourceSlots = await db.select().from(jurnalTimeSlots)
      .where(and(eq(jurnalTimeSlots.dayOfWeek, fromDay), eq(jurnalTimeSlots.isActive, true)))
      .orderBy(jurnalTimeSlots.jamKe);
    if (!sourceSlots.length) return [];

    // Delete existing slots for target day
    await db.delete(jurnalTimeSlots).where(eq(jurnalTimeSlots.dayOfWeek, toDay));

    // Insert copied slots
    const newSlots = sourceSlots.map(s => ({
      dayOfWeek: toDay,
      jamKe: s.jamKe,
      waktuMulai: s.waktuMulai,
      waktuSelesai: s.waktuSelesai,
      label: s.label,
    }));
    return db.insert(jurnalTimeSlots).values(newSlots).returning();
  }

  static async deleteTimeSlot(id: string) {
    return (await db.delete(jurnalTimeSlots).where(eq(jurnalTimeSlots.id, id)).returning())[0];
  }

  // ─── Teaching Methods (Shared) ───────────────────────────────

  static async getTeachingMethods() {
    return db.select().from(teachingMethods).orderBy(teachingMethods.name);
  }

  static async createTeachingMethod(name: string, createdBy?: string) {
    const trimmed = name.trim();
    if (!trimmed) throw new Error('Nama metode tidak boleh kosong');
    const results = await db.insert(teachingMethods).values({ name: trimmed, createdBy }).returning();
    return results[0];
  }

  // ─── Daily Class Report ──────────────────────────────────────────────

  static async getDailyClassReport(classId: string, date: string) {
    // 1. Get class info
    const [classInfo] = await db.select({ id: classes.id, name: classes.name })
      .from(classes).where(eq(classes.id, classId)).limit(1);
    if (!classInfo) throw new Error('Kelas tidak ditemukan');

    // 2. Get students in the class (active, sorted by name)
    const students = await db.select({
      id: studentProfiles.id,
      fullName: studentProfiles.fullName,
      nis: studentProfiles.nis,
      gender: studentProfiles.gender,
    })
      .from(studentProfiles)
      .where(and(eq(studentProfiles.classId, classId), eq(studentProfiles.status, 'active')))
      .orderBy(studentProfiles.fullName);

    // 3. Get jurnal entries for this class on this date (with teacher + subject)
    const entries = await db.select({
      id: jurnalEntries.id,
      teacherId: jurnalEntries.teacherId,
      teacherName: employees.name,
      subjectName: masterSubjects.nama,
      jamKe: jurnalEntries.jamKe,
      materiPembelajaran: jurnalEntries.materiPembelajaran,
      capaianPembelajaran: jurnalEntries.capaianPembelajaran,
    })
      .from(jurnalEntries)
      .leftJoin(employees, eq(jurnalEntries.teacherId, employees.id))
      .leftJoin(masterSubjects, eq(jurnalEntries.subjectId, masterSubjects.id))
      .where(and(eq(jurnalEntries.classId, classId), eq(jurnalEntries.date, date)))
      .orderBy(jurnalEntries.jamKe);

    // 4. Get student attendance for each jurnal entry
    const entryIds = entries.map(e => e.id);
    let attendanceRecordsData: { jurnalEntryId: string; studentId: string; status: string }[] = [];
    if (entryIds.length > 0) {
      attendanceRecordsData = await db.select({
        jurnalEntryId: jurnalStudentAttendance.jurnalEntryId,
        studentId: jurnalStudentAttendance.studentId,
        status: jurnalStudentAttendance.status,
      })
        .from(jurnalStudentAttendance)
        .where(sql`${jurnalStudentAttendance.jurnalEntryId} IN (${sql.join(entryIds.map(id => sql`${id}`), sql`, `)})`);
    }

    // 5. Get school name from site_settings
    const [schoolSetting] = await db.select({ value: siteSettings.value })
      .from(siteSettings)
      .where(eq(siteSettings.key, 'school_name'))
      .limit(1);
    const schoolName = schoolSetting?.value || 'MAN 2 LOTIM';

    // 6. Get active academic period (Single Source of Truth)
    const activePeriod = await AcademicPeriodService.getActivePeriod();
    const tahunAjaran = activePeriod.tahunAjaran || '-';
    const semester = activePeriod.semesterLabel.toUpperCase();

    return {
      classInfo,
      students,
      entries,
      attendanceRecords: attendanceRecordsData,
      schoolName,
      tahunAjaran,
      semester,
    };
  }
}
