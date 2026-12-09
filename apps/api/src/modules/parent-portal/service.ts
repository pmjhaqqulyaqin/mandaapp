import crypto from "crypto";
import { db } from "../../db";
import { parentLinks, studentProfiles, classes, attendanceRecords, jurnalEntries, classSchedules, user, account, session, employees, siteSettings, masterSubjects, auditLogs, gwPenugasanGuruWali, gwTargetPengembangan, gwRencanaStudi, gwMasterPtProdi, gwJurnalPendampingan, gwKonsultasiOrtu, kbkAuditAksesSensitif } from "../../db/schema";
import { eq, and, desc, asc, count, sql, gte, lte, or, inArray, ilike } from "drizzle-orm";
import { auth } from "../auth";
import { hashPassword, verifyPassword } from "better-auth/crypto";
import { fromNodeHeaders } from "better-auth/node";

export class ParentPortalError extends Error {
  statusCode: number;
  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

export class ParentPortalService {

  /**
   * Pair parent user to student via NISN
   */
  static async pairByNisn(userId: string, nisn: string, relation: string, phone?: string) {
    // Find student by NISN
    const student = await db.select().from(studentProfiles).where(eq(studentProfiles.nisn, nisn)).limit(1);
    if (!student[0]) {
      throw new Error("Siswa dengan NISN tersebut tidak ditemukan.");
    }

    // Check if already paired
    const existing = await db.select().from(parentLinks)
      .where(and(eq(parentLinks.userId, userId), eq(parentLinks.studentId, student[0].id)));
    if (existing.length > 0) {
      throw new Error("Anda sudah terhubung dengan siswa ini.");
    }

    // Create link
    const [link] = await db.insert(parentLinks).values({
      userId,
      studentId: student[0].id,
      relation: relation || "wali",
      phone: phone || null,
    }).returning();

    return { link, student: student[0] };
  }

  /**
   * Get parent's linked children
   */
  static async getLinkedChildren(userId: string) {
    const links = await db.select({
      linkId: parentLinks.id,
      relation: parentLinks.relation,
      phone: parentLinks.phone,
      notificationEmail: parentLinks.notificationEmail,
      notificationWa: parentLinks.notificationWa,
      studentId: studentProfiles.id,
      fullName: studentProfiles.fullName,
      nis: studentProfiles.nis,
      nisn: studentProfiles.nisn,
      className: studentProfiles.className,
      photoUrl: studentProfiles.photoUrl,
      status: studentProfiles.status,
      classId: studentProfiles.classId,
    })
      .from(parentLinks)
      .innerJoin(studentProfiles, eq(parentLinks.studentId, studentProfiles.id))
      .where(eq(parentLinks.userId, userId));

    return links;
  }

  /**
   * Verify authenticated parent is linked to the requested studentId (IDOR guard)
   */
  static async assertParentLinked(userId: string, studentId: string): Promise<void> {
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!studentId || !uuidRegex.test(studentId)) {
      throw new ParentPortalError(400, "Format studentId tidak valid.");
    }
    const [link] = await db
      .select({ id: parentLinks.id })
      .from(parentLinks)
      .where(and(eq(parentLinks.userId, userId), eq(parentLinks.studentId, studentId)))
      .limit(1);
    if (!link) {
      throw new ParentPortalError(403, "Anda tidak memiliki akses ke data siswa ini.");
    }
  }

  /**
   * Get student profile with class + wali kelas info
   */
  static async getStudentDetail(studentId: string) {
    const [student] = await db.select({
      id: studentProfiles.id,
      fullName: studentProfiles.fullName,
      nis: studentProfiles.nis,
      nisn: studentProfiles.nisn,
      className: studentProfiles.className,
      classId: studentProfiles.classId,
      photoUrl: studentProfiles.photoUrl,
      birthPlace: studentProfiles.birthPlace,
      birthDate: studentProfiles.birthDate,
      gender: studentProfiles.gender,
    })
      .from(studentProfiles)
      .where(eq(studentProfiles.id, studentId));

    if (!student) return null;

    // Get wali kelas
    let waliKelas = null;
    if (student.classId) {
      const [cls] = await db.select({
        name: classes.name,
        homeroomTeacherId: classes.homeroomTeacherId,
      }).from(classes).where(eq(classes.id, student.classId));

      if (cls?.homeroomTeacherId) {
        const [wali] = await db.select({ name: employees.name }).from(employees).where(eq(employees.id, cls.homeroomTeacherId));
        waliKelas = wali?.name || null;
      }
    }

    return { ...student, waliKelas };
  }

