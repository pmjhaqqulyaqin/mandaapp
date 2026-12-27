import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { CheckCircle2, ExternalLink, Search, Upload, UserCheck, XCircle } from 'lucide-react';
import { apiClient } from '../../../lib/api';
import {
  formatDateTime,
  formatRp,
  KomiteAccessProfile,
  resolveKomiteMediaUrl,
  STATUS_BADGE_MAP,
} from '../types';

interface Props {
  access: KomiteAccessProfile;
  workspace: any;
  loading?: boolean;
  compact?: boolean;
  onRefreshAll: () => Promise<void> | void;
}

interface GroupDraftState {
  selectedIds: string[];
  metode: 'tunai' | 'transfer';
  catatan: string;
  buktiUrl: string;
}

export const KomiteSetoranActionPanel: React.FC<Props> = ({
  access,
  workspace,
  loading = false,
  compact = false,
  onRefreshAll,
}) => {
  const [submitting, setSubmitting] = useState(false);
  const [groupDrafts, setGroupDrafts] = useState<Record<string, GroupDraftState>>({});
  const [setorFilterStatus, setSetorFilterStatus] = useState<'ALL' | 'menunggu_konfirmasi' | 'diterima' | 'ditolak'>('ALL');
  const [setorSearch, setSetorSearch] = useState('');
  const [rejectBatch, setRejectBatch] = useState<any | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const unsubmittedGroups: any[] = workspace?.unsubmittedByWali || [];
  const allSetoranBatches: any[] = workspace?.setoran || [];
  const pendingBatches = allSetoranBatches.filter((b) => b.status === 'menunggu_konfirmasi');

  // Initialize / sync group checkbox selections whenever workspace refreshes
  useEffect(() => {
    setGroupDrafts((prev) => {
      const next: Record<string, GroupDraftState> = {};
      for (const grp of unsubmittedGroups) {
        const key = grp.waliKelasId || '__unassigned__';
        const validIds = (grp.transactions || []).map((t: any) => t.id);
        const existing = prev[key];
        const keptIds = existing ? existing.selectedIds.filter((id) => validIds.includes(id)) : [];
        next[key] = {
          selectedIds: keptIds.length > 0 ? keptIds : validIds,
          metode: existing?.metode || 'tunai',
          catatan: existing?.catatan || '',
          buktiUrl: existing?.buktiUrl || '',
        };
      }
      return next;
    });
  }, [workspace]);

  const updateGroupDraft = (key: string, patch: Partial<GroupDraftState>) => {
    setGroupDrafts((prev) => ({
      ...prev,
      [key]: {
        selectedIds: prev[key]?.selectedIds || [],
        metode: prev[key]?.metode || 'tunai',
        catatan: prev[key]?.catatan || '',
        buktiUrl: prev[key]?.buktiUrl || '',
        ...patch,
      },
    }));
  };

  const handleUploadGroupBukti = async (key: string, file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    try {
      const res = await apiClient<{ url: string }>('/komite/upload', { method: 'POST', data: fd });
      updateGroupDraft(key, { buktiUrl: res.url });
      toast.success('Bukti setor berhasil diunggah.');
    } catch (e: any) {
      toast.error(e.message || 'Gagal mengunggah bukti setor');
    }
  };

  const handleConfirmDirectGroup = async (grp: any) => {
    const key = grp.waliKelasId || '__unassigned__';
    const draft = groupDrafts[key];
    const transaksiIds = draft?.selectedIds || [];
    if (!transaksiIds.length) {
      toast.error('Pilih minimal 1 nota yang akan diterima.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiClient<any>('/komite/wali/setoran/confirm-direct', {
        method: 'POST',
        data: {
          transaksiIds,
          metodeSetor: draft?.metode || 'tunai',
          buktiSetorUrl: draft?.buktiUrl || null,
          catatanBendahara: draft?.catatan || null,
        },
      });
      toast.success(
        `Setoran ${formatRp(res.totalNominal)} (${res.kodeSetoran}) diterima! Kas berpindah ke Bendahara tanpa pemasukan ganda.`
      );
      updateGroupDraft(key, { catatan: '', buktiUrl: '' });
      await onRefreshAll();
    } catch (e: any) {
      toast.error(e.message || 'Gagal mengonfirmasi setoran langsung');
    } finally {
      setSubmitting(false);
    }
  };

  const handleWaliSubmitDirectFromModal = async (grp: any) => {
    const key = grp.waliKelasId || '__unassigned__';
    const draft = groupDrafts[key];
    const transaksiIds = draft?.selectedIds || [];
    if (!transaksiIds.length) {
      toast.error('Pilih minimal 1 nota Belum Disetor.');
      return;
    }

    setSubmitting(true);
    try {
      const batch = await apiClient<any>('/komite/wali/setoran', {
        method: 'POST',
        data: {
          transaksiIds,
          metodeSetor: draft?.metode || 'tunai',
          buktiSetorUrl: draft?.buktiUrl || null,
          catatanWali: draft?.catatan || null,
        },
      });
      toast.success(`Batch setoran ${batch.kodeSetoran} diajukan ke Bendahara.`);
      updateGroupDraft(key, { catatan: '', buktiUrl: '' });
      await onRefreshAll();
    } catch (e: any) {
      toast.error(e.message || 'Gagal mengajukan setoran');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmBatch = async (id: string, approve: boolean, reasonText?: string) => {
    const trimmed = (reasonText || '').trim();
    if (!approve && !trimmed) {
      toast.error('Alasan penolakan setoran wajib diisi.');
      return;
    }
    setSubmitting(true);
    try {
      await apiClient(`/komite/wali/setoran/${id}/confirm`, {
        method: 'POST',
        data: {
          approve,
          catatanBendahara: approve ? 'Diterima sesuai rincian transaksi.' : trimmed,
        },
      });
      toast.success(
        approve
          ? 'Setoran dikonfirmasi! Kas berpindah ke Bendahara tanpa pendapatan ganda.'
          : 'Setoran ditolak & dikembalikan ke status Belum Disetor.'
      );
      setRejectBatch(null);
      setRejectReason('');
      await onRefreshAll();
    } catch (e: any) {
      toast.error(e.message || 'Gagal memproses setoran');
    } finally {
      setSubmitting(false);
    }
  };

  const sq = setorSearch.trim().toLowerCase();
  const visibleBatches = (compact ? pendingBatches : allSetoranBatches).filter((b) => {
    if (!compact && setorFilterStatus !== 'ALL' && b.status !== setorFilterStatus) return false;
    if (!compact && sq) {
      const hit =
        (b.kodeSetoran || '').toLowerCase().includes(sq) ||
        (b.waliKelasNama || '').toLowerCase().includes(sq) ||
        (b.items || []).some((it: any) => (it.studentName || '').toLowerCase().includes(sq));
      if (!hit) return false;
    }
    return true;
  });

  const canActOnHeldWali =
    access.canConfirmSetoran || (!access.hasGlobalScope && access.canWaliSetor && compact);
  const showHeldSection =
    access.hasGlobalScope || access.canConfirmSetoran || (!access.hasGlobalScope && access.canWaliSetor && compact);

  if (loading && !workspace) {
    return (
      <div className="p-8 text-center text-xs text-gray-500">
        Memuat rincian setoran Wali Kelas...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* 1. ANTREAN PENGAJUAN SETORAN MENUNGGU KONFIRMASI */}
      {(!compact || pendingBatches.length > 0) && (
        <div className="rounded-2xl p-4 bg-white dark:bg-[#121D18] border border-gray-200 dark:border-[#273B31] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <strong className="text-sm block">
                {compact
                  ? `Antrean Pengajuan Setoran Menunggu Konfirmasi (${pendingBatches.length})`
                  : 'Riwayat & Antrean Konfirmasi Setoran Wali Kelas'}
              </strong>
              <span className="text-[11px] text-gray-500">
                {access.canConfirmSetoran
                  ? 'Periksa rincian siswa & bukti setor sebelum menekan Terima Setoran.'
                  : access.hasGlobalScope
                    ? 'Mode monitoring seluruh pengajuan setoran Wali Kelas (read-only).'
                    : 'Riwayat pengajuan setoran kelas Anda ke Bendahara Komite.'}
              </span>
            </div>
            {!compact && (
              <div className="relative w-full sm:w-56">
                <Search size={14} className="absolute left-3 top-3 text-gray-400" />
                <input
                  type="search"
                  value={setorSearch}
                  onChange={(e) => setSetorSearch(e.target.value)}
                  placeholder="Cari kode / wali / siswa..."
                  className="w-full min-h-[38px] pl-8 pr-3 rounded-xl border border-gray-200 dark:border-[#273B31] bg-white dark:bg-[#0F1914] text-xs"
                />
              </div>
            )}
          </div>

          {!compact && (
            <div className="flex flex-wrap gap-1.5">
              {[
                { k: 'ALL' as const, lbl: `Semua (${allSetoranBatches.length})` },
                { k: 'menunggu_konfirmasi' as const, lbl: `Menunggu Konfirmasi (${pendingBatches.length})` },
                { k: 'diterima' as const, lbl: 'Sudah Diterima' },
                { k: 'ditolak' as const, lbl: 'Ditolak' },
              ].map((f) => (
                <button
                  key={f.k}
                  type="button"
                  onClick={() => setSetorFilterStatus(f.k)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                    setorFilterStatus === f.k
                      ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-800 dark:text-emerald-200'
                      : 'border-gray-200 dark:border-[#273B31] text-gray-600 dark:text-gray-300'
                  }`}
                >
                  {f.lbl}
                </button>
              ))}
            </div>
          )}

          {visibleBatches.length === 0 ? (
            <div className="p-4 rounded-xl bg-gray-50 dark:bg-white/[0.02] text-center text-xs text-gray-500">
              Belum ada pengajuan setoran dengan filter ini.
            </div>
          ) : (
            <>
              <div className={`space-y-2.5 ${compact ? '' : 'md:hidden'}`}>
                {visibleBatches.map((b: any) => {
                  const proofUrl = resolveKomiteMediaUrl(b.buktiSetorUrl);
                  const items: any[] = b.items || [];
                  return (
                    <div
                      key={b.id}
                      className="p-3.5 rounded-2xl border border-gray-200 dark:border-[#273B31] bg-gray-50/70 dark:bg-white/[0.02] space-y-2 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-mono font-extrabold text-gray-900 dark:text-white">
                            {b.kodeSetoran}
                          </div>
                          <div className="font-bold text-gray-700 dark:text-gray-200 mt-0.5">
                            {b.waliKelasNama || '-'}
                          </div>
                          <div className="text-[11px] text-gray-500">
                            {formatDateTime(b.tanggalSetor)} &bull; {b.metodeSetor}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-base font-black text-emerald-700 dark:text-emerald-400 tabular-nums">
                            {formatRp(b.totalNominal)}
                          </div>
                          <span
                            className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${STATUS_BADGE_MAP[b.status]?.cls}`}
                          >
                            {STATUS_BADGE_MAP[b.status]?.label}
                          </span>
                        </div>
                      </div>

                      {items.length > 0 && (
                        <div className="p-2 rounded-xl bg-white dark:bg-[#121D18] border border-gray-100 dark:border-[#273B31] space-y-1">
                          <div className="text-[10px] font-bold uppercase text-gray-400">
                            Rincian {items.length} Nota Siswa:
                          </div>
                          {items.map((it: any, idx: number) => (
                            <div key={idx} className="flex justify-between gap-2 text-[11px]">
                              <span className="truncate">
                                {it.studentName || '-'}{' '}
                                <span className="text-gray-400">({it.nomorTransaksi})</span>
                              </span>
                              <b className="tabular-nums shrink-0">{formatRp(it.nominal)}</b>
                            </div>
                          ))}
                        </div>
                      )}

                      {(b.catatanWali || b.catatanBendahara || proofUrl) && (
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <div className="text-gray-500 space-y-0.5">
                            {b.catatanWali && (
                              <div>
                                Catatan Wali: <i>{b.catatanWali}</i>
                              </div>
                            )}
                            {b.catatanBendahara && (
                              <div>
                                Bendahara: <b>{b.catatanBendahara}</b>
                              </div>
                            )}
                          </div>
                          {proofUrl && (
                            <a
                              href={proofUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-blue-600 font-bold hover:underline"
                            >
                              <ExternalLink size={12} /> Lihat Bukti
                            </a>
                          )}
                        </div>
                      )}

                      {access.canConfirmSetoran && b.status === 'menunggu_konfirmasi' && (
                        <div className="flex gap-2 pt-1">
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => handleConfirmBatch(b.id, true)}
                            className="flex-1 min-h-[40px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                          >
                            <CheckCircle2 size={14} /> Terima Setoran
                          </button>
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => {
                              setRejectBatch(b);
                              setRejectReason('Selisih hitung / bukti tidak cocok');
                            }}
                            className="min-h-[40px] px-4 rounded-xl bg-red-100 hover:bg-red-200 text-red-700 font-extrabold inline-flex items-center justify-center gap-1 disabled:opacity-50"
                          >
                            <XCircle size={14} /> Tolak
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {!compact && (
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-xs text-left min-w-[700px]">
                    <thead className="bg-gray-50 dark:bg-[#182921] text-gray-500 uppercase">
                      <tr>
                        <th className="py-2 px-3">Kode &amp; Bukti</th>
                        <th className="py-2 px-3">Wali Kelas &amp; Rincian Nota</th>
                        <th className="py-2 px-3">Tanggal &amp; Metode</th>
                        <th className="py-2 px-3 text-right">Total</th>
                        <th className="py-2 px-3">Status</th>
                        <th className="py-2 px-3">Aksi Bendahara</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-[#273B31]">
                      {visibleBatches.map((b: any) => {
                        const proofUrl = resolveKomiteMediaUrl(b.buktiSetorUrl);
                        const items: any[] = b.items || [];
                        return (
                          <tr key={b.id} className="align-top">
                            <td className="py-2.5 px-3">
                              <div className="font-mono font-bold">{b.kodeSetoran}</div>
                              {proofUrl && (
                                <a
                                  href={proofUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 hover:underline"
                                >
                                  <ExternalLink size={11} /> Lihat Bukti
                                </a>
                              )}
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="font-bold">{b.waliKelasNama || '-'}</div>
                              {items.length > 0 && (
                                <div className="mt-1 space-y-0.5 text-[11px] text-gray-500">
                                  {items.map((it: any, idx: number) => (
                                    <div key={idx}>
                                      &bull; {it.studentName || '-'} ({it.nomorTransaksi}):{' '}
                                      <b>{formatRp(it.nominal)}</b>
                                    </div>
                                  ))}
                                </div>
                              )}
                              {b.catatanWali && (
                                <div className="text-[11px] italic text-gray-400 mt-0.5">
                                  "{b.catatanWali}"
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 px-3">
                              {formatDateTime(b.tanggalSetor)} &bull;{' '}
                              <span className="uppercase">{b.metodeSetor}</span>
                            </td>
                            <td className="py-2.5 px-3 text-right tabular-nums font-bold">
                              {formatRp(b.totalNominal)}
                            </td>
                            <td className="py-2.5 px-3">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${STATUS_BADGE_MAP[b.status]?.cls}`}
                              >
                                {STATUS_BADGE_MAP[b.status]?.label}
                              </span>
                            </td>
                            <td className="py-2.5 px-3">
                              {access.canConfirmSetoran && b.status === 'menunggu_konfirmasi' ? (
                                <div className="flex gap-1.5">
                                  <button
                                    type="button"
                                    disabled={submitting}
                                    onClick={() => handleConfirmBatch(b.id, true)}
                                    className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1 disabled:opacity-50"
                                  >
                                    <CheckCircle2 size={12} /> Terima
                                  </button>
                                  <button
                                    type="button"
                                    disabled={submitting}
                                    onClick={() => {
                                      setRejectBatch(b);
                                      setRejectReason('Selisih hitung / bukti tidak cocok');
                                    }}
                                    className="px-2.5 py-1.5 rounded-lg bg-red-100 hover:bg-red-200 text-red-700 font-bold inline-flex items-center gap-1 disabled:opacity-50"
                                  >
                                    <XCircle size={12} /> Tolak
                                  </button>
                                </div>
                              ) : (
                                <span className="text-gray-400">{b.catatanBendahara || '-'}</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* 2. KAS BELUM DIAJUKAN / MASIH DI PENGUASAAN WALI KELAS */}
      {showHeldSection && (
        <div className="rounded-2xl p-4 bg-amber-50/50 dark:bg-amber-900/10 border border-amber-200 dark:border-amber-800/40 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-start gap-2">
              <UserCheck size={18} className="text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
              <div>
                <strong className="text-sm text-amber-950 dark:text-amber-200 block">
                  {access.canConfirmSetoran
                    ? 'Kas Masih di Wali Kelas (Belum Diajukan Setor)'
                    : access.hasGlobalScope
                      ? 'Rincian Kas Belum Disetor Wali Kelas'
                      : 'Nota Kelas Anda Belum Disetor ke Bendahara'}
                </strong>
                <span className="text-[11px] text-amber-800/80 dark:text-amber-300/80">
                  {access.canConfirmSetoran
                    ? 'Apabila Wali Kelas menyerahkan uang langsung tanpa menekan Ajukan di HP, Bendahara dapat langsung mengonfirmasi penerimaan di sini.'
                    : access.hasGlobalScope
                      ? 'Pantauan dana siswa yang masih dipegang masing-masing Wali Kelas.'
                      : 'Centang nota pembayaran siswa yang ingin Anda setorkan ke Bendahara Komite.'}
                </span>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-200 text-[11px] font-extrabold tabular-nums">
              {unsubmittedGroups.length} Wali •{' '}
              {formatRp(unsubmittedGroups.reduce((s, g) => s + (g.totalNominal || 0), 0))}
            </span>
          </div>

          {unsubmittedGroups.length === 0 ? (
            <div className="p-3.5 rounded-xl bg-white/80 dark:bg-[#121D18] border border-amber-200/70 dark:border-[#273B31] text-xs text-emerald-800 dark:text-emerald-300 font-semibold text-center">
              Tidak ada kas tertahan di Wali Kelas (semua penerimaan wali sudah diajukan atau dikonfirmasi).
            </div>
          ) : (
            <div className="space-y-3">
              {unsubmittedGroups.map((grp: any) => {
                const key = grp.waliKelasId || '__unassigned__';
                const draft = groupDrafts[key] || {
                  selectedIds: (grp.transactions || []).map((t: any) => t.id),
                  metode: 'tunai',
                  catatan: '',
                  buktiUrl: '',
                };
                const txs: any[] = grp.transactions || [];
                const selectedTxs = txs.filter((t) => draft.selectedIds.includes(t.id));
                const selectedNominal = selectedTxs.reduce((s, t) => s + (Number(t.totalBayar) || 0), 0);
                const allSelected = txs.length > 0 && selectedTxs.length === txs.length;

                return (
                  <div
                    key={key}
                    className="rounded-2xl p-3.5 bg-white dark:bg-[#121D18] border border-amber-200/80 dark:border-[#273B31] shadow-sm space-y-2.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-gray-100 dark:border-[#273B31]">
                      <div>
                        <div className="font-extrabold text-sm text-gray-900 dark:text-white">
                          {grp.waliKelasNama}
                        </div>
                        <div className="text-[11px] text-gray-500">
                          {grp.classes?.length ? `Kelas: ${grp.classes.join(', ')} • ` : ''}
                          {grp.txCount} Nota belum disetor
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <strong className="text-sm sm:text-base font-black text-amber-700 dark:text-amber-400 tabular-nums">
                          {formatRp(selectedNominal)}
                        </strong>
                        {canActOnHeldWali && (
                          <button
                            type="button"
                            onClick={() =>
                              updateGroupDraft(key, {
                                selectedIds: allSelected ? [] : txs.map((t) => t.id),
                              })
                            }
                            className="px-2.5 py-1 rounded-lg bg-gray-100 dark:bg-[#182921] hover:bg-gray-200 text-[11px] font-bold text-gray-700 dark:text-gray-200"
                          >
                            {allSelected ? 'Batal Semua' : 'Pilih Semua'}
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="space-y-1.5 max-h-52 overflow-y-auto pr-0.5">
                      {txs.map((t: any) => {
                        const checked = draft.selectedIds.includes(t.id);
                        return (
                          <label
                            key={t.id}
                            className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border transition-colors ${
                              canActOnHeldWali ? 'cursor-pointer' : ''
                            } ${
                              checked
                                ? 'border-emerald-300 bg-emerald-50/40 dark:bg-emerald-900/10 dark:border-emerald-800/50'
                                : 'border-gray-200 dark:border-[#273B31] bg-gray-50/50 dark:bg-white/[0.02]'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              {canActOnHeldWali && (
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={(e) => {
                                    const nextIds = e.target.checked
                                      ? [...draft.selectedIds, t.id]
                                      : draft.selectedIds.filter((x) => x !== t.id);
                                    updateGroupDraft(key, { selectedIds: nextIds });
                                  }}
                                  className="w-4 h-4 accent-emerald-600 shrink-0"
                                />
                              )}
                              <div className="min-w-0">
                                <div className="font-bold text-gray-900 dark:text-white truncate">
                                  {t.studentName || '-'}{' '}
                                  {t.className && (
                                    <span className="font-normal text-gray-500">({t.className})</span>
                                  )}
                                </div>
                                <div className="text-[11px] text-gray-500 truncate">
                                  <span className="font-mono">{t.nomorTransaksi}</span> &bull;{' '}
                                  {formatDateTime(t.tanggalTransaksi)}
                                </div>
                              </div>
                            </div>
                            <strong className="tabular-nums font-extrabold text-gray-900 dark:text-white shrink-0">
                              {formatRp(t.totalBayar)}
                            </strong>
                          </label>
                        );
                      })}
                    </div>

                    {canActOnHeldWali ? (
                      <div className="pt-2 border-t border-gray-100 dark:border-[#273B31] space-y-2">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <select
                            value={draft.metode}
                            onChange={(e) =>
                              updateGroupDraft(key, { metode: e.target.value as 'tunai' | 'transfer' })
                            }
                            className="min-h-[40px] px-2.5 rounded-xl border border-gray-200 dark:border-[#273B31] bg-white dark:bg-[#0F1914] text-xs font-semibold"
                            aria-label="Metode penyerahan"
                          >
                            <option value="tunai">Tunai ke Bendahara</option>
                            <option value="transfer">Transfer Rekening Komite</option>
                          </select>
                          <input
                            type="text"
                            value={draft.catatan}
                            onChange={(e) => updateGroupDraft(key, { catatan: e.target.value })}
                            placeholder={
                              access.canConfirmSetoran
                                ? 'Catatan Bendahara (opsional)...'
                                : 'Catatan untuk Bendahara (opsional)...'
                            }
                            className="min-h-[40px] px-3 rounded-xl border border-gray-200 dark:border-[#273B31] bg-white dark:bg-[#0F1914] text-xs"
                          />
                          <label className="min-h-[40px] px-3 rounded-xl border border-dashed border-gray-300 dark:border-[#273B31] flex items-center gap-2 cursor-pointer text-xs text-gray-600 dark:text-gray-300">
                            <Upload size={13} className="shrink-0" />
                            <span className="truncate">
                              {draft.buktiUrl ? 'Bukti Terunggah' : 'Bukti (Opsional)'}
                            </span>
                            <input
                              type="file"
                              className="hidden"
                              accept=".jpg,.jpeg,.png,.webp,.pdf"
                              onChange={(e) =>
                                e.target.files?.[0] && handleUploadGroupBukti(key, e.target.files[0])
                              }
                            />
                          </label>
                        </div>

                        <button
                          type="button"
                          disabled={submitting || selectedNominal <= 0}
                          onClick={() =>
                            access.canConfirmSetoran
                              ? handleConfirmDirectGroup(grp)
                              : handleWaliSubmitDirectFromModal(grp)
                          }
                          className="w-full sm:w-auto min-h-[42px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-sm"
                        >
                          <CheckCircle2 size={15} />
                          {access.canConfirmSetoran
                            ? `Terima & Konfirmasi Setoran (${formatRp(selectedNominal)})`
                            : `Ajukan Setoran (${formatRp(selectedNominal)})`}
                        </button>
                      </div>
                    ) : (
                      <div className="text-[11px] text-amber-800 dark:text-amber-300 pt-1">
                        Mode pantau: menunggu penyerahan oleh Wali Kelas dan konfirmasi Bendahara Komite.
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {rejectBatch && (
        <div
          className="mp-mobile-overlay-confirm fixed inset-0 z-[2200] bg-slate-900/60 flex items-center justify-center p-3"
          onClick={() => setRejectBatch(null)}
        >
          <div
            className="w-full max-w-md bg-white dark:bg-[#121D18] rounded-2xl p-5 border border-gray-200 dark:border-[#273B31] space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-extrabold text-base text-red-700">
              Tolak Setoran {rejectBatch.kodeSetoran}
            </h3>
            <p className="text-xs text-gray-500">
              Setoran dari <b>{rejectBatch.waliKelasNama}</b> sebesar{' '}
              <b>{formatRp(rejectBatch.totalNominal)}</b> akan dikembalikan ke status{' '}
              <i>Belum Disetor</i>.
            </p>
            <div>
              <label className="text-xs font-bold block mb-1">
                Alasan Penolakan / Koreksi (Wajib)
              </label>
              <textarea
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Misal: Selisih uang tunai Rp50.000 / Bukti transfer buram"
                className="w-full p-3 rounded-xl border border-gray-200 dark:border-[#273B31] bg-white dark:bg-[#0F1914] text-xs"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectBatch(null)}
                className="min-h-[40px] px-4 rounded-xl border text-xs font-bold"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={submitting || !rejectReason.trim()}
                onClick={() => handleConfirmBatch(rejectBatch.id, false, rejectReason)}
                className="min-h-[40px] px-4 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-xs font-bold"
              >
                Konfirmasi Penolakan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
