import { API_BASE_URL } from '@/lib/api';
import { downloadBinaryFromApi } from '@/lib/mobileUtils';
import type {
  ExtActiveRemindersResponse,
  ExtAttendanceEventItem,
  ExtAttendanceRecordItem,
  ExtDeviceBindingLogItem,
  ExtDeviceStatusResponse,
  ExtEventsListResponse,
  ExtLocationMaster,
  ExtManualRequestItem,
  ExtMonitoringEventDetail,
  ExtOptimizePhotosResult,
  ExtPhotoStorageStats,
  ExtPurgePhotosResult,
  ExtRegisteredDeviceItem,
  ExtSecuritySettings,
} from './types';

export class ExtApiError extends Error {
  status: number;
  code: string;
  extra?: Record<string, any>;

  constructor(message: string, status: number, code = 'ERROR', extra?: Record<string, any>) {
    super(message);
    this.name = 'ExtApiError';
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

async function extFetch<T>(
  endpoint: string,
  options: RequestInit & { data?: unknown; deviceKeyId?: string | null } = {}
): Promise<T> {
  const { data, headers, deviceKeyId, ...rest } = options;
  const isFormData = typeof FormData !== 'undefined' && data instanceof FormData;
  const method = rest.method || (data ? 'POST' : 'GET');

  const reqHeaders: Record<string, string> = {
    ...(!isFormData ? { 'Content-Type': 'application/json' } : {}),
    ...(deviceKeyId ? { 'X-Device-Key-Id': deviceKeyId } : {}),
    ...((headers as Record<string, string>) || {}),
  };

  const res = await fetch(`${API_BASE_URL}/external-attendance${endpoint}`, {
    method,
    credentials: 'include',
    cache: 'no-store',
    headers: reqHeaders,
    body: isFormData ? (data as FormData) : data !== undefined ? JSON.stringify(data) : undefined,
    ...rest,
  });

  if (!res.ok) {
    let errBody: any = null;
    try {
      errBody = await res.json();
    } catch {
      errBody = null;
    }
    throw new ExtApiError(
      errBody?.error || errBody?.message || res.statusText || 'Terjadi kesalahan sistem.',
      res.status,
      errBody?.code || 'HTTP_ERROR',
      errBody || undefined
    );
  }

  if (res.status === 204) return {} as T;
  return (await res.json()) as T;
}

export const extAttendanceApi = {
  // ─── Staff Flow ──────────────────────────────────────────────────────────
  listEvents: (deviceKeyId?: string | null) =>
    extFetch<ExtEventsListResponse>('/events', { deviceKeyId }),

  getActiveReminders: () =>
    extFetch<ExtActiveRemindersResponse>('/active-reminders'),

  getMyHistory: () =>
    extFetch<{ records: ExtAttendanceRecordItem[]; manualRequests: ExtManualRequestItem[] }>(
      '/my-history'
    ),

  getDeviceStatus: (deviceKeyId?: string | null) =>
    extFetch<ExtDeviceStatusResponse>('/devices/status', { deviceKeyId }),

  requestDeviceChallenge: (deviceKeyId?: string | null) =>
    extFetch<{ challengeId: string; nonce: string; expiresAt: string; serverNowIso: string }>(
      '/devices/challenge',
      { data: { deviceKeyId } }
    ),

  registerDevice: (payload: {
    challengeId: string;
    nonce: string;
    deviceKeyId: string;
    publicKeyPem: string;
    signature: string;
    attestationChain?: string[];
    integrityToken?: string | null;
    reason?: string;
    deviceMeta?: Record<string, any>;
  }) => extFetch<any>('/devices/register', { data: payload }),

  requestAttendanceChallenge: (eventId: string, deviceKeyId?: string | null) =>
    extFetch<{ challengeId: string; nonce: string; expiresAt: string; serverNowIso: string }>(
      `/events/${eventId}/challenge`,
      { data: { deviceKeyId }, deviceKeyId }
    ),

  validateLocation: (
    eventId: string,
    payload: {
      challengeId: string;
      nonce: string;
      deviceKeyId: string;
      signature: string;
      lat: number;
      lng: number;
      accuracy: number;
      locationCapturedAtMs: number;
      isMock: boolean;
      emulatorSuspected: boolean;
      rootSuspected: boolean;
      devMockSettingEnabled: boolean;
      integrityToken?: string | null;
    }
  ) =>
    extFetch<{
      eligible: boolean;
      outcome: string;
      code: string;
      message: string;
      distanceMeters: number;
      accuracyMeters: number;
      integrityVerdict?: string;
      canSubmitManualRequest?: boolean;
      submitChallenge?: {
        challengeId: string;
        nonce: string;
        expiresAt: string;
        serverNowIso: string;
      };
    }>(`/events/${eventId}/validate-location`, { data: payload, deviceKeyId: payload.deviceKeyId }),

  submitAttendance: (eventId: string, formData: FormData) =>
    extFetch<ExtAttendanceRecordItem>(`/events/${eventId}/submit`, {
      method: 'POST',
      data: formData,
    }),

  submitManualRequest: (eventId: string, formData: FormData) =>
    extFetch<ExtManualRequestItem>(`/events/${eventId}/manual-requests`, {
      method: 'POST',
      data: formData,
    }),

  getPhotoUrl: (photoId: string) => `${API_BASE_URL}/external-attendance/photos/${photoId}`,

  // ─── Pimpinan & Monitoring ───────────────────────────────────────────────
  listAdminEvents: () =>
    extFetch<{ serverNowIso: string; events: ExtAttendanceEventItem[] }>('/admin/events'),

  getMonitoringEventDetail: (eventId: string) =>
    extFetch<ExtMonitoringEventDetail>(`/monitoring/events/${eventId}`),

  reviewManualRequest: (reqId: string, decision: 'approved' | 'rejected', notes: string) =>
    extFetch<ExtManualRequestItem>(`/manual-requests/${reqId}/review`, {
      data: { decision, notes },
    }),

  downloadEventPdf: (
    eventId: string,
    opts?: { includePhotos?: boolean; statusFilter?: string; title?: string }
  ) => {
    const params = new URLSearchParams();
    if (opts?.includePhotos) params.set('includePhotos', '1');
    if (opts?.statusFilter && opts.statusFilter !== 'all') {
      params.set('status', opts.statusFilter);
    }
    const qs = params.toString() ? `?${params.toString()}` : '';
    const safeSlug = (opts?.title || 'Kegiatan')
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .slice(0, 40);
    return downloadBinaryFromApi(
      `${API_BASE_URL}/external-attendance/reports/events/${eventId}/pdf${qs}`,
      `Daftar_Hadir_${safeSlug}.pdf`
    );
  },

  registerFcmToken: (fcmToken: string, deviceModel?: string) =>
    extFetch<{ ok: boolean }>('/notifications/fcm-token', {
      data: { fcmToken, deviceModel, platform: 'android' },
    }),

  listRecentNotifications: () => extFetch<any[]>('/notifications/recent'),

  // ─── Admin Events, Locations, Security & Devices ─────────────────────────
  createEvent: (payload: Record<string, any>) =>
    extFetch<ExtAttendanceEventItem>('/admin/events', { data: payload }),

  updateEvent: (id: string, payload: Record<string, any>) =>
    extFetch<ExtAttendanceEventItem>(`/admin/events/${id}`, { method: 'PUT', data: payload }),

  duplicateEvent: (id: string) =>
    extFetch<ExtAttendanceEventItem>(`/admin/events/${id}/duplicate`, { data: {} }),

  deleteEvent: (id: string) =>
    extFetch<{ archived: boolean; data: any }>(`/admin/events/${id}`, { method: 'DELETE' }),

  listLocations: (onlyActive = false) =>
    extFetch<ExtLocationMaster[]>(`/admin/locations${onlyActive ? '?onlyActive=1' : ''}`),

  createLocation: (payload: Record<string, any>) =>
    extFetch<ExtLocationMaster>('/admin/locations', { data: payload }),

  updateLocation: (id: string, payload: Record<string, any>) =>
    extFetch<ExtLocationMaster>(`/admin/locations/${id}`, { method: 'PUT', data: payload }),

  deleteLocation: (id: string) =>
    extFetch<{ archived: boolean; data: any }>(`/admin/locations/${id}`, { method: 'DELETE' }),

  getSettings: () => extFetch<ExtSecuritySettings>('/admin/settings'),

  updateSettings: (payload: Partial<ExtSecuritySettings>) =>
    extFetch<ExtSecuritySettings>('/admin/settings', { method: 'PUT', data: payload }),

  runRetentionCleanup: () =>
    extFetch<{
      purgedRecords: number;
      deletedFiles: number;
      deletedOrphans?: number;
      freedBytes?: number;
    }>('/admin/maintenance/purge-retention', {
      data: {},
    }),

  getStorageStats: () => extFetch<ExtPhotoStorageStats>('/admin/storage/stats'),

  optimizeLegacyPhotos: () =>
    extFetch<ExtOptimizePhotosResult>('/admin/maintenance/optimize-photos', {
      data: {},
    }),

  purgeEventPhotos: (eventId: string) =>
    extFetch<ExtPurgePhotosResult>(`/admin/events/${eventId}/photos`, {
      method: 'DELETE',
    }),

  purgeSinglePhoto: (photoId: string) =>
    extFetch<ExtPurgePhotosResult>(`/admin/photos/${photoId}`, {
      method: 'DELETE',
    }),

  listDevices: () =>
    extFetch<{ devices: ExtRegisteredDeviceItem[]; logs: ExtDeviceBindingLogItem[] }>('/admin/devices'),

  approveDevice: (deviceId: string, reason?: string) =>
    extFetch<ExtRegisteredDeviceItem>(`/admin/devices/${deviceId}/approve`, { data: { reason } }),

  blockDevice: (deviceId: string, reason: string) =>
    extFetch<ExtRegisteredDeviceItem>(`/admin/devices/${deviceId}/block`, { data: { reason } }),

  resetDevice: (deviceId: string, reason: string) =>
    extFetch<ExtRegisteredDeviceItem>(`/admin/devices/${deviceId}/reset`, { data: { reason } }),
};

export async function fetchEmployeesForSelector(): Promise<
  Array<{ id: string; name: string; nip?: string | null; position?: string | null; type?: string }>
> {
  const res = await fetch(`${API_BASE_URL}/employees`, {
    credentials: 'include',
    cache: 'no-store',
  });
  if (!res.ok) throw new Error('Gagal memuat daftar pegawai.');
  const json = await res.json();
  return Array.isArray(json) ? json : json?.data || [];
}
