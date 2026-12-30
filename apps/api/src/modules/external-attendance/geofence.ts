export type EventWindowStatus =
  | "BELUM_DIBUKA"
  | "SEGERA_DIBUKA"
  | "SEDANG_BERLANGSUNG"
  | "DITUTUP"
  | "SELESAI";

export type SecurityOutcome =
  | "DITERIMA"
  | "DITOLAK"
  | "PERLU_PEMERIKSAAN"
  | "TIDAK_DAPAT_DIVERIFIKASI";

export interface IntegrityCheckResult {
  status: "verified" | "rejected" | "warning_review" | "unavailable_technical";
  verdictLabel: string;
  packageMatches: boolean;
  requestHashMatches: boolean;
  deviceIntegrity: string[];
  appRecognitionVerdict?: string;
  reason?: string;
}

export interface GpsEvaluationInput {
  targetLat: number;
  targetLng: number;
  radiusMeters: number;
  maxAccuracyMeters: number;
  maxLocationAgeSeconds: number;
  submittedLat: number;
  submittedLng: number;
  accuracyMeters: number;
  locationCapturedAtMs: number;
  serverNowMs: number;
  isMockReported: boolean;
  emulatorSuspected?: boolean;
  rootSuspected?: boolean;
  devMockSettingEnabled?: boolean;
  mockPolicy: "reject" | "flag" | string;
  integrityResult: IntegrityCheckResult;
  playIntegrityPolicy: string;
  previousValidRecord?: {
    lat: number;
    lng: number;
    checkedInAtMs: number;
  } | null;
}

export interface GpsEvaluationResult {
  outcome: SecurityOutcome;
  accepted: boolean;
  distanceMeters: number;
  locationAgeSeconds: number;
  eventCode: string;
  message: string;
  impossibleTravelSpeedKmh?: number;
}

const EARTH_RADIUS_METERS = 6_371_000;

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Menghitung jarak permukaan bumi (meter) secara akurat antara dua titik WGS-84 menggunakan rumus Haversine.
 */
export function calculateHaversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  if (
    !Number.isFinite(lat1) ||
    !Number.isFinite(lng1) ||
    !Number.isFinite(lat2) ||
    !Number.isFinite(lng2)
  ) {
    return Number.POSITIVE_INFINITY;
  }

  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_METERS * c * 100) / 100;
}

export function isValidCoordinatePair(lat: number, lng: number): boolean {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (lat === 0 && lng === 0) return false;
  return lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
}

