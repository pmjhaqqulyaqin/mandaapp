import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../../lib/api';
import { useAcademicPeriod } from '../../../contexts/AcademicPeriodContext';
import { Button } from '@mandaapp/ui/src/components/Button';
import { Search, Plus, Trash2, Edit, Loader2, RefreshCw } from 'lucide-react';
import { MutasiFormModal } from '../components/MutasiFormModal';
import { DataTableToolbar } from '../../../components/DataTableToolbar';
import { ConfirmSheet } from '../../../components/mobile/ConfirmSheet';
import { toast } from 'sonner';

export const MutasiInternal = () => {
  const queryClient = useQueryClient();
  const { viewingPeriod, isReadOnlyArchive } = useAcademicPeriod();
  const ayId = viewingPeriod?.academicYearId || '';
  const sem = viewingPeriod?.semester || '';
  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editData, setEditData] = useState<any>(null);
  const [entriesPerPage, setEntriesPerPage] = useState(10);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const { data: records = [], isLoading } = useQuery({
    queryKey: ['mutations-internal', ayId, sem, searchQuery],
    queryFn: () => {
      const p = new URLSearchParams({ type: 'internal' });
      if (ayId) p.set('academicYearId', ayId);
      if (sem) p.set('semester', sem);
      if (searchQuery) p.set('search', searchQuery);
      return apiClient<any[]>(`/mutations?${p.toString()}`);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiClient(`/mutations/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mutations-internal'] });
      queryClient.invalidateQueries({ queryKey: ['mutations-all'] });
      queryClient.invalidateQueries({ queryKey: ['mutations-stats'] });
      queryClient.invalidateQueries({ queryKey: ['mutations-recent'] });
      queryClient.invalidateQueries({ queryKey: ['mutations-directory'] });
      toast.success('Catatan mutasi internal dibatalkan (soft-cancel).');
      setDeleteId(null);
    },
    onError: (e: any) => toast.error(e?.message || 'Gagal membatalkan mutasi.'),
  });

  const displayed = records.slice(0, entriesPerPage);

  return (
    <div className="flex flex-col gap-4 animate-in fade-in duration-500 pb-20 md:pb-10">
      <div className="bg-white dark:bg-[#121D18] rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] p-4 shadow-sm flex flex-col sm:flex-row justify-between gap-3">
        <div className="flex-1 max-w-md relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            className="w-full h-11 sm:h-10 pl-9 pr-4 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-sm outline-none focus:ring-2 focus:ring-[#059669]/30"
            placeholder="Cari siswa pindah rombel..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <Button
          disabled={isReadOnlyArchive}
          onClick={() => {
            setEditData(null);
            setIsModalOpen(true);
          }}
          className="min-h-[44px] sm:min-h-[40px] flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white"
        >
          <Plus size={16} /> Pindah Rombel / Internal
        </Button>
      </div>

      <DataTableToolbar
        data={records}
        columns={[
          { header: 'Nama Siswa', key: 'student', transform: (v) => v?.fullName || '-' },
          { header: 'NISN', key: 'student', transform: (v) => v?.nisn || '-' },
          { header: 'Rombel Asal', key: 'fromClass', transform: (v) => v || '-' },
          { header: 'Rombel Tujuan', key: 'toClass', transform: (v) => v || '-' },
          { header: 'Tanggal Pindah', key: 'effectiveDate', transform: (v) => (v ? new Date(v).toLocaleDateString('id-ID') : '-') },
          { header: 'Alasan', key: 'reason', transform: (v) => v || '-' },
        ]}
        fileName="Mutasi_Internal"
        title="Data Mutasi Internal"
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
          <RefreshCw size={48} className="mx-auto text-blue-200 dark:text-blue-900/50 mb-3" />
          <p className="text-sm font-semibold text-[#0F1F18] dark:text-[#EDF4F0]">Tidak ada data mutasi internal pada periode ini</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {displayed.map((r: any) => (
              <div key={r.id} className="bg-white dark:bg-[#121D18] rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] p-4 shadow-sm space-y-2.5">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#0F1F18] dark:text-[#EDF4F0] truncate">{r.student?.fullName || '-'}</p>
                  <p className="text-xs font-mono text-[#4A6156] dark:text-[#9BB2A7]">NISN: {r.student?.nisn || '-'}</p>
                </div>
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <span className="px-2 py-1 rounded-lg bg-gray-100 dark:bg-[#182921] text-gray-600 dark:text-gray-300">{r.fromClass || '-'}</span>
                  <span>→</span>
                  <span className="px-2 py-1 rounded-lg bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300">{r.toClass || '-'}</span>
                </div>
                <p className="text-xs text-[#4A6156] dark:text-[#9BB2A7]">{r.reason || '-'}</p>
                {!isReadOnlyArchive && (
                  <div className="flex justify-end gap-2 pt-2 border-t border-gray-100 dark:border-[#273B31]">
                    <button onClick={() => { setEditData(r); setIsModalOpen(true); }} className="h-10 px-3 text-xs font-semibold text-blue-600 bg-blue-50 dark:bg-blue-950/30 rounded-xl flex items-center gap-1"><Edit size={14} /> Edit</button>
                    <button onClick={() => setDeleteId(r.id)} className="h-10 px-3 text-xs font-semibold text-rose-600 bg-rose-50 dark:bg-rose-950/30 rounded-xl flex items-center gap-1"><Trash2 size={14} /> Batalkan</button>
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="hidden md:block bg-white dark:bg-[#121D18] rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left whitespace-nowrap">
                <thead>
                  <tr className="border-b border-gray-100 dark:border-[#273B31] text-[11px] uppercase tracking-wider text-[#4A6156] dark:text-[#9BB2A7] bg-[#F8FAF9] dark:bg-[#0A110E]">
                    <th className="py-3 px-4 font-semibold">Nama Siswa</th>
                    <th className="py-3 px-4 font-semibold">Rombel Asal</th>
                    <th className="py-3 px-4 font-semibold">Rombel Tujuan</th>
                    <th className="py-3 px-4 font-semibold">Tanggal Pindah</th>
                    <th className="py-3 px-4 font-semibold">Alasan</th>
                    <th className="py-3 px-4 font-semibold text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {displayed.map((r: any) => (
                    <tr key={r.id} className="border-b border-gray-50 dark:border-[#1E352B]/60 hover:bg-gray-50/50 dark:hover:bg-[#0A110E]">
                      <td className="py-3 px-4">
                        <p className="text-sm font-bold text-[#0F1F18] dark:text-[#EDF4F0]">{r.student?.fullName || '-'}</p>
                        <p className="text-xs text-[#4A6156] dark:text-[#9BB2A7] font-mono">{r.student?.nisn || '-'}</p>
                      </td>
                      <td className="py-3 px-4 text-sm text-gray-500">{r.fromClass || '-'}</td>
                      <td className="py-3 px-4 text-sm font-semibold text-blue-600 dark:text-blue-400">{r.toClass || '-'}</td>
                      <td className="py-3 px-4 text-sm">{r.effectiveDate ? new Date(r.effectiveDate).toLocaleDateString('id-ID') : '-'}</td>
                      <td className="py-3 px-4 text-sm max-w-[240px] truncate" title={r.reason}>{r.reason || '-'}</td>
                      <td className="py-3 px-4 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <button disabled={isReadOnlyArchive} onClick={() => { setEditData(r); setIsModalOpen(true); }} className="p-2 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/30 rounded-lg disabled:opacity-40"><Edit size={15} /></button>
                          <button disabled={isReadOnlyArchive} onClick={() => setDeleteId(r.id)} className="p-2 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg disabled:opacity-40" title="Batalkan Mutasi (Soft-Cancel)"><Trash2 size={15} /></button>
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
        type="internal"
        initialData={editData}
      />

      <ConfirmSheet
        isOpen={!!deleteId}
        onClose={() => !deleteMutation.isPending && setDeleteId(null)}
        onConfirm={() => {
          if (deleteId) deleteMutation.mutate(deleteId);
        }}
        title="Batalkan Catatan Mutasi Internal?"
        message="Catatan mutasi pindah kelas akan dibatalkan (soft-cancel)."
        confirmLabel="Ya, Batalkan Catatan"
        cancelLabel="Tutup"
        variant="warning"
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
};
