import { db } from "../../db";
import { studentProfiles, employees, attendanceRecords, suratMasuks, suratKeluars, serviceRequests, schoolEvents, classSchedules, jurnalEntries, classes, user, masterSubjects, teachingSubjects, jurnalTimeSlots, newsAnnouncements } from "../../db/schema";
import { eq, and, sql, gte, lte, desc, count, inArray } from "drizzle-orm";
import { ClassService } from "../classes/service";

export class AnalyticsService {
  static async getPublicStats() {
    const results = await Promise.allSettled([
      db.select({ count: count() }).from(studentProfiles).where(inArray(studentProfiles.status, ["active", "Aktif", "aktif"])),
      db.select({ count: count() }).from(employees),
      db.select({ count: count() }).from(newsAnnouncements).where(eq(newsAnnouncements.status, "Published")),
      ClassService.getAllClasses().then((rows) => [{ count: rows.length }]),
    ]);

    const getCount = (result: PromiseSettledResult<any[]>) =>
      result.status === 'fulfilled' ? (result.value[0]?.count || 0) : 0;

    return {
      totalSiswa: getCount(results[0]),
      totalGTK: getCount(results[1]),
      totalBerita: getCount(results[2]),
      totalRombel: getCount(results[3]),
    };
  }

  static async getSummary() {
    const witaOpts: Intl.DateTimeFormatOptions = { timeZone: 'Asia/Makassar', hour12: false };
    const today = new Intl.DateTimeFormat('en-CA', { ...witaOpts, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); // WITA date
    const monthStart = new Date(today.slice(0, 7) + "-01");

    // PERF-05: Use Promise.allSettled so one failing query doesn't crash all analytics
    const results = await Promise.allSettled([
      db.select({ count: count() }).from(studentProfiles).where(inArray(studentProfiles.status, ["active", "Aktif", "aktif"])),
      db.select({ count: count() }).from(employees),
      // Count only Hadir + Terlambat for attendance percentage (not Alpa/Sakit/Izin/Bolos)
      db.select({ count: count() }).from(attendanceRecords).where(
        and(
          eq(attendanceRecords.date, today),
          sql`${attendanceRecords.status} IN ('Hadir', 'Terlambat')`
        )
      ),
      db.select({ count: count() }).from(suratMasuks).where(gte(suratMasuks.tanggalDiterima, monthStart)),
      db.select({ count: count() }).from(suratKeluars).where(gte(suratKeluars.tanggalGenerate, monthStart)),
      db.select({ count: count() }).from(serviceRequests).where(eq(serviceRequests.status, "pending")),
    ]);

    const getCount = (result: PromiseSettledResult<any[]>) =>
      result.status === 'fulfilled' ? (result.value[0]?.count || 0) : 0;

    const totalStudents = getCount(results[0]);
    const attendanceToday = getCount(results[2]);

    return {
      totalSiswa: totalStudents,
      totalGTK: getCount(results[1]),
      kehadiranHariIni: attendanceToday,
      totalSiswaAll: totalStudents,
      persenKehadiran: totalStudents > 0 ? Math.round((attendanceToday / totalStudents) * 100) : 0,
      suratMasuk: getCount(results[3]),
      suratKeluar: getCount(results[4]),
      tiketPending: getCount(results[5]),
    };
  }

  static async getClassroomMonitor(overrideJamKe?: number) {
    const now = new Date();

    // Use WITA (Asia/Makassar, UTC+8) timezone to ensure correct date/time
    // regardless of server timezone (e.g. UTC in Docker)
    const witaOpts: Intl.DateTimeFormatOptions = { timeZone: 'Asia/Makassar', hour12: false };
    const todayStr = new Intl.DateTimeFormat('en-CA', { ...witaOpts, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now); // "YYYY-MM-DD"
    const currentTime = new Intl.DateTimeFormat('en-GB', { ...witaOpts, hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(now); // "HH:MM:SS"

    // Derive day-of-week from the WITA date string (timezone-safe)
    const [y, m, d] = todayStr.split("-").map(Number);
    const jsDayOfWeek = new Date(y, m - 1, d).getDay(); // 0=Minggu, 1=Senin, ..., 6=Sabtu

    const dayNames = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    const teachingDay = jsDayOfWeek; // 1=Senin..6=Sabtu matches teachingSubjects convention

    if (teachingDay === 0) {
      return {
        dayOfWeek: jsDayOfWeek,
        dayName: dayNames[jsDayOfWeek],
        currentJamKe: null,
        currentTimeSlot: null,
        totalKelas: 0,
        totalTerisi: 0,
        totalKosong: 0,
        availableJamKe: [] as number[],
        schedules: [],
      };
    }

    // 1. Get all time slots for today to determine current jam ke
    const timeSlots = await db.select()
      .from(jurnalTimeSlots)
      .where(and(
        eq(jurnalTimeSlots.dayOfWeek, teachingDay),
        eq(jurnalTimeSlots.isActive, true),
      ))
      .orderBy(jurnalTimeSlots.jamKe);

    // Build list of available jam ke values for the day
    const availableJamKe = timeSlots.map(s => s.jamKe);

    // 2. Determine current jam ke based on current time (auto-detect)
    let autoJamKe: number | null = null;
    let autoSlotInfo: { waktuMulai: string; waktuSelesai: string } | null = null;

    for (const slot of timeSlots) {
      if (currentTime >= slot.waktuMulai && currentTime < slot.waktuSelesai) {
        autoJamKe = slot.jamKe;
        autoSlotInfo = { waktuMulai: slot.waktuMulai, waktuSelesai: slot.waktuSelesai };
        break;
      }
    }

    // If no exact match, find the most recent completed or upcoming slot
    if (autoJamKe === null && timeSlots.length > 0) {
      // If before first slot, use jam ke 1
      if (currentTime < timeSlots[0].waktuMulai) {
        autoJamKe = timeSlots[0].jamKe;
        autoSlotInfo = { waktuMulai: timeSlots[0].waktuMulai, waktuSelesai: timeSlots[0].waktuSelesai };
      } else {
        // Use the last slot that has started (most recent)
        for (let i = timeSlots.length - 1; i >= 0; i--) {
          if (currentTime >= timeSlots[i].waktuMulai) {
            autoJamKe = timeSlots[i].jamKe;
            autoSlotInfo = { waktuMulai: timeSlots[i].waktuMulai, waktuSelesai: timeSlots[i].waktuSelesai };
            break;
          }
        }
      }
    }

    // Use override if provided and valid, otherwise use auto-detected
    let currentJamKe = autoJamKe;
    let currentSlotInfo = autoSlotInfo;
    if (overrideJamKe && availableJamKe.includes(overrideJamKe)) {
      currentJamKe = overrideJamKe;
      const overrideSlot = timeSlots.find(s => s.jamKe === overrideJamKe);
      if (overrideSlot) {
        currentSlotInfo = { waktuMulai: overrideSlot.waktuMulai, waktuSelesai: overrideSlot.waktuSelesai };
      }
    }

    // 3. Get all active classes in active period
    const activeClasses = await ClassService.getAllClasses();
    const allClasses = activeClasses.map((c) => ({ id: c.id, name: c.name }));

    if (allClasses.length === 0) {
      return {
        dayOfWeek: jsDayOfWeek,
        dayName: dayNames[jsDayOfWeek],
        currentJamKe,
        autoJamKe,
        currentTimeSlot: currentSlotInfo,
        totalKelas: 0,
        totalTerisi: 0,
        totalKosong: 0,
        availableJamKe,
        schedules: [],
      };
    }

    // 4. Get teaching schedule for today — find which teacher+subject is assigned to each class for current jam ke
    const todaySchedules = await db.select({
      id: teachingSubjects.id,
      classId: teachingSubjects.classId,
      jamKe: teachingSubjects.jamKe,
      teacherName: employees.name,
      subjectName: masterSubjects.nama,
    })
      .from(teachingSubjects)
      .leftJoin(employees, eq(teachingSubjects.employeeId, employees.id))
      .leftJoin(masterSubjects, eq(teachingSubjects.subjectId, masterSubjects.id))
      .where(and(
        eq(teachingSubjects.dayOfWeek, teachingDay),
        eq(teachingSubjects.isActive, true),
      ));

    // Build map: classId -> schedule info for current jam ke
    // jamKe in teachingSubjects is varchar like "1-2", "3-4" — parse to check if current jam is within range
    const classScheduleMap = new Map<string, { teacherName: string; subjectName: string; teachingSubjectId: string; jamKe: string }>();

    todaySchedules.forEach(s => {
      if (!s.classId || !s.jamKe || currentJamKe === null) return;
      // Parse jamKe: can be "1-2", "3", "3-4", etc.
      const parts = s.jamKe.split('-').map(Number);
      const jamStart = parts[0];
      const jamEnd = parts.length > 1 ? parts[1] : parts[0];
      if (currentJamKe >= jamStart && currentJamKe <= jamEnd) {
        classScheduleMap.set(s.classId, {
          teacherName: s.teacherName || '-',
          subjectName: s.subjectName || '-',
          teachingSubjectId: s.id,
          jamKe: s.jamKe,
        });
      }
    });

    // 5. Get jurnal entries for today — check which classes have filled jurnals for current jam ke
    const jurnals = await db.select({
      classId: jurnalEntries.classId,
      jamKe: jurnalEntries.jamKe,
      teachingSubjectId: jurnalEntries.teachingSubjectId,
    })
      .from(jurnalEntries)
      .where(eq(jurnalEntries.date, todayStr));

    // Build set of classIds that have jurnal filled for current jam ke
    const filledClassIds = new Set<string>();
    jurnals.forEach(j => {
      if (!j.classId || currentJamKe === null) return;
      // Check by teachingSubjectId match
      const schedInfo = classScheduleMap.get(j.classId);
      if (schedInfo && j.teachingSubjectId && schedInfo.teachingSubjectId === j.teachingSubjectId) {
        filledClassIds.add(j.classId);
        return;
      }
      // Check by jamKe match
      if (j.jamKe) {
        const parts = j.jamKe.split('-').map(Number);
        const jamStart = parts[0];
        const jamEnd = parts.length > 1 ? parts[1] : parts[0];
        if (currentJamKe >= jamStart && currentJamKe <= jamEnd) {
          filledClassIds.add(j.classId);
        }
      }
    });

    // 6. Build result — one entry per class
    const schedules = allClasses.map(cls => {
      const schedInfo = classScheduleMap.get(cls.id);
      const isFilled = filledClassIds.has(cls.id);

      return {
        classId: cls.id,
        className: cls.name,
        subject: schedInfo?.subjectName || null,
        teacherName: schedInfo?.teacherName || null,
        jamKe: schedInfo?.jamKe || null,
        hasSchedule: !!schedInfo,
        isFilled,
        statusLabel: isFilled ? 'Terisi' : 'Kosong',
      };
    }).filter(s => s.subject !== null); // Only include classes with schedule for current jam ke

    return {
      dayOfWeek: jsDayOfWeek,
      dayName: dayNames[jsDayOfWeek],
      currentJamKe,
      autoJamKe,
      currentTimeSlot: currentSlotInfo,
      totalKelas: schedules.length,
      totalTerisi: schedules.filter(r => r.isFilled).length,
      totalKosong: schedules.filter(r => !r.isFilled).length,
      availableJamKe,
      schedules,
    };
  }

  static async getRecentActivity(limit: number = 15) {
    const activities: any[] = [];

    try {
      const recentScans = await db.select({
        id: attendanceRecords.id, date: attendanceRecords.createdAt,
        title: studentProfiles.fullName, detail: attendanceRecords.status,
      })
        .from(attendanceRecords)
        .innerJoin(studentProfiles, eq(attendanceRecords.studentId, studentProfiles.id))
        .orderBy(desc(attendanceRecords.createdAt)).limit(5);

      recentScans.forEach(r => activities.push({
        id: r.id, type: 'attendance', title: r.title, detail: r.detail, time: r.date,
      }));
    } catch {}

    try {
      const recentSuratMasuk = await db.select({
        id: suratMasuks.id, date: suratMasuks.tanggalDiterima,
        perihal: suratMasuks.perihal, pengirim: suratMasuks.pengirim,
      })
        .from(suratMasuks).orderBy(desc(suratMasuks.tanggalDiterima)).limit(5);

      recentSuratMasuk.forEach(r => activities.push({
        id: r.id, type: 'surat_masuk', title: r.perihal || 'Surat Masuk', detail: r.pengirim || '', time: r.date,
      }));
    } catch {}

    try {
      const recentTickets = await db.select({
        id: serviceRequests.id, date: serviceRequests.createdAt,
        name: serviceRequests.applicantName, service: serviceRequests.type, status: serviceRequests.status,
      })
        .from(serviceRequests).orderBy(desc(serviceRequests.createdAt)).limit(5);

      recentTickets.forEach(r => activities.push({
        id: r.id, type: 'ptsp', title: r.name || 'Tiket PTSP', detail: `${r.service} (${r.status})`, time: r.date,
      }));
    } catch {}

    activities.sort((a, b) => {
      const ta = a.time ? new Date(a.time).getTime() : 0;
      const tb = b.time ? new Date(b.time).getTime() : 0;
      return tb - ta;
    });

    return activities.slice(0, limit);
  }

  static async getUpcomingEvents(limit: number = 5) {
    const witaOpts: Intl.DateTimeFormatOptions = { timeZone: 'Asia/Makassar', hour12: false };
    const today = new Intl.DateTimeFormat('en-CA', { ...witaOpts, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    return db.select({
      id: schoolEvents.id, title: schoolEvents.title,
      startDate: schoolEvents.eventDate, endDate: schoolEvents.endDate,
      category: schoolEvents.category,
    })
      .from(schoolEvents)
      .where(gte(schoolEvents.eventDate, today))
      .orderBy(schoolEvents.eventDate)
      .limit(limit);
  }

  static async getIKMSummary() {
    try {
      const surveys = await db.select({ formData: serviceRequests.formData })
        .from(serviceRequests)
        .where(eq(serviceRequests.type, "survey-layanan"));

      if (surveys.length === 0) return { totalResponden: 0, skorRataRata: 0, indexPct: 0 };

      let totalScore = 0, totalQuestions = 0;
      const qKeys = ['q1','q2','q3','q4','q5','q6','q7','q8','q9'];

      surveys.forEach(s => {
        try {
          const fd = typeof s.formData === 'string' ? JSON.parse(s.formData as string) : s.formData;
          if (!fd) return;
          qKeys.forEach(k => {
            const val = parseInt(fd[k]);
            if (!isNaN(val) && val >= 1 && val <= 4) { totalScore += val; totalQuestions++; }
          });
        } catch {}
      });

      const avg = totalQuestions > 0 ? totalScore / totalQuestions : 0;
      return {
        totalResponden: surveys.length,
        skorRataRata: Math.round(avg * 100) / 100,
        indexPct: Math.round((avg / 4) * 100 * 10) / 10,
      };
    } catch {
      return { totalResponden: 0, skorRataRata: 0, indexPct: 0 };
    }
  }
}
