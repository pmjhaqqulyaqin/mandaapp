import React, { useState, useEffect, useMemo } from 'react';
import { apiClient } from '../../../lib/api';
import { toast } from 'sonner';
import { Trash2, Plus, X, Pencil, Sparkles, Search, Check, Building2, Tags, FileText } from 'lucide-react';
import { ConfirmSheet } from '../../../components/mobile/ConfirmSheet';
import { PMA_KATEGORI_LABELS } from '../utils';

interface PengaturanEOfficeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUpdated?: () => void;
}

const FORMAT_TOKENS = [
  '{{derajat}}',
  '{{nomor_urut}}',
  '{{kode_satker}}',
  '{{kka_kode}}',
  '{{kode_naskah}}',
  '{{bulan}}',
  '{{tahun}}',
];

export const PengaturanEOfficeModal = ({ isOpen, onClose, onUpdated }: PengaturanEOfficeModalProps) => {
  const [activeTab, setActiveTab] = useState<'jenis' | 'kka' | 'identitas'>('jenis');

  const [jenisSurats, setJenisSurats] = useState<any[]>([]);
  const [kkas, setKkas] = useState<any[]>([]);
  const [kodeJabatans, setKodeJabatans] = useState<any[]>([]);
  const [settings, setSettings] = useState<any>(null);

  const [loading, setLoading] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [kkaSearch, setKkaSearch] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<{ kind: 'jenis' | 'kka' | 'kj'; id: string; label: string } | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Jenis Surat Add / Edit state
  const [editingJenisId, setEditingJenisId] = useState<string | null>(null);
  const [jenisForm, setJenisForm] = useState({
    namaJenis: '',
    kodeJenis: '',
    kategoriPma: 'korespondensi_eksternal',
    kodeNaskah: '',
    formatPenomoran: '{{nomor_urut}}/{{kode_satker}}/{{kka_kode}}/{{bulan}}/{{tahun}}',
    butuhKka: true,
    butuhDerajat: false,
    butuhMandat: true,
    digitUrutMode: 'global_setting',
    kodeKkaDefault: '',
    keterangan: '',
    aktif: true,
  });

  // KKA Add / Edit state
  const [editingKkaId, setEditingKkaId] = useState<string | null>(null);
  const [kkaForm, setKkaForm] = useState({ kode: '', keterangan: '', bidang: 'Umum', isKesiswaan: false });

  // Kode Jabatan Add state
  const [kjForm, setKjForm] = useState({
    kode: '',
    namaJabatan: '',
    jabatanTampil: '',
    isMandatDefault: false,
    isDefault: false,
    urutan: 10,
  });

  const resetJenisForm = () => {
    setEditingJenisId(null);
    setJenisForm({
      namaJenis: '',
      kodeJenis: '',
      kategoriPma: 'korespondensi_eksternal',
      kodeNaskah: '',
      formatPenomoran: '{{nomor_urut}}/{{kode_satker}}/{{kka_kode}}/{{bulan}}/{{tahun}}',
      butuhKka: true,
      butuhDerajat: false,
      butuhMandat: true,
      digitUrutMode: 'global_setting',
      kodeKkaDefault: '',
      keterangan: '',
      aktif: true,
    });
  };

  const fetchData = async () => {
    try {
      const [resJenis, resKka, resKj, resSet] = await Promise.all([
        apiClient<any[]>('/eoffice/jenis-surat', { method: 'GET' }),
        apiClient<any[]>('/eoffice/kka', { method: 'GET' }),
        apiClient<any[]>('/eoffice/kode-jabatan', { method: 'GET' }),
        apiClient<any>('/eoffice/settings', { method: 'GET' }),
      ]);
      setJenisSurats(Array.isArray(resJenis) ? resJenis : []);
      setKkas(Array.isArray(resKka) ? resKka : []);
      setKodeJabatans(Array.isArray(resKj) ? resKj : []);
      setSettings(resSet || null);
    } catch (err) {
      console.error('Error fetching settings:', err);
    }
  };

  useEffect(() => {
    if (isOpen) fetchData();
  }, [isOpen]);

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

  const handleSaveJenis = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (editingJenisId) {
        await apiClient(`/eoffice/jenis-surat/${editingJenisId}`, { method: 'PUT', data: jenisForm });
        toast.success('Template jenis surat diperbarui');
      } else {
        await apiClient('/eoffice/jenis-surat', { method: 'POST', data: jenisForm });
        toast.success('Jenis surat baru ditambahkan');
      }
      resetJenisForm();
      await fetchData();
      onUpdated?.();
    } catch (error: any) {
      toast.error(error?.message || 'Gagal menyimpan jenis surat');
    } finally {
      setLoading(false);
    }
  };

  const handleApplyPmaPreset = async () => {
    setSeeding(true);
    try {
      const res = await apiClient<any>('/eoffice/jenis-surat/seed', { method: 'POST' });
      toast.success(`Standar PMA 12/2026 diterapkan (${res?.addedTemplates || 0} template baru ditambahkan).`);
      await fetchData();
      onUpdated?.();
    } catch (err: any) {
      toast.error(err?.message || 'Gagal menerapkan preset PMA');
    } finally {
      setSeeding(false);
    }
  };

  const handleSaveKka = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (editingKkaId) {
        await apiClient(`/eoffice/kka/${editingKkaId}`, { method: 'PUT', data: kkaForm });
        toast.success('Master KKA diperbarui');
      } else {
        await apiClient('/eoffice/kka', { method: 'POST', data: kkaForm });
        toast.success('Master KKA ditambahkan');
      }
      setEditingKkaId(null);
      setKkaForm({ kode: '', keterangan: '', bidang: 'Umum', isKesiswaan: false });
      await fetchData();
      onUpdated?.();
    } catch (error: any) {
      toast.error(error?.message || 'Gagal menyimpan KKA');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setLoading(true);
    try {
      const upd = await apiClient<any>('/eoffice/settings', { method: 'PUT', data: settings });
      setSettings(upd);
      toast.success('Identitas Kop, Kode Jabatan & aturan penomoran PMA 12/2026 disimpan');
      await fetchData();
      onUpdated?.();
    } catch (err: any) {
      toast.error(err?.message || 'Gagal menyimpan pengaturan instansi');
    } finally {
      setLoading(false);
    }
  };

  const handleAddKodeJabatan = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await apiClient('/eoffice/kode-jabatan', { method: 'POST', data: kjForm });
      toast.success('Kode jabatan ditambahkan');
      setKjForm({ kode: '', namaJabatan: '', jabatanTampil: '', isMandatDefault: false, isDefault: false, urutan: 10 });
      await fetchData();
      onUpdated?.();
    } catch (err: any) {
      toast.error(err?.message || 'Gagal menambah kode jabatan');
    } finally {
      setLoading(false);
    }
  };

  const handleSetDefaultKodeJabatan = async (id: string) => {
    try {
      await apiClient(`/eoffice/kode-jabatan/${id}`, { method: 'PUT', data: { isDefault: true } });
      toast.success('Kode jabatan utama diperbarui');
      await fetchData();
      onUpdated?.();
    } catch (err: any) {
      toast.error(err?.message || 'Gagal memperbarui kode jabatan default');
    }
  };

  const executeDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      if (deleteTarget.kind === 'jenis') {
        await apiClient(`/eoffice/jenis-surat/${deleteTarget.id}`, { method: 'DELETE' });
        toast.success('Jenis surat dihapus');
      } else if (deleteTarget.kind === 'kka') {
        await apiClient(`/eoffice/kka/${deleteTarget.id}`, { method: 'DELETE' });
        toast.success('KKA dihapus');
      } else {
        await apiClient(`/eoffice/kode-jabatan/${deleteTarget.id}`, { method: 'DELETE' });
        toast.success('Kode jabatan dihapus');
      }
      setDeleteTarget(null);
      await fetchData();
      onUpdated?.();
    } catch (err: any) {
      toast.error(err?.message || 'Gagal menghapus item');
    } finally {
      setDeleting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="mp-mobile-overlay-center fixed inset-0 z-[2050] flex items-center justify-center p-3 sm:p-4 print:hidden"
      onClick={onClose}
    >
      <div className="fixed inset-0 bg-black/55 backdrop-blur-sm" aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Pengaturan E-Office PMA 12/2026"
        data-mp-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 w-full max-w-4xl max-h-[92dvh] bg-white dark:bg-[#121D18] rounded-3xl sm:rounded-2xl shadow-2xl overflow-hidden border border-[#DCE5E0] dark:border-[#273B31] flex flex-col"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#DCE5E0] dark:border-[#273B31] flex justify-between items-center shrink-0">
          <div>
            <h3 className="text-base md:text-lg font-bold text-[#0F1F18] dark:text-[#EDF4F0]">
              Pengaturan E-Office (PMA No. 12 Tahun 2026)
            </h3>
            <p className="text-xs text-[#4A6156] dark:text-[#9BB2A7]">
              Konfigurasi format naskah dinas, kode jabatan Kanwil, KKA &amp; kop resmi madrasah
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-10 w-10 inline-flex items-center justify-center rounded-xl text-[#4A6156] hover:bg-[#F2F6F4] dark:hover:bg-[#182921] transition-colors"
            aria-label="Tutup"
          >
            <X size={20} />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-[#DCE5E0] dark:border-[#273B31] px-4 sm:px-5 pt-2 gap-4 overflow-x-auto hide-scrollbar shrink-0">
          <button
            type="button"
            className={`pb-3 min-h-[44px] font-semibold text-xs sm:text-sm whitespace-nowrap flex items-center gap-1.5 transition-colors ${
              activeTab === 'jenis'
                ? 'text-[#059669] dark:text-[#34D399] border-b-2 border-[#059669]'
                : 'text-[#4A6156] dark:text-[#9BB2A7]'
            }`}
            onClick={() => setActiveTab('jenis')}
          >
            <FileText size={15} /> Jenis Surat ({jenisSurats.length})
          </button>
          <button
            type="button"
            className={`pb-3 min-h-[44px] font-semibold text-xs sm:text-sm whitespace-nowrap flex items-center gap-1.5 transition-colors ${
              activeTab === 'kka'
                ? 'text-[#059669] dark:text-[#34D399] border-b-2 border-[#059669]'
                : 'text-[#4A6156] dark:text-[#9BB2A7]'
            }`}
            onClick={() => setActiveTab('kka')}
          >
            <Tags size={15} /> Master KKA ({kkas.length})
          </button>
          <button
            type="button"
            className={`pb-3 min-h-[44px] font-semibold text-xs sm:text-sm whitespace-nowrap flex items-center gap-1.5 transition-colors ${
              activeTab === 'identitas'
                ? 'text-[#059669] dark:text-[#34D399] border-b-2 border-[#059669]'
                : 'text-[#4A6156] dark:text-[#9BB2A7]'
            }`}
            onClick={() => setActiveTab('identitas')}
          >
            <Building2 size={15} /> Kode Jabatan &amp; Kop Madrasah
          </button>
        </div>

        {/* Content */}
        <div className="p-4 md:p-5 flex-1 min-h-0 overflow-y-auto bg-[#F2F6F4]/70 dark:bg-[#0A110E] custom-scrollbar">
          {/* TAB 1: JENIS SURAT */}
          {activeTab === 'jenis' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 bg-[#EAF4EF] dark:bg-[#182921] p-3.5 rounded-2xl border border-[#059669]/25">
                <div className="text-xs text-[#065F46] dark:text-[#A7F3D0]">
                  <strong>Standar PMA 12/2026:</strong> Pemisah <code className="font-mono">/</code>, seri utama bersatu kecuali <strong>SK</strong> terpisah.
                </div>
                <button
                  type="button"
                  onClick={handleApplyPmaPreset}
                  disabled={seeding}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-60"
                >
                  <Sparkles size={14} />
                  {seeding ? 'Menerapkan...' : 'Terapkan Preset PMA 12/2026'}
                </button>
              </div>

              <div className="bg-white dark:bg-[#121D18] p-4 rounded-2xl border border-[#DCE5E0] dark:border-[#273B31]">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="font-bold text-sm text-[#0F1F18] dark:text-[#EDF4F0]">
                    {editingJenisId ? 'Edit Template Jenis Surat' : 'Tambah Jenis Surat Baru'}
                  </h4>
                  {editingJenisId && (
                    <button
                      type="button"
                      onClick={resetJenisForm}
                      className="text-xs font-semibold text-gray-500 hover:text-gray-700 underline"
                    >
                      Batal Edit
                    </button>
                  )}
                </div>

                <form onSubmit={handleSaveJenis} className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input
                      type="text"
                      placeholder="Nama Surat (ex: Surat Keterangan)"
                      required
                      value={jenisForm.namaJenis}
                      onChange={(e) => setJenisForm({ ...jenisForm, namaJenis: e.target.value })}
                      className="min-h-[42px] px-3 py-2 border border-[#DCE5E0] dark:border-[#273B31] rounded-xl bg-[#F2F6F4] dark:bg-[#0A110E] text-sm outline-none focus:border-[#059669]"
                    />
                    <input
                      type="text"
                      placeholder="Kode Jenis (ex: SKet)"
                      required
                      value={jenisForm.kodeJenis}
                      onChange={(e) => setJenisForm({ ...jenisForm, kodeJenis: e.target.value })}
                      className="min-h-[42px] px-3 py-2 border border-[#DCE5E0] dark:border-[#273B31] rounded-xl bg-[#F2F6F4] dark:bg-[#0A110E] text-sm outline-none focus:border-[#059669]"
                    />
                    <select
                      value={jenisForm.kategoriPma}
                      onChange={(e) => setJenisForm({ ...jenisForm, kategoriPma: e.target.value })}
                      className="min-h-[42px] px-3 py-2 border border-[#DCE5E0] dark:border-[#273B31] rounded-xl bg-[#F2F6F4] dark:bg-[#0A110E] text-sm outline-none focus:border-[#059669]"
                    >
                      {Object.entries(PMA_KATEGORI_LABELS).map(([k, lbl]) => (
                        <option key={k} value={k}>{lbl}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <input
                      type="text"
                      placeholder="Format Penomoran"
                      required
                      value={jenisForm.formatPenomoran}
                      onChange={(e) => setJenisForm({ ...jenisForm, formatPenomoran: e.target.value })}
                      className="w-full min-h-[42px] px-3 py-2 border border-[#DCE5E0] dark:border-[#273B31] rounded-xl bg-[#F2F6F4] dark:bg-[#0A110E] font-mono text-xs sm:text-sm outline-none focus:border-[#059669]"
                    />
                    <div className="flex flex-wrap gap-1.5 mt-1.5">
                      {FORMAT_TOKENS.map((tok) => (
                        <button
                          key={tok}
                          type="button"
                          onClick={() =>
                            setJenisForm((f) => ({
                              ...f,
                              formatPenomoran: f.formatPenomoran ? `${f.formatPenomoran}/${tok}` : tok,
                            }))
                          }
                          className="px-2 py-0.5 rounded-md bg-[#F2F6F4] dark:bg-[#182921] text-[11px] font-mono text-[#059669] dark:text-[#34D399] hover:bg-[#D1FAE5] transition-colors"
                        >
                          +{tok}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input
                      type="text"
                      placeholder="Kode Naskah (opsional, mis. SKet)"
                      value={jenisForm.kodeNaskah}
                      onChange={(e) => setJenisForm({ ...jenisForm, kodeNaskah: e.target.value })}
                      className="min-h-[42px] px-3 py-2 border border-[#DCE5E0] dark:border-[#273B31] rounded-xl bg-[#F2F6F4] dark:bg-[#0A110E] text-sm outline-none focus:border-[#059669]"
                    />
                    <select
                      value={jenisForm.digitUrutMode}
                      onChange={(e) => setJenisForm({ ...jenisForm, digitUrutMode: e.target.value })}
                      className="min-h-[42px] px-3 py-2 border border-[#DCE5E0] dark:border-[#273B31] rounded-xl bg-[#F2F6F4] dark:bg-[#0A110E] text-sm outline-none focus:border-[#059669]"
                    >
                      <option value="global_setting">Digit Urut: Ikut Pengaturan Global</option>
                      <option value="pma_natural">Tanpa Nol Depan (1, 17, 123)</option>
                      <option value="pad_2">2 Digit (01, 02, ...)</option>
                      <option value="pad_3">3 Digit (001, 002, ...)</option>
                    </select>
                    <input
                      type="text"
                      placeholder="Default KKA (ex: KS.00)"
                      value={jenisForm.kodeKkaDefault}
                      onChange={(e) => setJenisForm({ ...jenisForm, kodeKkaDefault: e.target.value })}
                      className="min-h-[42px] px-3 py-2 border border-[#DCE5E0] dark:border-[#273B31] rounded-xl bg-[#F2F6F4] dark:bg-[#0A110E] text-sm outline-none focus:border-[#059669]"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-4 pt-1 text-xs font-semibold text-[#0F1F18] dark:text-[#EDF4F0]">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={jenisForm.butuhKka}
                        onChange={(e) => setJenisForm({ ...jenisForm, butuhKka: e.target.checked })}
                        className="w-4 h-4 accent-[#059669]"
                      />
                      Butuh Kode KKA
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={jenisForm.butuhDerajat}
                        onChange={(e) => setJenisForm({ ...jenisForm, butuhDerajat: e.target.checked })}
                        className="w-4 h-4 accent-[#059669]"
                      />
                      Butuh Derajat (SR/R/T/B)
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={jenisForm.butuhMandat}
                        onChange={(e) => setJenisForm({ ...jenisForm, butuhMandat: e.target.checked })}
                        className="w-4 h-4 accent-[#059669]"
                      />
                      Izinkan Mandat (a.n./u.b.)
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={jenisForm.aktif}
                        onChange={(e) => setJenisForm({ ...jenisForm, aktif: e.target.checked })}
                        className="w-4 h-4 accent-[#059669]"
                      />
                      Aktif
                    </label>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={loading}
                      className="min-h-[42px] px-4 py-2 bg-[#059669] hover:bg-[#047857] text-white rounded-xl font-semibold text-sm flex items-center gap-1.5 transition-colors"
                    >
                      {editingJenisId ? <Check size={16} /> : <Plus size={16} />}
                      {editingJenisId ? 'Simpan Perubahan' : 'Tambah Template'}
                    </button>
                  </div>
                </form>
              </div>

              <div className="bg-white dark:bg-[#121D18] rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="bg-[#F2F6F4] dark:bg-[#0A110E] text-xs text-[#4A6156] dark:text-[#9BB2A7] uppercase">
                      <tr>
                        <th className="p-3">Jenis &amp; Kategori</th>
                        <th className="p-3">Format Penomoran</th>
                        <th className="p-3">Aturan</th>
                        <th className="p-3 text-center">Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {jenisSurats.map((j) => (
                        <tr key={j.id} className="border-t border-[#DCE5E0] dark:border-[#273B31]">
                          <td className="p-3">
                            <div className="font-semibold text-[#0F1F18] dark:text-[#EDF4F0]">
                              {j.namaJenis} <span className="text-[#059669] font-mono">({j.kodeJenis})</span>
                            </div>
                            <div className="text-[11px] text-[#4A6156] dark:text-[#9BB2A7]">
                              {PMA_KATEGORI_LABELS[j.kategoriPma] || j.kategoriPma || '-'}
                            </div>
                          </td>
                          <td className="p-3 text-[#059669] dark:text-[#34D399] font-mono text-xs break-all">
                            {j.formatPenomoran}
                          </td>
                          <td className="p-3 text-[11px] space-x-1 whitespace-nowrap">
                            {j.butuhDerajat && <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#182921] font-semibold">Derajat</span>}
                            {j.butuhKka && <span className="px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-[#182921] text-emerald-700 font-semibold">KKA</span>}
                            {j.aktif === false && <span className="px-1.5 py-0.5 rounded bg-red-50 text-red-600 font-semibold">Nonaktif</span>}
                          </td>
                          <td className="p-3 text-center whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingJenisId(j.id);
                                setJenisForm({
                                  namaJenis: j.namaJenis || '',
                                  kodeJenis: j.kodeJenis || '',
                                  kategoriPma: j.kategoriPma || 'korespondensi_eksternal',
                                  kodeNaskah: j.kodeNaskah || '',
                                  formatPenomoran: j.formatPenomoran || '',
                                  butuhKka: Boolean(j.butuhKka),
                                  butuhDerajat: Boolean(j.butuhDerajat),
                                  butuhMandat: j.butuhMandat !== false,
                                  digitUrutMode: j.digitUrutMode || 'global_setting',
                                  kodeKkaDefault: j.kodeKkaDefault || '',
                                  keterangan: j.keterangan || '',
                                  aktif: j.aktif !== false,
                                });
                              }}
                              className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/30"
                              aria-label="Edit Jenis Surat"
                            >
                              <Pencil size={15} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget({ kind: 'jenis', id: j.id, label: j.namaJenis })}
                              className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                              aria-label="Hapus Jenis Surat"
                            >
                              <Trash2 size={15} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: MASTER KKA */}
          {activeTab === 'kka' && (
            <div className="space-y-4">
              <div className="bg-white dark:bg-[#121D18] p-4 rounded-2xl border border-[#DCE5E0] dark:border-[#273B31]">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="font-bold text-sm text-[#0F1F18] dark:text-[#EDF4F0]">
                    {editingKkaId ? 'Edit Kode Klasifikasi Arsip' : 'Tambah Master KKA'}
                  </h4>
                  {editingKkaId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingKkaId(null);
                        setKkaForm({ kode: '', keterangan: '', bidang: 'Umum', isKesiswaan: false });
                      }}
                      className="text-xs font-semibold text-gray-500 underline"
                    >
                      Batal Edit
                    </button>
                  )}
                </div>

                <form onSubmit={handleSaveKka} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <input
                    type="text"
                    placeholder="Kode (ex: KS.05)"
                    required
                    value={kkaForm.kode}
                    onChange={(e) => setKkaForm({ ...kkaForm, kode: e.target.value })}
                    className="min-h-[42px] px-3 py-2 border border-[#DCE5E0] dark:border-[#273B31] rounded-xl bg-[#F2F6F4] dark:bg-[#0A110E] text-sm font-mono outline-none focus:border-[#059669]"
                  />
                  <input
                    type="text"
                    placeholder="Keterangan Urusan Arsip"
                    required
                    value={kkaForm.keterangan}
                    onChange={(e) => setKkaForm({ ...kkaForm, keterangan: e.target.value })}
                    className="sm:col-span-2 min-h-[42px] px-3 py-2 border border-[#DCE5E0] dark:border-[#273B31] rounded-xl bg-[#F2F6F4] dark:bg-[#0A110E] text-sm outline-none focus:border-[#059669]"
                  />
                  <input
                    type="text"
                    placeholder="Bidang (ex: Kesiswaan)"
                    value={kkaForm.bidang}
                    onChange={(e) => setKkaForm({ ...kkaForm, bidang: e.target.value })}
                    className="min-h-[42px] px-3 py-2 border border-[#DCE5E0] dark:border-[#273B31] rounded-xl bg-[#F2F6F4] dark:bg-[#0A110E] text-sm outline-none focus:border-[#059669]"
                  />
                  <div className="sm:col-span-4 flex flex-wrap items-center justify-between gap-2">
                    <label className="flex items-center gap-2 text-xs font-semibold text-[#0F1F18] dark:text-[#EDF4F0] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={kkaForm.isKesiswaan}
                        onChange={(e) => setKkaForm({ ...kkaForm, isKesiswaan: e.target.checked })}
                        className="w-4 h-4 accent-[#059669]"
                      />
                      Tandai sebagai KKA Kesiswaan / BK (Diprioritaskan pada modul BK &amp; SP)
                    </label>
                    <button
                      type="submit"
                      disabled={loading}
                      className="min-h-[40px] px-4 py-2 bg-[#059669] hover:bg-[#047857] text-white rounded-xl font-semibold text-sm flex items-center gap-1.5"
                    >
                      {editingKkaId ? <Check size={16} /> : <Plus size={16} />}
                      {editingKkaId ? 'Simpan KKA' : 'Tambah KKA'}
                    </button>
                  </div>
                </form>
              </div>

              <div className="relative">
                <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#4A6156]" />
                <input
                  type="text"
                  placeholder="Cari kode, keterangan, atau bidang KKA..."
                  value={kkaSearch}
                  onChange={(e) => setKkaSearch(e.target.value)}
                  className="w-full min-h-[42px] pl-10 pr-4 py-2 rounded-xl bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] text-sm outline-none focus:border-[#059669]"
                />
              </div>

              <div className="bg-white dark:bg-[#121D18] rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="bg-[#F2F6F4] dark:bg-[#0A110E] text-xs text-[#4A6156] dark:text-[#9BB2A7] uppercase">
                      <tr>
                        <th className="p-3">Kode</th>
                        <th className="p-3">Uraian &amp; Bidang</th>
                        <th className="p-3 text-center">Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredKkas.map((k) => (
                        <tr key={k.id} className="border-t border-[#DCE5E0] dark:border-[#273B31]">
                          <td className="p-3 font-bold font-mono text-[#059669] dark:text-[#34D399] whitespace-nowrap">
                            {k.kode}
                          </td>
                          <td className="p-3">
                            <div className="font-medium text-[#0F1F18] dark:text-[#EDF4F0]">{k.keterangan}</div>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <span className="text-[11px] text-[#4A6156] dark:text-[#9BB2A7]">{k.bidang || 'Umum'}</span>
                              {k.isKesiswaan && (
                                <span className="px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                                  KKA Kesiswaan
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="p-3 text-center whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingKkaId(k.id);
                                setKkaForm({
                                  kode: k.kode || '',
                                  keterangan: k.keterangan || '',
                                  bidang: k.bidang || 'Umum',
                                  isKesiswaan: Boolean(k.isKesiswaan),
                                });
                              }}
                              className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/30"
                              aria-label="Edit KKA"
                            >
                              <Pencil size={15} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget({ kind: 'kka', id: k.id, label: `${k.kode} — ${k.keterangan}` })}
                              className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                              aria-label="Hapus KKA"
                            >
                              <Trash2 size={15} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: KODE JABATAN & KOP MADRASAH */}
          {activeTab === 'identitas' && settings && (
            <div className="space-y-5">
              <form
                onSubmit={handleSaveSettings}
                className="bg-white dark:bg-[#121D18] p-4 rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-bold text-sm text-[#0F1F18] dark:text-[#EDF4F0]">
                    Identitas Kop Resmi &amp; Standar Penomoran Madrasah
                  </h4>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#EAF4EF] dark:bg-[#182921] text-[#059669]">
                    PMA 12/2026 Hal. 49–55
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#4A6156] dark:text-[#9BB2A7] mb-1">
                      Kode Jabatan Utama (Penetapan Kanwil)
                    </label>
                    <input
                      type="text"
                      value={settings.kodeJabatanDefault || 'MA.18.07'}
                      onChange={(e) => setSettings({ ...settings, kodeJabatanDefault: e.target.value })}
                      className="w-full min-h-[42px] px-3 py-2 border border-[#DCE5E0] dark:border-[#273B31] rounded-xl bg-[#F2F6F4] dark:bg-[#0A110E] font-mono text-sm outline-none focus:border-[#059669]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#4A6156] dark:text-[#9BB2A7] mb-1">
                      KKA Kesiswaan Default (Integrasi SP BK)
                    </label>
                    <select
                      value={settings.kkaKesiswaanDefault || 'KS.05'}
                      onChange={(e) => setSettings({ ...settings, kkaKesiswaanDefault: e.target.value })}
                      className="w-full min-h-[42px] px-3 py-2 border border-[#DCE5E0] dark:border-[#273B31] rounded-xl bg-[#F2F6F4] dark:bg-[#0A110E] text-sm outline-none focus:border-[#059669]"
                    >
                      {kkas.map((k) => (
                        <option key={k.id} value={k.kode}>
                          {k.isKesiswaan ? '★ ' : ''}{k.kode} — {k.keterangan}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#4A6156] dark:text-[#9BB2A7] mb-1">
                      Baris 2 Kop (Kankemenag Kab/Kota — Arial 12pt)
                    </label>
                    <input
                      type="text"
                      value={settings.barisKankemenag || ''}
                      onChange={(e) => setSettings({ ...settings, barisKankemenag: e.target.value })}
                      className="w-full min-h-[42px] px-3 py-2 border border-[#DCE5E0] dark:border-[#273B31] rounded-xl bg-[#F2F6F4] dark:bg-[#0A110E] text-sm outline-none focus:border-[#059669]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#4A6156] dark:text-[#9BB2A7] mb-1">
                      Baris 3 Kop (Nama Madrasah — Arial 11pt)
                    </label>
                    <input
                      type="text"
                      value={settings.namaMadrasahResmi || ''}
                      onChange={(e) => setSettings({ ...settings, namaMadrasahResmi: e.target.value })}
                      className="w-full min-h-[42px] px-3 py-2 border border-[#DCE5E0] dark:border-[#273B31] rounded-xl bg-[#F2F6F4] dark:bg-[#0A110E] text-sm outline-none focus:border-[#059669]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-[#4A6156] dark:text-[#9BB2A7] mb-1">
                      Alamat Kop (Arial 9pt)
                    </label>
                    <input
                      type="text"
                      value={settings.alamatKop || ''}
                      onChange={(e) => setSettings({ ...settings, alamatKop: e.target.value })}
                      className="w-full min-h-[42px] px-3 py-2 border border-[#DCE5E0] dark:border-[#273B31] rounded-xl bg-[#F2F6F4] dark:bg-[#0A110E] text-sm outline-none focus:border-[#059669]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#4A6156] dark:text-[#9BB2A7] mb-1">Telepon</label>
                    <input
                      type="text"
                      value={settings.teleponKop || ''}
                      onChange={(e) => setSettings({ ...settings, teleponKop: e.target.value })}
                      className="w-full min-h-[42px] px-3 py-2 border border-[#DCE5E0] dark:border-[#273B31] rounded-xl bg-[#F2F6F4] dark:bg-[#0A110E] text-sm outline-none focus:border-[#059669]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#4A6156] dark:text-[#9BB2A7] mb-1">Laman Website</label>
                    <input
                      type="text"
                      value={settings.websiteKop || ''}
                      onChange={(e) => setSettings({ ...settings, websiteKop: e.target.value })}
                      className="w-full min-h-[42px] px-3 py-2 border border-[#DCE5E0] dark:border-[#273B31] rounded-xl bg-[#F2F6F4] dark:bg-[#0A110E] text-sm outline-none focus:border-[#059669]"
                    />
                  </div>
                </div>

                {/* Penandatangan Tanpa Gelar */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#DCE5E0] dark:border-[#273B31]">
                  <div>
                    <label className="block text-xs font-bold text-[#4A6156] dark:text-[#9BB2A7] mb-1">
                      Nama Kepala Madrasah (Tanpa Gelar — PMA Hal. 60)
                    </label>
                    <input
                      type="text"
                      placeholder="Contoh: Muhammad Yusri"
                      value={settings.namaKamadTanpaGelar || ''}
                      onChange={(e) => setSettings({ ...settings, namaKamadTanpaGelar: e.target.value })}
                      className="w-full min-h-[42px] px-3 py-2 border border-[#DCE5E0] dark:border-[#273B31] rounded-xl bg-[#F2F6F4] dark:bg-[#0A110E] text-sm outline-none focus:border-[#059669]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#4A6156] dark:text-[#9BB2A7] mb-1">NIP Kepala Madrasah</label>
                    <input
                      type="text"
                      value={settings.nipKamad || ''}
                      onChange={(e) => setSettings({ ...settings, nipKamad: e.target.value })}
                      className="w-full min-h-[42px] px-3 py-2 border border-[#DCE5E0] dark:border-[#273B31] rounded-xl bg-[#F2F6F4] dark:bg-[#0A110E] text-sm outline-none focus:border-[#059669]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#4A6156] dark:text-[#9BB2A7] mb-1">
                      Nama Ka. Ur Tata Usaha (Tanpa Gelar)
                    </label>
                    <input
                      type="text"
                      value={settings.namaKaurTuTanpaGelar || ''}
                      onChange={(e) => setSettings({ ...settings, namaKaurTuTanpaGelar: e.target.value })}
                      className="w-full min-h-[42px] px-3 py-2 border border-[#DCE5E0] dark:border-[#273B31] rounded-xl bg-[#F2F6F4] dark:bg-[#0A110E] text-sm outline-none focus:border-[#059669]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#4A6156] dark:text-[#9BB2A7] mb-1">NIP Ka. Ur Tata Usaha</label>
                    <input
                      type="text"
                      value={settings.nipKaurTu || ''}
                      onChange={(e) => setSettings({ ...settings, nipKaurTu: e.target.value })}
                      className="w-full min-h-[42px] px-3 py-2 border border-[#DCE5E0] dark:border-[#273B31] rounded-xl bg-[#F2F6F4] dark:bg-[#0A110E] text-sm outline-none focus:border-[#059669]"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <label className="flex items-center gap-2 text-xs font-semibold text-[#0F1F18] dark:text-[#EDF4F0] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={!settings.useLeadingZero}
                      onChange={(e) => setSettings({ ...settings, useLeadingZero: !e.target.checked })}
                      className="w-4 h-4 accent-[#059669]"
                    />
                    Gunakan Angka Arab Natural Tanpa Nol Depan (1, 17, 123 — Standar PMA 12/2026)
                  </label>
                  <button
                    type="submit"
                    disabled={loading}
                    className="min-h-[42px] px-5 py-2 bg-[#059669] hover:bg-[#047857] text-white rounded-xl font-semibold text-sm"
                  >
                    {loading ? 'Menyimpan...' : 'Simpan Identitas & Aturan'}
                  </button>
                </div>
              </form>

              {/* Master Kode Jabatan Internal */}
              <div className="bg-white dark:bg-[#121D18] p-4 rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] space-y-4">
                <h4 className="font-bold text-sm text-[#0F1F18] dark:text-[#EDF4F0]">
                  Daftar Kode Jabatan Internal (Mandat a.n. / u.b. / Plt. / Plh.)
                </h4>
                <form onSubmit={handleAddKodeJabatan} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    placeholder="Kode (ex: TU, WKM-KES)"
                    required
                    value={kjForm.kode}
                    onChange={(e) => setKjForm({ ...kjForm, kode: e.target.value })}
                    className="min-h-[42px] px-3 py-2 border border-[#DCE5E0] dark:border-[#273B31] rounded-xl bg-[#F2F6F4] dark:bg-[#0A110E] font-mono text-sm outline-none focus:border-[#059669]"
                  />
                  <input
                    type="text"
                    placeholder="Nama Jabatan"
                    required
                    value={kjForm.namaJabatan}
                    onChange={(e) => setKjForm({ ...kjForm, namaJabatan: e.target.value })}
                    className="min-h-[42px] px-3 py-2 border border-[#DCE5E0] dark:border-[#273B31] rounded-xl bg-[#F2F6F4] dark:bg-[#0A110E] text-sm outline-none focus:border-[#059669]"
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Label TTD (tanpa singkatan)"
                      value={kjForm.jabatanTampil}
                      onChange={(e) => setKjForm({ ...kjForm, jabatanTampil: e.target.value })}
                      className="flex-1 min-h-[42px] px-3 py-2 border border-[#DCE5E0] dark:border-[#273B31] rounded-xl bg-[#F2F6F4] dark:bg-[#0A110E] text-sm outline-none focus:border-[#059669]"
                    />
                    <button
                      type="submit"
                      disabled={loading}
                      className="min-h-[42px] px-3.5 bg-[#059669] hover:bg-[#047857] text-white rounded-xl font-semibold text-xs flex items-center gap-1 shrink-0"
                    >
                      <Plus size={15} /> Tambah
                    </button>
                  </div>
                </form>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="bg-[#F2F6F4] dark:bg-[#0A110E] text-xs text-[#4A6156] uppercase">
                      <tr>
                        <th className="p-2.5">Kode</th>
                        <th className="p-2.5">Jabatan</th>
                        <th className="p-2.5">Status</th>
                        <th className="p-2.5 text-center">Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {kodeJabatans.map((kj) => (
                        <tr key={kj.id} className="border-t border-[#DCE5E0] dark:border-[#273B31]">
                          <td className="p-2.5 font-mono font-bold text-[#059669]">{kj.kode}</td>
                          <td className="p-2.5">{kj.namaJabatan}</td>
                          <td className="p-2.5 text-[11px]">
                            {kj.isDefault ? (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold">Utama Default</span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleSetDefaultKodeJabatan(kj.id)}
                                className="text-[#059669] hover:underline font-semibold"
                              >
                                Jadikan Utama
                              </button>
                            )}
                          </td>
                          <td className="p-2.5 text-center">
                            {!kj.isDefault && (
                              <button
                                type="button"
                                onClick={() => setDeleteTarget({ kind: 'kj', id: kj.id, label: `${kj.kode} — ${kj.namaJabatan}` })}
                                className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                                aria-label="Hapus Kode Jabatan"
                              >
                                <Trash2 size={14} />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <ConfirmSheet
        isOpen={!!deleteTarget}
        onClose={() => !deleting && setDeleteTarget(null)}
        onConfirm={executeDelete}
        title="Konfirmasi Hapus"
        message={`Yakin ingin menghapus "${deleteTarget?.label || ''}"?`}
        confirmLabel="Ya, Hapus"
        cancelLabel="Batal"
        variant="danger"
        isLoading={deleting}
      />
    </div>
  );
};