  /**
   * Get attendance summary for a month
   */
  static async getAttendanceSummary(studentId: string, month: number, year: number) {
    const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
    const endDate = month === 12
      ? `${year + 1}-01-01`
      : `${year}-${String(month + 1).padStart(2, '0')}-01`;

    const records = await db.select({
      date: attendanceRecords.date,
      status: attendanceRecords.status,
      checkIn: attendanceRecords.checkIn,
      checkOut: attendanceRecords.checkOut,
    })
      .from(attendanceRecords)
      .where(and(
        eq(attendanceRecords.studentId, studentId),
        gte(attendanceRecords.date, startDate),
        lte(attendanceRecords.date, endDate),
      ))
      .orderBy(attendanceRecords.date);

    // Aggregate
    const summary = { Hadir: 0, Terlambat: 0, Sakit: 0, Izin: 0, Alpa: 0, Bolos: 0 };
    records.forEach(r => {
      const key = r.status as keyof typeof summary;
      if (key in summary) summary[key]++;
    });

    const totalHari = records.length;
    const totalHadir = summary.Hadir + summary.Terlambat;
    const persenHadir = totalHari > 0 ? Math.round((totalHadir / totalHari) * 100) : 0;

    return {
      records,
      summary,
      totalHari,
      totalHadir,
      persenHadir,
      month,
      year,
    };
  }

  /**
   * Get today's jurnal entries for student's class
   */
  static async getJurnalToday(studentId: string) {
    // Get student's class
    const [student] = await db.select({ classId: studentProfiles.classId })
      .from(studentProfiles).where(eq(studentProfiles.id, studentId));
    if (!student?.classId) return [];

    const today = new Date().toISOString().split("T")[0];

    const jurnals = await db.select({
      id: jurnalEntries.id,
      subjectName: masterSubjects.nama,
      jamKe: jurnalEntries.jamKe,
      waktuMulai: jurnalEntries.waktuMulai,
      waktuSelesai: jurnalEntries.waktuSelesai,
      materiPembelajaran: jurnalEntries.materiPembelajaran,
      metode: jurnalEntries.metode,
      capaianPembelajaran: jurnalEntries.capaianPembelajaran,
      kendalaDanSolusi: jurnalEntries.kendalaDanSolusi,
      catatan: jurnalEntries.catatan,
      evaluasi: jurnalEntries.evaluasi,
      jumlahHadir: jurnalEntries.jumlahHadir,
      totalSiswa: jurnalEntries.totalSiswa,
      teacherName: employees.name,
    })
      .from(jurnalEntries)
      .leftJoin(employees, eq(jurnalEntries.teacherId, employees.id))
      .leftJoin(masterSubjects, eq(jurnalEntries.subjectId, masterSubjects.id))
      .where(and(
        eq(jurnalEntries.classId, student.classId),
        eq(jurnalEntries.date, today),
      ))
      .orderBy(jurnalEntries.jamKe);

    return jurnals;
  }

  /**
   * Get today's class schedule
   */
  static async getScheduleToday(studentId: string) {
    const [student] = await db.select({ classId: studentProfiles.classId, className: studentProfiles.className })
      .from(studentProfiles).where(eq(studentProfiles.id, studentId));
    if (!student?.className) return [];

    const dayOfWeek = new Date().getDay();

    return db.select({
      time: classSchedules.time,
      ampm: classSchedules.ampm,
      subject: classSchedules.subject,
      location: classSchedules.location,
      teacherName: user.name,
    })
      .from(classSchedules)
      .leftJoin(user, eq(classSchedules.teacherId, user.id))
      .where(and(
        eq(classSchedules.className, student.className),
        eq(classSchedules.dayOfWeek, dayOfWeek),
        eq(classSchedules.isActive, true),
      ))
      .orderBy(classSchedules.time);
  }

  /**
   * Get weekly attendance trend (last 4 weeks)
   */
  static async getWeeklyTrend(studentId: string) {
    const weeks: any[] = [];
    const now = new Date();

    for (let w = 3; w >= 0; w--) {
      const weekEnd = new Date(now);
      weekEnd.setDate(now.getDate() - (w * 7));
      const weekStart = new Date(weekEnd);
      weekStart.setDate(weekEnd.getDate() - 6);

      const startStr = weekStart.toISOString().split("T")[0];
      const endStr = weekEnd.toISOString().split("T")[0];

      const records = await db.select({ status: attendanceRecords.status })
        .from(attendanceRecords)
        .where(and(
          eq(attendanceRecords.studentId, studentId),
          gte(attendanceRecords.date, startStr),
          lte(attendanceRecords.date, endStr),
        ));

      const total = records.length;
      const hadir = records.filter(r => r.status === 'Hadir' || r.status === 'Terlambat').length;

      weeks.push({
        label: `Mg ${4 - w}`,
        startDate: startStr,
        endDate: endStr,
        total,
        hadir,
        persen: total > 0 ? Math.round((hadir / total) * 100) : 0,
      });
    }

    return weeks;
  }

  /**
   * Remove parent-student link
   */
  static async unlinkChild(linkId: string, userId: string) {
    return db.delete(parentLinks).where(
      and(eq(parentLinks.id, linkId), eq(parentLinks.userId, userId))
    );
  }

  /**
   * Update notification preferences
   */
  static async updateNotification(linkId: string, userId: string, emailEnabled: boolean, waEnabled: boolean) {
    return db.update(parentLinks)
      .set({ notificationEmail: emailEnabled, notificationWa: waEnabled })
      .where(and(eq(parentLinks.id, linkId), eq(parentLinks.userId, userId)));
  }

