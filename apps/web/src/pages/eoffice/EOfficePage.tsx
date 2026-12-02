import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { apiClient, apiUpload } from '../../lib/api';
import { GenerateSuratModal } from './components/GenerateSuratModal';
import { CatatSuratMasukModal } from './components/CatatSuratMasukModal';
import { LembarDisposisiPrint } from './components/LembarDisposisiPrint';
import { PengaturanEOfficeModal } from './components/PengaturanEOfficeModal';
import { EditSuratKeluarModal } from './components/EditSuratKeluarModal';
import { EditSuratMasukModal } from './components/EditSuratMasukModal';
import { toast } from 'sonner';
import { Pencil, Trash2, Upload, Settings, Eye, Search as SearchIcon, Copy, Printer, Plus } from 'lucide-react';
import { DataTableToolbar } from '../../components/DataTableToolbar';
import { ResponsiveDataView } from '../../components/mobile/ResponsiveDataView';
import { ActionSheet } from '../../components/mobile/ActionSheet';
import { ConfirmSheet } from '../../components/mobile/ConfirmSheet';

export const EOfficePage = () => {
  const [activeTab, setActiveTab] = useState<'keluar' | 'masuk'>('keluar');
  const [suratKeluars, setSuratKeluars] = useState<any[]>([]);
  const [suratMasuks, setSuratMasuks] = useState<any[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isMasukModalOpen, setIsMasukModalOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [resultNomor, setResultNomor] = useState<string | null>(null);

  const [isEditKeluarOpen, setIsEditKeluarOpen] = useState(false);
  const [isEditMasukOpen, setIsEditMasukOpen] = useState(false);
  const [selectedDataEdit, setSelectedDataEdit] = useState<any>(null);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [searchQuery, setSearchQuery] = useState('');

  const [selectedSuratPrint, setSelectedSuratPrint] = useState<any>(null);
  const [uploadTarget, setUploadTarget] = useState<{ id: string, tipe: 'keluar' | 'masuk' } | null>(null);
  const [actionSurat, setActionSurat] = useState<{ tipe: 'keluar' | 'masuk'; item: any } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ tipe: 'keluar' | 'masuk'; id: string; label?: string } | null>(null);
  const [deletingSurat, setDeletingSurat] = useState(false);

  const { user, isAdmin } = useAuth();
  const isEofficeAdmin = isAdmin || user?.role === 'kepala_tu' || user?.role === 'pegawai_tu';
  const printRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchSuratKeluar = async () => {
    try {
      const res = await apiClient<any>('/eoffice/surat-keluar', { method: 'GET' });
      setSuratKeluars(Array.isArray(res) ? res : (res.data || []));
    } catch (err: any) {
      toast.error('Gagal mengambil data surat keluar');
    }
  };

  const fetchSuratMasuk = async () => {
    try {
      const res = await apiClient<any>('/eoffice/surat-masuk', { method: 'GET' });
      setSuratMasuks(Array.isArray(res) ? res : (res.data || []));
    } catch (err: any) {
      toast.error('Gagal mengambil data surat masuk');
    }
  };

  const handleExport = () => {
    const endpoint = activeTab === 'keluar' ? '/eoffice/surat-keluar/export' : '/eoffice/surat-masuk/export';
    window.open(`${import.meta.env.VITE_API_URL}${endpoint}`, '_blank');
    toast.success('Mengunduh rekap Excel...');
  };

  const handlePrintDisposisi = (surat: any) => {
    setSelectedSuratPrint(surat);
    setTimeout(() => {
      window.print();
    }, 300);
  };

  useEffect(() => {
    fetchSuratKeluar();
    fetchSuratMasuk();
  }, []);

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
      const tipe = deleteTarget.tipe;
      setDeleteTarget(null);
      tipe === 'keluar' ? fetchSuratKeluar() : fetchSuratMasuk();
    } catch (err: any) {
      toast.error('Gagal menghapus surat');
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

    const currentSurat = uploadTarget.tipe === 'keluar' 
      ? suratKeluars.find(s => s.id === uploadTarget.id)
      : suratMasuks.find(s => s.id === uploadTarget.id);
    
    const isUpdate = !!currentSurat?.fileUrl;

    const formData = new FormData();
    formData.append('file', file);

    const toastId = toast.loading(isUpdate ? 'Memperbarui dokumen...' : 'Mengunggah dokumen...');
    try {
      setUploadProgress(1); // Start showing bar
      await apiUpload(
        `/eoffice/surat-${uploadTarget.tipe}/${uploadTarget.id}/upload`, 
        formData,
        (percent) => setUploadProgress(percent)
      );
      toast.success(isUpdate ? 'Pembaruan file berhasil!' : 'Dokumen fisik berhasil diunggah!', { id: toastId });
      uploadTarget.tipe === 'keluar' ? fetchSuratKeluar() : fetchSuratMasuk();
    } catch (err: any) {
      toast.error('Gagal mengunggah dokumen: ' + err.message, { id: toastId });
    } finally {
      setTimeout(() => setUploadProgress(0), 300); // Small delay so user sees 100%
      setUploadTarget(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const filteredSuratKeluar = suratKeluars.filter(surat => 
    surat.nomorLengkap?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    surat.perihal?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    surat.tujuan?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredSuratMasuk = suratMasuks.filter(surat => 
    surat.nomorAgenda?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    surat.nomorSuratAsli?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    surat.pengirim?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    surat.perihal?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleEdit = (tipe: 'keluar' | 'masuk', surat: any) => {
    setSelectedDataEdit(surat);
    if (tipe === 'keluar') {
      setIsEditKeluarOpen(true);
    } else {
      setIsEditMasukOpen(true);
    }
  };

  const lastSurat = suratKeluars.length > 0 ? suratKeluars[suratKeluars.length - 1] : null;

  return (
    <div className="p-0 md:p-2 max-w-7xl mx-auto space-y-4 pb-20 md:pb-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-[#DCE5E0] dark:border-[#273B31] pb-4">
        <div className="text-left flex-1">
          <h2 className="text-xl md:text-2xl font-bold text-[#0F1F18] dark:text-[#EDF4F0] tracking-tight">
            Korespondensi Dinas
          </h2>
          <p className="text-[#4A6156] dark:text-[#9BB2A7] text-xs md:text-sm mt-0.5 max-w-md">
            Monitoring penomoran dan pengarsipan surat resmi secara real-time
          </p>
        </div>

        {lastSurat && (
          <div className="px-4 py-2.5 bg-[#059669] text-white rounded-2xl shadow-md border border-[#34D399]/40 w-full md:w-auto flex items-center justify-between md:block gap-3">
            <div className="text-left md:text-center space-y-0.5">
              <span className="text-xs font-bold uppercase tracking-wider opacity-85 block">Nomor Terakhir</span>
              <div className="text-base font-bold font-mono tabular-nums tracking-tight">
                {lastSurat.nomorLengkap}
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleCopy(lastSurat.nomorLengkap)}
              className="md:hidden h-9 px-3 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-semibold flex items-center gap-1.5"
            >
              <Copy size={14} /> Salin
            </button>
          </div>
        )}
      </div>

      <div className="flex flex-col md:flex-row justify-start items-stretch md:items-center gap-2.5">
        <div className="flex flex-wrap gap-2 w-full md:w-auto">
          {isEofficeAdmin && (
            <button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              className="min-h-[44px] sm:min-h-[40px] px-3.5 py-2 bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl shadow-xs text-xs font-semibold text-[#0F1F18] dark:text-[#EDF4F0] hover:border-[#059669]/50 transition-colors flex items-center gap-2"
            >
              <Settings size={15} className="text-[#059669]" /> Pengaturan E-Office
            </button>
          )}
          <button
            type="button"
            onClick={handleExport}
            className="min-h-[44px] sm:min-h-[40px] px-3.5 py-2 bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl shadow-xs text-xs font-semibold text-[#0F1F18] dark:text-[#EDF4F0] hover:border-[#059669]/50 transition-colors flex items-center gap-2"
          >
            🖨️ Export Rekap (Excel)
          </button>
          {(activeTab === 'keluar' || isEofficeAdmin) && (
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
        <div className="p-4 md:p-5 bg-gradient-to-r from-[#D1FAE5]/70 to-emerald-50 dark:from-[#182921] dark:to-[#121D18] border border-[#059669]/30 rounded-2xl flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs md:text-sm text-[#065F46] dark:text-[#A7F3D0] font-semibold mb-1">Nomor Anda Berhasil Diamankan!</p>
            <p className="text-lg md:text-2xl font-bold font-mono text-[#0F1F18] dark:text-[#EDF4F0] tabular-nums break-all">{resultNomor}</p>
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

      {/* Tabs & Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white dark:bg-[#121D18] p-3.5 rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] shadow-sm">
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
            Buku Ekspedisi Keluar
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
            Registrasi Surat Masuk
          </button>
        </div>

        {/* Search Input */}
        <div className="relative group w-full md:w-72">
          <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 text-[#4A6156] dark:text-[#9BB2A7] group-focus-within:text-[#059669] transition-colors" size={16} />
          <input
            type="text"
            placeholder="Cari arsip surat..."
            className="w-full min-h-[44px] sm:min-h-[38px] pl-9 pr-4 py-2 bg-[#F2F6F4] dark:bg-[#0A110E] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl text-base md:text-sm text-[#0F1F18] dark:text-[#EDF4F0] focus:ring-2 focus:ring-[#059669]/20 focus:border-[#059669] outline-none transition-all"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {uploadProgress > 0 && (
        <div className="fixed top-0 left-0 right-0 z-[9999] bg-white dark:bg-[#121D18] border-b border-[#DCE5E0] dark:border-[#273B31] shadow-lg p-4 animate-in slide-in-from-top duration-300">
          <div className="max-w-7xl mx-auto space-y-2">
            <div className="flex justify-between items-center text-sm">
              <span className="font-medium text-[#059669] dark:text-[#34D399] flex items-center gap-2">
                <div className="w-2 h-2 bg-[#059669] rounded-full animate-pulse"></div>
                Sedang Mengunggah Dokumen E-Office...
              </span>
              <span className="font-bold text-[#0F1F18] dark:text-[#EDF4F0] tabular-nums">{uploadProgress}%</span>
            </div>
            <div className="w-full bg-[#F2F6F4] dark:bg-[#182921] rounded-full h-2 overflow-hidden">
              <div
                className="bg-[#059669] h-full transition-all duration-300 ease-out"
                style={{ width: `${uploadProgress}%` }}
              ></div>
            </div>
          </div>
        </div>
      )}

      {/* Tab Content */}
      {activeTab === 'keluar' && (
        <div className="space-y-3">
          <div className="bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-2xl p-3.5 shadow-sm">
            <DataTableToolbar
              data={filteredSuratKeluar}
              columns={[
                { header: 'No. Urut', key: 'nomorUrut', transform: (v) => String(v || '-') },
                { header: 'Nomor Lengkap', key: 'nomorLengkap', transform: (v) => v || '-' },
                { header: 'Perihal', key: 'perihal', transform: (v) => v || '-' },
                { header: 'Tujuan', key: 'tujuan', transform: (v) => v || '-' },
                { header: 'Tanggal', key: 'tanggalGenerate', transform: (v) => v ? new Date(v).toLocaleDateString('id-ID') : '-' },
              ]}
              fileName="Surat_Keluar"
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
                header: 'No. Urut',
                className: 'font-mono text-xs text-[#4A6156] dark:text-[#9BB2A7] tabular-nums',
                render: (surat) => surat.nomorUrut || '-',
              },
              {
                header: 'Nomor Lengkap',
                className: 'font-mono font-semibold text-[#059669] dark:text-[#34D399] tabular-nums',
                render: (surat) => surat.nomorLengkap,
              },
              {
                header: 'Perihal & Tujuan',
                render: (surat) => (
                  <div>
                    <p className="font-medium text-[#0F1F18] dark:text-[#EDF4F0]">{surat.perihal}</p>
                    <p className="text-xs text-[#4A6156] dark:text-[#9BB2A7]">{surat.tujuan || '-'}</p>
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
                      <span className="text-xs uppercase font-bold text-[#059669] dark:text-[#34D399]">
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
                render: (surat) => (
                  <div className="flex items-center justify-center gap-1" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => handleCopy(surat.nomorLengkap)}
                      className="h-9 px-2.5 bg-[#D1FAE5] dark:bg-[#182921] text-[#065F46] dark:text-[#A7F3D0] rounded-lg hover:bg-[#A7F3D0]/80 transition-colors font-semibold text-xs whitespace-nowrap"
                    >
                      Salin
                    </button>
                    {(isEofficeAdmin || surat.userIdPengambil === user?.id) && (
                      <>
                        <button type="button" onClick={() => handleEdit('keluar', surat)} className="h-9 w-9 inline-flex items-center justify-center rounded-lg hover:bg-blue-50 dark:hover:bg-blue-950/30 text-blue-600" title="Edit" aria-label="Edit Surat"><Pencil size={15} /></button>
                        <button type="button" onClick={() => handleUploadClick('keluar', surat.id)} className="h-9 w-9 inline-flex items-center justify-center rounded-lg hover:bg-amber-50 dark:hover:bg-amber-950/30 text-amber-600" title="Upload Arsip PDF" aria-label="Upload PDF"><Upload size={15} /></button>
                        <button type="button" onClick={() => handleDelete('keluar', surat.id, surat.nomorLengkap)} className="h-9 w-9 inline-flex items-center justify-center rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 text-red-600" title="Hapus" aria-label="Hapus Surat"><Trash2 size={15} /></button>
                      </>
                    )}
                    {surat.fileUrl && (
                      <a href={surat.fileUrl} target="_blank" rel="noreferrer" className="h-9 w-9 inline-flex items-center justify-center rounded-lg hover:bg-emerald-50 dark:hover:bg-emerald-950/30 text-[#059669]" title="Lihat Dokumen" aria-label="Lihat Dokumen">
                        <Eye size={15} />
                      </a>
                    )}
                  </div>
                ),
              },
            ]}
            renderMobileCard={(surat) => (
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="inline-block font-mono text-xs font-bold px-2.5 py-0.5 rounded-lg bg-[#D1FAE5] dark:bg-[#182921] text-[#065F46] dark:text-[#A7F3D0] tabular-nums">
                      {surat.nomorLengkap}
                    </span>
                    <p className="text-sm font-semibold text-[#0F1F18] dark:text-[#EDF4F0] mt-1.5">
                      {surat.perihal}
                    </p>
                    <p className="text-xs text-[#4A6156] dark:text-[#9BB2A7] mt-0.5">
                      Tujuan: {surat.tujuan || '-'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); handleCopy(surat.nomorLengkap); }}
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
            )}
          />
        </div>
      )}

      {activeTab === 'masuk' && (
        <div className="space-y-3">
          <div className="bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-2xl p-3.5 shadow-sm">
            <DataTableToolbar
              data={filteredSuratMasuk}
              columns={[
                { header: 'No. Agenda', key: 'nomorAgenda', transform: (v) => v || '-' },
                { header: 'Tgl Terima', key: 'tanggalDiterima', transform: (v) => v ? new Date(v).toLocaleDateString('id-ID') : '-' },
                { header: 'Pengirim', key: 'pengirim', transform: (v) => v || '-' },
                { header: 'No. Surat Asli', key: 'nomorSuratAsli', transform: (v) => v || '-' },
                { header: 'Perihal', key: 'perihal', transform: (v) => v || '-' },
              ]}
              fileName="Surat_Masuk"
              title="Registrasi Surat Masuk"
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
                header: 'No. Urut',
                className: 'font-mono text-xs text-[#4A6156] dark:text-[#9BB2A7] tabular-nums',
                render: (surat) => surat.nomorUrut || '-',
              },
              {
                header: 'No. Agenda',
                className: 'font-mono font-bold text-[#059669] dark:text-[#34D399] tabular-nums',
                render: (surat) => surat.nomorAgenda,
              },
              {
                header: 'Tgl Terima',
                className: 'text-xs text-[#4A6156] dark:text-[#9BB2A7] tabular-nums',
                render: (surat) => new Date(surat.tanggalDiterima).toLocaleDateString('id-ID'),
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
                header: 'Perihal',
                className: 'max-w-xs truncate text-[#0F1F18] dark:text-[#EDF4F0]',
                render: (surat) => surat.perihal,
              },
              {
                header: 'Aksi',
                align: 'center',
                render: (surat) => (
                  <div className="flex items-center justify-center gap-1" onClick={(e) => e.stopPropagation()}>
                    {isEofficeAdmin && (
                      <>
                        <button
                          type="button"
                          onClick={() => handlePrintDisposisi(surat)}
                          className="h-9 px-2.5 bg-[#F2F6F4] dark:bg-[#182921] text-[#0F1F18] dark:text-[#EDF4F0] rounded-lg hover:bg-[#D1FAE5] hover:text-[#065F46] transition-colors text-xs font-semibold flex items-center gap-1"
                          title="Cetak Disposisi Fisik"
                        >
                          <Printer size={14} /> Cetak
                        </button>
                        <button type="button" onClick={() => handleEdit('masuk', surat)} className="h-9 w-9 inline-flex items-center justify-center rounded-lg hover:bg-blue-50 dark:hover:bg-blue-950/30 text-blue-600" title="Edit" aria-label="Edit Surat"><Pencil size={15} /></button>
                        <button type="button" onClick={() => handleUploadClick('masuk', surat.id)} className="h-9 w-9 inline-flex items-center justify-center rounded-lg hover:bg-amber-50 dark:hover:bg-amber-950/30 text-amber-600" title="Upload Arsip PDF" aria-label="Upload PDF"><Upload size={15} /></button>
                        <button type="button" onClick={() => handleDelete('masuk', surat.id, surat.nomorAgenda)} className="h-9 w-9 inline-flex items-center justify-center rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 text-red-600" title="Hapus" aria-label="Hapus Surat"><Trash2 size={15} /></button>
                      </>
                    )}
                    {surat.fileUrl && (
                      <a href={surat.fileUrl} target="_blank" rel="noreferrer" className="h-9 w-9 inline-flex items-center justify-center rounded-lg hover:bg-emerald-50 dark:hover:bg-emerald-950/30 text-[#059669]" title="Lihat Dokumen" aria-label="Lihat Dokumen">
                        <Eye size={15} />
                      </a>
                    )}
                    {!isEofficeAdmin && !surat.fileUrl && (
                      <span className="text-[#4A6156] dark:text-[#9BB2A7] italic text-xs">Akses Terbatas</span>
                    )}
                  </div>
                ),
              },
            ]}
            renderMobileCard={(surat) => (
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="inline-block font-mono text-xs font-bold px-2.5 py-0.5 rounded-lg bg-[#D1FAE5] dark:bg-[#182921] text-[#065F46] dark:text-[#A7F3D0] tabular-nums">
                      Agenda {surat.nomorAgenda}
                    </span>
                    <p className="text-sm font-semibold text-[#0F1F18] dark:text-[#EDF4F0] mt-1.5">
                      {surat.perihal}
                    </p>
                    <p className="text-xs text-[#4A6156] dark:text-[#9BB2A7] mt-0.5">
                      Dari: {surat.pengirim}
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-between text-xs text-[#4A6156] dark:text-[#9BB2A7] pt-1 border-t border-[#DCE5E0]/60 dark:border-[#273B31]/60 tabular-nums">
                  <span className="font-mono truncate max-w-[180px]">{surat.nomorSuratAsli}</span>
                  <span>{new Date(surat.tanggalDiterima).toLocaleDateString('id-ID')}</span>
                </div>
              </div>
            )}
          />
        </div>
      )}

      {/* Contextual Mobile FAB */}
      {(activeTab === 'keluar' || isEofficeAdmin) && (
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
        title={actionSurat?.tipe === 'keluar' ? (actionSurat.item.nomorLengkap || 'Surat Keluar') : (actionSurat?.item.nomorAgenda || 'Surat Masuk')}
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
                    ]
                  : []),
                ...(actionSurat.item.fileUrl
                  ? [
                      {
                        id: 'view-file',
                        label: 'Lihat Dokumen Arsip',
                        description: 'Buka lampiran surat di tab baru',
                        icon: <Eye size={18} />,
                        onClick: () => window.open(actionSurat.item.fileUrl, '_blank'),
                      },
                    ]
                  : []),
                ...(actionSurat.tipe === 'masuk' && isEofficeAdmin
                  ? [
                      {
                        id: 'print',
                        label: 'Cetak Lembar Disposisi',
                        description: 'Buka dialog cetak disposisi',
                        icon: <Printer size={18} />,
                        variant: 'primary' as const,
                        onClick: () => handlePrintDisposisi(actionSurat.item),
                      },
                    ]
                  : []),
                ...((actionSurat.tipe === 'keluar'
                  ? isEofficeAdmin || actionSurat.item.userIdPengambil === user?.id
                  : isEofficeAdmin)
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

      {/* Modals & Print Layous */}
      <GenerateSuratModal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        onSuccess={(no) => {
          setResultNomor(no);
          fetchSuratKeluar();
        }}
      />

      <CatatSuratMasukModal 
        isOpen={isMasukModalOpen}
        onClose={() => setIsMasukModalOpen(false)}
        onSuccess={fetchSuratMasuk}
      />

      <PengaturanEOfficeModal 
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
      />

      <EditSuratKeluarModal 
        isOpen={isEditKeluarOpen}
        onClose={() => setIsEditKeluarOpen(false)}
        onSuccess={fetchSuratKeluar}
        surat={selectedDataEdit}
      />

      <EditSuratMasukModal 
        isOpen={isEditMasukOpen}
        onClose={() => setIsEditMasukOpen(false)}
        onSuccess={fetchSuratMasuk}
        surat={selectedDataEdit}
      />

      <LembarDisposisiPrint ref={printRef} surat={selectedSuratPrint} />
      
      {/* Hidden File Input for Upload */}
      <input 
        type="file" 
        ref={fileInputRef} 
        onChange={handleFileChange} 
        className="hidden" 
        accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
      />
    </div>
  );
};
