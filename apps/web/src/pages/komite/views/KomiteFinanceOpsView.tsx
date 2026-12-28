import React, { useCallback, useEffect, useState } from 'react';
import * as XLSX from 'xlsx';
import { toast } from 'sonner';
import { Check, Clock, Download, ExternalLink, Pencil, Plus, Printer, RotateCcw, Trash2, Upload, X } from 'lucide-react';
import { apiClient, API_BASE_URL } from '../../../lib/api';
import { useAcademicPeriod } from '../../../contexts/AcademicPeriodContext';
import {
  formatDateTime,
  formatRp,
  KomiteAccessProfile,
  resolveKomiteMediaUrl,
  SnpCategory,
  sourceLabel,
  STATUS_BADGE_MAP,
} from '../types';

interface Props {
  mode: 'transaksi' | 'verifikasi' | 'arus_kas' | 'laporan' | 'pengaturan';
  access: KomiteAccessProfile;
  snpCategories: SnpCategory[];
  classes: any[];
  academicYears: any[];
  onOpenReceipt: (txId: string) => void;
  onRefreshParentShell: () => void;
}

export const KomiteFinanceOpsView: React.FC<Props> = ({
  mode,
  access,
  snpCategories,
  classes,
  academicYears,
  onOpenReceipt,
  onRefreshParentShell,
}) => {
  // Transaksi filters & modal koreksi
  const [txs, setTxs] = useState<any[]>([]);
  const [txQ, setTxQ] = useState('');
  const [txSumber, setTxSumber] = useState('ALL');
  const [txStatus, setTxStatus] = useState('ALL');
  const [txClass, setTxClass] = useState('ALL');
  const [koreksiTx, setKoreksiTx] = useState<any | null>(null);
  const [koreksiAlasan, setKoreksiAlasan] = useState('Salah nominal / salah siswa');

  // Verifikasi online
  const [onlineRows, setOnlineRows] = useState<any[]>([]);
  const [verifFilter, setVerifFilter] = useState<'PENDING' | 'ALL'>('PENDING');
  const [rejectOnlineRow, setRejectOnlineRow] = useState<any | null>(null);
  const [rejectOnlineReason, setRejectOnlineReason] = useState('Nominal tidak sesuai / foto buram');

  // Arus kas & Laporan
  const [arusRows, setArusRows] = useState<any[]>([]);
  const [arusBalances, setArusBalances] = useState<{ kas_bendahara_tunai: number; bank_komite: number; totalBendahara: number } | null>(null);
  const [arusKat, setArusKat] = useState('ALL');
  const [showKasModal, setShowKasModal] = useState<'pemasukan' | 'pengeluaran' | null>(null);
  const [kasForm, setKasForm] = useState({ akunKas: 'kas_bendahara_tunai', snpKode: 'SNP-5', nominal: '', keterangan: '', lampiranUrl: '' });
  const { viewingPeriod } = useAcademicPeriod();
  const [reports, setReports] = useState<any>(null);
  const [lapTab, setLapTab] = useState<'BKU' | 'WALI' | 'SNP'>(access.hasGlobalScope ? 'BKU' : 'WALI');
  const [lapAyFilter, setLapAyFilter] = useState(viewingPeriod?.academicYearId || '');

  useEffect(() => {
    if (viewingPeriod?.academicYearId) {
      setLapAyFilter(viewingPeriod.academicYearId);
    }
  }, [viewingPeriod?.academicYearId]);

  useEffect(() => {
    if (!access.hasGlobalScope && lapTab !== 'WALI') {
      setLapTab('WALI');
    }
  }, [access.hasGlobalScope, lapTab]);
  const [lapStartDate, setLapStartDate] = useState('');
  const [lapEndDate, setLapEndDate] = useState('');

  // Pengaturan & Petugas
  const [settingsData, setSettingsData] = useState<any>(null);
  const [staffUsers, setStaffUsers] = useState<any[]>([]);
  const [editingPetugasId, setEditingPetugasId] = useState<string | null>(null);
  const [editingPetugasName, setEditingPetugasName] = useState('');
  const [petugasForm, setPetugasForm] = useState({
    userId: '',
    jabatanKomite: 'kasir_komite' as 'bendahara_komite' | 'kasir_komite' | 'pengawas_komite',
    canKasir: true,
    canManageTagihan: false,
    canDiscount: false,
    canVerifyOnline: true,
    canConfirmSetoran: false,
    canArusKas: false,
    canKoreksi: false,
    canLaporan: true,
    canPengaturan: false,
    isActive: true,
  });
  const [editingRekId, setEditingRekId] = useState<string | null>(null);
  const [rekForm, setRekForm] = useState({ namaBank: '', nomorRekening: '', atasNama: 'KOMITE MAN 2 LOMBOK TIMUR', cabang: 'Selong' });
  const [editingQrisId, setEditingQrisId] = useState<string | null>(null);
  const [qrisForm, setQrisForm] = useState({ labelQris: 'QRIS Utama Komite', merchantName: 'KOMITE MAN 2 LOMBOK TIMUR', nmid: '', imageUrl: '' });
  const [genForm, setGenForm] = useState({ prefixKuitansi: 'KMT', waKonfirmasi: '', waNotifOtomatis: true, kontanPortalAktif: true, kontanBatasHari: 3 });

  const loadData = useCallback(async () => {
    try {
      if (mode === 'transaksi') {
        const p = new URLSearchParams();
        if (txSumber !== 'ALL') p.set('sumber', txSumber);
        if (txStatus !== 'ALL') p.set('status', txStatus);
        if (txClass !== 'ALL') p.set('classId', txClass);
        if (txQ.trim()) p.set('search', txQ.trim());
        setTxs((await apiClient<any[]>(`/komite/transaksi?${p.toString()}`)) || []);
      } else if (mode === 'verifikasi') {
        setOnlineRows((await apiClient<any[]>('/komite/online-verifications')) || []);
      } else if (mode === 'arus_kas') {
        const qs = arusKat !== 'ALL' ? `?kategoriArus=${encodeURIComponent(arusKat)}` : '';
        const [entries, bals] = await Promise.all([
          apiClient<any[]>(`/komite/arus-kas${qs}`),
          apiClient<any>('/komite/arus-kas/balances').catch(() => null),
        ]);
        setArusRows(entries || []);
        setArusBalances(bals);
      } else if (mode === 'laporan') {
        const lp = new URLSearchParams();
        if (lapAyFilter) lp.set('academicYearId', lapAyFilter);
        if (lapStartDate) lp.set('startDate', lapStartDate);
        if (lapEndDate) lp.set('endDate', lapEndDate);
        const lqs = lp.toString() ? `?${lp.toString()}` : '';
        setReports(await apiClient(`/komite/laporan${lqs}`));
      } else if (mode === 'pengaturan') {
        const [st, usr] = await Promise.all([
          apiClient('/komite/pengaturan'),
          access.canAssignPetugas ? apiClient<any[]>('/users/dropdown').catch(() => []) : Promise.resolve([]),
        ]);
        setSettingsData(st);
        const p = (st as any)?.pengaturan;
        if (p) {
          setGenForm({
            prefixKuitansi: p.prefixKuitansi || 'KMT',
            waKonfirmasi: p.waKonfirmasi || '',
            waNotifOtomatis: Boolean(p.waNotifOtomatis),
            kontanPortalAktif: Boolean(p.kontanPortalAktif),
            kontanBatasHari: Number(p.kontanBatasHari || 3),
          });
        }
        setStaffUsers((usr || []).filter((u: any) => Boolean(u.role) && u.role !== 'orang_tua'));
      }
    } catch (e: any) {
      toast.error(e.message || 'Gagal memuat data');
    }
  }, [mode, txSumber, txStatus, txClass, txQ, arusKat, lapAyFilter, lapStartDate, lapEndDate, access.canAssignPetugas]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // --- VIEW: DAFTAR TRANSAKSI ---
  if (mode === 'transaksi') {
    const handleConfirmKoreksi = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!koreksiTx) return;
      const alasan = koreksiAlasan.trim();
      if (alasan.length < 3) {
        toast.error('Alasan koreksi minimal 3 karakter.');
        return;
      }
      try {
        await apiClient(`/komite/transaksi/${koreksiTx.id}/koreksi`, { method: 'POST', data: { alasanKoreksi: alasan } });
        toast.success('Koreksi & jurnal pembalik tercatat.');
        setKoreksiTx(null);
        loadData();
        onRefreshParentShell();
      } catch (err: any) {
        toast.error(err.message || 'Gagal memproses koreksi');
      }
    };

    const exportTxExcel = () => {
      const ws = XLSX.utils.json_to_sheet(
        txs.map((t) => ({
          'No Transaksi': t.nomorTransaksi,
          Tanggal: formatDateTime(t.tanggalTransaksi),
          NIS: t.nis || '-',
          Siswa: t.studentName || '-',
          Kelas: t.className || '-',
          Nominal: t.totalBayar,
          Diskon: t.totalDiskon,
          Metode: t.metodePembayaran,
          Sumber: sourceLabel(t.sumberPenerimaan),
          Status: STATUS_BADGE_MAP[t.statusPembayaran]?.label || t.statusPembayaran,
          'Status Setor': STATUS_BADGE_MAP[t.custodyStatus]?.label || t.custodyStatus,
        }))
      );
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Pembayaran_Siswa');
      XLSX.writeFile(wb, 'Pembayaran_Siswa_Komite.xlsx');
    };

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap justify-between items-center gap-3">
          <div>
            <h2 className="text-lg font-extrabold">Pembayaran Siswa (Buku Besar Terpusat)</h2>
            <p className="text-xs text-gray-500">Seluruh penerimaan lintas jalur (Wali Kelas, Kasir, Portal Ortu) terurut terbaru.</p>
          </div>
          {access.canExport && (
            <button onClick={exportTxExcel} className="min-h-[40px] px-3.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5">
              <Download size={14} /> Export Excel
            </button>
          )}
        </div>

        <div className="rounded-2xl p-4 bg-white dark:bg-[#121D18] border border-gray-200 dark:border-[#273B31] shadow-sm space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <input type="search" value={txQ} onChange={(e) => setTxQ(e.target.value)} placeholder="Cari No.Tx / Siswa / NIS..." className="min-h-[40px] px-3 rounded-xl border border-gray-200 dark:border-[#273B31] bg-white dark:bg-[#0F1914] text-xs" />
            <select value={txSumber} onChange={(e) => setTxSumber(e.target.value)} className="min-h-[40px] px-3 rounded-xl border border-gray-200 dark:border-[#273B31] bg-white dark:bg-[#0F1914] text-xs">
              <option value="ALL">Semua Sumber</option>
              <option value="wali_kelas">Wali Kelas</option>
              <option value="kasir">Kasir</option>
              <option value="portal_ortu">Portal Orang Tua</option>
            </select>
            <select value={txStatus} onChange={(e) => setTxStatus(e.target.value)} className="min-h-[40px] px-3 rounded-xl border border-gray-200 dark:border-[#273B31] bg-white dark:bg-[#0F1914] text-xs">
              <option value="ALL">Semua Status</option>
              <option value="sah">Sah / Terverifikasi</option>
              <option value="menunggu_verifikasi">Menunggu Verifikasi</option>
              <option value="janji_bayar_kontan">Janji Bayar Kontan</option>
              <option value="kedaluwarsa">Kedaluwarsa</option>
              <option value="ditolak">Ditolak</option>
              <option value="dikoreksi">Dikoreksi</option>
            </select>
            <select value={txClass} onChange={(e) => setTxClass(e.target.value)} className="min-h-[40px] px-3 rounded-xl border border-gray-200 dark:border-[#273B31] bg-white dark:bg-[#0F1914] text-xs">
              {(access.hasGlobalScope || classes.length > 1) && (
                <option value="ALL">{access.hasGlobalScope ? 'Semua Kelas' : 'Semua Kelas Binaan'}</option>
              )}
              {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left min-w-[740px]">
              <thead className="bg-gray-50 dark:bg-[#182921] text-gray-500 uppercase">
                <tr>
                  <th className="py-2 px-3">No. Transaksi</th>
                  <th className="py-2 px-3">Tanggal</th>
                  <th className="py-2 px-3">Siswa &amp; Kelas</th>
                  <th className="py-2 px-3 text-right">Nominal</th>
                  <th className="py-2 px-3">Sumber &amp; Metode</th>
                  <th className="py-2 px-3">Status &amp; Setoran</th>
                  <th className="py-2 px-3">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-[#273B31]">
                {txs.map((t) => (
                  <tr key={t.id}>
                    <td className="py-2 px-3 font-mono font-bold">{t.nomorTransaksi}</td>
                    <td className="py-2 px-3">{formatDateTime(t.tanggalTransaksi)}</td>
                    <td className="py-2 px-3"><b>{t.studentName || '-'}</b> <span className="text-gray-500">({t.className || '-'})</span></td>
                    <td className="py-2 px-3 text-right tabular-nums font-bold">{formatRp(t.totalBayar)}</td>
                    <td className="py-2 px-3">{sourceLabel(t.sumberPenerimaan)} &bull; <span className="uppercase">{t.metodePembayaran}</span></td>
                    <td className="py-2 px-3">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${STATUS_BADGE_MAP[t.statusPembayaran]?.cls}`}>
                        {STATUS_BADGE_MAP[t.statusPembayaran]?.label || t.statusPembayaran}
                      </span>
                      {t.sumberPenerimaan === 'wali_kelas' && (
                        <span className={`ml-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${STATUS_BADGE_MAP[t.custodyStatus]?.cls}`}>
                          {STATUS_BADGE_MAP[t.custodyStatus]?.label}
                        </span>
                      )}
                      {t.alasanKoreksi && t.statusPembayaran === 'dikoreksi' && (
                        <div className="text-[10px] text-gray-500 mt-0.5">Alasan: {t.alasanKoreksi}</div>
                      )}
                    </td>
                    <td className="py-2 px-3">
                      <div className="flex items-center gap-2">
                        {t.kuitansiUnlocked && (
                          <button onClick={() => onOpenReceipt(t.id)} className="text-emerald-700 font-bold hover:underline">Kuitansi</button>
                        )}
                        {access.canKoreksi && t.statusPembayaran === 'sah' && (
                          <button
                            onClick={() => { setKoreksiTx(t); setKoreksiAlasan('Salah nominal / salah siswa'); }}
                            className="text-red-600 font-bold inline-flex items-center gap-0.5"
                          >
                            <RotateCcw size={12} /> Koreksi
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {koreksiTx && (
          <div className="mp-mobile-overlay-center fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-3" onClick={() => setKoreksiTx(null)}>
            <form onSubmit={handleConfirmKoreksi} onClick={(e) => e.stopPropagation()} className="w-full max-w-md bg-white dark:bg-[#121D18] rounded-2xl p-5 border border-gray-200 dark:border-[#273B31] space-y-3 text-xs">
              <h3 className="font-extrabold text-base text-red-700">Koreksi Resmi Transaksi {koreksiTx.nomorTransaksi}</h3>
              <p className="text-gray-500">
                Membuat jurnal pembalik otomatis, membuka kembali tagihan an. <b>{koreksiTx.studentName}</b> senilai <b>{formatRp(koreksiTx.totalBayar)}</b>, dan menonaktifkan kuitansi.
              </p>
              <div>
                <label className="font-bold block mb-1">Alasan Koreksi (Masuk Audit Log)</label>
                <textarea
                  rows={3}
                  value={koreksiAlasan}
                  onChange={(e) => setKoreksiAlasan(e.target.value)}
                  className="w-full p-3 rounded-xl border border-gray-200 dark:border-[#273B31] bg-white dark:bg-[#0F1914]"
                  required
                />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setKoreksiTx(null)} className="min-h-[40px] px-4 rounded-xl border font-bold">Batal</button>
                <button type="submit" className="min-h-[40px] px-4 rounded-xl bg-red-600 text-white font-bold">Proses Koreksi</button>
              </div>
            </form>
          </div>
        )}
      </div>
    );
  }

  // --- VIEW: VERIFIKASI PORTAL ORANG TUA ---
  if (mode === 'verifikasi') {
    const handleVerify = async (txId: string, approve: boolean, reasonText?: string) => {
      const alasan = approve ? null : (reasonText || '').trim();
      if (!approve && !alasan) {
        toast.error('Alasan penolakan wajib diisi.');
        return;
      }
      try {
        await apiClient(`/komite/online-verifications/${txId}`, {
          method: 'POST',
          data: { approve, alasanPenolakan: alasan },
        });
        toast.success(approve ? 'Pembayaran diverifikasi SAH & Kuitansi Portal Ortu terbuka.' : 'Bukti pembayaran ditolak.');
        setRejectOnlineRow(null);
        loadData();
        onRefreshParentShell();
      } catch (e: any) {
        toast.error(e.message || 'Gagal memverifikasi');
      }
    };

    const handleExpireKontan = async (r: any) => {
      try {
        await apiClient(`/komite/online-verifications/${r.transaksiId}/expire`, {
          method: 'POST',
          data: { alasan: `Janji bayar Kontan (${r.kontanKodeBooking || '-'}) melewati batas waktu / dibatalkan petugas.` },
        });
        toast.success('Janji bayar Kontan ditandai Kedaluwarsa / dibatalkan.');
        loadData();
        onRefreshParentShell();
      } catch (e: any) {
        toast.error(e.message || 'Gagal membatalkan janji bayar Kontan');
      }
    };

    const pendingOnly = onlineRows.filter((r) => ['menunggu_verifikasi', 'janji_bayar_kontan'].includes(r.statusVerifikasi));
    const displayRows = verifFilter === 'PENDING' ? pendingOnly : onlineRows;

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-extrabold">Verifikasi Pembayaran Portal Orang Tua</h2>
            <p className="text-xs text-gray-500">Bukti unggahan &amp; janji bayar kontan belum melunasi tagihan dan kuitansi terkunci sampai diverifikasi sah.</p>
          </div>
          <div className="inline-flex rounded-xl bg-gray-100 dark:bg-[#182921] p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => setVerifFilter('PENDING')}
              className={`px-3 py-1.5 rounded-lg ${verifFilter === 'PENDING' ? 'bg-white dark:bg-[#121D18] text-emerald-700 shadow-sm' : 'text-gray-500'}`}
            >
              Antrean ({pendingOnly.length})
            </button>
            <button
              type="button"
              onClick={() => setVerifFilter('ALL')}
              className={`px-3 py-1.5 rounded-lg ${verifFilter === 'ALL' ? 'bg-white dark:bg-[#121D18] text-emerald-700 shadow-sm' : 'text-gray-500'}`}
            >
              Semua / Arsip ({onlineRows.length})
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {displayRows.length === 0 ? (
            <div className="md:col-span-2 p-6 rounded-2xl bg-emerald-50 dark:bg-emerald-900/20 text-emerald-800 dark:text-emerald-200 text-xs font-semibold text-center">
              Tidak ada data verifikasi pembayaran online pada filter ini.
            </div>
          ) : (
            displayRows.map((r) => {
              const proofSrc = resolveKomiteMediaUrl(r.buktiUrl);
              const isPendingItem = ['menunggu_verifikasi', 'janji_bayar_kontan'].includes(r.statusVerifikasi);
              return (
                <div key={r.id} className="rounded-2xl p-4 bg-white dark:bg-[#121D18] border border-gray-200 dark:border-[#273B31] shadow-sm space-y-3">
                  <div className="flex justify-between items-start gap-2">
                    <div>
                      <strong className="text-sm">{r.studentName}</strong> <span className="text-xs text-gray-500">({r.className})</span>
                      <div className="text-[11px] font-mono text-gray-500">
                        {r.nomorTransaksi} &bull; {r.pilihanMetode.toUpperCase()}
                        {r.bankName ? ` (${r.bankName})` : r.qrisLabel ? ` (${r.qrisLabel})` : ''}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-base font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums">{formatRp(r.nominalDiajukan)}</div>
                      <span className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${STATUS_BADGE_MAP[r.statusVerifikasi]?.cls || 'bg-gray-100'}`}>
                        {STATUS_BADGE_MAP[r.statusVerifikasi]?.label || r.statusVerifikasi}
                      </span>
                    </div>
                  </div>

                  {r.kontanKodeBooking && (
                    <div className={`text-xs p-2 rounded-lg flex flex-wrap items-center justify-between gap-2 ${r.isExpiredKontan ? 'bg-red-50 text-red-900 border border-red-200' : 'bg-sky-50 text-sky-900'}`}>
                      <span>
                        Kode Kontan: <b>{r.kontanKodeBooking}</b> &bull; Batas: {formatDateTime(r.kontanDeadlineAt)}
                      </span>
                      {r.isExpiredKontan && (
                        <span className="px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-extrabold inline-flex items-center gap-1">
                          <Clock size={10} /> Kedaluwarsa
                        </span>
                      )}
                    </div>
                  )}

                  {proofSrc && (
                    <a href={proofSrc} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 hover:underline">
                      <ExternalLink size={13} /> Lihat Lampiran Bukti ({r.namaPengirim || 'Wali Murid'})
                    </a>
                  )}

                  {r.alasanPenolakan && !isPendingItem && (
                    <div className="text-xs p-2 rounded-lg bg-red-50 text-red-700">
                      Catatan: <b>{r.alasanPenolakan}</b>
                    </div>
                  )}

                  <ul className="text-xs text-gray-600 dark:text-gray-300 space-y-0.5 bg-gray-50 dark:bg-white/[0.02] p-2.5 rounded-xl">
                    {(r.items || []).map((it: any) => (
                      <li key={it.id} className="flex justify-between">
                        <span>{it.labelSnapshot}</span>
                        <b className="tabular-nums">{formatRp(it.nominalDibayar)}</b>
                      </li>
                    ))}
                  </ul>

                  {access.canVerifyOnline && isPendingItem && (
                    <div className="flex flex-wrap gap-2">
                      <button onClick={() => handleVerify(r.transaksiId, true)} className="flex-1 min-h-[40px] rounded-xl bg-emerald-600 text-white text-xs font-bold inline-flex items-center justify-center gap-1">
                        <Check size={14} /> Verifikasi Sah
                      </button>
                      {r.statusVerifikasi === 'janji_bayar_kontan' ? (
                        <button onClick={() => handleExpireKontan(r)} className="min-h-[40px] px-3 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-800 text-xs font-bold inline-flex items-center justify-center gap-1">
                          <Clock size={14} /> Batalkan Kontan
                        </button>
                      ) : null}
                      <button onClick={() => { setRejectOnlineRow(r); setRejectOnlineReason('Nominal tidak sesuai / foto buram'); }} className="min-h-[40px] px-4 rounded-xl bg-red-100 text-red-700 text-xs font-bold inline-flex items-center justify-center gap-1">
                        <X size={14} /> Tolak
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {rejectOnlineRow && (
          <div className="mp-mobile-overlay-confirm fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-3" onClick={() => setRejectOnlineRow(null)}>
            <div className="w-full max-w-md bg-white dark:bg-[#121D18] rounded-2xl p-5 border border-gray-200 dark:border-[#273B31] space-y-3 text-xs" onClick={(e) => e.stopPropagation()}>
              <h3 className="font-extrabold text-base text-red-700">Tolak Bukti {rejectOnlineRow.nomorTransaksi}</h3>
              <p className="text-gray-500">
                Pembayaran Portal Ortu an. <b>{rejectOnlineRow.studentName}</b> ({formatRp(rejectOnlineRow.nominalDiajukan)}) akan ditolak dan notifikasi WA dikirim ke wali murid.
              </p>
              <div>
                <label className="font-bold block mb-1">Alasan Penolakan (Wajib)</label>
                <textarea
                  rows={3}
                  value={rejectOnlineReason}
                  onChange={(e) => setRejectOnlineReason(e.target.value)}
                  className="w-full p-3 rounded-xl border border-gray-200 dark:border-[#273B31] bg-white dark:bg-[#0F1914]"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setRejectOnlineRow(null)} className="min-h-[40px] px-4 rounded-xl border font-bold">Batal</button>
                <button
                  type="button"
                  disabled={!rejectOnlineReason.trim()}
                  onClick={() => handleVerify(rejectOnlineRow.transaksiId, false, rejectOnlineReason)}
                  className="min-h-[40px] px-4 rounded-xl bg-red-600 disabled:opacity-50 text-white font-bold"
                >
                  Konfirmasi Tolak
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // --- VIEW: ARUS KAS & PENGELUARAN 8 SNP ---
  if (mode === 'arus_kas') {
    const handleSaveArus = async (e: React.FormEvent) => {
      e.preventDefault();
      try {
        await apiClient('/komite/arus-kas', {
          method: 'POST',
          data: {
            jenisMutasi: showKasModal,
            akunKas: kasForm.akunKas,
            kategoriArus: showKasModal === 'pengeluaran' ? 'PENGELUARAN_SNP' : 'PEMASUKAN_MANUAL',
            snpKode: showKasModal === 'pengeluaran' ? kasForm.snpKode : null,
            nominal: Number(kasForm.nominal),
            keterangan: kasForm.keterangan,
            lampiranUrl: kasForm.lampiranUrl || null,
          },
        });
        toast.success('Catatan arus kas berhasil disimpan.');
        setShowKasModal(null);
        setKasForm({ akunKas: 'kas_bendahara_tunai', snpKode: 'SNP-5', nominal: '', keterangan: '', lampiranUrl: '' });
        loadData();
        onRefreshParentShell();
      } catch (err: any) {
        toast.error(err.message || 'Gagal mencatat arus kas');
      }
    };

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap justify-between items-center gap-3">
          <div>
            <h2 className="text-lg font-extrabold">Arus Kas &amp; Pengeluaran 8 SNP</h2>
            <p className="text-xs text-gray-500">Mutasi penyetoran wali kelas tampil sebagai perpindahan kas (Net Rp0 terhadap pemasukan baru).</p>
          </div>
          {access.canArusKas && (
            <div className="flex gap-2">
              <button onClick={() => setShowKasModal('pengeluaran')} className="min-h-[40px] px-3.5 rounded-xl bg-red-600 text-white text-xs font-bold inline-flex items-center gap-1">
                <Plus size={14} /> Kas Keluar (8 SNP)
              </button>
              <button onClick={() => setShowKasModal('pemasukan')} className="min-h-[40px] px-3.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1">
                <Plus size={14} /> Pemasukan Manual
              </button>
            </div>
          )}
        </div>

        {arusBalances && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3.5 rounded-2xl bg-white dark:bg-[#121D18] border border-gray-200 dark:border-[#273B31]">
              <span className="text-xs text-gray-500">Kas Tunai Bendahara Tersedia</span>
              <div className="text-lg font-extrabold tabular-nums text-emerald-700">{formatRp(arusBalances.kas_bendahara_tunai)}</div>
            </div>
            <div className="p-3.5 rounded-2xl bg-white dark:bg-[#121D18] border border-gray-200 dark:border-[#273B31]">
              <span className="text-xs text-gray-500">Saldo Rekening Bank Komite</span>
              <div className="text-lg font-extrabold tabular-nums text-sky-700">{formatRp(arusBalances.bank_komite)}</div>
            </div>
            <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800/40">
              <span className="text-xs text-emerald-800 dark:text-emerald-300">Total Kas Bendahara (Siap Belanja SNP)</span>
              <div className="text-lg font-extrabold tabular-nums text-emerald-800 dark:text-emerald-200">{formatRp(arusBalances.totalBendahara)}</div>
            </div>
          </div>
        )}

        <div className="rounded-2xl p-4 bg-white dark:bg-[#121D18] border border-gray-200 dark:border-[#273B31] shadow-sm space-y-3">
          <select value={arusKat} onChange={(e) => setArusKat(e.target.value)} className="min-h-[40px] px-3 rounded-xl border border-gray-200 dark:border-[#273B31] bg-white dark:bg-[#0F1914] text-xs">
            <option value="ALL">Semua Kategori Arus Kas</option>
            <option value="DSPT">Penerimaan DSPT</option>
            <option value="SPP">Penerimaan SPP</option>
            <option value="DAFTAR_ULANG">Daftar Ulang</option>
            <option value="PENGELUARAN_SNP">Pengeluaran SNP</option>
            <option value="PENYETORAN_WALI">Perpindahan Kas Setoran Wali</option>
            <option value="PEMASUKAN_MANUAL">Pemasukan Manual</option>
          </select>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left min-w-[680px]">
              <thead className="bg-gray-50 dark:bg-[#182921] text-gray-500 uppercase">
                <tr>
                  <th className="py-2 px-3">No. Jurnal</th>
                  <th className="py-2 px-3">Tanggal</th>
                  <th className="py-2 px-3">Kategori</th>
                  <th className="py-2 px-3">Uraian</th>
                  <th className="py-2 px-3 text-right">Nominal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-[#273B31]">
                {arusRows.map((a) => (
                  <tr key={a.id}>
                    <td className="py-2 px-3 font-mono font-bold">{a.nomorJurnal}</td>
                    <td className="py-2 px-3">{formatDateTime(a.tanggalMutasi)}</td>
                    <td className="py-2 px-3">
                      {a.jenisMutasi === 'perpindahan_kas' ? (
                        <span className="px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 text-[10px] font-bold">Perpindahan Kas (Non-Pendapatan)</span>
                      ) : (
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${a.arah === 'masuk' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'}`}>
                          {a.snpKode || a.kategoriArus}
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-3">{a.keterangan}</td>
                    <td className={`py-2 px-3 text-right tabular-nums font-bold ${a.jenisMutasi === 'perpindahan_kas' ? 'text-gray-400' : a.arah === 'masuk' ? 'text-emerald-600' : 'text-red-600'}`}>
                      {a.jenisMutasi === 'perpindahan_kas' ? `(${formatRp(a.nominal)}) Net Rp0` : `${a.arah === 'masuk' ? '+' : '-'} ${formatRp(a.nominal)}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {showKasModal && (
          <div className="mp-mobile-overlay-center fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-3" onClick={() => setShowKasModal(null)}>
            <form onSubmit={handleSaveArus} onClick={(e) => e.stopPropagation()} className="w-full max-w-md bg-white dark:bg-[#121D18] rounded-2xl p-5 space-y-3 border">
              <h3 className="font-extrabold text-base">{showKasModal === 'pengeluaran' ? 'Catat Kas Keluar (8 SNP)' : 'Catat Pemasukan Manual'}</h3>
              {showKasModal === 'pengeluaran' && (
                <div>
                  <label className="text-xs font-bold block mb-1">Kategori 8 SNP</label>
                  <select value={kasForm.snpKode} onChange={(e) => setKasForm({ ...kasForm, snpKode: e.target.value })} className="w-full min-h-[42px] px-3 rounded-xl border border-gray-200 dark:border-[#273B31] bg-white dark:bg-[#0F1914] text-xs">
                    {snpCategories.map((c) => <option key={c.kode} value={c.kode}>{c.kode} — {c.nama}</option>)}
                  </select>
                </div>
              )}
              <div>
                <label className="text-xs font-bold block mb-1">Akun Kas Bendahara</label>
                <select value={kasForm.akunKas} onChange={(e) => setKasForm({ ...kasForm, akunKas: e.target.value })} className="w-full min-h-[42px] px-3 rounded-xl border border-gray-200 dark:border-[#273B31] bg-white dark:bg-[#0F1914] text-xs">
                  <option value="kas_bendahara_tunai">Kas Tunai Bendahara</option>
                  <option value="bank_komite">Rekening Bank Komite</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-bold block mb-1">Nominal (Rp)</label>
                <input type="number" min={1} required value={kasForm.nominal} onChange={(e) => setKasForm({ ...kasForm, nominal: e.target.value })} className="w-full min-h-[42px] px-3 rounded-xl border text-sm" />
              </div>
              <div>
                <label className="text-xs font-bold block mb-1">Uraian</label>
                <input type="text" required value={kasForm.keterangan} onChange={(e) => setKasForm({ ...kasForm, keterangan: e.target.value })} className="w-full min-h-[42px] px-3 rounded-xl border text-xs" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowKasModal(null)} className="px-4 py-2 rounded-xl border text-xs font-bold">Batal</button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">Simpan</button>
              </div>
            </form>
          </div>
        )}
      </div>
    );
  }

  // --- VIEW: LAPORAN & BKU ---
  if (mode === 'laporan') {
    const handleDownloadBkuExcel = async () => {
      try {
        const lp = new URLSearchParams();
        if (lapAyFilter) lp.set('academicYearId', lapAyFilter);
        if (lapStartDate) lp.set('startDate', lapStartDate);
        if (lapEndDate) lp.set('endDate', lapEndDate);
        const lqs = lp.toString() ? `?${lp.toString()}` : '';
        const resp = await fetch(`${API_BASE_URL}/komite/laporan/export-bku${lqs}`, {
          credentials: 'include',
        });
        if (!resp.ok) {
          let errMsg = 'Gagal mengunduh file Excel BKU';
          try {
            const errJson = await resp.json();
            errMsg = errJson?.error || errJson?.message || errMsg;
          } catch {}
          throw new Error(errMsg);
        }
        const blob = await resp.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `BKU_Komite_MandaApp${lapStartDate ? `_${lapStartDate}` : ''}.xlsx`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        toast.success('File Excel BKU berhasil diunduh.');
      } catch (e: any) {
        toast.error(e.message || 'Gagal mengekspor Excel BKU');
      }
    };

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap justify-between items-center gap-3 print:hidden">
          <div>
            <h2 className="text-lg font-extrabold">{access.hasGlobalScope ? 'Laporan Keuangan & BKU' : 'Rekap Setoran Wali Kelas'}</h2>
            <p className="text-xs text-gray-500">
              {access.hasGlobalScope
                ? 'Format standar BKU Kemenag/Komite dengan kode 8 SNP & rekonsiliasi wali kelas.'
                : 'Ringkasan penerimaan dan penyetoran dana komite pada kelas binaan Anda.'}
            </p>
          </div>
          <div className="flex gap-2">
            <button onClick={() => window.print()} className="min-h-[40px] px-3.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5"><Printer size={14} /> {access.hasGlobalScope ? 'Cetak BKU' : 'Cetak Rekap'}</button>
            {access.canExport && (
              <button type="button" onClick={handleDownloadBkuExcel} className="min-h-[40px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5">
                <Download size={14} /> Download Excel BKU
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 print:hidden">
          <select value={lapAyFilter} onChange={(e) => setLapAyFilter(e.target.value)} className="min-h-[40px] px-3 rounded-xl border border-gray-200 dark:border-[#273B31] bg-white dark:bg-[#0F1914] text-xs font-semibold">
            <option value="">Semua Tahun Pelajaran</option>
            {academicYears.map((y) => <option key={y.id} value={y.id}>TP {y.tahunAjaran}</option>)}
          </select>
          <input type="date" value={lapStartDate} onChange={(e) => setLapStartDate(e.target.value)} className="min-h-[40px] px-3 rounded-xl border border-gray-200 dark:border-[#273B31] bg-white dark:bg-[#0F1914] text-xs" aria-label="Tanggal Awal Laporan" />
          <input type="date" value={lapEndDate} onChange={(e) => setLapEndDate(e.target.value)} className="min-h-[40px] px-3 rounded-xl border border-gray-200 dark:border-[#273B31] bg-white dark:bg-[#0F1914] text-xs" aria-label="Tanggal Akhir Laporan" />
        </div>

        {access.hasGlobalScope && (
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-gray-100 dark:bg-[#182921] print:hidden">
            {(['BKU', 'WALI', 'SNP'] as const).map((t) => (
              <button key={t} onClick={() => setLapTab(t)} className={`min-h-[40px] rounded-xl text-xs font-bold ${lapTab === t ? 'bg-white text-emerald-700 shadow-sm' : 'text-gray-600'}`}>
                {t === 'BKU' ? 'Buku Kas Umum' : t === 'WALI' ? 'Rekap Wali Kelas' : 'Pengeluaran 8 SNP'}
              </button>
            ))}
          </div>
        )}

        <div className="rounded-2xl p-4 bg-white dark:bg-[#121D18] border border-gray-200 dark:border-[#273B31] overflow-x-auto">
          {lapTab === 'BKU' && (
            <table className="w-full text-xs text-left min-w-[700px]">
              <thead className="bg-gray-50 dark:bg-[#182921] text-gray-500 uppercase">
                <tr>
                  <th className="py-2 px-3">Tanggal</th>
                  <th className="py-2 px-3">No. Bukti</th>
                  <th className="py-2 px-3">Uraian &amp; SNP</th>
                  <th className="py-2 px-3 text-right">Debit (Masuk)</th>
                  <th className="py-2 px-3 text-right">Kredit (Keluar)</th>
                  <th className="py-2 px-3 text-right">Saldo Berjalan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-[#273B31]">
                {(reports?.bku || []).map((r: any) => (
                  <tr key={r.id}>
                    <td className="py-2 px-3">{formatDateTime(r.tanggalMutasi)}</td>
                    <td className="py-2 px-3 font-mono font-bold">{r.nomorJurnal}</td>
                    <td className="py-2 px-3">{r.keterangan} {r.snpKode && <span className="ml-1 text-[10px] font-bold text-red-600">[{r.snpKode}]</span>}</td>
                    <td className="py-2 px-3 text-right tabular-nums text-emerald-600">{r.debit ? formatRp(r.debit) : '-'}</td>
                    <td className="py-2 px-3 text-right tabular-nums text-red-600">{r.kredit ? formatRp(r.kredit) : '-'}</td>
                    <td className="py-2 px-3 text-right tabular-nums font-bold">{formatRp(r.saldoBerjalan)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {lapTab === 'WALI' && (
            <table className="w-full text-xs text-left min-w-[600px]">
              <thead className="bg-gray-50 dark:bg-[#182921] text-gray-500 uppercase">
                <tr><th className="py-2 px-3">Wali Kelas</th><th className="py-2 px-3 text-right">Total Diterima</th><th className="py-2 px-3 text-right">Sudah Disetor</th><th className="py-2 px-3 text-right">Menunggu Konfirmasi</th><th className="py-2 px-3 text-right">Belum Disetor</th></tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-[#273B31]">
                {(reports?.rekapWali || []).map((w: any) => (
                  <tr key={w.waliId}>
                    <td className="py-2 px-3 font-bold">{w.waliName}</td>
                    <td className="py-2 px-3 text-right tabular-nums">{formatRp(w.totalDiterima)}</td>
                    <td className="py-2 px-3 text-right tabular-nums text-emerald-600">{formatRp(w.sudahDisetor)}</td>
                    <td className="py-2 px-3 text-right tabular-nums text-sky-600">{formatRp(w.menungguKonfirmasi)}</td>
                    <td className="py-2 px-3 text-right tabular-nums text-amber-700 font-bold">{formatRp(w.belumDisetor)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {lapTab === 'SNP' && (
            <table className="w-full text-xs text-left min-w-[460px]">
              <thead className="bg-gray-50 text-gray-500 uppercase">
                <tr><th className="py-2 px-3">Kode</th><th className="py-2 px-3">Standar Nasional Pendidikan</th><th className="py-2 px-3 text-right">Transaksi</th><th className="py-2 px-3 text-right">Total Realisasi</th></tr>
              </thead>
              <tbody className="divide-y">
                {(reports?.snpRekap || []).map((s: any) => (
                  <tr key={s.kode}>
                    <td className="py-2 px-3 font-mono font-bold">{s.kode}</td>
                    <td className="py-2 px-3">{s.nama}</td>
                    <td className="py-2 px-3 text-right tabular-nums">{s.jumlahTransaksi}</td>
                    <td className="py-2 px-3 text-right tabular-nums font-bold">{formatRp(s.totalRealisasi)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    );
  }

  // --- VIEW: PENGATURAN KOMITE & PENUNJUKAN PETUGAS ---
  const cfg = settingsData?.pengaturan || {};
  const handleToggleAdminModul = async () => {
    try {
      await apiClient('/komite/pengaturan', { method: 'PUT', data: { modulAktif: !cfg.modulAktif } });
      toast.success(`Modul Komite ${!cfg.modulAktif ? 'DIAKTIFKAN' : 'DINONAKTIFKAN'}.`);
      loadData();
      onRefreshParentShell();
    } catch (e: any) { toast.error(e.message || 'Gagal'); }
  };

  const handleAssignPetugas = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingPetugasId) {
        await apiClient(`/komite/petugas/${editingPetugasId}`, { method: 'PUT', data: petugasForm });
        toast.success('Data petugas Komite berhasil diperbarui.');
        setEditingPetugasId(null);
        setEditingPetugasName('');
      } else {
        if (!petugasForm.userId) return;
        await apiClient('/komite/petugas', { method: 'POST', data: petugasForm });
        toast.success('Otorisasi petugas Komite disimpan.');
      }
      setPetugasForm({
        userId: '',
        jabatanKomite: 'kasir_komite',
        canKasir: true,
        canManageTagihan: false,
        canDiscount: false,
        canVerifyOnline: true,
        canConfirmSetoran: false,
        canArusKas: false,
        canKoreksi: false,
        canLaporan: true,
        canPengaturan: false,
        isActive: true,
      });
      loadData();
      onRefreshParentShell();
    } catch (e: any) { toast.error(e.message || 'Gagal menyimpan petugas'); }
  };

  const handleEditPetugas = (p: any) => {
    setEditingPetugasId(p.id);
    setEditingPetugasName(p.userName || '');
    setPetugasForm({
      userId: p.userId,
      jabatanKomite: p.jabatanKomite,
      canKasir: Boolean(p.canKasir),
      canManageTagihan: Boolean(p.canManageTagihan),
      canDiscount: Boolean(p.canDiscount),
      canVerifyOnline: Boolean(p.canVerifyOnline),
      canConfirmSetoran: Boolean(p.canConfirmSetoran),
      canArusKas: Boolean(p.canArusKas),
      canKoreksi: Boolean(p.canKoreksi),
      canLaporan: p.canLaporan !== false,
      canPengaturan: Boolean(p.canPengaturan),
      isActive: Boolean(p.isActive),
    });
  };

  const handleDeletePetugas = async (p: any) => {
    if (!window.confirm(`Hapus penugasan Komite untuk ${p.userName}?`)) return;
    try {
      await apiClient(`/komite/petugas/${p.id}`, { method: 'DELETE' });
      toast.success(`Penugasan ${p.userName} dihapus.`);
      if (editingPetugasId === p.id) {
        setEditingPetugasId(null);
        setEditingPetugasName('');
      }
      loadData();
      onRefreshParentShell();
    } catch (e: any) { toast.error(e.message || 'Gagal menghapus petugas'); }
  };

  const handleAddRek = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingRekId) {
        await apiClient(`/komite/rekening/${editingRekId}`, { method: 'PUT', data: rekForm });
        toast.success('Rekening bank berhasil diperbarui.');
        setEditingRekId(null);
      } else {
        await apiClient('/komite/rekening', { method: 'POST', data: rekForm });
        toast.success('Rekening baru ditambahkan.');
      }
      setRekForm({ namaBank: '', nomorRekening: '', atasNama: 'KOMITE MAN 2 LOMBOK TIMUR', cabang: 'Selong' });
      loadData();
      onRefreshParentShell();
    } catch (e: any) { toast.error(e.message || 'Gagal menyimpan rekening'); }
  };

  const handleDeleteRek = async (id: string, namaBank: string) => {
    if (!window.confirm(`Hapus rekening ${namaBank}?`)) return;
    try {
      await apiClient(`/komite/rekening/${id}`, { method: 'DELETE' });
      toast.success('Rekening dihapus.');
      if (editingRekId === id) setEditingRekId(null);
      loadData();
      onRefreshParentShell();
    } catch (e: any) { toast.error(e.message || 'Gagal menghapus rekening'); }
  };

  const handleQrisUpload = async (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    try {
      const res = await apiClient<{ url: string }>('/komite/upload', { method: 'POST', data: fd });
      setQrisForm((f) => ({ ...f, imageUrl: res.url }));
      toast.success('Gambar QRIS diunggah.');
    } catch (e: any) { toast.error(e.message || 'Gagal unggah QRIS'); }
  };

  const handleAddQris = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingQrisId) {
        await apiClient(`/komite/qris/${editingQrisId}`, { method: 'PUT', data: qrisForm });
        toast.success('Konfigurasi QRIS diperbarui.');
        setEditingQrisId(null);
      } else {
        await apiClient('/komite/qris', { method: 'POST', data: qrisForm });
        toast.success('QRIS Komite tersimpan.');
      }
      setQrisForm({ labelQris: 'QRIS Utama Komite', merchantName: 'KOMITE MAN 2 LOMBOK TIMUR', nmid: '', imageUrl: '' });
      loadData();
      onRefreshParentShell();
    } catch (e: any) { toast.error(e.message || 'Gagal menyimpan QRIS'); }
  };

  const handleDeleteQris = async (id: string, label: string) => {
    if (!window.confirm(`Hapus konfigurasi QRIS "${label}"?`)) return;
    try {
      await apiClient(`/komite/qris/${id}`, { method: 'DELETE' });
      toast.success('QRIS dihapus.');
      if (editingQrisId === id) setEditingQrisId(null);
      loadData();
      onRefreshParentShell();
    } catch (e: any) { toast.error(e.message || 'Gagal menghapus QRIS'); }
  };

  const handleSaveGeneralSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient('/komite/pengaturan', { method: 'PUT', data: genForm });
      toast.success('Pengaturan umum Komite disimpan.');
      loadData();
    } catch (e: any) { toast.error(e.message || 'Gagal menyimpan pengaturan'); }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h2 className="text-lg font-extrabold">Pengaturan Komite &amp; Petugas Berwenang</h2>
          <p className="text-xs text-gray-500">
            {access.isAdmin
              ? 'Kelola kanal pembayaran (Rekening Bank & QRIS Portal Ortu), pengaturan umum, dan petugas berwenang Komite.'
              : 'Kelola pengaturan umum dan penunjukan petugas Komite tanpa membuat role sistem baru.'}
          </p>
        </div>
        {access.canToggleModul && (
          <button onClick={handleToggleAdminModul} className={`min-h-[40px] px-4 rounded-xl text-xs font-extrabold ${cfg.modulAktif ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'}`}>
            Status Modul Admin: {cfg.modulAktif ? 'AKTIF' : 'NONAKTIF'}
          </button>
        )}
      </div>

      <div className={`grid grid-cols-1 ${access.isAdmin ? 'lg:grid-cols-2' : ''} gap-4`}>
        {/* Lingkar Oranye: Rekening Bank Komite & Pengaturan QRIS — HANYA MUNCUL & BERFUNGSI DI DASHBOARD ADMIN */}
        {access.isAdmin && (
          <div className="rounded-2xl p-4 bg-white dark:bg-[#121D18] border border-gray-200 dark:border-[#273B31] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <strong className="text-sm block">Rekening Bank Komite (Tampil di Portal Ortu)</strong>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">Khusus Admin</span>
            </div>

            {(settingsData?.rekening || []).length === 0 ? (
              <p className="text-xs text-gray-400 italic">Belum ada rekening bank aktif. Tambahkan melalui form di bawah.</p>
            ) : (
              <div className="space-y-1.5">
                {(settingsData?.rekening || []).map((r: any) => (
                  <div key={r.id} className="flex justify-between items-center gap-2 p-2.5 rounded-xl border dark:border-[#273B31] text-xs">
                    <div className="min-w-0">
                      <b>{r.namaBank}</b> &bull; <span className="font-mono">{r.nomorRekening}</span>
                      <div className="text-[11px] text-gray-500 truncate">a.n. {r.atasNama} {r.cabang ? `(${r.cabang})` : ''}</div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => apiClient(`/komite/rekening/${r.id}/toggle`, { method: 'PUT' }).then(() => { loadData(); onRefreshParentShell(); })}
                        className={`px-2 py-1 rounded-lg font-bold ${r.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-100 text-gray-500'}`}
                      >
                        {r.isActive ? 'Aktif' : 'Nonaktif'}
                      </button>
                      <button
                        type="button"
                        onClick={() => { setEditingRekId(r.id); setRekForm({ namaBank: r.namaBank, nomorRekening: r.nomorRekening, atasNama: r.atasNama, cabang: r.cabang || '' }); }}
                        className="p-1.5 rounded-lg border hover:bg-gray-50 text-gray-600"
                        title="Edit Rekening"
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteRek(r.id, r.namaBank)}
                        className="p-1.5 rounded-lg border border-red-200 hover:bg-red-50 text-red-600"
                        title="Hapus Rekening"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handleAddRek} className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t text-xs">
              <input placeholder="Nama Bank (misal BSI / BRI)" value={rekForm.namaBank} onChange={(e) => setRekForm({ ...rekForm, namaBank: e.target.value })} className="min-h-[38px] px-3 rounded-xl border dark:bg-[#0A0A0A] dark:border-[#273B31]" required />
              <input placeholder="No. Rekening" value={rekForm.nomorRekening} onChange={(e) => setRekForm({ ...rekForm, nomorRekening: e.target.value })} className="min-h-[38px] px-3 rounded-xl border dark:bg-[#0A0A0A] dark:border-[#273B31]" required />
              <input placeholder="Atas Nama Rekening" value={rekForm.atasNama} onChange={(e) => setRekForm({ ...rekForm, atasNama: e.target.value })} className="min-h-[38px] px-3 rounded-xl border dark:bg-[#0A0A0A] dark:border-[#273B31]" required />
              <input placeholder="Cabang (Opsional)" value={rekForm.cabang} onChange={(e) => setRekForm({ ...rekForm, cabang: e.target.value })} className="min-h-[38px] px-3 rounded-xl border dark:bg-[#0A0A0A] dark:border-[#273B31]" />
              <div className="sm:col-span-2 flex gap-2">
                <button type="submit" className="flex-1 min-h-[38px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold">
                  {editingRekId ? 'Simpan Perubahan Rekening' : '+ Tambah Rekening Komite'}
                </button>
                {editingRekId && (
                  <button type="button" onClick={() => { setEditingRekId(null); setRekForm({ namaBank: '', nomorRekening: '', atasNama: 'KOMITE MAN 2 LOMBOK TIMUR', cabang: 'Selong' }); }} className="px-3 min-h-[38px] rounded-xl border font-bold">
                    Batal
                  </button>
                )}
              </div>
            </form>

            <hr className="my-2 dark:border-[#273B31]" />
            <div className="flex items-center justify-between gap-2">
              <strong className="text-sm block">Pengaturan QRIS (Tampil di Portal Ortu)</strong>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">Khusus Admin</span>
            </div>

            {(settingsData?.qris || []).length === 0 ? (
              <p className="text-xs text-gray-400 italic">Belum ada gambar/konfigurasi QRIS tersimpan.</p>
            ) : (
              <div className="space-y-1.5">
                {(settingsData?.qris || []).map((q: any) => (
                  <div key={q.id} className="flex justify-between items-center gap-2 p-2.5 rounded-xl border dark:border-[#273B31] text-xs">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {q.imageUrl && (
                        <img src={resolveKomiteMediaUrl(q.imageUrl) || ''} alt={q.labelQris} className="w-10 h-10 rounded-lg object-cover border shrink-0 bg-white" />
                      )}
                      <div className="min-w-0">
                        <b className="truncate block">{q.labelQris}</b>
                        <div className="text-[11px] text-gray-500 truncate">{q.merchantName} {q.nmid ? `• NMID ${q.nmid}` : ''}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => apiClient(`/komite/qris/${q.id}/toggle`, { method: 'PUT' }).then(() => loadData())}
                        className={`px-2 py-1 rounded-lg font-bold ${q.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-100 text-gray-500'}`}
                      >
                        {q.isActive ? 'Aktif' : 'Nonaktif'}
                      </button>
                      <button
                        type="button"
                        onClick={() => { setEditingQrisId(q.id); setQrisForm({ labelQris: q.labelQris, merchantName: q.merchantName, nmid: q.nmid || '', imageUrl: q.imageUrl || '' }); }}
                        className="p-1.5 rounded-lg border hover:bg-gray-50 text-gray-600"
                        title="Edit QRIS"
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteQris(q.id, q.labelQris)}
                        className="p-1.5 rounded-lg border border-red-200 hover:bg-red-50 text-red-600"
                        title="Hapus QRIS"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handleAddQris} className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 text-xs">
              <input placeholder="Label QRIS (misal QRIS BSI)" value={qrisForm.labelQris} onChange={(e) => setQrisForm({ ...qrisForm, labelQris: e.target.value })} className="min-h-[38px] px-3 rounded-xl border dark:bg-[#0A0A0A] dark:border-[#273B31]" required />
              <input placeholder="Nama Merchant" value={qrisForm.merchantName} onChange={(e) => setQrisForm({ ...qrisForm, merchantName: e.target.value })} className="min-h-[38px] px-3 rounded-xl border dark:bg-[#0A0A0A] dark:border-[#273B31]" required />
              <input placeholder="NMID (Opsional)" value={qrisForm.nmid} onChange={(e) => setQrisForm({ ...qrisForm, nmid: e.target.value })} className="min-h-[38px] px-3 rounded-xl border dark:bg-[#0A0A0A] dark:border-[#273B31] sm:col-span-2" />
              <label className="min-h-[40px] px-3 rounded-xl border border-dashed flex items-center justify-between gap-2 cursor-pointer sm:col-span-2">
                <span className="flex items-center gap-2">
                  <Upload size={14} /> <span>{qrisForm.imageUrl ? 'Gambar QRIS siap (klik untuk ganti)' : 'Unggah Gambar QRIS (.png/.jpg)'}</span>
                </span>
                {qrisForm.imageUrl && <img src={resolveKomiteMediaUrl(qrisForm.imageUrl) || ''} alt="Preview" className="w-7 h-7 rounded object-cover border" />}
                <input type="file" className="hidden" accept=".jpg,.jpeg,.png,.webp" onChange={(e) => e.target.files?.[0] && handleQrisUpload(e.target.files[0])} />
              </label>
              <div className="sm:col-span-2 flex gap-2">
                <button type="submit" className="flex-1 min-h-[38px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold">
                  {editingQrisId ? 'Simpan Perubahan QRIS' : '+ Simpan Konfigurasi QRIS'}
                </button>
                {editingQrisId && (
                  <button type="button" onClick={() => { setEditingQrisId(null); setQrisForm({ labelQris: 'QRIS Utama Komite', merchantName: 'KOMITE MAN 2 LOMBOK TIMUR', nmid: '', imageUrl: '' }); }} className="px-3 min-h-[38px] rounded-xl border font-bold">
                    Batal
                  </button>
                )}
              </div>
            </form>
          </div>
        )}

        {/* Lingkar Merah: Penunjukan Petugas Komite + Edit / Hapus */}
        <div className="rounded-2xl p-4 bg-white dark:bg-[#121D18] border border-gray-200 dark:border-[#273B31] space-y-3">
          <strong className="text-sm block">Penunjukan Petugas Komite (User Eksisting)</strong>
          <div className="space-y-1.5">
            {(settingsData?.petugas || []).map((p: any) => (
              <div key={p.id} className="p-2.5 rounded-xl border dark:border-[#273B31] text-xs flex flex-wrap justify-between items-center gap-2">
                <div className="min-w-0">
                  <b>{p.userName}</b> <span className="text-gray-500">({p.userRole})</span>
                  <div className="text-[11px] text-emerald-700 font-semibold">
                    {p.jabatanKomite}
                    {p.canConfirmSetoran ? ' • Konfirmasi Setoran' : ''}
                    {p.canDiscount ? ' • Diskon Resmi' : ''}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${p.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-100 text-gray-600'}`}>
                    {p.isActive ? 'Aktif' : 'Nonaktif'}
                  </span>
                  {access.canAssignPetugas && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleEditPetugas(p)}
                        className="px-2 py-1 rounded-lg border hover:bg-gray-50 text-gray-700 font-bold inline-flex items-center gap-1"
                        title="Edit Penugasan"
                      >
                        <Pencil size={12} /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePetugas(p)}
                        className="px-2 py-1 rounded-lg border border-red-200 hover:bg-red-50 text-red-600 font-bold inline-flex items-center gap-1"
                        title="Hapus Penugasan"
                      >
                        <Trash2 size={12} /> Hapus
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>

          {access.canAssignPetugas && (
            <form onSubmit={handleAssignPetugas} className="space-y-2 pt-2 border-t text-xs">
              {editingPetugasId ? (
                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-bold flex items-center justify-between">
                  <span>Mode Edit Petugas: {editingPetugasName}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingPetugasId(null);
                      setEditingPetugasName('');
                      setPetugasForm((f) => ({ ...f, userId: '', isActive: true }));
                    }}
                    className="text-xs underline"
                  >
                    Batal
                  </button>
                </div>
              ) : (
                <select value={petugasForm.userId} onChange={(e) => setPetugasForm({ ...petugasForm, userId: e.target.value })} className="w-full min-h-[40px] px-3 rounded-xl border dark:bg-[#0A0A0A] dark:border-[#273B31]" required>
                  <option value="">-- Pilih Pegawai / Staf MandaApp --</option>
                  {staffUsers.map((u) => <option key={u.id} value={u.id}>{u.name} ({u.role})</option>)}
                </select>
              )}

              <select
                value={petugasForm.jabatanKomite}
                onChange={(e) => {
                  const j = e.target.value as any;
                  const isBend = j === 'bendahara_komite';
                  setPetugasForm((f) => ({
                    ...f,
                    jabatanKomite: j,
                    canManageTagihan: isBend,
                    canKasir: j !== 'pengawas_komite',
                    canDiscount: isBend,
                    canVerifyOnline: j !== 'pengawas_komite',
                    canConfirmSetoran: isBend,
                    canArusKas: isBend,
                    canKoreksi: isBend,
                    canLaporan: true,
                    canPengaturan: isBend,
                  }));
                }}
                className="w-full min-h-[40px] px-3 rounded-xl border bg-white dark:bg-[#0A0A0A] dark:border-[#273B31]"
              >
                <option value="bendahara_komite">Bendahara Komite (Penuh + Diskon + Konfirmasi + SNP)</option>
                <option value="kasir_komite">Kasir / Penerima (Kasir &amp; Verifikasi Online, Tanpa Diskon)</option>
                <option value="pengawas_komite">Pengawas Komite (Monitoring Read-Only)</option>
              </select>

              <div className="grid grid-cols-2 gap-1.5 p-2.5 rounded-xl bg-gray-50 dark:bg-white/[0.02] border border-gray-200 dark:border-[#273B31] text-[11px]">
                {[
                  { key: 'canConfirmSetoran' as const, label: 'Konfirmasi Setoran Wali' },
                  { key: 'canVerifyOnline' as const, label: 'Verifikasi Portal Ortu' },
                  { key: 'canKasir' as const, label: 'Kasir Daftar Ulang' },
                  { key: 'canManageTagihan' as const, label: 'Kelola Tagihan & Tarif' },
                  { key: 'canArusKas' as const, label: 'Catat Arus Kas & SNP' },
                  { key: 'canKoreksi' as const, label: 'Koreksi Transaksi' },
                  { key: 'canLaporan' as const, label: 'Laporan, BKU & Ekspor' },
                  { key: 'canPengaturan' as const, label: 'Pengaturan Komite' },
                ].map((item) => (
                  <label key={item.key} className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(petugasForm[item.key])}
                      onChange={(e) => setPetugasForm((f) => ({ ...f, [item.key]: e.target.checked }))}
                    />
                    <span>{item.label}</span>
                  </label>
                ))}
                <label className="col-span-2 flex items-center gap-1.5 cursor-pointer pt-1 border-t border-gray-200 dark:border-[#273B31]">
                  <input
                    type="checkbox"
                    disabled={petugasForm.jabatanKomite !== 'bendahara_komite'}
                    checked={petugasForm.jabatanKomite === 'bendahara_komite' && Boolean(petugasForm.canDiscount)}
                    onChange={(e) => setPetugasForm((f) => ({ ...f, canDiscount: e.target.checked }))}
                  />
                  <span className={petugasForm.jabatanKomite !== 'bendahara_komite' ? 'text-gray-400' : ''}>
                    Berikan Diskon Tagihan (Khusus Bendahara / Kepala Madrasah)
                  </span>
                </label>
              </div>

              {editingPetugasId && (
                <label className="flex items-center gap-2 p-2 rounded-xl border cursor-pointer">
                  <input type="checkbox" checked={petugasForm.isActive} onChange={(e) => setPetugasForm((f) => ({ ...f, isActive: e.target.checked }))} />
                  <span className="font-semibold">Status Petugas Aktif</span>
                </label>
              )}

              <button type="submit" className="w-full min-h-[40px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold">
                {editingPetugasId ? 'Simpan Perubahan Petugas' : 'Simpan Penugasan Petugas Komite'}
              </button>
            </form>
          )}

          {access.isAdmin && (
            <>
              <hr className="my-2 dark:border-[#273B31]" />
              <strong className="text-sm block">Pengaturan Operasional &amp; Notifikasi Komite</strong>
              <form onSubmit={handleSaveGeneralSettings} className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <div>
                  <label className="text-[11px] font-bold text-gray-500">Prefix Kuitansi</label>
                  <input value={genForm.prefixKuitansi} onChange={(e) => setGenForm({ ...genForm, prefixKuitansi: e.target.value })} className="w-full min-h-[38px] px-3 rounded-xl border dark:bg-[#0A0A0A] dark:border-[#273B31]" />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-gray-500">No. WA Konfirmasi Komite</label>
                  <input placeholder="08..." value={genForm.waKonfirmasi} onChange={(e) => setGenForm({ ...genForm, waKonfirmasi: e.target.value })} className="w-full min-h-[38px] px-3 rounded-xl border dark:bg-[#0A0A0A] dark:border-[#273B31]" />
                </div>
                <label className="flex items-center gap-2 p-2 rounded-xl border cursor-pointer">
                  <input type="checkbox" checked={genForm.waNotifOtomatis} onChange={(e) => setGenForm({ ...genForm, waNotifOtomatis: e.target.checked })} /> Notif WA Otomatis
                </label>
                <label className="flex items-center gap-2 p-2 rounded-xl border cursor-pointer">
                  <input type="checkbox" checked={genForm.kontanPortalAktif} onChange={(e) => setGenForm({ ...genForm, kontanPortalAktif: e.target.checked })} /> Izinkan Janji Bayar Kontan Ortu
                </label>
                <button type="submit" className="sm:col-span-2 min-h-[38px] rounded-xl bg-slate-800 text-white font-bold">Simpan Pengaturan Umum</button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