  /**
   * Get parent links for a student (admin use)
   */
  static async getLinksForStudent(studentId: string) {
    return db.select({
      id: parentLinks.id,
      relation: parentLinks.relation,
      phone: parentLinks.phone,
      notificationEmail: parentLinks.notificationEmail,
      notificationWa: parentLinks.notificationWa,
      parentName: user.name,
      parentEmail: user.email,
      createdAt: parentLinks.createdAt,
    })
      .from(parentLinks)
      .innerJoin(user, eq(parentLinks.userId, user.id))
      .where(eq(parentLinks.studentId, studentId));
  }

  // ─── Admin: Global Notif Settings ──────────────────────────────

  static async getNotifSettings() {
    const rows = await db.select().from(siteSettings).where(
      or(eq(siteSettings.key, 'parent_notif_email'), eq(siteSettings.key, 'parent_notif_wa'))
    );
    const map: Record<string, string> = {};
    rows.forEach(r => { map[r.key] = r.value || ''; });
    return {
      emailEnabled: map['parent_notif_email'] !== 'false', // default true
      waEnabled: map['parent_notif_wa'] === 'true',        // default false
    };
  }

  static async updateNotifSettings(emailEnabled: boolean, waEnabled: boolean) {
    for (const [key, val] of [['parent_notif_email', String(emailEnabled)], ['parent_notif_wa', String(waEnabled)]]) {
      const existing = await db.select().from(siteSettings).where(eq(siteSettings.key, key)).limit(1);
      if (existing.length > 0) {
        await db.update(siteSettings).set({ value: val, updatedAt: new Date() }).where(eq(siteSettings.key, key));
      } else {
        await db.insert(siteSettings).values({ key, value: val, group: 'parent_portal' });
      }
    }
  }

  /**
   * Get parent emails for a student who have email notifications enabled
   */
  static async getParentEmailsForStudent(studentId: string) {
    const links = await db.select({
      parentEmail: user.email,
      parentName: user.name,
      relation: parentLinks.relation,
      notificationEmail: parentLinks.notificationEmail,
    })
      .from(parentLinks)
      .innerJoin(user, eq(parentLinks.userId, user.id))
      .where(and(
        eq(parentLinks.studentId, studentId),
        eq(parentLinks.notificationEmail, true),
      ));
    return links;
  }

  // ─── Helpers: Auth & Credential Management ────────────────────

  private static generateInitialPassword(): string {
    return crypto.randomInt(10000000, 100000000).toString();
  }

  private static buildSyntheticEmail(nisn: string): string {
    const cleaned = nisn.trim().toLowerCase().replace(/[^a-z0-9._-]/g, "");
    return `wali.${cleaned}@orangtua.mandualotim.sch.id`;
  }

