import React, { useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Breadcrumbs } from '@mandaapp/ui';
import {
  AlertTriangle,
  BookTemplate,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  CloudOff,
  FileCheck2,
  FileSpreadsheet,
  HelpCircle,
  History,
  LayoutDashboard,
  RefreshCw,
  Settings as SettingsIcon,
  Sparkles,
  StickyNote,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { LkhProvider, useLkh } from '../../hooks/api/useLkh';
import type { LkhConflictItem } from './types';

export const LKH_TABS = [
  { key: 'dashboard', label: 'Dashboard', href: '/dashboard/lkh-generator', exact: true, icon: <LayoutDashboard size={15} /> },
  { key: 'buat', label: 'Generator LKH', href: '/dashboard/lkh-generator/buat', icon: <Sparkles size={15} /> },
  { key: 'agenda', label: 'Agenda', href: '/dashboard/lkh-generator/agenda', icon: <CalendarDays size={15} /> },
  { key: 'tugas', label: 'Tugas', href: '/dashboard/lkh-generator/tugas', icon: <ClipboardList size={15} /> },
  { key: 'template', label: 'Template', href: '/dashboard/lkh-generator/template', icon: <BookTemplate size={15} /> },
  { key: 'catatan', label: 'Catatan', href: '/dashboard/lkh-generator/catatan', icon: <StickyNote size={15} /> },
  { key: 'riwayat', label: 'Riwayat', href: '/dashboard/lkh-generator/riwayat', icon: <History size={15} /> },
  { key: 'laporan', label: 'Ekspor', href: '/dashboard/lkh-generator/laporan', icon: <FileSpreadsheet size={15} /> },
  { key: 'pengaturan', label: 'Pengaturan', href: '/dashboard/lkh-generator/pengaturan', icon: <SettingsIcon size={15} /> },
  { key: 'bantuan', label: 'Bantuan', href: '/dashboard/lkh-generator/bantuan', icon: <HelpCircle size={15} /> },
];

export const SyncStatusPill: React.FC<{ variant?: 'default' | 'glass' }> = ({ variant = 'default' }) => {
  const { syncSnap, triggerSync } = useLkh();
  const isGlass = variant === 'glass';

  const statusMeta = (() => {
    if (!syncSnap.isOnline) {
      return {
        label: syncSnap.totalUnsynced > 0 ? `Offline (${syncSnap.totalUnsynced} lokal)` : 'Mode Offline',
        cls: isGlass
          ? 'bg-amber-400/20 text-white border-white/25'
          : 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/50',
        icon: <WifiOff size={13} className="shrink-0" />,
      };
    }
    if (syncSnap.status === 'syncing') {
      return {
        label: 'Menyinkronkan...',
        cls: isGlass
          ? 'bg-white/20 text-white border-white/30'
          : 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800/50',
        icon: <RefreshCw size={13} className="shrink-0 animate-spin" />,
      };
    }
    if (syncSnap.status === 'error' || syncSnap.failed > 0) {
      return {
        label: `Gagal (${syncSnap.failed || syncSnap.totalUnsynced})`,
        cls: isGlass
          ? 'bg-rose-500/40 text-white border-rose-200/40'
          : 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/50',
        icon: <AlertTriangle size={13} className="shrink-0" />,
      };
    }
    if (syncSnap.totalUnsynced > 0) {
      return {
        label: `Pending (${syncSnap.totalUnsynced})`,
        cls: isGlass
          ? 'bg-amber-400/25 text-white border-white/25'
          : 'bg-orange-50 text-orange-800 border-orange-200 dark:bg-orange-950/50 dark:text-orange-300 dark:border-orange-800/50',
        icon: <CloudOff size={13} className="shrink-0" />,
      };
    }
    return {
      label: 'Tersinkronisasi',
      cls: isGlass
        ? 'bg-white/15 text-white border-white/25'
        : 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/50',
      icon: <CheckCircle2 size={13} className="shrink-0" />,
    };
  })();

  return (
    <div className="flex items-center gap-1.5 flex-wrap">
      <span
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold border ${
          isGlass
            ? syncSnap.isOnline
              ? 'bg-white/15 text-white border-white/25'
              : 'bg-black/25 text-white/90 border-white/20'
            : syncSnap.isOnline
            ? 'bg-emerald-50/70 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/40'
            : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
        }`}
      >
        {syncSnap.isOnline ? <Wifi size={11} /> : <WifiOff size={11} />}
        <span>{syncSnap.isOnline ? 'Online' : 'Offline'}</span>
      </span>

      <button
        type="button"
        onClick={triggerSync}
        title={syncSnap.lastSyncDateIso ? `Sinkron terakhir: ${new Date(syncSnap.lastSyncDateIso).toLocaleString('id-ID')}` : 'Klik untuk sinkronisasi manual'}
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold border transition-all active:scale-95 ${statusMeta.cls}`}
      >
        {statusMeta.icon}
        <span>{statusMeta.label}</span>
        {syncSnap.isOnline && syncSnap.status !== 'syncing' && (
          <RefreshCw size={10} className="opacity-75 ml-0.5" />
        )}
      </button>
    </div>
  );
};

