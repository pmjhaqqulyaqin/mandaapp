import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { CheckCircle2, ExternalLink, Printer, Search, Upload, XCircle } from 'lucide-react';
import { apiClient } from '../../../lib/api';
import {
  formatDateTime,
  formatRp,
  KomiteAccessProfile,
  newIdempotencyKey,
  resolveKomiteMediaUrl,
  STATUS_BADGE_MAP,
} from '../types';

interface Props {
  mode: 'kasir' | 'wali_form' | 'wali_riwayat' | 'wali_setor';
  access: KomiteAccessProfile;
  students: any[];
  preselectedStudentId: string;
  onOpenReceipt: (txId: string) => void;
  onRefreshParentShell: () => void;
}

export const KomiteKasirWaliView: React.FC<Props> = ({
  mode,
  access,
  students,
  preselectedStudentId,
  onOpenReceipt,
  onRefreshParentShell,
}) => {
  // Kasir state
  const [searchQ, setSearchQ] = useState('');
  const [kasirStudentId, setKasirStudentId] = useState(preselectedStudentId || students[0]?.id || '');
  const [kasirDetail, setKasirDetail] = useState<any>(null);
  const [allocMap, setAllocMap] = useState<Record<string, { nominal: string; diskon: string }>>({});
  const [metode, setMetode] = useState<'tunai' | 'qris' | 'transfer'>('tunai');
  const [channels, setChannels] = useState<{ rekening: any[]; qris: any[] }>({ rekening: [], qris: [] });
  const [kasirRekeningId, setKasirRekeningId] = useState('');
  const [kasirQrisId, setKasirQrisId] = useState('');
  const [alasanDiskon, setAlasanDiskon] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Wali state
  const [waliSearchQ, setWaliSearchQ] = useState('');
  const [waliStuId, setWaliStuId] = useState(preselectedStudentId || students[0]?.id || '');
  const [waliDetail, setWaliDetail] = useState<any>(null);
  const [waliBillId, setWaliBillId] = useState('');
  const [waliNominal, setWaliNominal] = useState('');
  const [waliCatatan, setWaliCatatan] = useState('');
  const [waliWorkspace, setWaliWorkspace] = useState<any>(null);
  const [waliScopeFilter, setWaliScopeFilter] = useState<'MINE' | 'ALL'>('MINE');
  const [setorFilterStatus, setSetorFilterStatus] = useState<'ALL' | 'menunggu_konfirmasi' | 'diterima' | 'ditolak'>('ALL');
  const [setorSearch, setSetorSearch] = useState('');
  const [rejectBatch, setRejectBatch] = useState<any | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [selectedSetorIds, setSelectedSetorIds] = useState<string[]>([]);
  const [metodeSetor, setMetodeSetor] = useState<'tunai' | 'transfer'>('tunai');
  const [buktiSetorUrl, setBuktiSetorUrl] = useState('');
  const [catatanWali, setCatatanWali] = useState('');

  useEffect(() => {
    if (preselectedStudentId) {
      setKasirStudentId(preselectedStudentId);
      setWaliStuId(preselectedStudentId);
    }
  }, [preselectedStudentId]);

  const loadStudentOpenBills = useCallback(async (sid: string, setter: (v: any) => void) => {
    if (!sid) return;
    try {
      const res = await apiClient(`/komite/students/${sid}`);
      setter(res);
    } catch {
      setter(null);
    }
  }, []);

  const loadWaliWorkspace = useCallback(async (scopeOverride?: 'MINE' | 'ALL') => {
    try {
      const effectiveScope = scopeOverride || waliScopeFilter;
      const qs = (access.hasGlobalScope || access.canConfirmSetoran) && effectiveScope === 'ALL' ? '?waliId=ALL' : '';
      const ws = await apiClient<any>(`/komite/wali/workspace${qs}`);
      setWaliWorkspace(ws);
      // STRICT: Hanya auto-centang nota milik user yang sedang login (myTransactions), tidak pernah lintas Wali Kelas!
      const mine = ws.myTransactions || ws.transactions || [];
      const pending = mine
        .filter((t: any) => t.statusPembayaran === 'sah' && t.custodyStatus === 'di_wali_kelas')
        .map((t: any) => t.id);
      setSelectedSetorIds(pending);
    } catch (e: any) {
      toast.error(e.message || 'Gagal memuat workspace penyetoran Wali Kelas');
      setWaliWorkspace(null);
    }
  }, [access.hasGlobalScope, access.canConfirmSetoran, waliScopeFilter]);

  useEffect(() => {
    if (mode === 'kasir') {
      apiClient<{ rekening: any[]; qris: any[] }>('/komite/channels')
        .then((ch) => {
          setChannels({ rekening: ch?.rekening || [], qris: ch?.qris || [] });
          if (ch?.rekening?.length) setKasirRekeningId((prev) => prev || ch.rekening[0].id);
          if (ch?.qris?.length) setKasirQrisId((prev) => prev || ch.qris[0].id);
        })
        .catch(() => {});
    }
  }, [mode]);

  useEffect(() => {
    if (mode === 'kasir' && kasirStudentId) {
      loadStudentOpenBills(kasirStudentId, setKasirDetail);
    } else if (mode === 'wali_form') {
      if (waliStuId) loadStudentOpenBills(waliStuId, setWaliDetail);
      loadWaliWorkspace();
    } else if (mode === 'wali_riwayat' || mode === 'wali_setor') {
      loadWaliWorkspace();
    }
  }, [mode, kasirStudentId, waliStuId, loadStudentOpenBills, loadWaliWorkspace]);

  const handleUploadSetorBukti = async (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    try {
      const res = await apiClient<{ url: string }>('/komite/upload', { method: 'POST', data: fd });
      setBuktiSetorUrl(res.url);
      toast.success('Bukti setor berhasil diunggah.');
    } catch (e: any) {
      toast.error(e.message || 'Gagal mengunggah bukti setor');
    }
  };

  if (mode === 'kasir') {
    if (!access.canKasir) {
      return <div className="p-4 rounded-2xl bg-red-50 text-red-700 text-sm">Akses Kasir hanya untuk petugas kasir / bendahara yang ditunjuk.</div>;
    }

    const q = searchQ.trim().toLowerCase();
    const filteredStudents = students.filter(
      (s) => !q || (s.fullName || '').toLowerCase().includes(q) || (s.nis || '').includes(q) || (s.nisn || '').includes(q) || (s.className || '').toLowerCase().includes(q)
    );
    const openBills = (kasirDetail?.bills || []).filter((b: any) => b.sisaTagihan > 0 && b.status !== 'nonaktif_mutasi');

    const totalNominal = openBills.reduce((s: number, b: any) => s + (Number(allocMap[b.id]?.nominal) || 0), 0);
    const totalDiskon = openBills.reduce((s: number, b: any) => s + (Number(allocMap[b.id]?.diskon) || 0), 0);

    const handleKasirSubmit = async () => {
      const allocations = openBills
        .map((b: any) => ({
          tagihanId: b.id,
          nominalBayar: Math.round(Number(allocMap[b.id]?.nominal) || 0),
          nominalDiskon: Math.round(Number(allocMap[b.id]?.diskon) || 0),
        }))
        .filter((a: any) => a.nominalBayar > 0 || a.nominalDiskon > 0);

      if (!allocations.length) {
        toast.error('Masukkan minimal satu nominal pembayaran.');
        return;
      }
      setSubmitting(true);
      try {
        const res = await apiClient<any>('/komite/kasir/pay', {
          method: 'POST',
          data: {
            studentId: kasirStudentId,
            idempotencyKey: newIdempotencyKey(),
            metodePembayaran: metode,
            rekeningId: metode === 'transfer' ? (kasirRekeningId || null) : null,
            qrisId: metode === 'qris' ? (kasirQrisId || null) : null,
            alasanDiskon: totalDiskon > 0 ? alasanDiskon : null,
            allocations,
          },
        });
        toast.success(`Transaksi ${res.transaction.nomorTransaksi} berhasil disimpan & kuitansi diterbitkan.`);
        setAllocMap({});
        setAlasanDiskon('');
        loadStudentOpenBills(kasirStudentId, setKasirDetail);
        onRefreshParentShell();
        onOpenReceipt(res.transaction.id);
      } catch (e: any) {
        toast.error(e.message || 'Gagal menyimpan transaksi kasir');
      } finally {
        setSubmitting(false);
      }
    };

    return (
      <div className="space-y-4">
        <div>
          <h2 className="text-lg font-extrabold text-gray-900 dark:text-white">Kasir Daftar Ulang, DSPT &amp; SPP</h2>
          <p className="text-xs text-gray-500">
            Item pembayaran terklasifikasi jelas. SPP wajib dibayar berurutan dari tunggakan terlama; diskon khusus Bendahara / Kepala Madrasah.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 rounded-2xl p-4 bg-white dark:bg-[#121D18] border border-gray-200 dark:border-[#273B31] shadow-sm space-y-3">
            <div className="relative">
              <Search size={15} className="absolute left-3 top-3.5 text-gray-400" />
              <input
                type="search"
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder="Cari siswa berdasarkan nama, NIS, NISN, atau kelas..."
                className="w-full min-h-[44px] pl-9 pr-3 rounded-xl border border-gray-200 dark:border-[#273B31] bg-transparent text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {filteredStudents.slice(0, 6).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => {
                    setKasirStudentId(st.id);
                    setAllocMap({});
                  }}
                  className={`text-left p-2.5 rounded-xl border text-xs transition-all ${
                    st.id === kasirStudentId
                      ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-900 dark:text-emerald-200'
                      : 'border-gray-200 dark:border-[#273B31]'
                  }`}
                >
                  <div className="font-bold truncate">{st.fullName}</div>
                  <div className="text-[11px] text-gray-500">
                    {st.className || '-'} &bull; NIS {st.nis || st.nisn}
                  </div>
                </button>
              ))}
            </div>

            <div className="pt-2 space-y-2.5">
              <strong className="text-xs uppercase tracking-wide text-gray-500 block">
                Tagihan Terbuka — {kasirDetail?.student?.fullName || '...'}
              </strong>
              {openBills.length === 0 ? (
                <div className="p-4 rounded-xl bg-emerald-50 text-emerald-800 text-xs font-semibold">
                  Semua tagihan siswa ini sudah lunas atau nonaktif.
                </div>
              ) : (
                openBills.map((b: any) => {
                  const openSppList = openBills.filter((x: any) => x.kategori === 'SPP');
                  const sppIndex = b.kategori === 'SPP' ? openSppList.findIndex((x: any) => x.id === b.id) : -1;
                  const cur = allocMap[b.id] || { nominal: '', diskon: '' };
                  const afterSisa = Math.max(0, b.sisaTagihan - (Number(cur.nominal) || 0) - (Number(cur.diskon) || 0));
                  return (
                    <div key={b.id} className="p-3 rounded-xl border border-gray-200 dark:border-[#273B31] bg-gray-50/70 dark:bg-white/[0.02] space-y-2">
                      <div className="flex flex-wrap justify-between gap-2 text-xs">
                        <div>
                          <span className="px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 text-[10px] font-bold mr-1.5">{b.kategori}</span>
                          {sppIndex >= 0 && (
                            <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold mr-1.5 ${sppIndex === 0 ? 'bg-amber-100 text-amber-800' : 'bg-gray-100 text-gray-600'}`}>
                              FIFO #{sppIndex + 1}
                            </span>
                          )}
                          <b>{b.labelTagihan}</b>
                        </div>
                        <div className="tabular-nums">
                          Sisa: <b className="text-red-600">{formatRp(b.sisaTagihan)}</b> &rarr;{' '}
                          <b className="text-emerald-600">{formatRp(afterSisa)}</b>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div>
                          <label className="text-[11px] text-gray-500 font-semibold block mb-1">Nominal Bayar (Rp)</label>
                          <div className="flex gap-1.5">
                            <input
                              type="number"
                              min={0}
                              max={b.sisaTagihan}
                              value={cur.nominal}
                              onChange={(e) => setAllocMap((m) => ({ ...m, [b.id]: { ...cur, nominal: e.target.value } }))}
                              placeholder="0"
                              className="w-full min-h-[40px] px-3 rounded-lg border border-gray-200 dark:border-[#273B31] bg-white dark:bg-[#121D18] text-sm"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setAllocMap((m) => ({
                                  ...m,
                                  [b.id]: { ...cur, nominal: String(Math.max(0, b.sisaTagihan - (Number(cur.diskon) || 0))) },
                                }))
                              }
                              className="px-3 rounded-lg border border-gray-200 dark:border-[#273B31] text-xs font-bold shrink-0"
                            >
                              Lunas
                            </button>
                          </div>
                        </div>
                        <div>
                          <label className="text-[11px] text-gray-500 font-semibold block mb-1">
                            Diskon {access.canDiscount ? '(Wewenang Bendahara/Kamad)' : '(Terkunci)'}
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={b.sisaTagihan}
                            disabled={!access.canDiscount}
                            value={cur.diskon}
                            onChange={(e) => setAllocMap((m) => ({ ...m, [b.id]: { ...cur, diskon: e.target.value } }))}
                            placeholder="0"
                            className="w-full min-h-[40px] px-3 rounded-lg border border-gray-200 dark:border-[#273B31] bg-white dark:bg-[#121D18] text-sm disabled:opacity-50"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="lg:col-span-5 rounded-2xl p-4 bg-white dark:bg-[#121D18] border border-gray-200 dark:border-[#273B31] shadow-sm space-y-3 h-fit">
            <strong className="text-sm block">Ringkasan Transaksi Kasir</strong>
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-gray-500">Uang Diterima Kasir</span>
                <b className="tabular-nums text-emerald-600 text-sm">{formatRp(totalNominal)}</b>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Potongan / Diskon Resmi</span>
                <b className="tabular-nums text-amber-600">{formatRp(totalDiskon)}</b>
              </div>
            </div>

              <div>
                <label className="text-xs font-bold text-gray-500 block mb-1">Metode Penerimaan</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['tunai', 'qris', 'transfer'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMetode(m)}
                      className={`min-h-[40px] rounded-xl border text-xs font-bold uppercase ${
                        metode === m ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-800 dark:text-emerald-200' : 'border-gray-200 dark:border-[#273B31]'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              {metode === 'transfer' && (
                <div>
                  <label className="text-xs font-bold text-gray-500 block mb-1">Rekening Tujuan Komite</label>
                  <select
                    value={kasirRekeningId}
                    onChange={(e) => setKasirRekeningId(e.target.value)}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-gray-200 dark:border-[#273B31] bg-white dark:bg-[#0F1914] text-xs"
                  >
                    <option value="">-- Pilih Rekening (Opsional) --</option>
                    {channels.rekening.map((r: any) => (
                      <option key={r.id} value={r.id}>{r.namaBank} • {r.nomorRekening} ({r.atasNama})</option>
                    ))}
                  </select>
                </div>
              )}

              {metode === 'qris' && (
                <div>
                  <label className="text-xs font-bold text-gray-500 block mb-1">Kanal QRIS Komite</label>
                  <select
                    value={kasirQrisId}
                    onChange={(e) => setKasirQrisId(e.target.value)}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-gray-200 dark:border-[#273B31] bg-white dark:bg-[#0F1914] text-xs"
                  >
                    <option value="">-- Pilih QRIS (Opsional) --</option>
                    {channels.qris.map((q: any) => (
                      <option key={q.id} value={q.id}>{q.labelQris} ({q.merchantName})</option>
                    ))}
                  </select>
                </div>
              )}

            {totalDiskon > 0 && (
              <div>
                <label className="text-xs font-bold text-gray-500 block mb-1">Alasan Diskon (Masuk Audit Log)</label>
                <input
                  type="text"
                  value={alasanDiskon}
                  onChange={(e) => setAlasanDiskon(e.target.value)}
                  placeholder="Misal: Keringanan yatim / SK Madrasah"
                  className="w-full min-h-[40px] px-3 rounded-xl border border-gray-200 dark:border-[#273B31] text-xs"
                />
              </div>
            )}

            <button
              type="button"
              disabled={submitting || totalNominal <= 0}
              onClick={handleKasirSubmit}
              className="w-full min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-extrabold"
            >
              {submitting ? 'Memproses...' : 'Simpan Transaksi & Terbitkan Kuitansi'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ─── WALI KELAS: FORM, RIWAYAT, DAN PENYETORAN ────────────────────────
  const waliStudentsAll = access.hasGlobalScope
    ? students
    : students.filter((s) => s.classId && access.ownedClassIds.includes(s.classId));
  const wq = waliSearchQ.trim().toLowerCase();
  const waliStudents = wq
    ? waliStudentsAll.filter(
        (s) =>
          (s.fullName || '').toLowerCase().includes(wq) ||
          (s.nis || '').toLowerCase().includes(wq) ||
          (s.nisn || '').toLowerCase().includes(wq) ||
          (s.className || '').toLowerCase().includes(wq)
      )
    : waliStudentsAll;

  if (mode === 'wali_form') {
    const openWaliBills = (waliDetail?.bills || []).filter((b: any) => b.sisaTagihan > 0 && b.status !== 'nonaktif_mutasi');
    const chosenBill = openWaliBills.find((b: any) => b.id === waliBillId) || openWaliBills[0];
    const openSppWali = openWaliBills.filter((b: any) => b.kategori === 'SPP');
    const sppWarn =
      chosenBill?.kategori === 'SPP' && openSppWali.length > 0 && openSppWali[0].id !== chosenBill.id
        ? openSppWali[0].labelTagihan
        : null;

    const handleWaliPay = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!chosenBill) return;
      const nom = Math.round(Number(waliNominal) || 0);
      if (nom <= 0 || nom > chosenBill.sisaTagihan) {
        toast.error(`Nominal wajib antara Rp1 s.d. ${formatRp(chosenBill.sisaTagihan)}`);
        return;
      }
      setSubmitting(true);
      try {
        const res = await apiClient<any>('/komite/wali/pay', {
          method: 'POST',
          data: {
            studentId: waliStuId,
            idempotencyKey: newIdempotencyKey(),
            catatan: waliCatatan,
            allocations: [{ tagihanId: chosenBill.id, nominalBayar: nom }],
          },
        });
        toast.success(`Pembayaran siswa ${res.transaction.nomorTransaksi} langsung diakui SAH & masuk kas Belum Disetor.`);
        setWaliNominal('');
        setWaliCatatan('');
        loadStudentOpenBills(waliStuId, setWaliDetail);
        loadWaliWorkspace();
        onRefreshParentShell();
        onOpenReceipt(res.transaction.id);
      } catch (err: any) {
        toast.error(err.message || 'Gagal mencatat pembayaran wali kelas');
      } finally {
        setSubmitting(false);
      }
    };

    return (
      <div className="space-y-4">
        <div>
          <h2 className="text-lg font-extrabold">Form Pembayaran Melalui Wali Kelas</h2>
          <p className="text-xs text-gray-500">Pembayaran langsung mengurangi tunggakan siswa saat ini juga, sementara uang dicatat dalam penguasaan Wali Kelas hingga disetor ke Bendahara.</p>
        </div>

        <form onSubmit={handleWaliPay} className="rounded-2xl p-4 bg-white dark:bg-[#121D18] border border-gray-200 dark:border-[#273B31] shadow-sm space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="font-bold block mb-1">1. Siswa di Kelas Binaan</label>
              <div className="space-y-1.5">
                <div className="relative">
                  <Search size={14} className="absolute left-3 top-3 text-gray-400" />
                  <input
                    type="search"
                    value={waliSearchQ}
                    onChange={(e) => setWaliSearchQ(e.target.value)}
                    placeholder="Cari nama / NIS / kelas siswa..."
                    className="w-full min-h-[38px] pl-8 pr-3 rounded-xl border border-gray-200 dark:border-[#273B31] bg-white dark:bg-[#0F1914] text-xs"
                  />
                </div>
                <select
                  value={waliStuId}
                  onChange={(e) => {
                    setWaliStuId(e.target.value);
                    setWaliBillId('');
                  }}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-gray-200 dark:border-[#273B31] bg-white dark:bg-[#0F1914] text-sm"
                >
                  {waliStudents.map((s) => (
                    <option key={s.id} value={s.id}>{s.fullName} ({s.className})</option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="font-bold block mb-1">2. Pilih Jenis Tagihan</label>
              <select
                value={chosenBill?.id || ''}
                onChange={(e) => setWaliBillId(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-gray-200 dark:border-[#273B31] bg-white dark:bg-[#0F1914] text-sm"
              >
                {openWaliBills.length === 0 ? (
                  <option value="">Semua tagihan siswa sudah lunas</option>
                ) : (
                  openWaliBills.map((b: any) => (
                    <option key={b.id} value={b.id}>
                      [{b.kategori}] {b.labelTagihan} — Sisa {formatRp(b.sisaTagihan)}
                    </option>
                  ))
                )}
              </select>
              {sppWarn && (
                <div className="mt-1.5 text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1">
                  Perhatian FIFO SPP: Lunasi tunggakan terlama terlebih dahulu ({sppWarn}).
                </div>
              )}
            </div>
            <div>
              <label className="font-bold block mb-1">3. Nominal Diterima (Bertahap/Penuh)</label>
              <div className="flex gap-1.5">
                <input
                  type="number"
                  min={1}
                  max={chosenBill?.sisaTagihan || 0}
                  value={waliNominal}
                  onChange={(e) => setWaliNominal(e.target.value)}
                  placeholder="Contoh: 300000"
                  className="w-full min-h-[44px] px-3 rounded-xl border border-gray-200 dark:border-[#273B31] text-sm"
                  required
                />
                {chosenBill && (
                  <button
                    type="button"
                    onClick={() => setWaliNominal(String(chosenBill.sisaTagihan))}
                    className="px-3 rounded-xl border text-xs font-bold shrink-0"
                  >
                    Penuh
                  </button>
                )}
              </div>
            </div>
            <div>
              <label className="font-bold block mb-1">4. Catatan (Opsional)</label>
              <input
                type="text"
                value={waliCatatan}
                onChange={(e) => setWaliCatatan(e.target.value)}
                placeholder="Diterima tunai dari siswa"
                className="w-full min-h-[44px] px-3 rounded-xl border border-gray-200 dark:border-[#273B31] text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || !chosenBill}
            className="min-h-[44px] px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-extrabold"
          >
            {submitting ? 'Menyimpan...' : 'Catat Penerimaan Sah & Cetak Bukti'}
          </button>
        </form>
      </div>
    );
  }

  if (mode === 'wali_riwayat') {
    const sum = waliWorkspace?.summary || {};
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold">Riwayat Penerimaan Wali Kelas</h2>
          {(access.hasGlobalScope || access.canConfirmSetoran) && (
            <div className="inline-flex rounded-xl bg-gray-100 dark:bg-[#182921] p-1 text-xs font-bold">
              <button
                type="button"
                onClick={() => {
                  setWaliScopeFilter('MINE');
                  loadWaliWorkspace('MINE');
                }}
                className={`px-3 py-1.5 rounded-lg ${waliScopeFilter === 'MINE' ? 'bg-white dark:bg-[#121D18] text-emerald-700 shadow-sm' : 'text-gray-500'}`}
              >
                Penerimaan Saya
              </button>
              <button
                type="button"
                onClick={() => {
                  setWaliScopeFilter('ALL');
                  loadWaliWorkspace('ALL');
                }}
                className={`px-3 py-1.5 rounded-lg ${waliScopeFilter === 'ALL' ? 'bg-white dark:bg-[#121D18] text-emerald-700 shadow-sm' : 'text-gray-500'}`}
              >
                Semua Wali Kelas
              </button>
            </div>
          )}
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-2xl bg-white dark:bg-[#121D18] border border-gray-200 dark:border-[#273B31]">
            <span className="text-xs text-gray-500">Total Diterima</span>
            <div className="text-lg font-extrabold tabular-nums">{formatRp(sum.totalDiterima)}</div>
          </div>
          <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/40">
            <span className="text-xs text-amber-800 dark:text-amber-300">Belum Disetor</span>
            <div className="text-lg font-extrabold tabular-nums text-amber-700 dark:text-amber-400">{formatRp(sum.belumDisetor)}</div>
          </div>
          <div className="p-3.5 rounded-2xl bg-sky-50 dark:bg-sky-900/20 border border-sky-200 dark:border-sky-800/40">
            <span className="text-xs text-sky-800 dark:text-sky-300">Menunggu Konfirmasi</span>
            <div className="text-lg font-extrabold tabular-nums text-sky-700 dark:text-sky-400">{formatRp(sum.menungguKonfirmasi)}</div>
          </div>
          <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800/40">
            <span className="text-xs text-emerald-800 dark:text-emerald-300">Sudah Disetor</span>
            <div className="text-lg font-extrabold tabular-nums text-emerald-700 dark:text-emerald-400">{formatRp(sum.sudahDisetor)}</div>
          </div>
        </div>

        <div className="rounded-2xl p-4 bg-white dark:bg-[#121D18] border border-gray-200 dark:border-[#273B31] overflow-x-auto">
          <table className="w-full text-xs text-left min-w-[680px]">
            <thead className="bg-gray-50 dark:bg-[#182921] text-gray-500 uppercase">
              <tr>
                <th className="py-2 px-3">No. Transaksi</th>
                <th className="py-2 px-3">Tanggal</th>
                <th className="py-2 px-3">Siswa</th>
                {waliScopeFilter === 'ALL' && <th className="py-2 px-3">Wali Kelas</th>}
                <th className="py-2 px-3 text-right">Nominal</th>
                <th className="py-2 px-3">Status Siswa</th>
                <th className="py-2 px-3">Status Setor</th>
                <th className="py-2 px-3">Bukti</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-[#273B31]">
              {(waliWorkspace?.transactions || []).length === 0 ? (
                <tr>
                  <td colSpan={waliScopeFilter === 'ALL' ? 8 : 7} className="py-6 text-center text-gray-400">
                    Belum ada riwayat penerimaan melalui Wali Kelas.
                  </td>
                </tr>
              ) : (
                (waliWorkspace?.transactions || []).map((t: any) => (
                  <tr key={t.id}>
                    <td className="py-2 px-3 font-mono font-bold">{t.nomorTransaksi}</td>
                    <td className="py-2 px-3">{formatDateTime(t.tanggalTransaksi)}</td>
                    <td className="py-2 px-3"><b>{t.studentName}</b> ({t.className})</td>
                    {waliScopeFilter === 'ALL' && <td className="py-2 px-3">{t.waliKelasNama || '-'}</td>}
                    <td className="py-2 px-3 text-right tabular-nums font-bold">{formatRp(t.totalBayar)}</td>
                    <td className="py-2 px-3"><span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${STATUS_BADGE_MAP[t.statusPembayaran]?.cls}`}>{STATUS_BADGE_MAP[t.statusPembayaran]?.label}</span></td>
                    <td className="py-2 px-3"><span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${STATUS_BADGE_MAP[t.custodyStatus]?.cls}`}>{STATUS_BADGE_MAP[t.custodyStatus]?.label}</span></td>
                    <td className="py-2 px-3">
                      {t.statusPembayaran === 'sah' ? (
                        <button onClick={() => onOpenReceipt(t.id)} className="text-emerald-700 font-bold inline-flex items-center gap-1"><Printer size={13} /> Cetak</button>
                      ) : (
                        <span className="text-gray-400">Nonaktif</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // WALI SETORAN — Strict: pengajuan hanya dari myTransactions (milik user aktif);
  // Antrean konfirmasi di bawah menampilkan seluruh setoran bila Bendahara / Pengawas Global.
  const myWaliTxs = waliWorkspace?.myTransactions || waliWorkspace?.transactions || [];
  const eligibleTx = myWaliTxs.filter((t: any) => t.statusPembayaran === 'sah' && t.custodyStatus === 'di_wali_kelas');
  const selectedNominal = eligibleTx.filter((t: any) => selectedSetorIds.includes(t.id)).reduce((s: number, t: any) => s + t.totalBayar, 0);

  const allSetoranBatches: any[] = waliWorkspace?.setoran || [];
  const pendingCount = allSetoranBatches.filter((b) => b.status === 'menunggu_konfirmasi').length;
  const sq = setorSearch.trim().toLowerCase();
  const filteredBatches = allSetoranBatches.filter((b) => {
    if (setorFilterStatus !== 'ALL' && b.status !== setorFilterStatus) return false;
    if (sq) {
      const hit =
        (b.kodeSetoran || '').toLowerCase().includes(sq) ||
        (b.waliKelasNama || '').toLowerCase().includes(sq) ||
        (b.items || []).some((it: any) => (it.studentName || '').toLowerCase().includes(sq));
      if (!hit) return false;
    }
    return true;
  });

  const handleSubmitSetor = async () => {
    if (!selectedSetorIds.length) {
      toast.error('Pilih minimal 1 transaksi Belum Disetor.');
      return;
    }
    setSubmitting(true);
    try {
      const batch = await apiClient<any>('/komite/wali/setoran', {
        method: 'POST',
        data: { transaksiIds: selectedSetorIds, metodeSetor, buktiSetorUrl: buktiSetorUrl || null, catatanWali },
      });
      toast.success(`Batch setoran ${batch.kodeSetoran} diajukan ke Bendahara.`);
      setBuktiSetorUrl('');
      setCatatanWali('');
      loadWaliWorkspace();
      onRefreshParentShell();
    } catch (e: any) {
      toast.error(e.message || 'Gagal mengajukan setoran');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmSetoran = async (id: string, approve: boolean, reasonText?: string) => {
    const trimmed = (reasonText || '').trim();
    if (!approve && !trimmed) {
      toast.error('Alasan penolakan setoran wajib diisi.');
      return;
    }
    setSubmitting(true);
    try {
      await apiClient(`/komite/wali/setoran/${id}/confirm`, {
        method: 'POST',
        data: { approve, catatanBendahara: approve ? 'Diterima sesuai rincian transaksi.' : trimmed },
      });
      toast.success(approve ? 'Setoran dikonfirmasi! Kas berpindah ke Bendahara tanpa pendapatan ganda.' : 'Setoran ditolak & dikembalikan ke status Belum Disetor.');
      setRejectBatch(null);
      setRejectReason('');
      loadWaliWorkspace();
      onRefreshParentShell();
    } catch (e: any) {
      toast.error(e.message || 'Gagal memproses setoran');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-extrabold">Penyetoran Wali Kelas &rarr; Bendahara</h2>
        <p className="text-xs text-gray-500">Hanya memindahkan penguasaan uang ke Bendahara — tidak pernah menambah pemasukan ganda.</p>
      </div>

      {access.canWaliSetor && (
        <div className="rounded-2xl p-4 bg-white dark:bg-[#121D18] border border-gray-200 dark:border-[#273B31] shadow-sm space-y-3">
          <div className="flex justify-between items-center">
            <strong className="text-sm">Ajukan Penyetoran Uang ({eligibleTx.length} Nota Belum Disetor)</strong>
            <button type="button" onClick={() => setSelectedSetorIds(eligibleTx.map((t: any) => t.id))} className="text-xs font-bold text-emerald-700">
              Pilih Semua
            </button>
          </div>

          {eligibleTx.length === 0 ? (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 text-emerald-800 dark:text-emerald-200 text-xs font-semibold">
              Seluruh penerimaan Anda sudah diajukan atau disetorkan.
            </div>
          ) : (
            <>
              <div className="space-y-1.5 max-h-60 overflow-y-auto">
                {eligibleTx.map((t: any) => (
                  <label key={t.id} className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-gray-200 dark:border-[#273B31] text-xs cursor-pointer">
                    <div className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={selectedSetorIds.includes(t.id)}
                        onChange={(e) =>
                          setSelectedSetorIds((prev) => (e.target.checked ? [...prev, t.id] : prev.filter((x) => x !== t.id)))
                        }
                        className="w-4 h-4 accent-emerald-600"
                      />
                      <span><b>{t.studentName}</b> &bull; {t.nomorTransaksi}</span>
                    </div>
                    <strong className="tabular-nums">{formatRp(t.totalBayar)}</strong>
                  </label>
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-2">
                <div>
                  <label className="font-bold block mb-1">Metode Penyerahan</label>
                  <select value={metodeSetor} onChange={(e) => setMetodeSetor(e.target.value as any)} className="w-full min-h-[42px] px-3 rounded-xl border border-gray-200 dark:border-[#273B31] bg-white dark:bg-[#0F1914]">
                    <option value="tunai">Tunai ke Bendahara</option>
                    <option value="transfer">Transfer Rekening Komite</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold block mb-1">Unggah Bukti Setor (Opsional)</label>
                  <label className="min-h-[42px] px-3 rounded-xl border border-dashed border-gray-300 flex items-center gap-2 cursor-pointer">
                    <Upload size={14} /> <span className="truncate">{buktiSetorUrl ? 'Terunggah' : 'Pilih foto/PDF'}</span>
                    <input type="file" className="hidden" accept=".jpg,.jpeg,.png,.webp,.pdf" onChange={(e) => e.target.files?.[0] && handleUploadSetorBukti(e.target.files[0])} />
                  </label>
                </div>
                <div>
                  <label className="font-bold block mb-1">Total Siap Disetor</label>
                  <div className="min-h-[42px] px-3 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800/40 flex items-center font-extrabold text-sm text-emerald-800 dark:text-emerald-200 tabular-nums">
                    {formatRp(selectedNominal)}
                  </div>
                </div>
              </div>
              <div className="text-xs">
                <input
                  type="text"
                  value={catatanWali}
                  onChange={(e) => setCatatanWali(e.target.value)}
                  placeholder="Catatan penyetoran untuk Bendahara (opsional)..."
                  className="w-full min-h-[40px] px-3 rounded-xl border border-gray-200 dark:border-[#273B31] bg-white dark:bg-[#0F1914]"
                />
              </div>
              <button
                type="button"
                disabled={submitting || selectedNominal <= 0}
                onClick={handleSubmitSetor}
                className="min-h-[42px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-extrabold"
              >
                Ajukan Setoran ({selectedSetorIds.length} Transaksi)
              </button>
            </>
          )}
        </div>
      )}

      <div className="rounded-2xl p-4 bg-white dark:bg-[#121D18] border border-gray-200 dark:border-[#273B31] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <strong className="text-sm block">Riwayat &amp; Antrean Konfirmasi Setoran Wali Kelas</strong>
            <span className="text-[11px] text-gray-500">
              {access.canConfirmSetoran
                ? 'Menampilkan seluruh pengajuan setoran Wali Kelas. Periksa rincian siswa & bukti sebelum Terima.'
                : access.hasGlobalScope
                  ? 'Mode monitoring seluruh pengajuan setoran Wali Kelas (read-only).'
                  : 'Riwayat pengajuan setoran kelas Anda ke Bendahara Komite.'}
            </span>
          </div>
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
        </div>

        <div className="flex flex-wrap gap-1.5">
          {[
            { k: 'ALL' as const, lbl: `Semua (${allSetoranBatches.length})` },
            { k: 'menunggu_konfirmasi' as const, lbl: `Menunggu Konfirmasi (${pendingCount})` },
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

        {filteredBatches.length === 0 ? (
          <div className="p-6 rounded-xl bg-gray-50 dark:bg-white/[0.02] text-center text-xs text-gray-500">
            Belum ada data pengajuan setoran pada filter ini.
          </div>
        ) : (
          <>
            {/* Mobile Card List (Menghindari terpotong horizontal di HP) */}
            <div className="space-y-2.5 md:hidden">
              {filteredBatches.map((b: any) => {
                const proofUrl = resolveKomiteMediaUrl(b.buktiSetorUrl);
                const items: any[] = b.items || [];
                return (
                  <div key={b.id} className="p-3.5 rounded-2xl border border-gray-200 dark:border-[#273B31] bg-gray-50/70 dark:bg-white/[0.02] space-y-2 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-mono font-extrabold text-gray-900 dark:text-white">{b.kodeSetoran}</div>
                        <div className="font-bold text-gray-700 dark:text-gray-200 mt-0.5">{b.waliKelasNama || '-'}</div>
                        <div className="text-[11px] text-gray-500">{formatDateTime(b.tanggalSetor)} &bull; {b.metodeSetor}</div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-base font-black text-emerald-700 dark:text-emerald-400 tabular-nums">{formatRp(b.totalNominal)}</div>
                        <span className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${STATUS_BADGE_MAP[b.status]?.cls}`}>
                          {STATUS_BADGE_MAP[b.status]?.label}
                        </span>
                      </div>
                    </div>

                    {items.length > 0 && (
                      <div className="p-2 rounded-xl bg-white dark:bg-[#121D18] border border-gray-100 dark:border-[#273B31] space-y-1">
                        <div className="text-[10px] font-bold uppercase text-gray-400">Rincian {items.length} Nota Siswa:</div>
                        {items.map((it: any, idx: number) => (
                          <div key={idx} className="flex justify-between gap-2 text-[11px]">
                            <span className="truncate">{it.studentName || '-'} <span className="text-gray-400">({it.nomorTransaksi})</span></span>
                            <b className="tabular-nums shrink-0">{formatRp(it.nominal)}</b>
                          </div>
                        ))}
                      </div>
                    )}

                    {(b.catatanWali || b.catatanBendahara || proofUrl) && (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <div className="text-gray-500 space-y-0.5">
                          {b.catatanWali && <div>Catatan Wali: <i>{b.catatanWali}</i></div>}
                          {b.catatanBendahara && <div>Bendahara: <b>{b.catatanBendahara}</b></div>}
                        </div>
                        {proofUrl && (
                          <a href={proofUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-blue-600 font-bold hover:underline">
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
                          onClick={() => handleConfirmSetoran(b.id, true)}
                          className="flex-1 min-h-[40px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold inline-flex items-center justify-center gap-1.5"
                        >
                          <CheckCircle2 size={14} /> Terima Setoran
                        </button>
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => { setRejectBatch(b); setRejectReason('Selisih hitung / bukti tidak cocok'); }}
                          className="min-h-[40px] px-4 rounded-xl bg-red-100 hover:bg-red-200 text-red-700 font-extrabold inline-flex items-center justify-center gap-1"
                        >
                          <XCircle size={14} /> Tolak
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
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
                  {filteredBatches.map((b: any) => {
                    const proofUrl = resolveKomiteMediaUrl(b.buktiSetorUrl);
                    const items: any[] = b.items || [];
                    return (
                      <tr key={b.id} className="align-top">
                        <td className="py-2.5 px-3">
                          <div className="font-mono font-bold">{b.kodeSetoran}</div>
                          {proofUrl && (
                            <a href={proofUrl} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 hover:underline">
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
                                  &bull; {it.studentName || '-'} ({it.nomorTransaksi}): <b>{formatRp(it.nominal)}</b>
                                </div>
                              ))}
                            </div>
                          )}
                          {b.catatanWali && <div className="text-[11px] italic text-gray-400 mt-0.5">"{b.catatanWali}"</div>}
                        </td>
                        <td className="py-2.5 px-3">{formatDateTime(b.tanggalSetor)} &bull; <span className="uppercase">{b.metodeSetor}</span></td>
                        <td className="py-2.5 px-3 text-right tabular-nums font-bold">{formatRp(b.totalNominal)}</td>
                        <td className="py-2.5 px-3"><span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${STATUS_BADGE_MAP[b.status]?.cls}`}>{STATUS_BADGE_MAP[b.status]?.label}</span></td>
                        <td className="py-2.5 px-3">
                          {access.canConfirmSetoran && b.status === 'menunggu_konfirmasi' ? (
                            <div className="flex gap-1.5">
                              <button type="button" disabled={submitting} onClick={() => handleConfirmSetoran(b.id, true)} className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1"><CheckCircle2 size={12} /> Terima</button>
                              <button type="button" disabled={submitting} onClick={() => { setRejectBatch(b); setRejectReason('Selisih hitung / bukti tidak cocok'); }} className="px-2.5 py-1.5 rounded-lg bg-red-100 hover:bg-red-200 text-red-700 font-bold inline-flex items-center gap-1"><XCircle size={12} /> Tolak</button>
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
          </>
        )}
      </div>

      {rejectBatch && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-3" onClick={() => setRejectBatch(null)}>
          <div className="w-full max-w-md bg-white dark:bg-[#121D18] rounded-2xl p-5 border border-gray-200 dark:border-[#273B31] space-y-3" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-extrabold text-base text-red-700">Tolak Setoran {rejectBatch.kodeSetoran}</h3>
            <p className="text-xs text-gray-500">
              Setoran dari <b>{rejectBatch.waliKelasNama}</b> sebesar <b>{formatRp(rejectBatch.totalNominal)}</b> akan dikembalikan ke status <i>Belum Disetor</i>.
            </p>
            <div>
              <label className="text-xs font-bold block mb-1">Alasan Penolakan / Koreksi (Wajib)</label>
              <textarea
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Misal: Selisih uang tunai Rp50.000 / Bukti transfer buram"
                className="w-full p-3 rounded-xl border border-gray-200 dark:border-[#273B31] bg-white dark:bg-[#0F1914] text-xs"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRejectBatch(null)} className="min-h-[40px] px-4 rounded-xl border text-xs font-bold">Batal</button>
              <button
                type="button"
                disabled={submitting || !rejectReason.trim()}
                onClick={() => handleConfirmSetoran(rejectBatch.id, false, rejectReason)}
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