  private static async upsertCredentialAccount(userId: string, hashedPassword: string) {
    const existingAccount = await db
      .select({ id: account.id })
      .from(account)
      .where(and(eq(account.userId, userId), eq(account.providerId, "credential")))
      .limit(1);

    if (existingAccount[0]) {
      await db
        .update(account)
        .set({ password: hashedPassword, updatedAt: new Date() })
        .where(eq(account.id, existingAccount[0].id));
    } else {
      await db.insert(account).values({
        id: crypto.randomUUID(),
        accountId: userId,
        providerId: "credential",
        userId,
        password: hashedPassword,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }
  }

  /**
   * Parent login using child's NISN (or registered parent email fallback) + password.
   * Issues native BetterAuth session cookies via auth.api.signInEmail.
   */
  static async loginByNisn(
    identifier: string,
    password: string,
    rawHeaders: Record<string, string | string[] | undefined>,
    rememberMe = true
  ) {
    const trimmed = (identifier || "").trim();
    if (!trimmed || !password) {
      throw new ParentPortalError(400, "Username (NISN) dan password wajib diisi.");
    }

    let matchedStudent: { id: string; fullName: string | null; nisn: string; className: string | null } | null = null;
    let candidateUsers: Array<{
      id: string;
      email: string;
      name: string;
      role: string | null;
      banned: boolean | null;
      banReason: string | null;
      banExpires: Date | null;
    }> = [];

    if (!trimmed.toUpperCase().startsWith("TEMP")) {
      const [student] = await db
        .select({
          id: studentProfiles.id,
          fullName: studentProfiles.fullName,
          nisn: studentProfiles.nisn,
          className: studentProfiles.className,
        })
        .from(studentProfiles)
        .where(eq(studentProfiles.nisn, trimmed))
        .limit(1);

      if (student) {
        matchedStudent = student;
        const linked = await db
          .select({
            id: user.id,
            email: user.email,
            name: user.name,
            role: user.role,
            banned: user.banned,
            banReason: user.banReason,
            banExpires: user.banExpires,
          })
          .from(parentLinks)
          .innerJoin(user, eq(parentLinks.userId, user.id))
          .where(and(eq(parentLinks.studentId, student.id), eq(user.role, "orang_tua")));

        if (linked.length === 0) {
          throw new ParentPortalError(
            401,
            "Akun portal untuk NISN ini belum dibuat. Hubungi Admin/Operator madrasah untuk mengaktifkan akun."
          );
        }
        candidateUsers = linked;
      }
    }

    if (candidateUsers.length === 0 && trimmed.includes("@")) {
      const [emailUser] = await db
        .select({
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          banned: user.banned,
          banReason: user.banReason,
          banExpires: user.banExpires,
        })
        .from(user)
        .where(and(eq(user.email, trimmed.toLowerCase()), eq(user.role, "orang_tua")))
        .limit(1);

      if (emailUser) {
        candidateUsers = [emailUser];
        const [firstLink] = await db
          .select({
            id: studentProfiles.id,
            fullName: studentProfiles.fullName,
            nisn: studentProfiles.nisn,
            className: studentProfiles.className,
          })
          .from(parentLinks)
          .innerJoin(studentProfiles, eq(parentLinks.studentId, studentProfiles.id))
          .where(eq(parentLinks.userId, emailUser.id))
          .limit(1);
        if (firstLink) matchedStudent = firstLink;
      }
    }

    if (candidateUsers.length === 0) {
      throw new ParentPortalError(401, "NISN siswa tidak ditemukan. Periksa kembali NISN anak Anda.");
    }

    const candidateIds = candidateUsers.map((u) => u.id);
    const credAccounts = await db
      .select({ userId: account.userId, password: account.password })
      .from(account)
      .where(and(inArray(account.userId, candidateIds), eq(account.providerId, "credential")));

    let verifiedUser: (typeof candidateUsers)[number] | null = null;
    for (const candidate of candidateUsers) {
      const acc = credAccounts.find((a) => a.userId === candidate.id);
      if (!acc?.password) continue;
      const isMatch = await verifyPassword({ hash: acc.password, password });
      if (isMatch) {
        verifiedUser = candidate;
        break;
      }
    }

    if (!verifiedUser) {
      throw new ParentPortalError(401, "NISN atau password yang Anda masukkan salah.");
    }

    if (verifiedUser.banned) {
      const stillBanned =
        !verifiedUser.banExpires || new Date(verifiedUser.banExpires).getTime() > Date.now();
      if (stillBanned) {
        throw new ParentPortalError(
          403,
          verifiedUser.banReason
            ? `Akun Anda diblokir: ${verifiedUser.banReason}`
            : "Akun Anda telah diblokir. Silakan hubungi administrator."
        );
      }
    }

    const signInResult = await (auth.api as any).signInEmail({
      body: {
        email: verifiedUser.email,
        password,
        rememberMe,
      },
      headers: fromNodeHeaders(rawHeaders as any),
      returnHeaders: true,
    });

    // Audit log (best effort)
    try {
      await db.insert(auditLogs).values({
        userId: verifiedUser.id,
        action: "login",
        targetType: "parent_portal",
        targetId: matchedStudent?.id || verifiedUser.id,
        details: JSON.stringify({ nisn: matchedStudent?.nisn || trimmed, method: "nisn" }),
      });
    } catch {}

    return {
      headers: signInResult.headers as Headers,
      user: signInResult.response?.user,
      token: signInResult.response?.token,
      redirect: false,
      student: matchedStudent,
    };
  }

  /**
   * Allow authenticated parent to update their password and clear printable initialPassword.
   */
  static async changeOwnPassword(userId: string, currentPassword: string, newPassword: string) {
    if (!currentPassword || !newPassword) {
      throw new ParentPortalError(400, "Password lama dan password baru wajib diisi.");
    }
    if (newPassword.length < 8) {
      throw new ParentPortalError(400, "Password baru minimal 8 karakter.");
    }

    const [cred] = await db
      .select({ id: account.id, password: account.password })
      .from(account)
      .where(and(eq(account.userId, userId), eq(account.providerId, "credential")))
      .limit(1);

    if (!cred?.password) {
      throw new ParentPortalError(400, "Akun belum memiliki password lokal.");
    }

    const isMatch = await verifyPassword({ hash: cred.password, password: currentPassword });
    if (!isMatch) {
      throw new ParentPortalError(401, "Password saat ini salah.");
    }

    const hashed = await hashPassword(newPassword);
    await this.upsertCredentialAccount(userId, hashed);
    await db
      .update(parentLinks)
      .set({ initialPassword: null })
      .where(eq(parentLinks.userId, userId));

    return { success: true };
  }

  // ─── Admin: Bulk Provisioning & Account Management ───────────

  /**
   * Bulk-generate orang_tua accounts for students without existing parent links.
   */
  static async bulkGenerateAccounts(
    options: { studentIds?: string[]; classId?: string; generateAllActive?: boolean; allowedClassIds?: string[] },
    actorUserId?: string
  ) {
    let targetStudents: Array<{
      id: string;
      fullName: string | null;
      nis: string | null;
      nisn: string;
      classId: string | null;
      className: string | null;
      status: string | null;
    }> = [];

    if (options.studentIds && options.studentIds.length > 0) {
      targetStudents = await db
        .select({
          id: studentProfiles.id,
          fullName: studentProfiles.fullName,
          nis: studentProfiles.nis,
          nisn: studentProfiles.nisn,
          classId: studentProfiles.classId,
          className: studentProfiles.className,
          status: studentProfiles.status,
        })
        .from(studentProfiles)
        .where(inArray(studentProfiles.id, options.studentIds));
    } else if (options.classId) {
      targetStudents = await db
        .select({
          id: studentProfiles.id,
          fullName: studentProfiles.fullName,
          nis: studentProfiles.nis,
          nisn: studentProfiles.nisn,
          classId: studentProfiles.classId,
          className: studentProfiles.className,
          status: studentProfiles.status,
        })
        .from(studentProfiles)
        .where(
          and(
            eq(studentProfiles.classId, options.classId),
            or(
              eq(sql`LOWER(COALESCE(${studentProfiles.status}, 'aktif'))`, "aktif"),
              eq(sql`LOWER(COALESCE(${studentProfiles.status}, 'aktif'))`, "active")
            )
          )
        );
    } else if (options.generateAllActive) {
      if (options.allowedClassIds !== undefined && options.allowedClassIds.length === 0) {
        targetStudents = [];
      } else {
        const activeCond = or(
          eq(sql`LOWER(COALESCE(${studentProfiles.status}, 'aktif'))`, "aktif"),
          eq(sql`LOWER(COALESCE(${studentProfiles.status}, 'aktif'))`, "active")
        );
        targetStudents = await db
          .select({
            id: studentProfiles.id,
            fullName: studentProfiles.fullName,
            nis: studentProfiles.nis,
            nisn: studentProfiles.nisn,
            classId: studentProfiles.classId,
            className: studentProfiles.className,
            status: studentProfiles.status,
          })
          .from(studentProfiles)
          .where(
            options.allowedClassIds
              ? and(inArray(studentProfiles.classId, options.allowedClassIds), activeCond)
              : activeCond
          );
      }
    } else {
      throw new ParentPortalError(400, "Pilih siswa, kelas, atau generate semua siswa aktif.");
    }

    if (targetStudents.length === 0) {
      return { totalProcessed: 0, createdCount: 0, skippedCount: 0, created: [], skipped: [] };
    }

    const studentIds = targetStudents.map((s) => s.id);
    const [classRows, existingLinks] = await Promise.all([
      db.select({ id: classes.id, name: classes.name }).from(classes),
      db
        .select({
          linkId: parentLinks.id,
          studentId: parentLinks.studentId,
          userId: parentLinks.userId,
          initialPassword: parentLinks.initialPassword,
          parentEmail: user.email,
          parentName: user.name,
          role: user.role,
        })
        .from(parentLinks)
        .innerJoin(user, eq(parentLinks.userId, user.id))
        .where(inArray(parentLinks.studentId, studentIds)),
    ]);

    const classMap = new Map(classRows.map((c) => [c.id, c.name]));
    const linksByStudent = new Map<string, (typeof existingLinks)[number]>();
    for (const l of existingLinks) {
      if (!linksByStudent.has(l.studentId)) {
        linksByStudent.set(l.studentId, l);
      }
    }

    const candidateEmails = targetStudents
      .filter((s) => s.nisn && !s.nisn.trim().toUpperCase().startsWith("TEMP"))
      .map((s) => this.buildSyntheticEmail(s.nisn));

    const existingEmailUsers =
      candidateEmails.length > 0
        ? await db
            .select({ id: user.id, email: user.email })
            .from(user)
            .where(inArray(user.email, candidateEmails))
        : [];
    const userByEmail = new Map(existingEmailUsers.map((u) => [u.email.toLowerCase(), u.id]));

    const created: any[] = [];
    const skipped: any[] = [];

    for (const s of targetStudents) {
      const nisnTrimmed = (s.nisn || "").trim();
      const resolvedClass = (s.classId && classMap.get(s.classId)) || s.className || "-";

      if (!nisnTrimmed || nisnTrimmed.toUpperCase().startsWith("TEMP")) {
        skipped.push({
          studentId: s.id,
          fullName: s.fullName || "-",
          nisn: s.nisn || "-",
          className: resolvedClass,
          reason: "NISN belum valid / kosong",
        });
        continue;
      }

      const existing = linksByStudent.get(s.id);
      if (existing) {
        skipped.push({
          studentId: s.id,
          fullName: s.fullName || "-",
          nisn: nisnTrimmed,
          className: resolvedClass,
          reason: "Akun orang tua sudah ada",
          linkId: existing.linkId,
          initialPassword: existing.initialPassword || null,
        });
        continue;
      }

      const initialPassword = this.generateInitialPassword();
      const email = this.buildSyntheticEmail(nisnTrimmed);
      const parentName = `Wali ${s.fullName || nisnTrimmed}`;

      let userId = userByEmail.get(email.toLowerCase());
      if (userId) {
        await db
          .update(user)
          .set({ role: "orang_tua", name: parentName, emailVerified: true, updatedAt: new Date() })
          .where(eq(user.id, userId));
        const hashed = await hashPassword(initialPassword);
        await this.upsertCredentialAccount(userId, hashed);
      } else {
        const res = await (auth.api as any).createUser({
          body: {
            email,
            password: initialPassword,
            name: parentName,
            role: "orang_tua",
            data: { emailVerified: true },
          },
        });
        userId = res?.user?.id;
        if (!userId) {
          skipped.push({
            studentId: s.id,
            fullName: s.fullName || "-",
            nisn: nisnTrimmed,
            className: resolvedClass,
            reason: "Gagal membuat user di sistem auth",
          });
          continue;
        }
        userByEmail.set(email.toLowerCase(), userId);
      }

      const [link] = await db
        .insert(parentLinks)
        .values({
          userId,
          studentId: s.id,
          relation: "wali",
          initialPassword,
        })
        .returning();

      created.push({
        studentId: s.id,
        fullName: s.fullName || "-",
        nis: s.nis || "-",
        nisn: nisnTrimmed,
        className: resolvedClass,
        username: nisnTrimmed,
        password: initialPassword,
        parentEmail: email,
        linkId: link.id,
        userId,
      });
    }

    if (actorUserId && created.length > 0) {
      try {
        await db.insert(auditLogs).values({
          userId: actorUserId,
          action: "create_user",
          targetType: "parent_portal",
          targetId: options.classId || "bulk",
          details: JSON.stringify({ createdCount: created.length, skippedCount: skipped.length }),
        });
      } catch {}
    }

    return {
      totalProcessed: targetStudents.length,
      createdCount: created.length,
      skippedCount: skipped.length,
      created,
      skipped,
    };
  }

  /**
   * List students with their parent portal account & printable initialPassword status.
   */
  static async getParentAccounts(filters?: {
    classId?: string;
    search?: string;
    studentIds?: string[];
    onlyWithAccount?: boolean;
    allowedClassIds?: string[];
  }) {
    if (filters?.allowedClassIds !== undefined && filters.allowedClassIds.length === 0) {
      return [];
    }
    const conditions: any[] = [];
    if (filters?.studentIds && filters.studentIds.length > 0) {
      conditions.push(inArray(studentProfiles.id, filters.studentIds));
    }
    if (filters?.classId) {
      conditions.push(eq(studentProfiles.classId, filters.classId));
    }
    if (filters?.allowedClassIds && filters.allowedClassIds.length > 0) {
      conditions.push(inArray(studentProfiles.classId, filters.allowedClassIds));
    }
    if (filters?.search && filters.search.trim()) {
      const q = `%${filters.search.trim()}%`;
      conditions.push(
        or(
          ilike(studentProfiles.fullName, q),
          ilike(studentProfiles.nisn, q),
          ilike(studentProfiles.nis, q)
        )
      );
    }

    const students = await db
      .select({
        id: studentProfiles.id,
        fullName: studentProfiles.fullName,
        nis: studentProfiles.nis,
        nisn: studentProfiles.nisn,
        classId: studentProfiles.classId,
        className: studentProfiles.className,
        resolvedClassName: classes.name,
        status: studentProfiles.status,
      })
      .from(studentProfiles)
      .leftJoin(classes, eq(studentProfiles.classId, classes.id))
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(asc(classes.name), asc(studentProfiles.fullName));

    if (students.length === 0) return [];

    const studentIds = students.map((s) => s.id);
    const links = await db
      .select({
        linkId: parentLinks.id,
        studentId: parentLinks.studentId,
        userId: parentLinks.userId,
        relation: parentLinks.relation,
        phone: parentLinks.phone,
        initialPassword: parentLinks.initialPassword,
        createdAt: parentLinks.createdAt,
        userName: user.name,
        userEmail: user.email,
        userRole: user.role,
        banned: user.banned,
      })
      .from(parentLinks)
      .innerJoin(user, eq(parentLinks.userId, user.id))
      .where(inArray(parentLinks.studentId, studentIds))
      .orderBy(desc(parentLinks.createdAt));

    const linksByStudent = new Map<string, typeof links>();
    for (const l of links) {
      const arr = linksByStudent.get(l.studentId) || [];
      arr.push(l);
      linksByStudent.set(l.studentId, arr);
    }

    const rows = students.map((s) => {
      const studentLinks = linksByStudent.get(s.id) || [];
      // Prefer link with initialPassword or synthetic wali email
      const primary =
        studentLinks.find((l) => Boolean(l.initialPassword)) ||
        studentLinks.find((l) => l.userEmail?.startsWith("wali.")) ||
        studentLinks[0] ||
        null;

      return {
        studentId: s.id,
        fullName: s.fullName || "-",
        nis: s.nis || "-",
        nisn: s.nisn,
        classId: s.classId,
        className: s.resolvedClassName || s.className || "-",
        status: s.status || "Aktif",
        hasAccount: Boolean(primary),
        linkId: primary?.linkId || null,
        userId: primary?.userId || null,
        parentName: primary?.userName || null,
        parentEmail: primary?.userEmail || null,
        initialPassword: primary?.initialPassword || null,
        passwordChanged: Boolean(primary && !primary.initialPassword),
        banned: Boolean(primary?.banned),
        linkCreatedAt: primary?.createdAt || null,
        totalLinks: studentLinks.length,
      };
    });

    return filters?.onlyWithAccount ? rows.filter((r) => r.hasAccount) : rows;
  }

  /**
   * Reset a parent portal account password (auto-generated or custom) and store initialPassword for printing.
   */
  static async resetParentPassword(
    params: { linkId?: string; studentId?: string; customPassword?: string },
    actorUserId?: string
  ) {
    let linkRow:
      | {
          linkId: string;
          userId: string;
          studentId: string;
          nisn: string;
          fullName: string | null;
        }
      | undefined;

    if (params.linkId) {
      const [row] = await db
        .select({
          linkId: parentLinks.id,
          userId: parentLinks.userId,
          studentId: parentLinks.studentId,
          nisn: studentProfiles.nisn,
          fullName: studentProfiles.fullName,
        })
        .from(parentLinks)
        .innerJoin(studentProfiles, eq(parentLinks.studentId, studentProfiles.id))
        .where(eq(parentLinks.id, params.linkId))
        .limit(1);
      linkRow = row;
    } else if (params.studentId) {
      const [row] = await db
        .select({
          linkId: parentLinks.id,
          userId: parentLinks.userId,
          studentId: parentLinks.studentId,
          nisn: studentProfiles.nisn,
          fullName: studentProfiles.fullName,
        })
        .from(parentLinks)
        .innerJoin(studentProfiles, eq(parentLinks.studentId, studentProfiles.id))
        .where(eq(parentLinks.studentId, params.studentId))
        .orderBy(desc(parentLinks.createdAt))
        .limit(1);
      linkRow = row;
    }

    if (!linkRow) {
      throw new ParentPortalError(404, "Akun portal orang tua untuk siswa ini belum ditemukan.");
    }

    const newPassword = params.customPassword ? params.customPassword.trim() : this.generateInitialPassword();
    if (newPassword.length < 8) {
      throw new ParentPortalError(400, "Password minimal 8 karakter.");
    }

    const hashed = await hashPassword(newPassword);
    await this.upsertCredentialAccount(linkRow.userId, hashed);
    await db
      .update(parentLinks)
      .set({ initialPassword: newPassword })
      .where(eq(parentLinks.id, linkRow.linkId));

    // Invalidate existing sessions for security
    await db.delete(session).where(eq(session.userId, linkRow.userId));

    if (actorUserId) {
      try {
        await db.insert(auditLogs).values({
          userId: actorUserId,
          action: "reset_password",
          targetType: "parent_portal",
          targetId: linkRow.userId,
          details: JSON.stringify({ studentId: linkRow.studentId, nisn: linkRow.nisn }),
        });
      } catch {}
    }

    return {
      linkId: linkRow.linkId,
      studentId: linkRow.studentId,
      userId: linkRow.userId,
      nisn: linkRow.nisn,
      fullName: linkRow.fullName || "-",
      newPassword,
    };
  }

  /**
   * Delete a parent portal link (and remove synthetic parent user if no remaining links).
   */
  static async deleteParentAccount(linkId: string, actorUserId?: string) {
    const [linkRow] = await db
      .select({
        id: parentLinks.id,
        userId: parentLinks.userId,
        studentId: parentLinks.studentId,
        userEmail: user.email,
      })
      .from(parentLinks)
      .innerJoin(user, eq(parentLinks.userId, user.id))
      .where(eq(parentLinks.id, linkId))
      .limit(1);

    if (!linkRow) {
      throw new ParentPortalError(404, "Tautan akun orang tua tidak ditemukan.");
    }

    await db.delete(parentLinks).where(eq(parentLinks.id, linkId));

    const remaining = await db
      .select({ id: parentLinks.id })
      .from(parentLinks)
      .where(eq(parentLinks.userId, linkRow.userId))
      .limit(1);

    if (
      remaining.length === 0 &&
      linkRow.userEmail?.endsWith("@orangtua.mandualotim.sch.id")
    ) {
      await db.update(auditLogs).set({ userId: null }).where(eq(auditLogs.userId, linkRow.userId));
      await db.delete(session).where(eq(session.userId, linkRow.userId));
      await db.delete(account).where(eq(account.userId, linkRow.userId));
      await db.delete(user).where(eq(user.id, linkRow.userId));
    }

    if (actorUserId) {
      try {
        await db.insert(auditLogs).values({
          userId: actorUserId,
          action: "delete_user",
          targetType: "parent_portal",
          targetId: linkRow.userId,
          details: JSON.stringify({ linkId, studentId: linkRow.studentId }),
        });
      } catch {}
    }

    return { success: true };
  }

  /**
   * Portal Orang Tua: Ringkasan Pendampingan Guru Wali, Target PDP & Rencana Studi (non-sensitif)
   */
  static async getGuruWaliSummary(studentId: string) {
    const [penugasan, targets, rencanas, jurnalsShared, konsultasi] = await Promise.all([
      db.select({
        id: gwPenugasanGuruWali.id,
        guruEmployeeId: gwPenugasanGuruWali.guruEmployeeId,
        guruName: employees.name,
        guruPhone: employees.phone,
        tanggalMulai: gwPenugasanGuruWali.tanggalMulai,
      })
        .from(gwPenugasanGuruWali)
        .leftJoin(employees, eq(gwPenugasanGuruWali.guruEmployeeId, employees.id))
        .where(and(eq(gwPenugasanGuruWali.studentId, studentId), eq(gwPenugasanGuruWali.status, "aktif")))
        .limit(1),
      db.select({
        id: gwTargetPengembangan.id,
        jangka: gwTargetPengembangan.jangka,
        kategori: gwTargetPengembangan.kategori,
        namaTarget: gwTargetPengembangan.namaTarget,
        targetCapai: gwTargetPengembangan.targetCapai,
        dukunganDiperlukan: gwTargetPengembangan.dukunganDiperlukan,
        persentaseProgres: gwTargetPengembangan.persentaseProgres,
        status: gwTargetPengembangan.status,
      })
        .from(gwTargetPengembangan)
        .where(eq(gwTargetPengembangan.studentId, studentId))
        .orderBy(desc(gwTargetPengembangan.createdAt)),
      db.select({
        id: gwRencanaStudi.id,
        prioritasPilihan: gwRencanaStudi.prioritasPilihan,
        jalurPascaLulus: gwRencanaStudi.jalurPascaLulus,
        kategoriBidangUtama: gwRencanaStudi.kategoriBidangUtama,
        namaPtCustom: gwRencanaStudi.namaPtCustom,
        masterPtName: gwMasterPtProdi.namaPt,
        masterProdiName: gwMasterPtProdi.programStudi,
        namaProdiMinat: gwRencanaStudi.namaProdiMinat,
        alasanMemilih: gwRencanaStudi.alasanMemilih,
        aspirasiKarier: gwRencanaStudi.aspirasiKarier,
        statusTahap: gwRencanaStudi.statusTahap,
        statusPersetujuanOrtu: gwRencanaStudi.statusPersetujuanOrtu,
      })
        .from(gwRencanaStudi)
        .leftJoin(gwMasterPtProdi, eq(gwRencanaStudi.ptProdiId, gwMasterPtProdi.id))
        .where(eq(gwRencanaStudi.studentId, studentId))
        .orderBy(gwRencanaStudi.prioritasPilihan),
      // Strictly ONLY share journals explicitly flagged by Guru Wali
      db.select({
        id: gwJurnalPendampingan.id,
        tanggal: gwJurnalPendampingan.tanggal,
        topikPembahasan: gwJurnalPendampingan.topikPembahasan,
        halPositif: gwJurnalPendampingan.halPositif,
        kesepakatanMurid: gwJurnalPendampingan.kesepakatanMurid,
        rencanaTindakLanjut: gwJurnalPendampingan.rencanaTindakLanjut,
      })
        .from(gwJurnalPendampingan)
        .where(and(eq(gwJurnalPendampingan.studentId, studentId), eq(gwJurnalPendampingan.bagikanRingkasanOrtu, true)))
        .orderBy(desc(gwJurnalPendampingan.tanggal))
        .limit(10),
      db.select()
        .from(gwKonsultasiOrtu)
        .where(eq(gwKonsultasiOrtu.studentId, studentId))
        .orderBy(desc(gwKonsultasiOrtu.createdAt))
        .limit(15),
    ]);

    return {
      guruWali: penugasan[0] || null,
      targetsPdp: targets,
      rencanaStudi: rencanas,
      jurnalDibagikan: jurnalsShared,
      konsultasiList: konsultasi,
    };
  }

  static async submitGuruWaliParentResponse(
    parentUserId: string,
    studentId: string,
    payload: {
      rencanaStudiId?: string;
      jenisAktivitas?: string;
      tanggapanStatus?: string;
      masukanOrangTua?: string;
      dukunganKeluarga?: string;
      jadwalKonsultasi?: string;
    },
    ipAddress?: string | null
  ) {
    const [penugasan] = await db
      .select({ guruEmployeeId: gwPenugasanGuruWali.guruEmployeeId })
      .from(gwPenugasanGuruWali)
      .where(and(eq(gwPenugasanGuruWali.studentId, studentId), eq(gwPenugasanGuruWali.status, "aktif")))
      .limit(1);

    const status = payload.tanggapanStatus === "perlu_diskusi" ? "perlu_diskusi" : "setuju";
    const [created] = await db
      .insert(gwKonsultasiOrtu)
      .values({
        studentId,
        parentUserId,
        guruEmployeeId: penugasan?.guruEmployeeId || null,
        rencanaStudiId: payload.rencanaStudiId || null,
        jenisAktivitas: payload.jenisAktivitas || "konfirmasi_rencana",
        tanggapanStatus: status,
        masukanOrangTua: payload.masukanOrangTua || null,
        dukunganKeluarga: payload.dukunganKeluarga || null,
        jadwalKonsultasi: payload.jadwalKonsultasi || null,
        konfirmasiIp: ipAddress || null,
      })
      .returning();

    if (payload.rencanaStudiId) {
      await db
        .update(gwRencanaStudi)
        .set({
          statusPersetujuanOrtu: status === "setuju" ? "diketahui_disetujui" : "perlu_diskusi",
          updatedAt: new Date(),
        })
        .where(and(eq(gwRencanaStudi.id, payload.rencanaStudiId), eq(gwRencanaStudi.studentId, studentId)));
    }

    try {
      await db.insert(kbkAuditAksesSensitif).values({
        userId: parentUserId,
        roleSaatAkses: "orang_tua",
        modul: "guru_wali",
        aksi: "konfirmasi_rencana_ortu",
        targetId: created.id,
        studentId,
        ipAddress: ipAddress || null,
        keterangan: `Orang tua merespon pendampingan Guru Wali (${status})`,
      });
    } catch {}

    return created;
  }
}
