import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { apiClient } from '../lib/api';
import { consumePendingRedirect } from '../lib/pendingRedirect';
import {
  Eye,
  EyeOff,
  Check,
  Shield,
  Clock,
  MessageCircle,
  RefreshCw,
  LogOut,
  XCircle,
  MailCheck,
  UserCheck,
  Send,
  ArrowLeft,
} from 'lucide-react';

interface SetupStatusResponse {
  role: string;
  approvalStatus: 'approved' | 'pending' | 'rejected';
  hasPassword: boolean;
  schoolName?: string;
  adminWa?: {
    number: string | null;
    waUrl: string | null;
  };
  registration?: {
    id: string;
    fullName: string;
    email: string;
    nipOptional?: string | null;
    phoneWa?: string | null;
    status: 'pending' | 'approved' | 'rejected';
    rejectionReason?: string | null;
    reviewedAt?: string | null;
    createdAt?: string | null;
  } | null;
}

export const SelectRolePage = () => {
  const { user, refreshSession, logout } = useAuth();
  const navigate = useNavigate();

  const [statusLoading, setStatusLoading] = useState<boolean>(true);
  const [setupData, setSetupData] = useState<SetupStatusResponse | null>(null);
  const [resubmitMode, setResubmitMode] = useState(false);

  // Registration form fields
  const [fullName, setFullName] = useState('');
  const [nip, setNip] = useState('');
  const [phoneWa, setPhoneWa] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCheckingStatus, setIsCheckingStatus] = useState(false);
  const [error, setError] = useState('');
  const [justSubmittedInfo, setJustSubmittedInfo] = useState<{
    emailSent: boolean;
  } | null>(null);

  const loadStatus = useCallback(async (isManualRefresh = false) => {
    if (!user) return;
    if (isManualRefresh) setIsCheckingStatus(true);
    else setStatusLoading(true);
    setError('');

    try {
      const status = await apiClient<SetupStatusResponse>('/users/setup-status');
      const dbRole = status.role || '';

      // If parent account somehow lands here, send straight to Parent Portal
      if (dbRole === 'orang_tua') {
        await refreshSession();
        const parentTarget = consumePendingRedirect((p) => p.startsWith('/portal-ortu'));
        navigate(parentTarget || '/portal-ortu', { replace: true });
        return;
      }

      // Existing/approved staff (Rule 3): skip onboarding & enter dashboard or pending target
      if (status.approvalStatus === 'approved' && dbRole) {
        await refreshSession();
        const staffTarget = consumePendingRedirect((p) => !p.startsWith('/portal-ortu'));
        navigate(staffTarget || '/dashboard', { replace: true });
        return;
      }

      setSetupData(status);
      setFullName((prev) => prev || status.registration?.fullName || user.name || '');
      setNip((prev) => prev || status.registration?.nipOptional || '');
      setPhoneWa((prev) => prev || status.registration?.phoneWa || '');
    } catch (err: any) {
      if (isManualRefresh) {
        setError(err?.message || 'Gagal memeriksa status persetujuan.');
      }
    } finally {
      setStatusLoading(false);
      setIsCheckingStatus(false);
    }
  }, [user, refreshSession, navigate]);

  useEffect(() => {
    loadStatus(false);
  }, [loadStatus]);

  const passwordStrength = (() => {
    if (!password) return { score: 0, label: '', color: '' };
    let score = 0;
    if (password.length >= 8) score++;
    if (password.length >= 12) score++;
    if (/[A-Z]/.test(password)) score++;
    if (/[0-9]/.test(password)) score++;
    if (/[^A-Za-z0-9]/.test(password)) score++;
    if (score <= 1) return { score, label: 'Lemah', color: 'bg-red-500' };
    if (score <= 3) return { score, label: 'Cukup', color: 'bg-amber-500' };
    return { score, label: 'Kuat', color: 'bg-emerald-500' };
  })();

  const hasPassword = Boolean(setupData?.hasPassword);
  const canSubmit =
    fullName.trim().length >= 2 &&
    (hasPassword
      ? (!password || (password.length >= 8 && password === confirmPassword))
      : (password.length >= 8 && password === confirmPassword)) &&
    !isSubmitting;

  const handleSubmitRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit || !user) return;

    if (password && password !== confirmPassword) {
      setError('Password dan konfirmasi password tidak cocok.');
      return;
    }

    setIsSubmitting(true);
    setError('');

    try {
      const res = await apiClient<{
        success: boolean;
        approvalStatus: 'pending';
        emailSent: boolean;
        registration: SetupStatusResponse['registration'];
        adminWa: SetupStatusResponse['adminWa'];
        schoolName?: string;
      }>('/users/submit-registration', {
        method: 'POST',
        data: {
          fullName: fullName.trim(),
          nip: nip.trim() || undefined,
          phoneWa: phoneWa.trim() || undefined,
          ...(password ? { password } : {}),
        },
      });

      setJustSubmittedInfo({ emailSent: Boolean(res.emailSent) });
      setResubmitMode(false);
      setPassword('');
      setConfirmPassword('');
      setSetupData((prev) => ({
        role: '',
        approvalStatus: 'pending',
        hasPassword: true,
        schoolName: res.schoolName || prev?.schoolName,
        adminWa: res.adminWa || prev?.adminWa,
        registration: res.registration || prev?.registration,
      }));
      await refreshSession();
    } catch (err: any) {
      setError(err?.message || 'Gagal mengajukan registrasi. Silakan coba lagi.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const handleCancelAndBack = async () => {
    const isUnsubmitted = !setupData?.registration && setupData?.approvalStatus !== 'approved';
    if (isUnsubmitted) {
      await apiClient('/users/cancel-registration', { method: 'POST' }).catch(() => {});
    }
    await logout();
    navigate('/login', { replace: true });
  };

  if (statusLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#fafcfa] dark:bg-[#0a0a0a] p-4">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-full border-4 border-teal-600 border-t-transparent animate-spin" />
          <p className="text-sm text-gray-500 dark:text-gray-400">Memeriksa status akun pegawai...</p>
        </div>
      </div>
    );
  }

  const reg = setupData?.registration;
  const isWaitingApproval =
    setupData?.approvalStatus === 'pending' && reg?.status === 'pending' && !resubmitMode;
  const isRejected =
    (setupData?.approvalStatus === 'rejected' || reg?.status === 'rejected') && !resubmitMode;
  const adminWaUrl = setupData?.adminWa?.waUrl || '';
  const adminWaNumber = setupData?.adminWa?.number || '';
  const schoolName = setupData?.schoolName || 'MAN 2 LOMBOK TIMUR';

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#fafcfa] dark:bg-[#0a0a0a] p-4 transition-colors">
      <div className="w-full max-w-md space-y-3">
        {/* Permanent Top Back / Cancel Bar (always visible without scrolling) */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={isWaitingApproval || isRejected ? handleLogout : handleCancelAndBack}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-[#111] border border-slate-200 dark:border-gray-800 text-xs font-bold text-slate-700 dark:text-gray-200 hover:bg-red-50 dark:hover:bg-red-950/30 hover:text-red-700 dark:hover:text-red-400 hover:border-red-200 dark:hover:border-red-900/50 shadow-sm transition-colors"
          >
            <ArrowLeft size={14} />
            <span>
              {isWaitingApproval || isRejected
                ? 'Kembali ke Login'
                : 'Batal & Kembali ke Login'}
            </span>
          </button>
          <span className="text-[11px] font-bold text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/40 px-2.5 py-1 rounded-lg border border-teal-200/70 dark:border-teal-800/40">
            {isWaitingApproval ? 'Menunggu Approval' : isRejected ? 'Ditolak' : 'Registrasi Pegawai'}
          </span>
        </div>

        {/* ─── STATE 2: MENUNGGU APPROVAL ADMIN ─── */}
        {isWaitingApproval ? (
          <div className="bg-white dark:bg-[#111] rounded-3xl border border-slate-200 dark:border-gray-800 p-6 shadow-md space-y-5">
            <div className="text-center">
              <div className="w-16 h-16 rounded-2xl bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center mx-auto mb-3">
                <Clock size={30} className="text-amber-600 dark:text-amber-400" />
              </div>
              <span className="inline-block px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 mb-2">
                Menunggu Persetujuan Admin
              </span>
              <h1 className="text-xl font-bold text-gray-900 dark:text-white">Registrasi Pegawai Terkirim</h1>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1.5 leading-relaxed">
                Akun Anda belum dapat masuk ke Dashboard sebelum disetujui oleh Admin {schoolName}.
              </p>
            </div>

            {/* Bukti Pengajuan Card */}
            <div className="rounded-2xl bg-slate-50 dark:bg-[#0a0a0a] border border-slate-200 dark:border-gray-800 p-4 space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-gray-500">Nama Lengkap</span>
                <span className="font-semibold text-gray-900 dark:text-white text-right">{reg?.fullName || user?.name}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-gray-500">Email Google</span>
                <span className="font-mono text-gray-800 dark:text-gray-200 text-right truncate">{reg?.email || user?.email}</span>
              </div>
              {reg?.nipOptional && (
                <div className="flex justify-between gap-2">
                  <span className="text-gray-500">NIP / NUPTK</span>
                  <span className="font-mono text-gray-800 dark:text-gray-200">{reg.nipOptional}</span>
                </div>
              )}
              {reg?.createdAt && (
                <div className="flex justify-between gap-2">
                  <span className="text-gray-500">Waktu Pengajuan</span>
                  <span className="text-gray-700 dark:text-gray-300">
                    {new Date(reg.createdAt).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}
                  </span>
                </div>
              )}
            </div>

            {/* Email Receipt Notice */}
            <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50 p-3.5 flex items-start gap-2.5 text-xs text-emerald-800 dark:text-emerald-300 leading-relaxed">
              <MailCheck size={18} className="shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
              <div>
                {justSubmittedInfo && !justSubmittedInfo.emailSent ? (
                  <span>
                    Pengajuan tercatat di sistem. Mohon hubungi Admin madrasah melalui WhatsApp di bawah untuk persetujuan aktivasi.
                  </span>
                ) : (
                  <span>
                    <strong>Bukti registrasi &amp; petunjuk konfirmasi</strong> telah dikirim ke email <strong>{reg?.email || user?.email}</strong>. Notifikasi persetujuan beserta detail akun Anda juga akan masuk ke email tersebut setelah disetujui.
                  </span>
                )}
              </div>
            </div>

            {error && (
              <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl text-xs text-red-600 dark:text-red-400">
                {error}
              </div>
            )}

            {/* Action Buttons */}
            <div className="space-y-2.5">
              {adminWaUrl ? (
                <a
                  href={adminWaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-3 px-4 rounded-xl bg-green-600 hover:bg-green-700 text-white font-bold text-xs shadow-md shadow-green-600/20 flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
                >
                  <MessageCircle size={16} />
                  Hubungi Admin via WhatsApp{adminWaNumber ? ` (${adminWaNumber})` : ''}
                </a>
              ) : (
                <div className="p-3 rounded-xl bg-slate-100 dark:bg-gray-800/70 text-[11px] text-center text-gray-600 dark:text-gray-400">
                  Silakan hubungi langsung Admin / Operator {schoolName} untuk konfirmasi persetujuan akun Anda.
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={isCheckingStatus}
                  onClick={() => loadStatus(true)}
                  className="py-2.5 px-3 rounded-xl border border-slate-200 dark:border-gray-700 text-xs font-semibold text-gray-700 dark:text-gray-200 hover:bg-slate-50 dark:hover:bg-gray-800 flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
                >
                  <RefreshCw size={14} className={isCheckingStatus ? 'animate-spin' : ''} />
                  {isCheckingStatus ? 'Memeriksa...' : 'Cek Status'}
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="py-2.5 px-3 rounded-xl border border-red-200 dark:border-red-900/40 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 flex items-center justify-center gap-1.5 transition-colors"
                >
                  <LogOut size={14} /> Keluar
                </button>
              </div>
            </div>
          </div>
        ) : isRejected ? (
          /* ─── STATE 3: REGISTRASI DITOLAK ─── */
          <div className="bg-white dark:bg-[#111] rounded-3xl border border-red-200 dark:border-red-900/50 p-6 shadow-md space-y-5">
            <div className="text-center">
              <div className="w-16 h-16 rounded-2xl bg-red-100 dark:bg-red-900/30 flex items-center justify-center mx-auto mb-3">
                <XCircle size={30} className="text-red-600 dark:text-red-400" />
              </div>
              <h1 className="text-xl font-bold text-gray-900 dark:text-white">Registrasi Belum Disetujui</h1>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                Pengajuan akun untuk <strong>{reg?.email || user?.email}</strong> ditolak oleh Admin.
              </p>
            </div>

            {reg?.rejectionReason && (
              <div className="rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800/50 p-3.5 text-xs text-red-700 dark:text-red-300 leading-relaxed">
                <strong>Catatan Admin:</strong>
                <p className="mt-1">{reg.rejectionReason}</p>
              </div>
            )}

            <div className="space-y-2.5">
              {adminWaUrl && (
                <a
                  href={adminWaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-3 px-4 rounded-xl bg-green-600 hover:bg-green-700 text-white font-bold text-xs flex items-center justify-center gap-2 transition-all"
                >
                  <MessageCircle size={16} /> Hubungi Admin via WhatsApp
                </a>
              )}
              <button
                type="button"
                onClick={() => setResubmitMode(true)}
                className="w-full py-2.5 px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-semibold text-xs transition-colors"
              >
                Perbaiki Data &amp; Ajukan Ulang
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full py-2.5 px-4 rounded-xl border border-slate-200 dark:border-gray-700 text-xs font-semibold text-gray-600 dark:text-gray-300 hover:bg-slate-50 dark:hover:bg-gray-800 flex items-center justify-center gap-1.5"
              >
                <LogOut size={14} /> Keluar / Ganti Akun
              </button>
            </div>
          </div>
        ) : (
          /* ─── STATE 1: FORMULIR REGISTRASI PEGAWAI (KHUSUS AKUN GOOGLE BARU, TANPA OPSI ORANG TUA) ─── */
          <div>
            <div className="text-center mb-5">
              <div className="w-14 h-14 bg-teal-100 dark:bg-teal-900/30 rounded-2xl flex items-center justify-center mx-auto mb-3">
                <Shield size={26} className="text-teal-700 dark:text-teal-400" />
              </div>
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Registrasi Akun Pegawai</h1>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 leading-relaxed">
                Lengkapi data diri dan buat password, lalu ajukan persetujuan kepada Admin {schoolName}.
              </p>
            </div>

            <form onSubmit={handleSubmitRegistration} className="bg-white dark:bg-[#111] rounded-3xl border border-slate-200 dark:border-gray-800 p-5 shadow-md space-y-4">
              {error && (
                <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl text-xs text-red-600 dark:text-red-400">
                  {error}
                </div>
              )}

              {/* Verified Google Identity Pill */}
              <div className="flex items-center gap-3 p-3 rounded-xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200/70 dark:border-teal-800/40">
                <div className="w-9 h-9 rounded-xl bg-teal-700 text-white font-bold flex items-center justify-center text-sm uppercase shrink-0">
                  {(fullName || user?.name || '?').charAt(0)}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-gray-900 dark:text-white truncate">{user?.email}</p>
                  <p className="text-[11px] text-teal-700 dark:text-teal-400 flex items-center gap-1">
                    <UserCheck size={11} /> Terverifikasi melalui Akun Google
                  </p>
                </div>
              </div>

              {/* Nama Lengkap */}
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300">
                  Nama Lengkap (beserta gelar)*
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Contoh: Ahmad Fauzan, S.Pd"
                  className="w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 text-sm bg-gray-50 dark:bg-[#0a0a0a] focus:border-teal-600 focus:ring-1 focus:ring-teal-600 outline-none text-gray-900 dark:text-white"
                />
              </div>

              {/* NIP & No WA */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300">
                    NIP / NUPTK <span className="text-gray-400 font-normal">(Opsional)</span>
                  </label>
                  <input
                    type="text"
                    value={nip}
                    onChange={(e) => setNip(e.target.value)}
                    placeholder="Membantu admin menautkan data"
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 text-sm bg-gray-50 dark:bg-[#0a0a0a] focus:border-teal-600 focus:ring-1 focus:ring-teal-600 outline-none text-gray-900 dark:text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300">
                    No. WhatsApp <span className="text-gray-400 font-normal">(Opsional)</span>
                  </label>
                  <input
                    type="tel"
                    value={phoneWa}
                    onChange={(e) => setPhoneWa(e.target.value)}
                    placeholder="08xxxxxxxxxx"
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 text-sm bg-gray-50 dark:bg-[#0a0a0a] focus:border-teal-600 focus:ring-1 focus:ring-teal-600 outline-none text-gray-900 dark:text-white"
                  />
                </div>
              </div>

              {/* Password Section */}
              <div className="pt-1 border-t border-gray-100 dark:border-gray-800 space-y-2.5">
                <div>
                  <h3 className="text-xs font-bold text-gray-800 dark:text-white">
                    {hasPassword ? 'Password Akun (Sudah Terisi)' : 'Buat Password Akun*'}
                  </h3>
                  <p className="text-[11px] text-gray-500 dark:text-gray-400">
                    {hasPassword
                      ? 'Password sebelumnya tetap tersimpan. Anda boleh langsung mengajukan ulang.'
                      : 'Password digunakan agar setelah disetujui Anda bisa login langsung pakai email & password (serta mode offline).'}
                  </p>
                </div>

                {!hasPassword && (
                  <>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        placeholder="Password baru (min. 8 karakter)"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        autoComplete="new-password"
                        className="w-full px-3 py-2.5 pr-10 rounded-xl border border-gray-200 dark:border-gray-700 text-sm bg-gray-50 dark:bg-[#0a0a0a] focus:border-teal-600 focus:ring-1 focus:ring-teal-600 outline-none text-gray-900 dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                      >
                        {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>

                    {password && (
                      <div className="flex items-center gap-2">
                        <div className="flex-1 flex gap-1">
                          {[1, 2, 3, 4, 5].map((i) => (
                            <div
                              key={i}
                              className={`h-1 flex-1 rounded-full transition-all ${
                                i <= passwordStrength.score ? passwordStrength.color : 'bg-gray-200 dark:bg-gray-700'
                              }`}
                            />
                          ))}
                        </div>
                        <span
                          className={`text-[10px] font-medium ${
                            passwordStrength.score <= 1
                              ? 'text-red-500'
                              : passwordStrength.score <= 3
                              ? 'text-amber-500'
                              : 'text-emerald-500'
                          }`}
                        >
                          {passwordStrength.label}
                        </span>
                      </div>
                    )}

                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        placeholder="Konfirmasi password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        autoComplete="new-password"
                        className={`w-full px-3 py-2.5 rounded-xl border text-sm bg-gray-50 dark:bg-[#0a0a0a] focus:ring-1 outline-none text-gray-900 dark:text-white ${
                          confirmPassword && confirmPassword !== password
                            ? 'border-red-400 focus:border-red-500 focus:ring-red-500'
                            : confirmPassword && confirmPassword === password
                            ? 'border-emerald-400 focus:border-emerald-500 focus:ring-emerald-500'
                            : 'border-gray-200 dark:border-gray-700 focus:border-teal-600 focus:ring-teal-600'
                        }`}
                      />
                      {confirmPassword && (
                        <span className="absolute right-3 top-1/2 -translate-y-1/2">
                          {confirmPassword === password ? (
                            <Check size={16} className="text-emerald-500" />
                          ) : (
                            <span className="text-red-400 text-xs">✗</span>
                          )}
                        </span>
                      )}
                    </div>
                  </>
                )}
              </div>

              {/* Notice before submit */}
              <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/40 p-3 text-[11px] text-amber-800 dark:text-amber-300 leading-relaxed">
                Setelah menekan <strong>Ajukan Registrasi</strong>, bukti pendaftaran &amp; tombol WhatsApp Admin akan dikirim ke email Anda. Anda baru dapat masuk ke Dashboard setelah pengajuan disetujui oleh Admin.
              </div>

              <button
                type="submit"
                disabled={!canSubmit}
                className="w-full py-3 bg-teal-700 hover:bg-teal-800 text-white rounded-xl font-bold text-sm shadow-lg shadow-teal-700/15 active:scale-[0.98] transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {isSubmitting ? (
                  <>
                    <RefreshCw size={15} className="animate-spin" /> Mengirim Pengajuan...
                  </>
                ) : (
                  <>
                    <Send size={15} /> Ajukan / Kirim Registrasi
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleCancelAndBack}
                className="w-full py-2 text-xs font-semibold text-gray-500 hover:text-red-600 transition-colors flex items-center justify-center gap-1.5"
              >
                <ArrowLeft size={13} /> Batalkan &amp; Kembali ke Halaman Login
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
