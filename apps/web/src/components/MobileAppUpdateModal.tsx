import React, { useCallback, useEffect, useState } from 'react';
import { ArrowUpCircle, CheckCircle2, ExternalLink } from 'lucide-react';
import { API_BASE_URL } from '../lib/api';
import { useSiteSettings } from '../hooks/api/useSettings';
import {
  detectInstalledAndroidVersion,
  fetchMobileAppVersionConfig,
  isAndroidNativeApp,
  openPlayStoreUrl,
  type InstalledAppVersion,
  type MobileAppVersionConfig,
} from '../lib/mobileAppUpdate';

const SESSION_DISMISS_PREFIX = 'mandalotim_upd_dismissed_v_';

/**
 * Prototype C — Center Focus Spotlight Overlay di atas aplikasi Android
 * Memberi efek latar aplikasi meredup (dim + blur) ketika ada versi baru di Play Store,
 * dengan aksi klik langsung menuju halaman MANDALOTIM App di Google Play Store.
 */
export const MobileAppUpdateModal: React.FC = () => {
  const { get } = useSiteSettings();
  const [config, setConfig] = useState<MobileAppVersionConfig | null>(null);
  const [installed, setInstalled] = useState<InstalledAppVersion | null>(null);
  const [dismissedForSession, setDismissedForSession] = useState(false);

  const serverBase = API_BASE_URL.replace(/\/api$/, '');
  const rawLogo = get('logo_url');
  const logoUrl = rawLogo
    ? rawLogo.startsWith('/') || rawLogo.startsWith('data:')
      ? rawLogo.startsWith('/')
        ? `${serverBase}${rawLogo}`
        : rawLogo
      : rawLogo
    : '/pwa-icon-192x192.png';

  const checkForMobileUpdate = useCallback(async () => {
    if (!isAndroidNativeApp()) {
      return;
    }
    try {
      const [inst, remote] = await Promise.all([
        detectInstalledAndroidVersion(),
        fetchMobileAppVersionConfig(),
      ]);
      if (!inst || !remote) return;
      setInstalled(inst);
      setConfig(remote);

      if (remote?.latestVersionCode) {
        const wasDismissed =
          sessionStorage.getItem(`${SESSION_DISMISS_PREFIX}${remote.latestVersionCode}`) === '1';
        setDismissedForSession(wasDismissed);
      }
    } catch {
      // Abaikan diam-diam bila offline atau jaringan sementara bermasalah
    }
  }, []);

  useEffect(() => {
    if (!isAndroidNativeApp()) {
      return;
    }
    checkForMobileUpdate();

    let lastCheckedAt = Date.now();
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastCheckedAt > 5 * 60_000) {
        lastCheckedAt = Date.now();
        checkForMobileUpdate();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [checkForMobileUpdate]);

  const hasUpdate = Boolean(
    config &&
      config.enabled &&
      installed &&
      installed.versionCode > 0 &&
      installed.versionCode < config.latestVersionCode
  );
  const isMandatory = Boolean(
    hasUpdate &&
      config &&
      installed &&
      installed.versionCode < config.minSupportedVersionCode
  );
  const showModal = hasUpdate && (isMandatory || !dismissedForSession);
  const showReminderPill = hasUpdate && !isMandatory && dismissedForSession;

  const handleDismiss = useCallback(() => {
    if (isMandatory || !config) return;
    try {
      sessionStorage.setItem(`${SESSION_DISMISS_PREFIX}${config.latestVersionCode}`, '1');
    } catch {
      // ignore storage errors
    }
    setDismissedForSession(true);
  }, [isMandatory, config]);

  // Sambungkan tombol Back fisik Android saat modal tampil
  useEffect(() => {
    const win = window as Window & { __handleMobileUpdateBack?: () => boolean };
    if (!showModal) {
      delete win.__handleMobileUpdateBack;
      return;
    }
    win.__handleMobileUpdateBack = () => {
      if (!isMandatory) {
        handleDismiss();
      }
      return true; // Tahan agar user tidak langsung keluar dari navigasi aplikasi saat modal aktif
    };
    return () => {
      delete win.__handleMobileUpdateBack;
    };
  }, [showModal, isMandatory, handleDismiss]);

  const handleOpenPlayStore = () => {
    if (!config) return;
    openPlayStoreUrl(config);
  };

  if (!isAndroidNativeApp() || !hasUpdate || !config) {
    return null;
  }

  return (
    <>
      {showReminderPill && (
        <button
          type="button"
          onClick={() => setDismissedForSession(false)}
          className="fixed top-[calc(env(safe-area-inset-top,0px)+10px)] right-3 z-[9000] px-3 py-1.5 rounded-full bg-[#065F46] hover:bg-[#059669] text-white border border-emerald-400/70 shadow-lg text-[11px] font-extrabold flex items-center gap-1.5 active:scale-95 transition-transform print:hidden"
        >
          <ArrowUpCircle size={13} />
          <span>Update v{config.latestVersionName}</span>
        </button>
      )}

      {showModal && (
        <div
          className="fixed inset-0 z-[10500] flex items-center justify-center p-4 bg-[#05140F]/65 backdrop-blur-sm animate-in fade-in duration-200 print:hidden"
          role="dialog"
          aria-modal="true"
          aria-labelledby="mobile-update-modal-title"
          data-mp-modal="true"
          onClick={() => {
            if (!isMandatory) handleDismiss();
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[340px] rounded-[26px] bg-white dark:bg-[#13221C] border border-[#DCE5E0] dark:border-[#273B31] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200"
          >
            {/* Header Banner Madrasah (Prototype C) */}
            <div className="bg-gradient-to-br from-[#0A241D] to-[#059669] px-5 pt-5 pb-4 text-center text-white">
              <div className="w-14 h-14 mx-auto mb-2.5 rounded-2xl bg-white p-1.5 shadow-lg flex items-center justify-center">
                <img
                  src={logoUrl}
                  alt="Logo MAN 2 Lombok Timur"
                  className="w-full h-full object-contain"
                />
              </div>
              <h2
                id="mobile-update-modal-title"
                className="text-base font-extrabold tracking-tight leading-snug"
              >
                {config.updateTitle}
              </h2>
              <span
                className={`inline-block mt-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                  isMandatory
                    ? 'bg-red-500/30 border border-red-300/60 text-red-50'
                    : 'bg-white/20 text-emerald-50'
                }`}
              >
                {isMandatory
                  ? `Wajib Update • Versi ${config.latestVersionName}`
                  : `Versi ${config.latestVersionName} • Resmi Play Store`}
              </span>
            </div>

            {/* Body */}
            <div className="px-4 py-4 text-center space-y-3">
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {config.updateMessage}
              </p>

              {installed && (
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Terpasang: <span className="font-mono">v{installed.versionName}</span> → Terbaru:{' '}
                  <span className="font-mono text-emerald-700 dark:text-emerald-400 font-bold">
                    v{config.latestVersionName}
                  </span>
                </p>
              )}

              {config.changelog.length > 0 && (
                <div className="text-left rounded-xl bg-[#F8FAF9] dark:bg-[#182921] border border-[#DCE5E0] dark:border-[#273B31] px-3 py-2.5 text-[11px] text-slate-700 dark:text-slate-200 space-y-1">
                  <p className="font-bold text-emerald-700 dark:text-emerald-400">
                    Apa yang baru di v{config.latestVersionName}:
                  </p>
                  <ul className="space-y-1">
                    {config.changelog.slice(0, 4).map((item, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <CheckCircle2
                          size={13}
                          className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <button
                type="button"
                onClick={handleOpenPlayStore}
                className="w-full min-h-[46px] px-4 rounded-2xl bg-gradient-to-r from-[#065F46] to-[#059669] hover:opacity-95 text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/25 active:scale-[0.98] transition-all"
              >
                <span>Buka Google Play Store untuk Update</span>
                <ExternalLink size={15} />
              </button>

              {!isMandatory && (
                <button
                  type="button"
                  onClick={handleDismiss}
                  className="w-full min-h-[38px] rounded-xl border border-[#DCE5E0] dark:border-[#273B31] text-slate-600 dark:text-slate-300 text-xs font-bold hover:bg-slate-50 dark:hover:bg-[#182921] transition-colors"
                >
                  Lewati Sementara
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
