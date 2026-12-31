export type EventWindowStatus =
  | 'BELUM_DIBUKA'
  | 'SEGERA_DIBUKA'
  | 'SEDANG_BERLANGSUNG'
  | 'DITUTUP'
  | 'SELESAI';

export type DeviceBindingState =
  | 'bound_to_me'
  | 'bound_to_other_user'
  | 'pending_approval'
  | 'blocked'
  | 'reinstall_or_new_device'
  | 'unbound'
  | 'unregistered';

export interface ExtDeviceStatusResponse {
  bindingState: DeviceBindingState;
  message: string;
  myActiveDevice: {
    id: string;
    maskedKey: string;
    deviceModel: string;
    osVersion?: string | null;
    registeredAt?: string | null;
  } | null;
  myPendingDevice: {
    id: string;
    maskedKey: string;
    deviceModel: string;
  } | null;
}

export interface ExtAttendanceRecordItem {
  id: string;
  eventId: string;
  eventTitle?: string;
  eventDate?: string;
  locationName?: string;
  employeeId: string;
  employeeName?: string;
  employeeNip?: string | null;
  employeePosition?: string | null;
  attendanceMode: 'gps_native' | 'manual_approved' | string;
  status: 'hadir' | 'ditolak' | 'perlu_pemeriksaan' | string;
  checkedInAt: string;
  checkedInTimeWita?: string;
  submittedLat?: number | null;
  submittedLng?: number | null;
  distanceMeters?: number | null;
  gpsAccuracyMeters?: number | null;
  isMockReported?: boolean;
  integrityVerdict?: string | null;
  integrityStatus?: string | null;
  photoId?: string | null;
  maskedDeviceKey?: string;
  deviceModel?: string | null;
  osVersion?: string | null;
  verificationNotes?: string | null;
  rejectionReason?: string | null;
}

export interface ExtManualRequestItem {
  id: string;
  eventId: string;
  eventTitle?: string;
  eventDate?: string;
  employeeId: string;
  employeeName?: string;
  employeeNip?: string | null;
  employeePosition?: string | null;
  technicalIssueType: string;
  reason: string;
  evidencePhotoId?: string | null;
  reportedLat?: number | null;
  reportedLng?: number | null;
  status: 'pending' | 'approved' | 'rejected' | string;
  reviewNotes?: string | null;
  createdAt: string;
  reviewedAt?: string | null;
}

export interface ExtAttendanceEventItem {
  id: string;
  title: string;
  description?: string | null;
  eventType: string;
  organizer?: string | null;
  eventDate: string;
  startTime: string;
  endTime: string;
  checkinOpenAt: string;
  checkinCloseAt: string;
  locationId?: string | null;
  locationNameSnapshot: string;
  locationAddressSnapshot?: string | null;
  snapshotLat: number;
  snapshotLng: number;
  snapshotRadiusMeters: number;
  maxAccuracyOverride?: number | null;
  effectiveMaxAccuracyMeters?: number;
  maxLocationAgeSeconds?: number;
  targetMode: 'all_active_staff' | 'selected' | string;
  status: string;
  windowStatus: EventWindowStatus;
  participantEmployeeIds?: string[];
  myAttendance?: ExtAttendanceRecordItem | null;
  myManualRequest?: ExtManualRequestItem | null;
  stats?: {
    totalParticipants: number;
    presentCount: number;
    absentCount: number;
    rejectedCount: number;
    pendingManualCount: number;
  };
}

export interface ExtEventsListResponse {
  serverNowIso: string;
  needsEmployeeLink: boolean;
  employeeLinkState?: 'linked_active' | 'unlinked' | 'inactive';
  employee: {
    id: string;
    name: string;
    nip?: string | null;
    position?: string | null;
  } | null;
  deviceStatus: ExtDeviceStatusResponse;
  settings: {
    requireDeviceBinding: boolean;
    allowManualVerification: boolean;
    maxAccuracyMeters: number;
    maxLocationAgeSeconds: number;
  };
  events: ExtAttendanceEventItem[];
}

