import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarRange, MapPin, ShieldCheck, Users } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { showNavigationNotice } from '@/lib/pendingRedirect';
import { AdminEventsAndLocationsTab } from './AdminEventsAndLocationsTab';
import { DevicesAndSecurityTab } from './DevicesAndSecurityTab';
import { PimpinanMonitoringTab } from './PimpinanMonitoringTab';
import { StaffAttendanceView } from './StaffAttendanceView';

type MainTab = 'staff' | 'monitoring' | 'events_locations' | 'security';

export const ExternalAttendancePage: React.FC = () => {
  const { user } = useAuth();
  const role = user?.role || '';
  const isAdmin = role === 'admin';
  const isSupervisor = ['admin', 'kepala_madrasah', 'wakil_kepala'].includes(role);

  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState<MainTab>('staff');
  const [monitorEventId, setMonitorEventId] = useState<string | null>(null);
  const [focusEventId, setFocusEventId] = useState<string | null>(null);

  useEffect(() => {
    const evId = searchParams.get('eventId');
    const focusId = searchParams.get('focusEventId');
    if (focusId) {
      setFocusEventId(focusId);
      setActiveTab('staff');
    } else if (evId) {
      if (isSupervisor) {
        setMonitorEventId(evId);
        setActiveTab('monitoring');
      } else if (role) {
        showNavigationNotice(
          'error',
          'Akses ditolak: Anda tidak memiliki hak akses monitoring pimpinan pada kegiatan ini.',
          'ext-attendance-monitor-denied'
        );
        const next = new URLSearchParams(searchParams);
        next.delete('eventId');
        setSearchParams(next, { replace: true });
      }
    }
  }, [isSupervisor, role, searchParams, setSearchParams]);

  const handleFocusConsumed = useCallback(() => {
    setFocusEventId(null);
    if (searchParams.get('focusEventId')) {
      const next = new URLSearchParams(searchParams);
      next.delete('focusEventId');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  return (
    <div className="space-y-4 max-w-6xl mx-auto">
      {/* Header Hero */}
      <div className="rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] bg-gradient-to-r from-[#0a241d] via-[#0e3429] to-[#059669] text-white p-4 sm:p-5 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-white/15 backdrop-blur-sm border border-white/20 flex items-center justify-center shrink-0">
              <MapPin size={22} className="text-emerald-200" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-extrabold tracking-tight">
                Presensi Kegiatan Eksternal
              </h1>
              <p className="text-xs text-emerald-100/90 mt-0.5 leading-relaxed">
                Sistem kehadiran kegiatan dinas luar madrasah dengan validasi geofence server,
                anti-fake GPS, Hardware Device Binding, dan selfie kamera langsung.
              </p>
            </div>
          </div>
          <span className="self-start sm:self-center px-3 py-1 rounded-full bg-white/15 border border-white/20 text-[11px] font-bold shrink-0">
            Zona Waktu Resmi: WITA
          </span>
        </div>

        {isSupervisor && (
          <div className="mt-4 pt-3 border-t border-white/15 flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => setActiveTab('staff')}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${
                activeTab === 'staff'
                  ? 'bg-white text-[#0a241d] shadow-sm'
                  : 'bg-white/10 text-emerald-50 hover:bg-white/20'
              }`}
            >
              Presensi Saya
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('monitoring')}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap flex items-center gap-1.5 transition-colors ${
                activeTab === 'monitoring'
                  ? 'bg-white text-[#0a241d] shadow-sm'
                  : 'bg-white/10 text-emerald-50 hover:bg-white/20'
              }`}
            >
              <Users size={14} />
              <span>Monitoring &amp; Laporan PDF</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('events_locations')}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap flex items-center gap-1.5 transition-colors ${
                activeTab === 'events_locations'
                  ? 'bg-white text-[#0a241d] shadow-sm'
                  : 'bg-white/10 text-emerald-50 hover:bg-white/20'
              }`}
            >
              <CalendarRange size={14} />
              <span>{isSupervisor ? 'Kelola Kegiatan & Lokasi' : 'Jadwal & Lokasi'}</span>
            </button>
            {isSupervisor && (
              <button
                type="button"
                onClick={() => setActiveTab('security')}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap flex items-center gap-1.5 transition-colors ${
                  activeTab === 'security'
                    ? 'bg-white text-[#0a241d] shadow-sm'
                    : 'bg-white/10 text-emerald-50 hover:bg-white/20'
                }`}
              >
                <ShieldCheck size={14} />
                <span>Perangkat &amp; Keamanan</span>
              </button>
            )}
          </div>
        )}
      </div>

      {activeTab === 'staff' && user && (
        <StaffAttendanceView
          userId={user.id}
          userName={user.name}
          focusEventId={focusEventId}
          onFocusConsumed={handleFocusConsumed}
        />
      )}
      {activeTab === 'monitoring' && isSupervisor && (
        <PimpinanMonitoringTab initialEventId={monitorEventId} />
      )}
      {activeTab === 'events_locations' && isSupervisor && (
        <AdminEventsAndLocationsTab
          isAdmin={isSupervisor}
          onSelectEventForMonitor={(eventId) => {
            setMonitorEventId(eventId);
            setActiveTab('monitoring');
          }}
        />
      )}
      {activeTab === 'security' && isSupervisor && <DevicesAndSecurityTab />}
    </div>
  );
};

export default ExternalAttendancePage;
