import { db } from "../../db";
import {
  user,
  employees,
  siteSettings,
  schoolEvents,
  academicYears,
  teachingSubjects,
  kbmJadwal,
  jadwalVersion,
  classes,
  masterSubjects,
  ruangan,
  jurnalEntries,
  jurnalTimeSlots,
  tugasTambahan,
  tugasTambahanMaster,
  teacherDuties,
  masterDutyTypes,
  lkhWorkSchedules,
  lkhAdditionalTasks,
  lkhTemplates,
  lkhAgendas,
  lkhNotes,
  lkhEntries,
  lkhUserPreferences,
} from "../../db/schema";
import { and, desc, eq, gte, isNull, lte, or, sql } from "drizzle-orm";
import { randomUUID } from "crypto";
import { AcademicPeriodService } from "../academic-periods/service";

const DEFAULT_GLOBAL_TEMPLATES = [
  {
    clientUid: "global-tpl-kbm-ptm",
    title: "Pelaksanaan KBM Tatap Muka",
    category: "KBM",
    scopeRole: "guru",
    uraianFormat:
      "Melaksanakan pembelajaran mata pelajaran [Mata Pelajaran] di kelas [Kelas] materi [Topik/Materi].",
    exampleOutput: "Jurnal Mengajar & Presensi Kelas",
  },
  {
    clientUid: "global-tpl-kbm-evaluasi",
    title: "Evaluasi & Penilaian Harian",
    category: "KBM",
    scopeRole: "guru",
    uraianFormat:
      "Menyusun/mengoreksi instrumen evaluasi dan menilai hasil belajar mata pelajaran [Mata Pelajaran] kelas [Kelas].",
    exampleOutput: "Daftar Nilai / Soal Evaluasi",
  },
  {
    clientUid: "global-tpl-wali-kelas",
    title: "Pembinaan & Administrasi Wali Kelas",
    category: "Tugas Tambahan",
    scopeRole: "wali_kelas",
    uraianFormat:
      "Melakukan pendampingan kehadiran, ketertiban, serta koordinasi administrasi kelas [Kelas].",
    exampleOutput: "Catatan Pembinaan Siswa",
  },
  {
    clientUid: "global-tpl-tu-persuratan",
    title: "Pengelolaan Persuratan & Arsip Dinas",
    category: "Administrasi TU",
    scopeRole: "pegawai_tu",
    uraianFormat:
      "Memproses penomoran/pengagendaan surat [Jenis Surat] perihal [Perihal] dan mengarsipkan dokumen.",
    exampleOutput: "Arsip Surat / Buku Agenda",
  },
  {
    clientUid: "global-tpl-ptsp",
    title: "Pelayanan Terpadu Satu Pintu (PTSP)",
    category: "Pelayanan",
    scopeRole: "pegawai_tu",
    uraianFormat:
      "Melayani permohonan administrasi [Jenis Layanan] untuk [Pemohon/Unit] sesuai prosedur layanan.",
    exampleOutput: "Bukti Layanan / Tiket Selesai",
  },
  {
    clientUid: "global-tpl-rapat",
    title: "Rapat Koordinasi / Dinas",
    category: "Kegiatan Khusus",
    scopeRole: null,
    uraianFormat:
      "Mengikuti rapat koordinasi [Topik/Agenda Rapat] membahas [Hasil Pokok Pembahasan] di [Lokasi].",
    exampleOutput: "Notulen / Daftar Hadir Rapat",
  },
  {
    clientUid: "global-tpl-upacara-imtaq",
    title: "Upacara / Pembiasaan Imtaq",
    category: "Kegiatan Rutin",
    scopeRole: null,
    uraianFormat:
      "Mengikuti/mendampingi kegiatan [Upacara Bendera / Imtaq Pagi] bersama sivitas MAN 2 Lombok Timur.",
    exampleOutput: "Dokumentasi Kegiatan",
  },
];

const DEFAULT_CATEGORIES = [
  "KBM",
  "Tugas Tambahan",
  "Administrasi TU",
  "Pelayanan",
  "Membimbing Siswa",
  "Kegiatan Rutin",
  "Kegiatan Khusus",
  "Tugas Lainnya",
];

const DEFAULT_AGENDA_STATUSES = [
  "Terjadwal",
  "Kegiatan Khusus",
  "Rapat",
  "Dinas Luar",
  "Libur Nasional",
  "Cuti Bersama",
];

function getIsoDayOfWeek(dateStr: string): number {
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return 0;
  return new Date(y, m - 1, d).getDay(); // 0=Sunday, 1=Senin..6=Sabtu
}

function toHariName(dayOfWeek: number): string {
  const map: Record<number, string> = {
    0: "Minggu",
    1: "Senin",
    2: "Selasa",
    3: "Rabu",
    4: "Kamis",
    5: "Jumat",
    6: "Sabtu",
  };
  return map[dayOfWeek] || "Senin";
}

function getMonthDateRange(month: number, year: number): { startStr: string; endStr: string; totalDays: number } {
  const m = String(month + 1).padStart(2, "0");
  const lastDay = new Date(year, month + 1, 0).getDate();
  return {
    startStr: `${year}-${m}-01`,
    endStr: `${year}-${m}-${String(lastDay).padStart(2, "0")}`,
    totalDays: lastDay,
  };
}

function isHolidayEvent(category?: string | null, status?: string | null, isHolidayFlag?: boolean): boolean {
  if (isHolidayFlag) return true;
  const c = (category || "").toLowerCase();
  const s = (status || "").toLowerCase();
  return c === "holiday" || s.includes("libur") || s.includes("cuti");
}

function isStaffNonGuru(employeeType?: string | null, role?: string): boolean {
  if (role === "kepala_tu" || role === "pegawai_tu" || role === "operator") return true;
  if (employeeType && employeeType.toLowerCase().includes("tenaga kependidikan")) return true;
  return false;
}

export class LkhService {
  /** Resolve linked GTK employee ID for a user account (canonical ownership key) */
  private static async resolveEmployeeIdByUserId(userId: string): Promise<string | null> {
    const [emp] = await db
      .select({ id: employees.id })
      .from(employees)
      .where(eq(employees.userId, userId))
      .limit(1);
    return emp?.id || null;
  }

  /** Canonical ownership filter: prefer employee_id (survives account relink), fallback to user_id */
  private static ownerFilter(table: { userId: any; employeeId: any }, userId: string, employeeId: string | null) {
    return employeeId ? or(eq(table.employeeId, employeeId), eq(table.userId, userId)) : eq(table.userId, userId);
  }

  private static templateOwnerFilter(userId: string, employeeId: string | null) {
    return employeeId
      ? or(eq(lkhTemplates.isGlobal, true), eq(lkhTemplates.employeeId, employeeId), eq(lkhTemplates.userId, userId))
      : or(eq(lkhTemplates.isGlobal, true), eq(lkhTemplates.userId, userId));
  }

  private static isTemplateOwned(
    tpl: { userId: string | null; employeeId?: string | null },
    userId: string,
    employeeId: string | null
  ): boolean {
    return Boolean((employeeId && tpl.employeeId === employeeId) || tpl.userId === userId);
  }

  /** Ensure built-in global writing templates exist once (idempotent) */
  static async ensureDefaultTemplates() {
    for (const tpl of DEFAULT_GLOBAL_TEMPLATES) {
      await db
        .insert(lkhTemplates)
        .values({
          userId: null,
          isGlobal: true,
          scopeRole: tpl.scopeRole,
          title: tpl.title,
          category: tpl.category,
          uraianFormat: tpl.uraianFormat,
          exampleOutput: tpl.exampleOutput,
          isActive: true,
          usageCount: 0,
          clientUid: tpl.clientUid,
        })
        .onConflictDoNothing();
    }
  }

