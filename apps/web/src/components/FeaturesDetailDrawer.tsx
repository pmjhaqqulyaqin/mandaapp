import React, { useState, useEffect, useRef } from 'react';
import { BookOpenCheck, ChevronRight, ShieldCheck, X } from 'lucide-react';
import {
  FeatureCardItem,
  MODULE_GROUPS,
  PARENT_FEATURES,
  STAFF_FEATURES,
} from '../data/appFeaturesData';

type DrawerTab = 'pegawai' | 'wali' | 'modul';

interface FeaturesDetailDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  schoolName?: string;
}

const TABS: { key: DrawerTab; label: string }[] = [
  { key: 'pegawai', label: 'Fitur Pegawai' },
  { key: 'wali', label: 'Wali Murid' },
  { key: 'modul', label: 'Semua Modul' },
];

function FeatureGridCard({ item }: { item: FeatureCardItem }) {
  const Icon = item.icon;
  return (
    <div className="p-4 rounded-xl border border-slate-100 bg-slate-50 hover:border-teal-200 transition-colors">
      <div className="h-10 w-10 rounded-lg bg-teal-50 text-teal-800 flex items-center justify-center mb-3">
        <Icon className="h-5 w-5" />
      </div>
      <h4 className="text-base font-extrabold text-slate-900 leading-snug">{item.title}</h4>
      <p className="text-xs sm:text-sm font-medium leading-relaxed text-slate-600 mt-1.5">
        {item.description}
      </p>
    </div>
  );
}

