import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { CheckCircle2, Clock, CreditCard, Lock, Printer, QrCode, Upload, Wallet } from 'lucide-react';
import { apiClient } from '../../lib/api';
import { KomiteKuitansiModal } from '../komite/components/KomiteKuitansiModal';
import {
  formatDateTime,
  formatRp,
  newIdempotencyKey,
  resolveKomiteMediaUrl,
  STATUS_BADGE_MAP,
} from '../komite/types';

interface Props {
  studentId: string;
  studentName: string;
}

export const KomiteParentFinanceTab: React.FC<Props> = ({ studentId, studentName }) => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [inputs, setInputs] = useState<Record<string, string>>({});
  const [metode, setMetode] = useState<'qris' | 'transfer' | 'kontan'>('qris');
  const [rekeningId, setRekeningId] = useState('');
  const [qrisId, setQrisId] = useState('');
  const [namaPengirim, setNamaPengirim] = useState('');
  const [buktiUrl, setBuktiUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [kuitansi, setKuitansi] = useState<any | null>(null);

  const loadFinance = useCallback(async () => {
    if (!studentId) return;
    setLoading(true);
    try {
      const res = await apiClient<any>(`/parent-portal/student/${studentId}/komite`);
      setData(res);
      if (res.rekening?.length) setRekeningId((prev) => prev || res.rekening[0].id);
      if (res.qris?.length) setQrisId((prev) => prev || res.qris[0].id);
      if (!res.qris?.length && res.rekening?.length) {
        setMetode((m) => (m === 'qris' ? 'transfer' : m));
      }
    } catch (e: any) {
      toast.error(e.message || 'Gagal memuat tagihan Komite anak');
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    setInputs({});
    loadFinance();
  }, [studentId, loadFinance]);

  const handleUploadProof = async (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    setUploading(true);
    try {
      const res = await apiClient<{ url: string }>(`/parent-portal/student/${studentId}/komite/upload`, {
        method: 'POST',
        data: fd,
      });
      setBuktiUrl(res.url);
      toast.success('Bukti pembayaran berhasil diunggah.');
    } catch (e: any) {
      toast.error(e.message || 'Gagal mengunggah bukti pembayaran');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmitPayment = async () => {
    const allocations = Object.entries(inputs)
      .map(([tagihanId, v]) => ({ tagihanId, nominalBayar: Math.round(Number(v) || 0) }))
      .filter((a) => a.nominalBayar > 0);

    if (!allocations.length) {
      toast.error('Pilih atau isi minimal satu tagihan yang akan dibayar.');
      return;
    }
    if (metode === 'qris' && !(data?.qris || []).length) {
      toast.error('Kanal QRIS belum tersedia. Silakan pilih metode Transfer Bank atau Kontan.');
      return;
    }
    if (metode === 'transfer' && !(data?.rekening || []).length) {
      toast.error('Rekening bank tujuan belum tersedia. Hubungi admin / kasir Komite.');
      return;
    }
    if (metode !== 'kontan' && !buktiUrl) {
      toast.error('Unggah bukti pembayaran QRIS atau transfer terlebih dahulu.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiClient<any>(`/parent-portal/student/${studentId}/komite/pay`, {
        method: 'POST',
        data: {
          idempotencyKey: newIdempotencyKey(),
          pilihanMetode: metode,
          rekeningId: metode === 'transfer' ? rekeningId : null,
          qrisId: metode === 'qris' ? qrisId : null,
          namaPengirim: namaPengirim || null,
          buktiUrl: metode !== 'kontan' ? buktiUrl : null,
          allocations,
        },
      });
      toast.success(
        metode === 'kontan'
          ? `Janji bayar kontan ${res.onlineInfo?.kontanKodeBooking || ''} tercatat! Harap selesaikan sebelum batas waktu.`
          : 'Konfirmasi pembayaran terkirim! Status menunggu verifikasi petugas Komite.'
      );
      setInputs({});
      setBuktiUrl('');
      loadFinance();
    } catch (e: any) {
      toast.error(e.message || 'Gagal mengirim pembayaran');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenReceipt = async (txId: string) => {
    try {
      const kwt = await apiClient(`/parent-portal/student/${studentId}/komite/receipt/${txId}`);
      setKuitansi(kwt);
    } catch (e: any) {
      toast.error(e.message || 'Kuitansi masih terkunci.');
    }
  };

  if (loading && !data) {
    return <div className="p-6 text-center text-xs text-gray-500">Memuat keuangan Komite {studentName}...</div>;
  }

  if (data && data.modulAktif === false) {
    return (
      <div className="p-5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
        Layanan pembayaran Komite sedang dinonaktifkan sementara oleh Madrasah.
      </div>
    );
  }

  const bills: any[] = data?.bills || [];
  const dsptOpen = bills.filter((b) => b.kategori === 'DSPT' && b.sisaTagihan > 0);
  const sppOpen = bills.filter((b) => b.kategori === 'SPP' && b.sisaTagihan > 0);
  const duOpen = bills.filter((b) => b.kategori === 'DAFTAR_ULANG' && b.sisaTagihan > 0);
  const totalDraft = Object.values(inputs).reduce((s, v) => s + (Math.round(Number(v)) || 0), 0);
  const activeQris = (data?.qris || [])[0];
  const activeRekening = data?.rekening || [];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div className="rounded-xl p-3.5 bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] shadow-sm">
          <span className="text-[11px] text-gray-500 block">Sisa DSPT</span>
          <strong className="text-base font-extrabold tabular-nums text-emerald-700">
            {formatRp(bills.filter((b) => b.kategori === 'DSPT').reduce((s, b) => s + b.sisaTagihan, 0))}
          </strong>
        </div>
        <div className="rounded-xl p-3.5 bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] shadow-sm">
          <span className="text-[11px] text-gray-500 block">Tunggakan SPP (Wajib Berurutan)</span>
          <strong className="text-base font-extrabold tabular-nums text-amber-600">
            {formatRp(bills.filter((b) => b.kategori === 'SPP').reduce((s, b) => s + b.sisaTagihan, 0))}
          </strong>
        </div>
        <div className="rounded-xl p-3.5 bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] shadow-sm">
          <span className="text-[11px] text-gray-500 block">Menunggu Verifikasi</span>
          <strong className="text-base font-extrabold tabular-nums text-sky-600">
            {formatRp(
              (data?.transactions || [])
                .filter((t: any) => ['menunggu_verifikasi', 'janji_bayar_kontan'].includes(t.statusPembayaran))
                .reduce((s: number, t: any) => s + t.totalBayar, 0)
            )}
          </strong>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 space-y-3">
          {/* DSPT (Bebas Nominal + Presets) */}
          <div className="rounded-xl p-4 bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] shadow-sm space-y-2.5">
            <h4 className="text-xs font-extrabold uppercase tracking-wide text-gray-500 flex items-center gap-1.5">
              <Wallet size={14} className="text-emerald-600" /> 1. Tagihan DSPT (Bebas Nominal / Bertahap)
            </h4>
            {dsptOpen.length === 0 ? (
              <p className="text-xs text-emerald-700 font-semibold">Tidak ada tunggakan DSPT.</p>
            ) : (
              dsptOpen.map((b) => (
                <div key={b.id} className="p-3 rounded-xl bg-gray-50 dark:bg-white/[0.02] border border-gray-100 dark:border-[#222] space-y-2">
                  <div className="flex justify-between text-xs">
                    <b>{b.labelTagihan}</b>
                    <span className="tabular-nums text-red-600 font-bold">Sisa {formatRp(b.sisaTagihan)}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[Math.round(b.sisaTagihan * 0.25), Math.round(b.sisaTagihan * 0.5), b.sisaTagihan]
                      .filter((v, idx, arr) => v > 0 && arr.indexOf(v) === idx)
                      .map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setInputs((p) => ({ ...p, [b.id]: String(preset) }))}
                          className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold ${
                            Number(inputs[b.id]) === preset ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white dark:bg-transparent'
                          }`}
                        >
                          {preset === b.sisaTagihan ? 'Lunas ' : ''}
                          {formatRp(preset)}
                        </button>
                      ))}
                  </div>
                  <input
                    type="number"
                    min={0}
                    max={b.sisaTagihan}
                    value={inputs[b.id] || ''}
                    onChange={(e) => setInputs((p) => ({ ...p, [b.id]: e.target.value }))}
                    placeholder="Atau ketik nominal cicilan DSPT (Rp)..."
                    className="w-full min-h-[42px] px-3 rounded-xl border border-gray-200 dark:border-[#222] bg-white dark:bg-[#0a0a0a] text-sm"
                  />
                </div>
              ))
            )}
          </div>

          {/* SPP (Wajib Berurutan FIFO) + Daftar Ulang */}
          <div className="rounded-xl p-4 bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] shadow-sm space-y-2.5">
            <h4 className="text-xs font-extrabold uppercase tracking-wide text-gray-500 flex items-center gap-1.5">
              <Clock size={14} className="text-amber-600" /> 2. Tunggakan SPP (Wajib Berurutan) &amp; Daftar Ulang
            </h4>
            {sppOpen.length === 0 && duOpen.length === 0 ? (
              <p className="text-xs text-emerald-700 font-semibold">SPP &amp; Daftar Ulang sudah lunas.</p>
            ) : (
              <div className="space-y-2">
                {sppOpen.map((b, idx) => {
                  // Wajib FIFO: item index ke-i hanya boleh dicentang bila seluruh index < i juga tercentang!
                  const prevAllChecked = sppOpen.slice(0, idx).every((prev) => Number(inputs[prev.id] || 0) >= prev.sisaTagihan);
                  const isChecked = Number(inputs[b.id] || 0) > 0;
                  return (
                    <label
                      key={b.id}
                      className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border text-xs ${
                        !prevAllChecked ? 'opacity-50 cursor-not-allowed bg-gray-50' : 'cursor-pointer'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          disabled={!prevAllChecked}
                          checked={isChecked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setInputs((p) => ({ ...p, [b.id]: String(b.sisaTagihan) }));
                            } else {
                              // Lepas centang item ini + bulan setelahnya agar tetap FIFO
                              const next = { ...inputs };
                              sppOpen.slice(idx).forEach((later) => delete next[later.id]);
                              setInputs(next);
                            }
                          }}
                          className="w-4 h-4 accent-emerald-600"
                        />
                        <span>
                          <b>{b.labelTagihan}</b>{' '}
                          {!prevAllChecked && <span className="text-[10px] text-amber-700">(Lunasi bulan sebelumnya dulu)</span>}
                        </span>
                      </div>
                      <strong className="tabular-nums">{formatRp(b.sisaTagihan)}</strong>
                    </label>
                  );
                })}

                {duOpen.map((b) => (
                  <label key={b.id} className="flex items-center justify-between gap-2 p-2.5 rounded-xl border text-xs cursor-pointer">
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={Number(inputs[b.id] || 0) > 0}
                        onChange={(e) =>
                          setInputs((p) => ({ ...p, [b.id]: e.target.checked ? String(b.sisaTagihan) : '' }))
                        }
                        className="w-4 h-4 accent-emerald-600"
                      />
                      <b>{b.labelTagihan}</b>
                    </div>
                    <strong className="tabular-nums">{formatRp(b.sisaTagihan)}</strong>
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Kolom Bayar & Upload Bukti */}
        <div className="lg:col-span-5 rounded-xl p-4 bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] shadow-sm space-y-3 h-fit">
          <h4 className="text-xs font-extrabold uppercase tracking-wide text-gray-500 flex items-center gap-1.5">
            <CreditCard size={14} className="text-teal-600" /> 3. Metode Pembayaran &amp; Bukti
          </h4>
          <div className="grid grid-cols-3 gap-1.5 text-xs">
            <button type="button" onClick={() => setMetode('qris')} className={`min-h-[40px] rounded-xl border font-bold ${metode === 'qris' ? 'border-emerald-600 bg-emerald-50 text-emerald-800' : ''}`}>QRIS</button>
            <button type="button" onClick={() => setMetode('transfer')} className={`min-h-[40px] rounded-xl border font-bold ${metode === 'transfer' ? 'border-emerald-600 bg-emerald-50 text-emerald-800' : ''}`}>Transfer</button>
            {data?.pengaturan?.kontanPortalAktif !== false && (
              <button type="button" onClick={() => setMetode('kontan')} className={`min-h-[40px] rounded-xl border font-bold ${metode === 'kontan' ? 'border-emerald-600 bg-emerald-50 text-emerald-800' : ''}`}>Kontan</button>
            )}
          </div>

          {metode === 'qris' && (
            activeQris ? (
              <div className="p-3 rounded-xl bg-gray-50 dark:bg-white/[0.03] border text-center space-y-1.5 text-xs">
                <div className="font-bold">{activeQris.merchantName}</div>
                {activeQris.imageUrl ? (
                  <img src={resolveKomiteMediaUrl(activeQris.imageUrl) || ''} alt="QRIS Komite" className="w-40 h-40 mx-auto object-contain rounded-lg bg-white p-1 border" />
                ) : (
                  <div className="w-24 h-24 mx-auto rounded-lg bg-white border flex items-center justify-center text-gray-400">
                    <QrCode size={48} />
                  </div>
                )}
                {activeQris.nmid && <div className="text-[11px] font-mono text-gray-500">NMID: {activeQris.nmid}</div>}
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold">
                Gambar QRIS belum diunggah oleh Admin Komite. Gunakan metode Transfer Rekening Bank atau Kontan.
              </div>
            )
          )}

          {metode === 'transfer' && (
            <div className="space-y-1.5 text-xs">
              {activeRekening.length === 0 ? (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 font-semibold">
                  Rekening bank Komite belum tersedia.
                </div>
              ) : (
                activeRekening.map((r: any) => (
                  <label key={r.id} className="flex items-start gap-2 p-2.5 rounded-xl border cursor-pointer">
                    <input type="radio" name="ortuRek" checked={rekeningId === r.id} onChange={() => setRekeningId(r.id)} className="mt-1 accent-emerald-600" />
                    <div>
                      <b>{r.namaBank}</b> &bull; <span className="font-mono font-bold">{r.nomorRekening}</span>
                      <div className="text-[11px] text-gray-500">a.n. {r.atasNama}</div>
                    </div>
                  </label>
                ))
              )}
            </div>
          )}

          {metode === 'kontan' ? (
            <div className="p-3 rounded-xl bg-sky-50 text-sky-900 text-xs">
              Metode <b>Kontan (Janji Bayar Berbatas Waktu)</b> mencatat kode janji bayar selama{' '}
              <b>{data?.pengaturan?.kontanBatasHari || 3} hari</b> untuk dibayarkan langsung ke Kasir/Wali Kelas.
            </div>
          ) : (
            <div className="space-y-2 text-xs">
              <input
                type="text"
                value={namaPengirim}
                onChange={(e) => setNamaPengirim(e.target.value)}
                placeholder="Nama pengirim di rekening / e-wallet"
                className="w-full min-h-[42px] px-3 rounded-xl border border-gray-200 dark:border-[#222]"
              />
              <label className="min-h-[44px] px-3 rounded-xl border border-dashed border-emerald-400 flex items-center gap-2 cursor-pointer text-emerald-700 font-bold">
                <Upload size={15} />
                <span className="truncate">{uploading ? 'Mengunggah...' : buktiUrl ? 'Bukti siap dikirim' : 'Unggah Bukti Transfer / QRIS'}</span>
                <input type="file" className="hidden" accept=".jpg,.jpeg,.png,.webp,.pdf" onChange={(e) => e.target.files?.[0] && handleUploadProof(e.target.files[0])} />
              </label>
            </div>
          )}

          <div className="flex justify-between items-center pt-2 border-t text-xs">
            <span className="font-bold text-gray-500">Total Pembayaran</span>
            <strong className="text-lg font-black text-emerald-700 tabular-nums">{formatRp(totalDraft)}</strong>
          </div>

          <button
            type="button"
            disabled={submitting || totalDraft <= 0}
            onClick={handleSubmitPayment}
            className="w-full min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-extrabold"
          >
            {submitting ? 'Mengirim...' : 'Kirim Konfirmasi Pembayaran'}
          </button>
        </div>
      </div>

      {/* Riwayat & Kuitansi */}
      <div className="rounded-xl p-4 bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] shadow-sm space-y-2.5">
        <h4 className="text-xs font-extrabold uppercase tracking-wide text-gray-500 flex items-center gap-1.5">
          <CheckCircle2 size={14} className="text-emerald-600" /> Status Verifikasi &amp; Kuitansi Resmi
        </h4>
        {(data?.transactions || []).length === 0 ? (
          <p className="text-xs text-gray-400 py-3 text-center">Belum ada riwayat pembayaran Komite.</p>
        ) : (
          <div className="space-y-2">
            {(data?.transactions || []).map((t: any) => {
              const st = STATUS_BADGE_MAP[t.statusPembayaran] || { label: t.statusPembayaran, cls: 'bg-gray-100' };
              return (
                <div key={t.id} className="p-3 rounded-xl border border-gray-100 dark:border-[#222] flex flex-wrap justify-between items-center gap-2 text-xs">
                  <div>
                    <div className="font-bold font-mono">{t.nomorTransaksi} <span className="font-sans font-normal text-gray-500">&bull; {String(t.metodePembayaran).toUpperCase()}</span></div>
                    <div className="text-[11px] text-gray-500">{formatDateTime(t.tanggalTransaksi)}</div>
                    {t.kontanKodeBooking && t.statusPembayaran === 'janji_bayar_kontan' && (
                      <div className="text-[11px] text-sky-700 font-semibold">Kode Booking Kontan: {t.kontanKodeBooking} (Batas: {formatDateTime(t.kontanDeadlineAt)})</div>
                    )}
                    {t.alasanPenolakan && (t.statusPembayaran === 'ditolak' || t.statusPembayaran === 'kedaluwarsa') && (
                      <div className="text-[11px] text-red-600 font-semibold">
                        {t.statusPembayaran === 'kedaluwarsa' ? 'Kedaluwarsa' : 'Ditolak'}: {t.alasanPenolakan}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2.5">
                    <div className="text-right">
                      <div className="font-extrabold tabular-nums">{formatRp(t.totalBayar)}</div>
                      <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${st.cls}`}>{st.label}</span>
                    </div>
                    {t.statusPembayaran === 'sah' && t.kuitansiUnlocked ? (
                      <button onClick={() => handleOpenReceipt(t.id)} className="min-h-[38px] px-3 rounded-xl bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1">
                        <Printer size={13} /> Kuitansi
                      </button>
                    ) : (
                      <span className="min-h-[38px] px-2.5 rounded-xl bg-gray-100 dark:bg-gray-800 text-gray-500 text-[11px] font-semibold inline-flex items-center gap-1">
                        <Lock size={12} /> Terkunci
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <KomiteKuitansiModal kuitansi={kuitansi} onClose={() => setKuitansi(null)} />
    </div>
  );
};
