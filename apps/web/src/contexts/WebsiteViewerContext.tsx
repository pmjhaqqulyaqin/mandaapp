import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { ArrowLeft, Globe, Lock, RotateCw } from 'lucide-react';
import { WEBSITE_URL } from '../lib/domainConfig';

interface WebsiteViewerContextValue {
  isOpen: boolean;
  currentUrl: string;
  openWebsite: (pathOrUrl?: string) => void;
  closeWebsite: () => void;
}

const WebsiteViewerContext = createContext<WebsiteViewerContextValue>({
  isOpen: false,
  currentUrl: `${WEBSITE_URL}/`,
  openWebsite: () => {},
  closeWebsite: () => {},
});

export function useWebsiteViewer() {
  return useContext(WebsiteViewerContext);
}

function resolveTargetWebsiteUrl(pathOrUrl?: string): string {
  const base = WEBSITE_URL.replace(/\/$/, '');
  if (!pathOrUrl) return `${base}/`;
  const trimmed = pathOrUrl.trim();
  if (trimmed.startsWith(`${base}/`) || trimmed === base) {
    return trimmed;
  }
  if (trimmed.startsWith('/')) {
    return `${base}${trimmed}`;
  }
  return `${base}/`;
}

export const WebsiteViewerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [currentUrl, setCurrentUrl] = useState(`${WEBSITE_URL}/`);
  const [isFrameLoading, setIsFrameLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const historyPushedRef = useRef(false);

  const openWebsite = useCallback((pathOrUrl?: string) => {
    const resolved = resolveTargetWebsiteUrl(pathOrUrl);
    setCurrentUrl(resolved);
    setIsFrameLoading(true);
    setReloadKey((prev) => prev + 1);
    setIsOpen(true);

    if (!Capacitor.isNativePlatform() && !historyPushedRef.current && typeof window !== 'undefined') {
      try {
        window.history.pushState({ ...(window.history.state || {}), __mandaWebsiteViewer: true }, '');
        historyPushedRef.current = true;
      } catch {
        // Ignore history state failures in restricted contexts
      }
    }
  }, []);

  const closeWebsite = useCallback(() => {
    setIsOpen(false);
    if (!Capacitor.isNativePlatform() && historyPushedRef.current && typeof window !== 'undefined') {
      historyPushedRef.current = false;
      try {
        window.history.back();
      } catch {
        // Ignore history failures
      }
    }
  }, []);

  const handleRefresh = useCallback(() => {
    setIsFrameLoading(true);
    setReloadKey((prev) => prev + 1);
  }, []);

  // Lock body scroll & handle Escape / browser back popstate cleanly while open
  useEffect(() => {
    if (!isOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeWebsite();
      }
    };

    const onPopState = () => {
      if (historyPushedRef.current) {
        historyPushedRef.current = false;
        setIsOpen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('popstate', onPopState);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('popstate', onPopState);
    };
  }, [isOpen, closeWebsite]);

  // Safety timeout so loading spinner never blocks slow mobile networks indefinitely
  useEffect(() => {
    if (!isOpen || !isFrameLoading) return;
    const timer = window.setTimeout(() => {
      setIsFrameLoading(false);
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [isOpen, isFrameLoading, reloadKey]);

  const value = useMemo<WebsiteViewerContextValue>(
    () => ({ isOpen, currentUrl, openWebsite, closeWebsite }),
    [isOpen, currentUrl, openWebsite, closeWebsite]
  );

  return (
    <WebsiteViewerContext.Provider value={value}>
      {children}

      {isOpen && (
        <div
          id="mandaapp-website-viewer"
          className="fixed inset-0 z-[100000] h-[100dvh] w-screen flex flex-col bg-[#0a241d] overflow-hidden print:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Website Resmi MAN 2 Lombok Timur"
        >
          {/* Opsi A: Slim Top Utility Bar covering all MandaApp headers cleanly */}
          <header className="h-[42px] shrink-0 bg-[#0a241d] border-b border-white/10 px-2 sm:px-3 flex items-center justify-between gap-2 text-white select-none">
            <button
              type="button"
              onClick={closeWebsite}
              className="inline-flex items-center gap-1.5 min-h-[34px] px-2.5 py-1 rounded-lg bg-white/12 hover:bg-white/20 active:scale-95 text-white text-xs font-bold transition-all shrink-0 cursor-pointer"
              aria-label="Kembali ke MandaApp"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span>Kembali ke MandaApp</span>
            </button>

            <div className="min-w-0 flex-1 flex items-center justify-center gap-1.5 px-1">
              <Lock className="w-3 h-3 text-emerald-300 shrink-0" aria-hidden="true" />
              <span className="text-[11px] font-semibold text-emerald-100/95 truncate">
                mandualotim.sch.id
              </span>
            </div>

            <button
              type="button"
              onClick={handleRefresh}
              className="inline-flex items-center justify-center w-[34px] h-[34px] rounded-lg text-emerald-100 hover:bg-white/15 active:scale-95 transition-all shrink-0 cursor-pointer"
              aria-label="Muat ulang halaman website"
              title="Muat ulang website"
            >
              <RotateCw className={`w-4 h-4 ${isFrameLoading ? 'animate-spin' : ''}`} />
            </button>
          </header>

          {/* Top Progress Accent while loading */}
          {isFrameLoading && (
            <div className="h-0.5 w-full bg-[#145C3B]/40 overflow-hidden shrink-0">
              <div className="h-full w-1/2 bg-emerald-300 animate-pulse" />
            </div>
          )}

          {/* Full-Height Live Website Viewport */}
          <div className="relative flex-1 w-full bg-white overflow-hidden">
            {isFrameLoading && (
              <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-2.5 bg-[#F6F7F2]/90">
                <div className="w-10 h-10 rounded-2xl bg-[#E8F1EA] text-[#145C3B] flex items-center justify-center shadow-sm">
                  <Globe className="w-5 h-5 animate-pulse" />
                </div>
                <p className="text-xs font-semibold text-[#145C3B]">
                  Memuat Website MAN 2 Lombok Timur...
                </p>
              </div>
            )}

            <iframe
              key={reloadKey}
              src={currentUrl}
              title="Website Resmi MAN 2 Lombok Timur"
              className="w-full h-full border-0 block bg-white"
              onLoad={() => setIsFrameLoading(false)}
              allow="clipboard-read; clipboard-write; fullscreen"
            />
          </div>
        </div>
      )}
    </WebsiteViewerContext.Provider>
  );
};
