import crypto from "crypto";
import fs from "fs";
import path from "path";
import { and, desc, eq, gt, inArray, isNotNull, isNull, lte, ne, notInArray, sql } from "drizzle-orm";
import { db } from "../../db";
import { getExtAttendancePrivateUploadDir } from "../../db/extAttendanceMigration";
import {
  compressAttendancePhotoToWebp,
  isInsideUploadRoot,
  purgeOrphanUploadFiles,
  removeDirIfEmpty,
  removeEventUploadDirRecursive,
  safeUnlinkPhotoFile,
  sanitizeRetentionDays,
  scanUploadDirectory,
} from "./photoStorage";
import {
  attendanceSecurityLogs,
  cardSettings,
  deviceBindingLogs,
  employees,
  eofficeSettings,
  extAttendanceChallenges,
  extAttendanceEvents,
  extAttendanceLocations,
  extAttendanceManualRequests,
  extAttendanceNotifications,
  extAttendanceParticipants,
  extAttendancePhotos,
  extAttendanceRecords,
  extAttendanceReminderDispatches,
  extAttendanceSettings,
  fcmDeviceTokens,
  registeredDevices,
  siteSettings,
  user as userTable,
} from "../../db/schema";
import { EmployeeService } from "../employees/service";
import { logAuditEvent } from "../users/service";
import logger from "../../lib/logger";
import {
  canonicalAttendanceSubmitPayload,
  canonicalDeviceRegisterPayload,
  canonicalLocationCheckPayload,
  computeDeviceKeyId,
  computeIntegrityRequestHash,
  inspectKeyAttestationChain,
  maskDeviceKeyId,
  normalizePublicKeyPem,
  verifyEcdsaSha256Signature,
} from "./cryptoVerifier";
import {
  computeEventWindowStatus,
  evaluateAttendanceSecurityAndLocation,
  evaluateDeviceRegistrationPolicy,
  evaluateParticipantReminderPhase,
  toWitaDateTimeStrings,
  type IntegrityCheckResult,
} from "./geofence";
import { verifyPlayIntegrityOnServer } from "./integrityVerifier";
import {
  broadcastReminderSseNotification,
  dispatchExternalAttendanceNotifications,
  dispatchParticipantReminderFcm,
} from "./notifier";
import {
  buildExternalAttendancePdfBuffer,
  buildExternalAttendancePdfFilename,
  loadLocalImageAsDataUrl,
} from "./reportPdf";

export const EXT_ATTENDANCE_SUPERVISOR_ROLES = ["admin", "kepala_madrasah", "wakil_kepala"];

export class ExtAttendanceError extends Error {
  statusCode: number;
  code: string;
  extra?: Record<string, any>;

  constructor(message: string, statusCode = 400, code = "BAD_REQUEST", extra?: Record<string, any>) {
    super(message);
    this.name = "ExtAttendanceError";
    this.statusCode = statusCode;
    this.code = code;
    this.extra = extra;
  }
}

function stripAcademicTitles(name: string): string {
  return String(name || "").trim();
}

export class ExternalAttendanceService {
  // ─── Settings & Retention ───────────────────────────────────────────────

  static async getSettings() {
    const rows = await db.select().from(extAttendanceSettings).limit(1);
    if (rows.length > 0) return rows[0];
    const [inserted] = await db
      .insert(extAttendanceSettings)
      .values({
        requireDeviceBinding: true,
        autoApproveFirstDevice: true,
        allowUnregisteredMenuNavigation: true,
        defaultRadiusMeters: 100,
        maxAccuracyMeters: 50,
        maxLocationAgeSeconds: 30,
        mockLocationPolicy: "reject",
        playIntegrityPolicy: "require_device",
        requireLiveSelfie: true,
        allowManualVerification: true,
        photoRetentionDays: 180,
        livenessEnabled: false,
        notifyRoles: ["admin", "kepala_madrasah", "wakil_kepala"],
        enableOpeningReminder: true,
        enableClosingReminder: true,
        closingReminderMinutes: 15,
      })
      .returning();
    return inserted;
  }

  static async updateSettings(
    adminUserId: string,
    payload: Partial<{
      requireDeviceBinding: boolean;
      autoApproveFirstDevice: boolean;
      defaultRadiusMeters: number;
      maxAccuracyMeters: number;
      maxLocationAgeSeconds: number;
      mockLocationPolicy: string;
      playIntegrityPolicy: string;
      requireLiveSelfie: boolean;
      allowManualVerification: boolean;
      photoRetentionDays: number;
      notifyRoles: string[];
      enableOpeningReminder: boolean;
      enableClosingReminder: boolean;
      closingReminderMinutes: number;
    }>,
    ipAddress?: string
  ) {
    const current = await this.getSettings();
    const radius =
      payload.defaultRadiusMeters !== undefined
        ? Math.min(2000, Math.max(25, Number(payload.defaultRadiusMeters)))
        : current.defaultRadiusMeters;
    const accuracy =
      payload.maxAccuracyMeters !== undefined
        ? Math.min(300, Math.max(5, Number(payload.maxAccuracyMeters)))
        : current.maxAccuracyMeters;
    const age =
      payload.maxLocationAgeSeconds !== undefined
        ? Math.min(180, Math.max(5, Number(payload.maxLocationAgeSeconds)))
        : current.maxLocationAgeSeconds;
    const retention = sanitizeRetentionDays(payload.photoRetentionDays, current.photoRetentionDays);

    const allowedIntegrity = [
      "require_strong",
      "require_device",
      "require_basic_or_review",
      "lenient_staging",
    ];
    const playPolicy =
      payload.playIntegrityPolicy && allowedIntegrity.includes(payload.playIntegrityPolicy)
        ? payload.playIntegrityPolicy
        : current.playIntegrityPolicy;

    const allowedMock = ["reject", "flag"];
    const mockPolicy =
      payload.mockLocationPolicy && allowedMock.includes(payload.mockLocationPolicy)
        ? payload.mockLocationPolicy
        : current.mockLocationPolicy;

    const validNotify = ["admin", "kepala_madrasah", "wakil_kepala", "kepala_tu", "operator"];
    const notifyRoles = Array.isArray(payload.notifyRoles)
      ? payload.notifyRoles.filter((r) => validNotify.includes(r))
      : current.notifyRoles;

    const closingMinutes =
      payload.closingReminderMinutes !== undefined
        ? Math.min(60, Math.max(5, Math.round(Number(payload.closingReminderMinutes))))
        : current.closingReminderMinutes;

    const [updated] = await db
      .update(extAttendanceSettings)
      .set({
        requireDeviceBinding:
          payload.requireDeviceBinding !== undefined
            ? Boolean(payload.requireDeviceBinding)
            : current.requireDeviceBinding,
        autoApproveFirstDevice:
          payload.autoApproveFirstDevice !== undefined
            ? Boolean(payload.autoApproveFirstDevice)
            : current.autoApproveFirstDevice,
        defaultRadiusMeters: radius,
        maxAccuracyMeters: accuracy,
        maxLocationAgeSeconds: age,
        mockLocationPolicy: mockPolicy,
        playIntegrityPolicy: playPolicy,
        requireLiveSelfie:
          payload.requireLiveSelfie !== undefined
            ? Boolean(payload.requireLiveSelfie)
            : current.requireLiveSelfie,
        allowManualVerification:
          payload.allowManualVerification !== undefined
            ? Boolean(payload.allowManualVerification)
            : current.allowManualVerification,
        photoRetentionDays: retention,
        livenessEnabled: false, // Terkunci nonaktif di Fase 1 (Keputusan #5)
        notifyRoles: notifyRoles.length > 0 ? notifyRoles : ["admin", "kepala_madrasah", "wakil_kepala"],
        enableOpeningReminder:
          payload.enableOpeningReminder !== undefined
            ? Boolean(payload.enableOpeningReminder)
            : current.enableOpeningReminder,
        enableClosingReminder:
          payload.enableClosingReminder !== undefined
            ? Boolean(payload.enableClosingReminder)
            : current.enableClosingReminder,
        closingReminderMinutes: Number.isFinite(closingMinutes) ? closingMinutes : 15,
        updatedBy: adminUserId,
        updatedAt: new Date(),
      })
      .where(eq(extAttendanceSettings.id, current.id))
      .returning();

    await logAuditEvent({
      userId: adminUserId,
      action: "EXT_ATTENDANCE_SETTINGS_UPDATED",
      targetType: "ext_attendance_settings",
      targetId: current.id,
      details: JSON.stringify({ before: current, after: updated }),
      ipAddress,
    });

    return updated;
  }

  /**
   * Pembersihan data pribadi terjadwal sesuai UU No. 27/2022 (retensi foto selfie & koordinat rinci).
   */
  static async purgeExpiredPiiRetention(): Promise<{
    purgedRecords: number;
    deletedFiles: number;
    deletedOrphans: number;
    freedBytes: number;
  }> {
    const now = new Date();
    const settings = await this.getSettings();
    const uploadRoot = getExtAttendancePrivateUploadDir();

    const expired = await db
      .select({
        recordId: extAttendanceRecords.id,
        photoId: extAttendanceRecords.photoId,
      })
      .from(extAttendanceRecords)
      .where(
        and(
          isNull(extAttendanceRecords.piiPurgedAt),
          sql`${extAttendanceRecords.retainedUntil} <= ${now}`
        )
      )
      .limit(500);

    let purgedRecords = 0;
    let deletedFiles = 0;
    let freedBytes = 0;

    if (expired.length > 0) {
      const expiredRecordIds = expired.map((r) => r.recordId);
      const expiredPhotoIds = expired.map((r) => r.photoId).filter((id): id is string => Boolean(id));
      const photoRes = await this.purgePhotoRowsAndFiles(expiredPhotoIds);
      deletedFiles += photoRes.deletedFiles;
      freedBytes += photoRes.freedBytes;

      await db
        .update(extAttendanceRecords)
        .set({
          submittedLat: null,
          submittedLng: null,
          photoId: null,
          piiPurgedAt: now,
          updatedAt: now,
        })
        .where(inArray(extAttendanceRecords.id, expiredRecordIds));
      purgedRecords = expiredRecordIds.length;
    }

    // Bersihkan foto bukti pengajuan manual yang ditolak setelah melewati masa retensi
    const cutoff = new Date(now.getTime() - settings.photoRetentionDays * 86_400_000);
    const expiredRejectedManuals = await db
      .select({ evidencePhotoId: extAttendanceManualRequests.evidencePhotoId })
      .from(extAttendanceManualRequests)
      .where(
        and(
          eq(extAttendanceManualRequests.status, "rejected"),
          isNotNull(extAttendanceManualRequests.evidencePhotoId),
          lte(extAttendanceManualRequests.createdAt, cutoff)
        )
      )
      .limit(500);

    const rejectedPhotoIds = expiredRejectedManuals
      .map((m) => m.evidencePhotoId)
      .filter((id): id is string => Boolean(id));
    if (rejectedPhotoIds.length > 0) {
      const manualRes = await this.purgePhotoRowsAndFiles(rejectedPhotoIds);
      deletedFiles += manualRes.deletedFiles;
      freedBytes += manualRes.freedBytes;
    }

    // Sapu file yatim (orphan) & folder kosong yang tidak lagi dirujuk oleh arsip foto aktif
    const activePhotos = await db
      .select({ storedPath: extAttendancePhotos.storedPath })
      .from(extAttendancePhotos)
      .where(isNull(extAttendancePhotos.purgedAt));
    const activePathSet = new Set(activePhotos.map((p) => path.resolve(p.storedPath)));
    const orphanRes = purgeOrphanUploadFiles(uploadRoot, activePathSet, now.getTime());
    freedBytes += orphanRes.orphanBytesFreed;

    // Also prune expired challenges older than 24 hours
    await db
      .delete(extAttendanceChallenges)
      .where(sql`${extAttendanceChallenges.expiresAt} < ${new Date(Date.now() - 86_400_000)}`);

    return {
      purgedRecords,
      deletedFiles,
      deletedOrphans: orphanRes.orphanFilesDeleted,
      freedBytes,
    };
  }

  // ─── Security Logging Helper ────────────────────────────────────────────

  static async logSecurityEvent(params: {
    userId?: string | null;
    employeeId?: string | null;
    eventId?: string | null;
    registeredDeviceId?: string | null;
    eventCode: string;
    severity?: "info" | "warning" | "high" | "critical";
    outcome: "DITERIMA" | "DITOLAK" | "PERLU_PEMERIKSAAN" | "TIDAK_DAPAT_DIVERIFIKASI";
    details?: Record<string, any>;
    ipAddress?: string;
  }) {
    try {
      await db.insert(attendanceSecurityLogs).values({
        userId: params.userId || null,
        employeeId: params.employeeId || null,
        eventId: params.eventId || null,
        registeredDeviceId: params.registeredDeviceId || null,
        eventCode: params.eventCode,
        severity: params.severity || "warning",
        outcome: params.outcome,
        details: params.details || {},
        ipAddress: params.ipAddress || null,
      });
    } catch (err) {
      logger.warn({ err, eventCode: params.eventCode }, "[ext-attendance] Failed writing security log");
    }
  }

  // ─── Master Locations ───────────────────────────────────────────────────

  static async listLocations(onlyActive = false) {
    return onlyActive
      ? db
          .select()
          .from(extAttendanceLocations)
          .where(eq(extAttendanceLocations.isActive, true))
          .orderBy(desc(extAttendanceLocations.createdAt))
      : db.select().from(extAttendanceLocations).orderBy(desc(extAttendanceLocations.createdAt));
  }

  static async createLocation(
    userId: string,
    body: {
      name: string;
      address?: string;
      latitude: number;
      longitude: number;
      radiusMeters?: number;
      maxAccuracyMeters?: number;
      notes?: string;
    },
    ipAddress?: string
  ) {
    const lat = Number(body.latitude);
    const lng = Number(body.longitude);
    if (!body.name?.trim()) throw new ExtAttendanceError("Nama lokasi wajib diisi.", 400);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      throw new ExtAttendanceError("Koordinat latitude/longitude tidak valid.", 400);
    }

    const radius = Math.min(2000, Math.max(25, Number(body.radiusMeters || 100)));
    const acc = Math.min(300, Math.max(5, Number(body.maxAccuracyMeters || 50)));

    const [created] = await db
      .insert(extAttendanceLocations)
      .values({
        name: body.name.trim(),
        address: body.address?.trim() || null,
        latitude: lat,
        longitude: lng,
        radiusMeters: radius,
        maxAccuracyMeters: acc,
        notes: body.notes?.trim() || null,
        isActive: true,
        createdBy: userId,
      })
      .returning();

    await logAuditEvent({
      userId,
      action: "EXT_ATTENDANCE_LOCATION_CREATED",
      targetType: "ext_attendance_locations",
      targetId: created.id,
      details: JSON.stringify(created),
      ipAddress,
    });

