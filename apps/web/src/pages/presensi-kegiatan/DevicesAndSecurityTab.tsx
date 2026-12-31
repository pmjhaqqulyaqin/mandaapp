import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  HardDrive,
  ImageOff,
  KeyRound,
  RefreshCw,
  RotateCcw,
  Save,
  Shield,
  Smartphone,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { extAttendanceApi } from './api';
import type {
  ExtDeviceBindingLogItem,
  ExtPhotoStorageEventBreakdown,
  ExtPhotoStorageStats,
  ExtRegisteredDeviceItem,
  ExtSecuritySettings,
} from './types';

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const DevicesAndSecurityTab: React.FC = () => {
  const [subTab, setSubTab] = useState<'devices' | 'logs' | 'settings' | 'storage'>('devices');
  const [loading, setLoading] = useState(true);
  const [devices, setDevices] = useState<ExtRegisteredDeviceItem[]>([]);
  const [logs, setLogs] = useState<ExtDeviceBindingLogItem[]>([]);
  const [settings, setSettings] = useState<ExtSecuritySettings | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  // Storage stats & photo archive cleanup state
  const [storageStats, setStorageStats] = useState<ExtPhotoStorageStats | null>(null);
  const [storageActionBusy, setStorageActionBusy] = useState<'optimize' | 'retention' | 'purge' | null>(null);
  const [purgeConfirmEvent, setPurgeConfirmEvent] = useState<ExtPhotoStorageEventBreakdown | null>(null);

  // Action reason modal for block / reset
  const [actionTarget, setActionTarget] = useState<{
    device: ExtRegisteredDeviceItem;
    mode: 'block' | 'reset';
  } | null>(null);
  const [actionReason, setActionReason] = useState('');
  const [actionBusy, setActionBusy] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [devRes, setRes, statsRes] = await Promise.all([
        extAttendanceApi.listDevices(),
        extAttendanceApi.getSettings(),
        extAttendanceApi.getStorageStats().catch(() => null),
      ]);
      setDevices(devRes.devices);
      setLogs(devRes.logs);
      setSettings(setRes);
      if (statsRes) setStorageStats(statsRes);
    } catch (err: any) {
      toast.error(err?.message || 'Gagal memuat manajemen perangkat dan keamanan.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleApproveDevice = async (d: ExtRegisteredDeviceItem) => {
    try {
      await extAttendanceApi.approveDevice(d.id, 'Disetujui Administrator');
      toast.success(`Perangkat ${d.employeeName || d.userName} diaktifkan.`);
      await loadAll();
    } catch (err: any) {
      toast.error(err?.message || 'Gagal menyetujui perangkat.');
    }
  };

  const handleConfirmAction = async () => {
    if (!actionTarget) return;
    if (actionReason.trim().length < 5) {
      toast.error('Alasan wajib diisi minimal 5 karakter sebagai jejak audit.');
      return;
    }
    setActionBusy(true);
    try {
      if (actionTarget.mode === 'block') {
        await extAttendanceApi.blockDevice(actionTarget.device.id, actionReason.trim());
        toast.success('Perangkat berhasil diblokir.');
      } else {
        await extAttendanceApi.resetDevice(actionTarget.device.id, actionReason.trim());
        toast.success('Ikatan perangkat (Device Binding) berhasil direset.');
      }
      setActionTarget(null);
      setActionReason('');
      await loadAll();
    } catch (err: any) {
      toast.error(err?.message || 'Gagal memproses aksi perangkat.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSavingSettings(true);
    try {
      const updated = await extAttendanceApi.updateSettings(settings);
      setSettings(updated);
      toast.success('Kebijakan keamanan & privasi berhasil diperbarui.');
    } catch (err: any) {
      toast.error(err?.message || 'Gagal menyimpan kebijakan keamanan.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleRunRetention = async () => {
    setStorageActionBusy('retention');
    try {
      const res = await extAttendanceApi.runRetentionCleanup();
      toast.success(
        `Retensi selesai: ${res.deletedFiles} foto & ${res.deletedOrphans || 0} file yatim dihapus, ${res.purgedRecords} koordinat disamarkan (${formatBytes(res.freedBytes || 0)} dibebaskan).`
      );
      const freshStats = await extAttendanceApi.getStorageStats().catch(() => null);
      if (freshStats) setStorageStats(freshStats);
    } catch (err: any) {
      toast.error(err?.message || 'Gagal menjalankan pembersihan retensi.');
    } finally {
      setStorageActionBusy(null);
    }
  };

  const handleOptimizeLegacyPhotos = async () => {
    setStorageActionBusy('optimize');
    try {
      const res = await extAttendanceApi.optimizeLegacyPhotos();
      if (res.candidates === 0) {
        toast.info('Seluruh foto selfie di disk sudah menggunakan format WebP hemat ruang.');
      } else {
        toast.success(
          `Optimasi selesai: ${res.convertedCount} foto diubah ke WebP (hemat ${formatBytes(res.savedBytes)} dari ${formatBytes(res.beforeBytes)}).`
        );
      }
      const freshStats = await extAttendanceApi.getStorageStats().catch(() => null);
      if (freshStats) setStorageStats(freshStats);
    } catch (err: any) {
      toast.error(err?.message || 'Gagal mengoptimalkan foto ke WebP.');
    } finally {
      setStorageActionBusy(null);
    }
  };

  const handleConfirmPurgeEventPhotos = async () => {
    if (!purgeConfirmEvent) return;
    setStorageActionBusy('purge');
    try {
      const res = await extAttendanceApi.purgeEventPhotos(purgeConfirmEvent.eventId);
      toast.success(
        `${res.deletedPhotos || 0} foto arsip kegiatan "${purgeConfirmEvent.title}" berhasil dihapus (${formatBytes(res.freedBytes)} dibebaskan). Status hadir & laporan tetap utuh.`
      );
      setPurgeConfirmEvent(null);
      const freshStats = await extAttendanceApi.getStorageStats().catch(() => null);
      if (freshStats) setStorageStats(freshStats);
    } catch (err: any) {
      toast.error(err?.message || 'Gagal menghapus arsip foto kegiatan.');
    } finally {
      setStorageActionBusy(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="inline-flex flex-wrap p-1 rounded-xl bg-[#EEF3F0] dark:bg-[#182921] border border-[#DCE5E0] dark:border-[#273B31] gap-0.5">
          <button
            type="button"
            onClick={() => setSubTab('devices')}
            className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 ${
              subTab === 'devices'
                ? 'bg-white dark:bg-[#121D18] text-primary shadow-sm'
                : 'text-text-secondary'
            }`}
          >
            <Smartphone size={14} />
            <span>
              Perangkat ({devices.filter((d) => d.status === 'pending').length} Pending)
            </span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('logs')}
            className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 ${
              subTab === 'logs'
                ? 'bg-white dark:bg-[#121D18] text-primary shadow-sm'
                : 'text-text-secondary'
            }`}
          >
            <KeyRound size={14} />
            <span>Riwayat Audit ({logs.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('settings')}
            className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 ${
              subTab === 'settings'
                ? 'bg-white dark:bg-[#121D18] text-primary shadow-sm'
                : 'text-text-secondary'
            }`}
          >
            <Shield size={14} />
            <span>Kebijakan Keamanan</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('storage')}
            className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 ${
              subTab === 'storage'
                ? 'bg-white dark:bg-[#121D18] text-primary shadow-sm'
                : 'text-text-secondary'
            }`}
          >
            <HardDrive size={14} />
            <span>
              Arsip Foto &amp; Disk
              {storageStats ? ` (${formatBytes(storageStats.totalBytes)})` : ''}
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={loadAll}
          className="min-h-[38px] px-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] text-xs font-bold flex items-center gap-1.5"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          <span>Muat Ulang</span>
        </button>
      </div>

      {/* DEVICES TAB */}
      {subTab === 'devices' && (
        <div className="space-y-2.5">
          {devices.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] p-8 text-center text-xs text-text-secondary">
              Belum ada perangkat Android guru/pegawai yang terdaftar.
            </div>
          ) : (
            devices.map((d) => (
              <div
                key={d.id}
                className="rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-sm"
              >
                <div className="space-y-1 text-xs min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        d.status === 'active'
                          ? 'bg-emerald-100 text-emerald-800'
                          : d.status === 'pending'
                          ? 'bg-amber-100 text-amber-800'
                          : d.status === 'blocked'
                          ? 'bg-red-100 text-red-800'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {d.status}
                    </span>
                    <span className="font-mono text-[11px] text-primary font-bold">
                      {d.maskedKey}
                    </span>
                    {d.keyAttestationLevel && (
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[10px]">
                        Keystore: {d.keyAttestationLevel}
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-bold text-text-primary dark:text-text-darkPrimary">
                    {d.employeeName || d.userName} ({d.userEmail})
                  </p>
                  <p className="text-text-secondary">
                    {d.deviceModel || 'Android'} • {d.osVersion || '-'} • App v{d.appVersion || '-'}
                  </p>
                  {d.registrationReason && (
                    <p className="text-[11px] text-text-secondary italic">
                      Keterangan: {d.registrationReason}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                  {d.status === 'pending' && (
                    <button
                      type="button"
                      onClick={() => handleApproveDevice(d)}
                      className="min-h-[38px] px-3.5 rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center gap-1"
                    >
                      <CheckCircle2 size={14} />
                      <span>Setujui</span>
                    </button>
                  )}
                  {(d.status === 'active' || d.status === 'pending') && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setActionTarget({ device: d, mode: 'reset' });
                          setActionReason('');
                        }}
                        className="min-h-[38px] px-3 rounded-xl border border-amber-300 bg-amber-50 text-amber-800 text-xs font-bold flex items-center gap-1"
                      >
                        <RotateCcw size={13} />
                        <span>Reset Binding</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActionTarget({ device: d, mode: 'block' });
                          setActionReason('');
                        }}
                        className="min-h-[38px] px-3 rounded-xl border border-red-200 bg-red-50 text-red-700 text-xs font-bold flex items-center gap-1"
                      >
                        <Ban size={13} />
                        <span>Blokir</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* LOGS TAB */}
      {subTab === 'logs' && (
        <div className="rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] divide-y divide-[#DCE5E0] dark:divide-[#273B31]">
          {logs.length === 0 ? (
            <div className="p-8 text-center text-xs text-text-secondary">
              Belum ada catatan perubahan perangkat.
            </div>
          ) : (
            logs.map((l) => (
              <div key={l.id} className="p-3.5 text-xs flex items-start justify-between gap-3">
                <div>
                  <p className="font-bold">
                    {l.userName || l.userId} • <span className="text-primary">{l.action}</span>
                  </p>
                  <p className="text-text-secondary mt-0.5">{l.reason || '-'}</p>
                  <p className="text-[10px] font-mono text-text-secondary mt-0.5">
                    Lama: {l.oldKeyMasked || '-'} → Baru: {l.newKeyMasked || '-'}
                  </p>
                </div>
                <span className="text-[11px] text-text-secondary tabular-nums shrink-0">
                  {new Date(l.createdAt).toLocaleString('id-ID', { timeZone: 'Asia/Makassar' })}
                </span>
              </div>
            ))
          )}
        </div>
      )}

      {/* SECURITY SETTINGS TAB */}
      {subTab === 'settings' && settings && (
        <form
          onSubmit={handleSaveSettings}
          className="rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] p-5 space-y-5 text-xs shadow-sm"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="flex items-start gap-3 p-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] cursor-pointer">
              <input
                type="checkbox"
                checked={settings.requireDeviceBinding}
                onChange={(e) =>
                  setSettings({ ...settings, requireDeviceBinding: e.target.checked })
                }
                className="mt-0.5"
              />
              <div>
                <p className="font-bold text-sm">Wajib Device Binding (1 Akun = 1 HP)</p>
                <p className="text-text-secondary mt-0.5">
                  Menolak presensi dari HP yang tidak terdaftar atau terikat akun lain. Logout tidak
                  menghapus ikatan.
                </p>
              </div>
            </label>

            <label className="flex items-start gap-3 p-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] cursor-pointer">
              <input
                type="checkbox"
                checked={settings.autoApproveFirstDevice}
                onChange={(e) =>
                  setSettings({ ...settings, autoApproveFirstDevice: e.target.checked })
                }
                className="mt-0.5"
              />
              <div>
                <p className="font-bold text-sm">Otomatis Aktifkan HP Pertama (GTK Terhubung)</p>
                <p className="text-text-secondary mt-0.5">
                  Aktif bawaan: GTK yang sudah menautkan data pegawai otomatis aktif tanpa persetujuan
                  Admin saat mendaftarkan HP pertama (termasuk slot pasca-Reset Binding Admin) jika lolos
                  Play Integrity. Reset / ganti HP tetap wajib menghubungi Admin.
                </p>
              </div>
            </label>

            <div className="space-y-1">
              <label className="font-bold">Kebijakan Google Play Integrity</label>
              <select
                value={settings.playIntegrityPolicy}
                onChange={(e) =>
                  setSettings({ ...settings, playIntegrityPolicy: e.target.value as any })
                }
                className="w-full min-h-[40px] rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#182921] px-3"
              >
                <option value="require_device">
                  MEETS_DEVICE_INTEGRITY (Rekomendasi Produksi)
                </option>
                <option value="require_strong">
                  MEETS_STRONG_INTEGRITY (Ketat - Hanya HP bersertifikat hardware terbaru)
                </option>
                <option value="require_basic_or_review">
                  Izinkan Basic Integrity (Ditandai Perlu Pemeriksaan)
                </option>
                <option value="lenient_staging">
                  Mode Pengujian / Staging (Izinkan Emulator &amp; Debug Build tanpa Token Play)
                </option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="font-bold">Kebijakan Mock Location / Fake GPS</label>
              <select
                value={settings.mockLocationPolicy}
                onChange={(e) =>
                  setSettings({ ...settings, mockLocationPolicy: e.target.value as any })
                }
                className="w-full min-h-[40px] rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#182921] px-3"
              >
                <option value="reject">Tolak Keras (Wajib untuk Anti Fake GPS)</option>
                <option value="flag">Tandai Peringatan (Hanya untuk diagnosa teknis)</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="font-bold">Radius Bawaan Kegiatan (meter)</label>
              <input
                type="number"
                min={25}
                max={2000}
                value={settings.defaultRadiusMeters}
                onChange={(e) =>
                  setSettings({ ...settings, defaultRadiusMeters: Number(e.target.value) })
                }
                className="w-full min-h-[40px] rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#182921] px-3"
              />
            </div>

            <div className="space-y-1">
              <label className="font-bold">Batas Maksimal Akurasi GPS (meter)</label>
              <input
                type="number"
                min={5}
                max={300}
                value={settings.maxAccuracyMeters}
                onChange={(e) =>
                  setSettings({ ...settings, maxAccuracyMeters: Number(e.target.value) })
                }
                className="w-full min-h-[40px] rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#182921] px-3"
              />
            </div>

            <div className="space-y-1">
              <label className="font-bold">Maksimum Umur Lokasi / Location Freshness (detik)</label>
              <input
                type="number"
                min={5}
                max={180}
                value={settings.maxLocationAgeSeconds}
                onChange={(e) =>
                  setSettings({ ...settings, maxLocationAgeSeconds: Number(e.target.value) })
                }
                className="w-full min-h-[40px] rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#182921] px-3"
              />
            </div>

            <div className="space-y-1">
              <label className="font-bold">Retensi Foto Selfie &amp; Koordinat Mentah (hari - UU PDP)</label>
              <input
                type="number"
                min={7}
                max={730}
                value={settings.photoRetentionDays}
                onChange={(e) =>
                  setSettings({ ...settings, photoRetentionDays: Number(e.target.value) })
                }
                className="w-full min-h-[40px] rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#182921] px-3"
              />
              <p className="text-[11px] text-text-secondary">
                Rentang 7–730 hari (default 180 hari). Foto kedaluwarsa dihapus otomatis dari VPS.
              </p>
            </div>
          </div>

          {/* Pengingat Otomatis Peserta (2 Fase: Awal Buka & Menjelang Tutup) */}
          <div className="rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F8FAF9] dark:bg-[#16241E] p-4 space-y-3">
            <div>
              <p className="font-bold text-sm text-text-primary dark:text-text-darkPrimary">
                Pengingat Otomatis Presensi Kegiatan (In-App &amp; Push Notification HP)
              </p>
              <p className="text-text-secondary mt-0.5">
                Hanya dikirim kepada guru &amp; pegawai yang terundang namun belum melakukan presensi
                maupun pengajuan verifikasi manual.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.enableOpeningReminder ?? true}
                  onChange={(e) =>
                    setSettings({ ...settings, enableOpeningReminder: e.target.checked })
                  }
                  className="mt-0.5"
                />
                <div>
                  <p className="font-bold">Pengingat 1: Awal Presensi Dibuka</p>
                  <p className="text-text-secondary mt-0.5">
                    Muncul otomatis saat jendela presensi mulai aktif sesuai jadwal WITA.
                  </p>
                </div>
              </label>

              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.enableClosingReminder ?? true}
                  onChange={(e) =>
                    setSettings({ ...settings, enableClosingReminder: e.target.checked })
                  }
                  className="mt-0.5"
                />
                <div>
                  <p className="font-bold">Pengingat 2: Menjelang Batas Berakhir</p>
                  <p className="text-text-secondary mt-0.5">
                    Notifikasi mendesak khusus peserta yang belum presensi menjelang penutupan.
                  </p>
                </div>
              </label>
            </div>

            <div className="max-w-sm space-y-1">
              <label className="font-bold">
                Ambang Pengingat Menjelang Tutup (menit sebelum berakhir)
              </label>
              <input
                type="number"
                min={5}
                max={60}
                value={settings.closingReminderMinutes ?? 15}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    closingReminderMinutes: Number(e.target.value),
                  })
                }
                className="w-full min-h-[40px] rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#182921] px-3"
              />
              <p className="text-[11px] text-text-secondary">
                Rentang yang diizinkan: 5 – 60 menit (Default: 15 menit sebelum penutupan WITA).
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/40 p-3.5 text-xs space-y-1">
            <p className="font-bold">Catatan Liveness / Pengenalan Wajah Biometrik:</p>
            <p className="text-text-secondary">
              Status saat ini: <b>Dinonaktifkan (Tahap 1)</b> sesuai Keputusan #5 &amp; kajian UU No. 27
              Tahun 2022. Pencegahan titip absen mengandalkan Selfie Kamera Depan Langsung + Device
              Binding Hardware Keystore + Audit Foto oleh Kepala/Wakil Kepala Madrasah.
            </p>
          </div>

          <div className="flex items-center justify-between gap-3 flex-wrap pt-2">
            <button
              type="button"
              onClick={handleRunRetention}
              className="min-h-[40px] px-4 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] text-xs font-bold flex items-center gap-1.5"
            >
              <Trash2 size={14} />
              <span>Jalankan Pembersihan Retensi Sekarang</span>
            </button>

            <button
              type="submit"
              disabled={savingSettings}
              className="min-h-[42px] px-5 rounded-xl bg-primary text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-60"
            >
              <Save size={15} />
              <span>{savingSettings ? 'Menyimpan...' : 'Simpan Kebijakan Keamanan'}</span>
            </button>
          </div>
        </form>
      )}

      {/* STORAGE & PHOTO ARCHIVE MANAGEMENT TAB */}
      {subTab === 'storage' && (
        <div className="space-y-4">
          {/* KPI Storage Summary */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            <div className="rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] p-3.5">
              <p className="text-[11px] font-bold text-text-secondary">Ruang Disk Terpakai</p>
              <p className="text-xl font-extrabold text-primary mt-1 tabular-nums">
                {formatBytes(storageStats?.totalBytes || 0)}
              </p>
              <p className="text-[11px] text-text-secondary mt-0.5">
                {storageStats?.totalFilesOnDisk || 0} berkas di folder privat
              </p>
            </div>

            <div className="rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] p-3.5">
              <p className="text-[11px] font-bold text-text-secondary">Foto Aktif Terarsip</p>
              <p className="text-xl font-extrabold text-text-primary dark:text-text-darkPrimary mt-1 tabular-nums">
                {storageStats?.activeFileCount || 0} foto
              </p>
              <p className="text-[11px] text-text-secondary mt-0.5">
                Rata-rata {formatBytes(storageStats?.avgBytesPerFile || 0)}/foto
              </p>
            </div>

            <div className="rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] p-3.5">
              <p className="text-[11px] font-bold text-amber-700 dark:text-amber-300">
                Foto Lama (Non-WebP)
              </p>
              <p className="text-xl font-extrabold text-amber-700 dark:text-amber-300 mt-1 tabular-nums">
                {storageStats?.legacyFileCount || 0} foto
              </p>
              <p className="text-[11px] text-text-secondary mt-0.5">
                {formatBytes(storageStats?.legacyBytes || 0)} dapat dikompres
              </p>
            </div>

            <div className="rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] p-3.5">
              <p className="text-[11px] font-bold text-text-secondary">Berkas Yatim / Sisa</p>
              <p className="text-xl font-extrabold text-text-primary dark:text-text-darkPrimary mt-1 tabular-nums">
                {storageStats?.orphanFileCount || 0} berkas
              </p>
              <p className="text-[11px] text-text-secondary mt-0.5">
                {formatBytes(storageStats?.orphanBytes || 0)} di luar arsip aktif
              </p>
            </div>
          </div>

          {/* Maintenance Actions */}
          <div className="rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] p-4 space-y-3">
            <div className="text-xs space-y-1">
              <p className="font-bold text-sm text-text-primary dark:text-text-darkPrimary">
                Efisiensi Disk &amp; Pembersihan Arsip Foto Kegiatan
              </p>
              <p className="text-text-secondary leading-relaxed">
                Menghapus arsip foto selfie lama hanya membersihkan berkas gambar di disk VPS agar
                hemat ruang. <b>Data kehadiran (status Hadir, jam masuk WITA, jarak GPS, dan cetak
                PDF Daftar Hadir) tetap utuh dan tidak ikut terhapus.</b>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={storageActionBusy !== null || (storageStats?.legacyFileCount || 0) === 0}
                onClick={handleOptimizeLegacyPhotos}
                className="min-h-[40px] px-4 rounded-xl bg-primary hover:bg-primary/90 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
              >
                <Sparkles size={14} />
                <span>
                  {storageActionBusy === 'optimize'
                    ? 'Mengoptimalkan ke WebP...'
                    : `Optimalkan Foto Lama ke WebP (${storageStats?.legacyFileCount || 0})`}
                </span>
              </button>

              <button
                type="button"
                disabled={storageActionBusy !== null}
                onClick={handleRunRetention}
                className="min-h-[40px] px-4 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
              >
                <Trash2 size={14} />
                <span>
                  {storageActionBusy === 'retention'
                    ? 'Membersihkan...'
                    : 'Jalankan Retensi & File Yatim'}
                </span>
              </button>
            </div>
          </div>

          {/* Per-Event Photo Breakdown */}
          <div className="rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] overflow-hidden">
            <div className="px-4 py-3 border-b border-[#DCE5E0] dark:border-[#273B31] flex items-center justify-between gap-2">
              <h4 className="text-sm font-bold">Arsip Foto Per Kegiatan</h4>
              <span className="text-xs text-text-secondary">
                {storageStats?.events.length || 0} kegiatan memiliki foto
              </span>
            </div>

            {!storageStats || storageStats.events.length === 0 ? (
              <div className="p-8 text-center text-xs text-text-secondary flex flex-col items-center gap-2">
                <ImageOff size={24} className="opacity-40" />
                <span>Belum ada arsip foto presensi aktif tersimpan di server.</span>
              </div>
            ) : (
              <>
                {/* Mobile Cards */}
                <div className="divide-y divide-[#DCE5E0] dark:divide-[#273B31] md:hidden">
                  {storageStats.events.map((ev) => (
                    <div key={ev.eventId} className="p-3.5 space-y-2.5 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-bold text-sm text-text-primary dark:text-text-darkPrimary line-clamp-2">
                            {ev.title}
                          </p>
                          <p className="text-[11px] text-text-secondary mt-0.5">
                            {ev.eventDate} • {ev.photoCount} foto ({formatBytes(ev.totalBytes)})
                          </p>
                        </div>
                        {ev.legacyCount > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold shrink-0">
                            {ev.legacyCount} JPEG
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={storageActionBusy !== null}
                        onClick={() => setPurgeConfirmEvent(ev)}
                        className="w-full min-h-[38px] px-3 rounded-xl border border-red-200 bg-red-50 text-red-700 text-xs font-bold flex items-center justify-center gap-1.5"
                      >
                        <Trash2 size={13} />
                        <span>Hapus Massal Foto Kegiatan ({ev.photoCount})</span>
                      </button>
                    </div>
                  ))}
                </div>

                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-[#F8FAF9] dark:bg-[#16231D] text-text-secondary uppercase text-[11px]">
                      <tr>
                        <th className="px-4 py-2.5">Kegiatan</th>
                        <th className="px-3 py-2.5">Tanggal</th>
                        <th className="px-3 py-2.5">Jumlah Foto</th>
                        <th className="px-3 py-2.5">Ukuran Disk</th>
                        <th className="px-4 py-2.5 text-right">Aksi Arsip</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DCE5E0] dark:divide-[#273B31]">
                      {storageStats.events.map((ev) => (
                        <tr key={ev.eventId} className="hover:bg-[#F8FAF9]/60 dark:hover:bg-[#182921]/50">
                          <td className="px-4 py-2.5 font-bold text-text-primary dark:text-text-darkPrimary">
                            {ev.title}
                          </td>
                          <td className="px-3 py-2.5 tabular-nums text-text-secondary">
                            {ev.eventDate}
                          </td>
                          <td className="px-3 py-2.5">
                            <span className="font-semibold">{ev.photoCount} foto</span>
                            {ev.legacyCount > 0 && (
                              <span className="ml-2 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                                {ev.legacyCount} JPEG
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 font-bold tabular-nums">
                            {formatBytes(ev.totalBytes)}
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            <button
                              type="button"
                              disabled={storageActionBusy !== null}
                              onClick={() => setPurgeConfirmEvent(ev)}
                              className="px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 font-bold inline-flex items-center gap-1"
                            >
                              <Trash2 size={13} />
                              <span>Hapus Massal Foto</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* BLOCK / RESET DEVICE REASON MODAL */}
      {actionTarget && (
        <div
          className="mp-mobile-overlay-center fixed inset-0 z-[2100] flex items-center justify-center p-4"
          onClick={() => !actionBusy && setActionTarget(null)}
        >
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" aria-hidden="true" />
          <div
            data-mp-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 w-full max-w-md rounded-2xl bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-bold">
                  {actionTarget.mode === 'reset' ? 'Reset Device Binding?' : 'Blokir Perangkat Ini?'}
                </h3>
                <p className="text-xs text-text-secondary">
                  {actionTarget.device.employeeName || actionTarget.device.userName} •{' '}
                  {actionTarget.device.maskedKey}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActionTarget(null)}
                className="p-1.5 text-gray-400"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold">Alasan Wajib (Audit Log) *</label>
              <textarea
                rows={3}
                value={actionReason}
                onChange={(e) => setActionReason(e.target.value)}
                placeholder={
                  actionTarget.mode === 'reset'
                    ? 'Contoh: Pegawai mengganti HP baru / HP sebelumnya hilang'
                    : 'Contoh: Terindikasi penggunaan perangkat oleh akun yang tidak berhak'
                }
                className="w-full rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#182921] px-3 py-2 text-xs"
              />
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setActionTarget(null)}
                className="min-h-[40px] px-4 rounded-xl border border-[#DCE5E0] text-xs font-bold"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={actionBusy}
                onClick={handleConfirmAction}
                className={`min-h-[40px] px-4 rounded-xl text-white text-xs font-bold disabled:opacity-60 ${
                  actionTarget.mode === 'block' ? 'bg-red-600' : 'bg-amber-600'
                }`}
              >
                {actionBusy ? 'Memproses...' : 'Konfirmasi'}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* BULK PURGE EVENT PHOTOS CONFIRMATION MODAL */}
      {purgeConfirmEvent && (
        <div
          className="mp-mobile-overlay-center fixed inset-0 z-[2100] flex items-center justify-center p-4"
          onClick={() => storageActionBusy !== 'purge' && setPurgeConfirmEvent(null)}
        >
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" aria-hidden="true" />
          <div
            data-mp-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 w-full max-w-md rounded-2xl bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-100 text-red-600 flex items-center justify-center shrink-0">
                <AlertTriangle size={20} />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-base font-bold text-text-primary dark:text-text-darkPrimary">
                  Hapus Arsip Foto Kegiatan Ini?
                </h3>
                <p className="text-xs text-text-secondary mt-1">
                  Anda akan menghapus permanen <b>{purgeConfirmEvent.photoCount} foto selfie</b> (
                  <b>{formatBytes(purgeConfirmEvent.totalBytes)}</b>) milik kegiatan:
                </p>
                <p className="text-xs font-bold text-text-primary dark:text-text-darkPrimary mt-1">
                  “{purgeConfirmEvent.title}” ({purgeConfirmEvent.eventDate})
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-800/50 p-3 text-[11px] text-emerald-900 dark:text-emerald-200">
              Data presensi (status <b>Hadir</b>, waktu WITA, jarak GPS, dan PDF Daftar Hadir) tetap
              utuh tersimpan. Aksi ini tercatat dalam Audit Log administrator.
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={storageActionBusy === 'purge'}
                onClick={() => setPurgeConfirmEvent(null)}
                className="min-h-[40px] px-4 rounded-xl border border-[#DCE5E0] text-xs font-bold"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={storageActionBusy === 'purge'}
                onClick={handleConfirmPurgeEventPhotos}
                className="min-h-[40px] px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-60"
              >
                <Trash2 size={14} />
                <span>
                  {storageActionBusy === 'purge' ? 'Menghapus Foto...' : 'Ya, Hapus Permanen'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
