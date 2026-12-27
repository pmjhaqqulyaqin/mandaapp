import React, { useEffect, useRef, useCallback, useId } from 'react';
import { cn } from '../utils/cn';

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
  isScrolled?: boolean;
}

export function Modal({
  isOpen,
  onClose,
  title,
  description,
  children,
  footer,
  className,
}: ModalProps) {
  const titleId = useId();
  const modalRef = useRef<HTMLDivElement>(null);
  // Use a ref for onClose to avoid re-running effects when the callback reference changes
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const handleClose = useCallback(() => {
    onCloseRef.current();
  }, []);

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };

    if (isOpen) {
      document.addEventListener('keydown', handleEscape);
      document.body.style.overflow = 'hidden';
      // Auto-focus modal container for keyboard users — only on open
      requestAnimationFrame(() => {
        modalRef.current?.focus();
      });
    }

    return () => {
      document.removeEventListener('keydown', handleEscape);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="mp-mobile-overlay-center fixed inset-0 z-[2000] flex items-end sm:items-center justify-center p-0 sm:p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/55 backdrop-blur-sm transition-opacity z-[2001]"
        onClick={handleClose}
        aria-hidden="true"
      />

      {/* Responsive Bottom Sheet (mobile) / Centered Dialog (tablet & desktop) */}
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-mp-modal="true"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className={cn(
          'relative z-[2002] w-full max-w-lg max-h-[90dvh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#121D18] text-left shadow-2xl transition-all border border-border-light dark:border-border-dark overflow-hidden',
          className
        )}
      >
        {/* Drag handle pill on mobile */}
        <div className="sm:hidden pt-2.5 pb-1 flex justify-center shrink-0" aria-hidden="true">
          <div className="h-1.5 w-11 rounded-full bg-gray-300 dark:bg-gray-700" />
        </div>

        {/* Sticky Header */}
        <div className="flex items-start justify-between gap-3 px-4 pt-2 sm:pt-5 pb-3 border-b border-border-light/70 dark:border-border-dark/70 shrink-0">
          <div className="min-w-0 flex-1 pr-2">
            <h3
              className="text-base sm:text-lg font-heading font-bold leading-snug text-text-primary dark:text-text-darkPrimary"
              id={titleId}
            >
              {title}
            </h3>
            {description && (
              <p className="mt-1 text-xs sm:text-sm text-text-secondary dark:text-text-darkSecondary">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Tutup dialog"
            className="w-11 h-11 sm:w-9 sm:h-9 shrink-0 rounded-xl flex items-center justify-center text-gray-500 hover:bg-gray-100 dark:hover:bg-[#182921] hover:text-gray-700 dark:hover:text-gray-200 transition-colors focus:outline-none focus:ring-2 focus:ring-primary"
          >
            <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4">
          {children}
        </div>

        {footer && (
          <div className="px-4 sm:px-5 py-3 border-t border-border-light/70 dark:border-border-dark/70 bg-gray-50/70 dark:bg-[#0F1814] flex flex-col-reverse sm:flex-row sm:justify-end gap-2 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