  /** Resolve institution defaults from site_settings + active academic year */
  static async getInstitutionAndGlobalConfig() {
    const keys = [
      "school_name",
      "district_city",
      "province",
      "principal_name",
      "principal_nip",
      "active_academic_year",
      "active_semester",
      "lkh_working_days_mode",
      "lkh_verification_enabled",
      "lkh_default_categories",
      "lkh_agenda_statuses",
    ];
    const rows = await db
      .select({ key: siteSettings.key, value: siteSettings.value })
      .from(siteSettings)
      .where(sql`${siteSettings.key} IN (${sql.join(keys.map((k) => sql`${k}`), sql`, `)})`);

    const map: Record<string, string> = {};
    for (const r of rows) {
      if (r.key && r.value !== null) map[r.key] = r.value;
    }

    const activePeriod = await AcademicPeriodService.getActivePeriod();

    const parseJsonList = (raw: string | undefined, fallback: string[]) => {
      if (!raw) return fallback;
      try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) && parsed.length > 0 ? parsed : fallback;
      } catch {
        return fallback;
      }
    };

    return {
      institution: {
        schoolName: map["school_name"] || "MAN 2 Lombok Timur",
        districtCity: map["district_city"] || "Lombok Timur",
        province: map["province"] || "Nusa Tenggara Barat",
        principalName: map["principal_name"] || "",
        principalNip: map["principal_nip"] || "",
      },
      academicContext: {
        academicYearId: activePeriod.academicYearId,
        semesterId: activePeriod.semesterId,
        tahunAjaran: activePeriod.tahunAjaran || map["active_academic_year"] || null,
        semester: activePeriod.semester || (map["active_semester"] || "ganjil").toLowerCase(),
      },
      globalLkhConfig: {
        workingDaysMode: (map["lkh_working_days_mode"] === "mon_fri" ? "mon_fri" : "mon_sat") as
          | "mon_sat"
          | "mon_fri",
        verificationEnabled: map["lkh_verification_enabled"] === "true",
        defaultCategories: parseJsonList(map["lkh_default_categories"], DEFAULT_CATEGORIES),
        agendaStatuses: parseJsonList(map["lkh_agenda_statuses"], DEFAULT_AGENDA_STATUSES),
      },
    };
  }

  /** Resolve logged-in user + linked employee + preferences */
  static async resolveActorContext(userId: string) {
    const [usr] = await db
      .select({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        image: user.image,
      })
      .from(user)
      .where(eq(user.id, userId))
      .limit(1);

    const [employee] = await db
      .select()
      .from(employees)
      .where(eq(employees.userId, userId))
      .limit(1);

    const prefRows = await db
      .select()
      .from(lkhUserPreferences)
      .where(this.ownerFilter(lkhUserPreferences, userId, employee?.id || null))
      .orderBy(desc(lkhUserPreferences.updatedAt));
    const prefs =
      (employee ? prefRows.find((r) => r.employeeId === employee.id) : undefined) ||
      prefRows.find((r) => r.userId === userId) ||
      prefRows[0];

    const sys = await this.getInstitutionAndGlobalConfig();

    const effectiveSignatureUrl = employee?.signatureUrl || prefs?.signatureUrl || null;
    const effectivePlace = prefs?.defaultReportPlace || sys.institution.districtCity || "Lombok Timur";
    const effectiveSupervisorName = prefs?.supervisorName || sys.institution.principalName || "-";
    const effectiveSupervisorNip = prefs?.supervisorNip || sys.institution.principalNip || "-";

    return {
      user: usr || null,
      employee: employee || null,
      preferences: {
        workingDaysMode: (prefs?.workingDaysMode || sys.globalLkhConfig.workingDaysMode) as
          | "mon_sat"
          | "mon_fri",
        defaultReportPlace: effectivePlace,
        supervisorName: effectiveSupervisorName,
        supervisorNip: effectiveSupervisorNip,
        unitKerja: prefs?.unitKerja || employee?.type || sys.institution.schoolName,
        signatureUrl: effectiveSignatureUrl,
        customCategories:
          Array.isArray(prefs?.customCategories) && prefs.customCategories.length > 0
            ? (prefs.customCategories as string[])
            : sys.globalLkhConfig.defaultCategories,
        agendaStatuses:
          Array.isArray(prefs?.agendaStatuses) && prefs.agendaStatuses.length > 0
            ? (prefs.agendaStatuses as string[])
            : sys.globalLkhConfig.agendaStatuses,
      },
      ...sys,
    };
  }

  /** Bootstrap endpoint: full profile + references for online UI & offline IDB hydration */
  static async getBootstrap(userId: string) {
    await this.ensureDefaultTemplates();
    const ctx = await this.resolveActorContext(userId);
    const employeeId = ctx.employee?.id || null;

    // Fetch current active year +/- school events for offline calendar cache
    const [allSchoolEvents, personalAgendas, templates, additionalTasks, workSchedules, unconvertedNotes] =
      await Promise.all([
        db.select().from(schoolEvents).orderBy(schoolEvents.eventDate),
        db
          .select()
          .from(lkhAgendas)
          .where(and(this.ownerFilter(lkhAgendas, userId, employeeId), isNull(lkhAgendas.deletedAt)))
          .orderBy(lkhAgendas.eventDate),
        this.getTemplates(userId, employeeId),
        this.getTasks(userId, employeeId, ctx.academicContext),
        db
          .select()
          .from(lkhWorkSchedules)
          .where(and(this.ownerFilter(lkhWorkSchedules, userId, employeeId), isNull(lkhWorkSchedules.deletedAt)))
          .orderBy(lkhWorkSchedules.dayOfWeek, lkhWorkSchedules.startTime),
        db
          .select()
          .from(lkhNotes)
          .where(and(this.ownerFilter(lkhNotes, userId, employeeId), isNull(lkhNotes.deletedAt)))
          .orderBy(desc(lkhNotes.noteDate)),
      ]);

    const weeklySchedules = employeeId
      ? await this.getUnifiedTeachingSchedule(employeeId, ctx.academicContext)
      : [];

    const recentDuties = employeeId
      ? await db
          .select({
            id: teacherDuties.id,
            dutyDate: teacherDuties.dutyDate,
            notes: teacherDuties.notes,
            dutyName: masterDutyTypes.name,
            dutyColor: masterDutyTypes.color,
            dutyIcon: masterDutyTypes.icon,
          })
          .from(teacherDuties)
          .leftJoin(masterDutyTypes, eq(teacherDuties.dutyTypeId, masterDutyTypes.id))
          .where(eq(teacherDuties.teacherId, employeeId))
          .orderBy(desc(teacherDuties.dutyDate))
          .limit(60)
      : [];

    return {
      ...ctx,
      isTendik: isStaffNonGuru(ctx.employee?.type, ctx.user?.role || undefined),
      references: {
        schoolEvents: allSchoolEvents,
        personalAgendas,
        templates,
        additionalTasks,
        teachingSchedules: weeklySchedules,
        workSchedules,
        teacherDuties: recentDuties,
        notes: unconvertedNotes,
      },
    };
  }

  /** Unified Teaching Schedule from active KBM scheduler version + fallback teaching_subjects */
  static async getUnifiedTeachingSchedule(
    employeeId: string,
    academicContext: { academicYearId: string | null; tahunAjaran: string | null; semester: string }
  ) {
    const slots = await db
      .select()
      .from(jurnalTimeSlots)
      .where(eq(jurnalTimeSlots.isActive, true));
    const slotMap = new Map<string, { start: string; end: string }>();
    for (const s of slots) {
      slotMap.set(`${s.dayOfWeek}-${s.jamKe}`, {
        start: String(s.waktuMulai).slice(0, 5),
        end: String(s.waktuSelesai).slice(0, 5),
      });
    }

    // 1. Check active KBM jadwal_version first if academicYearId resolved
    let kbmRows: Array<{
      id: string;
      dayOfWeek: number;
      jamKe: number;
      classId: string;
      className: string | null;
      subjectId: string;
      subjectName: string | null;
      roomName: string | null;
    }> = [];

    if (academicContext.academicYearId) {
      const [activeVer] = await db
        .select()
        .from(jadwalVersion)
        .where(
          and(
            eq(jadwalVersion.academicYearId, academicContext.academicYearId),
            eq(jadwalVersion.semester, academicContext.semester),
            eq(jadwalVersion.isAktif, true)
          )
        )
        .limit(1);

      const conditions = [
        eq(kbmJadwal.guruId, employeeId),
        eq(kbmJadwal.academicYearId, academicContext.academicYearId),
        eq(kbmJadwal.semester, academicContext.semester),
      ];
      if (activeVer) conditions.push(eq(kbmJadwal.versionId, activeVer.id));

      kbmRows = await db
        .select({
          id: kbmJadwal.id,
          dayOfWeek: kbmJadwal.dayOfWeek,
          jamKe: kbmJadwal.jamKe,
          classId: kbmJadwal.kelasId,
          className: classes.name,
          subjectId: kbmJadwal.subjectId,
          subjectName: masterSubjects.nama,
          roomName: ruangan.nama,
        })
        .from(kbmJadwal)
        .leftJoin(classes, eq(kbmJadwal.kelasId, classes.id))
        .leftJoin(masterSubjects, eq(kbmJadwal.subjectId, masterSubjects.id))
        .leftJoin(ruangan, eq(kbmJadwal.ruanganId, ruangan.id))
        .where(and(...conditions))
        .orderBy(kbmJadwal.dayOfWeek, kbmJadwal.jamKe);
    }

    // Merge consecutive slots in same day + class + subject for cleaner LKH items
    if (kbmRows.length > 0) {
      const merged: Array<{
        id: string;
        source: "kbm_jadwal";
        dayOfWeek: number;
        jamKeLabel: string;
        startTime: string;
        endTime: string;
        className: string;
        subjectName: string;
        roomName: string | null;
        startJam: number;
        endJam: number;
      }> = [];

      for (const row of kbmRows) {
        const time = slotMap.get(`${row.dayOfWeek}-${row.jamKe}`);
        const prev = merged[merged.length - 1];
        if (
          prev &&
          prev.dayOfWeek === row.dayOfWeek &&
          prev.className === (row.className || "-") &&
          prev.subjectName === (row.subjectName || "-") &&
          row.jamKe <= prev.endJam + 1
        ) {
          prev.endJam = row.jamKe;
          prev.jamKeLabel = `${prev.startJam}-${prev.endJam}`;
          if (time?.end) prev.endTime = time.end;
        } else {
          merged.push({
            id: row.id,
            source: "kbm_jadwal",
            dayOfWeek: row.dayOfWeek,
            jamKeLabel: String(row.jamKe),
            startTime: time?.start || `Jam ${row.jamKe}`,
            endTime: time?.end || "",
            className: row.className || "-",
            subjectName: row.subjectName || "-",
            roomName: row.roomName,
            startJam: row.jamKe,
            endJam: row.jamKe,
          });
        }
      }
      return merged;
    }

    // 2. Fallback to teaching_subjects
    const tsConds = [eq(teachingSubjects.employeeId, employeeId), eq(teachingSubjects.isActive, true)];
    if (academicContext.tahunAjaran) {
      tsConds.push(eq(teachingSubjects.tahunAjaran, academicContext.tahunAjaran));
    }
    const tsRows = await db
      .select({
        id: teachingSubjects.id,
        dayOfWeek: teachingSubjects.dayOfWeek,
        jamKe: teachingSubjects.jamKe,
        waktuMulai: teachingSubjects.waktuMulai,
        waktuSelesai: teachingSubjects.waktuSelesai,
        className: classes.name,
        subjectName: masterSubjects.nama,
      })
      .from(teachingSubjects)
      .leftJoin(classes, eq(teachingSubjects.classId, classes.id))
      .leftJoin(masterSubjects, eq(teachingSubjects.subjectId, masterSubjects.id))
      .where(and(...tsConds))
      .orderBy(teachingSubjects.dayOfWeek, teachingSubjects.jamKe);

    return tsRows.map((r) => ({
      id: r.id,
      source: "teaching_subjects" as const,
      dayOfWeek: r.dayOfWeek,
      jamKeLabel: r.jamKe || "-",
      startTime: r.waktuMulai ? String(r.waktuMulai).slice(0, 5) : "",
      endTime: r.waktuSelesai ? String(r.waktuSelesai).slice(0, 5) : "",
      className: r.className || "-",
      subjectName: r.subjectName || "-",
      roomName: null as string | null,
    }));
  }

  /** Aggregator for Generator Tahap 2 on specific date */
  static async getSourcesForDate(userId: string, dateStr: string) {
    await this.ensureDefaultTemplates();
    const ctx = await this.resolveActorContext(userId);
    const employeeId = ctx.employee?.id || null;
    const dayOfWeek = getIsoDayOfWeek(dateStr);
    const hariName = toHariName(dayOfWeek);

    const [
      globalEvents,
      personalAgendas,
      workSchedules,
      allTasks,
      templates,
      unconvertedNotes,
      existingEntries,
      weeklyTeaching,
      dayJurnals,
      dayTeacherDuties,
    ] = await Promise.all([
      db
        .select()
        .from(schoolEvents)
        .where(
          and(
            lte(schoolEvents.eventDate, dateStr),
            sql`COALESCE(${schoolEvents.endDate}, ${schoolEvents.eventDate}) >= ${dateStr}`
          )
        ),
      db
        .select()
        .from(lkhAgendas)
        .where(
          and(
            this.ownerFilter(lkhAgendas, userId, employeeId),
            isNull(lkhAgendas.deletedAt),
            lte(lkhAgendas.eventDate, dateStr),
            sql`COALESCE(${lkhAgendas.endDate}, ${lkhAgendas.eventDate}) >= ${dateStr}`
          )
        ),
      dayOfWeek >= 1 && dayOfWeek <= 6
        ? db
            .select()
            .from(lkhWorkSchedules)
            .where(
              and(
                this.ownerFilter(lkhWorkSchedules, userId, employeeId),
                eq(lkhWorkSchedules.dayOfWeek, dayOfWeek),
                eq(lkhWorkSchedules.isActive, true),
                isNull(lkhWorkSchedules.deletedAt)
              )
            )
        : Promise.resolve([]),
      this.getTasks(userId, employeeId, ctx.academicContext),
      this.getTemplates(userId, employeeId),
      db
        .select()
        .from(lkhNotes)
        .where(and(this.ownerFilter(lkhNotes, userId, employeeId), isNull(lkhNotes.deletedAt)))
        .orderBy(desc(lkhNotes.noteDate)),
      db
        .select({
          id: lkhEntries.id,
          sourceRefKey: lkhEntries.sourceRefKey,
          sourceType: lkhEntries.sourceType,
          kegiatan: lkhEntries.kegiatan,
          uraian: lkhEntries.uraian,
          outputText: lkhEntries.outputText,
          status: lkhEntries.status,
          clientUid: lkhEntries.clientUid,
        })
        .from(lkhEntries)
        .where(
          and(
            this.ownerFilter(lkhEntries, userId, employeeId),
            eq(lkhEntries.entryDate, dateStr),
            isNull(lkhEntries.deletedAt)
          )
        )
        .orderBy(lkhEntries.sortOrder, lkhEntries.createdAt),
      employeeId && dayOfWeek >= 1 && dayOfWeek <= 6
        ? this.getUnifiedTeachingSchedule(employeeId, ctx.academicContext)
        : Promise.resolve([]),
      employeeId
        ? db
            .select({
              id: jurnalEntries.id,
              jamKe: jurnalEntries.jamKe,
              className: classes.name,
              subjectName: masterSubjects.nama,
              materiPembelajaran: jurnalEntries.materiPembelajaran,
              metode: jurnalEntries.metode,
              capaianPembelajaran: jurnalEntries.capaianPembelajaran,
              jumlahHadir: jurnalEntries.jumlahHadir,
              totalSiswa: jurnalEntries.totalSiswa,
              status: jurnalEntries.status,
            })
            .from(jurnalEntries)
            .leftJoin(classes, eq(jurnalEntries.classId, classes.id))
            .leftJoin(masterSubjects, eq(jurnalEntries.subjectId, masterSubjects.id))
            .where(and(eq(jurnalEntries.teacherId, employeeId), eq(jurnalEntries.date, dateStr)))
        : Promise.resolve([]),
      employeeId
        ? db
            .select({
              id: teacherDuties.id,
              dutyDate: teacherDuties.dutyDate,
              notes: teacherDuties.notes,
              dutyName: masterDutyTypes.name,
              dutyIcon: masterDutyTypes.icon,
            })
            .from(teacherDuties)
            .leftJoin(masterDutyTypes, eq(teacherDuties.dutyTypeId, masterDutyTypes.id))
            .where(and(eq(teacherDuties.teacherId, employeeId), eq(teacherDuties.dutyDate, dateStr)))
        : Promise.resolve([]),
    ]);

    const holidayReasons: string[] = [];
    if (dayOfWeek === 0) holidayReasons.push("Hari Minggu");
    if (ctx.preferences.workingDaysMode === "mon_fri" && dayOfWeek === 6) {
      holidayReasons.push("Hari Sabtu (mode 5 hari kerja)");
    }

    const agendas = [
      ...globalEvents.map((ev) => {
        const holiday = isHolidayEvent(ev.category, null, false);
        if (holiday) holidayReasons.push(ev.title);
        return {
          sourceRefKey: `school-event:${ev.id}:${dateStr}`,
          id: ev.id,
          origin: "school_events" as const,
          title: ev.title,
          description: ev.description || ev.title,
          category: ev.category,
          isHoliday: holiday,
          timeLabel: "Agenda Madrasah",
        };
      }),
      ...personalAgendas.map((ag) => {
        const holiday = isHolidayEvent(ag.category, ag.status, ag.isHoliday);
        if (holiday) holidayReasons.push(ag.title);
        return {
          sourceRefKey: `lkh-agenda:${ag.id}:${dateStr}`,
          id: ag.id,
          origin: "lkh_agendas" as const,
          title: ag.title,
          description: ag.description || ag.title,
          category: ag.category,
          status: ag.status,
          location: ag.location,
          isHoliday: holiday,
          timeLabel: ag.startTime ? `${ag.startTime}${ag.endTime ? ` - ${ag.endTime}` : ""}` : ag.status,
        };
      }),
    ];

    const teachingDayItems = weeklyTeaching
      .filter((w) => w.dayOfWeek === dayOfWeek)
      .map((w) => ({
        sourceRefKey: `teaching:${w.id}:${dateStr}`,
        id: w.id,
        origin: w.source,
        kegiatan: `KBM - ${w.subjectName}`,
        uraian: `Melaksanakan pembelajaran ${w.subjectName} di kelas ${w.className} (Jam ke-${w.jamKeLabel}${w.startTime ? `, pukul ${w.startTime}${w.endTime ? `-${w.endTime}` : ""}` : ""}).`,
        output: "Jurnal Mengajar & Daftar Hadir",
        meta: { className: w.className, subjectName: w.subjectName, jamKe: w.jamKeLabel },
      }));

    const jurnalItems = dayJurnals.map((j) => ({
      sourceRefKey: `jurnal:${j.id}:${dateStr}`,
      id: j.id,
      kegiatan: `KBM - ${j.subjectName || "Mata Pelajaran"}`,
      uraian: `Melaksanakan KBM ${j.subjectName || ""} di kelas ${j.className || "-"}${j.materiPembelajaran ? ` materi "${j.materiPembelajaran}"` : ""}${j.metode ? ` dengan metode ${j.metode}` : ""}.`,
      output: j.capaianPembelajaran || `Jurnal Mengajar (${j.jumlahHadir || 0}/${j.totalSiswa || 0} siswa hadir)`,
      meta: { className: j.className, jamKe: j.jamKe, status: j.status },
    }));

    const workScheduleItems = workSchedules.map((ws) => ({
      sourceRefKey: `work-sched:${ws.id}:${dateStr}`,
      id: ws.id,
      kegiatan: ws.scheduleType === "piket" ? `Piket - ${ws.activityTitle}` : ws.activityTitle,
      uraian:
        ws.description ||
        `Melaksanakan ${ws.activityTitle}${ws.unitKerja ? ` di ${ws.unitKerja}` : ""} pada jam ${ws.startTime} - ${ws.endTime}.`,
      output: ws.scheduleType === "piket" ? "Laporan Piket" : "Dokumentasi / Arsip Kerja",
      meta: { type: ws.scheduleType, time: `${ws.startTime} - ${ws.endTime}`, unitKerja: ws.unitKerja },
    }));

    // Additional tasks matching this day (both LKH task patterns, KBM tugasTambahan, and dated teacher_duties)
    const taskItems: Array<{
      sourceRefKey: string;
      kegiatan: string;
      uraian: string;
      output: string;
      badge: string;
    }> = [];

    for (const d of dayTeacherDuties) {
      taskItems.push({
        sourceRefKey: `teacher-duty:${d.id}:${dateStr}`,
        kegiatan: d.dutyName || "Tugas Piket Guru",
        uraian: d.notes || `Melaksanakan tugas sebagai ${d.dutyName || "petugas piket"} sesuai jadwal madrasah.`,
        output: "Daftar Hadir / Laporan Tugas",
        badge: "Jadwal Piket Madrasah",
      });
    }

    for (const t of allTasks.lkhTasks) {
      if (t.status === "selesai") continue;
      if (t.startDate && dateStr < t.startDate) continue;
      if (t.endDate && dateStr > t.endDate) continue;

      const patterns = Array.isArray(t.dayPatterns) ? (t.dayPatterns as Array<{ hari: string; uraian: string[]; output?: string }>) : [];
      const matchingPatterns = patterns.filter((p) => p.hari === hariName || p.hari === "Tiap Hari");
      if (matchingPatterns.length > 0) {
        matchingPatterns.forEach((pat) => {
          (pat.uraian || []).forEach((u, idx) => {
            if (!u?.trim()) return;
            taskItems.push({
              sourceRefKey: `lkh-task:${t.id}:${pat.hari}:${idx}:${dateStr}`,
              kegiatan: t.namaTugas,
              uraian: u,
              output: pat.output || t.defaultOutput || "Laporan / Dokumentasi",
              badge: t.jabatanTerkait || t.kategori,
            });
          });
        });
      } else if (t.responsibilityDesc) {
        taskItems.push({
          sourceRefKey: `lkh-task-desc:${t.id}:${dateStr}`,
          kegiatan: t.namaTugas,
          uraian: t.responsibilityDesc,
          output: t.defaultOutput || "Laporan / Dokumentasi",
          badge: t.jabatanTerkait || t.kategori,
        });
      }
    }

    // KBM tugas tambahan yang belum punya custom pattern di lkh_additional_tasks
    const linkedKbmIds = new Set(allTasks.lkhTasks.map((t) => t.kbmTugasId).filter(Boolean));
    for (const kt of allTasks.kbmAssignments) {
      if (linkedKbmIds.has(kt.id)) continue;
      taskItems.push({
        sourceRefKey: `kbm-tugas:${kt.id}:${dateStr}`,
        kegiatan: kt.namaTugas || "Tugas Tambahan",
        uraian:
          kt.keterangan ||
          `Melaksanakan tugas tambahan sebagai ${kt.namaTugas || "pejabat/koordinator"} (${kt.setaraJam} JP/minggu).`,
        output: "Laporan / Dokumentasi Tugas",
        badge: "Tugas Tambahan KBM",
      });
    }

    const activeTemplates = templates.filter((t) => t.isActive);
    const usedSourceKeys = new Set(existingEntries.map((e) => e.sourceRefKey).filter(Boolean) as string[]);

    return {
      date: dateStr,
      dayOfWeek,
      hariName,
      isHoliday: holidayReasons.length > 0,
      holidayReasons,
      usedSourceKeys: Array.from(usedSourceKeys),
      existingEntries,
      agendas,
      teachingSchedules: teachingDayItems,
      jurnals: jurnalItems,
      workSchedules: workScheduleItems,
      additionalTasks: taskItems,
      templates: activeTemplates,
      notes: unconvertedNotes,
    };
  }

  /** Monthly dashboard metrics + activity calendar + upcoming agenda/tasks */
  static async getDashboardData(userId: string, month: number, year: number) {
    const ctx = await this.resolveActorContext(userId);
    const employeeId = ctx.employee?.id || null;
    const { startStr, endStr, totalDays } = getMonthDateRange(month, year);

    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
      now.getDate()
    ).padStart(2, "0")}`;

    const [monthEntries, globalEvents, personalAgendas, tasksData] = await Promise.all([
      db
        .select()
        .from(lkhEntries)
        .where(
          and(
            this.ownerFilter(lkhEntries, userId, employeeId),
            isNull(lkhEntries.deletedAt),
            gte(lkhEntries.entryDate, startStr),
            lte(lkhEntries.entryDate, endStr)
          )
        )
        .orderBy(desc(lkhEntries.entryDate), lkhEntries.sortOrder),
      db
        .select()
        .from(schoolEvents)
        .where(
          and(
            lte(schoolEvents.eventDate, endStr),
            sql`COALESCE(${schoolEvents.endDate}, ${schoolEvents.eventDate}) >= ${startStr}`
          )
        )
        .orderBy(schoolEvents.eventDate),
      db
        .select()
        .from(lkhAgendas)
        .where(
          and(
            this.ownerFilter(lkhAgendas, userId, employeeId),
            isNull(lkhAgendas.deletedAt),
            lte(lkhAgendas.eventDate, endStr),
            sql`COALESCE(${lkhAgendas.endDate}, ${lkhAgendas.eventDate}) >= ${startStr}`
          )
        )
        .orderBy(lkhAgendas.eventDate),
      this.getTasks(userId, employeeId, ctx.academicContext),
    ]);

    // Build holiday dates set for this month
    const holidaySet = new Set<string>();
    const markRangeHoliday = (start: string, end: string | null) => {
      const s = new Date(`${start}T00:00:00`);
      const e = new Date(`${end || start}T00:00:00`);
      for (let d = new Date(s); d <= e; d.setDate(d.getDate() + 1)) {
        if (d.getFullYear() === year && d.getMonth() === month) {
          const ds = `${year}-${String(month + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
          holidaySet.add(ds);
        }
      }
    };

    for (const ev of globalEvents) {
      if (isHolidayEvent(ev.category, null, false)) {
        markRangeHoliday(ev.eventDate, ev.endDate);
      }
    }
    for (const ag of personalAgendas) {
      if (isHolidayEvent(ag.category, ag.status, ag.isHoliday)) {
        markRangeHoliday(ag.eventDate, ag.endDate);
      }
    }

    let targetActiveDays = 0;
    for (let day = 1; day <= totalDays; day++) {
      const dow = new Date(year, month, day).getDay();
      if (dow === 0) continue;
      if (ctx.preferences.workingDaysMode === "mon_fri" && dow === 6) continue;
      const ds = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      if (holidaySet.has(ds)) continue;
      targetActiveDays++;
    }

    const filledDates = new Set(monthEntries.filter((e) => e.status === "saved").map((e) => e.entryDate));
    const draftDates = new Set(monthEntries.filter((e) => e.status === "draft").map((e) => e.entryDate));
    const todayEntries = monthEntries.filter((e) => e.entryDate === todayStr);

    const upcomingAgendas = [
      ...globalEvents
        .filter((e) => (e.endDate || e.eventDate) >= todayStr)
        .map((e) => ({
          id: e.id,
          title: e.title,
          date: e.eventDate,
          endDate: e.endDate,
          category: e.category,
          isHoliday: isHolidayEvent(e.category, null, false),
          origin: "madrasah" as const,
        })),
      ...personalAgendas
        .filter((a) => (a.endDate || a.eventDate) >= todayStr)
        .map((a) => ({
          id: a.id,
          title: a.title,
          date: a.eventDate,
          endDate: a.endDate,
          category: a.status || a.category,
          isHoliday: isHolidayEvent(a.category, a.status, a.isHoliday),
          origin: "personal" as const,
        })),
    ]
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 6);

    const pendingTasks = tasksData.lkhTasks.filter((t) => t.status !== "selesai");

    return {
      month,
      year,
      todayStr,
      summary: {
        todayCount: todayEntries.length,
        todaySavedCount: todayEntries.filter((e) => e.status === "saved").length,
        todayDraftCount: todayEntries.filter((e) => e.status === "draft").length,
        filledDays: filledDates.size,
        targetActiveDays,
        totalMonthEntries: monthEntries.length,
        progressPct:
          targetActiveDays > 0 ? Math.min(100, Math.round((filledDates.size / targetActiveDays) * 100)) : 0,
      },
      filledDates: Array.from(filledDates),
      draftDates: Array.from(draftDates),
      holidayDates: Array.from(holidaySet),
      recentEntries: monthEntries.slice(0, 5),
      upcomingAgendas,
      pendingTasksCount: pendingTasks.length,
      pendingTasks: pendingTasks.slice(0, 5),
    };
  }

  // ═══ ENTRIES CRUD ═══

  static async listEntries(
    userId: string,
    filters: {
      month?: number;
      year?: number;
      date?: string;
      status?: string;
      sourceType?: string;
      q?: string;
    }
  ) {
    const employeeId = await this.resolveEmployeeIdByUserId(userId);
    const conds: any[] = [this.ownerFilter(lkhEntries, userId, employeeId), isNull(lkhEntries.deletedAt)];

    if (filters.date) {
      conds.push(eq(lkhEntries.entryDate, filters.date));
    } else if (filters.month !== undefined && filters.year !== undefined) {
      const { startStr, endStr } = getMonthDateRange(filters.month, filters.year);
      conds.push(gte(lkhEntries.entryDate, startStr), lte(lkhEntries.entryDate, endStr));
    }
    if (filters.status) conds.push(eq(lkhEntries.status, filters.status));
    if (filters.sourceType) conds.push(eq(lkhEntries.sourceType, filters.sourceType));

    const rows = await db
      .select()
      .from(lkhEntries)
      .where(and(...conds))
      .orderBy(desc(lkhEntries.entryDate), lkhEntries.sortOrder, lkhEntries.createdAt);

    if (filters.q?.trim()) {
      const needle = filters.q.trim().toLowerCase();
      return rows.filter(
        (r) =>
          r.kegiatan.toLowerCase().includes(needle) ||
          r.uraian.toLowerCase().includes(needle) ||
          (r.outputText || "").toLowerCase().includes(needle) ||
          (r.groupLabel || "").toLowerCase().includes(needle)
      );
    }
    return rows;
  }

  static async createOrUpsertEntriesBatch(
    userId: string,
    employeeId: string | null,
    items: Array<{
      id?: string;
      clientUid?: string;
      entryDate: string;
      groupLabel?: string | null;
      kegiatan: string;
      uraian: string;
      outputText?: string | null;
      notes?: string | null;
      sortOrder?: number;
      status?: "draft" | "saved";
      sourceType?: string;
      sourceRefKey?: string | null;
    }>
  ) {
    const effEmployeeId = employeeId ?? (await this.resolveEmployeeIdByUserId(userId));
    const saved: any[] = [];
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const clientUid = item.clientUid || randomUUID();

      // Prevent pulling exact same automatic source twice on same date (unless already deleted)
      if (item.sourceRefKey) {
        const existingSource = await db
          .select()
          .from(lkhEntries)
          .where(
            and(
              this.ownerFilter(lkhEntries, userId, effEmployeeId),
              eq(lkhEntries.entryDate, item.entryDate),
              eq(lkhEntries.sourceRefKey, item.sourceRefKey),
              isNull(lkhEntries.deletedAt)
            )
          )
          .limit(1);

        if (existingSource.length > 0) {
          const [updated] = await db
            .update(lkhEntries)
            .set({
              employeeId: effEmployeeId ?? existingSource[0].employeeId,
              kegiatan: item.kegiatan.trim(),
              uraian: item.uraian.trim(),
              outputText: item.outputText ?? existingSource[0].outputText,
              groupLabel: item.groupLabel ?? existingSource[0].groupLabel,
              notes: item.notes ?? existingSource[0].notes,
              status: item.status || existingSource[0].status,
              sortOrder: item.sortOrder ?? existingSource[0].sortOrder,
              serverVersion: existingSource[0].serverVersion + 1,
              updatedAt: new Date(),
            })
            .where(eq(lkhEntries.id, existingSource[0].id))
            .returning();
          saved.push(updated);
          continue;
        }
      }

      const [existingByClient] = await db
        .select()
        .from(lkhEntries)
        .where(and(this.ownerFilter(lkhEntries, userId, effEmployeeId), eq(lkhEntries.clientUid, clientUid)))
        .limit(1);

      if (existingByClient) {
        const [updated] = await db
          .update(lkhEntries)
          .set({
            employeeId: effEmployeeId ?? existingByClient.employeeId,
            entryDate: item.entryDate,
            groupLabel: item.groupLabel ?? null,
            kegiatan: item.kegiatan.trim(),
            uraian: item.uraian.trim(),
            outputText: item.outputText ?? null,
            notes: item.notes ?? null,
            sortOrder: item.sortOrder ?? i,
            status: item.status || "saved",
            sourceType: item.sourceType || "manual",
            sourceRefKey: item.sourceRefKey ?? null,
            deletedAt: null,
            serverVersion: existingByClient.serverVersion + 1,
            updatedAt: new Date(),
          })
          .where(eq(lkhEntries.id, existingByClient.id))
          .returning();
        saved.push(updated);
      } else {
        const [inserted] = await db
          .insert(lkhEntries)
          .values({
            userId,
            employeeId: effEmployeeId,
            entryDate: item.entryDate,
            groupLabel: item.groupLabel ?? null,
            kegiatan: item.kegiatan.trim(),
            uraian: item.uraian.trim(),
            outputText: item.outputText ?? null,
            notes: item.notes ?? null,
            sortOrder: item.sortOrder ?? i,
            status: item.status || "saved",
            sourceType: item.sourceType || "manual",
            sourceRefKey: item.sourceRefKey ?? null,
            clientUid,
          })
          .returning();
        saved.push(inserted);
      }
    }
    return saved;
  }

  static async updateEntry(
    userId: string,
    id: string,
    data: Partial<{
      entryDate: string;
      groupLabel: string | null;
      kegiatan: string;
      uraian: string;
      outputText: string | null;
      notes: string | null;
      sortOrder: number;
      status: string;
    }>
  ) {
    const employeeId = await this.resolveEmployeeIdByUserId(userId);
    const [existing] = await db
      .select()
      .from(lkhEntries)
      .where(and(eq(lkhEntries.id, id), this.ownerFilter(lkhEntries, userId, employeeId), isNull(lkhEntries.deletedAt)))
      .limit(1);
    if (!existing) return null;

    const [updated] = await db
      .update(lkhEntries)
      .set({
        ...data,
        employeeId: employeeId ?? existing.employeeId,
        serverVersion: existing.serverVersion + 1,
        updatedAt: new Date(),
      })
      .where(eq(lkhEntries.id, id))
      .returning();
    return updated;
  }

  static async deleteEntry(userId: string, id: string) {
    const employeeId = await this.resolveEmployeeIdByUserId(userId);
    const [existing] = await db
      .select()
      .from(lkhEntries)
      .where(and(eq(lkhEntries.id, id), this.ownerFilter(lkhEntries, userId, employeeId), isNull(lkhEntries.deletedAt)))
      .limit(1);
    if (!existing) return null;

    const [deleted] = await db
      .update(lkhEntries)
      .set({
        deletedAt: new Date(),
        serverVersion: existing.serverVersion + 1,
        updatedAt: new Date(),
      })
      .where(eq(lkhEntries.id, id))
      .returning();
    return deleted;
  }

  static async duplicateEntry(userId: string, employeeId: string | null, id: string, targetDate?: string) {
    const effEmployeeId = employeeId ?? (await this.resolveEmployeeIdByUserId(userId));
    const [orig] = await db
      .select()
      .from(lkhEntries)
      .where(and(eq(lkhEntries.id, id), this.ownerFilter(lkhEntries, userId, effEmployeeId), isNull(lkhEntries.deletedAt)))
      .limit(1);
    if (!orig) return null;

    const [copy] = await db
      .insert(lkhEntries)
      .values({
        userId,
        employeeId: effEmployeeId ?? orig.employeeId,
        entryDate: targetDate || orig.entryDate,
        groupLabel: orig.groupLabel,
        kegiatan: orig.kegiatan,
        uraian: orig.uraian,
        outputText: orig.outputText,
        notes: orig.notes,
        sortOrder: orig.sortOrder + 1,
        status: "draft",
        sourceType: orig.sourceType,
        sourceRefKey: null, // intentional manual copy
        clientUid: randomUUID(),
      })
      .returning();
    return copy;
  }

  // ═══ TEMPLATES ═══

  static async getTemplates(userId: string, employeeId?: string | null) {
    await this.ensureDefaultTemplates();
    const empId = employeeId !== undefined ? employeeId : await this.resolveEmployeeIdByUserId(userId);
    return db
      .select()
      .from(lkhTemplates)
      .where(
        and(
          isNull(lkhTemplates.deletedAt),
          this.templateOwnerFilter(userId, empId)
        )
      )
      .orderBy(desc(lkhTemplates.isGlobal), desc(lkhTemplates.usageCount), lkhTemplates.title);
  }

  static async createTemplate(
    userId: string,
    isAdmin: boolean,
    data: {
      title: string;
      category?: string;
      uraianFormat: string;
      exampleOutput?: string;
      isGlobal?: boolean;
      scopeRole?: string | null;
      isActive?: boolean;
      clientUid?: string;
    },
    employeeId?: string | null
  ) {
    const isGlobal = isAdmin && Boolean(data.isGlobal);
    const empId = isGlobal ? null : (employeeId !== undefined ? employeeId : await this.resolveEmployeeIdByUserId(userId));
    const [created] = await db
      .insert(lkhTemplates)
      .values({
        userId: isGlobal ? null : userId,
        employeeId: empId,
        isGlobal,
        scopeRole: data.scopeRole || null,
        title: data.title.trim(),
        category: data.category || "Kegiatan Khusus",
        uraianFormat: data.uraianFormat.trim(),
        exampleOutput: data.exampleOutput || null,
        isActive: data.isActive ?? true,
        clientUid: data.clientUid || randomUUID(),
      })
      .returning();
    return created;
  }

  static async updateTemplate(userId: string, isAdmin: boolean, id: string, data: any) {
    const empId = await this.resolveEmployeeIdByUserId(userId);
    const [existing] = await db
      .select()
      .from(lkhTemplates)
      .where(and(eq(lkhTemplates.id, id), isNull(lkhTemplates.deletedAt)))
      .limit(1);
    if (!existing) return null;
    if (existing.isGlobal && !isAdmin) return "FORBIDDEN";
    if (!existing.isGlobal && !this.isTemplateOwned(existing, userId, empId)) return "FORBIDDEN";

    const [updated] = await db
      .update(lkhTemplates)
      .set({
        employeeId: existing.isGlobal ? null : (empId ?? existing.employeeId),
        title: data.title ?? existing.title,
        category: data.category ?? existing.category,
        uraianFormat: data.uraianFormat ?? existing.uraianFormat,
        exampleOutput: data.exampleOutput !== undefined ? data.exampleOutput : existing.exampleOutput,
        scopeRole: data.scopeRole !== undefined ? data.scopeRole : existing.scopeRole,
        isActive: data.isActive !== undefined ? data.isActive : existing.isActive,
        serverVersion: existing.serverVersion + 1,
        updatedAt: new Date(),
      })
      .where(eq(lkhTemplates.id, id))
      .returning();
    return updated;
  }

  static async deleteTemplate(userId: string, isAdmin: boolean, id: string) {
    const empId = await this.resolveEmployeeIdByUserId(userId);
    const [existing] = await db
      .select()
      .from(lkhTemplates)
      .where(and(eq(lkhTemplates.id, id), isNull(lkhTemplates.deletedAt)))
      .limit(1);
    if (!existing) return null;
    if (existing.isGlobal && !isAdmin) return "FORBIDDEN";
    if (!existing.isGlobal && !this.isTemplateOwned(existing, userId, empId)) return "FORBIDDEN";

    const [deleted] = await db
      .update(lkhTemplates)
      .set({ deletedAt: new Date(), serverVersion: existing.serverVersion + 1, updatedAt: new Date() })
      .where(eq(lkhTemplates.id, id))
      .returning();
    return deleted;
  }

  static async duplicateTemplate(userId: string, id: string, employeeId?: string | null) {
    const empId = employeeId !== undefined ? employeeId : await this.resolveEmployeeIdByUserId(userId);
    const [orig] = await db
      .select()
      .from(lkhTemplates)
      .where(and(eq(lkhTemplates.id, id), isNull(lkhTemplates.deletedAt)))
      .limit(1);
    if (!orig) return null;
    if (!orig.isGlobal && !this.isTemplateOwned(orig, userId, empId)) return "FORBIDDEN";

    const [copy] = await db
      .insert(lkhTemplates)
      .values({
        userId,
        employeeId: empId,
        isGlobal: false,
        scopeRole: orig.scopeRole,
        title: `${orig.title} (Salinan)`,
        category: orig.category,
        uraianFormat: orig.uraianFormat,
        exampleOutput: orig.exampleOutput,
        isActive: true,
        clientUid: randomUUID(),
      })
      .returning();
    return copy;
  }

  // ═══ TASKS & WORK SCHEDULES ═══

  static async getTasks(
    userId: string,
    employeeId: string | null,
    academicContext: { academicYearId: string | null; tahunAjaran: string | null; semester: string }
  ) {
    const effEmpId = employeeId ?? (await this.resolveEmployeeIdByUserId(userId));
    const lkhTasks = await db
      .select()
      .from(lkhAdditionalTasks)
      .where(and(this.ownerFilter(lkhAdditionalTasks, userId, effEmpId), isNull(lkhAdditionalTasks.deletedAt)))
      .orderBy(desc(lkhAdditionalTasks.updatedAt));

    const kbmAssignments =
      effEmpId && academicContext.academicYearId
        ? await db
            .select({
              id: tugasTambahan.id,
              namaTugas: tugasTambahanMaster.namaTugas,
              kategori: tugasTambahanMaster.kategori,
              keterangan: tugasTambahan.keterangan,
              setaraJam: tugasTambahan.setaraJam,
              semester: tugasTambahan.semester,
            })
            .from(tugasTambahan)
            .leftJoin(tugasTambahanMaster, eq(tugasTambahan.masterId, tugasTambahanMaster.id))
            .where(
              and(
                eq(tugasTambahan.guruId, effEmpId),
                eq(tugasTambahan.academicYearId, academicContext.academicYearId),
                eq(tugasTambahan.semester, academicContext.semester)
              )
            )
        : [];

    const duties = effEmpId
      ? await db
          .select({
            id: teacherDuties.id,
            dutyDate: teacherDuties.dutyDate,
            notes: teacherDuties.notes,
            dutyName: masterDutyTypes.name,
            dutyColor: masterDutyTypes.color,
            dutyIcon: masterDutyTypes.icon,
          })
          .from(teacherDuties)
          .leftJoin(masterDutyTypes, eq(teacherDuties.dutyTypeId, masterDutyTypes.id))
          .where(eq(teacherDuties.teacherId, effEmpId))
          .orderBy(desc(teacherDuties.dutyDate))
          .limit(30)
      : [];

    return { lkhTasks, kbmAssignments, teacherDuties: duties };
  }

  static async createTask(userId: string, employeeId: string | null, data: any) {
    const effEmpId = employeeId ?? (await this.resolveEmployeeIdByUserId(userId));
    const [created] = await db
      .insert(lkhAdditionalTasks)
      .values({
        userId,
        employeeId: effEmpId,
        kbmTugasId: data.kbmTugasId || null,
        namaTugas: data.namaTugas.trim(),
        jabatanTerkait: data.jabatanTerkait || null,
        kategori: data.kategori || "Tugas Tambahan",
        periode: data.periode || null,
        startDate: data.startDate || null,
        endDate: data.endDate || null,
        responsibilityDesc: data.responsibilityDesc || null,
        defaultOutput: data.defaultOutput || null,
        status: data.status || "berjalan",
        dayPatterns: Array.isArray(data.dayPatterns) ? data.dayPatterns : [],
        clientUid: data.clientUid || randomUUID(),
      })
      .returning();
    return created;
  }

  static async updateTask(userId: string, id: string, data: any) {
    const empId = await this.resolveEmployeeIdByUserId(userId);
    const [existing] = await db
      .select()
      .from(lkhAdditionalTasks)
      .where(and(eq(lkhAdditionalTasks.id, id), this.ownerFilter(lkhAdditionalTasks, userId, empId), isNull(lkhAdditionalTasks.deletedAt)))
      .limit(1);
    if (!existing) return null;

    const [updated] = await db
      .update(lkhAdditionalTasks)
      .set({
        employeeId: empId ?? existing.employeeId,
        namaTugas: data.namaTugas ?? existing.namaTugas,
        jabatanTerkait: data.jabatanTerkait !== undefined ? data.jabatanTerkait : existing.jabatanTerkait,
        kategori: data.kategori ?? existing.kategori,
        periode: data.periode !== undefined ? data.periode : existing.periode,
        startDate: data.startDate !== undefined ? data.startDate || null : existing.startDate,
        endDate: data.endDate !== undefined ? data.endDate || null : existing.endDate,
        responsibilityDesc:
          data.responsibilityDesc !== undefined ? data.responsibilityDesc : existing.responsibilityDesc,
        defaultOutput: data.defaultOutput !== undefined ? data.defaultOutput : existing.defaultOutput,
        status: data.status ?? existing.status,
        dayPatterns: data.dayPatterns !== undefined ? data.dayPatterns : existing.dayPatterns,
        serverVersion: existing.serverVersion + 1,
        updatedAt: new Date(),
      })
      .where(eq(lkhAdditionalTasks.id, id))
      .returning();
    return updated;
  }

  static async deleteTask(userId: string, id: string) {
    const empId = await this.resolveEmployeeIdByUserId(userId);
    const [existing] = await db
      .select()
      .from(lkhAdditionalTasks)
      .where(and(eq(lkhAdditionalTasks.id, id), this.ownerFilter(lkhAdditionalTasks, userId, empId), isNull(lkhAdditionalTasks.deletedAt)))
      .limit(1);
    if (!existing) return null;

    const [deleted] = await db
      .update(lkhAdditionalTasks)
      .set({ deletedAt: new Date(), serverVersion: existing.serverVersion + 1, updatedAt: new Date() })
      .where(eq(lkhAdditionalTasks.id, id))
      .returning();
    return deleted;
  }

  // ═══ WORK SCHEDULES (Tendik/TU/Rutin) ═══

  static async listWorkSchedules(userId: string) {
    const empId = await this.resolveEmployeeIdByUserId(userId);
    return db
      .select()
      .from(lkhWorkSchedules)
      .where(and(this.ownerFilter(lkhWorkSchedules, userId, empId), isNull(lkhWorkSchedules.deletedAt)))
      .orderBy(lkhWorkSchedules.dayOfWeek, lkhWorkSchedules.startTime);
  }

  static async createWorkSchedule(userId: string, employeeId: string | null, data: any) {
    const effEmpId = employeeId ?? (await this.resolveEmployeeIdByUserId(userId));
    const [created] = await db
      .insert(lkhWorkSchedules)
      .values({
        userId,
        employeeId: effEmpId,
        dayOfWeek: Number(data.dayOfWeek),
        scheduleType: data.scheduleType || "rutin",
        shiftName: data.shiftName || null,
        unitKerja: data.unitKerja || null,
        location: data.location || null,
        startTime: data.startTime,
        endTime: data.endTime,
        activityTitle: data.activityTitle.trim(),
        description: data.description || null,
        color: data.color || "#059669",
        isActive: data.isActive ?? true,
        clientUid: data.clientUid || randomUUID(),
      })
      .returning();
    return created;
  }

  static async updateWorkSchedule(userId: string, id: string, data: any) {
    const empId = await this.resolveEmployeeIdByUserId(userId);
    const [existing] = await db
      .select()
      .from(lkhWorkSchedules)
      .where(and(eq(lkhWorkSchedules.id, id), this.ownerFilter(lkhWorkSchedules, userId, empId), isNull(lkhWorkSchedules.deletedAt)))
      .limit(1);
    if (!existing) return null;

    const [updated] = await db
      .update(lkhWorkSchedules)
      .set({
        ...data,
        employeeId: empId ?? existing.employeeId,
        serverVersion: existing.serverVersion + 1,
        updatedAt: new Date(),
      })
      .where(eq(lkhWorkSchedules.id, id))
      .returning();
    return updated;
  }

  static async deleteWorkSchedule(userId: string, id: string) {
    const empId = await this.resolveEmployeeIdByUserId(userId);
    const [existing] = await db
      .select()
      .from(lkhWorkSchedules)
      .where(and(eq(lkhWorkSchedules.id, id), this.ownerFilter(lkhWorkSchedules, userId, empId), isNull(lkhWorkSchedules.deletedAt)))
      .limit(1);
    if (!existing) return null;

    const [deleted] = await db
      .update(lkhWorkSchedules)
      .set({ deletedAt: new Date(), serverVersion: existing.serverVersion + 1, updatedAt: new Date() })
      .where(eq(lkhWorkSchedules.id, id))
      .returning();
    return deleted;
  }

  // ═══ PERSONAL AGENDAS ═══

  static async listAgendas(userId: string, month?: number, year?: number) {
    const empId = await this.resolveEmployeeIdByUserId(userId);
    const personalConds: any[] = [this.ownerFilter(lkhAgendas, userId, empId), isNull(lkhAgendas.deletedAt)];
    const schoolConds: any[] = [];

    if (month !== undefined && year !== undefined) {
      const { startStr, endStr } = getMonthDateRange(month, year);
      personalConds.push(
        lte(lkhAgendas.eventDate, endStr),
        sql`COALESCE(${lkhAgendas.endDate}, ${lkhAgendas.eventDate}) >= ${startStr}`
      );
      schoolConds.push(
        lte(schoolEvents.eventDate, endStr),
        sql`COALESCE(${schoolEvents.endDate}, ${schoolEvents.eventDate}) >= ${startStr}`
      );
    }

    const [personal, school] = await Promise.all([
      db.select().from(lkhAgendas).where(and(...personalConds)).orderBy(lkhAgendas.eventDate),
      db
        .select()
        .from(schoolEvents)
        .where(schoolConds.length ? and(...schoolConds) : undefined)
        .orderBy(schoolEvents.eventDate),
    ]);

    return { personal, school };
  }

  static async createAgenda(userId: string, employeeId: string | null, data: any) {
    const effEmpId = employeeId ?? (await this.resolveEmployeeIdByUserId(userId));
    const [created] = await db
      .insert(lkhAgendas)
      .values({
        userId,
        employeeId: effEmpId,
        title: data.title.trim(),
        description: data.description || null,
        eventDate: data.eventDate,
        endDate: data.endDate || null,
        startTime: data.startTime || null,
        endTime: data.endTime || null,
        location: data.location || null,
        category: data.category || "Kegiatan",
        status: data.status || "Terjadwal",
        isHoliday: Boolean(data.isHoliday) || isHolidayEvent(data.category, data.status, false),
        reminderMinutes: data.reminderMinutes ?? null,
        clientUid: data.clientUid || randomUUID(),
      })
      .returning();
    return created;
  }

  static async updateAgenda(userId: string, id: string, data: any) {
    const empId = await this.resolveEmployeeIdByUserId(userId);
    const [existing] = await db
      .select()
      .from(lkhAgendas)
      .where(and(eq(lkhAgendas.id, id), this.ownerFilter(lkhAgendas, userId, empId), isNull(lkhAgendas.deletedAt)))
      .limit(1);
    if (!existing) return null;

    const nextCategory = data.category ?? existing.category;
    const nextStatus = data.status ?? existing.status;
    const nextIsHoliday =
      data.isHoliday !== undefined ? Boolean(data.isHoliday) : isHolidayEvent(nextCategory, nextStatus, existing.isHoliday);

    const [updated] = await db
      .update(lkhAgendas)
      .set({
        employeeId: empId ?? existing.employeeId,
        title: data.title ?? existing.title,
        description: data.description !== undefined ? data.description : existing.description,
        eventDate: data.eventDate ?? existing.eventDate,
        endDate: data.endDate !== undefined ? data.endDate || null : existing.endDate,
        startTime: data.startTime !== undefined ? data.startTime || null : existing.startTime,
        endTime: data.endTime !== undefined ? data.endTime || null : existing.endTime,
        location: data.location !== undefined ? data.location || null : existing.location,
        category: nextCategory,
        status: nextStatus,
        isHoliday: nextIsHoliday,
        reminderMinutes: data.reminderMinutes !== undefined ? data.reminderMinutes : existing.reminderMinutes,
        serverVersion: existing.serverVersion + 1,
        updatedAt: new Date(),
      })
      .where(eq(lkhAgendas.id, id))
      .returning();
    return updated;
  }

  static async deleteAgenda(userId: string, id: string) {
    const empId = await this.resolveEmployeeIdByUserId(userId);
    const [existing] = await db
      .select()
      .from(lkhAgendas)
      .where(and(eq(lkhAgendas.id, id), this.ownerFilter(lkhAgendas, userId, empId), isNull(lkhAgendas.deletedAt)))
      .limit(1);
    if (!existing) return null;

    const [deleted] = await db
      .update(lkhAgendas)
      .set({ deletedAt: new Date(), serverVersion: existing.serverVersion + 1, updatedAt: new Date() })
      .where(eq(lkhAgendas.id, id))
      .returning();
    return deleted;
  }

  // ═══ MANUAL NOTES & CONVERSION ═══

  static async listNotes(userId: string) {
    const empId = await this.resolveEmployeeIdByUserId(userId);
    return db
      .select()
      .from(lkhNotes)
      .where(and(this.ownerFilter(lkhNotes, userId, empId), isNull(lkhNotes.deletedAt)))
      .orderBy(desc(lkhNotes.noteDate), desc(lkhNotes.updatedAt));
  }

  static async createNote(userId: string, employeeId: string | null, data: any) {
    const effEmpId = employeeId ?? (await this.resolveEmployeeIdByUserId(userId));
    const [created] = await db
      .insert(lkhNotes)
      .values({
        userId,
        employeeId: effEmpId,
        noteDate: data.noteDate,
        title: data.title.trim(),
        content: data.content.trim(),
        category: data.category || "Tugas Lainnya",
        outputHint: data.outputHint || null,
        isConverted: false,
        clientUid: data.clientUid || randomUUID(),
      })
      .returning();
    return created;
  }

  static async updateNote(userId: string, id: string, data: any) {
    const empId = await this.resolveEmployeeIdByUserId(userId);
    const [existing] = await db
      .select()
      .from(lkhNotes)
      .where(and(eq(lkhNotes.id, id), this.ownerFilter(lkhNotes, userId, empId), isNull(lkhNotes.deletedAt)))
      .limit(1);
    if (!existing) return null;

    const [updated] = await db
      .update(lkhNotes)
      .set({
        employeeId: empId ?? existing.employeeId,
        noteDate: data.noteDate ?? existing.noteDate,
        title: data.title ?? existing.title,
        content: data.content ?? existing.content,
        category: data.category ?? existing.category,
        outputHint: data.outputHint !== undefined ? data.outputHint : existing.outputHint,
        serverVersion: existing.serverVersion + 1,
        updatedAt: new Date(),
      })
      .where(eq(lkhNotes.id, id))
      .returning();
    return updated;
  }

  static async deleteNote(userId: string, id: string) {
    const empId = await this.resolveEmployeeIdByUserId(userId);
    const [existing] = await db
      .select()
      .from(lkhNotes)
      .where(and(eq(lkhNotes.id, id), this.ownerFilter(lkhNotes, userId, empId), isNull(lkhNotes.deletedAt)))
      .limit(1);
    if (!existing) return null;

    const [deleted] = await db
      .update(lkhNotes)
      .set({ deletedAt: new Date(), serverVersion: existing.serverVersion + 1, updatedAt: new Date() })
      .where(eq(lkhNotes.id, id))
      .returning();
    return deleted;
  }

  static async convertNoteToEntry(userId: string, employeeId: string | null, noteId: string, entryDate?: string) {
    const effEmpId = employeeId ?? (await this.resolveEmployeeIdByUserId(userId));
    const [note] = await db
      .select()
      .from(lkhNotes)
      .where(and(eq(lkhNotes.id, noteId), this.ownerFilter(lkhNotes, userId, effEmpId), isNull(lkhNotes.deletedAt)))
      .limit(1);
    if (!note) return null;

    const targetDate = entryDate || note.noteDate;
    const [entry] = await this.createOrUpsertEntriesBatch(userId, effEmpId, [
      {
        entryDate: targetDate,
        kegiatan: note.title,
        uraian: note.content,
        outputText: note.outputHint || "Dokumentasi / Catatan Kerja",
        status: "draft",
        sourceType: "catatan",
        sourceRefKey: `note:${note.id}:${targetDate}`,
      },
    ]);

    const [updatedNote] = await db
      .update(lkhNotes)
      .set({
        employeeId: effEmpId ?? note.employeeId,
        isConverted: true,
        convertedLkhId: entry.id,
        serverVersion: note.serverVersion + 1,
        updatedAt: new Date(),
      })
      .where(eq(lkhNotes.id, note.id))
      .returning();

    return { note: updatedNote, entry };
  }

  // ═══ PREFERENCES & SIGNATURE ═══

  static async upsertPreferences(userId: string, data: any) {
    const empId = await this.resolveEmployeeIdByUserId(userId);
    const matchingRows = await db
      .select()
      .from(lkhUserPreferences)
      .where(this.ownerFilter(lkhUserPreferences, userId, empId))
      .orderBy(desc(lkhUserPreferences.updatedAt));

    const existing =
      (empId ? matchingRows.find((r) => r.employeeId === empId) : undefined) ||
      matchingRows.find((r) => r.userId === userId) ||
      matchingRows[0];

    const payload = {
      userId,
      employeeId: empId ?? existing?.employeeId ?? null,
      workingDaysMode: data.workingDaysMode === "mon_fri" ? "mon_fri" : "mon_sat",
      defaultReportPlace: data.defaultReportPlace ?? null,
      supervisorName: data.supervisorName ?? null,
      supervisorNip: data.supervisorNip ?? null,
      unitKerja: data.unitKerja ?? null,
      customCategories: Array.isArray(data.customCategories) ? data.customCategories : [],
      agendaStatuses: Array.isArray(data.agendaStatuses) ? data.agendaStatuses : [],
      updatedAt: new Date(),
    };

    if (existing) {
      for (const extra of matchingRows) {
        if (extra.id !== existing.id) {
          await db.delete(lkhUserPreferences).where(eq(lkhUserPreferences.id, extra.id));
        }
      }
      const [updated] = await db
        .update(lkhUserPreferences)
        .set(payload)
        .where(eq(lkhUserPreferences.id, existing.id))
        .returning();
      return updated;
    }

    const [created] = await db
      .insert(lkhUserPreferences)
      .values(payload)
      .returning();
    return created;
  }

  static async saveSignatureUrl(userId: string, signatureUrl: string | null) {
    const [emp] = await db.select().from(employees).where(eq(employees.userId, userId)).limit(1);
    const empId = emp?.id || null;
    if (emp) {
      await db.update(employees).set({ signatureUrl, updatedAt: new Date() }).where(eq(employees.id, emp.id));
    }
    const matchingPrefs = await db
      .select()
      .from(lkhUserPreferences)
      .where(this.ownerFilter(lkhUserPreferences, userId, empId))
      .orderBy(desc(lkhUserPreferences.updatedAt));
    const pref =
      (empId ? matchingPrefs.find((r) => r.employeeId === empId) : undefined) ||
      matchingPrefs.find((r) => r.userId === userId) ||
      matchingPrefs[0];

    if (pref) {
      for (const extra of matchingPrefs) {
        if (extra.id !== pref.id) {
          await db.delete(lkhUserPreferences).where(eq(lkhUserPreferences.id, extra.id));
        }
      }
      await db
        .update(lkhUserPreferences)
        .set({ userId, employeeId: empId ?? pref.employeeId, signatureUrl, updatedAt: new Date() })
        .where(eq(lkhUserPreferences.id, pref.id));
    } else {
      await db.insert(lkhUserPreferences).values({ userId, employeeId: empId, signatureUrl });
    }
    return { signatureUrl, employeeLinked: Boolean(emp) };
  }

  // ═══ BATCH OFFLINE SYNC ENGINE (Conflict-Safe & Idempotent) ═══

  static async pushSyncBundle(
    userId: string,
    employeeId: string | null,
    body: {
      entries?: any[];
      agendas?: any[];
      tasks?: any[];
      workSchedules?: any[];
      notes?: any[];
      templates?: any[];
      preferences?: any;
      forceOverwrite?: boolean;
    }
  ) {
    const effEmployeeId = employeeId ?? (await this.resolveEmployeeIdByUserId(userId));
    const conflicts: Array<{ entity: string; clientUid: string; local: any; server: any }> = [];
    const synced: Array<{ entity: string; clientUid: string; id: string; serverVersion: number; updatedAt: string }> =
      [];
    const forceOverwrite = Boolean(body.forceOverwrite);

    // 1. Entries sync with conflict detection
    for (const item of body.entries || []) {
      const clientUid = String(item.clientUid || item.id || "");
      if (!clientUid) continue;

      const [existing] = await db
        .select()
        .from(lkhEntries)
        .where(and(this.ownerFilter(lkhEntries, userId, effEmployeeId), eq(lkhEntries.clientUid, clientUid)))
        .limit(1);

      if (existing) {
        if (
          !forceOverwrite &&
          typeof item.expectedServerVersion === "number" &&
          existing.serverVersion > item.expectedServerVersion
        ) {
          conflicts.push({ entity: "entries", clientUid, local: item, server: existing });
          continue;
        }
        const [updated] = await db
          .update(lkhEntries)
          .set({
            employeeId: effEmployeeId ?? existing.employeeId,
            entryDate: item.entryDate ?? existing.entryDate,
            groupLabel: item.groupLabel !== undefined ? item.groupLabel : existing.groupLabel,
            kegiatan: item.kegiatan ?? existing.kegiatan,
            uraian: item.uraian ?? existing.uraian,
            outputText: item.outputText !== undefined ? item.outputText : existing.outputText,
            notes: item.notes !== undefined ? item.notes : existing.notes,
            sortOrder: item.sortOrder ?? existing.sortOrder,
            status: item.status ?? existing.status,
            sourceType: item.sourceType ?? existing.sourceType,
            sourceRefKey: item.sourceRefKey !== undefined ? item.sourceRefKey : existing.sourceRefKey,
            deletedAt: item.deletedAt ? new Date(item.deletedAt) : item.isDeleted ? new Date() : null,
            serverVersion: existing.serverVersion + 1,
            updatedAt: new Date(),
          })
          .where(eq(lkhEntries.id, existing.id))
          .returning();
        synced.push({
          entity: "entries",
          clientUid,
          id: updated.id,
          serverVersion: updated.serverVersion,
          updatedAt: updated.updatedAt!.toISOString(),
        });
      } else if (!item.isDeleted && !item.deletedAt) {
        const [inserted] = await db
          .insert(lkhEntries)
          .values({
            userId,
            employeeId: effEmployeeId,
            entryDate: item.entryDate,
            groupLabel: item.groupLabel || null,
            kegiatan: item.kegiatan || "Kegiatan",
            uraian: item.uraian || "",
            outputText: item.outputText || null,
            notes: item.notes || null,
            sortOrder: item.sortOrder ?? 0,
            status: item.status || "saved",
            sourceType: item.sourceType || "manual",
            sourceRefKey: item.sourceRefKey || null,
            clientUid,
          })
          .returning();
        synced.push({
          entity: "entries",
          clientUid,
          id: inserted.id,
          serverVersion: inserted.serverVersion,
          updatedAt: inserted.updatedAt!.toISOString(),
        });
      }
    }

    // Helper for simple owned entities (notes, agendas, tasks, workSchedules)
    const syncOwnedEntity = async (entity: string, table: any, rows: any[], buildInsert: (r: any) => any, buildUpdate: (r: any, ex: any) => any) => {
      for (const item of rows || []) {
        const clientUid = String(item.clientUid || item.id || "");
        if (!clientUid) continue;
        const [existing] = await db
          .select()
          .from(table)
          .where(and(this.ownerFilter(table, userId, effEmployeeId), eq(table.clientUid, clientUid)))
          .limit(1);

        if (existing) {
          if (
            !forceOverwrite &&
            typeof item.expectedServerVersion === "number" &&
            existing.serverVersion > item.expectedServerVersion
          ) {
            conflicts.push({ entity, clientUid, local: item, server: existing });
            continue;
          }
          const [updated] = (await db
            .update(table)
            .set({
              ...buildUpdate(item, existing),
              employeeId: effEmployeeId ?? existing.employeeId,
              deletedAt: item.deletedAt ? new Date(item.deletedAt) : item.isDeleted ? new Date() : null,
              serverVersion: existing.serverVersion + 1,
              updatedAt: new Date(),
            })
            .where(eq(table.id, existing.id))
            .returning()) as any[];
          synced.push({
            entity,
            clientUid,
            id: updated.id,
            serverVersion: updated.serverVersion,
            updatedAt: updated.updatedAt.toISOString(),
          });
        } else if (!item.isDeleted && !item.deletedAt) {
          const [inserted] = (await db
            .insert(table)
            .values({ userId, employeeId: effEmployeeId, clientUid, ...buildInsert(item) })
            .returning()) as any[];
          synced.push({
            entity,
            clientUid,
            id: inserted.id,
            serverVersion: inserted.serverVersion,
            updatedAt: inserted.updatedAt.toISOString(),
          });
        }
      }
    };

    await syncOwnedEntity(
      "notes",
      lkhNotes,
      body.notes || [],
      (r) => ({
        noteDate: r.noteDate,
        title: r.title,
        content: r.content,
        category: r.category || "Tugas Lainnya",
        outputHint: r.outputHint || null,
        isConverted: Boolean(r.isConverted),
        convertedLkhId: r.convertedLkhId || null,
      }),
      (r, ex) => ({
        noteDate: r.noteDate ?? ex.noteDate,
        title: r.title ?? ex.title,
        content: r.content ?? ex.content,
        category: r.category ?? ex.category,
        outputHint: r.outputHint !== undefined ? r.outputHint : ex.outputHint,
        isConverted: r.isConverted !== undefined ? Boolean(r.isConverted) : ex.isConverted,
        convertedLkhId: r.convertedLkhId !== undefined ? r.convertedLkhId : ex.convertedLkhId,
      })
    );

    await syncOwnedEntity(
      "agendas",
      lkhAgendas,
      body.agendas || [],
      (r) => ({
        title: r.title,
        description: r.description || null,
        eventDate: r.eventDate,
        endDate: r.endDate || null,
        startTime: r.startTime || null,
        endTime: r.endTime || null,
        location: r.location || null,
        category: r.category || "Kegiatan",
        status: r.status || "Terjadwal",
        isHoliday: Boolean(r.isHoliday),
        reminderMinutes: r.reminderMinutes ?? null,
      }),
      (r, ex) => ({
        title: r.title ?? ex.title,
        description: r.description !== undefined ? r.description : ex.description,
        eventDate: r.eventDate ?? ex.eventDate,
        endDate: r.endDate !== undefined ? r.endDate : ex.endDate,
        startTime: r.startTime !== undefined ? r.startTime : ex.startTime,
        endTime: r.endTime !== undefined ? r.endTime : ex.endTime,
        location: r.location !== undefined ? r.location : ex.location,
        category: r.category ?? ex.category,
        status: r.status ?? ex.status,
        isHoliday: r.isHoliday !== undefined ? Boolean(r.isHoliday) : ex.isHoliday,
      })
    );

    await syncOwnedEntity(
      "tasks",
      lkhAdditionalTasks,
      body.tasks || [],
      (r) => ({
        namaTugas: r.namaTugas,
        jabatanTerkait: r.jabatanTerkait || null,
        kategori: r.kategori || "Tugas Tambahan",
        periode: r.periode || null,
        startDate: r.startDate || null,
        endDate: r.endDate || null,
        responsibilityDesc: r.responsibilityDesc || null,
        defaultOutput: r.defaultOutput || null,
        status: r.status || "berjalan",
        dayPatterns: Array.isArray(r.dayPatterns) ? r.dayPatterns : [],
      }),
      (r, ex) => ({
        namaTugas: r.namaTugas ?? ex.namaTugas,
        jabatanTerkait: r.jabatanTerkait !== undefined ? r.jabatanTerkait : ex.jabatanTerkait,
        kategori: r.kategori ?? ex.kategori,
        periode: r.periode !== undefined ? r.periode : ex.periode,
        startDate: r.startDate !== undefined ? r.startDate : ex.startDate,
        endDate: r.endDate !== undefined ? r.endDate : ex.endDate,
        responsibilityDesc: r.responsibilityDesc !== undefined ? r.responsibilityDesc : ex.responsibilityDesc,
        defaultOutput: r.defaultOutput !== undefined ? r.defaultOutput : ex.defaultOutput,
        status: r.status ?? ex.status,
        dayPatterns: r.dayPatterns !== undefined ? r.dayPatterns : ex.dayPatterns,
      })
    );

    await syncOwnedEntity(
      "workSchedules",
      lkhWorkSchedules,
      body.workSchedules || [],
      (r) => ({
        dayOfWeek: Number(r.dayOfWeek || 1),
        scheduleType: r.scheduleType || "rutin",
        shiftName: r.shiftName || null,
        unitKerja: r.unitKerja || null,
        location: r.location || null,
        startTime: r.startTime || "07:00",
        endTime: r.endTime || "15:30",
        activityTitle: r.activityTitle,
        description: r.description || null,
        isActive: r.isActive ?? true,
      }),
      (r, ex) => ({
        dayOfWeek: r.dayOfWeek ?? ex.dayOfWeek,
        scheduleType: r.scheduleType ?? ex.scheduleType,
        shiftName: r.shiftName !== undefined ? r.shiftName : ex.shiftName,
        unitKerja: r.unitKerja !== undefined ? r.unitKerja : ex.unitKerja,
        location: r.location !== undefined ? r.location : ex.location,
        startTime: r.startTime ?? ex.startTime,
        endTime: r.endTime ?? ex.endTime,
        activityTitle: r.activityTitle ?? ex.activityTitle,
        description: r.description !== undefined ? r.description : ex.description,
        isActive: r.isActive !== undefined ? r.isActive : ex.isActive,
      })
    );

    // Sync personal templates created/edited offline (global templates stay online-admin managed)
    for (const item of body.templates || []) {
      if (item.isGlobal) continue;
      const clientUid = String(item.clientUid || item.id || "");
      if (!clientUid) continue;
      const [existing] = await db
        .select()
        .from(lkhTemplates)
        .where(
          and(
            eq(lkhTemplates.isGlobal, false),
            this.ownerFilter(lkhTemplates, userId, effEmployeeId),
            eq(lkhTemplates.clientUid, clientUid)
          )
        )
        .limit(1);
      if (existing) {
        const [updated] = await db
          .update(lkhTemplates)
          .set({
            employeeId: effEmployeeId ?? existing.employeeId,
            title: item.title ?? existing.title,
            category: item.category ?? existing.category,
            uraianFormat: item.uraianFormat ?? existing.uraianFormat,
            exampleOutput: item.exampleOutput !== undefined ? item.exampleOutput : existing.exampleOutput,
            isActive: item.isActive !== undefined ? item.isActive : existing.isActive,
            deletedAt: item.deletedAt ? new Date(item.deletedAt) : item.isDeleted ? new Date() : null,
            serverVersion: existing.serverVersion + 1,
            updatedAt: new Date(),
          })
          .where(eq(lkhTemplates.id, existing.id))
          .returning();
        synced.push({
          entity: "templates",
          clientUid,
          id: updated.id,
          serverVersion: updated.serverVersion,
          updatedAt: updated.updatedAt!.toISOString(),
        });
      } else if (!item.isDeleted && !item.deletedAt) {
        const [inserted] = await db
          .insert(lkhTemplates)
          .values({
            userId,
            employeeId: effEmployeeId,
            isGlobal: false,
            scopeRole: item.scopeRole || null,
            title: item.title,
            category: item.category || "Kegiatan Khusus",
            uraianFormat: item.uraianFormat,
            exampleOutput: item.exampleOutput || null,
            isActive: item.isActive ?? true,
            clientUid,
          })
          .returning();
        synced.push({
          entity: "templates",
          clientUid,
          id: inserted.id,
          serverVersion: inserted.serverVersion,
          updatedAt: inserted.updatedAt!.toISOString(),
        });
      }
    }

    if (body.preferences) {
      await this.upsertPreferences(userId, body.preferences);
    }

    return {
      synced,
      conflicts,
      serverTimestamp: Date.now(),
    };
  }

  static async pullSyncBundle(userId: string, sinceMs: number) {
    const empId = await this.resolveEmployeeIdByUserId(userId);
    const sinceDate = sinceMs > 0 ? new Date(sinceMs) : null;
    const cond = (col: any) => (sinceDate ? sql`${col} > ${sinceDate}` : sql`TRUE`);

    const [entries, agendas, tasks, workSchedules, notes, templates] = await Promise.all([
      db
        .select()
        .from(lkhEntries)
        .where(and(this.ownerFilter(lkhEntries, userId, empId), cond(lkhEntries.updatedAt))),
      db
        .select()
        .from(lkhAgendas)
        .where(and(this.ownerFilter(lkhAgendas, userId, empId), cond(lkhAgendas.updatedAt))),
      db
        .select()
        .from(lkhAdditionalTasks)
        .where(and(this.ownerFilter(lkhAdditionalTasks, userId, empId), cond(lkhAdditionalTasks.updatedAt))),
      db
        .select()
        .from(lkhWorkSchedules)
        .where(and(this.ownerFilter(lkhWorkSchedules, userId, empId), cond(lkhWorkSchedules.updatedAt))),
      db
        .select()
        .from(lkhNotes)
        .where(and(this.ownerFilter(lkhNotes, userId, empId), cond(lkhNotes.updatedAt))),
      db
        .select()
        .from(lkhTemplates)
        .where(
          and(
            this.templateOwnerFilter(userId, empId),
            cond(lkhTemplates.updatedAt)
          )
        ),
    ]);

    return {
      serverTimestamp: Date.now(),
      data: {
        entries,
        agendas,
        tasks,
        workSchedules,
        notes,
        templates,
      },
    };
  }

  // ═══ Optional Supervisor Verification Workflow ═══

  static async submitMonthEntries(userId: string, month: number, year: number) {
    const empId = await this.resolveEmployeeIdByUserId(userId);
    const startStr = `${year}-${String(month).padStart(2, "0")}-01`;
    const totalDays = new Date(year, month, 0).getDate();
    const endStr = `${year}-${String(month).padStart(2, "0")}-${String(totalDays).padStart(2, "0")}`;

    const rows = await db
      .select()
      .from(lkhEntries)
      .where(
        and(
          this.ownerFilter(lkhEntries, userId, empId),
          isNull(lkhEntries.deletedAt),
          gte(lkhEntries.entryDate, startStr),
          lte(lkhEntries.entryDate, endStr),
          eq(lkhEntries.status, "saved")
        )
      );

    let submittedCount = 0;
    const now = new Date();
    for (const row of rows) {
      if (row.verificationStatus === "approved") continue;
      await db
        .update(lkhEntries)
        .set({
          verificationStatus: "submitted",
          serverVersion: sql`${lkhEntries.serverVersion} + 1`,
          updatedAt: now,
        })
        .where(eq(lkhEntries.id, row.id));
      submittedCount += 1;
    }
    return { submittedCount };
  }

  static async listTeamVerifications(month: number, year: number) {
    const startStr = `${year}-${String(month).padStart(2, "0")}-01`;
    const totalDays = new Date(year, month, 0).getDate();
    const endStr = `${year}-${String(month).padStart(2, "0")}-${String(totalDays).padStart(2, "0")}`;

    const rows = await db
      .select({
        id: lkhEntries.id,
        userId: lkhEntries.userId,
        employeeId: lkhEntries.employeeId,
        pegawaiName: sql<string>`COALESCE(${employees.name}, ${user.name}, 'GTK')`,
        entryDate: lkhEntries.entryDate,
        kegiatan: lkhEntries.kegiatan,
        uraian: lkhEntries.uraian,
        outputText: lkhEntries.outputText,
        verificationStatus: lkhEntries.verificationStatus,
        verificationNote: lkhEntries.verificationNote,
      })
      .from(lkhEntries)
      .leftJoin(employees, eq(lkhEntries.employeeId, employees.id))
      .leftJoin(user, eq(lkhEntries.userId, user.id))
      .where(
        and(
          isNull(lkhEntries.deletedAt),
          gte(lkhEntries.entryDate, startStr),
          lte(lkhEntries.entryDate, endStr),
          or(
            eq(lkhEntries.verificationStatus, "submitted"),
            eq(lkhEntries.verificationStatus, "approved"),
            eq(lkhEntries.verificationStatus, "revision")
          )
        )
      )
      .orderBy(desc(lkhEntries.entryDate))
      .limit(200);

    return rows;
  }

  static async verifyEntry(
    verifierUserId: string,
    entryId: string,
    decision: "approved" | "revision",
    verificationNote?: string | null
  ) {
    const [updated] = await db
      .update(lkhEntries)
      .set({
        verificationStatus: decision,
        verifiedBy: verifierUserId,
        verifiedAt: new Date(),
        verificationNote: verificationNote || null,
        serverVersion: sql`${lkhEntries.serverVersion} + 1`,
        updatedAt: new Date(),
      })
      .where(and(eq(lkhEntries.id, entryId), isNull(lkhEntries.deletedAt)))
      .returning();

    return updated || null;
  }
}
