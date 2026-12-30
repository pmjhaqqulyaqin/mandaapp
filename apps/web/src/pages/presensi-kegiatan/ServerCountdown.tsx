import React, { useEffect, useState } from 'react';
import type { EventWindowStatus } from './types';

interface Props {
  openIso: string;
  closeIso: string;
  windowStatus: EventWindowStatus;
  serverOffsetMs: number;
  compact?: boolean;
}

function formatDuration(diffMs: number): string {
  const totalSec = Math.max(0, Math.floor(diffMs / 1000));
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (days > 0) {
    return `${days}h ${String(hours).padStart(2, '0')}j ${String(mins).padStart(2, '0')}m`;
  }
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const ServerCountdown: React.FC<Props> = ({
  openIso,
  closeIso,
  windowStatus,
  serverOffsetMs,
  compact = false,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now() + serverOffsetMs);

  useEffect(() => {
    setNowMs(Date.now() + serverOffsetMs);
    const t = setInterval(() => {
      setNowMs(Date.now() + serverOffsetMs);
    }, 1000);
    return () => clearInterval(t);
  }, [serverOffsetMs]);

  const openMs = new Date(openIso).getTime();
  const closeMs = new Date(closeIso).getTime();

  let label = '';
  let valueText = '';
  let tone =
    'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800/70 dark:text-slate-300 dark:border-slate-700';

  if (windowStatus === 'DITUTUP' || windowStatus === 'SELESAI' || nowMs > closeMs) {
    label = 'Status Waktu';
    valueText = 'Presensi Ditutup';
    tone =
      'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800/60 dark:text-slate-400 dark:border-slate-700';
  } else if (nowMs < openMs) {
    label = 'Dibuka Dalam';
    valueText = formatDuration(openMs - nowMs);
    tone =
      'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/50';
  } else {
    label = 'Sisa Waktu Presensi';
    valueText = formatDuration(closeMs - nowMs);
    tone =
      'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60';
  }

  if (compact) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border tabular-nums ${tone}`}
      >
        <span>{label}:</span>
        <span className="font-bold">{valueText}</span>
      </span>
    );
  }

  return (
    <div className={`rounded-2xl border px-3.5 py-2.5 flex items-center justify-between gap-2 ${tone}`}>
      <span className="text-xs font-medium">{label} (Waktu Server)</span>
      <span className="text-sm font-bold tabular-nums tracking-tight">{valueText}</span>
    </div>
  );
};
