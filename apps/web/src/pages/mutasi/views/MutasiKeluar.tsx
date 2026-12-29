import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { API_BASE_URL, apiClient } from '../../../lib/api';
import { downloadBinaryFromApi, downloadOrShareBlob } from '../../../lib/mobileUtils';
import { useAcademicPeriod } from '../../../contexts/AcademicPeriodContext';
import { Button } from '@mandaapp/ui/src/components/Button';
import {
  Search,
  Plus,
  Trash2,
  Edit,
  Loader2,
  ArrowUpFromLine,
  FileText,
  FileDown,
} from 'lucide-react';
import { MutasiFormModal } from '../components/MutasiFormModal';
import { DataTableToolbar } from '../../../components/DataTableToolbar';
import { ConfirmSheet } from '../../../components/mobile/ConfirmSheet';
import { toast } from 'sonner';

const REASON_LABELS: Record<string, string> = {
  MUTASI: 'Pindah / Mutasi',
  MENGUNDURKAN_DIRI: 'Mengundurkan Diri',
  DIKELUARKAN_DO: 'Dikeluarkan (DO)',
  PUTUS_SEKOLAH: 'Putus Sekolah',
  WAFAT: 'Wafat',
  HILANG: 'Hilang',
};

export const MutasiKeluar = () => {
  const queryClient = useQueryClient();
  const { viewingPeriod, isReadOnlyArchive } = useAcademicPeriod();
  const ayId = viewingPeriod?.academicYearId || '';
  const sem = viewingPeriod?.semester || '';
  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editData, setEditData] = useState<any>(null);
  const [entriesPerPage, setEntriesPerPage] = useState(10);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);

  const { data: records = [], isLoading } = useQuery({
    queryKey: ['mutations-keluar', ayId, sem, searchQuery],
    queryFn: () => {
      const p = new URLSearchParams({ type: 'keluar' });
      if (ayId) p.set('academicYearId', ayId);
      if (sem) p.set('semester', sem);
      if (searchQuery) p.set('search', searchQuery);
      return apiClient<any[]>(`/mutations?${p.toString()}`);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiClient(`/mutations/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mutations-keluar'] });
      queryClient.invalidateQueries({ queryKey: ['mutations-all'] });
      queryClient.invalidateQueries({ queryKey: ['mutations-stats'] });
      queryClient.invalidateQueries({ queryKey: ['mutations-recent'] });
      queryClient.invalidateQueries({ queryKey: ['mutations-directory'] });
      queryClient.invalidateQueries({ queryKey: ['students'] });
      toast.success('Catatan mutasi keluar dibatalkan (soft-cancel).');
      setDeleteId(null);
    },
    onError: (e: any) => toast.error(e?.message || 'Gagal membatalkan mutasi.'),
  });

  const handleDownloadSurat = async (record: any, format: 'pdf' | 'docx') => {
    const key = `${record.id}-${format}`;
    setDownloadingKey(key);
    try {
      const url = `${API_BASE_URL}/mutations/${record.id}/surat-pindah?format=${format}`;
      const fallback = `Surat_Pindah_${(record.student?.fullName || 'Siswa').replace(/\s+/g, '_')}.${format}`;
      await downloadBinaryFromApi(url, fallback);
      queryClient.invalidateQueries({ queryKey: ['mutations-keluar'] });
      queryClient.invalidateQueries({ queryKey: ['mutations-directory'] });
      toast.success(`Surat Keterangan Pindah (${format.toUpperCase()}) siap diunduh.`);
    } catch (e: any) {
      toast.error(e?.message || 'Gagal mengunduh Surat Pindah.');
    } finally {
      setDownloadingKey(null);
    }
  };

  const handleExportDapodikEmis = async () => {
    if (records.length === 0) return;
    const XLSX = await import('xlsx');
    const data = records.map((r, i) => ({
      No: i + 1,
      'Nama Siswa': r.student?.fullName || '-',
      NISN: r.student?.nisn || '-',
      NIS: r.student?.nis || '-',
      'Kelas Terakhir': r.fromClass || r.student?.className || '-',
      'Kode Alasan (Dapodik/EMIS)': r.reasonCode || 'MUTASI',
      'Jenis Alasan': REASON_LABELS[r.reasonCode] || 'Pindah / Mutasi',
      'Sekolah Tujuan': r.toSchool || '-',
      'Kode EMIS Mutasi': r.emisMutationCode || '-',
      'No. Surat Pindah (E-Office)': r.suratNumber || '-',
      'Tanggal Efektif': r.effectiveDate ? new Date(r.effectiveDate).toLocaleDateString('id-ID') : '-',
      Keterangan: r.reason || '-',
    }));
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Mutasi Keluar EMIS');
    const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    const blob = new Blob([wbout], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    await downloadOrShareBlob(blob, `Mutasi_Keluar_Standar_EMIS_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  const displayed = records.slice(0, entriesPerPage);

  return (
    <div className="flex flex-col gap-4 animate-in fade-in duration-500 pb-20 md:pb-10">
      <div className="bg-white dark:bg-[#121D18] rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] p-4 shadow-sm flex flex-col sm:flex-row justify-between gap-3">
        <div className="flex-1 max-w-md relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            className="w-full h-11 sm:h-10 pl-9 pr-4 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-sm outline-none focus:ring-2 focus:ring-[#059669]/30"
            placeholder="Cari nama atau NISN siswa mutasi keluar..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={handleExportDapodikEmis} disabled={records.length === 0} className="min-h-[44px] sm:min-h-[40px] text-xs">
            Ekspor Dapodik/EMIS
          </Button>
          <Button
            disabled={isReadOnlyArchive}
            onClick={() => {
              setEditData(null);
              setIsModalOpen(true);
            }}
            className="min-h-[44px] sm:min-h-[40px] flex items-center gap-2 bg-rose-600 hover:bg-rose-700 text-white"
          >
            <Plus size={16} /> Tambah Data Keluar
          </Button>
        </div>
      </div>

      <DataTableToolbar
        data={records}
        columns={[
          { header: 'Nama Siswa', key: 'student', transform: (v) => v?.fullName || '-' },
          { header: 'NISN', key: 'student', transform: (v) => v?.nisn || '-' },
          { header: 'Kode Alasan', key: 'reasonCode', transform: (v) => REASON_LABELS[v] || v || 'MUTASI' },
          { header: 'Sekolah Tujuan', key: 'toSchool', transform: (v) => v || '-' },
          { header: 'No Surat E-Office', key: 'suratNumber', transform: (v) => v || '-' },
          { header: 'Tanggal Efektif', key: 'effectiveDate', transform: (v) => (v ? new Date(v).toLocaleDateString('id-ID') : '-') },
        ]}
        fileName="Mutasi_Keluar"
        title="Data Mutasi Keluar"
        entriesPerPage={entriesPerPage}
        onEntriesPerPageChange={setEntriesPerPage}
        totalEntries={records.length}
      />

      {isLoading ? (
        <div className="flex items-center justify-center h-64 bg-white dark:bg-[#121D18] rounded-2xl border border-[#DCE5E0] dark:border-[#273B31]">
          <Loader2 className="animate-spin text-primary" size={32} />
        </div>
      ) : displayed.length === 0 ? (
        <div className="py-16 text-center bg-white dark:bg-[#121D18] rounded-2xl border border-[#DCE5E0] dark:border-[#273B31]">
          <ArrowUpFromLine size={48} className="mx-auto text-rose-200 dark:text-rose-900/50 mb-3" />
          <p className="text-sm font-semibold text-[#0F1F18] dark:text-[#EDF4F0]">Tidak ada data mutasi keluar pada periode ini</p>
        </div>
      ) : (
        <>
          {/* Mobile Cards */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {displayed.map((r: any) => (
              <div key={r.id} className="bg-white dark:bg-[#121D18] rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] p-4 shadow-sm space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-[#0F1F18] dark:text-[#EDF4F0] truncate">{r.student?.fullName || '-'}</p>
                    <p className="text-xs text-[#4A6156] dark:text-[#9BB2A7] font-mono">
                      NISN: {r.student?.nisn || '-'} • {r.fromClass || r.student?.className || '-'}
                    </p>
                  </div>
                  <span className="shrink-0 text-[10px] font-bold px-2 py-1 rounded-full bg-rose-50 dark:bg-rose-900/30 text-rose-600 dark:text-rose-300">
                    {REASON_LABELS[r.reasonCode] || 'Mutasi Keluar'}
                  </span>
                </div>
                <div className="text-xs space-y-1 text-[#4A6156] dark:text-[#9BB2A7]">
                  <p><strong className="text-[#0F1F18] dark:text-[#EDF4F0]">Tujuan:</strong> {r.toSchool || '-'}</p>
                  <p><strong className="text-[#0F1F18] dark:text-[#EDF4F0]">No. Surat:</strong> {r.suratNumber || 'Belum ditarik (klik PDF/DOCX)'}</p>
                  <p><strong className="text-[#0F1F18] dark:text-[#EDF4F0]">Tanggal Efektif:</strong> {r.effectiveDate ? new Date(r.effectiveDate).toLocaleDateString('id-ID') : '-'}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-gray-100 dark:border-[#273B31]">
                  <button
                    type="button"
                    disabled={downloadingKey === `${r.id}-pdf`}
                    onClick={() => handleDownloadSurat(r, 'pdf')}
                    className="min-h-[40px] px-3 rounded-xl bg-[#059669] text-white text-xs font-semibold flex items-center gap-1.5"
                  >
                    <FileText size={14} /> Surat PDF
                  </button>
                  <button
                    type="button"
                    disabled={downloadingKey === `${r.id}-docx`}
                    onClick={() => handleDownloadSurat(r, 'docx')}
                    className="min-h-[40px] px-3 rounded-xl bg-[#D1FAE5] dark:bg-[#182921] text-[#065F46] dark:text-[#A7F3D0] text-xs font-semibold flex items-center gap-1.5"
                  >
                    <FileDown size={14} /> DOCX
                  </button>
                  {!isReadOnlyArchive && (
                    <div className="ml-auto flex gap-1.5">
                      <button onClick={() => { setEditData(r); setIsModalOpen(true); }} className="h-10 w-10 flex items-center justify-center text-blue-600 bg-blue-50 dark:bg-blue-950/30 rounded-xl"><Edit size={15} /></button>
                      <button onClick={() => setDeleteId(r.id)} className="h-10 w-10 flex items-center justify-center text-rose-600 bg-rose-50 dark:bg-rose-950/30 rounded-xl"><Trash2 size={15} /></button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block bg-white dark:bg-[#121D18] rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left whitespace-nowrap">
                <thead>
                  <tr className="border-b border-gray-100 dark:border-[#273B31] text-[11px] uppercase tracking-wider text-[#4A6156] dark:text-[#9BB2A7] bg-[#F8FAF9] dark:bg-[#0A110E]">
                    <th className="py-3 px-4 font-semibold">Siswa</th>
                    <th className="py-3 px-4 font-semibold">Alasan (Dapodik/EMIS)</th>
                    <th className="py-3 px-4 font-semibold">Sekolah Tujuan</th>
                    <th className="py-3 px-4 font-semibold">No. Surat E-Office</th>
                    <th className="py-3 px-4 font-semibold">Tanggal Efektif</th>
                    <th className="py-3 px-4 font-semibold text-center">Surat Pindah</th>
                    <th className="py-3 px-4 font-semibold text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {displayed.map((r: any) => (
                    <tr key={r.id} className="border-b border-gray-50 dark:border-[#1E352B]/60 hover:bg-gray-50/50 dark:hover:bg-[#0A110E]">
                      <td className="py-3 px-4">
                        <p className="text-sm font-bold text-[#0F1F18] dark:text-[#EDF4F0]">{r.student?.fullName || '-'}</p>
                        <p className="text-xs text-[#4A6156] dark:text-[#9BB2A7] font-mono">
                          {r.student?.nisn || '-'} • {r.fromClass || r.student?.className || '-'}
                        </p>
                      </td>
                      <td className="py-3 px-4">
                        <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-rose-50 dark:bg-rose-900/30 text-rose-700 dark:text-rose-300">
                          {REASON_LABELS[r.reasonCode] || r.reasonCode || 'Mutasi Keluar'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-sm">{r.toSchool || '-'}</td>
                      <td className="py-3 px-4 text-xs font-mono text-[#059669] dark:text-[#34D399]">
                        {r.suratNumber || '-'}
                      </td>
                      <td className="py-3 px-4 text-sm">{r.effectiveDate ? new Date(r.effectiveDate).toLocaleDateString('id-ID') : '-'}</td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            disabled={downloadingKey === `${r.id}-pdf`}
                            onClick={() => handleDownloadSurat(r, 'pdf')}
                            className="px-2.5 py-1.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold flex items-center gap-1 disabled:opacity-50"
                            title="Unduh Surat Keterangan Pindah PDF"
                          >
                            {downloadingKey === `${r.id}-pdf` ? <Loader2 size={12} className="animate-spin" /> : <FileText size={12} />}
                            PDF
                          </button>
                          <button
                            type="button"
                            disabled={downloadingKey === `${r.id}-docx`}
                            onClick={() => handleDownloadSurat(r, 'docx')}
                            className="px-2.5 py-1.5 rounded-lg bg-[#D1FAE5] hover:bg-[#A7F3D0] dark:bg-[#182921] text-[#065F46] dark:text-[#A7F3D0] text-xs font-semibold flex items-center gap-1 disabled:opacity-50"
                            title="Unduh Surat Keterangan Pindah Word (DOCX)"
                          >
                            {downloadingKey === `${r.id}-docx` ? <Loader2 size={12} className="animate-spin" /> : <FileDown size={12} />}
                            DOCX
                          </button>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            disabled={isReadOnlyArchive}
                            onClick={() => { setEditData(r); setIsModalOpen(true); }}
                            className="p-2 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/30 rounded-lg disabled:opacity-40"
                            title="Edit"
                          >
                            <Edit size={15} />
                          </button>
                          <button
                            disabled={isReadOnlyArchive}
                            onClick={() => setDeleteId(r.id)}
                            className="p-2 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg disabled:opacity-40"
                            title="Batalkan Mutasi (Soft-Cancel)"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      <MutasiFormModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        type="keluar"
        initialData={editData}
      />

      <ConfirmSheet
        isOpen={!!deleteId}
        onClose={() => !deleteMutation.isPending && setDeleteId(null)}
        onConfirm={() => {
          if (deleteId) deleteMutation.mutate(deleteId);
        }}
        title="Batalkan Catatan Mutasi?"
        message="Catatan akan dibatalkan (soft-cancel tanpa menghapus riwayat permanen). Pada semester aktif berjalan, status siswa otomatis dipulihkan menjadi Aktif."
        confirmLabel="Ya, Batalkan Mutasi"
        cancelLabel="Tutup"
        variant="warning"
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
};