const ConflictResolutionModal: React.FC<{
  conflicts: LkhConflictItem[];
  onClose: () => void;
}> = ({ conflicts, onClose }) => {
  const { resolveConflict } = useLkh();
  const [busyUid, setBusyUid] = useState<string | null>(null);

  if (conflicts.length === 0) return null;

  const handleResolve = async (c: LkhConflictItem, choice: 'local' | 'server' | 'both') => {
    setBusyUid(c.clientUid);
    try {
      await resolveConflict(c, choice);
    } finally {
      setBusyUid(null);
    }
  };

  return (
    <div className="mp-mobile-overlay-center fixed inset-0 z-[120] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-3xl max-w-lg w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#DCE5E0] dark:border-[#273B31] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
              <AlertTriangle size={18} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-text-primary dark:text-text-darkPrimary">
                Konflik Sinkronisasi ({conflicts.length})
              </h3>
              <p className="text-xs text-text-secondary dark:text-text-darkSecondary">
                Data berubah di perangkat lain. Pilih versi yang ingin dipertahankan.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center"
            aria-label="Tutup dialog konflik"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-3 custom-scrollbar">
          {conflicts.map((c) => {
            const title =
              c.local?.kegiatan || c.local?.title || c.local?.namaTugas || c.local?.activityTitle || c.entity;
            const localDesc =
              c.local?.uraian || c.local?.content || c.local?.description || '-';
            const serverDesc =
              c.server?.uraian || c.server?.content || c.server?.description || '-';
            const isBusy = busyUid === c.clientUid;
            return (
              <div
                key={`${c.entity}-${c.clientUid}`}
                className="rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] p-3.5 space-y-2.5 bg-[#F2F6F4]/60 dark:bg-[#182921]/60"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-text-primary dark:text-text-darkPrimary truncate">
                    {title}
                  </span>
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                    {c.entity}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <div className="bg-white dark:bg-[#121D18] rounded-xl p-2.5 border border-emerald-200 dark:border-emerald-900/50">
                    <p className="font-bold text-emerald-700 dark:text-emerald-400 text-[11px] mb-1">
                      Versi Perangkat Ini
                    </p>
                    <p className="text-text-secondary line-clamp-3">{localDesc}</p>
                  </div>
                  <div className="bg-white dark:bg-[#121D18] rounded-xl p-2.5 border border-blue-200 dark:border-blue-900/50">
                    <p className="font-bold text-blue-700 dark:text-blue-400 text-[11px] mb-1">
                      Versi Server
                    </p>
                    <p className="text-text-secondary line-clamp-3">{serverDesc}</p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleResolve(c, 'local')}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    Pakai Perangkat
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleResolve(c, 'server')}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    Pakai Server
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleResolve(c, 'both')}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold bg-gray-200 dark:bg-gray-700 text-text-primary dark:text-white disabled:opacity-50"
                  >
                    Simpan Keduanya
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

const LkhShellInner: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { bootstrap, entries, syncSnap, loading } = useLkh();
  const [showConflicts, setShowConflicts] = useState(false);

  const activeTab = LKH_TABS.find((t) =>
    t.exact ? location.pathname === t.href : location.pathname.startsWith(t.href)
  ) || LKH_TABS[0];

  const now = new Date();
  const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
  const todayFormatted = now.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const todayEntries = entries.filter((e) => e.entryDate === todayIso);
  const todaySavedCount = todayEntries.filter((e) => e.status === 'saved').length;
  const todayDraftCount = todayEntries.filter((e) => e.status === 'draft').length;

  return (
    <div className="max-w-7xl mx-auto flex flex-col gap-3 md:gap-4 print:max-w-none print:m-0">
      <div className="print:hidden space-y-2.5">
        <div className="hidden lg:block">
          <Breadcrumbs
            items={[
              { label: 'Dashboard', href: '/dashboard' },
              { label: 'LKH Generator', href: '/dashboard/lkh-generator' },
              ...(activeTab.key !== 'dashboard' ? [{ label: activeTab.label }] : []),
            ]}
            onNavigate={(href) => navigate(href)}
          />
        </div>

        {/* Desktop Header Bar (unchanged for desktop) */}
        <div className="hidden lg:flex bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-2xl px-3.5 py-2.5 shadow-sm flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-teal-500 to-emerald-600 text-white flex items-center justify-center shrink-0 shadow-sm">
              <FileCheck2 size={18} />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-extrabold text-text-primary dark:text-text-darkPrimary truncate leading-tight">
                {activeTab.key === 'dashboard' ? 'LKH Generator' : activeTab.label}
              </h1>
              <p className="text-[11px] text-text-secondary dark:text-text-darkSecondary truncate">
                {loading && !bootstrap
                  ? 'Memuat identitas pegawai...'
                  : bootstrap?.employee
                  ? `${bootstrap.employee.name} • NIP. ${bootstrap.employee.nip}`
                  : `${bootstrap?.user?.name || 'Pegawai'} • Belum tertaut NIP pegawai`}
              </p>
            </div>
          </div>

          <SyncStatusPill />
        </div>

        {/* Mobile Compact Date & Status Banner (adopts Hero gradient style cleanly without redundant LKH title/nama/NIP) */}
        <div className="lg:hidden rounded-2xl bg-gradient-to-br from-[#0F766E] via-[#059669] to-[#1D4ED8] px-3.5 py-3 text-white shadow-md shadow-emerald-950/15 space-y-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-white/15 text-[11px] font-bold backdrop-blur-sm">
              {todayFormatted}
            </span>
            <SyncStatusPill variant="glass" />
          </div>
          <p className="text-xs text-white/95 font-medium leading-relaxed">
            {todayEntries.length > 0
              ? `Hari ini tercatat ${todaySavedCount} aktivitas tersimpan & ${todayDraftCount} draft.`
              : 'Belum ada aktivitas LKH hari ini. Susun laporan Anda dengan cepat dari agenda, jadwal, atau tugas.'}
          </p>
        </div>

        {/* NIP Link Reminder Banner when account isn't linked to employees table */}
        {!loading && bootstrap && !bootstrap.employee && (
          <div className="rounded-2xl border border-amber-200 dark:border-amber-800/50 bg-amber-50/90 dark:bg-amber-950/30 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs text-amber-800 dark:text-amber-200">
            <div className="flex items-center gap-2 min-w-0">
              <AlertTriangle size={15} className="shrink-0 text-amber-600" />
              <span className="leading-snug">
                Akun belum tertaut NIP pada Data Pegawai MandaApp. Tautkan NIP di menu Profil agar jadwal mengajar, tugas tambahan KBM, dan identitas laporan terisi otomatis.
              </span>
            </div>
            <button
              type="button"
              onClick={() => navigate('/dashboard/lkh-generator/pengaturan')}
              className="shrink-0 px-2.5 py-1.5 rounded-xl bg-amber-600 text-white font-bold text-[11px] hover:bg-amber-700"
            >
              Atur Identitas
            </button>
          </div>
        )}

        {/* Conflict Alert Banner */}
        {syncSnap.conflicts.length > 0 && (
          <div className="rounded-2xl border border-rose-200 dark:border-rose-800/50 bg-rose-50 dark:bg-rose-950/30 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs text-rose-800 dark:text-rose-200">
            <div className="flex items-center gap-2">
              <AlertTriangle size={15} className="shrink-0 text-rose-600" />
              <span className="font-semibold">
                {syncSnap.conflicts.length} data LKH mengalami konflik versi saat sinkronisasi.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowConflicts(true)}
              className="shrink-0 px-3 py-1.5 rounded-xl bg-rose-600 text-white font-bold text-[11px] hover:bg-rose-700"
            >
              Selesaikan Konflik
            </button>
          </div>
        )}
      </div>

      {/* Sub-page Outlet */}
      <Outlet />

      {showConflicts && (
        <ConflictResolutionModal
          conflicts={syncSnap.conflicts}
          onClose={() => setShowConflicts(false)}
        />
      )}
    </div>
  );
};

export const LkhModuleShell: React.FC = () => (
  <LkhProvider>
    <LkhShellInner />
  </LkhProvider>
);