export function toWitaDateTimeStrings(date: Date = new Date()): {
  dateStr: string;
  timeStr: string;
  shortTimeStr: string;
} {
  const opts: Intl.DateTimeFormatOptions = { timeZone: "Asia/Makassar", hour12: false };
  const dateStr = new Intl.DateTimeFormat("en-CA", {
    ...opts,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
  const timeStr = new Intl.DateTimeFormat("en-GB", {
    ...opts,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(date);
  return {
    dateStr,
    timeStr,
    shortTimeStr: timeStr.slice(0, 5),
  };
}

export function computeEventWindowStatus(
  checkinOpenAt: Date,
  checkinCloseAt: Date,
  eventStatus: string,
  serverNow: Date = new Date()
): EventWindowStatus {
  if (eventStatus === "archived") return "SELESAI";
  if (eventStatus === "cancelled") return "DITUTUP";

  const nowMs = serverNow.getTime();
  const openMs = checkinOpenAt.getTime();
  const closeMs = checkinCloseAt.getTime();

  if (nowMs < openMs) {
    const diffMinutes = (openMs - nowMs) / 60_000;
    return diffMinutes <= 120 ? "SEGERA_DIBUKA" : "BELUM_DIBUKA";
  }
  if (nowMs <= closeMs) {
    return "SEDANG_BERLANGSUNG";
  }
  return eventStatus === "archived" ? "SELESAI" : "DITUTUP";
}

export type ReminderPhase = "opening" | "closing_soon";

export interface ReminderEvaluationParams {
  eventStatus: string;
  checkinOpenAt: Date;
  checkinCloseAt: Date;
  now?: Date;
  enableOpeningReminder: boolean;
  enableClosingReminder: boolean;
  closingReminderMinutes: number;
  hasConfirmedAttendance: boolean;
  hasPendingManualRequest: boolean;
}

/**
 * Menentukan fase pengingat aktif ('opening' atau 'closing_soon') bagi peserta yang berhak.
 * Mengembalikan null jika event tidak aktif, di luar jendela presensi, pengingat dimatikan,
 * atau peserta sudah tercatat hadir / sudah mengajukan verifikasi manual pending.
 */
export function evaluateParticipantReminderPhase(params: ReminderEvaluationParams): ReminderPhase | null {
  const inactiveStatuses = ["draft", "cancelled", "archived", "closed"];
  if (inactiveStatuses.includes(params.eventStatus)) {
    return null;
  }
  if (params.hasConfirmedAttendance || params.hasPendingManualRequest) {
    return null;
  }

  const nowMs = (params.now ?? new Date()).getTime();
  const openMs = params.checkinOpenAt.getTime();
  const closeMs = params.checkinCloseAt.getTime();

  // Pengingat hanya berlaku selama jendela presensi sedang berlangsung
  if (nowMs < openMs || nowMs >= closeMs) {
    return null;
  }

  const safeClosingMinutes = Math.min(60, Math.max(5, Math.round(params.closingReminderMinutes || 15)));
  const remainingMs = closeMs - nowMs;

  if (params.enableClosingReminder && remainingMs <= safeClosingMinutes * 60_000) {
    return "closing_soon";
  }

  if (params.enableOpeningReminder) {
    return "opening";
  }

  return null;
}

export interface DeviceRegistrationPolicyInput {
  hasLinkedEmployee: boolean;
  isEmployeeActive: boolean;
  keyBoundToOtherUser: boolean;
  hasExistingActiveDeviceForUser: boolean;
  hasBlockedDeviceForUser: boolean;
  hasPriorRevokedDeviceForUser: boolean;
  autoApproveFirstDevice: boolean;
  playIntegrityPolicy: string;
  integrityStatus: "verified" | "warning_review" | "rejected" | "unavailable_technical";
}

export type DeviceRegistrationPolicyOutcome =
  | {
      allowed: false;
      httpStatus: number;
      code: string;
      message: string;
    }
  | {
      allowed: true;
      targetStatus: "active" | "pending";
      bindingLogAction: string;
    };

/**
 * Mengevaluasi aturan pendaftaran perangkat Presensi Kegiatan Eksternal:
 * 1) Wajib terhubung dengan data GTK aktif (`employees`).
 * 2) Tolak jika kunci fisik sudah dimiliki akun lain (`409 DEVICE_BOUND_TO_OTHER_USER`).
 * 3) Jika akun masih punya perangkat aktif lain (reset/ganti HP), tolak & minta hubungi Admin.
 * 4) Jika perangkat pertama (atau slot baru setelah Reset Binding Admin) & lolos Play Integrity
 *    + `autoApproveFirstDevice = true`, langsung aktif tanpa persetujuan Admin.
 * 5) Bila integritas gagal (`rejected`) di produksi, tolak keras; bila kendala teknis sementara,
 *    masukkan status `pending` untuk ditinjau Admin.
 */
export function evaluateDeviceRegistrationPolicy(
  input: DeviceRegistrationPolicyInput
): DeviceRegistrationPolicyOutcome {
  if (!input.hasLinkedEmployee) {
    return {
      allowed: false,
      httpStatus: 403,
      code: "EMPLOYEE_NOT_LINKED",
      message:
        "Akun Anda belum terhubung dengan Data Pegawai (GTK). Silakan tautkan data pegawai Anda di menu Profil terlebih dahulu, lalu kembali untuk mendaftarkan HP ini.",
    };
  }

  if (!input.isEmployeeActive) {
    return {
      allowed: false,
      httpStatus: 403,
      code: "EMPLOYEE_INACTIVE",
      message:
        "Data Pegawai (GTK) Anda berstatus tidak aktif sehingga tidak dapat mendaftarkan perangkat presensi.",
    };
  }

  if (input.keyBoundToOtherUser) {
    return {
      allowed: false,
      httpStatus: 409,
      code: "DEVICE_BOUND_TO_OTHER_USER",
      message:
        "Perangkat ini telah terdaftar untuk akun lain. Presensi menggunakan akun ini tidak dapat dilakukan. Silakan hubungi administrator untuk proses pergantian perangkat.",
    };
  }

  if (input.hasBlockedDeviceForUser) {
    return {
      allowed: false,
      httpStatus: 403,
      code: "DEVICE_BLOCKED",
      message:
        "Ikatan perangkat akun Anda sedang diblokir oleh Administrator. Silakan hubungi Administrator untuk pemulihan akses.",
    };
  }

  if (input.hasExistingActiveDeviceForUser) {
    return {
      allowed: false,
      httpStatus: 403,
      code: "DEVICE_RESET_CONTACT_ADMIN",
      message:
        "Akun Anda sudah terikat pada perangkat terdaftar sebelumnya. Jika Anda mereset HP, menghapus data aplikasi, menginstal ulang, atau berganti HP, silakan hubungi Administrator untuk mereset daftar HP Anda.",
    };
  }

  if (input.integrityStatus === "rejected" && input.playIntegrityPolicy !== "lenient_staging") {
    return {
      allowed: false,
      httpStatus: 403,
      code: "DEVICE_INTEGRITY_REJECTED",
      message:
        "Perangkat tidak lolos pemeriksaan integritas Android resmi (terindikasi root/bootloader/modifikasi). Hubungi Administrator bila memerlukan bantuan.",
    };
  }

  const integrityApproved =
    input.integrityStatus === "verified" || input.playIntegrityPolicy === "lenient_staging";

  if (input.autoApproveFirstDevice && integrityApproved) {
    return {
      allowed: true,
      targetStatus: "active",
      bindingLogAction: input.hasPriorRevokedDeviceForUser
        ? "reinstall_recovery_auto"
        : "auto_approved_first_device",
    };
  }

  return {
    allowed: true,
    targetStatus: "pending",
    bindingLogAction: "register_request",
  };
}

export function evaluateImpossibleTravelKmh(
  prevLat: number,
  prevLng: number,
  prevMs: number,
  nextLat: number,
  nextLng: number,
  nextMs: number
): number | null {
  const deltaHours = Math.abs(nextMs - prevMs) / 3_600_000;
  if (deltaHours <= 0 || deltaHours > 4) return null;
  const distMeters = calculateHaversineDistanceMeters(prevLat, prevLng, nextLat, nextLng);
  if (distMeters < 2000) return 0; // < 2 km dalam area kota/kabupaten wajar
  const effectiveHours = Math.max(deltaHours, 1 / 60); // minimal 1 menit agar tidak div-by-zero
  return Math.round((distMeters / 1000 / effectiveHours) * 10) / 10;
}

/**
 * Mengevaluasi seluruh sinyal GPS & Integritas secara berlapis di server.
 * Memisahkan secara jujur antara kegagalan teknis (TIDAK_DAPAT_DIVERIFIKASI) dengan indikasi manipulasi (DITOLAK).
 */
export function evaluateAttendanceSecurityAndLocation(
  input: GpsEvaluationInput
): GpsEvaluationResult {
  const distanceMeters = calculateHaversineDistanceMeters(
    input.submittedLat,
    input.submittedLng,
    input.targetLat,
    input.targetLng
  );
  const locationAgeSeconds = Math.max(
    0,
    Math.round((input.serverNowMs - input.locationCapturedAtMs) / 1000)
  );

  // 1. Cek validitas numerik koordinat
  if (!isValidCoordinatePair(input.submittedLat, input.submittedLng)) {
    return {
      outcome: "DITOLAK",
      accepted: false,
      distanceMeters,
      locationAgeSeconds,
      eventCode: "INVALID_COORDINATES",
      message: "Koordinat GPS tidak valid atau kosong. Silakan periksa kembali GPS perangkat.",
    };
  }

  // 2. Cek indikasi Mock Location / Fake GPS
  if (input.isMockReported) {
    return {
      outcome: input.mockPolicy === "flag" ? "PERLU_PEMERIKSAAN" : "DITOLAK",
      accepted: false,
      distanceMeters,
      locationAgeSeconds,
      eventCode: "MOCK_LOCATION_DETECTED",
      message: "Presensi ditolak. Sistem mendeteksi indikasi manipulasi lokasi perangkat.",
    };
  }

  // 3. Cek lingkungan emulator/root/hooking apabila sangat jelas terdeteksi
  if (input.emulatorSuspected || input.rootSuspected) {
    return {
      outcome: "DITOLAK",
      accepted: false,
      distanceMeters,
      locationAgeSeconds,
      eventCode: input.emulatorSuspected ? "EMULATOR_DETECTED" : "ROOT_ENVIRONMENT_DETECTED",
      message:
        "Presensi ditolak. Perangkat tidak memenuhi persyaratan keamanan lingkungan aplikasi resmi.",
    };
  }

  // 4. Evaluasi Play Integrity API
  if (input.integrityResult.status === "rejected") {
    return {
      outcome: "DITOLAK",
      accepted: false,
      distanceMeters,
      locationAgeSeconds,
      eventCode: "INTEGRITY_FAILED",
      message:
        input.integrityResult.reason ||
        "Verifikasi integritas perangkat & aplikasi tidak memenuhi kebijakan keamanan.",
    };
  }

  if (
    input.integrityResult.status === "unavailable_technical" &&
    input.playIntegrityPolicy !== "lenient_staging"
  ) {
    // Jujur bedakan gangguan teknis Google Play Services dengan tuduhan kecurangan!
    if (input.playIntegrityPolicy === "require_basic_or_review") {
      return {
        outcome: "PERLU_PEMERIKSAAN",
        accepted: false,
        distanceMeters,
        locationAgeSeconds,
        eventCode: "INTEGRITY_TECHNICAL_UNAVAILABLE",
        message:
          input.integrityResult.reason ||
          "Layanan verifikasi keamanan perangkat sedang tidak dapat dijangkau. Anda dapat mencoba ulang atau mengajukan Verifikasi Manual.",
      };
    }
    return {
      outcome: "TIDAK_DAPAT_DIVERIFIKASI",
      accepted: false,
      distanceMeters,
      locationAgeSeconds,
      eventCode: "INTEGRITY_TECHNICAL_UNAVAILABLE",
      message:
        input.integrityResult.reason ||
        "Layanan verifikasi Play Integrity gagal dihubungi atau belum terkonfigurasi. Silakan coba lagi atau gunakan Verifikasi Manual.",
    };
  }

  if (input.integrityResult.status === "warning_review") {
    return {
      outcome: "PERLU_PEMERIKSAAN",
      accepted: false,
      distanceMeters,
      locationAgeSeconds,
      eventCode: "INTEGRITY_NEEDS_REVIEW",
      message:
        input.integrityResult.reason ||
        "Tingkat integritas perangkat membutuhkan pemeriksaan admin/pimpinan melalui jalur Verifikasi Manual.",
    };
  }

  // 5. Cek Kesegaran Waktu Koordinat (Freshness)
  // Izinkan sedikit clock skew maksimal -10 detik bila jam HP sedikit lebih maju, tolak jika > maxAgeSeconds atau terlalu jauh di masa depan
  const skewAheadSec = Math.round((input.locationCapturedAtMs - input.serverNowMs) / 1000);
  if (skewAheadSec > 45 || locationAgeSeconds > input.maxLocationAgeSeconds) {
    return {
      outcome: "DITOLAK",
      accepted: false,
      distanceMeters,
      locationAgeSeconds,
      eventCode: "STALE_LOCATION",
      message:
        "Data lokasi GPS sudah kedaluwarsa atau waktu perangkat tidak sinkron. Silakan tekan Periksa Lokasi ulang.",
    };
  }

  // 6. Cek Akurasi Horizontal GPS
  if (!Number.isFinite(input.accuracyMeters) || input.accuracyMeters <= 0 || input.accuracyMeters > input.maxAccuracyMeters) {
    return {
      outcome: "DITOLAK",
      accepted: false,
      distanceMeters,
      locationAgeSeconds,
      eventCode: "POOR_ACCURACY",
      message:
        "Akurasi lokasi belum memenuhi ketentuan. Silakan tunggu hingga lokasi lebih akurat atau pindah ke area lebih terbuka.",
    };
  }

  // 7. Cek Radius Lokasi Kegiatan (Server-Side Haversine)
  if (distanceMeters > input.radiusMeters) {
    return {
      outcome: "DITOLAK",
      accepted: false,
      distanceMeters,
      locationAgeSeconds,
      eventCode: "OUT_OF_RADIUS",
      message: "Tidak dapat melakukan presensi. Anda berada di luar area lokasi kegiatan.",
    };
  }

  // 8. Cek Anomali Perpindahan Mustahil (Impossible Travel) terhadap presensi terdekat sebelumnya
  if (input.previousValidRecord) {
    const speedKmh = evaluateImpossibleTravelKmh(
      input.previousValidRecord.lat,
      input.previousValidRecord.lng,
      input.previousValidRecord.checkedInAtMs,
      input.submittedLat,
      input.submittedLng,
      input.serverNowMs
    );
    if (speedKmh !== null && speedKmh > 220) {
      return {
        outcome: "PERLU_PEMERIKSAAN",
        accepted: false,
        distanceMeters,
        locationAgeSeconds,
        eventCode: "IMPOSSIBLE_TRAVEL_ANOMALY",
        impossibleTravelSpeedKmh: speedKmh,
        message: `Terdeteksi anomali perpindahan lokasi ekstrem (${speedKmh} km/jam). Memerlukan pemeriksaan admin/pimpinan.`,
      };
    }
  }

  // 9. Peringatan ringan devMockSettingEnabled tanpa flag isMock (tidak langsung memblokir jika hanya Developer Options on untuk USB debug, tapi dicatat di log)
  return {
    outcome: "DITERIMA",
    accepted: true,
    distanceMeters,
    locationAgeSeconds,
    eventCode: input.devMockSettingEnabled ? "DEV_OPTIONS_NOTED_VALID" : "GPS_AND_SECURITY_VALID",
    message: "Lokasi dan keamanan perangkat terverifikasi sah.",
  };
}