export interface ExtLocationMaster {
  id: string;
  name: string;
  address?: string | null;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  maxAccuracyMeters: number;
  notes?: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface ExtMonitoringEventDetail {
  serverNowIso: string;
  event: ExtAttendanceEventItem;
  summary: {
    totalParticipants: number;
    presentCount: number;
    presentGpsCount: number;
    presentManualCount: number;
    absentCount: number;
    rejectedCount: number;
    pendingManualCount: number;
    attendancePercentage: number;
  };
  presentList: ExtAttendanceRecordItem[];
  absentList: Array<{
    employeeId: string;
    name: string;
    nip?: string | null;
    position?: string | null;
    type?: string | null;
  }>;
  rejectedList: ExtAttendanceRecordItem[];
  manualQueue: ExtManualRequestItem[];
  securityLogs: Array<{
    id: string;
    userId?: string | null;
    employeeName?: string | null;
    eventCode: string;
    severity: string;
    outcome: string;
    details?: Record<string, any> | null;
    createdAt: string;
  }>;
}

export interface ExtSecuritySettings {
  id: string;
  requireDeviceBinding: boolean;
  autoApproveFirstDevice: boolean;
  allowUnregisteredMenuNavigation: boolean;
  defaultRadiusMeters: number;
  maxAccuracyMeters: number;
  maxLocationAgeSeconds: number;
  mockLocationPolicy: 'reject' | 'flag';
  playIntegrityPolicy: 'require_strong' | 'require_device' | 'require_basic_or_review' | 'lenient_staging';
  requireLiveSelfie: boolean;
  allowManualVerification: boolean;
  photoRetentionDays: number;
  livenessEnabled: boolean;
  notifyRoles: string[];
  enableOpeningReminder: boolean;
  enableClosingReminder: boolean;
  closingReminderMinutes: number;
  updatedAt?: string;
}

export interface ExtActiveReminderItem {
  eventId: string;
  title: string;
  organizer?: string | null;
  eventType: string;
  eventDate: string;
  startTime: string;
  endTime: string;
  locationName: string;
  locationAddress?: string | null;
  checkinOpenAt: string;
  checkinCloseAt: string;
  openHmWita: string;
  closeHmWita: string;
  phase: 'opening' | 'closing_soon';
  remainingMinutes: number;
  closingReminderMinutes: number;
}

export interface ExtActiveRemindersResponse {
  serverNowIso: string;
  reminders: ExtActiveReminderItem[];
}

export interface ExtRegisteredDeviceItem {
  id: string;
  userId: string;
  employeeId?: string | null;
  userName?: string | null;
  userEmail?: string | null;
  employeeName?: string | null;
  employeeNip?: string | null;
  employeePosition?: string | null;
  deviceKeyId: string;
  maskedKey: string;
  keyAttestationLevel?: string | null;
  attestationVerified: boolean;
  deviceModel?: string | null;
  deviceManufacturer?: string | null;
  osVersion?: string | null;
  sdkInt?: number | null;
  appVersion?: string | null;
  integrityStatusOnRegister?: string | null;
  registrationReason?: string | null;
  status: 'active' | 'pending' | 'blocked' | 'revoked' | string;
  registeredAt: string;
  approvedAt?: string | null;
  lastUsedAt?: string | null;
  revokedAt?: string | null;
  revokeReason?: string | null;
}

export interface ExtDeviceBindingLogItem {
  id: string;
  userId: string;
  userName?: string | null;
  action: string;
  oldKeyMasked?: string | null;
  newKeyMasked?: string | null;
  reason?: string | null;
  createdAt: string;
}

export interface ExtNotificationEventPayload {
  id?: string;
  eventId: string;
  actorName: string;
  eventTitle: string;
  timeLabelWita: string;
  notifType: 'attendance_success' | 'manual_request' | string;
  message: string;
  createdAt?: string;
}

export interface ExtPhotoStorageEventBreakdown {
  eventId: string;
  title: string;
  eventDate: string;
  status: string;
  photoCount: number;
  totalBytes: number;
  legacyCount: number;
}

export interface ExtPhotoStorageStats {
  activeFileCount: number;
  totalFilesOnDisk: number;
  totalBytes: number;
  activeTotalBytes: number;
  avgBytesPerFile: number;
  legacyFileCount: number;
  legacyBytes: number;
  orphanFileCount: number;
  orphanBytes: number;
  events: ExtPhotoStorageEventBreakdown[];
}

export interface ExtOptimizePhotosResult {
  ok: boolean;
  candidates: number;
  convertedCount: number;
  skippedCount: number;
  beforeBytes: number;
  afterBytes: number;
  savedBytes: number;
}

export interface ExtPurgePhotosResult {
  ok: boolean;
  alreadyPurged?: boolean;
  photoId?: string;
  eventId: string;
  eventTitle?: string;
  deletedPhotos?: number;
  deletedFiles: number;
  freedBytes: number;
}