    return created;
  }

  static async updateLocation(
    userId: string,
    id: string,
    body: Partial<{
      name: string;
      address: string;
      latitude: number;
      longitude: number;
      radiusMeters: number;
      maxAccuracyMeters: number;
      notes: string;
      isActive: boolean;
    }>,
    ipAddress?: string
  ) {
    const [existing] = await db
      .select()
      .from(extAttendanceLocations)
      .where(eq(extAttendanceLocations.id, id))
      .limit(1);
    if (!existing) throw new ExtAttendanceError("Lokasi tidak ditemukan.", 404);

    const lat = body.latitude !== undefined ? Number(body.latitude) : existing.latitude;
    const lng = body.longitude !== undefined ? Number(body.longitude) : existing.longitude;
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      throw new ExtAttendanceError("Koordinat latitude/longitude tidak valid.", 400);
    }

    const [updated] = await db
      .update(extAttendanceLocations)
      .set({
        name: body.name !== undefined ? body.name.trim() : existing.name,
        address: body.address !== undefined ? body.address?.trim() || null : existing.address,
        latitude: lat,
        longitude: lng,
        radiusMeters:
          body.radiusMeters !== undefined
            ? Math.min(2000, Math.max(25, Number(body.radiusMeters)))
            : existing.radiusMeters,
        maxAccuracyMeters:
          body.maxAccuracyMeters !== undefined
            ? Math.min(300, Math.max(5, Number(body.maxAccuracyMeters)))
            : existing.maxAccuracyMeters,
        notes: body.notes !== undefined ? body.notes?.trim() || null : existing.notes,
        isActive: body.isActive !== undefined ? Boolean(body.isActive) : existing.isActive,
        updatedAt: new Date(),
      })
      .where(eq(extAttendanceLocations.id, id))
      .returning();

    await this.logSecurityEvent({
      userId,
      eventCode: "LOCATION_MASTER_CHANGED",
      severity: "info",
      outcome: "DITERIMA",
      details: { before: existing, after: updated },
      ipAddress,
    });

    await logAuditEvent({
      userId,
      action: "EXT_ATTENDANCE_LOCATION_UPDATED",
      targetType: "ext_attendance_locations",
      targetId: id,
      details: JSON.stringify({ before: existing, after: updated }),
      ipAddress,
    });

    return updated;
  }

  static async deleteLocation(userId: string, id: string, ipAddress?: string) {
    const used = await db
      .select({ id: extAttendanceEvents.id })
      .from(extAttendanceEvents)
      .where(eq(extAttendanceEvents.locationId, id))
      .limit(1);

    if (used.length > 0) {
      const [archived] = await db
        .update(extAttendanceLocations)
        .set({ isActive: false, updatedAt: new Date() })
        .where(eq(extAttendanceLocations.id, id))
        .returning();
      return { archived: true, data: archived };
    }

    const [deleted] = await db
      .delete(extAttendanceLocations)
      .where(eq(extAttendanceLocations.id, id))
      .returning();
    if (!deleted) throw new ExtAttendanceError("Lokasi tidak ditemukan.", 404);

    await logAuditEvent({
      userId,
      action: "EXT_ATTENDANCE_LOCATION_DELETED",
      targetType: "ext_attendance_locations",
      targetId: id,
      details: JSON.stringify(deleted),
      ipAddress,
    });
    return { archived: false, data: deleted };
  }

  // ─── Events Management ──────────────────────────────────────────────────

  private static async resolveLocationPayload(body: any) {
    if (body.locationId) {
      const [loc] = await db
        .select()
        .from(extAttendanceLocations)
        .where(eq(extAttendanceLocations.id, body.locationId))
        .limit(1);
      if (!loc) throw new ExtAttendanceError("Master lokasi tidak ditemukan.", 404);
      return {
        locationId: loc.id,
        locationNameSnapshot: body.locationName?.trim() || loc.name,
        locationAddressSnapshot: body.locationAddress?.trim() || loc.address,
        snapshotLat: body.snapshotLat !== undefined ? Number(body.snapshotLat) : loc.latitude,
        snapshotLng: body.snapshotLng !== undefined ? Number(body.snapshotLng) : loc.longitude,
        snapshotRadiusMeters:
          body.snapshotRadiusMeters !== undefined
            ? Math.min(2000, Math.max(25, Number(body.snapshotRadiusMeters)))
            : loc.radiusMeters,
        maxAccuracyOverride:
          body.maxAccuracyOverride !== undefined && body.maxAccuracyOverride !== null
            ? Math.min(300, Math.max(5, Number(body.maxAccuracyOverride)))
            : loc.maxAccuracyMeters,
      };
    }

    const lat = Number(body.snapshotLat ?? body.latitude);
    const lng = Number(body.snapshotLng ?? body.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      throw new ExtAttendanceError("Koordinat lokasi kegiatan wajib valid.", 400);
    }

    return {
      locationId: null,
      locationNameSnapshot: (body.locationName || body.locationNameSnapshot || "Lokasi Kegiatan").trim(),
      locationAddressSnapshot: (body.locationAddress || body.locationAddressSnapshot || "").trim() || null,
      snapshotLat: lat,
      snapshotLng: lng,
      snapshotRadiusMeters: Math.min(2000, Math.max(25, Number(body.snapshotRadiusMeters || body.radiusMeters || 100))),
      maxAccuracyOverride:
        body.maxAccuracyOverride !== undefined && body.maxAccuracyOverride !== null
          ? Math.min(300, Math.max(5, Number(body.maxAccuracyOverride)))
          : null,
    };
  }

  private static parseWitaTimestamp(dateStr: string, timeOrIso: string): Date {
    const clean = String(timeOrIso || "").trim();
    if (clean.includes("T")) {
      const d = new Date(clean);
      if (!Number.isNaN(d.getTime())) return d;
    }
    const hhmm = clean.length === 5 ? `${clean}:00` : clean;
    const d = new Date(`${dateStr}T${hhmm}+08:00`);
    if (Number.isNaN(d.getTime())) {
      throw new ExtAttendanceError(`Format waktu tidak valid: ${dateStr} ${timeOrIso}`, 400);
    }
    return d;
  }

  static async createEvent(userId: string, body: any, ipAddress?: string) {
    if (!body.title?.trim()) throw new ExtAttendanceError("Nama kegiatan wajib diisi.", 400);
    if (!body.eventDate || !/^\d{4}-\d{2}-\d{2}$/.test(body.eventDate)) {
      throw new ExtAttendanceError("Tanggal kegiatan wajib berformat YYYY-MM-DD.", 400);
    }
    if (!body.startTime || !body.endTime) {
      throw new ExtAttendanceError("Jam mulai dan selesai kegiatan wajib diisi.", 400);
    }

    const locData = await this.resolveLocationPayload(body);
    const openAt = this.parseWitaTimestamp(body.eventDate, body.checkinOpenAt || body.checkinOpenTime || body.startTime);
    const closeAt = this.parseWitaTimestamp(body.eventDate, body.checkinCloseAt || body.checkinCloseTime || body.endTime);

    if (closeAt.getTime() <= openAt.getTime()) {
      throw new ExtAttendanceError("Waktu penutupan presensi harus lebih lambat dari waktu pembukaan.", 400);
    }

    const targetMode = body.targetMode === "all_active_staff" ? "all_active_staff" : "selected";
    const participantEmployeeIds: string[] = Array.isArray(body.participantEmployeeIds)
      ? Array.from(new Set(body.participantEmployeeIds.filter(Boolean)))
      : [];

    if (targetMode === "selected" && participantEmployeeIds.length === 0) {
      throw new ExtAttendanceError("Pilih minimal 1 pegawai peserta atau pilih mode 'Semua Guru & Pegawai Aktif'.", 400);
    }

    const created = await db.transaction(async (tx) => {
      const [ev] = await tx
        .insert(extAttendanceEvents)
        .values({
          title: body.title.trim(),
          description: body.description?.trim() || null,
          eventType: body.eventType || "dinas",
          organizer: body.organizer?.trim() || "MAN 2 Lombok Timur",
          eventDate: body.eventDate,
          startTime: body.startTime,
          endTime: body.endTime,
          checkinOpenAt: openAt,
          checkinCloseAt: closeAt,
          timezone: "Asia/Makassar",
          ...locData,
          targetMode,
          status: body.status === "draft" ? "draft" : "active",
          createdBy: userId,
        })
        .returning();

      if (targetMode === "selected" && participantEmployeeIds.length > 0) {
        const empRows = await tx
          .select({ id: employees.id, userId: employees.userId })
          .from(employees)
          .where(inArray(employees.id, participantEmployeeIds));
        if (empRows.length > 0) {
          await tx
            .insert(extAttendanceParticipants)
            .values(
              empRows.map((e) => ({
                eventId: ev.id,
                employeeId: e.id,
                userId: e.userId || null,
                isRequired: true,
              }))
            )
            .onConflictDoNothing();
        }
      }
      return ev;
    });

    await logAuditEvent({
      userId,
      action: "EXT_ATTENDANCE_EVENT_CREATED",
      targetType: "ext_attendance_events",
      targetId: created.id,
      details: JSON.stringify({ title: created.title, eventDate: created.eventDate, targetMode }),
      ipAddress,
    });

    this.runScheduledReminderTick().catch(() => {});

    return created;
  }

  static async updateEvent(userId: string, eventId: string, body: any, ipAddress?: string) {
    const [existing] = await db
      .select()
      .from(extAttendanceEvents)
      .where(and(eq(extAttendanceEvents.id, eventId), isNull(extAttendanceEvents.deletedAt)))
      .limit(1);
    if (!existing) throw new ExtAttendanceError("Kegiatan tidak ditemukan.", 404);

    const eventDate = body.eventDate || existing.eventDate;
    const locData =
      body.locationId !== undefined || body.snapshotLat !== undefined || body.snapshotRadiusMeters !== undefined
        ? await this.resolveLocationPayload({
            locationId: body.locationId ?? existing.locationId,
            locationName: body.locationName ?? existing.locationNameSnapshot,
            locationAddress: body.locationAddress ?? existing.locationAddressSnapshot,
            snapshotLat: body.snapshotLat ?? existing.snapshotLat,
            snapshotLng: body.snapshotLng ?? existing.snapshotLng,
            snapshotRadiusMeters: body.snapshotRadiusMeters ?? existing.snapshotRadiusMeters,
            maxAccuracyOverride:
              body.maxAccuracyOverride !== undefined
                ? body.maxAccuracyOverride
                : existing.maxAccuracyOverride,
          })
        : {};

    const openAt =
      body.checkinOpenAt || body.checkinOpenTime
        ? this.parseWitaTimestamp(eventDate, body.checkinOpenAt || body.checkinOpenTime)
        : existing.checkinOpenAt;
    const closeAt =
      body.checkinCloseAt || body.checkinCloseTime
        ? this.parseWitaTimestamp(eventDate, body.checkinCloseAt || body.checkinCloseTime)
        : existing.checkinCloseAt;

    if (closeAt.getTime() <= openAt.getTime()) {
      throw new ExtAttendanceError("Waktu tutup presensi harus setelah waktu buka.", 400);
    }

    const updated = await db.transaction(async (tx) => {
      const [ev] = await tx
        .update(extAttendanceEvents)
        .set({
          title: body.title !== undefined ? body.title.trim() : existing.title,
          description: body.description !== undefined ? body.description?.trim() || null : existing.description,
          eventType: body.eventType ?? existing.eventType,
          organizer: body.organizer !== undefined ? body.organizer?.trim() || null : existing.organizer,
          eventDate,
          startTime: body.startTime ?? existing.startTime,
          endTime: body.endTime ?? existing.endTime,
          checkinOpenAt: openAt,
          checkinCloseAt: closeAt,
          ...locData,
          targetMode:
            body.targetMode !== undefined
              ? body.targetMode === "all_active_staff"
                ? "all_active_staff"
                : "selected"
              : existing.targetMode,
          status: body.status ?? existing.status,
          updatedAt: new Date(),
        })
        .where(eq(extAttendanceEvents.id, eventId))
        .returning();

      if (Array.isArray(body.participantEmployeeIds) && ev.targetMode === "selected") {
        await tx.delete(extAttendanceParticipants).where(eq(extAttendanceParticipants.eventId, eventId));
        const ids: string[] = Array.from(new Set(body.participantEmployeeIds.filter(Boolean)));
        if (ids.length > 0) {
          const empRows = await tx
            .select({ id: employees.id, userId: employees.userId })
            .from(employees)
            .where(inArray(employees.id, ids));
          if (empRows.length > 0) {
            await tx
              .insert(extAttendanceParticipants)
              .values(
                empRows.map((e) => ({
                  eventId,
                  employeeId: e.id,
                  userId: e.userId || null,
                  isRequired: true,
                }))
              )
              .onConflictDoNothing();
          }
        }
      }

      return ev;
    });

    if (
      updated.snapshotLat !== existing.snapshotLat ||
      updated.snapshotLng !== existing.snapshotLng ||
      updated.snapshotRadiusMeters !== existing.snapshotRadiusMeters
    ) {
      await this.logSecurityEvent({
        userId,
        eventId,
        eventCode: "LOCATION_CHANGED",
        severity: "info",
        outcome: "DITERIMA",
        details: {
          before: {
            lat: existing.snapshotLat,
            lng: existing.snapshotLng,
            radius: existing.snapshotRadiusMeters,
          },
          after: {
            lat: updated.snapshotLat,
            lng: updated.snapshotLng,
            radius: updated.snapshotRadiusMeters,
          },
        },
        ipAddress,
      });
    }

    await logAuditEvent({
      userId,
      action: "EXT_ATTENDANCE_EVENT_UPDATED",
      targetType: "ext_attendance_events",
      targetId: eventId,
      details: JSON.stringify({ title: updated.title, status: updated.status }),
      ipAddress,
    });

    this.runScheduledReminderTick().catch(() => {});

    return updated;
  }

  static async duplicateEvent(userId: string, sourceEventId: string, ipAddress?: string) {
    const [src] = await db
      .select()
      .from(extAttendanceEvents)
      .where(and(eq(extAttendanceEvents.id, sourceEventId), isNull(extAttendanceEvents.deletedAt)))
      .limit(1);
    if (!src) throw new ExtAttendanceError("Kegiatan sumber tidak ditemukan.", 404);

    const parts = await db
      .select({ employeeId: extAttendanceParticipants.employeeId })
      .from(extAttendanceParticipants)
      .where(eq(extAttendanceParticipants.eventId, sourceEventId));

    const openHm = toWitaDateTimeStrings(src.checkinOpenAt).shortTimeStr;
    const closeHm = toWitaDateTimeStrings(src.checkinCloseAt).shortTimeStr;

    return this.createEvent(
      userId,
      {
        title: `${src.title} (Salinan)`,
        description: src.description,
        eventType: src.eventType,
        organizer: src.organizer,
        eventDate: src.eventDate,
        startTime: src.startTime,
        endTime: src.endTime,
        checkinOpenTime: openHm,
        checkinCloseTime: closeHm,
        locationId: src.locationId,
        locationName: src.locationNameSnapshot,
        locationAddress: src.locationAddressSnapshot,
        snapshotLat: src.snapshotLat,
        snapshotLng: src.snapshotLng,
        snapshotRadiusMeters: src.snapshotRadiusMeters,
        maxAccuracyOverride: src.maxAccuracyOverride,
        targetMode: src.targetMode,
        status: "draft",
        participantEmployeeIds: parts.map((p) => p.employeeId),
      },
      ipAddress
    );
  }

  static async deleteEvent(userId: string, eventId: string, ipAddress?: string) {
    const existingRecords = await db
      .select({ id: extAttendanceRecords.id })
      .from(extAttendanceRecords)
      .where(eq(extAttendanceRecords.eventId, eventId))
      .limit(1);

    if (existingRecords.length > 0) {
      const [soft] = await db
        .update(extAttendanceEvents)
        .set({ deletedAt: new Date(), status: "archived", updatedAt: new Date() })
        .where(eq(extAttendanceEvents.id, eventId))
        .returning();
      await logAuditEvent({
        userId,
        action: "EXT_ATTENDANCE_EVENT_ARCHIVED",
        targetType: "ext_attendance_events",
        targetId: eventId,
        details: "Kegiatan memiliki riwayat presensi sehingga diarsipkan aman (anti hard-delete)",
        ipAddress,
      });
      return { archived: true, data: soft };
    }

    const [deleted] = await db
      .delete(extAttendanceEvents)
      .where(eq(extAttendanceEvents.id, eventId))
      .returning();
    if (!deleted) throw new ExtAttendanceError("Kegiatan tidak ditemukan.", 404);

    // Pastikan direktori foto sisa (mis. bukti pengajuan manual/file yatim) ikut terhapus saat hard-delete
    removeEventUploadDirRecursive(getExtAttendancePrivateUploadDir(), eventId);

    await logAuditEvent({
      userId,
      action: "EXT_ATTENDANCE_EVENT_DELETED",
      targetType: "ext_attendance_events",
      targetId: eventId,
      details: JSON.stringify({ title: deleted.title }),
      ipAddress,
    });
    return { archived: false, data: deleted };
  }

  static async listAllEventsAdmin() {
    const now = new Date();
    const events = await db
      .select()
      .from(extAttendanceEvents)
      .where(isNull(extAttendanceEvents.deletedAt))
      .orderBy(desc(extAttendanceEvents.eventDate), desc(extAttendanceEvents.createdAt));

    const allActiveEmployees = await db
      .select({ id: employees.id })
      .from(employees)
      .where(and(eq(employees.status, "active"), isNull(employees.deletedAt)));

    const results = [];
    for (const ev of events) {
      const [parts, recs, pendReqs] = await Promise.all([
        ev.targetMode === "selected"
          ? db
              .select({ employeeId: extAttendanceParticipants.employeeId })
              .from(extAttendanceParticipants)
              .where(eq(extAttendanceParticipants.eventId, ev.id))
          : Promise.resolve([]),
        db
          .select({ status: extAttendanceRecords.status })
          .from(extAttendanceRecords)
          .where(eq(extAttendanceRecords.eventId, ev.id)),
        db
          .select({ id: extAttendanceManualRequests.id })
          .from(extAttendanceManualRequests)
          .where(and(eq(extAttendanceManualRequests.eventId, ev.id), eq(extAttendanceManualRequests.status, "pending"))),
      ]);

      const participantIds =
        ev.targetMode === "all_active_staff"
          ? allActiveEmployees.map((e) => e.id)
          : parts.map((p) => p.employeeId);

      const hadirCount = recs.filter((r) => r.status === "hadir").length;
      const rejectedCount = recs.filter((r) => r.status === "ditolak").length;

      results.push({
        ...ev,
        windowStatus: computeEventWindowStatus(ev.checkinOpenAt, ev.checkinCloseAt, ev.status, now),
        participantEmployeeIds: participantIds,
        stats: {
          totalParticipants: participantIds.length,
          presentCount: hadirCount,
          absentCount: Math.max(0, participantIds.length - hadirCount),
          rejectedCount,
          pendingManualCount: pendReqs.length,
        },
      });
    }

    return {
      serverNowIso: now.toISOString(),
      events: results,
    };
  }

  // ─── Staff Events & Personal Status ─────────────────────────────────────

  private static async resolveActiveEmployeeForUser(authUser: {
    id: string;
    name: string;
    email: string;
  }) {
    const employee = await EmployeeService.resolveEmployeeForUser(
      authUser.id,
      authUser.name,
      authUser.email
    );
    if (!employee) {
      return { employee: null, linkState: "unlinked" as const };
    }
    if (employee.deletedAt || employee.status !== "active") {
      return { employee: null, linkState: "inactive" as const };
    }
    return { employee, linkState: "linked_active" as const };
  }

  static async listEventsForUser(
    authUser: { id: string; name: string; email: string; role: string },
    deviceKeyId?: string | null
  ) {
    const now = new Date();
    const settings = await this.getSettings();
    const { employee, linkState } = await this.resolveActiveEmployeeForUser(authUser);
    const deviceStatus = await this.getDeviceStatusForUser(authUser.id, deviceKeyId || undefined);

    if (!employee) {
      return {
        serverNowIso: now.toISOString(),
        needsEmployeeLink: true,
        employeeLinkState: linkState,
        employee: null,
        deviceStatus,
        settings: {
          requireDeviceBinding: settings.requireDeviceBinding,
          allowManualVerification: settings.allowManualVerification,
          maxAccuracyMeters: settings.maxAccuracyMeters,
          maxLocationAgeSeconds: settings.maxLocationAgeSeconds,
        },
        events: [],
      };
    }

    const activeEvents = await db
      .select()
      .from(extAttendanceEvents)
      .where(and(isNull(extAttendanceEvents.deletedAt), ne(extAttendanceEvents.status, "draft")))
      .orderBy(desc(extAttendanceEvents.eventDate), desc(extAttendanceEvents.checkinOpenAt));

    const myParticipantRows = await db
      .select({ eventId: extAttendanceParticipants.eventId })
      .from(extAttendanceParticipants)
      .where(eq(extAttendanceParticipants.employeeId, employee.id));
    const myEventSet = new Set(myParticipantRows.map((p) => p.eventId));

    const visibleEvents = activeEvents.filter(
      (ev) => ev.targetMode === "all_active_staff" || myEventSet.has(ev.id)
    );

    const [myRecords, myManuals] = await Promise.all([
      db
        .select()
        .from(extAttendanceRecords)
        .where(eq(extAttendanceRecords.employeeId, employee.id))
        .orderBy(desc(extAttendanceRecords.createdAt)),
      db
        .select()
        .from(extAttendanceManualRequests)
        .where(eq(extAttendanceManualRequests.employeeId, employee.id))
        .orderBy(desc(extAttendanceManualRequests.createdAt)),
    ]);

    const eventsOut = visibleEvents.map((ev) => {
      const validRec = myRecords.find((r) => r.eventId === ev.id && r.status === "hadir") || null;
      const latestRec = validRec || myRecords.find((r) => r.eventId === ev.id) || null;
      const latestManual = myManuals.find((m) => m.eventId === ev.id) || null;
      return {
        ...ev,
        effectiveMaxAccuracyMeters: ev.maxAccuracyOverride ?? settings.maxAccuracyMeters,
        maxLocationAgeSeconds: settings.maxLocationAgeSeconds,
        windowStatus: computeEventWindowStatus(ev.checkinOpenAt, ev.checkinCloseAt, ev.status, now),
        myAttendance: latestRec,
        myManualRequest: latestManual,
      };
    });

    return {
      serverNowIso: now.toISOString(),
      needsEmployeeLink: false,
      employeeLinkState: "linked_active" as const,
      employee: {
        id: employee.id,
        name: employee.name,
        nip: employee.nip,
        position: employee.position || employee.type,
      },
      deviceStatus,
      settings: {
        requireDeviceBinding: settings.requireDeviceBinding,
        allowManualVerification: settings.allowManualVerification,
        maxAccuracyMeters: settings.maxAccuracyMeters,
        maxLocationAgeSeconds: settings.maxLocationAgeSeconds,
      },
      events: eventsOut,
    };
  }

  static async getMyHistory(authUser: { id: string; name: string; email: string }) {
    const employee = await EmployeeService.resolveEmployeeForUser(
      authUser.id,
      authUser.name,
      authUser.email
    );
    if (!employee) return { records: [], manualRequests: [] };

    const [records, manualRequests] = await Promise.all([
      db
        .select({
          id: extAttendanceRecords.id,
          eventId: extAttendanceRecords.eventId,
          eventTitle: extAttendanceEvents.title,
          eventDate: extAttendanceEvents.eventDate,
          locationName: extAttendanceEvents.locationNameSnapshot,
          attendanceMode: extAttendanceRecords.attendanceMode,
          status: extAttendanceRecords.status,
          checkedInAt: extAttendanceRecords.checkedInAt,
          distanceMeters: extAttendanceRecords.distanceMeters,
          gpsAccuracyMeters: extAttendanceRecords.gpsAccuracyMeters,
          integrityStatus: extAttendanceRecords.integrityStatus,
          photoId: extAttendanceRecords.photoId,
          rejectionReason: extAttendanceRecords.rejectionReason,
        })
        .from(extAttendanceRecords)
        .innerJoin(extAttendanceEvents, eq(extAttendanceRecords.eventId, extAttendanceEvents.id))
        .where(eq(extAttendanceRecords.employeeId, employee.id))
        .orderBy(desc(extAttendanceRecords.checkedInAt)),
      db
        .select({
          id: extAttendanceManualRequests.id,
          eventId: extAttendanceManualRequests.eventId,
          eventTitle: extAttendanceEvents.title,
          eventDate: extAttendanceEvents.eventDate,
          technicalIssueType: extAttendanceManualRequests.technicalIssueType,
          reason: extAttendanceManualRequests.reason,
          status: extAttendanceManualRequests.status,
          reviewNotes: extAttendanceManualRequests.reviewNotes,
          createdAt: extAttendanceManualRequests.createdAt,
          reviewedAt: extAttendanceManualRequests.reviewedAt,
        })
        .from(extAttendanceManualRequests)
        .innerJoin(extAttendanceEvents, eq(extAttendanceManualRequests.eventId, extAttendanceEvents.id))
        .where(eq(extAttendanceManualRequests.employeeId, employee.id))
        .orderBy(desc(extAttendanceManualRequests.createdAt)),
    ]);

    return { records, manualRequests };
  }

  // ─── Device Binding & Recovery (AndroidKeyStore) ────────────────────────

  static async getDeviceStatusForUser(userId: string, deviceKeyId?: string) {
    const cleanKey = String(deviceKeyId || "").trim().toLowerCase();

    const userDevices = await db
      .select()
      .from(registeredDevices)
      .where(eq(registeredDevices.userId, userId))
      .orderBy(desc(registeredDevices.registeredAt));

    const myActive = userDevices.find((d) => d.status === "active") || null;
    const myPending = userDevices.find((d) => d.status === "pending") || null;
    const myBlocked = userDevices.find((d) => d.status === "blocked") || null;

    if (cleanKey) {
      const [keyOwner] = await db
        .select({
          id: registeredDevices.id,
          userId: registeredDevices.userId,
          status: registeredDevices.status,
          deviceModel: registeredDevices.deviceModel,
          ownerName: userTable.name,
        })
        .from(registeredDevices)
        .leftJoin(userTable, eq(registeredDevices.userId, userTable.id))
        .where(
          and(
            eq(registeredDevices.deviceKeyId, cleanKey),
            inArray(registeredDevices.status, ["active", "pending", "blocked"])
          )
        )
        .limit(1);

      if (keyOwner && keyOwner.userId !== userId) {
        return {
          bindingState: "bound_to_other_user" as const,
          message:
            "Perangkat ini telah terdaftar untuk akun lain. Presensi menggunakan akun ini tidak dapat dilakukan. Silakan hubungi administrator untuk proses pergantian perangkat.",
          myActiveDevice: myActive
            ? {
                id: myActive.id,
                maskedKey: maskDeviceKeyId(myActive.deviceKeyId),
                deviceModel: myActive.deviceModel,
                osVersion: myActive.osVersion,
                registeredAt: myActive.registeredAt,
              }
            : null,
          myPendingDevice: null,
        };
      }

      if (keyOwner && keyOwner.userId === userId) {
        if (keyOwner.status === "active") {
          return {
            bindingState: "bound_to_me" as const,
            message: "Perangkat terverifikasi dan aktif untuk presensi.",
            myActiveDevice: {
              id: keyOwner.id,
              maskedKey: maskDeviceKeyId(cleanKey),
              deviceModel: keyOwner.deviceModel,
              osVersion: myActive?.osVersion,
              registeredAt: myActive?.registeredAt,
            },
            myPendingDevice: null,
          };
        }
        if (keyOwner.status === "pending") {
          return {
            bindingState: "pending_approval" as const,
            message: "Pendaftaran perangkat ini sedang menunggu persetujuan Administrator. Menu MandaApp lain tetap dapat digunakan.",
            myActiveDevice: myActive
              ? {
                  id: myActive.id,
                  maskedKey: maskDeviceKeyId(myActive.deviceKeyId),
                  deviceModel: myActive.deviceModel,
                }
              : null,
            myPendingDevice: {
              id: keyOwner.id,
              maskedKey: maskDeviceKeyId(cleanKey),
              deviceModel: keyOwner.deviceModel,
            },
          };
        }
        return {
          bindingState: "blocked" as const,
          message: "Perangkat ini sedang diblokir oleh Administrator. Hubungi admin untuk informasi lebih lanjut.",
          myActiveDevice: null,
          myPendingDevice: null,
        };
      }
    }

    if (myPending) {
      return {
        bindingState: "pending_approval" as const,
        message: "Pengajuan registrasi perangkat Anda sedang menunggu persetujuan Administrator. Menu lain tetap dapat diakses.",
        myActiveDevice: myActive
          ? { id: myActive.id, maskedKey: maskDeviceKeyId(myActive.deviceKeyId), deviceModel: myActive.deviceModel }
          : null,
        myPendingDevice: {
          id: myPending.id,
          maskedKey: maskDeviceKeyId(myPending.deviceKeyId),
          deviceModel: myPending.deviceModel,
        },
      };
    }

    if (myBlocked && !myActive) {
      return {
        bindingState: "blocked" as const,
        message: "Ikatan perangkat akun Anda dalam status diblokir. Hubungi Administrator.",
        myActiveDevice: null,
        myPendingDevice: null,
      };
    }

    if (myActive) {
      // Akun sudah punya HP aktif A di server, tetapi perangkat saat ini belum punya kunci (reset HP / install ulang / ganti HP)
      return {
        bindingState: "reinstall_or_new_device" as const,
        message:
          "Akun Anda sudah terikat pada perangkat terdaftar sebelumnya. Jika Anda mereset HP, menginstal ulang aplikasi, atau berganti perangkat baru, silakan hubungi Administrator untuk mereset daftar HP Anda.",
        myActiveDevice: {
          id: myActive.id,
          maskedKey: maskDeviceKeyId(myActive.deviceKeyId),
          deviceModel: myActive.deviceModel,
          osVersion: myActive.osVersion,
          registeredAt: myActive.registeredAt,
        },
        myPendingDevice: null,
      };
    }

    return {
      bindingState: "unbound" as const,
      message: "Perangkat belum terdaftar untuk presensi kegiatan eksternal.",
      myActiveDevice: null,
      myPendingDevice: null,
    };
  }

  static async createChallenge(
    userId: string,
    purpose: "device_register" | "attendance_check",
    eventId?: string | null,
    deviceKeyId?: string | null,
    authUserContext?: { name: string; email: string }
  ) {
    if (purpose === "device_register" && authUserContext) {
      const { employee, linkState } = await this.resolveActiveEmployeeForUser({
        id: userId,
        name: authUserContext.name,
        email: authUserContext.email,
      });
      if (!employee) {
        throw new ExtAttendanceError(
          linkState === "inactive"
            ? "Data Pegawai (GTK) Anda berstatus tidak aktif sehingga tidak dapat mendaftarkan perangkat presensi."
            : "Akun Anda belum terhubung dengan Data Pegawai (GTK). Silakan tautkan data pegawai Anda di menu Profil terlebih dahulu, lalu kembali untuk mendaftarkan HP ini.",
          403,
          linkState === "inactive" ? "EMPLOYEE_INACTIVE" : "EMPLOYEE_NOT_LINKED"
        );
      }

      const existingRows = await db
        .select({ status: registeredDevices.status, deviceKeyId: registeredDevices.deviceKeyId })
        .from(registeredDevices)
        .where(eq(registeredDevices.userId, userId));

      const cleanKey = String(deviceKeyId || "").trim().toLowerCase();
      if (existingRows.some((d) => d.status === "blocked")) {
        throw new ExtAttendanceError(
          "Ikatan perangkat akun Anda sedang diblokir oleh Administrator. Silakan hubungi Administrator.",
          403,
          "DEVICE_BLOCKED"
        );
      }
      const activeRow = existingRows.find((d) => d.status === "active");
      if (activeRow && activeRow.deviceKeyId !== cleanKey) {
        throw new ExtAttendanceError(
          "Akun Anda sudah terikat pada perangkat terdaftar sebelumnya. Jika Anda mereset HP, menginstal ulang aplikasi, atau berganti HP, silakan hubungi Administrator untuk mereset daftar HP Anda.",
          403,
          "DEVICE_RESET_CONTACT_ADMIN"
        );
      }
    }

    const nonce = crypto.randomBytes(32).toString("hex");
    const ttlMs = purpose === "device_register" ? 180_000 : 120_000;
    const expiresAt = new Date(Date.now() + ttlMs);

    const [row] = await db
      .insert(extAttendanceChallenges)
      .values({
        nonce,
        userId,
        eventId: eventId || null,
        purpose,
        deviceKeyId: deviceKeyId ? deviceKeyId.trim().toLowerCase() : null,
        expiresAt,
      })
      .returning();

    return {
      challengeId: row.id,
      nonce: row.nonce,
      expiresAt: row.expiresAt.toISOString(),
      serverNowIso: new Date().toISOString(),
    };
  }

  static async registerDevice(
    authUser: { id: string; name: string; email: string },
    body: {
      challengeId: string;
      nonce: string;
      publicKeyPem: string;
      signature: string;
      attestationChain?: string[];
      integrityToken?: string;
      deviceMeta?: {
        model?: string;
        manufacturer?: string;
        osVersion?: string;
        sdkInt?: number;
        appVersion?: string;
      };
      reason?: string;
    },
    ipAddress?: string
  ) {
    const pem = normalizePublicKeyPem(body.publicKeyPem);
    let derivedDeviceKeyId: string;
    try {
      derivedDeviceKeyId = computeDeviceKeyId(pem);
    } catch {
      throw new ExtAttendanceError("Format public key perangkat tidak sah.", 400, "INVALID_PUBLIC_KEY");
    }

    const settings = await this.getSettings();
    const { employee, linkState } = await this.resolveActiveEmployeeForUser(authUser);

    if (!employee) {
      throw new ExtAttendanceError(
        linkState === "inactive"
          ? "Data Pegawai (GTK) Anda berstatus tidak aktif sehingga tidak dapat mendaftarkan perangkat presensi."
          : "Akun Anda belum terhubung dengan Data Pegawai (GTK). Silakan tautkan data pegawai Anda di menu Profil terlebih dahulu, lalu kembali untuk mendaftarkan HP ini.",
        403,
        linkState === "inactive" ? "EMPLOYEE_INACTIVE" : "EMPLOYEE_NOT_LINKED"
      );
    }

    const result = await db.transaction(async (tx) => {
      // 1. Verifikasi challenge nonce single-use
      const [challenge] = await tx
        .select()
        .from(extAttendanceChallenges)
        .where(
          and(
            eq(extAttendanceChallenges.id, body.challengeId),
            eq(extAttendanceChallenges.nonce, body.nonce),
            eq(extAttendanceChallenges.userId, authUser.id),
            eq(extAttendanceChallenges.purpose, "device_register")
          )
        )
        .limit(1);

      if (!challenge || challenge.usedAt || challenge.expiresAt.getTime() < Date.now()) {
        throw new ExtAttendanceError(
          "Sesi pendaftaran perangkat telah kedaluwarsa. Silakan coba ulang.",
          400,
          "CHALLENGE_EXPIRED"
        );
      }

      const canonical = canonicalDeviceRegisterPayload({
        userId: authUser.id,
        challengeId: challenge.id,
        nonce: challenge.nonce,
        deviceKeyId: derivedDeviceKeyId,
      });
      const sigOk = verifyEcdsaSha256Signature(pem, canonical, body.signature);
      if (!sigOk) {
        throw new ExtAttendanceError(
          "Tanda tangan kriptografi Keystore perangkat tidak valid.",
          403,
          "INVALID_DEVICE_SIGNATURE"
        );
      }

      await tx
        .update(extAttendanceChallenges)
        .set({ usedAt: new Date() })
        .where(eq(extAttendanceChallenges.id, challenge.id));

      // 2. Pastikan kunci HP ini TIDAK terikat pada akun lain
      const [existingKeyOwner] = await tx
        .select()
        .from(registeredDevices)
        .where(
          and(
            eq(registeredDevices.deviceKeyId, derivedDeviceKeyId),
            inArray(registeredDevices.status, ["active", "pending", "blocked"])
          )
        )
        .limit(1);

      if (existingKeyOwner && existingKeyOwner.userId !== authUser.id) {
        await this.logSecurityEvent({
          userId: authUser.id,
          employeeId: employee.id,
          registeredDeviceId: existingKeyOwner.id,
          eventCode: "DEVICE_KEY_COLLISION_OTHER_USER",
          severity: "high",
          outcome: "DITOLAK",
          details: { ownerUserId: existingKeyOwner.userId, maskedKey: maskDeviceKeyId(derivedDeviceKeyId) },
          ipAddress,
        });
        throw new ExtAttendanceError(
          "Perangkat ini telah terdaftar untuk akun lain. Presensi menggunakan akun ini tidak dapat dilakukan. Silakan hubungi administrator untuk proses pergantian perangkat.",
          409,
          "DEVICE_BOUND_TO_OTHER_USER"
        );
      }

      // 3. Evaluasi riwayat perangkat akun saat ini
      const allUserDevices = await tx
        .select()
        .from(registeredDevices)
        .where(eq(registeredDevices.userId, authUser.id));

      const existingUserActive = allUserDevices.find((d) => d.status === "active") || null;
      const hasBlockedDevice = allUserDevices.some((d) => d.status === "blocked");
      const hasPriorRevoked = allUserDevices.some((d) => d.status === "revoked");

      if (existingKeyOwner && existingKeyOwner.userId === authUser.id) {
        if (existingKeyOwner.status === "blocked") {
          throw new ExtAttendanceError(
            "Perangkat ini sedang diblokir oleh Administrator. Silakan hubungi Administrator.",
            403,
            "DEVICE_BLOCKED"
          );
        }
        return existingKeyOwner;
      }

      const attestation = inspectKeyAttestationChain(body.attestationChain, challenge.nonce);
      const reqHash = computeIntegrityRequestHash(canonical);
      const integrity = await verifyPlayIntegrityOnServer({
        integrityToken: body.integrityToken,
        expectedRequestHash: reqHash,
        policy: settings.playIntegrityPolicy,
      });

      const policyDecision = evaluateDeviceRegistrationPolicy({
        hasLinkedEmployee: true,
        isEmployeeActive: true,
        keyBoundToOtherUser: false,
        hasExistingActiveDeviceForUser: Boolean(existingUserActive),
        hasBlockedDeviceForUser: hasBlockedDevice,
        hasPriorRevokedDeviceForUser: hasPriorRevoked,
        autoApproveFirstDevice: Boolean(settings.autoApproveFirstDevice),
        playIntegrityPolicy: settings.playIntegrityPolicy,
        integrityStatus: integrity.status,
      });

      if (!policyDecision.allowed) {
        await this.logSecurityEvent({
          userId: authUser.id,
          employeeId: employee.id,
          registeredDeviceId: existingUserActive?.id || null,
          eventCode: policyDecision.code,
          severity: policyDecision.code === "DEVICE_INTEGRITY_REJECTED" ? "high" : "warning",
          outcome: "DITOLAK",
          details: {
            maskedKey: maskDeviceKeyId(derivedDeviceKeyId),
            integrityVerdict: integrity.verdictLabel,
            reason: policyDecision.message,
          },
          ipAddress,
        });
        throw new ExtAttendanceError(
          policyDecision.message,
          policyDecision.httpStatus,
          policyDecision.code
        );
      }

      const statusToSet = policyDecision.targetStatus;

      const [inserted] = await tx
        .insert(registeredDevices)
        .values({
          userId: authUser.id,
          employeeId: employee.id,
          deviceKeyId: derivedDeviceKeyId,
          publicKeyPem: pem,
          keyAttestationLevel: attestation.securityLevel,
          attestationVerified: attestation.attestationVerified,
          deviceModel: body.deviceMeta?.model?.slice(0, 140) || "Android Device",
          deviceManufacturer: body.deviceMeta?.manufacturer?.slice(0, 100) || null,
          osVersion: body.deviceMeta?.osVersion?.slice(0, 40) || null,
          sdkInt: body.deviceMeta?.sdkInt ? Number(body.deviceMeta.sdkInt) : null,
          appVersion: body.deviceMeta?.appVersion?.slice(0, 40) || null,
          integrityStatusOnRegister: integrity.verdictLabel,
          registrationReason:
            body.reason?.trim() ||
            (hasPriorRevoked
              ? "Registrasi Ulang Setelah Reset Admin (GTK Terverifikasi)"
              : "Registrasi Perangkat Pertama (GTK Terverifikasi)"),
          status: statusToSet,
          approvedBy: statusToSet === "active" ? authUser.id : null,
          approvedAt: statusToSet === "active" ? new Date() : null,
        })
        .returning();

      await tx.insert(deviceBindingLogs).values({
        userId: authUser.id,
        action: policyDecision.bindingLogAction,
        oldDeviceId: null,
        newDeviceId: inserted.id,
        oldKeyMasked: null,
        newKeyMasked: maskDeviceKeyId(derivedDeviceKeyId),
        reason: inserted.registrationReason || "Registrasi perangkat",
        actorUserId: authUser.id,
        ipAddress: ipAddress || null,
      });

      return inserted;
    });

    await logAuditEvent({
      userId: authUser.id,
      action: "EXT_ATTENDANCE_DEVICE_REGISTERED",
      targetType: "registered_devices",
      targetId: result.id,
      details: JSON.stringify({
        status: result.status,
        maskedKey: maskDeviceKeyId(result.deviceKeyId),
        model: result.deviceModel,
      }),
      ipAddress,
    });

    return {
      ...result,
      maskedKey: maskDeviceKeyId(result.deviceKeyId),
    };
  }

  static async listDevicesAdmin() {
    const [devices, logs] = await Promise.all([
      db
        .select({
          id: registeredDevices.id,
          userId: registeredDevices.userId,
          employeeId: registeredDevices.employeeId,
          userName: userTable.name,
          userEmail: userTable.email,
          employeeName: employees.name,
          employeeNip: employees.nip,
          employeePosition: employees.position,
          deviceKeyId: registeredDevices.deviceKeyId,
          keyAttestationLevel: registeredDevices.keyAttestationLevel,
          attestationVerified: registeredDevices.attestationVerified,
          deviceModel: registeredDevices.deviceModel,
          deviceManufacturer: registeredDevices.deviceManufacturer,
          osVersion: registeredDevices.osVersion,
          sdkInt: registeredDevices.sdkInt,
          appVersion: registeredDevices.appVersion,
          integrityStatusOnRegister: registeredDevices.integrityStatusOnRegister,
          registrationReason: registeredDevices.registrationReason,
          status: registeredDevices.status,
          registeredAt: registeredDevices.registeredAt,
          approvedAt: registeredDevices.approvedAt,
          lastUsedAt: registeredDevices.lastUsedAt,
          revokedAt: registeredDevices.revokedAt,
          revokeReason: registeredDevices.revokeReason,
        })
        .from(registeredDevices)
        .leftJoin(userTable, eq(registeredDevices.userId, userTable.id))
        .leftJoin(employees, eq(registeredDevices.employeeId, employees.id))
        .orderBy(desc(registeredDevices.registeredAt)),
      db
        .select({
          id: deviceBindingLogs.id,
          userId: deviceBindingLogs.userId,
          userName: userTable.name,
          action: deviceBindingLogs.action,
          oldKeyMasked: deviceBindingLogs.oldKeyMasked,
          newKeyMasked: deviceBindingLogs.newKeyMasked,
          reason: deviceBindingLogs.reason,
          actorUserId: deviceBindingLogs.actorUserId,
          createdAt: deviceBindingLogs.createdAt,
        })
        .from(deviceBindingLogs)
        .leftJoin(userTable, eq(deviceBindingLogs.userId, userTable.id))
        .orderBy(desc(deviceBindingLogs.createdAt))
        .limit(120),
    ]);

    return {
      devices: devices.map((d) => ({
        ...d,
        maskedKey: maskDeviceKeyId(d.deviceKeyId),
      })),
      logs,
    };
  }

  static async approveDevice(deviceId: string, adminUserId: string, reason?: string, ipAddress?: string) {
    const res = await db.transaction(async (tx) => {
      const [target] = await tx
        .select()
        .from(registeredDevices)
        .where(eq(registeredDevices.id, deviceId))
        .limit(1);
      if (!target) throw new ExtAttendanceError("Data perangkat tidak ditemukan.", 404);

      const previousActives = await tx
        .select()
        .from(registeredDevices)
        .where(
          and(
            eq(registeredDevices.userId, target.userId),
            eq(registeredDevices.status, "active"),
            ne(registeredDevices.id, target.id)
          )
        );

      for (const prev of previousActives) {
        await tx
          .update(registeredDevices)
          .set({
            status: "revoked",
            revokedAt: new Date(),
            revokedBy: adminUserId,
            revokeReason: reason?.trim() || "Digantikan perangkat baru oleh Admin",
          })
          .where(eq(registeredDevices.id, prev.id));
      }

      const [activated] = await tx
        .update(registeredDevices)
        .set({
          status: "active",
          approvedBy: adminUserId,
          approvedAt: new Date(),
          revokedAt: null,
          revokedBy: null,
          revokeReason: null,
        })
        .where(eq(registeredDevices.id, target.id))
        .returning();

      await tx.insert(deviceBindingLogs).values({
        userId: target.userId,
        action: "approved",
        oldDeviceId: previousActives[0]?.id || null,
        newDeviceId: activated.id,
        oldKeyMasked: previousActives[0] ? maskDeviceKeyId(previousActives[0].deviceKeyId) : null,
        newKeyMasked: maskDeviceKeyId(activated.deviceKeyId),
        reason: reason?.trim() || "Disetujui oleh Administrator",
        actorUserId: adminUserId,
        ipAddress: ipAddress || null,
      });

      return activated;
    });

    await logAuditEvent({
      userId: adminUserId,
      action: "EXT_ATTENDANCE_DEVICE_APPROVED",
      targetType: "registered_devices",
      targetId: deviceId,
      details: JSON.stringify({ targetUserId: res.userId, maskedKey: maskDeviceKeyId(res.deviceKeyId), reason }),
      ipAddress,
    });
    return res;
  }

  static async blockOrResetDevice(
    deviceId: string,
    adminUserId: string,
    mode: "block" | "reset",
    reason: string,
    ipAddress?: string
  ) {
    if (!reason || reason.trim().length < 4) {
      throw new ExtAttendanceError("Alasan wajib diisi minimal 4 karakter.", 400);
    }

    const res = await db.transaction(async (tx) => {
      const [target] = await tx
        .select()
        .from(registeredDevices)
        .where(eq(registeredDevices.id, deviceId))
        .limit(1);
      if (!target) throw new ExtAttendanceError("Data perangkat tidak ditemukan.", 404);

      const newStatus = mode === "block" ? "blocked" : "revoked";
      const [updated] = await tx
        .update(registeredDevices)
        .set({
          status: newStatus,
          revokedAt: new Date(),
          revokedBy: adminUserId,
          revokeReason: reason.trim(),
        })
        .where(eq(registeredDevices.id, deviceId))
        .returning();

      await tx.insert(deviceBindingLogs).values({
        userId: target.userId,
        action: mode === "block" ? "blocked" : "reset",
        oldDeviceId: target.id,
        newDeviceId: null,
        oldKeyMasked: maskDeviceKeyId(target.deviceKeyId),
        newKeyMasked: null,
        reason: reason.trim(),
        actorUserId: adminUserId,
        ipAddress: ipAddress || null,
      });

      return updated;
    });

    await logAuditEvent({
      userId: adminUserId,
      action: mode === "block" ? "EXT_ATTENDANCE_DEVICE_BLOCKED" : "EXT_ATTENDANCE_DEVICE_RESET",
      targetType: "registered_devices",
      targetId: deviceId,
      details: JSON.stringify({ targetUserId: res.userId, maskedKey: maskDeviceKeyId(res.deviceKeyId), reason }),
      ipAddress,
    });

    return res;
  }

  // ─── Location Pre-Check & Attendance Submission (Core Anti-Fraud) ───────

  private static async assertUserEligibleForEvent(
    authUser: { id: string; name: string; email: string },
    eventId: string
  ) {
    const { employee, linkState } = await this.resolveActiveEmployeeForUser(authUser);
    if (!employee) {
      throw new ExtAttendanceError(
        linkState === "inactive"
          ? "Data Pegawai (GTK) Anda berstatus tidak aktif."
          : "Akun Anda belum ditautkan dengan profil Data Pegawai (NIP). Silakan tautkan data pegawai di menu Profil terlebih dahulu.",
        403,
        linkState === "inactive" ? "EMPLOYEE_INACTIVE" : "EMPLOYEE_NOT_LINKED"
      );
    }

    const [event] = await db
      .select()
      .from(extAttendanceEvents)
      .where(and(eq(extAttendanceEvents.id, eventId), isNull(extAttendanceEvents.deletedAt)))
      .limit(1);
    if (!event) throw new ExtAttendanceError("Kegiatan tidak ditemukan.", 404, "EVENT_NOT_FOUND");

    if (event.targetMode === "selected") {
      const [participant] = await db
        .select()
        .from(extAttendanceParticipants)
        .where(
          and(
            eq(extAttendanceParticipants.eventId, eventId),
            eq(extAttendanceParticipants.employeeId, employee.id)
          )
        )
        .limit(1);
      if (!participant) {
        throw new ExtAttendanceError(
          "Anda tidak terdaftar sebagai peserta pada kegiatan ini.",
          403,
          "NOT_A_PARTICIPANT"
        );
      }
    }

    const now = new Date();
    const winStatus = computeEventWindowStatus(event.checkinOpenAt, event.checkinCloseAt, event.status, now);
    if (winStatus === "BELUM_DIBUKA" || winStatus === "SEGERA_DIBUKA") {
      throw new ExtAttendanceError("Presensi kegiatan belum dibuka berdasarkan waktu server.", 400, "EVENT_NOT_OPEN");
    }
    if (winStatus === "DITUTUP" || winStatus === "SELESAI") {
      throw new ExtAttendanceError("Waktu presensi kegiatan telah ditutup berdasarkan waktu server.", 400, "EVENT_CLOSED");
    }

    return { employee, event, now };
  }

  private static async verifyActiveDeviceForUser(
    userId: string,
    deviceKeyId: string,
    requireDeviceBinding: boolean,
    ipAddress?: string,
    eventId?: string
  ) {
    const cleanKey = String(deviceKeyId || "").trim().toLowerCase();
    if (!cleanKey && !requireDeviceBinding) {
      return null;
    }
    if (!cleanKey) {
      throw new ExtAttendanceError(
        "Bukti kunci perangkat tidak ditemukan. Presensi wajib dilakukan dari MANDALOTIM App Android resmi.",
        403,
        "NATIVE_APP_REQUIRED"
      );
    }

    const [boundKey] = await db
      .select()
      .from(registeredDevices)
      .where(
        and(
          eq(registeredDevices.deviceKeyId, cleanKey),
          inArray(registeredDevices.status, ["active", "pending", "blocked"])
        )
      )
      .limit(1);

    if (!boundKey) {
      throw new ExtAttendanceError(
        "Perangkat ini belum terdaftar pada akun Anda. Daftarkan perangkat terlebih dahulu.",
        403,
        "DEVICE_NOT_REGISTERED"
      );
    }

    if (boundKey.userId !== userId) {
      await this.logSecurityEvent({
        userId,
        eventId: eventId || null,
        registeredDeviceId: boundKey.id,
        eventCode: "DEVICE_OWNER_MISMATCH",
        severity: "critical",
        outcome: "DITOLAK",
        details: { boundToUserId: boundKey.userId, maskedKey: maskDeviceKeyId(cleanKey) },
        ipAddress,
      });
      throw new ExtAttendanceError(
        "Perangkat ini telah terdaftar untuk akun lain. Presensi menggunakan akun ini tidak dapat dilakukan. Silakan hubungi administrator untuk proses pergantian perangkat.",
        403,
        "DEVICE_BOUND_TO_OTHER_USER"
      );
    }

    if (boundKey.status === "pending") {
      throw new ExtAttendanceError(
        "Perangkat Anda masih menunggu persetujuan Administrator untuk fitur Presensi Kegiatan Eksternal.",
        403,
        "DEVICE_PENDING_APPROVAL"
      );
    }

    if (boundKey.status === "blocked") {
      throw new ExtAttendanceError(
        "Perangkat Anda sedang diblokir oleh Administrator.",
        403,
        "DEVICE_BLOCKED"
      );
    }

    return boundKey;
  }

  static async requestAttendanceChallenge(
    authUser: { id: string; name: string; email: string },
    eventId: string,
    deviceKeyId?: string | null
  ) {
    const { employee } = await this.assertUserEligibleForEvent(authUser, eventId);
    const settings = await this.getSettings();

    const [already] = await db
      .select({ id: extAttendanceRecords.id })
      .from(extAttendanceRecords)
      .where(
        and(
          eq(extAttendanceRecords.eventId, eventId),
          eq(extAttendanceRecords.employeeId, employee.id),
          eq(extAttendanceRecords.status, "hadir")
        )
      )
      .limit(1);

    if (already) {
      throw new ExtAttendanceError("Anda sudah memiliki catatan presensi sah pada kegiatan ini.", 409, "ALREADY_CHECKED_IN");
    }

    if (settings.requireDeviceBinding && deviceKeyId) {
      await this.verifyActiveDeviceForUser(authUser.id, deviceKeyId, true, undefined, eventId);
    }

    return this.createChallenge(authUser.id, "attendance_check", eventId, deviceKeyId);
  }

  static async validateLocationPrecheck(
    authUser: { id: string; name: string; email: string },
    eventId: string,
    body: {
      challengeId: string;
      nonce: string;
      deviceKeyId: string;
      signature: string;
      lat: number;
      lng: number;
      accuracy: number;
      locationCapturedAtMs: number;
      isMock: boolean;
      emulatorSuspected?: boolean;
      rootSuspected?: boolean;
      devMockSettingEnabled?: boolean;
      integrityToken?: string;
    },
    ipAddress?: string
  ) {
    const { employee, event, now } = await this.assertUserEligibleForEvent(authUser, eventId);
    const settings = await this.getSettings();
    const device = await this.verifyActiveDeviceForUser(
      authUser.id,
      body.deviceKeyId,
      settings.requireDeviceBinding,
      ipAddress,
      eventId
    );

    const [challenge] = await db
      .select()
      .from(extAttendanceChallenges)
      .where(
        and(
          eq(extAttendanceChallenges.id, body.challengeId),
          eq(extAttendanceChallenges.nonce, body.nonce),
          eq(extAttendanceChallenges.userId, authUser.id),
          eq(extAttendanceChallenges.eventId, eventId),
          eq(extAttendanceChallenges.purpose, "attendance_check")
        )
      )
      .limit(1);

    if (!challenge || challenge.usedAt || challenge.expiresAt.getTime() < now.getTime()) {
      throw new ExtAttendanceError(
        "Challenge verifikasi lokasi telah kedaluwarsa atau sudah digunakan. Silakan periksa ulang lokasi.",
        409,
        "CHALLENGE_EXPIRED"
      );
    }

    const canonical = canonicalLocationCheckPayload({
      userId: authUser.id,
      eventId,
      challengeId: challenge.id,
      nonce: challenge.nonce,
      deviceKeyId: body.deviceKeyId.trim().toLowerCase(),
      lat: Number(body.lat),
      lng: Number(body.lng),
      accuracy: Number(body.accuracy),
      locationCapturedAtMs: Number(body.locationCapturedAtMs),
      isMock: Boolean(body.isMock),
    });

    if (device && !verifyEcdsaSha256Signature(device.publicKeyPem, canonical, body.signature)) {
      await this.logSecurityEvent({
        userId: authUser.id,
        employeeId: employee.id,
        eventId,
        registeredDeviceId: device.id,
        eventCode: "INVALID_LOCATION_SIGNATURE",
        severity: "high",
        outcome: "DITOLAK",
        ipAddress,
      });
      throw new ExtAttendanceError("Tanda tangan verifikasi perangkat gagal.", 403, "INVALID_DEVICE_SIGNATURE");
    }

    await db
      .update(extAttendanceChallenges)
      .set({ usedAt: now })
      .where(eq(extAttendanceChallenges.id, challenge.id));

    const expectedReqHash = computeIntegrityRequestHash(canonical);
    const integrityResult: IntegrityCheckResult =
      settings.playIntegrityPolicy === "lenient_staging" && !body.integrityToken
        ? {
            status: "verified",
            verdictLabel: "STAGING_LENIENT_PASS",
            packageMatches: true,
            requestHashMatches: true,
            deviceIntegrity: ["MEETS_BASIC_INTEGRITY"],
          }
        : await verifyPlayIntegrityOnServer({
            integrityToken: body.integrityToken,
            expectedRequestHash: expectedReqHash,
            policy: settings.playIntegrityPolicy,
          });

    const evalRes = evaluateAttendanceSecurityAndLocation({
      targetLat: event.snapshotLat,
      targetLng: event.snapshotLng,
      radiusMeters: event.snapshotRadiusMeters,
      maxAccuracyMeters: event.maxAccuracyOverride ?? settings.maxAccuracyMeters,
      maxLocationAgeSeconds: settings.maxLocationAgeSeconds,
      submittedLat: Number(body.lat),
      submittedLng: Number(body.lng),
      accuracyMeters: Number(body.accuracy),
      locationCapturedAtMs: Number(body.locationCapturedAtMs),
      serverNowMs: now.getTime(),
      isMockReported: Boolean(body.isMock),
      emulatorSuspected: Boolean(body.emulatorSuspected),
      rootSuspected: Boolean(body.rootSuspected),
      devMockSettingEnabled: Boolean(body.devMockSettingEnabled),
      mockPolicy: settings.mockLocationPolicy,
      integrityResult,
      playIntegrityPolicy: settings.playIntegrityPolicy,
    });

    await this.logSecurityEvent({
      userId: authUser.id,
      employeeId: employee.id,
      eventId,
      registeredDeviceId: device?.id || null,
      eventCode: evalRes.eventCode,
      severity: evalRes.accepted ? "info" : evalRes.outcome === "DITOLAK" ? "high" : "warning",
      outcome: evalRes.outcome,
      details: {
        stage: "precheck",
        distanceMeters: evalRes.distanceMeters,
        accuracy: body.accuracy,
        isMock: body.isMock,
        integrityVerdict: integrityResult.verdictLabel,
      },
      ipAddress,
    });

    if (!evalRes.accepted) {
      return {
        eligible: false,
        outcome: evalRes.outcome,
        code: evalRes.eventCode,
        message: evalRes.message,
        distanceMeters: evalRes.distanceMeters,
        accuracyMeters: Number(body.accuracy),
        integrityVerdict: integrityResult.verdictLabel,
        canSubmitManualRequest: settings.allowManualVerification,
      };
    }

    // Terbitkan single-use submit challenge (berlaku 180 detik untuk proses selfie & kirim)
    const submitNonce = crypto.randomBytes(32).toString("hex");
    const submitExpires = new Date(Date.now() + 180_000);
    const [submitChallenge] = await db
      .insert(extAttendanceChallenges)
      .values({
        nonce: submitNonce,
        userId: authUser.id,
        eventId,
        purpose: "attendance_check",
        deviceKeyId: body.deviceKeyId.trim().toLowerCase(),
        expiresAt: submitExpires,
      })
      .returning();

    return {
      eligible: true,
      outcome: evalRes.outcome,
      code: evalRes.eventCode,
      message: evalRes.message,
      distanceMeters: evalRes.distanceMeters,
      accuracyMeters: Number(body.accuracy),
      integrityVerdict: integrityResult.verdictLabel,
      submitChallenge: {
        challengeId: submitChallenge.id,
        nonce: submitChallenge.nonce,
        expiresAt: submitChallenge.expiresAt.toISOString(),
        serverNowIso: new Date().toISOString(),
      },
    };
  }

  static async submitAttendance(
    authUser: { id: string; name: string; email: string },
    eventId: string,
    payload: {
      challengeId: string;
      nonce: string;
      idempotencyKey: string;
      deviceKeyId: string;
      signature: string;
      lat: number;
      lng: number;
      accuracy: number;
      locationCapturedAtMs: number;
      isMock: boolean;
      emulatorSuspected?: boolean;
      rootSuspected?: boolean;
      devMockSettingEnabled?: boolean;
      integrityToken?: string;
      photoHash: string;
    },
    file: Express.Multer.File | undefined,
    ipAddress?: string
  ) {
    if (!file || !file.buffer || file.buffer.length === 0) {
      throw new ExtAttendanceError("Foto selfie langsung dari kamera depan wajib disertakan.", 400, "SELFIE_REQUIRED");
    }
    if (!payload.idempotencyKey || payload.idempotencyKey.length < 12) {
      throw new ExtAttendanceError("Idempotency key transaksi wajib disertakan.", 400, "INVALID_IDEMPOTENCY_KEY");
    }

    const actualPhotoHash = crypto.createHash("sha256").update(file.buffer).digest("hex").toLowerCase();
    if (String(payload.photoHash || "").toLowerCase() !== actualPhotoHash) {
      throw new ExtAttendanceError(
        "Integritas berkas foto selfie tidak cocok dengan tanda tangan kamera.",
        403,
        "PHOTO_HASH_MISMATCH"
      );
    }

    const { employee, event, now } = await this.assertUserEligibleForEvent(authUser, eventId);
    const settings = await this.getSettings();
    const device = await this.verifyActiveDeviceForUser(
      authUser.id,
      payload.deviceKeyId,
      settings.requireDeviceBinding,
      ipAddress,
      eventId
    );

    const canonical = canonicalAttendanceSubmitPayload({
      userId: authUser.id,
      eventId,
      challengeId: payload.challengeId,
      nonce: payload.nonce,
      idempotencyKey: payload.idempotencyKey,
      deviceKeyId: payload.deviceKeyId.trim().toLowerCase(),
      lat: Number(payload.lat),
      lng: Number(payload.lng),
      accuracy: Number(payload.accuracy),
      locationCapturedAtMs: Number(payload.locationCapturedAtMs),
      isMock: Boolean(payload.isMock),
      photoHash: actualPhotoHash,
    });

    if (device && !verifyEcdsaSha256Signature(device.publicKeyPem, canonical, payload.signature)) {
      await this.logSecurityEvent({
        userId: authUser.id,
        employeeId: employee.id,
        eventId,
        registeredDeviceId: device.id,
        eventCode: "INVALID_SUBMIT_SIGNATURE",
        severity: "critical",
        outcome: "DITOLAK",
        ipAddress,
      });
      throw new ExtAttendanceError("Tanda tangan payload presensi tidak valid.", 403, "INVALID_DEVICE_SIGNATURE");
    }

    // Verify Play Integrity outside DB transaction lock so network roundtrip does not hold PostgreSQL row lock
    const expectedReqHash = computeIntegrityRequestHash(canonical);
    const integrityResult: IntegrityCheckResult =
      settings.playIntegrityPolicy === "lenient_staging" && !payload.integrityToken
        ? {
            status: "verified",
            verdictLabel: "STAGING_LENIENT_PASS",
            packageMatches: true,
            requestHashMatches: true,
            deviceIntegrity: ["MEETS_BASIC_INTEGRITY"],
          }
        : await verifyPlayIntegrityOnServer({
            integrityToken: payload.integrityToken,
            expectedRequestHash: expectedReqHash,
            policy: settings.playIntegrityPolicy,
          });

    // Previous recent valid record for Impossible Travel detection
    const recentRecRows = await db
      .select({
        lat: extAttendanceRecords.submittedLat,
        lng: extAttendanceRecords.submittedLng,
        checkedInAt: extAttendanceRecords.checkedInAt,
      })
      .from(extAttendanceRecords)
      .where(
        and(
          eq(extAttendanceRecords.employeeId, employee.id),
          eq(extAttendanceRecords.status, "hadir"),
          eq(extAttendanceRecords.attendanceMode, "gps_native")
        )
      )
      .orderBy(desc(extAttendanceRecords.checkedInAt))
      .limit(1);

    const prevRec =
      recentRecRows[0] &&
      recentRecRows[0].lat !== null &&
      recentRecRows[0].lng !== null
        ? {
            lat: recentRecRows[0].lat,
            lng: recentRecRows[0].lng,
            checkedInAtMs: recentRecRows[0].checkedInAt.getTime(),
          }
        : null;

    const evalRes = evaluateAttendanceSecurityAndLocation({
      targetLat: event.snapshotLat,
      targetLng: event.snapshotLng,
      radiusMeters: event.snapshotRadiusMeters,
      maxAccuracyMeters: event.maxAccuracyOverride ?? settings.maxAccuracyMeters,
      maxLocationAgeSeconds: settings.maxLocationAgeSeconds,
      submittedLat: Number(payload.lat),
      submittedLng: Number(payload.lng),
      accuracyMeters: Number(payload.accuracy),
      locationCapturedAtMs: Number(payload.locationCapturedAtMs),
      serverNowMs: now.getTime(),
      isMockReported: Boolean(payload.isMock),
      emulatorSuspected: Boolean(payload.emulatorSuspected),
      rootSuspected: Boolean(payload.rootSuspected),
      devMockSettingEnabled: Boolean(payload.devMockSettingEnabled),
      mockPolicy: settings.mockLocationPolicy,
      integrityResult,
      playIntegrityPolicy: settings.playIntegrityPolicy,
      previousValidRecord: prevRec,
    });

    if (!evalRes.accepted) {
      await this.logSecurityEvent({
        userId: authUser.id,
        employeeId: employee.id,
        eventId,
        registeredDeviceId: device?.id || null,
        eventCode: evalRes.eventCode,
        severity: evalRes.outcome === "DITOLAK" ? "high" : "warning",
        outcome: evalRes.outcome,
        details: {
          stage: "submit_rejected",
          distanceMeters: evalRes.distanceMeters,
          accuracy: payload.accuracy,
          isMock: payload.isMock,
          integrityVerdict: integrityResult.verdictLabel,
          impossibleTravelSpeedKmh: evalRes.impossibleTravelSpeedKmh,
        },
        ipAddress,
      });

      if (evalRes.outcome === "DITOLAK" && (evalRes.eventCode === "MOCK_LOCATION_DETECTED" || evalRes.eventCode === "INTEGRITY_FAILED")) {
        // Rekam jejak penolakan keamanan (non-hadir) agar tampil pada tab Ditolak Pimpinan
        await db
          .insert(extAttendanceRecords)
          .values({
            eventId,
            employeeId: employee.id,
            userId: authUser.id,
            registeredDeviceId: device?.id || null,
            attendanceMode: "gps_native",
            status: "ditolak",
            idempotencyKey: payload.idempotencyKey,
            checkedInAt: now,
            submittedLat: Number(payload.lat),
            submittedLng: Number(payload.lng),
            gpsAccuracyMeters: Number(payload.accuracy),
            distanceMeters: evalRes.distanceMeters,
            locationCapturedAt: new Date(Number(payload.locationCapturedAtMs)),
            isMockReported: Boolean(payload.isMock),
            integrityVerdict: integrityResult.verdictLabel,
            integrityStatus: integrityResult.status,
            signatureVerified: Boolean(device),
            rejectionReason: evalRes.message,
            retainedUntil: new Date(now.getTime() + settings.photoRetentionDays * 86_400_000),
          })
          .onConflictDoNothing();
      }

      throw new ExtAttendanceError(evalRes.message, 422, evalRes.eventCode, {
        outcome: evalRes.outcome,
        distanceMeters: evalRes.distanceMeters,
        canSubmitManualRequest: settings.allowManualVerification,
      });
    }

    // Re-encode WebP terkompresi via Sharp (640px, Q65) untuk menghapus EXIF/polyglot & hemat disk
    const { buffer: sanitizedBuffer, mimeType: photoMimeType } = await compressAttendancePhotoToWebp(
      file.buffer,
      "gps_selfie"
    );

    const eventPhotoDir = path.join(getExtAttendancePrivateUploadDir(), eventId);
    if (!fs.existsSync(eventPhotoDir)) {
      fs.mkdirSync(eventPhotoDir, { recursive: true });
    }
    const photoFileName = `selfie_${crypto.randomUUID()}.webp`;
    const storedPath = path.join(eventPhotoDir, photoFileName);

    let committedRecord: any;
    try {
      committedRecord = await db.transaction(async (tx) => {
        // Advisory transaction lock guarantees concurrent dual-submit serializes cleanly
        await tx.execute(
          sql`SELECT pg_advisory_xact_lock(hashtext(${`${eventId}:${employee.id}`}))`
        );

        // Lock and consume challenge once
        const challengeRows = await tx.execute(sql`
          UPDATE ext_attendance_challenges
          SET used_at = NOW()
          WHERE id = ${payload.challengeId}
            AND nonce = ${payload.nonce}
            AND user_id = ${authUser.id}
            AND event_id = ${eventId}
            AND used_at IS NULL
            AND expires_at > NOW()
          RETURNING id
        `);
        const consumedRows = (challengeRows as any).rows || challengeRows;
        if (!consumedRows || consumedRows.length === 0) {
          throw new ExtAttendanceError(
            "Request presensi sudah digunakan atau challenge kedaluwarsa (Anti-Replay).",
            409,
            "REPLAY_OR_EXPIRED"
          );
        }

        // Check existing idempotency key
        const [dupIdem] = await tx
          .select({ id: extAttendanceRecords.id })
          .from(extAttendanceRecords)
          .where(eq(extAttendanceRecords.idempotencyKey, payload.idempotencyKey))
          .limit(1);
        if (dupIdem) {
          throw new ExtAttendanceError("Request presensi duplikat terdeteksi.", 409, "DUPLICATE_REQUEST");
        }

        // Lock and verify not already checked-in validly
        const existingValid = await tx.execute(sql`
          SELECT id FROM ext_attendance_records
          WHERE event_id = ${eventId} AND employee_id = ${employee.id} AND status = 'hadir'
          FOR UPDATE
        `);
        const existingRows = (existingValid as any).rows || existingValid;
        if (existingRows && existingRows.length > 0) {
          throw new ExtAttendanceError("Anda sudah tercatat hadir pada kegiatan ini.", 409, "ALREADY_CHECKED_IN");
        }

        // Write file inside private uploads dir only after passing DB locks & guards
        fs.writeFileSync(storedPath, sanitizedBuffer);

        const [photoRow] = await tx
          .insert(extAttendancePhotos)
          .values({
            eventId,
            employeeId: employee.id,
            userId: authUser.id,
            fileName: photoFileName,
            storedPath,
            sha256Hash: actualPhotoHash,
            mimeType: photoMimeType,
            fileSize: sanitizedBuffer.length,
            capturedSource: "camerax_front",
          })
          .returning();

        const retainedUntil = new Date(now.getTime() + settings.photoRetentionDays * 86_400_000);
        const [rec] = await tx
          .insert(extAttendanceRecords)
          .values({
            eventId,
            employeeId: employee.id,
            userId: authUser.id,
            registeredDeviceId: device?.id || null,
            attendanceMode: "gps_native",
            status: "hadir",
            idempotencyKey: payload.idempotencyKey,
            checkedInAt: now,
            submittedLat: Number(payload.lat),
            submittedLng: Number(payload.lng),
            gpsAccuracyMeters: Number(payload.accuracy),
            distanceMeters: evalRes.distanceMeters,
            locationCapturedAt: new Date(Number(payload.locationCapturedAtMs)),
            isMockReported: Boolean(payload.isMock),
            integrityVerdict: integrityResult.verdictLabel,
            integrityStatus: integrityResult.status,
            photoId: photoRow.id,
            signatureVerified: Boolean(device),
            retainedUntil,
          })
          .returning();

        if (device) {
          await tx
            .update(registeredDevices)
            .set({ lastUsedAt: now })
            .where(eq(registeredDevices.id, device.id));
        }

        return rec;
      });
    } catch (err) {
      if (fs.existsSync(storedPath)) {
        try {
          fs.unlinkSync(storedPath);
        } catch {
          // ignore cleanup failure
        }
      }
      throw err;
    }

    await this.logSecurityEvent({
      userId: authUser.id,
      employeeId: employee.id,
      eventId,
      registeredDeviceId: device?.id || null,
      eventCode: evalRes.eventCode,
      severity: "info",
      outcome: "DITERIMA",
      details: {
        distanceMeters: evalRes.distanceMeters,
        accuracy: payload.accuracy,
        integrityVerdict: integrityResult.verdictLabel,
      },
      ipAddress,
    });

    const wita = toWitaDateTimeStrings(now);
    // Fire-and-forget realtime toast & FCM notification (never blocks user checkin response)
    dispatchExternalAttendanceNotifications({
      eventId,
      recordId: committedRecord.id,
      actorUserId: authUser.id,
      actorName: employee.name || authUser.name,
      eventTitle: event.title,
      timeLabelWita: wita.shortTimeStr,
      notifType: "attendance_checkin",
      notifyRoles: settings.notifyRoles,
    }).catch(() => {});

    return {
      status: "DITERIMA" as const,
      message: `Presensi kegiatan "${event.title}" berhasil dicatat pada pukul ${wita.timeStr} WITA.`,
      record: committedRecord,
      checkedInWita: wita.timeStr,
    };
  }

  // ─── Manual Verification Flow (Technical Outages) ───────────────────────

  static async submitManualRequest(
    authUser: { id: string; name: string; email: string },
    eventId: string,
    body: {
      technicalIssueType: string;
      reason: string;
      reportedLat?: number;
      reportedLng?: number;
    },
    file?: Express.Multer.File,
    ipAddress?: string
  ) {
    const settings = await this.getSettings();
    if (!settings.allowManualVerification) {
      throw new ExtAttendanceError("Pengajuan verifikasi manual sedang dinonaktifkan oleh Admin.", 403);
    }

    const employee = await EmployeeService.resolveEmployeeForUser(
      authUser.id,
      authUser.name,
      authUser.email
    );
    if (!employee) {
      throw new ExtAttendanceError("Akun Anda belum terhubung dengan profil pegawai.", 403);
    }

    const [event] = await db
      .select()
      .from(extAttendanceEvents)
      .where(and(eq(extAttendanceEvents.id, eventId), isNull(extAttendanceEvents.deletedAt)))
      .limit(1);
    if (!event) throw new ExtAttendanceError("Kegiatan tidak ditemukan.", 404);

    if (!body.reason || body.reason.trim().length < 10) {
      throw new ExtAttendanceError("Jelaskan kendala teknis secara jelas (minimal 10 karakter).", 400);
    }

    const [alreadyValid] = await db
      .select({ id: extAttendanceRecords.id })
      .from(extAttendanceRecords)
      .where(
        and(
          eq(extAttendanceRecords.eventId, eventId),
          eq(extAttendanceRecords.employeeId, employee.id),
          eq(extAttendanceRecords.status, "hadir")
        )
      )
      .limit(1);
    if (alreadyValid) {
      throw new ExtAttendanceError("Anda sudah tercatat hadir pada kegiatan ini.", 409);
    }

    let evidencePhotoId: string | null = null;
    if (file?.buffer && file.buffer.length > 0) {
      const { buffer: sanitized, mimeType: evidenceMimeType } = await compressAttendancePhotoToWebp(
        file.buffer,
        "manual_evidence"
      );

      const evDir = path.join(getExtAttendancePrivateUploadDir(), eventId);
      if (!fs.existsSync(evDir)) fs.mkdirSync(evDir, { recursive: true });
      const fileName = `manual_${crypto.randomUUID()}.webp`;
      const storedPath = path.join(evDir, fileName);
      fs.writeFileSync(storedPath, sanitized);

      const sha = crypto.createHash("sha256").update(file.buffer).digest("hex");
      const [p] = await db
        .insert(extAttendancePhotos)
        .values({
          eventId,
          employeeId: employee.id,
          userId: authUser.id,
          fileName,
          storedPath,
          sha256Hash: sha,
          mimeType: evidenceMimeType,
          fileSize: sanitized.length,
          capturedSource: "manual_evidence",
        })
        .returning();
      evidencePhotoId = p.id;
    }

    const [created] = await db
      .insert(extAttendanceManualRequests)
      .values({
        eventId,
        employeeId: employee.id,
        userId: authUser.id,
        technicalIssueType: body.technicalIssueType || "gps_unavailable",
        reason: body.reason.trim(),
        evidencePhotoId,
        reportedLat: body.reportedLat !== undefined ? Number(body.reportedLat) : null,
        reportedLng: body.reportedLng !== undefined ? Number(body.reportedLng) : null,
        status: "pending",
      })
      .returning();

    await this.logSecurityEvent({
      userId: authUser.id,
      employeeId: employee.id,
      eventId,
      eventCode: "MANUAL_VERIFICATION_REQUESTED",
      severity: "info",
      outcome: "PERLU_PEMERIKSAAN",
      details: { issueType: created.technicalIssueType, reason: created.reason },
      ipAddress,
    });

    const wita = toWitaDateTimeStrings(new Date());
    dispatchExternalAttendanceNotifications({
      eventId,
      actorUserId: authUser.id,
      actorName: employee.name || authUser.name,
      eventTitle: event.title,
      timeLabelWita: wita.shortTimeStr,
      notifType: "manual_request",
      notifyRoles: settings.notifyRoles,
    }).catch(() => {});

    return created;
  }

  static async reviewManualRequest(
    reqId: string,
    reviewer: { id: string; name: string },
    decision: "approved" | "rejected",
    notes: string,
    ipAddress?: string
  ) {
    const settings = await this.getSettings();
    const now = new Date();

    const updated = await db.transaction(async (tx) => {
      const [reqRow] = await tx
        .select()
        .from(extAttendanceManualRequests)
        .where(eq(extAttendanceManualRequests.id, reqId))
        .limit(1);
      if (!reqRow) throw new ExtAttendanceError("Pengajuan verifikasi manual tidak ditemukan.", 404);
      if (reqRow.status !== "pending") {
        throw new ExtAttendanceError("Pengajuan ini sudah pernah diproses sebelumnya.", 409);
      }

      const [updatedReq] = await tx
        .update(extAttendanceManualRequests)
        .set({
          status: decision,
          reviewedBy: reviewer.id,
          reviewedAt: now,
          reviewNotes: notes?.trim() || null,
          updatedAt: now,
        })
        .where(eq(extAttendanceManualRequests.id, reqId))
        .returning();

      if (decision === "approved") {
        await tx.execute(
          sql`SELECT pg_advisory_xact_lock(hashtext(${`${reqRow.eventId}:${reqRow.employeeId}`}))`
        );
        const existingValid = await tx
          .select({ id: extAttendanceRecords.id })
          .from(extAttendanceRecords)
          .where(
            and(
              eq(extAttendanceRecords.eventId, reqRow.eventId),
              eq(extAttendanceRecords.employeeId, reqRow.employeeId),
              eq(extAttendanceRecords.status, "hadir")
            )
          )
          .limit(1);

        if (existingValid.length === 0) {
          await tx.insert(extAttendanceRecords).values({
            eventId: reqRow.eventId,
            employeeId: reqRow.employeeId,
            userId: reqRow.userId,
            attendanceMode: "manual_approved",
            status: "hadir",
            idempotencyKey: `manual_${reqRow.id}`,
            checkedInAt: reqRow.createdAt || now,
            submittedLat: reqRow.reportedLat,
            submittedLng: reqRow.reportedLng,
            integrityVerdict: "MANUAL_VERIFIED",
            integrityStatus: "unavailable_technical",
            photoId: reqRow.evidencePhotoId,
            manualRequestId: reqRow.id,
            signatureVerified: false,
            verifiedByUserId: reviewer.id,
            verifiedAt: now,
            verificationNotes: notes?.trim() || `Disetujui oleh ${reviewer.name}`,
            retainedUntil: new Date(now.getTime() + settings.photoRetentionDays * 86_400_000),
          });
        }
      }

      return updatedReq;
    });

    await logAuditEvent({
      userId: reviewer.id,
      action: decision === "approved" ? "EXT_ATTENDANCE_MANUAL_APPROVED" : "EXT_ATTENDANCE_MANUAL_REJECTED",
      targetType: "ext_attendance_manual_requests",
      targetId: reqId,
      details: JSON.stringify({ notes, eventId: updated.eventId }),
      ipAddress,
    });

    return updated;
  }

  // ─── Monitoring Dashboard Pimpinan & Admin ──────────────────────────────

  static async getMonitoringEventDetail(eventId: string) {
    const now = new Date();
    const [event] = await db
      .select()
      .from(extAttendanceEvents)
      .where(and(eq(extAttendanceEvents.id, eventId), isNull(extAttendanceEvents.deletedAt)))
      .limit(1);
    if (!event) throw new ExtAttendanceError("Kegiatan tidak ditemukan.", 404);

    const participantRows =
      event.targetMode === "all_active_staff"
        ? await db
            .select({
              employeeId: employees.id,
              name: employees.name,
              nip: employees.nip,
              position: employees.position,
              type: employees.type,
              userId: employees.userId,
            })
            .from(employees)
            .where(and(eq(employees.status, "active"), isNull(employees.deletedAt)))
        : await db
            .select({
              employeeId: employees.id,
              name: employees.name,
              nip: employees.nip,
              position: employees.position,
              type: employees.type,
              userId: employees.userId,
            })
            .from(extAttendanceParticipants)
            .innerJoin(employees, eq(extAttendanceParticipants.employeeId, employees.id))
            .where(eq(extAttendanceParticipants.eventId, eventId));

    const [records, manualReqs, secLogs] = await Promise.all([
      db
        .select({
          id: extAttendanceRecords.id,
          employeeId: extAttendanceRecords.employeeId,
          userId: extAttendanceRecords.userId,
          employeeName: employees.name,
          employeeNip: employees.nip,
          employeePosition: employees.position,
          employeeType: employees.type,
          attendanceMode: extAttendanceRecords.attendanceMode,
          status: extAttendanceRecords.status,
          checkedInAt: extAttendanceRecords.checkedInAt,
          submittedLat: extAttendanceRecords.submittedLat,
          submittedLng: extAttendanceRecords.submittedLng,
          gpsAccuracyMeters: extAttendanceRecords.gpsAccuracyMeters,
          distanceMeters: extAttendanceRecords.distanceMeters,
          isMockReported: extAttendanceRecords.isMockReported,
          integrityVerdict: extAttendanceRecords.integrityVerdict,
          integrityStatus: extAttendanceRecords.integrityStatus,
          photoId: extAttendanceRecords.photoId,
          signatureVerified: extAttendanceRecords.signatureVerified,
          verificationNotes: extAttendanceRecords.verificationNotes,
          rejectionReason: extAttendanceRecords.rejectionReason,
          deviceModel: registeredDevices.deviceModel,
          osVersion: registeredDevices.osVersion,
          deviceKeyId: registeredDevices.deviceKeyId,
        })
        .from(extAttendanceRecords)
        .innerJoin(employees, eq(extAttendanceRecords.employeeId, employees.id))
        .leftJoin(registeredDevices, eq(extAttendanceRecords.registeredDeviceId, registeredDevices.id))
        .where(eq(extAttendanceRecords.eventId, eventId))
        .orderBy(desc(extAttendanceRecords.checkedInAt)),
      db
        .select({
          id: extAttendanceManualRequests.id,
          employeeId: extAttendanceManualRequests.employeeId,
          employeeName: employees.name,
          employeeNip: employees.nip,
          employeePosition: employees.position,
          technicalIssueType: extAttendanceManualRequests.technicalIssueType,
          reason: extAttendanceManualRequests.reason,
          evidencePhotoId: extAttendanceManualRequests.evidencePhotoId,
          reportedLat: extAttendanceManualRequests.reportedLat,
          reportedLng: extAttendanceManualRequests.reportedLng,
          status: extAttendanceManualRequests.status,
          reviewNotes: extAttendanceManualRequests.reviewNotes,
          createdAt: extAttendanceManualRequests.createdAt,
          reviewedAt: extAttendanceManualRequests.reviewedAt,
        })
        .from(extAttendanceManualRequests)
        .innerJoin(employees, eq(extAttendanceManualRequests.employeeId, employees.id))
        .where(eq(extAttendanceManualRequests.eventId, eventId))
        .orderBy(desc(extAttendanceManualRequests.createdAt)),
      db
        .select({
          id: attendanceSecurityLogs.id,
          userId: attendanceSecurityLogs.userId,
          employeeName: employees.name,
          eventCode: attendanceSecurityLogs.eventCode,
          severity: attendanceSecurityLogs.severity,
          outcome: attendanceSecurityLogs.outcome,
          details: attendanceSecurityLogs.details,
          createdAt: attendanceSecurityLogs.createdAt,
        })
        .from(attendanceSecurityLogs)
        .leftJoin(employees, eq(attendanceSecurityLogs.employeeId, employees.id))
        .where(eq(attendanceSecurityLogs.eventId, eventId))
        .orderBy(desc(attendanceSecurityLogs.createdAt))
        .limit(100),
    ]);

    const presentList = records
      .filter((r) => r.status === "hadir")
      .map((r) => ({
        ...r,
        maskedDeviceKey: maskDeviceKeyId(r.deviceKeyId),
        checkedInTimeWita: toWitaDateTimeStrings(r.checkedInAt).timeStr,
      }));
    const presentEmpIds = new Set(presentList.map((r) => r.employeeId));
    const absentList = participantRows
      .filter((p) => !presentEmpIds.has(p.employeeId))
      .sort((a, b) => a.name.localeCompare(b.name));
    const rejectedList = records
      .filter((r) => r.status === "ditolak")
      .map((r) => ({
        ...r,
        maskedDeviceKey: maskDeviceKeyId(r.deviceKeyId),
        checkedInTimeWita: toWitaDateTimeStrings(r.checkedInAt).timeStr,
      }));

    const totalParticipants = participantRows.length;
    const presentCount = presentList.length;
    const percentage = totalParticipants > 0 ? Number(((presentCount / totalParticipants) * 100).toFixed(1)) : 0;

    return {
      serverNowIso: now.toISOString(),
      event: {
        ...event,
        windowStatus: computeEventWindowStatus(event.checkinOpenAt, event.checkinCloseAt, event.status, now),
      },
      summary: {
        totalParticipants,
        presentCount,
        presentGpsCount: presentList.filter((r) => r.attendanceMode === "gps_native").length,
        presentManualCount: presentList.filter((r) => r.attendanceMode === "manual_approved").length,
        absentCount: absentList.length,
        rejectedCount: rejectedList.length + secLogs.filter((l) => l.outcome === "DITOLAK").length,
        pendingManualCount: manualReqs.filter((m) => m.status === "pending").length,
        attendancePercentage: percentage,
      },
      presentList,
      absentList,
      rejectedList,
      manualQueue: manualReqs,
      securityLogs: secLogs,
    };
  }

  // ─── Protected Photo Access (RBAC + Audit Log) ──────────────────────────

  static async getProtectedPhoto(
    photoId: string,
    viewer: { id: string; role: string },
    ipAddress?: string
  ) {
    const [photo] = await db
      .select()
      .from(extAttendancePhotos)
      .where(eq(extAttendancePhotos.id, photoId))
      .limit(1);
    if (!photo || photo.purgedAt) {
      throw new ExtAttendanceError("Foto bukti presensi tidak ditemukan atau sudah melewati masa retensi.", 404);
    }

    const isSupervisor = EXT_ATTENDANCE_SUPERVISOR_ROLES.includes(viewer.role);
    const isOwner = photo.userId === viewer.id;
    if (!isSupervisor && !isOwner) {
      throw new ExtAttendanceError("Anda tidak berhak mengakses foto presensi pegawai lain.", 403, "FORBIDDEN_PHOTO");
    }

    const allowedBase = path.resolve(getExtAttendancePrivateUploadDir());
    const resolvedFile = path.resolve(photo.storedPath);
    if (!resolvedFile.startsWith(allowedBase + path.sep) && resolvedFile !== allowedBase) {
      throw new ExtAttendanceError("Lokasi berkas tidak valid.", 400);
    }
    if (!fs.existsSync(resolvedFile)) {
      throw new ExtAttendanceError("Berkas foto tidak tersedia di penyimpanan server.", 404);
    }

    if (isSupervisor && !isOwner) {
      await this.logSecurityEvent({
        userId: viewer.id,
        employeeId: photo.employeeId,
        eventId: photo.eventId,
        eventCode: "SENSITIVE_PHOTO_VIEW",
        severity: "info",
        outcome: "DITERIMA",
        details: { photoId: photo.id, viewerRole: viewer.role },
        ipAddress,
      });
    }

    return {
      filePath: resolvedFile,
      mimeType: photo.mimeType || "image/jpeg",
    };
  }

  // ─── Official PDF Attendance List ───────────────────────────────────────

  static async buildEventReportPdf(
    eventId: string,
    options: { includePhotoAnnex?: boolean; statusFilter?: string } = {}
  ) {
    const detail = await this.getMonitoringEventDetail(eventId);
    const [siteRows, cardRows, eofficeRows] = await Promise.all([
      db.select().from(siteSettings),
      db.select().from(cardSettings).limit(1),
      db.select().from(eofficeSettings).limit(1),
    ]);

    const sMap: Record<string, string> = {};
    for (const row of siteRows) {
      sMap[row.key] = row.value || "";
    }
    const cCfg = cardRows[0];
    const eCfg = eofficeRows[0];

    const schoolName = eCfg?.namaMadrasahResmi || sMap["school_name"] || "MADRASAH ALIYAH NEGERI 2 LOMBOK TIMUR";
    const schoolAddress = eCfg?.alamatKop || sMap["school_address"] || sMap["address"] || "Jl. Desa Beririjarak Kec. Wanasaba, Lombok Timur";
    const schoolPhone = eCfg?.teleponKop || sMap["school_phone"] || sMap["phone"] || "(0376) 21xxx";
    const schoolWebsite = eCfg?.websiteKop || sMap["website"] || "mandualotim.sch.id";
    const kankemenagLine =
      eCfg?.barisKankemenag || "KANTOR KEMENTERIAN AGAMA KABUPATEN LOMBOK TIMUR";

    const headmasterName =
      stripAcademicTitles(sMap["principal_name"] || sMap["headmaster_name"] || "") ||
      "Kepala MAN 2 Lombok Timur";
    const headmasterNip = eCfg?.nipKamad || sMap["principal_nip"] || sMap["headmaster_nip"] || "-";
    const kemenagLogoDataUrl = loadLocalImageAsDataUrl(sMap["kemenag_logo_url"] || cCfg?.kemenagLogoUrl);

    const presentMap = new Map(detail.presentList.map((r) => [r.employeeId, r]));
    const combinedParticipants = [
      ...detail.presentList.map((r) => ({
        employeeId: r.employeeId,
        name: r.employeeName,
        nip: r.employeeNip,
        position: r.employeePosition || r.employeeType || "-",
        present: r,
      })),
      ...detail.absentList.map((a) => ({
        employeeId: a.employeeId,
        name: a.name,
        nip: a.nip,
        position: a.position || a.type || "-",
        present: null as any,
      })),
    ];

    const filtered = combinedParticipants.filter((row) => {
      if (options.statusFilter === "hadir") return Boolean(row.present);
      if (options.statusFilter === "belum") return !row.present;
      return true;
    });

    const rowsForPdf = filtered.map((r, i) => ({
      no: i + 1,
      name: r.name,
      nip: r.nip || "-",
      position: r.position,
      statusLabel: r.present ? "Hadir" : "Belum Presensi",
      attendanceMode: r.present ? r.present.attendanceMode : "absent",
      checkedInTimeWita: r.present ? `${r.present.checkedInTimeWita.slice(0, 5)} WITA` : "-",
      distanceMeters: r.present?.distanceMeters ?? null,
      photoDataUrl: null as string | null,
    }));

    if (options.includePhotoAnnex) {
      const photoIds = detail.presentList.map((p) => p.photoId).filter(Boolean) as string[];
      if (photoIds.length > 0) {
        const photos = await db
          .select()
          .from(extAttendancePhotos)
          .where(inArray(extAttendancePhotos.id, photoIds));
        const photoMap = new Map(photos.map((p) => [p.id, p]));
        detail.presentList.forEach((p, idx) => {
          const targetRow = rowsForPdf.find((_, rIdx) => filtered[rIdx]?.employeeId === p.employeeId);
          const photoRow = p.photoId ? photoMap.get(p.photoId) : null;
          if (targetRow && photoRow && !photoRow.purgedAt && fs.existsSync(photoRow.storedPath)) {
            const buf = fs.readFileSync(photoRow.storedPath);
            const resolvedMime = photoRow.mimeType || "image/jpeg";
            targetRow.photoDataUrl = `data:${resolvedMime};base64,${buf.toString("base64")}`;
          }
          void idx;
        });
      }
    }

    const pdfBuffer = await buildExternalAttendancePdfBuffer({
      schoolName,
      schoolAddress,
      schoolPhone,
      schoolWebsite,
      kankemenagLine,
      headmasterName,
      headmasterNip,
      kemenagLogoDataUrl,
      event: {
        title: detail.event.title,
        organizer: detail.event.organizer || schoolName,
        eventDate: detail.event.eventDate,
        startTime: detail.event.startTime,
        endTime: detail.event.endTime,
        locationName: detail.event.locationNameSnapshot,
        locationAddress: detail.event.locationAddressSnapshot || "-",
        radiusMeters: detail.event.snapshotRadiusMeters,
      },
      summary: {
        totalParticipants: detail.summary.totalParticipants,
        presentGpsCount: detail.summary.presentGpsCount,
        presentManualCount: detail.summary.presentManualCount,
        absentCount: detail.summary.absentCount,
      },
      rows: rowsForPdf,
      includePhotoAnnex: Boolean(options.includePhotoAnnex),
    });

    return {
      filename: buildExternalAttendancePdfFilename(detail.event.title, detail.event.eventDate),
      pdfBuffer,
    };
  }

  // ─── Notifications & FCM Token Registration ─────────────────────────────

  static async registerFcmToken(
    userId: string,
    body: { fcmToken: string; platform?: string; appVersion?: string }
  ) {
    const token = String(body.fcmToken || "").trim();
    if (!token || token.length < 20) {
      throw new ExtAttendanceError("Token FCM tidak valid.", 400);
    }

    const now = new Date();
    const [existing] = await db
      .select()
      .from(fcmDeviceTokens)
      .where(eq(fcmDeviceTokens.fcmToken, token))
      .limit(1);

    if (existing) {
      const [updated] = await db
        .update(fcmDeviceTokens)
        .set({
          userId,
          platform: body.platform || existing.platform,
          appVersion: body.appVersion || existing.appVersion,
          isActive: true,
          lastSeenAt: now,
        })
        .where(eq(fcmDeviceTokens.id, existing.id))
        .returning();
      return updated;
    }

    const [created] = await db
      .insert(fcmDeviceTokens)
      .values({
        userId,
        fcmToken: token,
        platform: body.platform || "android",
        appVersion: body.appVersion || null,
        isActive: true,
        lastSeenAt: now,
      })
      .returning();
    return created;
  }

  static async listRecentNotifications() {
    return db
      .select()
      .from(extAttendanceNotifications)
      .orderBy(desc(extAttendanceNotifications.createdAt))
      .limit(30);
  }

  // ─── Scheduled & On-Demand Participant Attendance Reminders ───────────────

  private static reminderTickRunning = false;

  static async getActiveRemindersForUser(authUser: {
    id: string;
    name: string;
    email: string;
    role: string;
  }) {
    const now = new Date();
    const settings = await this.getSettings();
    if (!settings.enableOpeningReminder && !settings.enableClosingReminder) {
      return { serverNowIso: now.toISOString(), reminders: [] };
    }

    const employee = await EmployeeService.resolveEmployeeForUser(
      authUser.id,
      authUser.name,
      authUser.email
    );
    if (!employee || employee.status !== "active" || employee.deletedAt) {
      return { serverNowIso: now.toISOString(), reminders: [] };
    }

    const openEvents = await db
      .select()
      .from(extAttendanceEvents)
      .where(
        and(
          isNull(extAttendanceEvents.deletedAt),
          notInArray(extAttendanceEvents.status, ["draft", "cancelled", "archived", "closed"]),
          lte(extAttendanceEvents.checkinOpenAt, now),
          gt(extAttendanceEvents.checkinCloseAt, now)
        )
      )
      .orderBy(extAttendanceEvents.checkinCloseAt);

    if (openEvents.length === 0) {
      return { serverNowIso: now.toISOString(), reminders: [] };
    }

    const eventIds = openEvents.map((e) => e.id);
    const [myParticipantRows, myRecords, myManuals] = await Promise.all([
      db
        .select({ eventId: extAttendanceParticipants.eventId })
        .from(extAttendanceParticipants)
        .where(
          and(
            eq(extAttendanceParticipants.employeeId, employee.id),
            inArray(extAttendanceParticipants.eventId, eventIds)
          )
        ),
      db
        .select({ eventId: extAttendanceRecords.eventId, status: extAttendanceRecords.status })
        .from(extAttendanceRecords)
        .where(
          and(
            eq(extAttendanceRecords.employeeId, employee.id),
            inArray(extAttendanceRecords.eventId, eventIds)
          )
        ),
      db
        .select({ eventId: extAttendanceManualRequests.eventId, status: extAttendanceManualRequests.status })
        .from(extAttendanceManualRequests)
        .where(
          and(
            eq(extAttendanceManualRequests.employeeId, employee.id),
            inArray(extAttendanceManualRequests.eventId, eventIds)
          )
        ),
    ]);

    const participantEventSet = new Set(myParticipantRows.map((p) => p.eventId));
    const reminders = [];

    for (const ev of openEvents) {
      const isEligible = ev.targetMode === "all_active_staff" || participantEventSet.has(ev.id);
      if (!isEligible) continue;

      const hasConfirmedAttendance = myRecords.some(
        (r) => r.eventId === ev.id && r.status === "hadir"
      );
      const hasPendingManualRequest = myManuals.some(
        (m) => m.eventId === ev.id && m.status === "pending"
      );

      const phase = evaluateParticipantReminderPhase({
        eventStatus: ev.status,
        checkinOpenAt: ev.checkinOpenAt,
        checkinCloseAt: ev.checkinCloseAt,
        now,
        enableOpeningReminder: Boolean(settings.enableOpeningReminder),
        enableClosingReminder: Boolean(settings.enableClosingReminder),
        closingReminderMinutes: Number(settings.closingReminderMinutes || 15),
        hasConfirmedAttendance,
        hasPendingManualRequest,
      });

      if (!phase) continue;

      const remainingMinutes = Math.max(
        1,
        Math.ceil((ev.checkinCloseAt.getTime() - now.getTime()) / 60_000)
      );

      reminders.push({
        eventId: ev.id,
        title: ev.title,
        organizer: ev.organizer,
        eventType: ev.eventType,
        eventDate: ev.eventDate,
        startTime: ev.startTime,
        endTime: ev.endTime,
        locationName: ev.locationNameSnapshot,
        locationAddress: ev.locationAddressSnapshot,
        checkinOpenAt: ev.checkinOpenAt.toISOString(),
        checkinCloseAt: ev.checkinCloseAt.toISOString(),
        openHmWita: toWitaDateTimeStrings(ev.checkinOpenAt).shortTimeStr,
        closeHmWita: toWitaDateTimeStrings(ev.checkinCloseAt).shortTimeStr,
        phase,
        remainingMinutes,
        closingReminderMinutes: Number(settings.closingReminderMinutes || 15),
      });
    }

    reminders.sort((a, b) => {
      if (a.phase !== b.phase) {
        return a.phase === "closing_soon" ? -1 : 1;
      }
      return new Date(a.checkinCloseAt).getTime() - new Date(b.checkinCloseAt).getTime();
    });

    return {
      serverNowIso: now.toISOString(),
      reminders,
    };
  }

  static async runScheduledReminderTick(): Promise<{ eventsChecked: number; dispatchedCount: number }> {
    if (this.reminderTickRunning) {
      return { eventsChecked: 0, dispatchedCount: 0 };
    }
    this.reminderTickRunning = true;

    let dispatchedCount = 0;
    let eventsChecked = 0;

    try {
      const now = new Date();
      const settings = await this.getSettings();
      if (!settings.enableOpeningReminder && !settings.enableClosingReminder) {
        return { eventsChecked: 0, dispatchedCount: 0 };
      }

      const openEvents = await db
        .select()
        .from(extAttendanceEvents)
        .where(
          and(
            isNull(extAttendanceEvents.deletedAt),
            notInArray(extAttendanceEvents.status, ["draft", "cancelled", "archived", "closed"]),
            lte(extAttendanceEvents.checkinOpenAt, now),
            gt(extAttendanceEvents.checkinCloseAt, now)
          )
        );

      if (openEvents.length === 0) {
        return { eventsChecked: 0, dispatchedCount: 0 };
      }

      const activeEmployees = await db
        .select({ id: employees.id, userId: employees.userId })
        .from(employees)
        .where(and(eq(employees.status, "active"), isNull(employees.deletedAt)));

      const activeEmpUserMap = new Map<string, string>();
      for (const emp of activeEmployees) {
        if (emp.userId) activeEmpUserMap.set(emp.id, emp.userId);
      }

      for (const ev of openEvents) {
        eventsChecked++;
        const phase = evaluateParticipantReminderPhase({
          eventStatus: ev.status,
          checkinOpenAt: ev.checkinOpenAt,
          checkinCloseAt: ev.checkinCloseAt,
          now,
          enableOpeningReminder: Boolean(settings.enableOpeningReminder),
          enableClosingReminder: Boolean(settings.enableClosingReminder),
          closingReminderMinutes: Number(settings.closingReminderMinutes || 15),
          hasConfirmedAttendance: false,
          hasPendingManualRequest: false,
        });

        if (!phase) continue;

        let candidateEmpIds: string[];
        if (ev.targetMode === "all_active_staff") {
          candidateEmpIds = Array.from(activeEmpUserMap.keys());
        } else {
          const partRows = await db
            .select({ employeeId: extAttendanceParticipants.employeeId })
            .from(extAttendanceParticipants)
            .where(eq(extAttendanceParticipants.eventId, ev.id));
          candidateEmpIds = partRows
            .map((p) => p.employeeId)
            .filter((empId) => activeEmpUserMap.has(empId));
        }

        if (candidateEmpIds.length === 0) continue;

        const [hadirRows, manualPendingRows] = await Promise.all([
          db
            .select({ employeeId: extAttendanceRecords.employeeId })
            .from(extAttendanceRecords)
            .where(
              and(
                eq(extAttendanceRecords.eventId, ev.id),
                eq(extAttendanceRecords.status, "hadir")
              )
            ),
          db
            .select({ employeeId: extAttendanceManualRequests.employeeId })
            .from(extAttendanceManualRequests)
            .where(
              and(
                eq(extAttendanceManualRequests.eventId, ev.id),
                eq(extAttendanceManualRequests.status, "pending")
              )
            ),
        ]);

        const excludedEmpSet = new Set<string>([
          ...hadirRows.map((r) => r.employeeId),
          ...manualPendingRows.map((m) => m.employeeId),
        ]);

        const targetUserIds = Array.from(
          new Set(
            candidateEmpIds
              .filter((empId) => !excludedEmpSet.has(empId))
              .map((empId) => activeEmpUserMap.get(empId)!)
              .filter(Boolean)
          )
        );

        if (targetUserIds.length === 0) continue;

        const insertedRows = await db
          .insert(extAttendanceReminderDispatches)
          .values(
            targetUserIds.map((uid) => ({
              eventId: ev.id,
              userId: uid,
              phase,
              sentVia: "fcm_sse",
            }))
          )
          .onConflictDoNothing({
            target: [
              extAttendanceReminderDispatches.eventId,
              extAttendanceReminderDispatches.userId,
              extAttendanceReminderDispatches.phase,
            ],
          })
          .returning({ userId: extAttendanceReminderDispatches.userId });

        const newlyDispatchedUserIds = insertedRows.map((r) => r.userId);
        if (newlyDispatchedUserIds.length === 0) continue;

        dispatchedCount += newlyDispatchedUserIds.length;
        const openHmWita = toWitaDateTimeStrings(ev.checkinOpenAt).shortTimeStr;
        const closeHmWita = toWitaDateTimeStrings(ev.checkinCloseAt).shortTimeStr;
        const remainingMinutes = Math.max(
          1,
          Math.ceil((ev.checkinCloseAt.getTime() - now.getTime()) / 60_000)
        );

        broadcastReminderSseNotification(newlyDispatchedUserIds, {
          eventId: ev.id,
          title: ev.title,
          organizer: ev.organizer,
          eventType: ev.eventType,
          eventDate: ev.eventDate,
          startTime: ev.startTime,
          endTime: ev.endTime,
          locationName: ev.locationNameSnapshot,
          locationAddress: ev.locationAddressSnapshot,
          checkinOpenAt: ev.checkinOpenAt.toISOString(),
          checkinCloseAt: ev.checkinCloseAt.toISOString(),
          openHmWita,
          closeHmWita,
          phase,
          remainingMinutes,
          closingReminderMinutes: Number(settings.closingReminderMinutes || 15),
          serverNowIso: now.toISOString(),
        });

        await dispatchParticipantReminderFcm({
          userIds: newlyDispatchedUserIds,
          eventId: ev.id,
          eventTitle: ev.title,
          locationName: ev.locationNameSnapshot,
          openHmWita,
          closeHmWita,
          phase,
          remainingMinutes,
        });
      }
    } catch (err) {
      logger.warn({ err }, "[ExternalAttendance] Reminder tick error");
    } finally {
      this.reminderTickRunning = false;
    }

    return { eventsChecked, dispatchedCount };
  }

  // ─── Photo Archive Management, WebP Optimization & Storage Analytics ─────────

  private static async purgePhotoRowsAndFiles(photoIds: string[]): Promise<{
    deletedPhotos: number;
    deletedFiles: number;
    freedBytes: number;
  }> {
    const uniqueIds = Array.from(new Set(photoIds.filter(Boolean)));
    if (uniqueIds.length === 0) {
      return { deletedPhotos: 0, deletedFiles: 0, freedBytes: 0 };
    }

    const uploadRoot = getExtAttendancePrivateUploadDir();
    const rows = await db
      .select({
        id: extAttendancePhotos.id,
        storedPath: extAttendancePhotos.storedPath,
        purgedAt: extAttendancePhotos.purgedAt,
      })
      .from(extAttendancePhotos)
      .where(inArray(extAttendancePhotos.id, uniqueIds));

    const activeRows = rows.filter((r) => !r.purgedAt);
    const activeIds = activeRows.map((r) => r.id);
    if (activeIds.length === 0) {
      return { deletedPhotos: 0, deletedFiles: 0, freedBytes: 0 };
    }

    const now = new Date();
    await db.transaction(async (tx) => {
      await tx
        .update(extAttendanceRecords)
        .set({ photoId: null, updatedAt: now })
        .where(inArray(extAttendanceRecords.photoId, activeIds));

      await tx
        .update(extAttendanceManualRequests)
        .set({ evidencePhotoId: null, updatedAt: now })
        .where(inArray(extAttendanceManualRequests.evidencePhotoId, activeIds));

      await tx
        .update(extAttendancePhotos)
        .set({ purgedAt: now, fileSize: 0 })
        .where(inArray(extAttendancePhotos.id, activeIds));
    });

    let deletedFiles = 0;
    let freedBytes = 0;
    const touchedDirs = new Set<string>();

    for (const row of activeRows) {
      if (row.storedPath) {
        touchedDirs.add(path.dirname(row.storedPath));
        const res = safeUnlinkPhotoFile(uploadRoot, row.storedPath);
        if (res.removed) {
          deletedFiles += 1;
          freedBytes += res.freedBytes;
        }
      }
    }

    for (const dir of touchedDirs) {
      removeDirIfEmpty(uploadRoot, dir);
    }

    return {
      deletedPhotos: activeIds.length,
      deletedFiles,
      freedBytes,
    };
  }

  static async getPhotoStorageStats() {
    const uploadRoot = getExtAttendancePrivateUploadDir();
    const scan = scanUploadDirectory(uploadRoot);

    const activePhotoRows = await db
      .select({
        id: extAttendancePhotos.id,
        eventId: extAttendancePhotos.eventId,
        fileName: extAttendancePhotos.fileName,
        storedPath: extAttendancePhotos.storedPath,
        mimeType: extAttendancePhotos.mimeType,
        fileSize: extAttendancePhotos.fileSize,
        eventTitle: extAttendanceEvents.title,
        eventDate: extAttendanceEvents.eventDate,
        eventStatus: extAttendanceEvents.status,
      })
      .from(extAttendancePhotos)
      .leftJoin(extAttendanceEvents, eq(extAttendancePhotos.eventId, extAttendanceEvents.id))
      .where(isNull(extAttendancePhotos.purgedAt));

    const activeResolvedPaths = new Set<string>();
    const diskSizeMap = new Map<string, number>();
    for (const f of scan.files) {
      diskSizeMap.set(path.resolve(f.fullPath), f.size);
    }

    let activeFileCount = 0;
    let activeTotalBytes = 0;
    let legacyFileCount = 0;
    let legacyBytes = 0;

    const byEvent = new Map<
      string,
      {
        eventId: string;
        title: string;
        eventDate: string;
        status: string;
        photoCount: number;
        totalBytes: number;
        legacyCount: number;
      }
    >();

    for (const row of activePhotoRows) {
      const resolved = path.resolve(row.storedPath);
      activeResolvedPaths.add(resolved);
      const diskSize = diskSizeMap.get(resolved) ?? Number(row.fileSize || 0);
      const isWebp =
        row.mimeType === "image/webp" && row.fileName.toLowerCase().endsWith(".webp");

      activeFileCount += 1;
      activeTotalBytes += diskSize;
      if (!isWebp) {
        legacyFileCount += 1;
        legacyBytes += diskSize;
      }

      const existing = byEvent.get(row.eventId) || {
        eventId: row.eventId,
        title: row.eventTitle || "Kegiatan Tanpa Judul",
        eventDate: row.eventDate || "-",
        status: row.eventStatus || "archived",
        photoCount: 0,
        totalBytes: 0,
        legacyCount: 0,
      };
      existing.photoCount += 1;
      existing.totalBytes += diskSize;
      if (!isWebp) existing.legacyCount += 1;
      byEvent.set(row.eventId, existing);
    }

    let orphanFileCount = 0;
    let orphanBytes = 0;
    for (const f of scan.files) {
      if (!activeResolvedPaths.has(path.resolve(f.fullPath))) {
        orphanFileCount += 1;
        orphanBytes += f.size;
      }
    }

    const events = Array.from(byEvent.values()).sort((a, b) => {
      if (b.totalBytes !== a.totalBytes) return b.totalBytes - a.totalBytes;
      return b.eventDate.localeCompare(a.eventDate);
    });

    return {
      activeFileCount,
      totalFilesOnDisk: scan.totalFiles,
      totalBytes: scan.totalBytes,
      activeTotalBytes,
      avgBytesPerFile: activeFileCount > 0 ? Math.round(activeTotalBytes / activeFileCount) : 0,
      legacyFileCount,
      legacyBytes,
      orphanFileCount,
      orphanBytes,
      events,
    };
  }

  static async optimizeLegacyPhotos(adminUserId: string, ipAddress?: string) {
    const uploadRoot = getExtAttendancePrivateUploadDir();
    const activeRows = await db
      .select({
        id: extAttendancePhotos.id,
        eventId: extAttendancePhotos.eventId,
        fileName: extAttendancePhotos.fileName,
        storedPath: extAttendancePhotos.storedPath,
        mimeType: extAttendancePhotos.mimeType,
        fileSize: extAttendancePhotos.fileSize,
        capturedSource: extAttendancePhotos.capturedSource,
      })
      .from(extAttendancePhotos)
      .where(isNull(extAttendancePhotos.purgedAt));

    const candidates = activeRows.filter(
      (r) => r.mimeType !== "image/webp" || !r.fileName.toLowerCase().endsWith(".webp")
    );

    let convertedCount = 0;
    let skippedCount = 0;
    let beforeBytes = 0;
    let afterBytes = 0;

    for (const row of candidates) {
      try {
        if (
          !row.storedPath ||
          !isInsideUploadRoot(uploadRoot, row.storedPath) ||
          !fs.existsSync(row.storedPath)
        ) {
          skippedCount += 1;
          continue;
        }
        const origBuf = fs.readFileSync(row.storedPath);
        beforeBytes += origBuf.length;

        const kind =
          row.capturedSource === "manual_evidence" ? "manual_evidence" : "gps_selfie";
        const compressed = await compressAttendancePhotoToWebp(origBuf, kind);

        const baseName = path.basename(row.fileName, path.extname(row.fileName)) || row.id;
        const newFileName = `${baseName}.webp`;
        const newStoredPath = path.join(path.dirname(row.storedPath), newFileName);

        fs.writeFileSync(newStoredPath, compressed.buffer);
        await db
          .update(extAttendancePhotos)
          .set({
            fileName: newFileName,
            storedPath: newStoredPath,
            mimeType: compressed.mimeType,
            fileSize: compressed.buffer.length,
          })
          .where(eq(extAttendancePhotos.id, row.id));

        if (path.resolve(newStoredPath) !== path.resolve(row.storedPath)) {
          safeUnlinkPhotoFile(uploadRoot, row.storedPath);
        }

        convertedCount += 1;
        afterBytes += compressed.buffer.length;
      } catch (err) {
        logger.warn({ err, photoId: row.id }, "[ext-attendance] Failed optimizing legacy photo");
        skippedCount += 1;
      }
    }

    const savedBytes = Math.max(0, beforeBytes - afterBytes);
    if (convertedCount > 0) {
      await logAuditEvent({
        userId: adminUserId,
        action: "EXT_ATTENDANCE_PHOTOS_OPTIMIZED",
        targetType: "ext_attendance_photos",
        targetId: "batch-webp",
        details: JSON.stringify({
          candidates: candidates.length,
          convertedCount,
          skippedCount,
          beforeBytes,
          afterBytes,
          savedBytes,
        }),
        ipAddress,
      });
    }

    return {
      ok: true,
      candidates: candidates.length,
      convertedCount,
      skippedCount,
      beforeBytes,
      afterBytes,
      savedBytes,
    };
  }

  static async purgeEventPhotos(eventId: string, adminUserId: string, ipAddress?: string) {
    const [ev] = await db
      .select({ id: extAttendanceEvents.id, title: extAttendanceEvents.title })
      .from(extAttendanceEvents)
      .where(eq(extAttendanceEvents.id, eventId))
      .limit(1);

    if (!ev) {
      throw new ExtAttendanceError("Kegiatan eksternal tidak ditemukan.", 404);
    }

    const photoRows = await db
      .select({ id: extAttendancePhotos.id })
      .from(extAttendancePhotos)
      .where(
        and(eq(extAttendancePhotos.eventId, eventId), isNull(extAttendancePhotos.purgedAt))
      );

    const purgeRes = await this.purgePhotoRowsAndFiles(photoRows.map((p) => p.id));
    const dirCleanup = removeEventUploadDirRecursive(getExtAttendancePrivateUploadDir(), eventId);

    const deletedFiles = purgeRes.deletedFiles + dirCleanup.removedFiles;
    const freedBytes = purgeRes.freedBytes + dirCleanup.freedBytes;

    await logAuditEvent({
      userId: adminUserId,
      action: "EXT_ATTENDANCE_EVENT_PHOTOS_PURGED",
      targetType: "ext_attendance_events",
      targetId: eventId,
      details: JSON.stringify({
        eventTitle: ev.title,
        deletedPhotos: purgeRes.deletedPhotos,
        deletedFiles,
        freedBytes,
      }),
      ipAddress,
    });

    return {
      ok: true,
      eventId,
      eventTitle: ev.title,
      deletedPhotos: purgeRes.deletedPhotos,
      deletedFiles,
      freedBytes,
    };
  }

  static async purgeSinglePhoto(photoId: string, adminUserId: string, ipAddress?: string) {
    const [photoRow] = await db
      .select({
        id: extAttendancePhotos.id,
        eventId: extAttendancePhotos.eventId,
        fileName: extAttendancePhotos.fileName,
        storedPath: extAttendancePhotos.storedPath,
        purgedAt: extAttendancePhotos.purgedAt,
      })
      .from(extAttendancePhotos)
      .where(eq(extAttendancePhotos.id, photoId))
      .limit(1);

    if (!photoRow) {
      throw new ExtAttendanceError("Arsip foto tidak ditemukan.", 404);
    }

    if (photoRow.purgedAt) {
      const uploadRoot = getExtAttendancePrivateUploadDir();
      const extra = safeUnlinkPhotoFile(uploadRoot, photoRow.storedPath);
      return {
        ok: true,
        alreadyPurged: true,
        photoId,
        eventId: photoRow.eventId,
        deletedPhotos: 0,
        deletedFiles: extra.removed ? 1 : 0,
        freedBytes: extra.freedBytes,
      };
    }

    const res = await this.purgePhotoRowsAndFiles([photoId]);
    const [ev] = await db
      .select({ title: extAttendanceEvents.title })
      .from(extAttendanceEvents)
      .where(eq(extAttendanceEvents.id, photoRow.eventId))
      .limit(1);

    await logAuditEvent({
      userId: adminUserId,
      action: "EXT_ATTENDANCE_PHOTO_PURGED",
      targetType: "ext_attendance_photos",
      targetId: photoId,
      details: JSON.stringify({
        eventId: photoRow.eventId,
        eventTitle: ev?.title || "-",
        fileName: photoRow.fileName,
        freedBytes: res.freedBytes,
      }),
      ipAddress,
    });

    return {
      ok: true,
      alreadyPurged: false,
      photoId,
      eventId: photoRow.eventId,
      deletedPhotos: res.deletedPhotos,
      deletedFiles: res.deletedFiles,
      freedBytes: res.freedBytes,
    };
  }
}
