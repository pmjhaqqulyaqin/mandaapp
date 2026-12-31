import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Capacitor } from '@capacitor/core';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate, useLocation, useSearchParams, Link } from 'react-router-dom';
import { useSiteSettings } from '../hooks/api/useSettings';
import { API_BASE_URL } from '../lib/api';
import { hasCachedCredentials } from '../lib/offlineAuth';
import {
  clearPendingRedirect,
  consumePendingRedirect,
  formatLocationPath,
  isSafeInternalRedirectPath,
} from '../lib/pendingRedirect';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
  ArrowRight,
  Users,
  UserPlus,
  ArrowLeft,
} from 'lucide-react';

const SERVER_BASE = API_BASE_URL.replace(/\/api$/, '');

export const LoginPage = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isLoadingState, setIsLoadingState] = useState(false);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [hasOfflineLogin, setHasOfflineLogin] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [showForgotInfo, setShowForgotInfo] = useState(false);

  const { login, isLoading: authLoading, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const resolvedDestRef = useRef<string | null>(null);

  const resolvePostLoginDest = useCallback(
    (targetUser: { role?: string | null; approvalStatus?: string | null } | null) => {
      const role = targetUser?.role;
      const isApproved = !targetUser?.approvalStatus || targetUser.approvalStatus === 'approved';
      const stateFrom = formatLocationPath((location.state as any)?.from);

      if (role === 'orang_tua') {
        if (isSafeInternalRedirectPath(stateFrom) && stateFrom.startsWith('/portal-ortu')) {
          clearPendingRedirect();
          return stateFrom;
        }
        return consumePendingRedirect((p) => p.startsWith('/portal-ortu')) || '/portal-ortu';
      }

      if (!role || !isApproved) {
        // Keep pendingRedirect stored so SelectRolePage restores it once approved
        return '/select-role';
      }

      if (isSafeInternalRedirectPath(stateFrom) && !stateFrom.startsWith('/portal-ortu')) {
        clearPendingRedirect();
        return stateFrom;
      }
      return consumePendingRedirect((p) => !p.startsWith('/portal-ortu')) || '/dashboard';
    },
    [location.state]
  );
  const [authTab, setAuthTab] = useState<'masuk' | 'daftar'>(() =>
    searchParams.get('tab') === 'daftar' ? 'daftar' : 'masuk'
  );
  const { get } = useSiteSettings();

  const logoRaw = get('logo_url');
  const logoUrl = logoRaw
    ? logoRaw.startsWith('/') ? `${SERVER_BASE}${logoRaw}` : logoRaw
    : '/new_logo_pwa.png';

  const schoolName = get('school_name') || 'MAN 2 LOMBOK TIMUR';

  // Sync ?tab=daftar query parameter cleanly
  useEffect(() => {
    if (searchParams.get('tab') === 'daftar') {
      setAuthTab('daftar');
    }
  }, [searchParams]);

  // Auto-redirect if already authenticated
  useEffect(() => {
    if (isAuthenticated && user) {
      const dest = resolvedDestRef.current || resolvePostLoginDest(user);
      resolvedDestRef.current = dest;
      navigate(dest, { replace: true });
    }
  }, [isAuthenticated, user, navigate, resolvePostLoginDest]);

  // Handle OAuth error parameters
  useEffect(() => {
    const oauthError = searchParams.get('error');
    if (oauthError) {
      const errorMessages: Record<string, string> = {
        'invalid_code': 'Kode autentikasi tidak valid. Silakan coba lagi.',
        'state_not_found': 'Sesi autentikasi expired. Silakan coba lagi.',
        'state_mismatch': 'Terjadi masalah sinkronisasi (state mismatch). Pastikan jam sistem Anda benar, atau coba gunakan Mode Incognito.',
        'oauth_provider_not_found': 'Provider OAuth tidak ditemukan.',
        'unable_to_get_user_info': 'Gagal mendapatkan informasi dari Google.',
        'email_not_found': 'Email tidak ditemukan dari akun Google Anda.',
        'no_code': 'Gagal mendapatkan kode dari Google.',
        'invalid_callback_request': 'Permintaan callback tidak valid.',
      };
      setError(errorMessages[oauthError] || `Login dengan Google gagal (${oauthError}). Silakan coba lagi.`);
      searchParams.delete('error');
      searchParams.delete('error_description');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  // Track online/offline status & cached credentials
  useEffect(() => {
    const goOnline = () => setIsOffline(false);
    const goOffline = () => setIsOffline(true);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    hasCachedCredentials().then(setHasOfflineLogin);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  const handleLogin = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) return;

    setIsLoadingState(true);
    setError('');

    try {
      await login(email, password);
      const savedUser = localStorage.getItem('mandualotim_user');
      const parsedUser = savedUser ? JSON.parse(savedUser) : null;
      const dest = resolvedDestRef.current || resolvePostLoginDest(parsedUser);
      resolvedDestRef.current = dest;
      navigate(dest, { replace: true });
    } catch (err: any) {
      const msg = err?.message || '';
      const msgLower = msg.toLowerCase();

      if (msg === 'OFFLINE_NO_CACHE') {
        setError('Anda belum pernah login dengan email & password di perangkat ini. Hubungkan internet lalu login sekali menggunakan email & password (bukan Google) untuk mengaktifkan mode offline.');
      } else if (msg === 'OFFLINE_WRONG_PASSWORD') {
        setError('Password yang Anda masukkan tidak cocok dengan data offline yang tersimpan. Periksa kembali password Anda.');
      } else if (msg === 'OFFLINE_EXPIRED') {
        setError('Data login offline Anda sudah kedaluwarsa (>30 hari). Hubungkan internet dan login ulang untuk memperbarui.');
      } else if (!navigator.onLine || msgLower.includes('fetch') || msgLower.includes('network') || msgLower.includes('abort')) {
        setError('Anda sedang offline. Login dengan email & password minimal sekali saat online untuk mengaktifkan mode offline.');
      } else {
        setError(msg || 'Login gagal. Periksa email dan password Anda.');
      }
    } finally {
      setIsLoadingState(false);
    }
  }, [email, password, login, resolvePostLoginDest, navigate]);

  const handleGoogleLogin = useCallback(async (mode: 'login' | 'register' = 'login') => {
    setError('');
    try {
      const nativeBridge = (window as Window & {
        AndroidNativeBridge?: { openAuthUrl?: (url: string) => void };
      }).AndroidNativeBridge;
      if (Capacitor.isNativePlatform() && nativeBridge && typeof nativeBridge.openAuthUrl === 'function') {
        nativeBridge.openAuthUrl(`${window.location.origin}/api/native-auth/google`);
        return;
      }

      const { signIn } = await import('../lib/auth-client');
      const callbackPath = mode === 'register' ? '/select-role?mode=register' : '/select-role';
      const res = await signIn.social({
        provider: 'google',
        callbackURL: window.location.origin + callbackPath,
      });
      if (res?.error) {
        setError(res.error.message || res.error.statusText || 'Gagal memulai login Google. Silakan coba lagi.');
      }
    } catch (err: any) {
      setError(err?.message || 'Gagal memulai login Google. Silakan coba lagi.');
    }
  }, []);

  const isLoading = isLoadingState || authLoading;

  return (
    <>
      <style>{`
        @keyframes blob-glow {
          0%, 100% { transform: scale(1) translate(0px, 0px); }
          33% { transform: scale(1.08) translate(25px, -30px); }
          66% { transform: scale(0.92) translate(-18px, 18px); }
        }
        .bg-dots {
          background-image: radial-gradient(rgba(13,148,136,0.06) 1.5px, transparent 1.5px);
          background-size: 24px 24px;
        }
      `}</style>

      <div className="flex min-h-[100dvh] items-center justify-center bg-[#fafcfa] px-4 py-8 text-slate-900 relative overflow-hidden font-sans selection:bg-teal-100 selection:text-teal-900">
        {/* Dot pattern overlay */}
        <div className="absolute inset-0 bg-dots pointer-events-none z-10" />

        {/* Ambient glow blobs */}
        <div
          className="absolute -left-20 -top-20 w-96 h-96 rounded-full bg-teal-500/10 blur-[100px] pointer-events-none z-0"
          style={{ animation: 'blob-glow 11s ease-in-out infinite' }}
        />
        <div
          className="absolute right-0 bottom-0 w-[500px] h-[500px] rounded-full bg-teal-500/5 blur-[120px] pointer-events-none z-0"
          style={{ animation: 'blob-glow 13s ease-in-out infinite alternate' }}
        />

        {/* Centered Login Card (matching ParentLoginPage layout) */}
        <main className="relative w-full max-w-[360px] sm:max-w-[380px] z-20">
          <section className="rounded-3xl border border-slate-200/60 bg-white p-6 shadow-md">
            {/* Brand Header */}
            <div className="mb-5 flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <Link to="/" className="flex min-w-0 items-center gap-2.5 group">
                <span className="relative h-8 w-8 shrink-0 flex items-center justify-center transition-transform group-hover:scale-105 duration-300">
                  <img
                    src={logoUrl}
                    alt={schoolName}
                    className="h-8 w-8 object-contain"
                  />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-extrabold leading-none tracking-tight text-teal-950">
                    MANDALOTIM <span className="text-slate-500 font-bold">App</span>
                  </span>
                  <span className="block text-[9px] font-bold uppercase tracking-wider text-teal-700 mt-1 truncate">
                    {schoolName}
                  </span>
                </span>
              </Link>

              <span className="shrink-0 rounded-lg bg-teal-50/90 border border-teal-100 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-teal-800">
                LOGIN PEGAWAI
              </span>
            </div>

            {/* Offline Notice */}
            {isOffline && (
              <div className="mb-3.5 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-800">
                <span className="h-2 w-2 rounded-full bg-amber-500 animate-pulse shrink-0" />
                <span>
                  {hasOfflineLogin ? 'Mode Offline — gunakan password untuk masuk.' : 'Anda sedang offline.'}
                </span>
              </div>
            )}

            {/* Error Alert */}
            {error && (
              <div
                role="alert"
                className="mb-3.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-medium text-red-600 leading-relaxed"
              >
                {error}
              </div>
            )}

            {/* 2-Tab Mode Switcher: Masuk Pegawai | Daftar Akun Baru */}
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200/70 mb-4" role="tablist" aria-label="Mode akses pegawai">
              <button
                type="button"
                role="tab"
                aria-selected={authTab === 'masuk'}
                onClick={() => { setAuthTab('masuk'); setError(''); }}
                className={`py-2 px-2 rounded-lg text-xs font-bold transition-all ${
                  authTab === 'masuk'
                    ? 'bg-white text-teal-800 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Masuk Pegawai
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={authTab === 'daftar'}
                onClick={() => { setAuthTab('daftar'); setError(''); }}
                className={`py-2 px-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                  authTab === 'daftar'
                    ? 'bg-white text-teal-800 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>Daftar Akun</span>
                <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold leading-none">
                  Baru
                </span>
              </button>
            </div>

            {authTab === 'daftar' ? (
              /* ── TAB DAFTAR AKUN PEGAWAI BARU ── */
              <div className="space-y-3.5">
                <div className="rounded-2xl bg-gradient-to-br from-teal-50 to-emerald-50 border border-teal-200 p-3.5 space-y-2">
                  <p className="text-xs font-bold text-teal-900 flex items-center gap-1.5">
                    <UserPlus className="h-4 w-4 text-teal-700 shrink-0" />
                    <span>Alur Registrasi Pegawai Baru</span>
                  </p>
                  <ol className="text-[11px] text-teal-900/90 space-y-1.5 pl-4 list-decimal leading-relaxed">
                    <li>Klik tombol <strong>Daftar dengan Akun Google</strong> di bawah.</li>
                    <li>Lengkapi nama, (opsional NIP/WA), dan buat password, lalu klik <strong>Ajukan Registrasi</strong>.</li>
                    <li>Tunggu <strong>persetujuan Admin</strong> — bukti pengajuan &amp; tombol WA Admin langsung dikirim ke email Anda.</li>
                  </ol>
                </div>

                <button
                  type="button"
                  disabled={isOffline}
                  onClick={() => handleGoogleLogin('register')}
                  className={`flex h-11 w-full items-center justify-center gap-2 rounded-xl px-3 text-xs font-bold transition-all shadow-md ${
                    isOffline
                      ? 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed shadow-none'
                      : 'bg-teal-700 text-white hover:bg-teal-800 active:scale-[0.99]'
                  }`}
                >
                  <span className="bg-white rounded-full p-1 flex items-center justify-center">
                    <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
                      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                    </svg>
                  </span>
                  <span>{isOffline ? 'Daftar Google (perlu internet)' : 'Daftar Akun Pegawai dengan Google'}</span>
                </button>

                <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-[11px] text-amber-800 leading-relaxed">
                  <strong>Catatan:</strong> Khusus untuk Guru / Pegawai {schoolName} dan memerlukan persetujuan Admin sebelum dapat mengakses Dashboard.
                </div>

                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => { setAuthTab('masuk'); setError(''); }}
                    className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 hover:text-teal-800 hover:underline"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Sudah punya akun? Kembali ke Masuk</span>
                  </button>
                </div>

                {/* Shared Footer */}
                <div className="flex items-center justify-center gap-4 pt-1 text-[11px] font-bold">
                  <Link to="/" className="text-slate-600 transition-colors hover:text-teal-700">
                    Kembali
                  </Link>
                  <span className="text-slate-200" aria-hidden="true">|</span>
                  <Link
                    to="/portal-ortu/login"
                    className="inline-flex items-center gap-1 text-teal-700 transition-colors hover:text-teal-900"
                  >
                    <Users className="h-3.5 w-3.5" />
                    Login Orang Tua
                  </Link>
                </div>

                <div className="flex items-center justify-center gap-2 border-t border-slate-100 pt-3 text-[10px] text-slate-400">
                  <Link to="/privacy" className="hover:text-teal-700 transition-colors">Kebijakan Privasi</Link>
                  <span aria-hidden="true">•</span>
                  <Link to="/data-deletion" className="hover:text-teal-700 transition-colors">Penghapusan Data</Link>
                </div>

                <div className="pt-1 flex items-center justify-center gap-2 text-[10px] font-mono font-semibold text-slate-400">
                  <span>{isOffline ? '⚫ offline' : '🟢 online'}</span>
                  <span aria-hidden="true">|</span>
                  <span>cache: {hasOfflineLogin ? '✅' : '❌'}</span>
                </div>
              </div>
            ) : (
            /* ── TAB MASUK PEGAWAI ── */
            <form onSubmit={handleLogin} className="space-y-3.5">
              {/* EMAIL */}
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5"
                >
                  EMAIL
                </label>
                <div className="relative">
                  <div className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400">
                    <Mail className="h-3.5 w-3.5" />
                  </div>
                  <input
                    id="login-email"
                    type="email"
                    name="email"
                    autoComplete="email"
                    placeholder="Email pegawai / guru"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-3 text-xs text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-teal-500 focus:bg-white"
                  />
                </div>
              </div>

              {/* PASSWORD */}
              <div>
                <label
                  htmlFor="login-password"
                  className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5"
                >
                  PASSWORD
                </label>
                <div className="relative">
                  <div className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400">
                    <Lock className="h-3.5 w-3.5" />
                  </div>
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    autoComplete="current-password"
                    placeholder="Password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-9 text-xs text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-teal-500 focus:bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label="Tampilkan password"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 transition-colors hover:text-slate-600"
                  >
                    {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>

              {/* Remember Device + Forgot */}
              <div className="flex items-center justify-between px-0.5 pt-0.5">
                <label className="flex cursor-pointer select-none items-center gap-2">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-slate-300 text-teal-700 accent-teal-700 focus:ring-teal-600"
                  />
                  <span className="text-xs font-medium text-slate-600">
                    Ingat akun di perangkat ini
                  </span>
                </label>
                <button
                  type="button"
                  onClick={() => setShowForgotInfo(!showForgotInfo)}
                  className="text-[11px] font-bold text-teal-700 hover:text-teal-900 transition-colors"
                >
                  Lupa Password?
                </button>
              </div>

              {showForgotInfo && (
                <div className="rounded-xl border border-teal-100 bg-teal-50 px-3 py-2 text-[11px] text-teal-800 text-center leading-relaxed font-medium">
                  Silakan hubungi <strong>Admin/Operator</strong> madrasah untuk mereset password akun Anda.
                </div>
              )}

              {/* Submit CTA */}
              <button
                type="submit"
                disabled={isLoading}
                className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 text-xs font-bold text-white shadow-md shadow-teal-700/10 hover:bg-teal-800 hover:scale-[1.01] active:scale-[0.99] transition-all disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:scale-100"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    MEMPROSES...
                  </>
                ) : (
                  <>
                    Masuk Sistem
                    <ArrowRight className="h-3.5 w-3.5" />
                  </>
                )}
              </button>

              {/* Divider */}
              <div className="flex items-center gap-3 py-0.5">
                <div className="flex-1 h-px bg-slate-200" />
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">atau</span>
                <div className="flex-1 h-px bg-slate-200" />
              </div>

              {/* Google Login */}
              <button
                type="button"
                disabled={isOffline}
                onClick={() => handleGoogleLogin('login')}
                className={`flex h-10 w-full items-center justify-center gap-2 rounded-xl border px-3 text-xs font-bold transition-all shadow-sm ${
                  isOffline
                    ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 hover:border-slate-300'
                }`}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                  <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                  <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                </svg>
                {isOffline ? 'Google (perlu internet)' : 'Masuk dengan Google'}
              </button>

              {/* Quick CTA strip for first-time employees */}
              <div className="rounded-xl bg-teal-50/70 border border-teal-200/80 px-3 py-2.5 text-center space-y-1">
                <p className="text-[11px] text-slate-600">Baru pertama kali menggunakan aplikasi?</p>
                <button
                  type="button"
                  onClick={() => { setAuthTab('daftar'); setError(''); }}
                  className="inline-flex items-center gap-1 text-xs font-extrabold text-teal-800 hover:text-teal-950 hover:underline"
                >
                  <span>Daftar Akun Pegawai Baru</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Access note */}
              <div className="flex items-center justify-center gap-1.5 pt-0.5 text-[10px] text-slate-400">
                <ShieldCheck className="h-3.5 w-3.5 text-teal-600 shrink-0" />
                <span>Akses khusus pegawai {schoolName}</span>
              </div>

              {/* Navigation links */}
              <div className="flex items-center justify-center gap-4 pt-0.5 text-[11px] font-bold">
                <Link
                  to="/"
                  className="text-slate-600 transition-colors hover:text-teal-700"
                >
                  Kembali
                </Link>
                <span className="text-slate-200" aria-hidden="true">|</span>
                <Link
                  to="/portal-ortu/login"
                  className="inline-flex items-center gap-1 text-teal-700 transition-colors hover:text-teal-900"
                >
                  <Users className="h-3.5 w-3.5" />
                  Login Orang Tua
                </Link>
              </div>

              {/* Policy Footer Links */}
              <div className="flex items-center justify-center gap-2 border-t border-slate-100 pt-3 text-[10px] text-slate-400">
                <Link to="/privacy" className="hover:text-teal-700 transition-colors">
                  Kebijakan Privasi
                </Link>
                <span aria-hidden="true">•</span>
                <Link to="/data-deletion" className="hover:text-teal-700 transition-colors">
                  Penghapusan Data
                </Link>
              </div>

              {/* Online & Cache Status Checklist */}
              <div className="pt-1 flex items-center justify-center gap-2 text-[10px] font-mono font-semibold text-slate-400">
                <span>{isOffline ? '⚫ offline' : '🟢 online'}</span>
                <span aria-hidden="true">|</span>
                <span>cache: {hasOfflineLogin ? '✅' : '❌'}</span>
              </div>
            </form>
            )}
          </section>
        </main>
      </div>
    </>
  );
};
