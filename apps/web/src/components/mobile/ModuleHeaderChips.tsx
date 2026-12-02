import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export interface ModuleChipTab {
  key: string;
  label: string;
  icon?: React.ReactNode;
  badge?: string | number;
}

export interface ModuleHeaderChipsProps {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  tabs: ModuleChipTab[];
  activeKey: string;
  onSelect: (key: string) => void;
  backTo?: string;
  rightSlot?: React.ReactNode;
}

export const ModuleHeaderChips: React.FC<ModuleHeaderChipsProps> = ({
  title,
  subtitle,
  icon,
  tabs,
  activeKey,
  onSelect,
  backTo = '/dashboard',
  rightSlot,
}) => {
  const navigate = useNavigate();

  return (
    <div className="bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-2xl shadow-sm overflow-hidden print:hidden">
      <div className="flex items-center justify-between gap-2.5 px-3.5 py-2.5 border-b border-[#DCE5E0]/70 dark:border-[#273B31]">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => navigate(backTo)}
            aria-label="Kembali ke dashboard"
            className="md:hidden w-10 h-10 rounded-xl bg-[#EAF4EF] dark:bg-[#182921] text-[#065F46] dark:text-emerald-300 flex items-center justify-center shrink-0 active:scale-95 transition-transform"
          >
            <ArrowLeft size={18} />
          </button>
          {icon && (
            <div className="hidden md:flex w-9 h-9 rounded-xl bg-[#D1FAE5] dark:bg-emerald-950/60 text-[#065F46] dark:text-emerald-300 items-center justify-center shrink-0">
              {icon}
            </div>
          )}
          <div className="min-w-0">
            <h1 className="text-base md:text-lg font-bold text-text-primary dark:text-text-darkPrimary truncate leading-tight">
              {title}
            </h1>
            {subtitle && (
              <p className="text-xs text-text-secondary dark:text-text-darkSecondary truncate">
                {subtitle}
              </p>
            )}
          </div>
        </div>
        {rightSlot && <div className="shrink-0">{rightSlot}</div>}
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar px-3 py-2.5">
        {tabs.map((tab) => {
          const isActive = activeKey === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => onSelect(tab.key)}
              className={`shrink-0 min-h-[40px] px-3.5 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95 whitespace-nowrap ${
                isActive
                  ? 'bg-[#D1FAE5] text-[#065F46] dark:bg-emerald-950/70 dark:text-emerald-300 ring-1 ring-emerald-500/40 shadow-sm'
                  : 'bg-[#F2F6F4] dark:bg-[#182921] text-text-secondary dark:text-text-darkSecondary hover:bg-[#EAF4EF] dark:hover:bg-[#1E332A]'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
              {tab.badge !== undefined && tab.badge !== null && (
                <span className="ml-0.5 px-1.5 py-0.5 rounded-full text-[11px] bg-white/80 dark:bg-black/30 tabular-nums">
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
