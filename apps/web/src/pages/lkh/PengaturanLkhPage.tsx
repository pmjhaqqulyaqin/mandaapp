import React, { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  Eraser,
  PenTool,
  Plus,
  RefreshCw,
  Save,
  Settings as SettingsIcon,
  Shield,
  Trash2,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import { API_BASE_URL, apiClient } from '../../lib/api';
import { normalizeGelar } from '../../lib/normalizeGelar';
import { useLkh } from '../../hooks/api/useLkh';

function resolveFileUrl(url?: string | null): string {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) return url;
  return `${API_BASE_URL.replace(/\/api$/, '')}${url.startsWith('/') ? '' : '/'}${url}`;
}

export const PengaturanLkhPage: React.FC = () => {
  const { userRole, bootstrap, syncSnap, refreshAll, triggerSync } = useLkh();
  const isAdmin = ['admin', 'kepala_madrasah', 'wakil_kepala'].includes(userRole || '');

  // Preferences state
  const [workingDaysMode, setWorkingDaysMode] = useState<'mon_sat' | 'mon_fri'>('mon_sat');
  const [defaultReportPlace, setDefaultReportPlace] = useState('');
  const [supervisorName, setSupervisorName] = useState('');
  const [supervisorNip, setSupervisorNip] = useState('');
  const [unitKerja, setUnitKerja] = useState('');
  const [phone, setPhone] = useState('');
  const [customCategories, setCustomCategories] = useState<string[]>([]);
  const [newCategory, setNewCategory] = useState('');
  const [savingPrefs, setSavingPrefs] = useState(false);

  // Admin Global Settings state
  const [globalWorkingDaysMode, setGlobalWorkingDaysMode] = useState<'mon_sat' | 'mon_fri'>('mon_sat');
  const [verificationEnabled, setVerificationEnabled] = useState(false);
  const [savingAdmin, setSavingAdmin] = useState(false);

  // Digital Signature Canvas state
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasDrawnStroke, setHasDrawnStroke] = useState(false);
  const [savingSig, setSavingSig] = useState(false);

  useEffect(() => {
    if (!bootstrap) return;
    setWorkingDaysMode(bootstrap.preferences.workingDaysMode || 'mon_sat');
    setDefaultReportPlace(bootstrap.preferences.defaultReportPlace || bootstrap.institution.districtCity || 'Lombok Timur');
    setSupervisorName(bootstrap.preferences.supervisorName || bootstrap.institution.principalName || '');
    setSupervisorNip(bootstrap.preferences.supervisorNip || bootstrap.institution.principalNip || '');
    setUnitKerja(bootstrap.preferences.unitKerja || bootstrap.institution.schoolName || 'MAN 2 Lombok Timur');
    setPhone(bootstrap.employee?.phone || '');
    setCustomCategories(
      bootstrap.preferences.customCategories?.length
        ? bootstrap.preferences.customCategories
        : bootstrap.globalLkhConfig?.defaultCategories || ['KBM', 'Tugas Tambahan', 'Tugas Lainnya']
    );
    setGlobalWorkingDaysMode(bootstrap.globalLkhConfig?.workingDaysMode || 'mon_sat');
    setVerificationEnabled(Boolean(bootstrap.globalLkhConfig?.verificationEnabled));
  }, [bootstrap]);

  const initCanvasCtx = () => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = '#0f172a';
    return { canvas, ctx };
  };

  const getPointerCoords = (e: React.PointerEvent<HTMLCanvasElement>, canvas: HTMLCanvasElement) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const setup = initCanvasCtx();
    if (!setup) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const { x, y } = getPointerCoords(e, setup.canvas);
    setup.ctx.beginPath();
    setup.ctx.moveTo(x, y);
    setIsDrawing(true);
    setHasDrawnStroke(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const setup = initCanvasCtx();
    if (!setup) return;
    const { x, y } = getPointerCoords(e, setup.canvas);
    setup.ctx.lineTo(x, y);
    setup.ctx.stroke();
  };

  const handlePointerUp = () => {
    setIsDrawing(false);
  };

  const handleClearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasDrawnStroke(false);
  };

  const handleSaveDrawnSignature = async () => {
    if (!navigator.onLine) {
      toast.error('Penyimpanan tanda tangan ke server memerlukan koneksi online.');
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas || !hasDrawnStroke) {
      toast.error('Silakan gambar tanda tangan terlebih dahulu pada area kanvas.');
      return;
    }
    setSavingSig(true);
    try {
      const dataUrl = canvas.toDataURL('image/png');
      await apiClient('/lkh/signature', {
        method: 'POST',
        data: { dataUrl },
      });
      handleClearCanvas();
      await refreshAll();
      toast.success('Tanda tangan digital berhasil disimpan');
    } catch (err: any) {
      toast.error(err?.message || 'Gagal menyimpan tanda tangan');
    } finally {
      setSavingSig(false);
    }
  };

  const handleUploadSignatureFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!navigator.onLine) {
      toast.error('Unggah tanda tangan memerlukan koneksi online.');
      return;
    }
    const fd = new FormData();
    fd.append('signature', file);
    setSavingSig(true);
    try {
      await apiClient('/lkh/signature', {
        method: 'POST',
        data: fd,
      });
      await refreshAll();
      toast.success('Gambar tanda tangan berhasil diunggah');
    } catch (err: any) {
      toast.error(err?.message || 'Gagal mengunggah gambar tanda tangan');
    } finally {
      setSavingSig(false);
      e.target.value = '';
    }
  };

  const handleDeleteSignature = async () => {
    if (!navigator.onLine) {
      toast.error('Penghapusan tanda tangan memerlukan koneksi online.');
      return;
    }
    setSavingSig(true);
    try {
      await apiClient('/lkh/signature', { method: 'DELETE' });
      await refreshAll();
      toast.success('Tanda tangan digital dihapus');
    } catch (err: any) {
      toast.error(err?.message || 'Gagal menghapus tanda tangan');
    } finally {
      setSavingSig(false);
    }
  };

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!navigator.onLine) {
      toast.error('Menyimpan preferensi membutuhkan koneksi online.');
      return;
    }
    setSavingPrefs(true);
    try {
      await apiClient('/lkh/preferences', {
        method: 'PUT',
        data: {
          workingDaysMode,
          defaultReportPlace: defaultReportPlace.trim() || 'Lombok Timur',
          supervisorName: supervisorName.trim(),
          supervisorNip: supervisorNip.trim(),
          unitKerja: unitKerja.trim(),
          phone: phone.trim(),
          customCategories,
        },
      });
      await refreshAll();
      toast.success('Preferensi LKH & kontak diperbarui');
    } catch (err: any) {
      toast.error(err?.message || 'Gagal menyimpan preferensi');
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleSaveAdminSettings = async () => {
    if (!navigator.onLine) {
      toast.error('Pengaturan global Admin memerlukan koneksi online.');
      return;
    }
    setSavingAdmin(true);
    try {
      await apiClient('/lkh/admin/settings', {
        method: 'PUT',
        data: {
          workingDaysMode: globalWorkingDaysMode,
          verificationEnabled,
        },
      });
      await refreshAll();
      toast.success('Pengaturan global LKH Madrasah diperbarui');
    } catch (err: any) {
      toast.error(err?.message || 'Gagal menyimpan pengaturan global');
    } finally {
      setSavingAdmin(false);
    }
  };

  const emp = bootstrap?.employee;
  const usr = bootstrap?.user;
  const currentSigUrl = resolveFileUrl(emp?.signatureUrl || bootstrap?.preferences?.signatureUrl);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#111916] p-4 shadow-sm">
        <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
          <SettingsIcon size={19} className="text-slate-700 dark:text-slate-200" />
          Pengaturan LKH, Profil & Tanda Tangan Digital
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Terintegrasi langsung dengan profil pegawai MandaApp tanpa duplikasi data.
        </p>
      </div>

      {/* Identity Card (Read-only synced from MandaApp Employees/Users) */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#111916] p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
            <UserCheck size={16} className="text-emerald-600" />
            Identitas Pegawai Terintegrasi (MandaApp)
          </h3>
          {emp ? (
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 text-[11px] font-bold">
              Tertaut NIP: {emp.nip}
            </span>
          ) : (
            <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold">
              NIP Belum Tertaut
            </span>
          )}
        </div>

        {!emp && (
          <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/40 p-3 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
            <AlertCircle size={15} className="shrink-0 mt-0.5 text-amber-600" />
            <span>
              Untuk menarik data NIP, Jadwal Mengajar KBM, dan Tugas Tambahan otomatis, tautkan akun Anda melalui menu <strong>Profil Saya</strong> (klik foto/inisial di pojok kanan atas) dengan memasukkan NIP GTK Anda.
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800">
            <span className="text-[10px] font-bold text-slate-400 uppercase block">Nama Lengkap & Gelar</span>
            <span className="font-extrabold text-slate-800 dark:text-white">
              {normalizeGelar(emp?.name || usr?.name || '-')}
            </span>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800">
            <span className="text-[10px] font-bold text-slate-400 uppercase block">NIP / NIK</span>
            <span className="font-bold text-slate-800 dark:text-white">{emp?.nip || '-'}</span>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800">
            <span className="text-[10px] font-bold text-slate-400 uppercase block">Jabatan / Jenis GTK</span>
            <span className="font-bold text-slate-800 dark:text-white">
              {emp?.position || emp?.task || (bootstrap?.isTendik ? 'Tenaga Kependidikan' : emp?.type || '-')}
            </span>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800">
            <span className="text-[10px] font-bold text-slate-400 uppercase block">Tempat, Tanggal Lahir</span>
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              {emp?.birthPlace || emp?.birthDate ? `${emp?.birthPlace || ''}${emp?.birthPlace && emp?.birthDate ? ', ' : ''}${emp?.birthDate || ''}` : '-'}
            </span>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800">
            <span className="text-[10px] font-bold text-slate-400 uppercase block">Email Akun</span>
            <span className="font-semibold text-slate-700 dark:text-slate-200">{usr?.email || '-'}</span>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800">
            <span className="text-[10px] font-bold text-slate-400 uppercase block">Pangkat / Golongan</span>
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              {emp?.rank || emp?.grade ? `${emp?.rank || ''} (${emp?.grade || ''})` : '-'}
            </span>
          </div>
        </div>
      </div>

      {/* Digital Signature Canvas & Upload */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#111916] p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
              <PenTool size={16} className="text-blue-600" />
              Manajemen Tanda Tangan Digital
            </h3>
            <p className="text-xs text-slate-500">
              Digunakan otomatis pada kolom tanda tangan Cetak PDF & Ekspor Word LKH bulanan.
            </p>
          </div>
          {currentSigUrl && (
            <button
              type="button"
              onClick={handleDeleteSignature}
              disabled={savingSig}
              className="px-3 py-1.5 rounded-xl border border-rose-200 dark:border-rose-800/50 text-rose-600 text-xs font-bold flex items-center gap-1"
            >
              <Trash2 size={13} /> Hapus TTD Saat Ini
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Canvas Draw Box */}
          <div className="lg:col-span-7 space-y-2">
            <p className="text-[11px] font-bold text-slate-500">Gambar tanda tangan dengan mouse / layar sentuh:</p>
            <div className="rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-white overflow-hidden">
              <canvas
                ref={canvasRef}
                width={520}
                height={180}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                className="w-full h-40 touch-none cursor-crosshair block"
              />
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={handleClearCanvas}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold flex items-center gap-1.5"
              >
                <Eraser size={14} /> Bersihkan
              </button>
              <button
                type="button"
                disabled={savingSig || !hasDrawnStroke}
                onClick={handleSaveDrawnSignature}
                className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-extrabold disabled:opacity-50 flex items-center gap-1.5"
              >
                <Save size={14} /> {savingSig ? 'Menyimpan...' : 'Simpan Tanda Tangan'}
              </button>
              <label className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-bold cursor-pointer flex items-center gap-1.5">
                <Upload size={14} />
                Unggah Gambar PNG/JPG
                <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleUploadSignatureFile} className="hidden" />
              </label>
            </div>
          </div>

          {/* Saved Preview Box */}
          <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-4 flex flex-col items-center justify-center min-h-[190px] text-center">
            <span className="text-[11px] font-bold text-slate-400 uppercase mb-2">Preview TTD Aktif</span>
            {currentSigUrl ? (
              <div className="bg-white rounded-xl p-3 border border-slate-200 shadow-xs">
                <img src={currentSigUrl} alt="Tanda tangan digital aktif" className="max-h-24 w-auto object-contain mx-auto" />
              </div>
            ) : (
              <p className="text-xs text-slate-400 max-w-[200px]">
                Belum ada tanda tangan digital tersimpan. Silakan gambar di kanvas atau unggah file PNG.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Preferences & Categories Form */}
      <form
        onSubmit={handleSavePreferences}
        className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#111916] p-4 shadow-sm space-y-4"
      >
        <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
          Preferensi Laporan & Data Penandatangan
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Pola Hari Kerja Pegawai</label>
            <select
              value={workingDaysMode}
              onChange={(e) => setWorkingDaysMode(e.target.value as any)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
            >
              <option value="mon_sat">Senin – Sabtu (6 Hari Kerja)</option>
              <option value="mon_fri">Senin – Jumat (5 Hari Kerja)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Tempat Pengesahan Default</label>
            <input
              type="text"
              value={defaultReportPlace}
              onChange={(e) => setDefaultReportPlace(e.target.value)}
              placeholder="Selong / Lombok Timur"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Nomor HP / WhatsApp</label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="08xxxxxxxxxx"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Unit Kerja</label>
            <input
              type="text"
              value={unitKerja}
              onChange={(e) => setUnitKerja(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Nama Atasan / Kepala Madrasah</label>
            <input
              type="text"
              value={supervisorName}
              onChange={(e) => setSupervisorName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">NIP Atasan</label>
            <input
              type="text"
              value={supervisorNip}
              onChange={(e) => setSupervisorNip(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
            />
          </div>
        </div>

        {/* Custom Categories */}
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
            Opsi Kategori Kegiatan (Dropdown Generator & Catatan)
          </label>
          <div className="flex gap-2 max-w-md">
            <input
              type="text"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              placeholder="Tambah kategori baru..."
              className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
            />
            <button
              type="button"
              onClick={() => {
                const c = newCategory.trim();
                if (!c) return;
                if (!customCategories.includes(c)) setCustomCategories([...customCategories, c]);
                setNewCategory('');
              }}
              className="px-3 py-2 rounded-xl bg-slate-800 dark:bg-slate-700 text-white text-xs font-bold flex items-center gap-1"
            >
              <Plus size={13} /> Tambah
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {customCategories.map((cat) => (
              <span
                key={cat}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/50 text-xs font-bold"
              >
                {cat}
                <button
                  type="button"
                  onClick={() => {
                    if (customCategories.length <= 1) return;
                    setCustomCategories(customCategories.filter((x) => x !== cat));
                  }}
                  className="text-emerald-600 hover:text-rose-600"
                >
                  <X size={12} />
                </button>
              </span>
            ))}
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingPrefs}
            className="min-h-[40px] px-5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-extrabold hover:bg-emerald-700 disabled:opacity-60 flex items-center gap-1.5"
          >
            <Save size={14} /> {savingPrefs ? 'Menyimpan...' : 'Simpan Preferensi LKH'}
          </button>
        </div>
      </form>

      {/* Admin Only Global Policy Card */}
      {isAdmin && (
        <div className="rounded-2xl border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/40 dark:bg-indigo-950/20 p-4 shadow-sm space-y-3">
          <div className="flex items-center gap-2">
            <Shield size={17} className="text-indigo-600" />
            <h3 className="text-sm font-extrabold text-indigo-950 dark:text-indigo-200">
              Kebijakan Global LKH Madrasah (Admin &amp; Pimpinan)
            </h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                Default Hari Kerja Madrasah
              </label>
              <select
                value={globalWorkingDaysMode}
                onChange={(e) => setGlobalWorkingDaysMode(e.target.value as any)}
                className="w-full px-3 py-2 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-[#111916] text-xs"
              >
                <option value="mon_sat">Senin – Sabtu (6 Hari)</option>
                <option value="mon_fri">Senin – Jumat (5 Hari)</option>
              </select>
            </div>
            <div className="flex items-center">
              <label className="flex items-start gap-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer pt-2">
                <input
                  type="checkbox"
                  checked={verificationEnabled}
                  onChange={(e) => setVerificationEnabled(e.target.checked)}
                  className="rounded text-indigo-600 mt-0.5"
                />
                <span>
                  Aktifkan fitur pengajuan & verifikasi LKH oleh atasan (Kepala Madrasah / Waka / Ka. TU) di menu Riwayat.
                </span>
              </label>
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              disabled={savingAdmin}
              onClick={handleSaveAdminSettings}
              className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-extrabold disabled:opacity-60"
            >
              {savingAdmin ? 'Menyimpan...' : 'Simpan Pengaturan Global'}
            </button>
          </div>
        </div>
      )}

      {/* Offline & Local Sync Diagnostics */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#111916] p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
            <Database size={16} className="text-teal-600" />
            Status Penyimpanan Offline & Sinkronisasi
          </h3>
          <p className="text-xs text-slate-500">
            Data LKH Anda tersimpan aman di IndexedDB perangkat (terisolasi per akun) dan tersinkron otomatis saat online.
            {syncSnap.totalUnsynced > 0
              ? ` Saat ini terdapat ${syncSnap.totalUnsynced} perubahan menunggu sinkronisasi.`
              : ' Seluruh data telah tersinkron dengan server.'}
          </p>
        </div>
        <button
          type="button"
          onClick={triggerSync}
          className="min-h-[38px] px-4 py-2 rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300 text-xs font-extrabold flex items-center gap-1.5 shrink-0"
        >
          <RefreshCw size={14} className={syncSnap.status === 'syncing' ? 'animate-spin' : ''} />
          Sinkronkan Sekarang
        </button>
      </div>
    </div>
  );
};
