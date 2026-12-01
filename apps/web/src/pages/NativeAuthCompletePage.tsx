import { useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { apiClient } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';

export const NativeAuthCompletePage = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { refreshSession } = useAuth();
  const handledRef = useRef(false);

  useEffect(() => {
    if (handledRef.current) return;
    handledRef.current = true;

    const oauthError = searchParams.get('error');
    const code = searchParams.get('code');

    if (oauthError) {
      navigate(`/login?error=${encodeURIComponent(oauthError)}`, { replace: true });
      return;
    }

    if (!code) {
      navigate('/login?error=no_code', { replace: true });
      return;
    }

    (async () => {
      try {
        await apiClient<{ ok: boolean }>('/native-auth/exchange', {
          method: 'POST',
          data: { code },
        });
        await refreshSession();
        navigate('/select-role', { replace: true });
      } catch {
        navigate('/login?error=invalid_code', { replace: true });
      }
    })();
  }, [searchParams, navigate, refreshSession]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#fafcfa] px-6 text-center">
      <div className="h-10 w-10 rounded-full border-4 border-teal-600 border-t-transparent animate-spin mb-4" />
      <p className="text-sm font-semibold text-slate-700">
        Menyelesaikan login Google...
      </p>
      <p className="text-xs text-slate-500 mt-1">
        Mohon tunggu sebentar, mengarahkan ke MANDALOTIM App
      </p>
    </div>
  );
};
