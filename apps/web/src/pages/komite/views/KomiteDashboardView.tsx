import React, { useCallback, useEffect, useState } from 'react';
import { apiClient } from '../../../lib/api';
import { useAcademicPeriod } from '../../../contexts/AcademicPeriodContext';
import { ArchiveModeBanner } from '../../../components/ArchiveModeBanner';
import { formatDateTime, formatRp, KomiteAccessProfile, sourceLabel, STATUS_BADGE_MAP } from '../types';
import { KomiteIcon3D } from '../components/KomiteIcons3D';
import { KomiteSetoranModal } from '../components/KomiteSetoranModal';

interface Props {
  access: KomiteAccessProfile;
  academicYears: any[];
  onNavigateTab: (tab: string, studentId?: string) => void;
  onOpenReceipt: (txId: string) => void;
  onRefreshParentShell?: () => void;
}

export const KomiteDashboardView: React.FC<Props> = ({
  access,
  academicYears,
  onNavigateTab,
  onOpenReceipt,
  onRefreshParentShell,
}) => {
  const {
    viewingPeriod,
    isArchiveView,
    isYearFullyLocked,
    isYearSystemActive,
    resetToSystemActive,
  } = useAcademicPeriod();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [yearFilter, setYearFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [setoranModalOpen, setSetoranModalOpen] = useState(false);

  const targetYearId = yearFilter || viewingPeriod?.academicYearId || '';
  const yearObj = academicYears.find((ay) => ay.id === targetYearId);
  const isFilterLocked = Boolean(targetYearId && isYearFullyLocked(targetYearId));
  const isFilterArchive = Boolean(yearFilter && !isYearSystemActive(yearFilter));

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (yearFilter) params.set('academicYearId', yearFilter);
    if (startDate) params.set('startDate', startDate);
    if (endDate) params.set('endDate', endDate);
    const qs = params.toString() ? `?${params.toString()}` : '';

    try {
      const res = await apiClient(`/komite/dashboard${qs}`);
      setData(res);
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [yearFilter, startDate, endDate]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (loading && !data) {
    return (
      <div className="p-8 text-center text-sm text-gray-500">Memuat ringkasan keuangan Komite...</div>
    );
  }
  if (!data) {
    return (
      <div className="p-6 rounded-2xl bg-amber-50 border border-amber-200 text-sm text-amber-800">
        Ringkasan belum tersedia atau Anda belum memiliki akses dashboard Komite.
      </div>
    );
  }

  const { dspt, spp, daftarUlang, kas, recentTransactions } = data;
  const dsptPct = dspt.totalTagihan > 0 ? Math.min(100, Math.round((dspt.totalTerbayar / dspt.totalTagihan) * 100)) : 0;
  const sppPct = spp.totalTagihan > 0 ? Math.min(100, Math.round((spp.totalTerbayar / spp.totalTagihan) * 100)) : 0;
  const duPct = daftarUlang.totalTagihan > 0 ? Math.min(100, Math.round((daftarUlang.totalTerbayar / daftarUlang.totalTagihan) * 100)) : 0;

  return (
    <div className="space-y-5">
      {(isFilterArchive || isFilterLocked || isArchiveView) && (
        <ArchiveModeBanner
          isArchiveView={isFilterArchive || isArchiveView}
          isLocked={isFilterLocked}
          tahunAjaran={yearObj?.tahunAjaran || viewingPeriod?.tahunAjaran}
          semesterLabel=""
          customMessage="Menampilkan ringkasan Komite pada tahun pelajaran arsip. Penerimaan pembayaran tunggakan siswa tetap diperbolehkan melalui menu Kasir & Wali Kelas."
          onResetToActive={() => {
            resetToSystemActive();
            setYearFilter('');
          }}
        />
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-extrabold text-gray-900 dark:text-white">
            Dashboard Keuangan Komite
          </h2>
          <p className="text-xs text-gray-500">
            Pemisahan tegas antara posisi kas riil, dana di penguasaan Wali Kelas, dan piutang tagihan siswa.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            className="min-h-[40px] px-3 rounded-xl border border-gray-200 dark:border-[#273B31] bg-white dark:bg-[#121D18] text-xs font-semibold"
          >
            <option value="">Semua Tahun Pelajaran</option>
            {academicYears.map((ay) => (
              <option key={ay.id} value={ay.id}>
                TP {ay.tahunAjaran}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="min-h-[40px] px-2.5 rounded-xl border border-gray-200 dark:border-[#273B31] bg-white dark:bg-[#121D18] text-xs"
            aria-label="Tanggal Awal"
          />
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="min-h-[40px] px-2.5 rounded-xl border border-gray-200 dark:border-[#273B31] bg-white dark:bg-[#121D18] text-xs"
            aria-label="Tanggal Akhir"
          />
        </div>
      </div>

      {/* BLOK 1: POSISI KAS RIIL */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <span className="text-xs font-extrabold uppercase tracking-wider text-gray-500">
            1. Posisi Kas Riil &amp; Pengawasan Dana
          </span>
          <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold border border-emerald-200">
            Setoran Wali Kelas = Perpindahan Kas (Nol Pemasukan Ganda)
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-2xl p-4 bg-gradient-to-br from-emerald-800 to-emerald-600 text-white shadow-md">
            <div className="flex items-center gap-2.5 mb-2">
              <KomiteIcon3D name="tagihan" size={32} />
              <span className="text-xs font-bold text-emerald-100">
                {access.canViewKasBendahara
                  ? 'Saldo Kas Komite'
                  : access.isWaliKelas
                    ? 'Harus Dikumpulkan (Kelas Anda)'
                    : 'Total Sisa Tagihan Siswa'}
              </span>
            </div>
            <div className="text-xl sm:text-2xl font-black tabular-nums">
              {formatRp(
                access.canViewKasBendahara
                  ? kas.saldoKasTotal
                  : access.isWaliKelas
                    ? kas.waliTargetSisa
                    : dspt.totalTunggakan + spp.totalTunggakan + daftarUlang.totalTunggakan
              )}
            </div>
            <div className="text-[11px] text-emerald-100 mt-1">
              {access.canViewKasBendahara ? (
                <>Bendahara: <b>{formatRp(kas.kasBendahara)}</b> &bull; Wali: <b>{formatRp(kas.kasWaliTotal)}</b></>
              ) : access.isWaliKelas ? (
                <>Dari {kas.waliSiswaMenunggakCount || 0} siswa menunggak &bull; Terkumpul: <b>{formatRp(kas.totalPemasukan)}</b></>
              ) : (
                <>Total Terbayar Sekolah: <b>{formatRp(dspt.totalTerbayar + spp.totalTerbayar + daftarUlang.totalTerbayar)}</b></>
              )}
            </div>
          </div>

          <div className="rounded-2xl p-4 bg-white dark:bg-[#121D18] border border-gray-200 dark:border-[#273B31] shadow-sm">
            <div className="flex items-center gap-2.5 mb-2">
              <KomiteIcon3D name="arusKas" size={32} />
              <span className="text-xs font-bold text-gray-500">
                {access.canViewKasBendahara ? 'Penerimaan & Keluar SNP' : access.isWaliKelas ? 'Sudah Disetor ke Komite' : 'Penerimaan Jalur Kasir'}
              </span>
            </div>
            <div className="text-xl font-black tabular-nums text-gray-900 dark:text-white">
              {formatRp(
                access.canViewKasBendahara
                  ? kas.totalPemasukan
                  : access.isWaliKelas
                    ? kas.totalSetoranDikonfirmasi
                    : kas.kasirTotalDiterima
              )}
            </div>
            <div className="text-[11px] text-gray-500 mt-1">
              {access.canViewKasBendahara ? (
                <>Keluar SNP: <b className="text-red-600">{formatRp(kas.totalPengeluaran)}</b></>
              ) : access.isWaliKelas ? (
                'Setoran yang sudah dikonfirmasi Bendahara'
              ) : (
                'Akumulasi pembayaran lewat loket Kasir'
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setSetoranModalOpen(true)}
            className="text-left rounded-2xl p-4 bg-amber-50/70 dark:bg-amber-900/10 border border-amber-200 dark:border-amber-800/40 shadow-sm hover:border-amber-400 hover:shadow-md transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-400/50"
          >
            <div className="flex items-center gap-2.5 mb-2">
              <KomiteIcon3D name="waliSetor" size={32} />
              <span className="text-xs font-bold text-amber-800 dark:text-amber-300">Kas Belum Disetor Wali</span>
            </div>
            <div className="text-xl font-black tabular-nums text-amber-700 dark:text-amber-400">
              {formatRp(kas.kasWaliBelumDisetor)}
            </div>
            <div className="text-[11px] text-amber-700/80 dark:text-amber-300/80 mt-1 flex items-center justify-between gap-2">
              <span>
                Menunggu Konfirmasi: <b>{formatRp(kas.kasWaliMenungguKonfirmasi)}</b>
              </span>
              <span className="font-extrabold text-amber-800 dark:text-amber-200 shrink-0">
                {access.canConfirmSetoran
                  ? 'Konfirmasi \u2192'
                  : access.canWaliSetor && !access.hasGlobalScope
                    ? 'Setor \u2192'
                    : 'Rincian \u2192'}
              </span>
            </div>
          </button>

          {access.hasGlobalScope || access.canVerifyOnline ? (
            <button
              type="button"
              onClick={() => onNavigateTab('verifikasi')}
              className="text-left rounded-2xl p-4 bg-violet-50/70 dark:bg-violet-900/10 border border-violet-200 dark:border-violet-800/40 shadow-sm hover:border-violet-400 transition-colors"
            >
              <div className="flex items-center gap-2.5 mb-2">
                <KomiteIcon3D name="verifikasi" size={32} />
                <span className="text-xs font-bold text-violet-800 dark:text-violet-300">Verifikasi Portal Ortu</span>
              </div>
              <div className="text-xl font-black tabular-nums text-violet-700 dark:text-violet-400">
                {kas.pendingOnlineCount} Transaksi
              </div>
              <div className="text-[11px] text-violet-700/80 dark:text-violet-300/80 mt-1">
                Nilai Pending: <b>{formatRp(kas.pendingOnlineNominal)}</b>
              </div>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigateTab('wali_setor')}
              className="text-left rounded-2xl p-4 bg-sky-50/70 dark:bg-sky-900/10 border border-sky-200 dark:border-sky-800/40 shadow-sm hover:border-sky-400 transition-colors"
            >
              <div className="flex items-center gap-2.5 mb-2">
                <KomiteIcon3D name="waliSetor" size={32} />
                <span className="text-xs font-bold text-sky-800 dark:text-sky-300">Menunggu Konfirmasi Bendahara</span>
              </div>
              <div className="text-xl font-black tabular-nums text-sky-700 dark:text-sky-400">
                {formatRp(kas.kasWaliMenungguKonfirmasi)}
              </div>
              <div className="text-[11px] text-sky-700/80 dark:text-sky-300/80 mt-1">
                Klik untuk ajukan atau pantau setoran &rarr;
              </div>
            </button>
          )}
        </div>
      </div>

      {/* BLOK 2: PIUTANG TAGIHAN */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-extrabold uppercase tracking-wider text-gray-500">
            2. Tagihan DSPT &amp; SPP (Piutang Siswa — Bukan Saldo Kas)
          </span>
          <button
            onClick={() => onNavigateTab('tagihan')}
            className="text-xs font-bold text-emerald-700 hover:underline"
          >
            Kelola Tagihan &rarr;
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {[
            { title: 'DSPT (Tetap per Angkatan)', icon: 'tagihan' as const, item: dspt, badge: `${dspt.lunasCount}/${dspt.totalItems} Lunas` },
            { title: 'SPP & Tunggakan Terdahulu (FIFO)', icon: 'transaksi' as const, item: spp, badge: `${spp.lunasCount}/${spp.totalItems} Lunas` },
          ].map((blk) => (
            <div
              key={blk.title}
              className="rounded-2xl p-4 bg-white dark:bg-[#121D18] border border-gray-200 dark:border-[#273B31] shadow-sm space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <KomiteIcon3D name={blk.icon} size={30} />
                  <strong className="text-sm text-gray-900 dark:text-white">{blk.title}</strong>
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-100 text-sky-800">
                  {blk.badge}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-gray-100 dark:border-[#273B31] text-xs">
                <div>
                  <span className="text-gray-500 block">Tagihan Netto</span>
                  <strong className="tabular-nums text-sm">{formatRp(blk.item.totalTagihan)}</strong>
                </div>
                <div>
                  <span className="text-gray-500 block">Terbayar Sah</span>
                  <strong className="tabular-nums text-sm text-emerald-600">{formatRp(blk.item.totalTerbayar)}</strong>
                </div>
                <div>
                  <span className="text-gray-500 block">Tunggakan</span>
                  <strong className="tabular-nums text-sm text-red-600">{formatRp(blk.item.totalTunggakan)}</strong>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* GRAFIK & TRANSAKSI TERBARU */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-6 rounded-2xl p-4 bg-white dark:bg-[#121D18] border border-gray-200 dark:border-[#273B31] shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <strong className="text-sm">Realisasi Penerimaan per Kategori</strong>
            {access.canLaporan && (
              <button
                onClick={() => onNavigateTab('laporan')}
                className="px-3 py-1.5 rounded-lg border border-gray-200 dark:border-[#273B31] text-xs font-bold"
              >
                Buka BKU
              </button>
            )}
          </div>
          <div className="space-y-3">
            {[
              { lbl: 'DSPT', pct: dsptPct, paid: dspt.totalTerbayar, max: dspt.totalTagihan, cls: 'bg-emerald-500' },
              { lbl: 'SPP', pct: sppPct, paid: spp.totalTerbayar, max: spp.totalTagihan, cls: 'bg-sky-500' },
              { lbl: 'Daftar Ulang', pct: duPct, paid: daftarUlang.totalTerbayar, max: daftarUlang.totalTagihan, cls: 'bg-violet-500' },
            ].map((b) => (
              <div key={b.lbl}>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-bold">{b.lbl}</span>
                  <span className="tabular-nums text-gray-600 dark:text-gray-300">
                    <b>{formatRp(b.paid)}</b> / {formatRp(b.max)} ({b.pct}%)
                  </span>
                </div>
                <div className="h-2.5 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                  <div className={`h-full ${b.cls} rounded-full transition-all`} style={{ width: `${b.pct}%` }} />
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2 pt-3 border-t border-gray-100 dark:border-[#273B31]">
            {access.canKasir && (
              <button
                onClick={() => onNavigateTab('kasir')}
                className="min-h-[42px] px-3.5 rounded-xl bg-emerald-600 text-white text-xs font-bold"
              >
                + Kasir Daftar Ulang
              </button>
            )}
            {access.canWaliPay && (
              <button
                onClick={() => onNavigateTab('wali_form')}
                className="min-h-[42px] px-3.5 rounded-xl border border-gray-200 dark:border-[#273B31] text-xs font-bold"
              >
                + Bayar via Wali Kelas
              </button>
            )}
            {access.canVerifyOnline && (
              <button
                onClick={() => onNavigateTab('verifikasi')}
                className="min-h-[42px] px-3.5 rounded-xl border border-gray-200 dark:border-[#273B31] text-xs font-bold"
              >
                Verifikasi Ortu ({kas.pendingOnlineCount})
              </button>
            )}
          </div>
        </div>

        <div className="lg:col-span-6 rounded-2xl p-4 bg-white dark:bg-[#121D18] border border-gray-200 dark:border-[#273B31] shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <strong className="text-sm">Transaksi Terbaru (Terpusat)</strong>
            <button
              onClick={() => onNavigateTab('transaksi')}
              className="text-xs font-bold text-emerald-700 hover:underline"
            >
              Semua Transaksi &rarr;
            </button>
          </div>
          <div className="space-y-2">
            {recentTransactions.length === 0 ? (
              <p className="text-xs text-gray-400 py-6 text-center">Belum ada transaksi Komite.</p>
            ) : (
              recentTransactions.map((tx: any) => {
                const st = STATUS_BADGE_MAP[tx.statusPembayaran] || { label: tx.statusPembayaran, cls: 'bg-gray-100 text-gray-700' };
                return (
                  <button
                    key={tx.id}
                    type="button"
                    onClick={() => tx.statusPembayaran === 'sah' && onOpenReceipt(tx.id)}
                    className="w-full text-left flex items-center justify-between gap-2 p-2.5 rounded-xl border border-gray-100 dark:border-[#273B31] hover:border-emerald-400 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">
                        {tx.studentName || 'Pemasukan Manual'}{' '}
                        {tx.className && <span className="font-normal text-gray-500">({tx.className})</span>}
                      </div>
                      <div className="text-[11px] text-gray-500 truncate">
                        {tx.nomorTransaksi} &bull; {sourceLabel(tx.sumberPenerimaan)} &bull; {formatDateTime(tx.tanggalTransaksi)}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-xs font-extrabold tabular-nums">{formatRp(tx.totalBayar)}</div>
                      <span className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${st.cls}`}>
                        {st.label}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>
      <KomiteSetoranModal
        isOpen={setoranModalOpen}
        onClose={() => setSetoranModalOpen(false)}
        access={access}
        onRefreshParent={() => {
          loadDashboard();
          onRefreshParentShell?.();
        }}
        onNavigateSetorTab={() => onNavigateTab('wali_setor')}
      />
    </div>
  );
};
