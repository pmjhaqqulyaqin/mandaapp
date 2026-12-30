import React, { useCallback, useEffect, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  KeyRound,
  RefreshCw,
  RotateCcw,
  Save,
  Shield,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { extAttendanceApi } from './api';
import type {
  ExtDeviceBindingLogItem,
  ExtRegisteredDeviceItem,
  ExtSecuritySettings,
} from './types';

export const DevicesAndSecurityTab: React.FC = () => {
  const [subTab, setSubTab] = useState<'devices' | 'logs' | 'settings'>('devices');
  const [loading, setLoading] = useState(true);
  const [devices, setDevices] = useState<ExtRegisteredDeviceItem[]>([]);
  const [logs, setLogs] = useState<ExtDeviceBindingLogItem[]>([]);
  const [settings, setSettings] = useState<ExtSecuritySettings | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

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
      const [devRes, setRes] = await Promise.all([
        extAttendanceApi.listDevices(),
        extAttendanceApi.getSettings(),
      ]);
      setDevices(devRes.devices);
      setLogs(devRes.logs);
      setSettings(setRes);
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
    try {
      const res = await extAttendanceApi.runRetentionCleanup();
      toast.success(
        `Retensi selesai: ${res.purgedPhotos} foto kedaluwarsa dihapus, ${res.scrubbedRecords} koordinat disamarkan.`
      );
    } catch (err: any) {
      toast.error(err?.message || 'Gagal menjalankan pembersihan retensi.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="inline-flex p-1 rounded-xl bg-[#EEF3F0] dark:bg-[#182921] border border-[#DCE5E0] dark:border-[#273B31]">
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
                min={30}
                max={730}
                value={settings.photoRetentionDays}
                onChange={(e) =>
                  setSettings({ ...settings, photoRetentionDays: Number(e.target.value) })
                }
                className="w-full min-h-[40px] rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#182921] px-3"
              />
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
    </div>
  );
};
