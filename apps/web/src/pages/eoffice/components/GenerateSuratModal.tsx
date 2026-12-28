import React, { useState, useEffect, useMemo } from 'react';
import { apiClient } from '../../../lib/api';
import { toast } from 'sonner';
import { X, Search, Shield, FileCheck2, Sparkles } from 'lucide-react';
import {
  DERAJAT_OPTIONS,
  MANDAT_OPTIONS,
  PMA_KATEGORI_LABELS,
  SATUAN_LAMPIRAN_OPTIONS,
  SIFAT_OPTIONS,
  getDerajatMeta,
} from '../utils';

interface GenerateSuratModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (nomorLengkap: string) => void;
}

export const GenerateSuratModal = ({ isOpen, onClose, onSuccess }: GenerateSuratModalProps) => {
  const [jenisSurats, setJenisSurats] = useState<any[]>([]);
  const [kkas, setKkas] = useState<any[]>([]);
  const [kodeJabatans, setKodeJabatans] = useState<any[]>([]);
  const [settings, setSettings] = useState<any>(null);

  const [kkaSearch, setKkaSearch] = useState('');
  const [previewInfo, setPreviewInfo] = useState<{ previewNomor: string; seri: string; nextUrut: number } | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const [formData, setFormData] = useState({
    jenisSuratId: '',
    derajatKode: 'B',
    kodeSatker: 'MA.18.07',
    mandatJenis: 'langsung',
    kodeJabatanMandat: '',
    kkaKode: '',
    perihal: '',
    tujuan: '',
    sifat: 'Biasa',
    jumlahLampiran: 0,
    satuanLampiran: 'lembar',
    nomorSalinan: '',
    keteranganAkses: '',
  });

  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    Promise.all([
      apiClient<any[]>('/eoffice/jenis-surat', { method: 'GET' }),
      apiClient<any[]>('/eoffice/kka', { method: 'GET' }).catch(() => []),
      apiClient<any[]>('/eoffice/kode-jabatan', { method: 'GET' }).catch(() => []),
      apiClient<any>('/eoffice/settings', { method: 'GET' }).catch(() => null),
    ])
      .then(([jenisRes, kkaRes, kjRes, cfg]) => {
        if (!active) return;
        const jArr = (Array.isArray(jenisRes) ? jenisRes : []).filter((j) => j.aktif !== false);
        const kArr = (Array.isArray(kkaRes) ? kkaRes : []).filter((k) => k.aktif !== false);
        const kjArr = (Array.isArray(kjRes) ? kjRes : []).filter((x) => x.aktif !== false);

        setJenisSurats(jArr);
        setKkas(kArr);
        setKodeJabatans(kjArr);
        setSettings(cfg);

        const defaultKode = cfg?.kodeJabatanDefault || kjArr.find((x) => x.isDefault)?.kode || 'MA.18.07';
        const defaultMandatKj = kjArr.find((x) => x.isMandatDefault)?.kode || '';
        const defaultJenis = jArr.find((j) => (j.kodeJenis || '').toUpperCase() === 'SD') || jArr[0];

        setFormData((f) => ({
          ...f,
          jenisSuratId: defaultJenis?.id || '',
          kodeSatker: defaultKode,
          kodeJabatanMandat: defaultMandatKj,
          kkaKode: defaultJenis?.butuhKka ? (defaultJenis.kodeKkaDefault || kArr[0]?.kode || '') : '',
          derajatKode: 'B',
          mandatJenis: 'langsung',
          nomorSalinan: '',
        }));
      })
      .catch(() => toast.error('Gagal memuat konfigurasi E-Office'));

    return () => {
      active = false;
    };
  }, [isOpen]);

  const selectedJenis = useMemo(
    () => jenisSurats.find((j) => j.id === formData.jenisSuratId) || null,
    [jenisSurats, formData.jenisSuratId]
  );

  // Live server preview (non-mutating)
  useEffect(() => {
    if (!isOpen || !formData.jenisSuratId) return;
    if (selectedJenis?.butuhKka && !formData.kkaKode) {
      setPreviewInfo(null);
      return;
    }
    const timer = setTimeout(() => {
      setPreviewLoading(true);
      apiClient<any>('/eoffice/surat-keluar/preview', {
        method: 'POST',
        data: {
          jenisSuratId: formData.jenisSuratId,
          derajatKode: formData.derajatKode,
          kodeSatker: formData.kodeSatker,
          mandatJenis: formData.mandatJenis,
          kodeJabatanMandat: formData.mandatJenis !== 'langsung' ? formData.kodeJabatanMandat : undefined,
          kkaKode: formData.kkaKode,
        },
      })
        .then((res) => setPreviewInfo(res))
        .catch(() => setPreviewInfo(null))
        .finally(() => setPreviewLoading(false));
    }, 150);
    return () => clearTimeout(timer);
  }, [
    isOpen,
    formData.jenisSuratId,
    formData.derajatKode,
    formData.kodeSatker,
    formData.mandatJenis,
    formData.kodeJabatanMandat,
    formData.kkaKode,
    selectedJenis?.butuhKka,
  ]);

  const filteredKkas = useMemo(() => {
    const q = kkaSearch.trim().toLowerCase();
    if (!q) return kkas;
    return kkas.filter(
      (k) =>
        k.kode?.toLowerCase().includes(q) ||
        k.keterangan?.toLowerCase().includes(q) ||
        k.bidang?.toLowerCase().includes(q)
    );
  }, [kkas, kkaSearch]);

  const groupedJenis = useMemo(() => {
    const groups: Record<string, any[]> = {};
    for (const js of jenisSurats) {
      const cat = js.kategoriPma || 'korespondensi_eksternal';
      if (!groups[cat]) groups[cat] = [];
      groups[cat].push(js);
    }
    return groups;
  }, [jenisSurats]);

  const handleJenisChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const js = jenisSurats.find((j) => j.id === e.target.value);
    if (!js) return;
    setFormData((f) => ({
      ...f,
      jenisSuratId: js.id,
      kkaKode: js.butuhKka ? (js.kodeKkaDefault || f.kkaKode || kkas[0]?.kode || '') : '',
      mandatJenis: js.butuhMandat === false ? 'langsung' : f.mandatJenis,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const payload = {
        ...formData,
        kodeJabatanMandat: formData.mandatJenis !== 'langsung' ? formData.kodeJabatanMandat : undefined,
        jumlahLampiran: Number(formData.jumlahLampiran) || 0,
      };
      const res = await apiClient<{ nomorLengkap: string }>('/eoffice/surat-keluar/generate', {
        method: 'POST',
        data: payload,
      });
      toast.success('Nomor resmi PMA 12/2026 berhasil diamankan!');
      onSuccess(res.nomorLengkap);
      onClose();
    } catch (err: any) {
      toast.error(err?.message || 'Gagal mengambil nomor surat');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  const derajatMeta = getDerajatMeta(formData.derajatKode);
  const showMandatSelector = selectedJenis?.butuhMandat !== false;
  const isConfidential = formData.derajatKode === 'R' || formData.derajatKode === 'SR';

  return (
    <div
      className="mp-mobile-overlay-center fixed inset-0 z-[2050] flex items-center justify-center p-3 sm:p-4 print:hidden"
      onClick={onClose}
    >
      <div className="fixed inset-0 bg-black/55 backdrop-blur-sm" aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Ambil Nomor Surat Baru"
        data-mp-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 w-full max-w-2xl max-h-[90dvh] bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-3xl sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#DCE5E0] dark:border-[#273B31] flex justify-between items-center shrink-0">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-[#0F1F18] dark:text-[#EDF4F0]">
              Ambil Nomor Surat Keluar
            </h3>
            <p className="text-xs text-[#4A6156] dark:text-[#9BB2A7]">
              Standar Penomoran PMA Nomor 12 Tahun 2026 • {settings?.kodeJabatanDefault || 'MA.18.07'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="w-10 h-10 rounded-xl flex items-center justify-center text-[#4A6156] hover:bg-[#F2F6F4] dark:hover:bg-[#182921] transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Live Preview Bar */}
        <div className="px-5 py-3 bg-[#EAF4EF] dark:bg-[#182921] border-b border-[#DCE5E0] dark:border-[#273B31] shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#065F46] dark:text-[#A7F3D0] flex items-center gap-1.5">
              <Sparkles size={13} /> Pratinjau Nomor Berikutnya
            </span>
            {previewInfo && (
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-white/80 dark:bg-[#0A110E] text-[#059669] dark:text-[#34D399] border border-[#059669]/20">
                Seri: {previewInfo.seri} (#{previewInfo.nextUrut})
              </span>
            )}
          </div>
          <div className="mt-1 font-mono text-sm sm:text-base font-bold text-[#0F1F18] dark:text-[#EDF4F0] break-all tabular-nums">
            {previewLoading ? (
              <span className="opacity-60 text-xs">Menghitung pratinjau...</span>
            ) : previewInfo ? (
              previewInfo.previewNomor
            ) : selectedJenis?.butuhKka && !formData.kkaKode ? (
              <span className="text-xs font-sans font-normal text-[#4A6156] dark:text-[#9BB2A7]">
                Pilih Kode Klasifikasi Arsip (KKA) untuk melihat format nomor penuh.
              </span>
            ) : (
              <span className="text-xs font-sans font-normal opacity-60">-</span>
            )}
          </div>
        </div>

        {/* Body Form */}
        <div className="p-4 sm:p-5 flex-1 min-h-0 overflow-y-auto custom-scrollbar">
          <form id="generate-form" onSubmit={handleSubmit} className="space-y-4">
            {/* Jenis Surat */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#4A6156] dark:text-[#9BB2A7] mb-1.5">
                Jenis Naskah Dinas *
              </label>
              <select
                className="w-full min-h-[44px] bg-[#F2F6F4] dark:bg-[#0A110E] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl px-3.5 py-2.5 text-sm text-[#0F1F18] dark:text-[#EDF4F0] outline-none focus:border-[#059669]"
                value={formData.jenisSuratId}
                onChange={handleJenisChange}
                required
              >
                {Object.entries(groupedJenis).map(([cat, list]) => (
                  <optgroup key={cat} label={PMA_KATEGORI_LABELS[cat] || cat}>
                    {list.map((js) => (
                      <option key={js.id} value={js.id}>
                        {js.namaJenis} ({js.kodeJenis})
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
              {selectedJenis?.keterangan && (
                <p className="text-[11px] text-[#4A6156] dark:text-[#9BB2A7] mt-1">
                  {selectedJenis.keterangan}
                </p>
              )}
            </div>

            {/* Kode Jabatan & Mandat */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-2xl bg-[#F2F6F4]/70 dark:bg-[#0A110E]/70 border border-[#DCE5E0] dark:border-[#273B31]">
              <div>
                <label className="block text-xs font-bold text-[#0F1F18] dark:text-[#EDF4F0] mb-1">
                  Kode Jabatan Utama
                </label>
                <select
                  value={formData.kodeSatker}
                  onChange={(e) => setFormData({ ...formData, kodeSatker: e.target.value })}
                  className="w-full min-h-[44px] bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl px-3 py-2 text-sm text-[#0F1F18] dark:text-[#EDF4F0] outline-none focus:border-[#059669]"
                >
                  {kodeJabatans.length === 0 && <option value="MA.18.07">MA.18.07 — Kepala MAN 2 Lombok Timur</option>}
                  {kodeJabatans.map((kj) => (
                    <option key={kj.id} value={kj.kode}>
                      {kj.kode} — {kj.namaJabatan}
                    </option>
                  ))}
                </select>
              </div>

              {showMandatSelector && (
                <div>
                  <label className="block text-xs font-bold text-[#0F1F18] dark:text-[#EDF4F0] mb-1">
                    Penandatanganan / Mandat
                  </label>
                  <select
                    value={formData.mandatJenis}
                    onChange={(e) => setFormData({ ...formData, mandatJenis: e.target.value })}
                    className="w-full min-h-[44px] bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl px-3 py-2 text-sm text-[#0F1F18] dark:text-[#EDF4F0] outline-none focus:border-[#059669]"
                  >
                    {MANDAT_OPTIONS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {showMandatSelector && formData.mandatJenis !== 'langsung' && (
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-[#059669] dark:text-[#34D399] mb-1">
                    Kode Jabatan Pelaksana Mandat ({formData.mandatJenis.toUpperCase()})
                  </label>
                  <select
                    value={formData.kodeJabatanMandat}
                    onChange={(e) => setFormData({ ...formData, kodeJabatanMandat: e.target.value })}
                    required
                    className="w-full min-h-[44px] bg-white dark:bg-[#121D18] border border-[#059669]/40 rounded-xl px-3 py-2 text-sm text-[#0F1F18] dark:text-[#EDF4F0] outline-none focus:border-[#059669]"
                  >
                    <option value="">-- Pilih Kode Jabatan Pelaksana --</option>
                    {kodeJabatans.map((kj) => (
                      <option key={kj.id} value={kj.kode}>
                        {kj.kode} — {kj.namaJabatan}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-[#4A6156] dark:text-[#9BB2A7] mt-1">
                    {formData.mandatJenis === 'an' || formData.mandatJenis === 'ub'
                      ? 'Sesuai PMA 12/2026 hal. 55, penomoran a.n./u.b. menggabungkan [Kode Pemberi Mandat]/[Kode Pelaksana].'
                      : 'Menggunakan kode jabatan pejabat pelaksana tugas/harian.'}
                  </p>
                </div>
              )}
            </div>

            {/* Derajat Keamanan 4 Tingkat */}
            {selectedJenis?.butuhDerajat && (
              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-[#4A6156] dark:text-[#9BB2A7]">
                  Klasifikasi Keamanan (PMA Bab IV)
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {DERAJAT_OPTIONS.map((opt) => {
                    const active = formData.derajatKode === opt.code;
                    return (
                      <button
                        key={opt.code}
                        type="button"
                        onClick={() => setFormData({ ...formData, derajatKode: opt.code })}
                        className={`min-h-[44px] px-3 py-2 rounded-xl border text-left transition-all ${
                          active
                            ? `${opt.badgeClass} ring-2 ring-[#059669]/30 font-bold`
                            : 'bg-[#F2F6F4] dark:bg-[#0A110E] border-[#DCE5E0] dark:border-[#273B31] text-[#0F1F18] dark:text-[#EDF4F0]'
                        }`}
                      >
                        <div className="text-xs font-bold">{opt.label}</div>
                        <div className="text-[10px] opacity-80">{opt.ink}</div>
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-[#4A6156] dark:text-[#9BB2A7] flex items-center gap-1.5">
                  <Shield size={12} className="shrink-0" /> {derajatMeta.desc}
                </p>

                {isConfidential && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-rose-50/70 dark:bg-rose-950/25 border border-rose-200 dark:border-rose-900/50">
                    <div>
                      <label className="block text-xs font-bold text-rose-800 dark:text-rose-200 mb-1">
                        Nomor Salinan (Wajib R/SR)
                      </label>
                      <input
                        type="text"
                        placeholder="SALINAN atau SALINAN 1"
                        value={formData.nomorSalinan}
                        onChange={(e) => setFormData({ ...formData, nomorSalinan: e.target.value })}
                        className="w-full min-h-[40px] px-3 py-1.5 rounded-lg bg-white dark:bg-[#121D18] border border-rose-200 dark:border-rose-800 text-xs outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-rose-800 dark:text-rose-200 mb-1">
                        Daftar Distribusi / Catatan Akses
                      </label>
                      <input
                        type="text"
                        placeholder="Misal: Khusus Kepala & Ka. TU"
                        value={formData.keteranganAkses}
                        onChange={(e) => setFormData({ ...formData, keteranganAkses: e.target.value })}
                        className="w-full min-h-[40px] px-3 py-1.5 rounded-lg bg-white dark:bg-[#121D18] border border-rose-200 dark:border-rose-800 text-xs outline-none"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* KKA Searchable */}
            {selectedJenis?.butuhKka && (
              <div className="space-y-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-[#4A6156] dark:text-[#9BB2A7]">
                  Kode Klasifikasi Arsip (KKA) *
                </label>
                <div className="relative">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#4A6156]" />
                  <input
                    type="text"
                    placeholder="Cari kode atau keterangan KKA (mis. KS.05, KP.01, OT.01)..."
                    value={kkaSearch}
                    onChange={(e) => setKkaSearch(e.target.value)}
                    className="w-full min-h-[40px] pl-8 pr-3 py-1.5 bg-[#F2F6F4] dark:bg-[#0A110E] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl text-xs text-[#0F1F18] dark:text-[#EDF4F0] outline-none focus:border-[#059669]"
                  />
                </div>
                <select
                  className="w-full min-h-[44px] bg-[#F2F6F4] dark:bg-[#0A110E] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl px-3.5 py-2.5 text-sm text-[#0F1F18] dark:text-[#EDF4F0] outline-none focus:border-[#059669]"
                  value={formData.kkaKode}
                  onChange={(e) => setFormData({ ...formData, kkaKode: e.target.value })}
                  required={Boolean(selectedJenis?.butuhKka)}
                >
                  <option value="">-- Pilih KKA ({filteredKkas.length} tersedia) --</option>
                  {filteredKkas.map((k) => (
                    <option key={k.id} value={k.kode}>
                      {k.isKesiswaan ? '★ ' : ''}{k.kode} — {k.keterangan}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Perihal & Tujuan */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#4A6156] dark:text-[#9BB2A7] mb-1">
                Perihal / Tentang *
              </label>
              <input
                type="text"
                placeholder="Uraian singkat perihal naskah dinas..."
                className="w-full min-h-[44px] bg-[#F2F6F4] dark:bg-[#0A110E] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl px-3.5 py-2.5 text-sm text-[#0F1F18] dark:text-[#EDF4F0] outline-none focus:border-[#059669]"
                value={formData.perihal}
                onChange={(e) => setFormData({ ...formData, perihal: e.target.value })}
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#4A6156] dark:text-[#9BB2A7] mb-1">
                  Tujuan / Penerima (Opsional)
                </label>
                <input
                  type="text"
                  placeholder="Yth. Kepala Kantor Kemenag..."
                  className="w-full min-h-[44px] bg-[#F2F6F4] dark:bg-[#0A110E] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl px-3.5 py-2.5 text-sm text-[#0F1F18] dark:text-[#EDF4F0] outline-none focus:border-[#059669]"
                  value={formData.tujuan}
                  onChange={(e) => setFormData({ ...formData, tujuan: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#4A6156] dark:text-[#9BB2A7] mb-1">
                  Kecepatan Penyampaian (Sifat)
                </label>
                <select
                  value={formData.sifat}
                  onChange={(e) => setFormData({ ...formData, sifat: e.target.value })}
                  className="w-full min-h-[44px] bg-[#F2F6F4] dark:bg-[#0A110E] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl px-3.5 py-2.5 text-sm text-[#0F1F18] dark:text-[#EDF4F0] outline-none focus:border-[#059669]"
                >
                  {SIFAT_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {s === 'Sangat Segera' ? 'Sangat Segera (Batas 24 jam)' : s === 'Segera' ? 'Segera (Batas 2x24 jam)' : 'Biasa'}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Lampiran Resmi PMA hal. 64 */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#4A6156] dark:text-[#9BB2A7] mb-1">
                  Jumlah Lampiran
                </label>
                <input
                  type="number"
                  min={0}
                  max={999}
                  value={formData.jumlahLampiran}
                  onChange={(e) => setFormData({ ...formData, jumlahLampiran: Math.max(0, Number(e.target.value) || 0) })}
                  className="w-full min-h-[44px] bg-[#F2F6F4] dark:bg-[#0A110E] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl px-3.5 py-2.5 text-sm text-[#0F1F18] dark:text-[#EDF4F0] outline-none focus:border-[#059669]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#4A6156] dark:text-[#9BB2A7] mb-1">
                  Satuan Lampiran (PMA)
                </label>
                <select
                  value={formData.satuanLampiran}
                  onChange={(e) => setFormData({ ...formData, satuanLampiran: e.target.value })}
                  className="w-full min-h-[44px] bg-[#F2F6F4] dark:bg-[#0A110E] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl px-3.5 py-2.5 text-sm text-[#0F1F18] dark:text-[#EDF4F0] outline-none focus:border-[#059669]"
                >
                  {SATUAN_LAMPIRAN_OPTIONS.map((sat) => (
                    <option key={sat} value={sat}>
                      {sat.charAt(0).toUpperCase() + sat.slice(1)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </form>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-[#DCE5E0] dark:border-[#273B31] flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 bg-[#F2F6F4]/60 dark:bg-[#0A110E] shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] sm:min-h-[40px] px-5 py-2 rounded-xl font-semibold text-sm text-[#4A6156] dark:text-[#9BB2A7] hover:bg-gray-200/60 dark:hover:bg-[#182921] transition-colors"
          >
            Batal
          </button>
          <button
            type="submit"
            form="generate-form"
            disabled={loading}
            className="min-h-[44px] sm:min-h-[40px] px-6 py-2 rounded-xl font-semibold text-sm text-white bg-[#059669] hover:bg-[#047857] shadow-md flex items-center justify-center gap-2 active:scale-95 transition-all disabled:opacity-60"
          >
            <FileCheck2 size={16} />
            {loading ? 'Memproses Nomor...' : 'Amankan Nomor Resmi'}
          </button>
        </div>
      </div>
    </div>
  );
};
