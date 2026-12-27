import React, { useEffect } from 'react';
import { AlertTriangle, CheckCircle2, Info, Loader2 } from 'lucide-react';
import { Button } from '@mandaapp/ui/src/components/Button';

export interface ConfirmSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'warning' | 'primary';
  isLoading?: boolean;
  hideCancel?: boolean;
}

export const ConfirmSheet: React.FC<ConfirmSheetProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Ya, Lanjutkan',
  cancelLabel = 'Batal',
  variant = 'danger',
  isLoading = false,
  hideCancel = false,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isLoading) onClose();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, isLoading, onClose]);

  if (!isOpen) return null;

  const iconBox =
    variant === 'danger'
      ? 'bg-red-100 text-red-600 dark:bg-red-950/50 dark:text-red-400'
      : variant === 'warning'
      ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-400'
      : 'bg-[#D1FAE5] text-[#065F46] dark:bg-emerald-950/60 dark:text-emerald-300';

  const IconEl =
    variant === 'danger' || variant === 'warning' ? AlertTriangle : variant === 'primary' ? CheckCircle2 : Info;

  return (
    <div
      className="mp-mobile-overlay-confirm fixed inset-0 z-[2200] flex items-end sm:items-center justify-center p-0 sm:p-4 print:hidden"
      onClick={() => !isLoading && onClose()}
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
        <div className="sm:hidden pt-2.5 pb-1 flex justify-center shrink-0" aria-hidden="true">
          <div className="h-1.5 w-11 rounded-full bg-gray-300 dark:bg-gray-700" />
        </div>

        <div className="p-5 overflow-y-auto flex-1 min-h-0">
          <div className="flex items-start gap-3.5">
            <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${iconBox}`}>
              <IconEl size={20} />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="text-base font-bold text-text-primary dark:text-text-darkPrimary">
                {title}
              </h3>
              <p className="mt-1.5 text-sm text-text-secondary dark:text-text-darkSecondary leading-relaxed whitespace-pre-line">
                {message}
              </p>
            </div>
          </div>

          <div className="mt-6 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
            {!hideCancel && (
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                disabled={isLoading}
                className="w-full sm:w-auto"
              >
                {cancelLabel}
              </Button>
            )}
            <Button
              type="button"
              variant={variant === 'danger' ? 'danger' : 'primary'}
              onClick={onConfirm}
              disabled={isLoading}
              className="w-full sm:w-auto"
            >
              {isLoading && <Loader2 size={16} className="animate-spin mr-1.5" />}
              {confirmLabel}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
