import { Capacitor } from '@capacitor/core';
import { API_BASE_URL } from './api';
import {
  getPresensiSecurityPlugin,
  isNativePresensiPluginAvailable,
} from './nativePresensiSecurity';

export interface MobileAppVersionConfig {
  enabled: boolean;
  latestVersionCode: number;
  latestVersionName: string;
  minSupportedVersionCode: number;
  updateTitle: string;
  updateMessage: string;
  changelog: string[];
  playStoreUrl: string;
  packageName: string;
}

export interface InstalledAppVersion {
  versionCode: number;
  versionName: string;
}

export type AppUpdateAvailability =
  | 'update_available'
  | 'up_to_date'
  | 'web_browser'
  | 'disabled';

export interface MobileAppUpdateSnapshot {
  isNativeAndroid: boolean;
  installed: InstalledAppVersion | null;
  remote: MobileAppVersionConfig;
  availability: AppUpdateAvailability;
  isMandatory: boolean;
}

const KNOWN_VERSION_NAME_TO_CODE: Record<string, number> = {
  '1.0.0': 1,
  '1.0.1': 3,
  '1.0.2': 5,
  '1.0.3': 6,
  '1.0.4': 7,
  '1.0.5': 8,
  '1.0.6': 9,
};

export function inferVersionCodeFromName(versionName?: string | null): number {
  const clean = String(versionName || '').trim();
  if (!clean) return 0;
  if (KNOWN_VERSION_NAME_TO_CODE[clean]) return KNOWN_VERSION_NAME_TO_CODE[clean];
  const parts = clean.split('.').map((p) => parseInt(p, 10));
  if (parts.length === 3 && parts.every((n) => Number.isFinite(n))) {
    // Heuristik 1.0.x -> x + 3 untuk build selanjutnya
    if (parts[0] === 1 && parts[1] === 0 && parts[2] >= 3) {
      return parts[2] + 3;
    }
  }
  return 0;
}

export function isAndroidNativeApp(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export async function detectInstalledAndroidVersion(): Promise<InstalledAppVersion | null> {
  if (!isAndroidNativeApp()) {
    return null;
  }

  const nativeBridge = (window as Window & {
    AndroidNativeBridge?: {
      getAppVersionInfo?: () => string;
      openPlayStore?: (url: string) => void;
    };
  }).AndroidNativeBridge;

  // 1. Exact versionCode + versionName dari MainActivity bridge (APK v1.0.6+)
  if (nativeBridge && typeof nativeBridge.getAppVersionInfo === 'function') {
    try {
      const parsed = JSON.parse(nativeBridge.getAppVersionInfo());
      const vCode = Number(parsed?.versionCode || 0);
      const vName = String(parsed?.versionName || '').trim();
      if (vCode > 0 && vName) {
        return { versionCode: vCode, versionName: vName };
      }
    } catch {
      // lanjut ke fallback
    }
  }

  // 2. Fallback untuk APK v1.0.4 / v1.0.5 via PresensiSecurityPlugin.getDeviceKeyInfo()
  if (isNativePresensiPluginAvailable()) {
    try {
      const info = await getPresensiSecurityPlugin().getDeviceKeyInfo();
      const vName = String(info?.deviceMeta?.appVersion || '').trim();
      const inferred = inferVersionCodeFromName(vName);
      if (inferred > 0) {
        return { versionCode: inferred, versionName: vName };
      }
    } catch {
      // lanjut ke fallback
    }
  }

  // 3. Fallback untuk APK lama <= v1.0.3
  return { versionCode: 6, versionName: '1.0.3' };
}

export async function fetchMobileAppVersionConfig(): Promise<MobileAppVersionConfig> {
  const resp = await fetch(`${API_BASE_URL}/system/mobile-app-version`, { cache: 'no-store' });
  if (!resp.ok) {
    throw new Error(`HTTP ${resp.status}`);
  }
  return (await resp.json()) as MobileAppVersionConfig;
}

export async function checkMobileAppUpdateStatus(): Promise<MobileAppUpdateSnapshot> {
  const nativeAndroid = isAndroidNativeApp();
  const [installed, remote] = await Promise.all([
    nativeAndroid ? detectInstalledAndroidVersion() : Promise.resolve(null),
    fetchMobileAppVersionConfig(),
  ]);

  let availability: AppUpdateAvailability = 'up_to_date';
  let isMandatory = false;

  if (!nativeAndroid) {
    availability = 'web_browser';
  } else if (!remote.enabled) {
    availability = 'disabled';
  } else if (installed && installed.versionCode > 0 && installed.versionCode < remote.latestVersionCode) {
    availability = 'update_available';
    isMandatory = installed.versionCode < remote.minSupportedVersionCode;
  } else {
    availability = 'up_to_date';
  }

  return {
    isNativeAndroid: nativeAndroid,
    installed,
    remote,
    availability,
    isMandatory,
  };
}

export function resolvePlayStoreUrl(config?: Partial<MobileAppVersionConfig> | null): string {
  return (
    config?.playStoreUrl ||
    `https://play.google.com/store/apps/details?id=${config?.packageName || 'id.sch.mandualotim.app'}`
  );
}

export function openPlayStoreUrl(config?: Partial<MobileAppVersionConfig> | null): void {
  const playUrl = resolvePlayStoreUrl(config);
  const nativeBridge = (window as Window & {
    AndroidNativeBridge?: { openPlayStore?: (url: string) => void };
  }).AndroidNativeBridge;

  if (nativeBridge && typeof nativeBridge.openPlayStore === 'function') {
    nativeBridge.openPlayStore(playUrl);
    return;
  }

  const a = document.createElement('a');
  a.href = playUrl;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