export const FeaturesDetailDrawer: React.FC<FeaturesDetailDrawerProps> = ({
  isOpen,
  onClose,
  schoolName = 'MAN 2 LOMBOK TIMUR',
}) => {
  const [activeTab, setActiveTab] = useState<DrawerTab>('pegawai');
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  const handleTabChange = (tab: DrawerTab) => {
    setActiveTab(tab);
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  };

  if (!isOpen) return null;

  const formattedSchoolName = schoolName.toUpperCase() === 'MAN 2 LOMBOK TIMUR'
    ? 'MAN 2 Lombok Timur'
    : schoolName;

  return (
    <>
      <style>{`
        @keyframes features-backdrop-in {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes features-panel-in {
          from { transform: translateX(100%); }
          to { transform: translateX(0); }
        }
        .features-drawer-backdrop {
          animation: features-backdrop-in 0.2s ease-out forwards;
        }
        .features-drawer-panel {
          animation: features-panel-in 0.28s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        .features-drawer-scroll::-webkit-scrollbar {
          width: 6px;
        }
        .features-drawer-scroll::-webkit-scrollbar-track {
          background: transparent;
        }
        .features-drawer-scroll::-webkit-scrollbar-thumb {
          background-color: rgb(167, 243, 208);
          border-radius: 9999px;
        }
        .features-drawer-scroll {
          scrollbar-width: thin;
          scrollbar-color: rgb(167, 243, 208) transparent;
        }
      `}</style>

      {/* Backdrop */}
      <div
        className="fixed inset-0 z-50 bg-black/80 features-drawer-backdrop"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Slide-over Right Sheet (uses aside instead of div to avoid global div[role="dialog"] padding override) */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="features-drawer-title"
        className="fixed inset-y-0 right-0 z-50 flex flex-col w-full sm:max-w-2xl h-full bg-white border-l border-teal-100 shadow-2xl p-0 features-drawer-panel"
      >
        {/* Header */}
        <div className="p-6 border-b border-slate-100 bg-teal-50/50 shrink-0 relative">
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail layanan"
            className="absolute right-4 top-4 rounded-md p-1 text-slate-500 opacity-70 hover:opacity-100 hover:bg-teal-100/60 focus:outline-none focus:ring-2 focus:ring-teal-600 transition-all"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="pr-8">
            <div className="flex items-center gap-2.5">
              <BookOpenCheck className="h-6 w-6 text-teal-700 shrink-0" />
              <h2
                id="features-drawer-title"
                className="text-xl sm:text-2xl font-extrabold text-teal-950 tracking-tight"
              >
                Detail Fitur &amp; Layanan
              </h2>
            </div>
            <p className="text-xs sm:text-sm font-medium text-slate-600 mt-1.5">
              Eksplorasi seluruh modul operasional digital MANDAAP App untuk {formattedSchoolName}.
            </p>
          </div>

          {/* Tabs Bar */}
          <div
            role="tablist"
            aria-label="Kategori fitur"
            className="flex gap-2 mt-5 p-1 bg-slate-100 rounded-xl"
          >
            {TABS.map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => handleTabChange(tab.key)}
                  className={`flex-1 py-2 px-2 sm:px-3 rounded-lg text-xs sm:text-sm font-bold transition-all ${isActive
                      ? 'bg-teal-700 text-white shadow-sm'
                      : 'text-slate-600 hover:text-teal-900 hover:bg-white/50'
                    }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Content */}
        <div
          ref={scrollContainerRef}
          className="flex-1 overflow-y-auto p-6 space-y-6 features-drawer-scroll"
        >
          {activeTab === 'pegawai' && (
            <div className="space-y-4">
              <h3 className="text-sm font-bold uppercase tracking-wider text-teal-800">
                MEJA KERJA STAF &amp; GURU
              </h3>
              <div className="grid gap-4 sm:grid-cols-2">
                {STAFF_FEATURES.map((item) => (
                  <FeatureGridCard key={item.title} item={item} />
                ))}
              </div>
            </div>
          )}

          {activeTab === 'wali' && (
            <div className="space-y-4">
              <h3 className="text-sm font-bold uppercase tracking-wider text-teal-800">
                AKSES ORANG TUA / WALI MURID
              </h3>
              <div className="grid gap-4 sm:grid-cols-2">
                {PARENT_FEATURES.map((item) => (
                  <FeatureGridCard key={item.title} item={item} />
                ))}
              </div>

              {/* Bottom Callout Box */}
              <div className="p-4 rounded-xl border border-teal-100 bg-teal-50/50 flex gap-3 items-center">
                <ShieldCheck className="h-6 w-6 text-teal-700 shrink-0" />
                <p className="text-xs font-semibold text-teal-950 leading-relaxed">
                  Orang tua dapat memantau nilai, status kehadiran, jurnal kelas, pelanggaran poin,
                  dan info tagihan sekolah anak secara real-time.
                </p>
              </div>
            </div>
          )}

          {activeTab === 'modul' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-bold uppercase tracking-wider text-teal-800">
                  SELURUH MODUL &amp; MENU UTAMA
                </h3>
                <p className="text-xs font-medium text-slate-500 mt-1">
                  Klik pada kelompok modul di bawah untuk melihat detail fitur di dalamnya:
                </p>
              </div>

              <div className="space-y-3">
                {MODULE_GROUPS.map((group) => (
                  <details
                    key={group.id}
                    className="group rounded-xl border border-slate-200 bg-slate-50 open:bg-white open:border-teal-200 p-4 shadow-sm transition-colors"
                  >
                    <summary className="flex items-center justify-between gap-3 cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                      <div className="min-w-0">
                        <h4 className="text-base font-extrabold text-slate-900 leading-snug">
                          {group.title}
                        </h4>
                        <p className="text-xs font-medium text-slate-500 mt-0.5 leading-relaxed">
                          {group.subtitle}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="bg-teal-50 text-teal-800 text-[10px] font-bold px-2 py-0.5 rounded-full">
                          {group.modules.length}
                        </span>
                        <ChevronRight className="h-4 w-4 text-slate-400 transition-transform duration-200 group-open:rotate-90" />
                      </div>
                    </summary>

                    <div className="mt-4 pt-4 border-t border-slate-100 space-y-3">
                      {group.modules.map((mod) => {
                        const ModIcon = mod.icon;
                        return (
                          <div
                            key={mod.title}
                            className="flex items-start gap-3 rounded-lg bg-slate-50/70 hover:bg-teal-50/30 border border-slate-100 p-3 transition-colors"
                          >
                            <div className="h-8 w-8 rounded-lg bg-white border border-slate-200 text-teal-700 flex items-center justify-center shrink-0">
                              <ModIcon className="h-4 w-4" />
                            </div>
                            <div className="min-w-0">
                              <h5 className="text-sm font-bold text-slate-900 leading-snug">
                                {mod.title}
                              </h5>
                              <p className="text-xs font-medium text-slate-600 leading-relaxed mt-0.5">
                                {mod.description}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </details>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Sticky Footer */}
        <div className="p-4 border-t border-slate-100 bg-slate-50 text-center text-[10px] sm:text-xs font-bold text-slate-500 shrink-0">
          {formattedSchoolName} — Tertib, Cepat, Terukur
        </div>
      </aside>
    </>
  );
};
