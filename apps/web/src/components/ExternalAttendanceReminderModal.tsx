import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowRight, ChevronLeft, ChevronRight, Clock, MapPin } from 'lucide-react';
import { extAttendanceApi } from '../pages/presensi-kegiatan/api';
import type { ExtActiveReminderItem } from '../pages/presensi-kegiatan/types';

interface Props {
  userId?: string | null;
  role?: string | null;
}

function formatHmsCountdown(msRemaining: number): string {
  const totalSec = Math.max(0, Math.floor(msRemaining / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function getDismissStorageKey(userId: string, eventId: string, phase: string): string {
  return `mandaapp_ext_rem_dismissed_${userId}_${eventId}_${phase}`;
}

function readDismissed(userId: string, eventId: string, phase: string): boolean {
  try {
    return sessionStorage.getItem(getDismissStorageKey(userId, eventId, phase)) === '1';
  } catch {
    return false;
  }
}

function writeDismissed(userId: string, eventId: string, phase: string, dismissed: boolean) {
  try {
    const key = getDismissStorageKey(userId, eventId, phase);
    if (dismissed) {
      sessionStorage.setItem(key, '1');
    } else {
      sessionStorage.removeItem(key);
    }
  } catch {
    // ignore storage restriction
  }
}

/**
 * Pengingat Presensi Kegiatan Eksternal In-App (Prototype A: Compact Spotlight Floating Card).
 * - Muncul di atas tampilan aplikasi saat jendela presensi baru dibuka (hijau) maupun menjelang berakhir (amber urgent)
 *   bagi guru/pegawai yang belum mencatat kehadiran.
 * - Otomatis menyembunyikan layar penuh ketika berada di `/dashboard/presensi-kegiatan` agar tidak mengganggu check-in.
 * - Mendukung tombol "Tutup Pengingat" yang menyisakan pil mini melayang, dan muncul ulang otomatis jika fase meningkat ke closing_soon.
 */
export const ExternalAttendanceReminderModal: React.FC<Props> = ({ userId, role }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [reminders, setReminders] = useState<ExtActiveReminderItem[]>([]);
  const [serverOffsetMs, setServerOffsetMs] = useState<number>(0);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [activeIdx, setActiveIdx] = useState<number>(0);
  const [forceOpenFromPill, setForceOpenFromPill] = useState<boolean>(false);
  const [, setDismissTick] = useState<number>(0);

  const isEligibleStaff = Boolean(userId && role && role !== 'orang_tua');
  const isOnPresensiPage = location.pathname.startsWith('/dashboard/presensi-kegiatan');

  const fetchReminders = useCallback(async () => {
    if (!isEligibleStaff) {
      setReminders([]);
      return;
    }
    try {
      const res = await extAttendanceApi.getActiveReminders();
      if (res?.serverNowIso) {
        const srv = new Date(res.serverNowIso).getTime();
        if (Number.isFinite(srv)) {
          setServerOffsetMs(srv - Date.now());
        }
      }
      setReminders(Array.isArray(res?.reminders) ? res.reminders : []);
    } catch {
      // Non-blocking: kegagalan jaringan sementara tidak mengganggu halaman lain
    }
  }, [isEligibleStaff]);

  useEffect(() => {
    if (!isEligibleStaff) return;
    fetchReminders();

    const pollId = window.setInterval(fetchReminders, 60_000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        fetchReminders();
      }
    };
    const onAttendanceChanged = () => {
      fetchReminders();
    };
    const onReminderPush = (evt: Event) => {
      const detail = (evt as CustomEvent).detail as ExtActiveReminderItem | undefined;
      if (detail && detail.eventId) {
        if ((detail as any).serverNowIso) {
          const srv = new Date((detail as any).serverNowIso).getTime();
          if (Number.isFinite(srv)) setServerOffsetMs(srv - Date.now());
        }
        setReminders((prev) => {
          const filtered = prev.filter((item) => item.eventId !== detail.eventId);
          return [detail, ...filtered].sort((a, b) => {
            if (a.phase !== b.phase) return a.phase === 'closing_soon' ? -1 : 1;
            return new Date(a.checkinCloseAt).getTime() - new Date(b.checkinCloseAt).getTime();
          });
        });
        setForceOpenFromPill(false);
        setActiveIdx(0);
      }
      fetchReminders();
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('mandaapp:ext-attendance-changed', onAttendanceChanged);
    window.addEventListener('mandaapp:ext-reminder-push', onReminderPush);

    return () => {
      window.clearInterval(pollId);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('mandaapp:ext-attendance-changed', onAttendanceChanged);
      window.removeEventListener('mandaapp:ext-reminder-push', onReminderPush);
    };
  }, [isEligibleStaff, fetchReminders]);

  // Filter keluar kegiatan yang waktu tutupnya sudah terlewati secara lokal berdasar serverOffsetMs
  const activeReminders = useMemo(() => {
    const serverNow = nowMs + serverOffsetMs;
    return reminders.filter((item) => {
      const closeMs = new Date(item.checkinCloseAt).getTime();
      return closeMs > serverNow;
    });
  }, [reminders, nowMs, serverOffsetMs]);

  useEffect(() => {
    if (activeReminders.length === 0) return;
    const t = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [activeReminders.length]);

  useEffect(() => {
    if (activeIdx >= activeReminders.length) {
      setActiveIdx(0);
    }
  }, [activeIdx, activeReminders.length]);

  if (!isEligibleStaff || isOnPresensiPage || activeReminders.length === 0 || !userId) {
    return null;
  }

  const currentReminder = activeReminders[activeIdx] || activeReminders[0];
  const effectivePhase = currentReminder.phase;
  const isUrgent = effectivePhase === 'closing_soon';

  const serverNow = nowMs + serverOffsetMs;
  const closeMs = new Date(currentReminder.checkinCloseAt).getTime();
  const remainingMs = Math.max(0, closeMs - serverNow);
  const remainingMinutesLive = Math.max(1, Math.ceil(remainingMs / 60_000));
  const countdownText = formatHmsCountdown(remainingMs);

  const isDismissed =
    !forceOpenFromPill && readDismissed(userId, currentReminder.eventId, effectivePhase);

  const handleGoCheckIn = () => {
    writeDismissed(userId, currentReminder.eventId, effectivePhase, true);
    setForceOpenFromPill(false);
    setDismissTick((v) => v + 1);
    navigate(`/dashboard/presensi-kegiatan?focusEventId=${encodeURIComponent(currentReminder.eventId)}`);
  };

  const handleDismiss = () => {
    writeDismissed(userId, currentReminder.eventId, effectivePhase, true);
    setForceOpenFromPill(false);
    setDismissTick((v) => v + 1);
  };

  if (isDismissed) {
    return (
      <button
        type="button"
        onClick={() => setForceOpenFromPill(true)}
        className={`fixed top-[68px] sm:top-[74px] right-3 sm:right-5 z-[9000] px-3 py-1.5 rounded-full text-[11px] font-extrabold text-white shadow-lg flex items-center gap-1.5 border active:scale-95 transition-transform print:hidden ${
          isUrgent
            ? 'bg-amber-700 border-amber-300/80 shadow-amber-700/30 animate-pulse'
            : 'bg-emerald-800 border-emerald-400/70 shadow-emerald-800/30'
        }`}
        aria-label="Buka pengingat presensi kegiatan eksternal"
      >
        {isUrgent ? <AlertTriangle size={13} /> : <MapPin size={13} />}
        <span>
          {isUrgent
            ? `Presensi Tutup ${remainingMinutesLive}m`
            : 'Presensi Dibuka'}
        </span>
        <span className="font-mono text-[10px] bg-black/20 px-1.5 py-0.5 rounded-md tabular-nums">
          {countdownText}
        </span>
      </button>
    );
  }

  return (
    <div
      className="fixed inset-0 z-[9500] flex flex-col items-center justify-start pt-4 sm:pt-7 px-3.5 bg-[#05140F]/65 backdrop-blur-sm animate-in fade-in duration-200 print:hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ext-att-reminder-title"
      data-mp-modal="true"
      onClick={handleDismiss}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[390px] rounded-[22px] bg-white dark:bg-[#13221C] text-slate-900 dark:text-slate-50 border border-[#DCE5E0] dark:border-[#273B31] shadow-2xl overflow-hidden animate-in slide-in-from-top-3 duration-200"
      >
        <div className="p-4 sm:p-5">
          {/* Header Row (Prototype A: Compact Spotlight) */}
          <div className="flex items-start gap-3">
            <div
              className={`w-11 h-11 rounded-[14px] text-white flex items-center justify-center shrink-0 shadow-sm ${
                isUrgent ? 'bg-amber-600' : 'bg-emerald-600'
              }`}
            >
              {isUrgent ? <AlertTriangle size={20} /> : <MapPin size={20} />}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${
                    isUrgent
                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200'
                      : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                  }`}
                >
                  <span>{isUrgent ? '⚠' : '●'}</span>
                  <span>
                    {isUrgent
                      ? `Segera Berakhir (< ${currentReminder.closingReminderMinutes} Menit)`
                      : 'Presensi Baru Dibuka'}
                  </span>
                </span>

                {activeReminders.length > 1 && (
                  <div className="inline-flex items-center gap-1 text-[10.5px] font-bold text-slate-500 dark:text-slate-400">
                    <button
                      type="button"
                      onClick={() =>
                        setActiveIdx((idx) => (idx - 1 + activeReminders.length) % activeReminders.length)
                      }
                      className="p-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                      aria-label="Kegiatan sebelumnya"
                    >
                      <ChevronLeft size={14} />
                    </button>
                    <span className="tabular-nums">
                      {activeIdx + 1}/{activeReminders.length}
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveIdx((idx) => (idx + 1) % activeReminders.length)}
                      className="p-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                      aria-label="Kegiatan berikutnya"
                    >
                      <ChevronRight size={14} />
                    </button>
                  </div>
                )}
              </div>

              <h3
                id="ext-att-reminder-title"
                className="mt-1.5 text-[15px] font-extrabold tracking-tight leading-snug text-slate-900 dark:text-white"
              >
                {currentReminder.title}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-snug">
                Lokasi:{' '}
                <strong className="font-bold text-slate-800 dark:text-slate-100">
                  {currentReminder.locationName}
                </strong>
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-snug tabular-nums">
                Jadwal Presensi:{' '}
                <strong className="font-bold text-slate-800 dark:text-slate-100">
                  {currentReminder.openHmWita} – {currentReminder.closeHmWita} WITA
                </strong>
              </p>
            </div>
          </div>

          {/* Countdown Timer Strip */}
          <div
            className={`mt-3.5 px-3.5 py-2.5 rounded-[13px] border flex items-center justify-between gap-2 text-xs ${
              isUrgent
                ? 'bg-amber-50/90 border-amber-200 dark:bg-amber-500/10 dark:border-amber-500/35'
                : 'bg-[#F2F6F4] border-[#DCE5E0] dark:bg-[#182921] dark:border-[#273B31]'
            }`}
          >
            <span className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
              <Clock size={14} className={isUrgent ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'} />
              <span>
                {isUrgent ? 'Anda belum presensi! Sisa waktu:' : 'Sisa waktu presensi:'}
              </span>
            </span>
            <span
              className={`font-extrabold text-sm font-mono tabular-nums ${
                isUrgent ? 'text-amber-700 dark:text-amber-300' : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              {countdownText}
            </span>
          </div>

          {/* Primary CTA */}
          <button
            type="button"
            onClick={handleGoCheckIn}
            className={`w-full min-h-[46px] mt-3.5 px-4 rounded-[14px] text-white text-xs sm:text-[13px] font-extrabold flex items-center justify-center gap-2 shadow-lg active:scale-[0.98] transition-all ${
              isUrgent
                ? 'bg-gradient-to-r from-amber-700 to-amber-600 shadow-amber-600/25 hover:opacity-95'
                : 'bg-gradient-to-r from-[#065F46] to-[#059669] shadow-emerald-600/25 hover:opacity-95'
            }`}
          >
            <span>Isi Presensi Kegiatan Sekarang</span>
            <ArrowRight size={15} />
          </button>

          {/* Secondary Subtle Dismiss */}
          <button
            type="button"
            onClick={handleDismiss}
            className="w-full min-h-[36px] mt-1.5 rounded-xl text-xs font-bold text-slate-500 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-[#182921] transition-colors"
          >
            Tutup Pengingat
          </button>
        </div>
      </div>
    </div>
  );
};
