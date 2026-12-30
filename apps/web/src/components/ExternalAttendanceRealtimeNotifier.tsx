import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapPin } from 'lucide-react';
import { toast } from 'sonner';
import { API_BASE_URL } from '../lib/api';

interface SseAttendanceEventPayload {
  id?: string;
  eventId: string;
  actorName: string;
  eventTitle: string;
  timeLabelWita: string;
  notifType: string;
  message: string;
}

/**
 * Listener SSE Real-Time untuk seluruh staf MandaApp:
 * - Pimpinan & Admin menerima floating toast saat pegawai presensi / mengajukan verifikasi manual.
 * - Seluruh Guru & Pegawai menerima event push pengingat presensi kegiatan (`ext_attendance_reminder`)
 *   yang diteruskan ke overlay Prototype A (`ExternalAttendanceReminderModal`).
 */
export const ExternalAttendanceRealtimeNotifier: React.FC<{ role?: string | null }> = ({ role }) => {
  const navigate = useNavigate();

  useEffect(() => {
    if (!role || role === 'orang_tua') {
      return;
    }

    const isSupervisor = ['admin', 'kepala_madrasah', 'wakil_kepala'].includes(role);
    let source: EventSource | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let disposed = false;

    const connect = () => {
      if (disposed || typeof EventSource === 'undefined') return;
      try {
        source = new EventSource(`${API_BASE_URL}/external-attendance/notifications/stream`, {
          withCredentials: true,
        });

        source.addEventListener('ext_attendance_notif', (evt) => {
          if (!isSupervisor) return;
          try {
            const data = JSON.parse((evt as MessageEvent).data) as SseAttendanceEventPayload;
            toast.custom(
              (toastId) => (
                <button
                  type="button"
                  onClick={() => {
                    toast.dismiss(toastId);
                    const target = data.eventId
                      ? `/dashboard/presensi-kegiatan?eventId=${encodeURIComponent(data.eventId)}`
                      : '/dashboard/presensi-kegiatan';
                    navigate(target);
                  }}
                  className="w-full max-w-sm rounded-2xl border border-emerald-200 dark:border-emerald-800/70 bg-white dark:bg-[#121D18] p-3.5 shadow-xl text-left flex items-start gap-3 hover:bg-emerald-50/40 transition-colors"
                >
                  <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                    <MapPin size={18} />
                  </div>
                  <div className="min-w-0 flex-1 text-xs">
                    <p className="font-extrabold text-emerald-800 dark:text-emerald-300">
                      {data.notifType === 'manual_request'
                        ? 'Pengajuan Verifikasi Manual Baru'
                        : 'Presensi Kegiatan Masuk'}
                    </p>
                    <p className="text-text-primary dark:text-text-darkPrimary font-medium mt-0.5 leading-snug">
                      {data.message}
                    </p>
                    <p className="text-[10px] text-primary font-bold mt-1">
                      Ketuk untuk lihat rincian →
                    </p>
                  </div>
                </button>
              ),
              { duration: 7500 }
            );
          } catch {
            // ignore malformed event
          }
        });

        source.addEventListener('ext_attendance_reminder', (evt) => {
          try {
            const data = JSON.parse((evt as MessageEvent).data);
            window.dispatchEvent(
              new CustomEvent('mandaapp:ext-reminder-push', { detail: data })
            );
          } catch {
            // ignore malformed reminder event
          }
        });

        source.onerror = () => {
          source?.close();
          source = null;
          if (!disposed) {
            reconnectTimer = setTimeout(connect, 10_000);
          }
        };
      } catch {
        // ignore unsupported browser EventSource error
      }
    };

    connect();
    return () => {
      disposed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      source?.close();
    };
  }, [role, navigate]);

  return null;
};
