import React, { useState, useEffect, useCallback } from 'react';
import { Capacitor } from '@capacitor/core';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate, useLocation, useSearchParams, Link } from 'react-router-dom';
import { useSiteSettings } from '../hooks/api/useSettings';
import { API_BASE_URL } from '../lib/api';
import { hasCachedCredentials } from '../lib/offlineAuth';
import { FeaturesDetailDrawer } from '../components/FeaturesDetailDrawer';
import {
  LogIn,
  ArrowRight,
  ShieldCheck,
  LayoutDashboard,
  Users,
  CalendarCheck2,
  ScanLine,
  ChevronRight,
  Lock,
  Mail,
} from 'lucide-react';

const SERVER_BASE = API_BASE_URL.replace(/\/api$/, '');

/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   Typewriter Hook
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */
const TAGLINES = [
  'Tertib, cepat, dan terukur.',
  'Kelola akademik & kesiswaan digital.',
  'Portal informasi resmi madrasah.',
  'Administrasi cerdas untuk semua.',
];

function useTypewriter(lines: string[], typeSpeed = 60, deleteSpeed = 35, pause = 2200) {
  const [text, setText] = useState('');
  const [lineIdx, setLineIdx] = useState(0);
  const [charIdx, setCharIdx] = useState(0);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const current = lines[lineIdx];
    let timeout: ReturnType<typeof setTimeout>;

    if (!deleting && charIdx < current.length) {
      timeout = setTimeout(() => {
        setText(current.slice(0, charIdx + 1));
        setCharIdx(charIdx + 1);
      }, typeSpeed);
    } else if (!deleting && charIdx === current.length) {
      timeout = setTimeout(() => setDeleting(true), pause);
    } else if (deleting && charIdx > 0) {
      timeout = setTimeout(() => {
        setText(current.slice(0, charIdx - 1));
        setCharIdx(charIdx - 1);
      }, deleteSpeed);
    } else if (deleting && charIdx === 0) {
      setDeleting(false);
      setLineIdx((lineIdx + 1) % lines.length);
    }

    return () => clearTimeout(timeout);
  }, [charIdx, deleting, lineIdx, lines, typeSpeed, deleteSpeed, pause]);

  return text;
}

