import { Capacitor, registerPlugin } from '@capacitor/core';

export interface DeviceMetaInfo {
  model: string;
  manufacturer: string;
  osVersion: string;
  sdkInt: number;
  appVersion: string;
}

export interface DeviceKeyInfoResult {
  hasKey: boolean;
  deviceKeyId?: string | null;
  publicKeyPem?: string | null;
  keySecurityLevel?: 'strongbox' | 'trusted_environment' | 'software' | 'unknown';
  deviceMeta: DeviceMetaInfo;
}

export interface PrepareDeviceRegistrationResult {
  deviceKeyId: string;
  publicKeyPem: string;
  signature: string;
  attestationChain: string[];
  keySecurityLevel: string;
  integrityToken?: string | null;
  integrityError?: string | null;
  deviceMeta: DeviceMetaInfo;
}

export interface LocationSignResult {
  gpsEnabled: boolean;
  code?: string;
  message?: string;
  lat?: number;
  lng?: number;
  accuracy?: number;
  locationCapturedAtMs?: number;
  isMock?: boolean;
  emulatorSuspected?: boolean;
  rootSuspected?: boolean;
  devMockSettingEnabled?: boolean;
  deviceKeyId?: string;
  signature?: string;
  integrityToken?: string | null;
  integrityError?: string | null;
}

export interface CaptureSelfieResult {
  photoHash: string;
  photoBase64: string;
  mimeType: string;
  sizeBytes: number;
  capturedAtMs: number;
}

export interface SubmitSignResult {
  lat: number;
  lng: number;
  accuracy: number;
  locationCapturedAtMs: number;
  isMock: boolean;
  emulatorSuspected: boolean;
  rootSuspected: boolean;
  devMockSettingEnabled: boolean;
  deviceKeyId: string;
  signature: string;
  integrityToken?: string | null;
  integrityError?: string | null;
}

export interface FcmTokenResult {
  available: boolean;
  token?: string | null;
  reason?: string | null;
}

export interface PresensiSecurityPluginInterface {
  getDeviceKeyInfo(): Promise<DeviceKeyInfoResult>;
  prepareDeviceRegistration(options: {
    userId: string;
    challengeId: string;
    nonce: string;
  }): Promise<PrepareDeviceRegistrationResult>;
  collectLocationAndSign(options: {
    userId: string;
    eventId: string;
    challengeId: string;
    nonce: string;
  }): Promise<LocationSignResult>;
  captureSelfie(options: { eventTitle?: string }): Promise<CaptureSelfieResult>;
  signAttendanceSubmission(options: {
    userId: string;
    eventId: string;
    challengeId: string;
    nonce: string;
    idempotencyKey: string;
    photoHash: string;
  }): Promise<SubmitSignResult>;
  getFcmToken(): Promise<FcmTokenResult>;
}

const NativePresensiPlugin = registerPlugin<PresensiSecurityPluginInterface>('PresensiSecurity');

export function isNativeAndroidAttendanceSupported(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export function isNativePresensiPluginAvailable(): boolean {
  return isNativeAndroidAttendanceSupported() && Capacitor.isPluginAvailable('PresensiSecurity');
}

export function getPresensiSecurityPlugin(): PresensiSecurityPluginInterface {
  if (!isNativeAndroidAttendanceSupported()) {
    throw new Error(
      'Presensi GPS + Selfie Keamanan hanya dapat dilakukan melalui aplikasi Android resmi MANDALOTIM App.'
    );
  }
  return NativePresensiPlugin;
}

export function base64ToSelfieFile(
  base64: string,
  filename?: string,
  mimeType = 'image/jpeg'
): File {
  const cleanMime = mimeType === 'image/webp' ? 'image/webp' : 'image/jpeg';
  const ext = cleanMime === 'image/webp' ? 'webp' : 'jpg';
  const resolvedFilename = filename
    ? cleanMime === 'image/webp'
      ? filename.replace(/\.jpe?g$/i, '.webp')
      : filename
    : `selfie_presensi.${ext}`;
  const cleanBase64 = base64.replace(/^data:image\/\w+;base64,/, '');
  const binaryString = atob(cleanBase64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i += 1) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return new File([bytes], resolvedFilename, { type: cleanMime });
}

export function generateUuidV4(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const arr = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < 16; i++) arr[i] = Math.floor(Math.random() * 256);
  }
  arr[6] = (arr[6] & 0x0f) | 0x40;
  arr[8] = (arr[8] & 0x3f) | 0x80;
  const hex = Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
