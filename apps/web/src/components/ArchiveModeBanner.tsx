import React from 'react';
import { Archive, Lock, RotateCcw } from 'lucide-react';
import { useAcademicPeriod } from '../contexts/AcademicPeriodContext';

export interface ArchiveModeBannerProps {
  /** Override displayed academic year label (defaults to viewingPeriod.tahunAjaran) */
  tahunAjaran?: string;
  /** Override displayed semester label (e.g. "Ganjil" / "Genap") */
  semesterLabel?: string;
  /** Explicitly show as locked period */
  isLocked?: boolean;
  /** Explicitly show as archive (non-active) period */
  isArchiveView?: boolean;
  /** Callback when clicking reset button (defaults to resetToSystemActive from context) */
  onResetToActive?: () => void;
  /** Hide the reset button when contextual year selector handles its own return */
  hideResetButton?: boolean;
  /** Optional custom explanatory sentence */
  customMessage?: string;
  className?: string;
}

/**
 * Reusable Read-Only Archive / Locked Semester Warning Banner.
 * Designed mobile-first (320px-430px+) with >=40px tap targets and clear visual hierarchy.
 */
export const ArchiveModeBanner: React.FC<ArchiveModeBannerProps> = ({
  tahunAjaran,
  semesterLabel,
  isLocked,
  isArchiveView,
  onResetToActive,
  hideResetButton = false,
  customMessage,
  className = '',
}) => {
  const {
    viewingPeriod,
    systemActivePeriod,
    isArchiveView: ctxIsArchive,
    isViewingPeriodLocked: ctxIsLocked,
    resetToSystemActive,
  } = useAcademicPeriod();

  const resolvedLocked = isLocked ?? ctxIsLocked;
  const resolvedArchive = isArchiveView ?? ctxIsArchive;

  if (!resolvedArchive && !resolvedLocked && !customMessage) {
    return null;
  }

  const displayYear = tahunAjaran || viewingPeriod?.tahunAjaran || '-';
  const displaySem = semesterLabel ?? viewingPeriod?.semesterLabel;
  const activeSystemLabel = systemActivePeriod
    ? `TA ${systemActivePeriod.tahunAjaran} • ${systemActivePeriod.semesterLabel}`
    : 'Periode Aktif';

  const handleReset = onResetToActive || resetToSystemActive;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`rounded-2xl border border-amber-300/90 dark:border-amber-700/60 bg-amber-50/95 dark:bg-amber-950/35 px-3.5 py-2.5 md:px-4 md:py-3 shadow-xs ${className}`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-amber-500/15 dark:bg-amber-400/15 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
            {resolvedLocked ? <Lock size={16} /> : <Archive size={16} />}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-extrabold text-amber-900 dark:text-amber-200 tracking-tight">
                {resolvedLocked ? 'Semester Dikunci (Mode Arsip)' : 'Mode Arsip (Read-Only)'}
              </span>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-200/70 dark:bg-amber-800/60 text-amber-900 dark:text-amber-100">
                TA {displayYear}
                {displaySem ? ` • ${displaySem}` : ''}
              </span>
            </div>
            <p className="text-[11px] sm:text-xs text-amber-800/90 dark:text-amber-300/90 mt-0.5 leading-snug">
              {customMessage ||
                (resolvedLocked
                  ? 'Periode ini telah dikunci oleh Admin Madrasah. Data tetap dapat dilihat dan dicetak, tetapi perubahan data dinonaktifkan.'
                  : 'Anda sedang melihat data periode lampau/non-aktif. Edit & tambah data dikunci untuk menjaga keutuhan riwayat historis.')}
            </p>
          </div>
        </div>

        {!hideResetButton && (resolvedArchive || onResetToActive) && (
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 min-h-[40px] sm:min-h-[36px] rounded-xl bg-amber-600 hover:bg-amber-700 active:scale-[0.98] text-white text-xs font-semibold shadow-xs transition-all shrink-0 w-full sm:w-auto"
          >
            <RotateCcw size={13} />
            <span className="truncate">Kembali ke {activeSystemLabel}</span>
          </button>
        )}
      </div>
    </div>
  );
};