/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   Phone Mockup Component (right side, lg only)
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */
function PhoneMockup({ logoUrl }: { logoUrl: string }) {
  return (
    <div className="hidden lg:col-span-5 lg:flex items-center justify-center relative select-none">
      <div
        className="relative w-full max-w-[280px] max-h-[calc(100dvh-7rem)] aspect-[9/18.5] bg-slate-950 rounded-[3rem] p-3 shadow-2xl border-4 border-slate-900/90 overflow-hidden"
        style={{ animation: 'float-mockup 6s ease-in-out infinite' }}
      >
        {/* Dynamic Island */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-36 h-6 bg-slate-950 rounded-b-2xl z-50 flex items-center justify-center">
          <div className="w-12 h-1 bg-slate-800 rounded-full" />
        </div>

        {/* Screen */}
        <div className="w-full h-full bg-[#f9fbf6] rounded-[2.5rem] overflow-hidden flex flex-col justify-between p-4 pt-8 text-slate-800 relative">
          {/* Phone Header */}
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-1.5">
              <img src={logoUrl} alt="" className="w-3.5 h-3.5 object-contain" />
              <span className="text-[8px] font-black text-teal-950 tracking-tight whitespace-nowrap">MANDALOTIM App</span>
            </div>
            <div className="flex items-center gap-1">
              <span className="relative flex h-1.5 w-1.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-75" />
                <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500" />
              </span>
              <span className="text-[7px] font-bold text-slate-400">Sinkron</span>
            </div>
          </div>

          {/* Card 1 — Presensi */}
          <div className="bg-white rounded-2xl p-3 shadow-sm border border-slate-100 flex-1 flex flex-col justify-between max-h-[140px] mb-3">
            <div>
              <span className="text-[8px] uppercase font-bold text-slate-400 tracking-wider">HARI INI</span>
              <p className="text-[12px] font-black text-slate-900 mt-0.5">Layanan Presensi &amp; Kelas</p>
            </div>
            <div className="flex items-end justify-between mt-2">
              <div>
                <span className="text-2xl font-black text-teal-700">94.8%</span>
                <span className="ml-1.5 text-[7px] font-bold text-emerald-600 bg-emerald-50 px-1 py-0.5 rounded">+1.2%</span>
              </div>
            </div>
            <div className="flex items-center gap-1.5 mt-2 bg-teal-50/50 rounded-lg px-2 py-1">
              <ScanLine className="w-2.5 h-2.5 text-teal-700" />
              <span className="text-[8px] font-bold text-teal-800">1,240 Siswa Terabsen</span>
            </div>
          </div>

          {/* Card 2 — Agenda */}
          <div className="bg-white rounded-2xl p-3 shadow-sm border border-slate-100 flex-1 flex flex-col justify-between max-h-[120px] mb-3">
            <div className="flex items-center justify-between">
              <span className="text-[8px] uppercase font-bold text-slate-400 tracking-wider">AGENDA</span>
              <CalendarCheck2 className="w-3.5 h-3.5 text-teal-600" />
            </div>
            <div className="mt-1.5">
              <p className="text-[9px] font-bold text-slate-800">Rapat Koordinasi TU</p>
              <p className="text-[7px] font-semibold text-slate-400 mt-0.5">Pukul 09.30 - Selesai</p>
            </div>
            <p className="text-[7px] font-bold text-teal-700 mt-2">18 Agenda Aktif</p>
          </div>

          {/* Card 3 — Info (dark) */}
          <div className="rounded-xl bg-teal-900 p-3 text-white shadow-sm flex flex-col justify-between mb-2">
            <span className="text-[8px] font-bold text-teal-300 tracking-wider">INFO MADRASAH</span>
            <p className="text-[9px] font-medium text-slate-100 mt-1 leading-relaxed">
              Sistem informasi terpadu untuk administrasi &amp; akademik madrasah.
            </p>
          </div>

          {/* Phone Nav */}
          <div className="pt-2 border-t border-slate-100 flex justify-around text-slate-400">
            <div className="flex flex-col items-center gap-0.5">
              <LayoutDashboard className="w-3.5 h-3.5 text-teal-700" />
              <span className="text-[7px] font-extrabold text-teal-700">Beranda</span>
            </div>
            <div className="flex flex-col items-center gap-0.5">
              <Users className="w-3.5 h-3.5" />
              <span className="text-[7px] font-extrabold">Wali</span>
            </div>
            <div className="flex flex-col items-center gap-0.5">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span className="text-[7px] font-extrabold">Aman</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   LOGIN PAGE (main export)
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */
export const LoginPage = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoadingState, setIsLoadingState] = useState(false);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [hasOfflineLogin, setHasOfflineLogin] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [showForgotInfo, setShowForgotInfo] = useState(false);
  const [showLoginForm, setShowLoginForm] = useState(false);
  const [showFeaturesDrawer, setShowFeaturesDrawer] = useState(false);

  const { login, isLoading: authLoading, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { get } = useSiteSettings();

  const typedText = useTypewriter(TAGLINES);

  // ━━ AUTO-REDIRECT if already logged in ━━
  useEffect(() => {
    if (isAuthenticated && user) {
      const defaultDest = user.role === 'orang_tua' ? '/portal-ortu' : '/dashboard';
      const from = location.state?.from?.pathname || defaultDest;
      navigate(from, { replace: true });
    }
  }, [isAuthenticated, user, navigate, location.state]);

  // Logo from settings
  const logoRaw = get('logo_url');
  const logoUrl = logoRaw
    ? logoRaw.startsWith('/') ? `${SERVER_BASE}${logoRaw}` : logoRaw
    : '/new_logo_pwa.png';

  const schoolName = get('school_name') || 'MAN 2 LOMBOK TIMUR';
  const schoolSubtitle = get('school_subtitle') || 'Kab. Lombok Timur - NTB';

  // Detect OAuth error from URL query params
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
      setShowLoginForm(true);
      searchParams.delete('error');
      searchParams.delete('error_description');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  // Track online/offline status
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
      const parsedRole = savedUser ? JSON.parse(savedUser)?.role : null;
      const defaultDest = parsedRole === 'orang_tua' ? '/portal-ortu' : '/dashboard';
      const from = location.state?.from?.pathname || defaultDest;
      navigate(from, { replace: true });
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
  }, [email, password, login, location.state, navigate]);

  const handleGoogleLogin = useCallback(async () => {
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
      const res = await signIn.social({
        provider: 'google',
        callbackURL: window.location.origin + '/select-role',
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
      {/* ── Global Animations ── */}
      <style>{`
        @keyframes float-mockup {
          0%, 100% { transform: translateY(0px) rotate(0deg); }
          50% { transform: translateY(-12px) rotate(1deg); }
        }
        @keyframes blob-glow {
          0%, 100% { transform: scale(1) translate(0px, 0px); }
          33% { transform: scale(1.1) translate(30px, -40px); }
          66% { transform: scale(0.9) translate(-20px, 20px); }
        }
        @keyframes blink { 0%,100%{opacity:1} 50%{opacity:0} }
        .bg-dots {
          background-image: radial-gradient(rgba(13,148,136,0.06) 1.5px, transparent 1.5px);
          background-size: 24px 24px;
        }
      `}</style>

      <div className="min-h-[100dvh] w-full overflow-x-clip bg-[#fafcfa] text-slate-800 relative flex flex-col justify-between font-sans selection:bg-teal-100 selection:text-teal-900">
        {/* ── Dot pattern ── */}
        <div className="absolute inset-0 bg-dots pointer-events-none z-10" />

        {/* ── Animated blobs ── */}
        <div
          className="absolute -left-20 -top-20 w-96 h-96 rounded-full bg-teal-500/10 blur-[100px] pointer-events-none z-0"
          style={{ animation: 'blob-glow 10s ease-in-out infinite' }}
        />
        <div
          className="absolute right-0 bottom-0 w-[500px] h-[500px] rounded-full bg-emerald-500/5 blur-[120px] pointer-events-none z-0"
          style={{ animation: 'blob-glow 12s ease-in-out infinite alternate' }}
        />
        <div className="absolute left-1/3 top-1/2 -translate-y-1/2 w-80 h-80 rounded-full bg-teal-500/5 blur-[100px] pointer-events-none z-0" />

        {/* ════════════ MAIN ════════════ */}
        <main className="relative z-20 flex-1 w-full max-w-7xl mx-auto px-5 sm:px-6 md:px-10 lg:px-12 flex items-center justify-center py-6 sm:py-8 lg:py-10">
          <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-10 items-center">

            {/* ──────── LEFT SIDE ──────── */}
            <div className="lg:col-span-7 flex flex-col space-y-4 sm:space-y-5 items-center text-center lg:items-start lg:text-left">

              {/* Logo + School Name */}
              <div className="flex flex-col lg:flex-row items-center lg:items-center text-center lg:text-left gap-2.5 sm:gap-3">
                <div className="relative h-12 w-12 sm:h-14 sm:w-14 shrink-0 flex items-center justify-center transition-transform hover:scale-105 duration-300">
                  <img src={logoUrl} alt="Logo" className="h-full w-full object-contain" />
                </div>
                <div className="space-y-0.5 sm:space-y-1">
                  <h2 className="text-xs sm:text-sm font-black tracking-[0.2em] text-slate-800 uppercase">
                    {schoolName}
                  </h2>
                  <p className="text-[10px] sm:text-xs font-semibold text-slate-500 tracking-wide">
                    {schoolSubtitle}
                  </p>
                </div>
              </div>

              {/* Title */}
              <div className="space-y-1.5 sm:space-y-2 w-full flex flex-col items-center lg:items-start">
                <h1 className="text-[32px] sm:text-5xl lg:text-[58px] xl:text-[64px] font-black tracking-tight text-teal-950 whitespace-nowrap leading-none">
                  MANDALOTIM <span className="text-slate-500 font-extrabold">App</span>
                </h1>
                <div className="text-sm sm:text-base lg:text-xl min-h-[1.7em] leading-relaxed text-slate-600 font-semibold px-2 lg:px-0 pt-0.5">
                  <span className="text-teal-600 font-medium">{typedText}</span>
                  <span
                    className="ml-1 inline-block w-[2px] h-[1.1em] bg-teal-600 align-middle"
                    style={{ animation: 'blink 1s infinite' }}
                  />
                </div>
              </div>

              {/* Description */}
              <p className="text-xs sm:text-sm leading-relaxed text-slate-500 font-medium max-w-md mx-auto lg:mx-0">
                Satu portal digital untuk mengelola administrasi, kegiatan akademik, kesiswaan,
                bimbingan konseling, keuangan, dan portal informasi langsung bagi wali murid.
              </p>

              {/* ── Offline indicator ── */}
              {isOffline && (
                <div className="flex items-center gap-2 px-3 py-1.5 bg-amber-50 border border-amber-200 rounded-lg">
                  <span className="w-2 h-2 bg-amber-400 rounded-full animate-pulse" />
                  <span className="text-xs text-amber-700 font-medium">
                    {hasOfflineLogin ? 'Mode Offline — gunakan password untuk masuk' : 'Anda sedang offline'}
                  </span>
                </div>
              )}

              {/* ── Error message ── */}
              {error && (
                <div className="w-full max-w-md mx-auto lg:mx-0 p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-600 font-medium">
                  {error}
                </div>
              )}

              {/* ════ Login Area ════ */}
              {!showLoginForm ? (
                /* ── CTA Buttons (default view) ── */
                <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-3 pt-0.5 justify-center lg:justify-start w-full max-w-md mx-auto lg:mx-0">
                  <button
                    onClick={() => setShowLoginForm(true)}
                    className="inline-flex h-12 w-full sm:w-auto items-center justify-center gap-2.5 rounded-xl bg-teal-700 px-6 text-sm font-extrabold text-white shadow-md shadow-teal-700/20 hover:bg-teal-800 hover:scale-[1.01] active:scale-[0.99] transition-all duration-200"
                  >
                    <LogIn className="w-5 h-5" />
                    Login Pegawai
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => navigate('/portal-ortu/login')}
                    className="inline-flex h-12 w-full sm:w-auto items-center justify-center gap-2.5 rounded-xl bg-white border border-teal-200 px-6 text-sm font-extrabold text-slate-800 shadow-sm hover:bg-teal-50/50 hover:border-teal-300 hover:scale-[1.01] active:scale-[0.99] transition-all duration-200"
                  >
                    <Users className="w-5 h-5 text-teal-700" />
                    Login Orang Tua
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                /* ── Login Form (expanded) ── */
                <div className="w-full max-w-md mx-auto lg:mx-0 space-y-3 animate-in fade-in slide-in-from-bottom-2 duration-300">
                  <form onSubmit={handleLogin} className="space-y-3">
                    {/* Email */}
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                        <Mail className="w-4.5 h-4.5 text-teal-600" />
                      </div>
                      <input
                        id="login-email"
                        type="email"
                        placeholder="Email"
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                        className="w-full h-12 pl-11 pr-4 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-transparent transition-all shadow-sm"
                      />
                    </div>

                    {/* Password */}
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                        <Lock className="w-4.5 h-4.5 text-teal-600" />
                      </div>
                      <input
                        id="login-password"
                        type="password"
                        placeholder="Password"
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                        className="w-full h-12 pl-11 pr-4 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-transparent transition-all shadow-sm"
                      />
                    </div>

                    {/* Remember + Forgot */}
                    <div className="flex items-center justify-between text-xs">
                      <label htmlFor="login-remember" className="flex items-center gap-2 cursor-pointer text-slate-600 font-medium">
                        <input
                          id="login-remember"
                          type="checkbox"
                          checked={rememberMe}
                          onChange={(e) => setRememberMe(e.target.checked)}
                          className="rounded border-slate-300 text-teal-700 focus:ring-teal-600 h-3.5 w-3.5"
                        />
                        Ingat Saya
                      </label>
                      <button
                        type="button"
                        onClick={() => setShowForgotInfo(!showForgotInfo)}
                        className="text-teal-700 font-bold hover:text-teal-900 transition-colors"
                      >
                        Lupa Password?
                      </button>
                    </div>

                    {showForgotInfo && (
                      <div className="px-4 py-2.5 bg-teal-50 border border-teal-100 rounded-xl text-xs text-teal-800 text-center leading-relaxed font-medium">
                        Silakan hubungi <strong>Admin/Operator</strong> madrasah untuk mereset password akun Anda.
                      </div>
                    )}

                    {/* Submit Button */}
                    <button
                      type="submit"
                      disabled={isLoading}
                      className="w-full h-12 flex items-center justify-center gap-2.5 rounded-xl bg-teal-700 text-sm font-extrabold text-white shadow-md shadow-teal-700/20 hover:bg-teal-800 hover:scale-[1.01] active:scale-[0.99] transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:scale-100"
                    >
                      <LogIn className="w-5 h-5" />
                      {isLoading ? 'Memproses...' : 'Masuk'}
                    </button>
                  </form>

                  {/* Divider */}
                  <div className="flex items-center gap-3">
                    <div className="flex-1 h-px bg-slate-200" />
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">atau</span>
                    <div className="flex-1 h-px bg-slate-200" />
                  </div>

                  {/* Google Login */}
                  <button
                    type="button"
                    disabled={isOffline}
                    onClick={handleGoogleLogin}
                    className={`w-full h-12 flex items-center justify-center gap-2.5 rounded-xl border text-sm font-extrabold transition-all duration-200 shadow-sm ${
                      isOffline
                        ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 hover:border-slate-300 hover:scale-[1.01] active:scale-[0.99]'
                    }`}
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24">
                      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
                      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                    </svg>
                    {isOffline ? 'Google (perlu internet)' : 'Masuk dengan Google'}
                  </button>

                  {/* Back / Parent portal switch */}
                  <div className="flex items-center justify-between pt-1">
                    <button
                      type="button"
                      onClick={() => { setShowLoginForm(false); setError(''); }}
                      className="text-xs font-bold text-slate-400 hover:text-teal-700 transition-colors"
                    >
                      ← Kembali
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('/portal-ortu/login')}
                      className="text-xs font-bold text-teal-700 hover:text-teal-900 transition-colors"
                    >
                      Login Orang Tua (NISN) →
                    </button>
                  </div>
                </div>
              )}

              {/* ── Google Play Card ── */}
              <div className="flex w-full max-w-md flex-col items-center gap-3 rounded-2xl border border-teal-100 bg-teal-50/60 p-4 sm:flex-row sm:justify-between sm:gap-4 mx-auto lg:mx-0">
                <div>
                  <p className="text-sm font-bold text-teal-950">Lebih praktis lewat aplikasi</p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    Download MANDALOTIM App untuk Android.
                  </p>
                </div>
                <a
                  href="https://play.google.com/store/apps/details?id=id.sch.mandualotim.app"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 rounded-lg transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-4"
                >
                  <img
                    src="/google-play-badge.png"
                    alt="Get it on Google Play"
                    className="h-auto w-[176px] sm:w-[172px]"
                  />
                </a>
              </div>

              {/* ── Bottom actions ── */}
              <div className="flex flex-row items-center justify-between lg:justify-start gap-4 sm:gap-6 text-xs font-bold text-slate-500 pt-3 border-t border-slate-100 w-full max-w-md mx-auto lg:mx-0">
                <button
                  type="button"
                  onClick={() => setShowFeaturesDrawer(true)}
                  className="inline-flex items-center gap-1 text-teal-800 transition-colors hover:text-teal-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2 rounded"
                >
                  Lihat Detail Layanan
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
                <div className="flex items-center gap-2 text-emerald-700">
                  <div className="flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4" />
                    Koneksi Aman
                  </div>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-teal-50 border border-teal-200 text-teal-800 font-mono text-[10px] font-bold">
                    v1.0.1
                  </span>
                </div>
              </div>
            </div>

            {/* ──────── RIGHT SIDE — Phone Mockup ──────── */}
            <PhoneMockup logoUrl={logoUrl} />
          </div>
        </main>

        {/* ════════════ FOOTER ════════════ */}
        <footer className="relative z-30 shrink-0 py-2.5 sm:py-3 border-t border-slate-100 text-center text-[10px] font-bold text-slate-400">
          © {new Date().getFullYear()} {schoolName}.
          <span className="mx-2" aria-hidden="true">•</span>
          <Link to="/privacy" className="transition-colors hover:text-teal-700">Kebijakan Privasi</Link>
          <span className="mx-2" aria-hidden="true">•</span>
          <Link to="/data-deletion" className="transition-colors hover:text-teal-700">Penghapusan Data</Link>
          {/* Version & status */}
          <span className="mx-2" aria-hidden="true">•</span>
          <span className="text-slate-300 font-mono select-all">
            v1.0.1 | {isOffline ? '⚫ offline' : '🟢 online'} | cache: {hasOfflineLogin ? '✅' : '❌'}
          </span>
        </footer>
      </div>

      {/* ── Slide-over Detail Fitur & Layanan Drawer ── */}
      <FeaturesDetailDrawer
        isOpen={showFeaturesDrawer}
        onClose={() => setShowFeaturesDrawer(false)}
        schoolName={schoolName}
      />
    </>
  );
};
