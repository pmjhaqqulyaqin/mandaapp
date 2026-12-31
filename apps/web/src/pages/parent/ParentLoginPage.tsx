import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Link, useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useSiteSettings } from '../../hooks/api/useSettings';
import { API_BASE_URL } from '../../lib/api';
import { hasCachedCredentials } from '../../lib/offlineAuth';
import {
  clearPendingRedirect,
  consumePendingRedirect,
  formatLocationPath,
  isSafeInternalRedirectPath,
} from '../../lib/pendingRedirect';
import {
  UserSquare2,
  Lock,
  Eye,
  EyeOff,
  MessageCircle,
  Loader2,
  X,
  HelpCircle,
  ExternalLink,
} from 'lucide-react';

const SERVER_BASE = API_BASE_URL.replace(/\/api$/, '');
const REMEMBERED_NISN_KEY = 'mandaapp_parent_nisn';

export const ParentLoginPage = () => {
  const [searchParams] = useSearchParams();
  const queryNisn = searchParams.get('nisn') || '';

  const [nisn, setNisn] = useState(() => {
    if (queryNisn) return queryNisn;
    try {
      return localStorage.getItem(REMEMBERED_NISN_KEY) || '';
    } catch {
      return '';
    }
  });
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [hasOfflineLogin, setHasOfflineLogin] = useState(false);

  const { loginParent, isLoading: authLoading, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { get } = useSiteSettings();
  const resolvedDestRef = useRef<string | null>(null);

  const resolveParentDest = useCallback(() => {
    const stateFrom = formatLocationPath((location.state as any)?.from);
    if (isSafeInternalRedirectPath(stateFrom) && stateFrom.startsWith('/portal-ortu')) {
      clearPendingRedirect();
      return stateFrom;
    }
    return consumePendingRedirect((p) => p.startsWith('/portal-ortu')) || '/portal-ortu';
  }, [location.state]);

  // Keep NISN synced if query param arrives
  useEffect(() => {
    if (queryNisn) {
      setNisn(queryNisn);
    }
  }, [queryNisn]);

  // Auto-redirect if already authenticated
  useEffect(() => {
    if (isAuthenticated && user) {
      if (user.role === 'orang_tua') {
        const target = resolvedDestRef.current || resolveParentDest();
        resolvedDestRef.current = target;
        navigate(target, { replace: true });
      } else {
        const staffTarget = consumePendingRedirect((p) => !p.startsWith('/portal-ortu'));
        navigate(staffTarget || '/dashboard', { replace: true });
      }
    }
  }, [isAuthenticated, user, navigate, resolveParentDest]);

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

  const logoRaw = get('logo_url');
  const logoUrl = logoRaw
    ? logoRaw.startsWith('/') ? `${SERVER_BASE}${logoRaw}` : logoRaw
    : '/new_logo_pwa.png';

  const schoolName = get('school_name') || 'MAN 2 LOMBOK TIMUR';
  const whatsappRaw = get('whatsapp_number');
  const whatsappClean = whatsappRaw ? whatsappRaw.replace(/[^0-9]/g, '') : '';
  const whatsappUrl = whatsappClean
    ? `https://wa.me/${whatsappClean.startsWith('0') ? '62' + whatsappClean.slice(1) : whatsappClean}?text=${encodeURIComponent(
        `Assalamu'alaikum Admin/Operator ${schoolName}, saya orang tua/wali murid membutuhkan bantuan akses Portal Orang Tua (NISN: ${nisn || '...'}).`
      )}`
    : '';

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedNisn = nisn.trim();
    if (!cleanedNisn || !password) {
      setError('Username (NISN) dan password wajib diisi.');
      return;
    }

    setIsSubmitting(true);
    setError('');

    try {
      await loginParent(cleanedNisn, password, rememberMe);

      try {
        if (rememberMe) {
          localStorage.setItem(REMEMBERED_NISN_KEY, cleanedNisn);
        } else {
          localStorage.removeItem(REMEMBERED_NISN_KEY);
        }
      } catch {}

      const target = resolvedDestRef.current || resolveParentDest();
      resolvedDestRef.current = target;
      navigate(target, { replace: true });
    } catch (err: any) {
      const msg = err?.message || '';
      if (msg === 'OFFLINE_NO_CACHE') {
        setError('Anda sedang offline dan belum pernah login menggunakan NISN ini di perangkat ini. Hubungkan internet terlebih dahulu.');
      } else if (msg === 'OFFLINE_WRONG_PASSWORD') {
        setError('Password tidak cocok dengan data offline yang tersimpan. Periksa kembali password Anda.');
      } else if (msg === 'OFFLINE_EXPIRED') {
        setError('Sesi offline sudah kedaluwarsa. Hubungkan internet dan login ulang.');
      } else {
        setError(msg || 'Gagal masuk. Periksa NISN dan password Anda.');
      }
    } finally {
      setIsSubmitting(false);
    }
  }, [nisn, password, rememberMe, loginParent, resolveParentDest, navigate]);

  const busy = isSubmitting || authLoading;

  return (
    <>
      <style>{`
        @keyframes blob-glow-parent {
          0%, 100% { transform: scale(1) translate(0px, 0px); }
          33% { transform: scale(1.08) translate(25px, -30px); }
          66% { transform: scale(0.92) translate(-18px, 18px); }
        }
        .bg-dots-parent {
          background-image: radial-gradient(rgba(13,148,136,0.06) 1.5px, transparent 1.5px);
          background-size: 24px 24px;
        }
      `}</style>

      <div className="flex min-h-[100dvh] items-center justify-center bg-[#fafcfa] px-4 py-8 text-slate-900 relative overflow-hidden font-sans selection:bg-teal-100 selection:text-teal-900">
        {/* Dot pattern overlay */}
        <div className="absolute inset-0 bg-dots-parent pointer-events-none z-10" />

        {/* Ambient glow blobs */}
        <div
          className="absolute -left-20 -top-20 w-96 h-96 rounded-full bg-teal-500/10 blur-[100px] pointer-events-none z-0"
          style={{ animation: 'blob-glow-parent 11s ease-in-out infinite' }}
        />
        <div
          className="absolute right-0 bottom-0 w-[500px] h-[500px] rounded-full bg-teal-500/5 blur-[120px] pointer-events-none z-0"
          style={{ animation: 'blob-glow-parent 13s ease-in-out infinite alternate' }}
        />

        {/* Centered Login Card */}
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
                LOGIN WALI
              </span>
            </div>

            {/* Offline Notice */}
            {isOffline && (
              <div className="mb-3.5 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-800">
                <span className="h-2 w-2 rounded-full bg-amber-500 animate-pulse shrink-0" />
                <span>Anda sedang offline.</span>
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

            {/* Login Form */}
            <form onSubmit={handleSubmit} className="space-y-3.5">
              {/* USERNAME (NISN) */}
              <div>
                <label
                  htmlFor="parent-nisn"
                  className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5"
                >
                  USERNAME
                </label>
                <div className="relative">
                  <div className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400">
                    <UserSquare2 className="h-3.5 w-3.5" />
                  </div>
                  <input
                    id="parent-nisn"
                    type="text"
                    name="username"
                    inputMode="numeric"
                    autoComplete="username"
                    placeholder="Username (NISN Anak)"
                    value={nisn}
                    onChange={(e) => setNisn(e.target.value)}
                    required
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-3 text-xs text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-teal-500 focus:bg-white"
                  />
                </div>
              </div>

              {/* PASSWORD */}
              <div>
                <label
                  htmlFor="parent-password"
                  className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5"
                >
                  PASSWORD
                </label>
                <div className="relative">
                  <div className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400">
                    <Lock className="h-3.5 w-3.5" />
                  </div>
                  <input
                    id="parent-password"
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

              {/* Remember Device */}
              <label className="flex cursor-pointer select-none items-center gap-2 px-0.5 pt-0.5">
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

              {/* Submit CTA */}
              <button
                type="submit"
                disabled={busy}
                className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 text-xs font-bold text-white shadow-md shadow-teal-700/10 hover:bg-teal-800 hover:scale-[1.01] active:scale-[0.99] transition-all disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:scale-100"
              >
                {busy ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    MEMPROSES...
                  </>
                ) : (
                  'MASUK PORTAL'
                )}
              </button>

              {/* Help / Contact Admin CTA */}
              <button
                type="button"
                aria-haspopup="dialog"
                aria-expanded={showHelpModal}
                onClick={() => setShowHelpModal(true)}
                className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-teal-200 bg-white px-3 text-[11px] font-bold text-teal-950 transition-all hover:bg-teal-50/50 hover:border-teal-400 shadow-sm"
              >
                <MessageCircle className="h-3.5 w-3.5 text-teal-600" />
                Bantuan Akun? Hubungi Admin
              </button>

              {/* Switch to Staff Login */}
              <Link
                to="/login"
                className="block pt-1 text-center text-[11px] font-bold text-slate-500 transition-colors hover:text-teal-700"
              >
                Login Pegawai / Guru
              </Link>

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
          </section>
        </main>
      </div>

      {/* Help Dialog Modal */}
      {showHelpModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          onClick={() => setShowHelpModal(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-3.5">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
                  <HelpCircle className="h-4 w-4" />
                </div>
                <h2 className="text-sm font-extrabold text-slate-900">Bantuan Login Wali Murid</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowHelpModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs text-slate-600 leading-relaxed">
              <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                <p className="font-bold text-slate-800 mb-1">1. Username menggunakan NISN Anak</p>
                <p>Masukkan 10 digit NISN siswa tanpa spasi pada kolom Username.</p>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                <p className="font-bold text-slate-800 mb-1">2. Password dari Kartu Akses Portal</p>
                <p>Gunakan password awal yang tercetak pada Kartu QR Portal Orang Tua dari madrasah/wali kelas, atau password baru jika sudah diubah.</p>
              </div>
              <div className="rounded-xl bg-teal-50/60 border border-teal-100 p-3 text-teal-900">
                <p className="font-bold mb-0.5">Lupa password atau akun belum aktif?</p>
                <p>Silakan hubungi Admin/Operator Tata Usaha atau Wali Kelas untuk pembuatan akun atau reset password.</p>
              </div>
            </div>

            <div className="mt-4 flex flex-col gap-2">
              {whatsappUrl && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 text-xs font-bold text-white hover:bg-teal-800 transition-colors"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  Chat Admin via WhatsApp
                  <ExternalLink className="h-3 w-3 opacity-80" />
                </a>
              )}
              <button
                type="button"
                onClick={() => setShowHelpModal(false)}
                className="flex h-9 w-full items-center justify-center rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 transition-colors"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
