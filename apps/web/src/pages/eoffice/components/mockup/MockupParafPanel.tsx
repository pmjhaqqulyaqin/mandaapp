import React from 'react';
import { CheckCircle2, Clock, AlertCircle, RotateCcw, Save, Loader2, Eye } from 'lucide-react';
import { ParafLogItem, ParafStatus } from './types';

interface MockupParafPanelProps {
  parafLogs: ParafLogItem[];
  onUpdateParafStatus: (id: string, status: ParafStatus, catatan?: string) => void;
  onUpdateParafNote: (id: string, catatan: string) => void;
  showParafOnPaper: boolean;
  onToggleShowParafOnPaper: (val: boolean) => void;
  canPersistParaf: boolean;
  savingParaf: boolean;
  onPersistParaf: () => void;
}

const STATUS_META: Record<ParafStatus, { label: string; badge: string; icon: React.ReactNode }> = {
  disetujui: {
    label: 'Disetujui',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/50',
    icon: <CheckCircle2 size={14} className="text-emerald-600 shrink-0" />,
  },
  menunggu: {
    label: 'Menunggu',
    badge: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/50',
    icon: <Clock size={14} className="text-amber-600 shrink-0" />,
  },
  revisi: {
    label: 'Revisi',
    badge: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/50',
    icon: <AlertCircle size={14} className="text-rose-600 shrink-0" />,
  },
};

export const MockupParafPanel: React.FC<MockupParafPanelProps> = ({
  parafLogs,
  onUpdateParafStatus,
  onUpdateParafNote,
  showParafOnPaper,
  onToggleShowParafOnPaper,
  canPersistParaf,
  savingParaf,
  onPersistParaf,
}) => {
  const approvedCount = parafLogs.filter((l) => l.status === 'disetujui').length;

  return (
    <div className="space-y-3">
      <div className="p-3 rounded-xl bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div>
            <span className="text-[11px] font-bold uppercase text-[#059669] block">
              Log Paraf Konsep Elektronik (PMA Hal. 61)
            </span>
            <p className="text-[11px] text-[#4A6156] dark:text-[#9BB2A7] mt-0.5">
              Histori verifikasi berjenjang sebelum QR TTE diterbitkan.
            </p>
          </div>
          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#EAF4EF] dark:bg-[#182921] text-[#065F46] dark:text-[#A7F3D0] tabular-nums shrink-0">
            {approvedCount}/{parafLogs.length} Paraf
          </span>
        </div>

        <div className="space-y-2.5 pt-1">
          {parafLogs.map((log, idx) => {
            const meta = STATUS_META[log.status];
            return (
              <div
                key={log.id}
                className="p-2.5 rounded-xl bg-[#F2F6F4]/70 dark:bg-[#0A110E] border border-[#DCE5E0] dark:border-[#273B31] space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex items-start gap-2">
                    <span className="w-5 h-5 rounded-full bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#0F1F18] dark:text-[#EDF4F0] leading-snug">
                        {log.jabatan}
                      </div>
                      <div className="text-[11px] text-[#4A6156] dark:text-[#9BB2A7]">
                        {log.nama}
                        {log.timestamp ? ` • ${log.timestamp}` : ''}
                      </div>
                    </div>
                  </div>
                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-bold shrink-0 ${meta.badge}`}>
                    {meta.icon}
                    {meta.label}
                  </span>
                </div>

                <input
                  type="text"
                  value={log.catatan || ''}
                  onChange={(e) => onUpdateParafNote(log.id, e.target.value)}
                  placeholder="Catatan paraf/koreksi (opsional)..."
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] text-[11px] outline-none focus:border-[#059669]"
                />

                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => onUpdateParafStatus(log.id, 'disetujui')}
                    className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                      log.status === 'disetujui'
                        ? 'bg-[#059669] text-white border-[#059669]'
                        : 'bg-white dark:bg-[#121D18] border-[#DCE5E0] dark:border-[#273B31] text-[#065F46] dark:text-emerald-300'
                    }`}
                  >
                    Paraf Setuju
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateParafStatus(log.id, 'revisi')}
                    className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                      log.status === 'revisi'
                        ? 'bg-rose-600 text-white border-rose-600'
                        : 'bg-white dark:bg-[#121D18] border-[#DCE5E0] dark:border-[#273B31] text-rose-700 dark:text-rose-300'
                    }`}
                  >
                    Minta Revisi
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateParafStatus(log.id, 'menunggu')}
                    aria-label="Reset status paraf"
                    className="min-h-[34px] px-2 py-1 rounded-lg text-[11px] font-semibold bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] text-[#4A6156] dark:text-[#9BB2A7] inline-flex items-center gap-1"
                  >
                    <RotateCcw size={11} /> Reset
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <label className="flex items-start gap-2 pt-2 border-t border-[#DCE5E0] dark:border-[#273B31] text-[11px] text-[#4A6156] dark:text-[#9BB2A7] cursor-pointer">
          <input
            type="checkbox"
            checked={showParafOnPaper}
            onChange={(e) => onToggleShowParafOnPaper(e.target.checked)}
            className="mt-0.5 accent-[#059669]"
          />
          <span>
            <Eye size={12} className="inline mr-1 text-[#059669]" />
            <strong>Demo Pratinjau:</strong> Tampilkan kotak ringkasan paraf di kertas A4 (secara resmi menurut PMA hal. 61 log paraf disimpan di sistem, tidak tercetak di naskah keluar).
          </span>
        </label>

        {canPersistParaf && (
          <button
            type="button"
            disabled={savingParaf}
            onClick={onPersistParaf}
            className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-[#EAF4EF] hover:bg-[#D1FAE5] dark:bg-[#182921] dark:hover:bg-[#1F352B] border border-[#059669]/30 text-[#065F46] dark:text-[#A7F3D0] text-xs font-bold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
          >
            {savingParaf ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
            <span>Simpan Simulasi Log Paraf ke Arsip Surat</span>
          </button>
        )}
      </div>
    </div>
  );
};
