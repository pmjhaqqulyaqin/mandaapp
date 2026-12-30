import { Response } from "express";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "../../db";
import { extAttendanceNotifications, fcmDeviceTokens, user } from "../../db/schema";
import { loadGoogleServiceAccount, mintGoogleOAuthAccessToken } from "./integrityVerifier";
import logger from "../../lib/logger";

export interface SseClient {
  id: string;
  userId: string;
  role: string;
  res: Response;
}

const sseClients = new Map<string, SseClient>();

export function registerSseClient(client: SseClient): void {
  sseClients.set(client.id, client);
}

export function unregisterSseClient(clientId: string): void {
  sseClients.delete(clientId);
}

export function broadcastAttendanceSseNotification(
  allowedRoles: string[],
  payload: Record<string, any>
): void {
  const dataLine = `event: ext_attendance_notif\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const [id, client] of sseClients.entries()) {
    if (!allowedRoles.includes(client.role)) continue;
    try {
      client.res.write(dataLine);
    } catch {
      sseClients.delete(id);
    }
  }
}

export function broadcastReminderSseNotification(
  targetUserIds: string[],
  payload: Record<string, any>
): number {
  if (!Array.isArray(targetUserIds) || targetUserIds.length === 0) return 0;
  const targetSet = new Set(targetUserIds);
  const dataLine = `event: ext_attendance_reminder\ndata: ${JSON.stringify(payload)}\n\n`;
  let delivered = 0;
  for (const [id, client] of sseClients.entries()) {
    if (!targetSet.has(client.userId)) continue;
    try {
      client.res.write(dataLine);
      delivered++;
    } catch {
      sseClients.delete(id);
    }
  }
  return delivered;
}

/**
 * Mengirim push notification FCM HTTP v1 pengingat presensi kegiatan (fase awal / menjelang tutup)
 * kepada daftar user peserta yang belum mencatat kehadiran.
 */
export async function dispatchParticipantReminderFcm(params: {
  userIds: string[];
  eventId: string;
  eventTitle: string;
  locationName: string;
  openHmWita: string;
  closeHmWita: string;
  phase: "opening" | "closing_soon";
  remainingMinutes: number;
}): Promise<number> {
  if (!Array.isArray(params.userIds) || params.userIds.length === 0) return 0;
  let fcmSentCount = 0;

  const isClosing = params.phase === "closing_soon";
  const title = isClosing
    ? `Segera! Presensi Ditutup ${Math.max(1, params.remainingMinutes)} Menit Lagi`
    : "Presensi Kegiatan Sudah Dibuka";
  const body = isClosing
    ? `Anda belum presensi ${params.eventTitle}. Batas waktu presensi berakhir pukul ${params.closeHmWita} WITA.`
    : `${params.eventTitle} dibuka (${params.openHmWita}–${params.closeHmWita} WITA) di ${params.locationName}. Ketuk untuk presensi.`;

  try {
    const creds = loadGoogleServiceAccount(
      "FIREBASE_SERVICE_ACCOUNT_JSON",
      "FIREBASE_SERVICE_ACCOUNT_PATH"
    );
    if (!creds || !creds.project_id) return 0;

    const targetRows = await db
      .select({
        tokenId: fcmDeviceTokens.id,
        fcmToken: fcmDeviceTokens.fcmToken,
      })
      .from(fcmDeviceTokens)
      .where(
        and(
          eq(fcmDeviceTokens.isActive, true),
          inArray(fcmDeviceTokens.userId, params.userIds)
        )
      );

    if (targetRows.length === 0) return 0;

    const accessToken = await mintGoogleOAuthAccessToken(
      creds,
      "https://www.googleapis.com/auth/firebase.messaging"
    );
    const fcmEndpoint = `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(
      creds.project_id
    )}/messages:send`;

    const targetRoute = `/dashboard/presensi-kegiatan?focusEventId=${encodeURIComponent(params.eventId)}`;

    for (const t of targetRows) {
      try {
        const resp = await fetch(fcmEndpoint, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            message: {
              token: t.fcmToken,
              notification: {
                title,
                body,
              },
              data: {
                type: `reminder_${params.phase}`,
                phase: params.phase,
                eventId: params.eventId,
                route: targetRoute,
              },
              android: {
                priority: "HIGH",
                notification: {
                  channel_id: "mandaapp_presensi_eksternal",
                  click_action: "OPEN_PRESENSI_KEGIATAN",
                },
              },
            },
          }),
        });

        if (resp.ok) {
          fcmSentCount++;
        } else if (resp.status === 404 || resp.status === 400) {
          const errBody = await resp.text().catch(() => "");
          if (/UNREGISTERED|NOT_FOUND|INVALID_ARGUMENT/i.test(errBody)) {
            await db
              .update(fcmDeviceTokens)
              .set({ isActive: false })
              .where(eq(fcmDeviceTokens.id, t.tokenId));
          }
        }
      } catch (singleErr) {
        logger.warn({ err: singleErr }, "[FCM Reminder] Failed pushing to one device token");
      }
    }
  } catch (err) {
    logger.warn({ err }, "[FCM Reminder] Push dispatch skipped gracefully");
  }

  return fcmSentCount;
}

/**
 * Mengirim push notification melalui FCM HTTP v1 API tanpa memuat foto selfie ataupun koordinat sensitif.
 * Berjalan non-blocking dan otomatis menonaktifkan token usang (404 / UNREGISTERED).
 */
export async function dispatchExternalAttendanceNotifications(params: {
  eventId: string;
  recordId?: string | null;
  actorUserId?: string | null;
  actorName: string;
  eventTitle: string;
  timeLabelWita: string;
  notifType: "attendance_checkin" | "manual_request";
  notifyRoles: string[];
}): Promise<void> {
  const message =
    params.notifType === "attendance_checkin"
      ? `${params.actorName} berhasil melakukan presensi kegiatan ${params.eventTitle} pada pukul ${params.timeLabelWita} WITA.`
      : `${params.actorName} mengajukan Verifikasi Manual untuk kegiatan ${params.eventTitle} pada pukul ${params.timeLabelWita} WITA.`;

  const targetRoles = Array.isArray(params.notifyRoles) && params.notifyRoles.length > 0
    ? params.notifyRoles
    : ["admin", "kepala_madrasah", "wakil_kepala"];

  // 1. Broadcast realtime SSE to connected dashboards immediately
  broadcastAttendanceSseNotification(targetRoles, {
    eventId: params.eventId,
    recordId: params.recordId || null,
    notifType: params.notifType,
    actorName: params.actorName,
    eventTitle: params.eventTitle,
    timeLabelWita: params.timeLabelWita,
    message,
    createdAt: new Date().toISOString(),
  });

  // 2. Dispatch FCM HTTP v1 push notifications if Firebase Service Account is configured
  let fcmSentCount = 0;
  try {
    const creds = loadGoogleServiceAccount(
      "FIREBASE_SERVICE_ACCOUNT_JSON",
      "FIREBASE_SERVICE_ACCOUNT_PATH"
    );

    if (creds && creds.project_id) {
      const targetRows = await db
        .select({
          tokenId: fcmDeviceTokens.id,
          fcmToken: fcmDeviceTokens.fcmToken,
          role: user.role,
        })
        .from(fcmDeviceTokens)
        .innerJoin(user, eq(fcmDeviceTokens.userId, user.id))
        .where(
          and(
            eq(fcmDeviceTokens.isActive, true),
            inArray(user.role, targetRoles)
          )
        );

      if (targetRows.length > 0) {
        const accessToken = await mintGoogleOAuthAccessToken(
          creds,
          "https://www.googleapis.com/auth/firebase.messaging"
        );
        const fcmEndpoint = `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(
          creds.project_id
        )}/messages:send`;

        for (const t of targetRows) {
          try {
            const resp = await fetch(fcmEndpoint, {
              method: "POST",
              headers: {
                Authorization: `Bearer ${accessToken}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                message: {
                  token: t.fcmToken,
                  notification: {
                    title:
                      params.notifType === "attendance_checkin"
                        ? "Presensi Kegiatan Eksternal"
                        : "Pengajuan Verifikasi Manual",
                    body: message,
                  },
                  data: {
                    type: params.notifType,
                    eventId: params.eventId,
                    route: `/dashboard/presensi-kegiatan?eventId=${encodeURIComponent(params.eventId)}`,
                  },
                  android: {
                    priority: "HIGH",
                    notification: {
                      channel_id: "mandaapp_presensi_eksternal",
                      click_action: "OPEN_PRESENSI_KEGIATAN",
                    },
                  },
                },
              }),
            });

            if (resp.ok) {
              fcmSentCount++;
            } else if (resp.status === 404 || resp.status === 400) {
              const errBody = await resp.text().catch(() => "");
              if (/UNREGISTERED|NOT_FOUND|INVALID_ARGUMENT/i.test(errBody)) {
                await db
                  .update(fcmDeviceTokens)
                  .set({ isActive: false })
                  .where(eq(fcmDeviceTokens.id, t.tokenId));
              }
            }
          } catch (singleErr) {
            logger.warn({ err: singleErr }, "[FCM] Failed to push notification to one token");
          }
        }
      }
    }
  } catch (err) {
    logger.warn({ err }, "[FCM] Push dispatch skipped or failed gracefully");
  }

  // 3. Persist notification record (zero selfie photo / zero raw coordinates)
  try {
    await db.insert(extAttendanceNotifications).values({
      eventId: params.eventId,
      recordId: params.recordId || null,
      actorUserId: params.actorUserId || null,
      actorName: params.actorName,
      eventTitle: params.eventTitle,
      notifType: params.notifType,
      message,
      timeLabelWita: params.timeLabelWita,
      fcmSentCount,
    });
  } catch (dbErr) {
    logger.warn({ err: dbErr }, "[FCM] Failed to log notification row");
  }
}
