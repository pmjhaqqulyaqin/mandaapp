import { useState, useEffect, useRef, useMemo } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { API_BASE_URL, apiClient, apiUpload } from '../../lib/api';
import { GenerateSuratModal } from './components/GenerateSuratModal';
import { CatatSuratMasukModal } from './components/CatatSuratMasukModal';
import { LembarDisposisiPrint } from './components/LembarDisposisiPrint';
import { BukuAgendaPrint } from './components/BukuAgendaPrint';
import { PengaturanEOfficeModal } from './components/PengaturanEOfficeModal';
import { EditSuratKeluarModal } from './components/EditSuratKeluarModal';
import { EditSuratMasukModal } from './components/EditSuratMasukModal';
import { DisposisiMasukModal } from './components/DisposisiMasukModal';
import { MockupGeneratorSuratModal } from './components/MockupGeneratorSuratModal';
import { toast } from 'sonner';
import {
  Pencil,
  Trash2,
  Upload,
  Settings,
  Eye,
  Search as SearchIcon,
  Copy,
  Printer,
  Plus,
  Send,
  FileCode2,
  Shield,
  BookOpen,
} from 'lucide-react';
import { DataTableToolbar } from '../../components/DataTableToolbar';
import { ResponsiveDataView } from '../../components/mobile/ResponsiveDataView';
import { ActionSheet } from '../../components/mobile/ActionSheet';
import { ConfirmSheet } from '../../components/mobile/ConfirmSheet';
import { getDerajatMeta, resolveEofficeFileUrl } from './utils';

