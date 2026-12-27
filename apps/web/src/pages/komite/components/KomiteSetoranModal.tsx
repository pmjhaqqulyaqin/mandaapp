import React, { useCallback, useEffect, useState } from 'react';
import { ArrowRight, RefreshCcw, X } from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '../../../lib/api';
import { KomiteAccessProfile } from '../types';
import { KomiteSetoranActionPanel } from './KomiteSetoranActionPanel';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  access: KomiteAccessProfile;
  onRefreshParent: () => Promise<void> | void;
  onNavigateSetorTab: () => void;
}

export const KomiteSetoranModal: React.FC<Props> = ({
  isOpen,
  onClose,
  access,
  onRefreshParent,
  onNavigateSetorTab,
}) => {
  const [workspace, setWorkspace] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    try {
      const qs = access.hasGlobalScope || access.canConfirmSetoran ? '?waliId=ALL' : '';
      const ws = await apiClient<any>(`/komite/wali/workspace${qs}`);
      setWorkspace(ws);
    } catch (e: any) {
      toast.error(e.message || 'Gagal memuat daftar setoran Wali Kelas');
    } finally {
      setLoading(false);
    }
  }, [access.hasGlobalScope, access.canConfirmSetoran]);

  useEffect(() => {
    if (!isOpen) return;
    loadWorkspace();
  }, [isOpen, loadWorkspace]);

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

  const handleRefreshAll = async () => {
    await Promise.all([loadWorkspace(), Promise.resolve(onRefreshParent())]);
  };

  return (
    <div
      className="mp-mobile-overlay-center fixed inset-0 z-[2100] flex items-end sm:items-center justify-center p-0 sm:p-4 print:hidden"
      onClick={onClose}
    >
      <div className="fixed inset-0 bg-black/55 backdrop-blur-sm" aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Konfirmasi Setoran Wali Kelas"
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 w-full max-w-3xl max-h-[90vh] flex flex-col bg-white dark:bg-[#121D18] border border-gray-200 dark:border-[#273B31] rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden animate-in slide-in-from-bottom-4 duration-200"
      >
        {/* Mobile drag handle */}
        <div className="sm:hidden pt-2.5 pb-1 flex justify-center" aria-hidden="true">
          <div className="h-1.5 w-11 rounded-full bg-gray-300 dark:bg-gray-700" />
        </div>

        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-gray-200 dark:border-[#273B31] flex items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-extrabold text-gray-900 dark:text-white">
              {access.canConfirmSetoran
                ? 'Konfirmasi Setoran Kas Wali Kelas'
                : access.hasGlobalScope
                  ? 'Rincian Kas Belum Disetor Wali Kelas'
                  : 'Penyetoran Kas Wali Kelas ke Bendahara'}
            </h3>
            <p className="text-[11px] text-gray-500">
              Pemindahan kas ke Bendahara tanpa menambah pemasukan ganda.
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={loadWorkspace}
              disabled={loading}
              aria-label="Muat ulang"
              className="p-2 rounded-xl border border-gray-200 dark:border-[#273B31] text-gray-500 hover:text-gray-800 dark:hover:text-white"
            >
              <RefreshCcw size={15} className={loading ? 'animate-spin' : ''} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup modal"
              className="p-2 rounded-xl border border-gray-200 dark:border-[#273B31] text-gray-500 hover:text-gray-800 dark:hover:text-white"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-4">
          <KomiteSetoranActionPanel
            access={access}
            workspace={workspace}
            loading={loading}
            compact
            onRefreshAll={handleRefreshAll}
          />
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-5 py-3 border-t border-gray-200 dark:border-[#273B31] bg-gray-50/70 dark:bg-[#0F1914] flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              onClose();
              onNavigateSetorTab();
            }}
            className="min-h-[40px] px-3.5 rounded-xl text-xs font-extrabold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 inline-flex items-center gap-1.5"
          >
            Buka Tab Setor Wali Lengkap <ArrowRight size={14} />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-4 rounded-xl border border-gray-200 dark:border-[#273B31] text-xs font-bold text-gray-700 dark:text-gray-200"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};
