import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export interface ActionSheetItem {
  id: string;
  label: string;
  description?: string;
  icon?: React.ReactNode;
  variant?: 'default' | 'primary' | 'danger';
  disabled?: boolean;
  onClick: () => void;
}

export interface ActionSheetProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  items: ActionSheetItem[];
}

export const ActionSheet: React.FC<ActionSheetProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  items,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="mp-mobile-overlay-sheet fixed inset-0 z-[2100] flex items-end sm:items-center justify-center p-0 sm:p-4 print:hidden"
      onClick={onClose}
    >
      <div className="fixed inset-0 bg-black/55 backdrop-blur-sm" aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        data-mp-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 w-full max-w-md max-h-[85dvh] flex flex-col bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-3xl sm:rounded-2xl shadow-2xl overflow-hidden animate-in slide-in-from-bottom-4 duration-200"
      >
        {/* Drag handle */}
        <div className="sm:hidden pt-2.5 pb-1 flex justify-center shrink-0" aria-hidden="true">
          <div className="h-1.5 w-11 rounded-full bg-gray-300 dark:bg-gray-700" />
        </div>

        <div className="px-4 pt-2 sm:pt-4 pb-3 border-b border-[#DCE5E0]/70 dark:border-[#273B31] flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h3 className="text-base font-bold text-text-primary dark:text-text-darkPrimary truncate">
              {title}
            </h3>
            {subtitle && (
              <p className="text-xs text-text-secondary dark:text-text-darkSecondary mt-0.5 truncate tabular-nums">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup menu aksi"
            className="w-11 h-11 sm:w-9 sm:h-9 shrink-0 rounded-xl flex items-center justify-center text-gray-500 hover:bg-gray-100 dark:hover:bg-[#182921] transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-3 space-y-1.5 flex-1 min-h-0 overflow-y-auto custom-scrollbar">
          {items.map((item) => {
            const tone =
              item.variant === 'danger'
                ? 'bg-red-50/70 dark:bg-red-950/30 text-red-700 dark:text-red-400 hover:bg-red-100/80 dark:hover:bg-red-950/50'
                : item.variant === 'primary'
                ? 'bg-[#D1FAE5] dark:bg-emerald-950/60 text-[#065F46] dark:text-emerald-300 hover:bg-[#A7F3D0]/80'
                : 'bg-[#F2F6F4]/70 dark:bg-[#182921] text-text-primary dark:text-text-darkPrimary hover:bg-[#EAF4EF] dark:hover:bg-[#1F352B]';

            return (
              <button
                key={item.id}
                type="button"
                disabled={item.disabled}
                onClick={() => {
                  onClose();
                  item.onClick();
                }}
                className={`w-full min-h-[48px] px-3.5 py-2.5 rounded-2xl flex items-center gap-3 text-left font-semibold text-sm transition-all active:scale-[0.99] disabled:opacity-45 disabled:pointer-events-none ${tone}`}
              >
                {item.icon && <span className="shrink-0">{item.icon}</span>}
                <span className="flex-1 min-w-0">
                  <span className="block truncate">{item.label}</span>
                  {item.description && (
                    <span className="block text-xs font-normal opacity-80 truncate">
                      {item.description}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