export const EOfficePage = () => {
  const [activeTab, setActiveTab] = useState<'keluar' | 'masuk'>('keluar');
  const [suratKeluars, setSuratKeluars] = useState<any[]>([]);
  const [suratMasuks, setSuratMasuks] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>(null);
  const [eofficeSettings, setEofficeSettings] = useState<any>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isMasukModalOpen, setIsMasukModalOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [resultNomor, setResultNomor] = useState<string | null>(null);

  const [isEditKeluarOpen, setIsEditKeluarOpen] = useState(false);
  const [isEditMasukOpen, setIsEditMasukOpen] = useState(false);
  const [selectedDataEdit, setSelectedDataEdit] = useState<any>(null);

  const [disposisiTarget, setDisposisiTarget] = useState<any | null>(null);
  const [mockupTarget, setMockupTarget] = useState<{ open: boolean; surat: any | null }>({ open: false, surat: null });

  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [derajatFilter, setDerajatFilter] = useState<string>('ALL');

  const [printMode, setPrintMode] = useState<'disposisi' | 'agenda_keluar' | 'agenda_masuk' | null>(null);
  const [selectedSuratPrint, setSelectedSuratPrint] = useState<any>(null);
  const [uploadTarget, setUploadTarget] = useState<{ id: string; tipe: 'keluar' | 'masuk' } | null>(null);
  const [actionSurat, setActionSurat] = useState<{ tipe: 'keluar' | 'masuk'; item: any } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ tipe: 'keluar' | 'masuk'; id: string; label?: string } | null>(null);
  const [deletingSurat, setDeletingSurat] = useState(false);

  const { user, isAdmin } = useAuth();
  const isTuAdmin = isAdmin || user?.role === 'kepala_tu' || user?.role === 'pegawai_tu';
  const isDisposisiCreator = isAdmin || user?.role === 'kepala_madrasah' || user?.role === 'kepala_tu';
  const isLeadershipOrTu = isTuAdmin || user?.role === 'kepala_madrasah';

  const printRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchSuratKeluar = async () => {
    try {
      const res = await apiClient<any>('/eoffice/surat-keluar', { method: 'GET' });
      setSuratKeluars(Array.isArray(res) ? res : res?.data || []);
    } catch {
      toast.error('Gagal mengambil data surat keluar');
    }
  };

  const fetchSuratMasuk = async () => {
    try {
      const res = await apiClient<any>('/eoffice/surat-masuk', { method: 'GET' });
      setSuratMasuks(Array.isArray(res) ? res : res?.data || []);
    } catch {
      toast.error('Gagal mengambil data surat masuk');
    }
  };

  const fetchMeta = async () => {
    try {
      const [sum, cfg] = await Promise.all([
        apiClient<any>('/eoffice/summary', { method: 'GET' }).catch(() => null),
        apiClient<any>('/eoffice/settings', { method: 'GET' }).catch(() => null),
      ]);
      if (sum) setSummary(sum);
      if (cfg) setEofficeSettings(cfg);
    } catch {
      // non-fatal
    }
  };

  const refreshAll = () => {
    fetchSuratKeluar();
    fetchSuratMasuk();
    fetchMeta();
  };

  useEffect(() => {
    refreshAll();
  }, []);

  const handleExport = () => {
    const endpoint = activeTab === 'keluar' ? '/eoffice/surat-keluar/export' : '/eoffice/surat-masuk/export';
    window.open(`${API_BASE_URL}${endpoint}`, '_blank');
    toast.success('Mengunduh rekap Excel...');
  };

  const handlePrintDisposisi = (surat: any) => {
    setSelectedSuratPrint(surat);
    setPrintMode('disposisi');
    setTimeout(() => {
      window.print();
    }, 250);
  };

  const handlePrintAgenda = (mode: 'keluar' | 'masuk') => {
    setSelectedSuratPrint(null);
    setPrintMode(mode === 'keluar' ? 'agenda_keluar' : 'agenda_masuk');
    setTimeout(() => {
      window.print();
    }, 250);
  };

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success('Nomor berhasil disalin!');
  };

  const handleDelete = (tipe: 'keluar' | 'masuk', id: string, label?: string) => {
    setDeleteTarget({ tipe, id, label });
  };

  const confirmDeleteSurat = async () => {
    if (!deleteTarget) return;
    setDeletingSurat(true);
    try {
      await apiClient(`/eoffice/surat-${deleteTarget.tipe}/${deleteTarget.id}`, { method: 'DELETE' });
      toast.success('Surat berhasil dihapus');
      setDeleteTarget(null);
      refreshAll();
    } catch (err: any) {
      toast.error(err?.message || 'Gagal menghapus surat');
    } finally {
      setDeletingSurat(false);
    }
  };

  const handleUploadClick = (tipe: 'keluar' | 'masuk', id: string) => {
    setUploadTarget({ tipe, id });
    if (fileInputRef.current) fileInputRef.current.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !uploadTarget) return;

    const currentSurat =
      uploadTarget.tipe === 'keluar'
        ? suratKeluars.find((s) => s.id === uploadTarget.id)
        : suratMasuks.find((s) => s.id === uploadTarget.id);

    const isUpdate = Boolean(currentSurat?.fileUrl);
    const formData = new FormData();
    formData.append('file', file);

    const toastId = toast.loading(isUpdate ? 'Memperbarui dokumen...' : 'Mengunggah dokumen...');
    try {
      setUploadProgress(1);
      await apiUpload(`/eoffice/surat-${uploadTarget.tipe}/${uploadTarget.id}/upload`, formData, (percent) =>
        setUploadProgress(percent)
      );
      toast.success(isUpdate ? 'Pembaruan file berhasil!' : 'Dokumen fisik berhasil diunggah!', { id: toastId });
      uploadTarget.tipe === 'keluar' ? fetchSuratKeluar() : fetchSuratMasuk();
    } catch (err: any) {
      toast.error('Gagal mengunggah dokumen: ' + (err?.message || 'Error'), { id: toastId });
    } finally {
      setTimeout(() => setUploadProgress(0), 300);
      setUploadTarget(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const filteredSuratKeluar = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return suratKeluars.filter((surat) => {
      const deg = (surat.derajatKode || 'B').toUpperCase();
      if (derajatFilter !== 'ALL' && deg !== derajatFilter) return false;
      if (!q) return true;
      return (
        surat.nomorLengkap?.toLowerCase().includes(q) ||
        surat.perihal?.toLowerCase().includes(q) ||
        surat.tujuan?.toLowerCase().includes(q) ||
        surat.kkaKode?.toLowerCase().includes(q)
      );
    });
  }, [suratKeluars, searchQuery, derajatFilter]);

  const filteredSuratMasuk = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return suratMasuks.filter((surat) => {
      const deg = (surat.derajat || 'B').toUpperCase();
      if (derajatFilter !== 'ALL' && deg !== derajatFilter) return false;
      if (!q) return true;
      return (
        surat.nomorAgenda?.toLowerCase().includes(q) ||
        surat.nomorSuratAsli?.toLowerCase().includes(q) ||
        surat.pengirim?.toLowerCase().includes(q) ||
        surat.perihal?.toLowerCase().includes(q) ||
        surat.unitTujuan?.toLowerCase().includes(q)
      );
    });
  }, [suratMasuks, searchQuery, derajatFilter]);

  const handleEdit = (tipe: 'keluar' | 'masuk', surat: any) => {
    setSelectedDataEdit(surat);
    if (tipe === 'keluar') setIsEditKeluarOpen(true);
    else setIsEditMasukOpen(true);
  };

  const lastMainDisplay = summary?.lastMainSurat || (suratKeluars.find((s) => (s.jenis_surats?.kodeJenis || '').toUpperCase() !== 'SK') ?? suratKeluars[0] ?? null);

  return (
    <div className="p-0 md:p-2 max-w-7xl mx-auto space-y-4 pb-20 md:pb-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-[#DCE5E0] dark:border-[#273B31] pb-4 print:hidden">
        <div className="text-left flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl md:text-2xl font-bold text-[#0F1F18] dark:text-[#EDF4F0] tracking-tight">
              Korespondensi Dinas
            </h2>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#EAF4EF] dark:bg-[#182921] text-[#059669] dark:text-[#34D399] border border-[#059669]/25">
              PMA 12/2026 • {eofficeSettings?.kodeJabatanDefault || 'MA.18.07'}
            </span>
          </div>
          <p className="text-[#4A6156] dark:text-[#9BB2A7] text-xs md:text-sm mt-0.5 max-w-xl">
            Penomoran otomatis 1 seri utama (+ SK terpisah), klasifikasi keamanan SR/R/T/B, dan disposisi elektronik
          </p>
        </div>

        {lastMainDisplay && (
          <div className="px-4 py-2.5 bg-[#059669] text-white rounded-2xl shadow-md border border-[#34D399]/40 w-full md:w-auto flex items-center justify-between md:block gap-3">
            <div className="text-left md:text-center space-y-0.5">
              <span className="text-xs font-bold uppercase tracking-wider opacity-85 block">
                Nomor Terakhir Agenda Utama
              </span>
              <div className="text-base font-bold font-mono tabular-nums tracking-tight break-all">
                {lastMainDisplay.nomorLengkap}
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleCopy(lastMainDisplay.nomorLengkap)}
              className="md:hidden h-9 px-3 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-semibold flex items-center gap-1.5 shrink-0"
            >
              <Copy size={14} /> Salin
            </button>
          </div>
        )}
      </div>

      {/* Quick Summary Strip */}
      {summary && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 print:hidden">
          <div className="p-3 rounded-2xl bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31]">
            <div className="text-[11px] font-semibold text-[#4A6156] dark:text-[#9BB2A7]">Surat Keluar {summary.tahunAktif}</div>
            <div className="text-lg font-bold text-[#0F1F18] dark:text-[#EDF4F0] tabular-nums">{summary.totalKeluarTahunIni}</div>
          </div>
          <div className="p-3 rounded-2xl bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31]">
            <div className="text-[11px] font-semibold text-[#4A6156] dark:text-[#9BB2A7]">Surat Masuk {summary.tahunAktif}</div>
            <div className="text-lg font-bold text-[#0F1F18] dark:text-[#EDF4F0] tabular-nums">{summary.totalMasukTahunIni}</div>
          </div>
          <div className="p-3 rounded-2xl bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31]">
            <div className="text-[11px] font-semibold text-[#4A6156] dark:text-[#9BB2A7]">Menunggu Disposisi</div>
            <div className="text-lg font-bold text-amber-600 dark:text-amber-400 tabular-nums">{summary.belumDisposisiCount}</div>
          </div>
          <div className="p-3 rounded-2xl bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31]">
            <div className="text-[11px] font-semibold text-[#4A6156] dark:text-[#9BB2A7]">Nomor SK Terakhir</div>
            <div className="text-xs sm:text-sm font-bold font-mono text-[#059669] dark:text-[#34D399] truncate mt-1">
              {summary.lastSkSurat?.nomorLengkap || '-'}
            </div>
          </div>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex flex-col md:flex-row justify-between items-stretch md:items-center gap-2.5 print:hidden">
        <div className="flex flex-wrap gap-2 w-full md:w-auto">
          {isTuAdmin && (
            <button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              className="min-h-[44px] sm:min-h-[40px] px-3.5 py-2 bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl shadow-xs text-xs font-semibold text-[#0F1F18] dark:text-[#EDF4F0] hover:border-[#059669]/50 transition-colors flex items-center gap-2"
            >
              <Settings size={15} className="text-[#059669]" /> Pengaturan PMA
            </button>
          )}
          <button
            type="button"
            onClick={handleExport}
            className="min-h-[44px] sm:min-h-[40px] px-3.5 py-2 bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl shadow-xs text-xs font-semibold text-[#0F1F18] dark:text-[#EDF4F0] hover:border-[#059669]/50 transition-colors flex items-center gap-2"
          >
            🖨️ Export Excel
          </button>
          <button
            type="button"
            onClick={() => handlePrintAgenda(activeTab)}
            className="min-h-[44px] sm:min-h-[40px] px-3.5 py-2 bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl shadow-xs text-xs font-semibold text-[#0F1F18] dark:text-[#EDF4F0] hover:border-[#059669]/50 transition-colors flex items-center gap-2"
          >
            <BookOpen size={15} className="text-[#059669]" /> Cetak Buku Agenda
          </button>
          <button
            type="button"
            onClick={() => setMockupTarget({ open: true, surat: lastMainDisplay || suratKeluars[0] || null })}
            className="min-h-[44px] sm:min-h-[40px] px-3.5 py-2 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 rounded-xl shadow-xs text-xs font-semibold text-amber-800 dark:text-amber-200 hover:bg-amber-100/70 transition-colors flex items-center gap-2"
          >
            <FileCode2 size={15} /> Mockup Draf &amp; QR TTE
          </button>
          {(activeTab === 'keluar' || isTuAdmin) && (
            <button
              type="button"
              onClick={() => {
                if (activeTab === 'keluar') {
                  setResultNomor(null);
                  setIsModalOpen(true);
                } else {
                  setIsMasukModalOpen(true);
                }
              }}
              className="hidden md:inline-flex min-h-[40px] px-4 py-2 bg-[#059669] hover:bg-[#047857] text-white rounded-xl shadow-sm text-xs font-semibold transition-all active:scale-95 items-center gap-2"
            >
              {activeTab === 'keluar' ? '+ Ambil Nomor Baru' : '+ Catat Surat Masuk'}
            </button>
          )}
        </div>
      </div>

      {resultNomor && (
        <div className="p-4 md:p-5 bg-gradient-to-r from-[#D1FAE5]/70 to-emerald-50 dark:from-[#182921] dark:to-[#121D18] border border-[#059669]/30 rounded-2xl flex items-center justify-between gap-3 print:hidden">
          <div className="min-w-0">
            <p className="text-xs md:text-sm text-[#065F46] dark:text-[#A7F3D0] font-semibold mb-1">
              Nomor Resmi Berhasil Diamankan!
            </p>
            <p className="text-lg md:text-2xl font-bold font-mono text-[#0F1F18] dark:text-[#EDF4F0] tabular-nums break-all">
              {resultNomor}
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleCopy(resultNomor)}
            className="w-11 h-11 shrink-0 flex items-center justify-center rounded-xl bg-white dark:bg-[#0A110E] shadow-sm hover:shadow-md transition-shadow text-[#059669]"
            title="Salin Nomor"
            aria-label="Salin Nomor Surat"
          >
            <Copy size={18} />
          </button>
        </div>
      )}

      {/* Tabs, Filter Keamanan & Search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white dark:bg-[#121D18] p-3.5 rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] shadow-sm print:hidden">
        <div className="flex gap-2 overflow-x-auto hide-scrollbar">
          <button
            type="button"
            onClick={() => setActiveTab('keluar')}
            className={`min-h-[44px] sm:min-h-[38px] px-4 rounded-full font-semibold text-xs md:text-sm whitespace-nowrap transition-all ${
              activeTab === 'keluar'
                ? 'bg-[#059669] text-white shadow-sm'
                : 'bg-[#F2F6F4] dark:bg-[#0A110E] text-[#4A6156] dark:text-[#9BB2A7]'
            }`}
          >
            Buku Ekspedisi Keluar ({filteredSuratKeluar.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('masuk')}
            className={`min-h-[44px] sm:min-h-[38px] px-4 rounded-full font-semibold text-xs md:text-sm whitespace-nowrap transition-all ${
              activeTab === 'masuk'
                ? 'bg-[#059669] text-white shadow-sm'
                : 'bg-[#F2F6F4] dark:bg-[#0A110E] text-[#4A6156] dark:text-[#9BB2A7]'
            }`}
          >
            Surat Masuk &amp; Disposisi ({filteredSuratMasuk.length})
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 w-full lg:w-auto">
          <select
            value={derajatFilter}
            onChange={(e) => setDerajatFilter(e.target.value)}
            aria-label="Filter Klasifikasi Keamanan"
            className="min-h-[44px] sm:min-h-[38px] px-3 py-2 bg-[#F2F6F4] dark:bg-[#0A110E] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl text-xs font-semibold text-[#0F1F18] dark:text-[#EDF4F0] outline-none focus:border-[#059669]"
          >
            <option value="ALL">Semua Derajat (B/T/R/SR)</option>
            <option value="B">Biasa (B)</option>
            <option value="T">Terbatas (T)</option>
            <option value="R">Rahasia (R)</option>
            <option value="SR">Sangat Rahasia (SR)</option>
          </select>

          <div className="relative group flex-1 sm:w-64">
            <SearchIcon
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[#4A6156] dark:text-[#9BB2A7] group-focus-within:text-[#059669] transition-colors"
              size={16}
            />
            <input
              type="text"
              placeholder="Cari nomor, KKA, perihal..."
              className="w-full min-h-[44px] sm:min-h-[38px] pl-9 pr-4 py-2 bg-[#F2F6F4] dark:bg-[#0A110E] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl text-base md:text-sm text-[#0F1F18] dark:text-[#EDF4F0] focus:ring-2 focus:ring-[#059669]/20 focus:border-[#059669] outline-none transition-all"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>
      </div>

      {!isLeadershipOrTu && (
        <div className="px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-[#121D18] border border-slate-200 dark:border-[#273B31] text-xs text-[#4A6156] dark:text-[#9BB2A7] flex items-center gap-2 print:hidden">
          <Shield size={14} className="text-[#059669] shrink-0" />
          <span>
            Sesuai PMA 12/2026 Bab IV, arsip berklasifikasi <strong>Terbatas (T)</strong>, <strong>Rahasia (R)</strong>, dan <strong>Sangat Rahasia (SR)</strong> hanya ditampilkan kepada pimpinan, petugas TU berwenang, pembuat nomor, atau penerima disposisi.
          </span>
        </div>
      )}

      {uploadProgress > 0 && (
        <div className="fixed top-0 left-0 right-0 z-[9999] bg-white dark:bg-[#121D18] border-b border-[#DCE5E0] dark:border-[#273B31] shadow-lg p-4 print:hidden">
          <div className="max-w-7xl mx-auto space-y-2">
            <div className="flex justify-between items-center text-sm">
              <span className="font-medium text-[#059669] dark:text-[#34D399] flex items-center gap-2">
                <div className="w-2 h-2 bg-[#059669] rounded-full animate-pulse" />
                Sedang Mengunggah Dokumen E-Office...
              </span>
              <span className="font-bold text-[#0F1F18] dark:text-[#EDF4F0] tabular-nums">{uploadProgress}%</span>
            </div>
            <div className="w-full bg-[#F2F6F4] dark:bg-[#182921] rounded-full h-2 overflow-hidden">
              <div className="bg-[#059669] h-full transition-all duration-300 ease-out" style={{ width: `${uploadProgress}%` }} />
            </div>
          </div>
        </div>
      )}

      {/* Tab Content: Surat Keluar */}
      {activeTab === 'keluar' && (
        <div className="space-y-3 print:hidden">
          <div className="bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-2xl p-3.5 shadow-sm">
            <DataTableToolbar
              data={filteredSuratKeluar}
              columns={[
                { header: 'No. Urut', key: 'nomorUrut', transform: (v) => String(v || '-') },
                { header: 'Derajat', key: 'derajatKode', transform: (v) => v || 'B' },
                { header: 'Nomor Lengkap', key: 'nomorLengkap', transform: (v) => v || '-' },
                { header: 'Perihal', key: 'perihal', transform: (v) => v || '-' },
                { header: 'Tujuan', key: 'tujuan', transform: (v) => v || '-' },
                { header: 'Tanggal', key: 'tanggalGenerate', transform: (v) => (v ? new Date(v).toLocaleDateString('id-ID') : '-') },
              ]}
              fileName="Surat_Keluar_PMA12"
              title="Buku Ekspedisi Surat Keluar"
              entriesPerPage={filteredSuratKeluar.length}
              onEntriesPerPageChange={() => {}}
              totalEntries={filteredSuratKeluar.length}
            />
          </div>

          <ResponsiveDataView
            data={filteredSuratKeluar}
            keyExtractor={(surat) => surat.id}
            onOpenActions={(surat) => setActionSurat({ tipe: 'keluar', item: surat })}
            itemLabel="surat keluar"
            emptyState={
              <div className="py-6 text-center text-sm text-[#4A6156] dark:text-[#9BB2A7]">
                Data surat keluar tidak ditemukan.
              </div>
            }
            columns={[
              {
                header: 'Urut & Derajat',
                render: (surat) => {
                  const deg = getDerajatMeta(surat.derajatKode);
                  return (
                    <div className="space-y-1">
                      <span className="font-mono text-xs font-bold text-[#0F1F18] dark:text-[#EDF4F0] tabular-nums block">
                        #{surat.nomorUrut || '-'}
                      </span>
                      <span className={`inline-block px-2 py-0.5 rounded-md border text-[10px] font-bold ${deg.badgeClass}`}>
                        {deg.code}
                      </span>
                    </div>
                  );
                },
              },
              {
                header: 'Nomor Lengkap',
                render: (surat) => (
                  <div className="space-y-1">
                    <div className="font-mono font-semibold text-[#059669] dark:text-[#34D399] tabular-nums">
                      {surat.nomorLengkap}
                    </div>
                    <div className="flex flex-wrap gap-1 text-[10px] text-[#4A6156] dark:text-[#9BB2A7]">
                      {surat.jenis_surats?.kodeJenis && (
                        <span className="px-1.5 py-0.5 rounded bg-[#F2F6F4] dark:bg-[#182921] font-semibold">
                          {surat.jenis_surats.kodeJenis}
                        </span>
                      )}
                      {surat.mandatJenis && surat.mandatJenis !== 'langsung' && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 font-bold">
                          {surat.mandatJenis === 'an' ? 'a.n.' : surat.mandatJenis}
                        </span>
                      )}
                      {surat.nomorSalinan && (
                        <span className="px-1.5 py-0.5 rounded bg-rose-50 dark:bg-rose-950/40 text-rose-700 font-bold">
                          {surat.nomorSalinan}
                        </span>
                      )}
                    </div>
                  </div>
                ),
              },
              {
                header: 'Perihal & Tujuan',
                render: (surat) => (
                  <div>
                    <p className="font-medium text-[#0F1F18] dark:text-[#EDF4F0]">{surat.perihal}</p>
                    <p className="text-xs text-[#4A6156] dark:text-[#9BB2A7]">
                      {surat.tujuan || '-'} {surat.sifat && surat.sifat !== 'Biasa' ? `• ${surat.sifat}` : ''}
                    </p>
                  </div>
                ),
              },
              {
                header: 'Tanggal',
                className: 'text-xs text-[#4A6156] dark:text-[#9BB2A7] tabular-nums',
                render: (surat) => new Date(surat.tanggalGenerate).toLocaleDateString('id-ID'),
              },
              {
                header: 'Petugas',
                render: (surat) =>
                  surat.pengambil ? (
                    <div className="flex flex-col">
                      <span className="text-[#0F1F18] dark:text-[#EDF4F0] font-medium text-xs">{surat.pengambil.name}</span>
                      <span className="text-[10px] uppercase font-bold text-[#059669] dark:text-[#34D399]">
                        {surat.pengambil.role}
                      </span>
                    </div>
                  ) : (
                    <span className="text-[#4A6156] dark:text-[#9BB2A7] italic text-xs">Sistem</span>
                  ),
              },
              {
                header: 'Aksi',
                align: 'center',
                render: (surat) => {
                  const fileFullUrl = resolveEofficeFileUrl(surat.fileUrl);
                  return (
                    <div className="flex items-center justify-center gap-1" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => handleCopy(surat.nomorLengkap)}
                        className="h-9 px-2.5 bg-[#D1FAE5] dark:bg-[#182921] text-[#065F46] dark:text-[#A7F3D0] rounded-lg hover:bg-[#A7F3D0]/80 transition-colors font-semibold text-xs whitespace-nowrap"
                      >
                        Salin
                      </button>
                      <button
                        type="button"
                        onClick={() => setMockupTarget({ open: true, surat })}
                        className="h-9 w-9 inline-flex items-center justify-center rounded-lg hover:bg-amber-50 dark:hover:bg-amber-950/30 text-amber-600"
                        title="Pratinjau Draf & QR TTE (Mockup)"
                        aria-label="Mockup Draf"
                      >
                        <FileCode2 size={15} />
                      </button>
                      {(isTuAdmin || surat.userIdPengambil === user?.id) && (
                        <>
                          <button type="button" onClick={() => handleEdit('keluar', surat)} className="h-9 w-9 inline-flex items-center justify-center rounded-lg hover:bg-blue-50 dark:hover:bg-blue-950/30 text-blue-600" title="Edit" aria-label="Edit Surat">
                            <Pencil size={15} />
                          </button>
                          <button type="button" onClick={() => handleUploadClick('keluar', surat.id)} className="h-9 w-9 inline-flex items-center justify-center rounded-lg hover:bg-amber-50 dark:hover:bg-amber-950/30 text-amber-600" title="Upload Arsip PDF" aria-label="Upload PDF">
                            <Upload size={15} />
                          </button>
                          <button type="button" onClick={() => handleDelete('keluar', surat.id, surat.nomorLengkap)} className="h-9 w-9 inline-flex items-center justify-center rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 text-red-600" title="Hapus" aria-label="Hapus Surat">
                            <Trash2 size={15} />
                          </button>
                        </>
                      )}
                      {fileFullUrl && (
                        <a href={fileFullUrl} target="_blank" rel="noreferrer" className="h-9 w-9 inline-flex items-center justify-center rounded-lg hover:bg-emerald-50 dark:hover:bg-emerald-950/30 text-[#059669]" title="Lihat Dokumen" aria-label="Lihat Dokumen">
                          <Eye size={15} />
                        </a>
                      )}
                    </div>
                  );
                },
              },
            ]}
            renderMobileCard={(surat) => {
              const deg = getDerajatMeta(surat.derajatKode);
              return (
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${deg.badgeClass}`}>
                          {deg.code}
                        </span>
                        <span className="inline-block font-mono text-xs font-bold px-2.5 py-0.5 rounded-lg bg-[#D1FAE5] dark:bg-[#182921] text-[#065F46] dark:text-[#A7F3D0] tabular-nums break-all">
                          {surat.nomorLengkap}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-[#0F1F18] dark:text-[#EDF4F0] mt-1.5">{surat.perihal}</p>
                      <p className="text-xs text-[#4A6156] dark:text-[#9BB2A7] mt-0.5">Tujuan: {surat.tujuan || '-'}</p>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCopy(surat.nomorLengkap);
                      }}
                      className="h-9 w-9 shrink-0 inline-flex items-center justify-center rounded-xl bg-[#F2F6F4] dark:bg-[#182921] text-[#059669]"
                      title="Salin Nomor"
                      aria-label="Salin Nomor"
                    >
                      <Copy size={15} />
                    </button>
                  </div>
                  <div className="flex items-center justify-between text-xs text-[#4A6156] dark:text-[#9BB2A7] pt-1 border-t border-[#DCE5E0]/60 dark:border-[#273B31]/60 tabular-nums">
                    <span>{surat.pengambil?.name || 'Sistem'}</span>
                    <span>{new Date(surat.tanggalGenerate).toLocaleDateString('id-ID')}</span>
                  </div>
                </div>
              );
            }}
          />
        </div>
      )}

      {/* Tab Content: Surat Masuk */}
      {activeTab === 'masuk' && (
        <div className="space-y-3 print:hidden">
          <div className="bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-2xl p-3.5 shadow-sm">
            <DataTableToolbar
              data={filteredSuratMasuk}
              columns={[
                { header: 'No. Agenda', key: 'nomorAgenda', transform: (v) => v || '-' },
                { header: 'Tgl Terima', key: 'tanggalDiterima', transform: (v) => (v ? new Date(v).toLocaleDateString('id-ID') : '-') },
                { header: 'Derajat', key: 'derajat', transform: (v) => v || 'B' },
                { header: 'Pengirim', key: 'pengirim', transform: (v) => v || '-' },
                { header: 'No. Surat Asli', key: 'nomorSuratAsli', transform: (v) => v || '-' },
                { header: 'Perihal', key: 'perihal', transform: (v) => v || '-' },
                { header: 'Disposisi', key: 'statusDisposisi', transform: (v) => v || 'menunggu' },
              ]}
              fileName="Surat_Masuk_PMA12"
              title="Registrasi Surat Masuk & Disposisi"
              entriesPerPage={filteredSuratMasuk.length}
              onEntriesPerPageChange={() => {}}
              totalEntries={filteredSuratMasuk.length}
            />
          </div>

          <ResponsiveDataView
            data={filteredSuratMasuk}
            keyExtractor={(surat) => surat.id}
            onOpenActions={(surat) => setActionSurat({ tipe: 'masuk', item: surat })}
            itemLabel="surat masuk"
            emptyState={
              <div className="py-6 text-center text-sm text-[#4A6156] dark:text-[#9BB2A7]">
                Data surat masuk tidak ditemukan.
              </div>
            }
            columns={[
              {
                header: 'Agenda & Derajat',
                render: (surat) => {
                  const deg = getDerajatMeta(surat.derajat);
                  return (
                    <div className="space-y-1">
                      <div className="font-mono font-bold text-[#059669] dark:text-[#34D399] tabular-nums">{surat.nomorAgenda}</div>
                      <div className="flex items-center gap-1">
                        <span className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${deg.badgeClass}`}>{deg.code}</span>
                        <span className="text-[10px] text-[#4A6156] dark:text-[#9BB2A7]">{surat.statusDokumen || 'Asli'}</span>
                      </div>
                    </div>
                  );
                },
              },
              {
                header: 'Asal & No. Surat Asli',
                render: (surat) => (
                  <div>
                    <p className="font-medium text-[#0F1F18] dark:text-[#EDF4F0]">{surat.pengirim}</p>
                    <p className="text-xs text-[#4A6156] dark:text-[#9BB2A7] font-mono">{surat.nomorSuratAsli}</p>
                  </div>
                ),
              },
              {
                header: 'Perihal & Disposisi',
                render: (surat) => {
                  const statusDisp = surat.statusDisposisi || 'menunggu';
                  return (
                    <div className="space-y-1 max-w-xs">
                      <p className="text-[#0F1F18] dark:text-[#EDF4F0] line-clamp-2">{surat.perihal}</p>
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                        <span
                          className={`px-2 py-0.5 rounded-full font-bold uppercase ${
                            statusDisp === 'selesai'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : statusDisp === 'didisposisikan' || statusDisp === 'diproses'
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                              : 'bg-gray-100 text-gray-700 dark:bg-[#182921] dark:text-gray-300'
                          }`}
                        >
                          {statusDisp}
                        </span>
                        {surat.unitTujuan && (
                          <span className="text-[#4A6156] dark:text-[#9BB2A7] truncate max-w-[160px]">→ {surat.unitTujuan}</span>
                        )}
                      </div>
                    </div>
                  );
                },
              },
              {
                header: 'Tgl Terima',
                className: 'text-xs text-[#4A6156] dark:text-[#9BB2A7] tabular-nums',
                render: (surat) => new Date(surat.tanggalDiterima).toLocaleDateString('id-ID'),
              },
              {
                header: 'Aksi',
                align: 'center',
                render: (surat) => {
                  const fileFullUrl = resolveEofficeFileUrl(surat.fileUrl);
                  const isAssignedRecipient =
                    Array.isArray(surat.disposisiLogs) &&
                    surat.disposisiLogs.some((l: any) => Array.isArray(l.kepadaUserIds) && l.kepadaUserIds.includes(user?.id));
                  return (
                    <div className="flex items-center justify-center gap-1" onClick={(e) => e.stopPropagation()}>
                      {(isDisposisiCreator || isLeadershipOrTu || isAssignedRecipient) && (
                        <button
                          type="button"
                          onClick={() => setDisposisiTarget(surat)}
                          className="h-9 px-2.5 bg-[#EAF4EF] dark:bg-[#182921] text-[#059669] dark:text-[#34D399] rounded-lg hover:bg-[#D1FAE5] transition-colors text-xs font-semibold flex items-center gap-1"
                          title="Disposisi Digital"
                        >
                          <Send size={13} /> Disposisi
                        </button>
                      )}
                      {isLeadershipOrTu && (
                        <button
                          type="button"
                          onClick={() => handlePrintDisposisi(surat)}
                          className="h-9 w-9 inline-flex items-center justify-center rounded-lg bg-[#F2F6F4] dark:bg-[#182921] text-[#0F1F18] dark:text-[#EDF4F0] hover:bg-[#D1FAE5] hover:text-[#065F46] transition-colors"
                          title="Cetak Lembar Disposisi"
                          aria-label="Cetak Disposisi"
                        >
                          <Printer size={14} />
                        </button>
                      )}
                      {isTuAdmin && (
                        <>
                          <button type="button" onClick={() => handleEdit('masuk', surat)} className="h-9 w-9 inline-flex items-center justify-center rounded-lg hover:bg-blue-50 dark:hover:bg-blue-950/30 text-blue-600" title="Edit" aria-label="Edit Surat">
                            <Pencil size={15} />
                          </button>
                          <button type="button" onClick={() => handleUploadClick('masuk', surat.id)} className="h-9 w-9 inline-flex items-center justify-center rounded-lg hover:bg-amber-50 dark:hover:bg-amber-950/30 text-amber-600" title="Upload Arsip PDF" aria-label="Upload PDF">
                            <Upload size={15} />
                          </button>
                          <button type="button" onClick={() => handleDelete('masuk', surat.id, surat.nomorAgenda)} className="h-9 w-9 inline-flex items-center justify-center rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 text-red-600" title="Hapus" aria-label="Hapus Surat">
                            <Trash2 size={15} />
                          </button>
                        </>
                      )}
                      {fileFullUrl && (
                        <a href={fileFullUrl} target="_blank" rel="noreferrer" className="h-9 w-9 inline-flex items-center justify-center rounded-lg hover:bg-emerald-50 dark:hover:bg-emerald-950/30 text-[#059669]" title="Lihat Dokumen" aria-label="Lihat Dokumen">
                          <Eye size={15} />
                        </a>
                      )}
                    </div>
                  );
                },
              },
            ]}
            renderMobileCard={(surat) => {
              const deg = getDerajatMeta(surat.derajat);
              return (
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${deg.badgeClass}`}>{deg.code}</span>
                        <span className="inline-block font-mono text-xs font-bold px-2.5 py-0.5 rounded-lg bg-[#D1FAE5] dark:bg-[#182921] text-[#065F46] dark:text-[#A7F3D0] tabular-nums">
                          {surat.nomorAgenda}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-amber-100/80 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 text-[10px] font-bold uppercase">
                          {surat.statusDisposisi || 'menunggu'}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-[#0F1F18] dark:text-[#EDF4F0] mt-1.5">{surat.perihal}</p>
                      <p className="text-xs text-[#4A6156] dark:text-[#9BB2A7] mt-0.5">Dari: {surat.pengirim}</p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-xs text-[#4A6156] dark:text-[#9BB2A7] pt-1 border-t border-[#DCE5E0]/60 dark:border-[#273B31]/60 tabular-nums">
                    <span className="font-mono truncate max-w-[180px]">{surat.nomorSuratAsli}</span>
                    <span>{new Date(surat.tanggalDiterima).toLocaleDateString('id-ID')}</span>
                  </div>
                </div>
              );
            }}
          />
        </div>
      )}

      {/* Contextual Mobile FAB */}
      {(activeTab === 'keluar' || isTuAdmin) && (
        <button
          type="button"
          onClick={() => {
            if (activeTab === 'keluar') {
              setResultNomor(null);
              setIsModalOpen(true);
            } else {
              setIsMasukModalOpen(true);
            }
          }}
          className="md:hidden fixed right-4 bottom-[86px] z-30 h-14 px-4 rounded-2xl bg-[#059669] hover:bg-[#047857] text-white shadow-lg shadow-emerald-900/25 flex items-center gap-2 font-semibold text-sm active:scale-95 transition-transform print:hidden"
          aria-label={activeTab === 'keluar' ? 'Ambil Nomor Baru' : 'Catat Surat Masuk'}
        >
          <Plus size={18} /> {activeTab === 'keluar' ? 'Nomor' : 'Surat'}
        </button>
      )}

      {/* Action Sheet */}
      <ActionSheet
        isOpen={!!actionSurat}
        onClose={() => setActionSurat(null)}
        title={
          actionSurat?.tipe === 'keluar'
            ? actionSurat.item.nomorLengkap || 'Surat Keluar'
            : actionSurat?.item.nomorAgenda || 'Surat Masuk'
        }
        subtitle={actionSurat?.item.perihal}
        items={
          actionSurat
            ? [
                ...(actionSurat.tipe === 'keluar'
                  ? [
                      {
                        id: 'copy',
                        label: 'Salin Nomor Surat',
                        description: actionSurat.item.nomorLengkap,
                        icon: <Copy size={18} />,
                        variant: 'primary' as const,
                        onClick: () => handleCopy(actionSurat.item.nomorLengkap),
                      },
                      {
                        id: 'mockup',
                        label: 'Pratinjau Draf & QR TTE (Mockup)',
                        description: 'Simulasi tata naskah PMA 12/2026',
                        icon: <FileCode2 size={18} />,
                        onClick: () => setMockupTarget({ open: true, surat: actionSurat.item }),
                      },
                    ]
                  : []),
                ...(actionSurat.item.fileUrl
                  ? [
                      {
                        id: 'view-file',
                        label: 'Lihat Dokumen Arsip',
                        description: 'Buka lampiran surat',
                        icon: <Eye size={18} />,
                        onClick: () => window.open(resolveEofficeFileUrl(actionSurat.item.fileUrl), '_blank'),
                      },
                    ]
                  : []),
                ...(actionSurat.tipe === 'masuk' &&
                (isDisposisiCreator ||
                  isLeadershipOrTu ||
                  (Array.isArray(actionSurat.item.disposisiLogs) &&
                    actionSurat.item.disposisiLogs.some(
                      (l: any) => Array.isArray(l.kepadaUserIds) && l.kepadaUserIds.includes(user?.id)
                    )))
                  ? [
                      {
                        id: 'disposisi',
                        label: 'Disposisi Digital & Tindak Lanjut',
                        description: 'Teruskan atau perbarui progres disposisi',
                        icon: <Send size={18} />,
                        variant: 'primary' as const,
                        onClick: () => setDisposisiTarget(actionSurat.item),
                      },
                    ]
                  : []),
                ...(actionSurat.tipe === 'masuk' && isLeadershipOrTu
                  ? [
                      {
                        id: 'print',
                        label: 'Cetak Lembar Disposisi',
                        description: 'Standar PMA 12/2026',
                        icon: <Printer size={18} />,
                        onClick: () => handlePrintDisposisi(actionSurat.item),
                      },
                    ]
                  : []),
                ...((actionSurat.tipe === 'keluar'
                  ? isTuAdmin || actionSurat.item.userIdPengambil === user?.id
                  : isTuAdmin)
                  ? [
                      {
                        id: 'edit',
                        label: 'Edit Surat',
                        description: 'Perbarui detail korespondensi',
                        icon: <Pencil size={18} />,
                        onClick: () => handleEdit(actionSurat.tipe, actionSurat.item),
                      },
                      {
                        id: 'upload',
                        label: 'Upload Arsip PDF',
                        description: 'Unggah pindaian dokumen resmi',
                        icon: <Upload size={18} />,
                        onClick: () => handleUploadClick(actionSurat.tipe, actionSurat.item.id),
                      },
                      {
                        id: 'delete',
                        label: 'Hapus Surat',
                        description: 'Hapus permanen data surat ini',
                        icon: <Trash2 size={18} />,
                        variant: 'danger' as const,
                        onClick: () =>
                          handleDelete(
                            actionSurat.tipe,
                            actionSurat.item.id,
                            actionSurat.tipe === 'keluar' ? actionSurat.item.nomorLengkap : actionSurat.item.nomorAgenda
                          ),
                      },
                    ]
                  : []),
              ]
            : []
        }
      />

      {/* Confirm Delete Surat */}
      <ConfirmSheet
        isOpen={!!deleteTarget}
        onClose={() => !deletingSurat && setDeleteTarget(null)}
        onConfirm={confirmDeleteSurat}
        title="Hapus Data Surat?"
        message={`Apakah Anda yakin ingin menghapus surat "${deleteTarget?.label || ''}"?`}
        confirmLabel="Ya, Hapus Surat"
        cancelLabel="Batal"
        variant="danger"
        isLoading={deletingSurat}
      />

      {/* Modals */}
      <GenerateSuratModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={(no) => {
          setResultNomor(no);
          refreshAll();
        }}
      />

      <CatatSuratMasukModal
        isOpen={isMasukModalOpen}
        onClose={() => setIsMasukModalOpen(false)}
        onSuccess={refreshAll}
      />

      <PengaturanEOfficeModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        onUpdated={refreshAll}
      />

      <EditSuratKeluarModal
        isOpen={isEditKeluarOpen}
        onClose={() => setIsEditKeluarOpen(false)}
        onSuccess={refreshAll}
        surat={selectedDataEdit}
      />

      <EditSuratMasukModal
        isOpen={isEditMasukOpen}
        onClose={() => setIsEditMasukOpen(false)}
        onSuccess={refreshAll}
        surat={selectedDataEdit}
      />

      <DisposisiMasukModal
        isOpen={!!disposisiTarget}
        onClose={() => setDisposisiTarget(null)}
        onSuccess={refreshAll}
        onPrint={handlePrintDisposisi}
        surat={disposisiTarget}
        canCreateDisposisi={isDisposisiCreator}
        currentUserId={user?.id}
      />

      <MockupGeneratorSuratModal
        isOpen={mockupTarget.open}
        onClose={() => setMockupTarget({ open: false, surat: null })}
        surat={mockupTarget.surat}
        eofficeSettings={eofficeSettings}
        canPersistParaf={Boolean(
          mockupTarget.surat?.id &&
            (isTuAdmin ||
              (mockupTarget.surat?.userIdPengambil &&
                mockupTarget.surat.userIdPengambil === user?.id))
        )}
        onSuccess={refreshAll}
      />

      {/* Print Views (Mutually Exclusive) */}
      {printMode === 'disposisi' && (
        <LembarDisposisiPrint ref={printRef} surat={selectedSuratPrint} eofficeSettings={eofficeSettings} />
      )}
      {printMode === 'agenda_keluar' && (
        <BukuAgendaPrint mode="keluar" rows={filteredSuratKeluar} eofficeSettings={eofficeSettings} />
      )}
      {printMode === 'agenda_masuk' && (
        <BukuAgendaPrint mode="masuk" rows={filteredSuratMasuk} eofficeSettings={eofficeSettings} />
      )}

      {/* Hidden File Input for Upload */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        className="hidden"
        accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx"
      />
    </div>
  );
};
