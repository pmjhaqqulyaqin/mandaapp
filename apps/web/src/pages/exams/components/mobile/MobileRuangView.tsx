import React, { useState } from 'react';
import {
  AlertTriangle,
  Copy,
  CreditCard,
  DoorOpen,
  Download,
  Edit2,
  FileSpreadsheet,
  MoreVertical,
  Plus,
  Printer,
  RefreshCw,
  Save,
  Search,
  Settings,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import { ActionSheet } from '../../../../components/mobile/ActionSheet';
import { MobilePaginationBar } from '../MobilePaginationBar';
import {
  copyRowsToClipboard,
  exportRowsToExcel,
  formatNomorPeserta,
  MobileTableColumn,
  printRowsTable,
} from '../examMobileUtils';

interface MobileRuangViewProps {
  ujian: any;
  ruangList: any[];
  ruangStats: any[];
  distribusi: any[];
  filtered: any[];
  classesList: any[];
  loading: boolean;
  search: string;
  onSearchChange: (v: string) => void;
  filterRuang: string;
  onFilterRuangChange: (id: string) => void;
  showAddRuang: boolean;
  editRuangId: string | null;
  ruangForm: { namaRuang: string; kapasitas: number };
  onRuangFormChange: (next: { namaRuang: string; kapasitas: number }) => void;
  onToggleAddRuang: () => void;
  onCloseAddRuang: () => void;
  onSaveRuang: () => void;
  onEditRuang: (r: any) => void;
  onDeleteRuang: (id: string) => void;
  showDistribusi: boolean;
  onToggleDistribusi: () => void;
  distMode: 'kelas' | 'acak' | 'urut';
  onDistModeChange: (m: 'kelas' | 'acak' | 'urut') => void;
  roomAssignments: Record<string, string[]>;
  unassignedClasses: any[];
  selectedClassForAssign: string | null;
  onClassClick: (id: string) => void;
  onRoomClickForAssign: (ruangId: string) => void;
  onRemoveClassFromRoom: (classId: string, ruangId: string) => void;
  onAutoAssign: () => void;
  onClearAssignments: () => void;
  onGenerateDistribusi: () => void;
  generating: boolean;
  showTtdSettings: boolean;
  onToggleTtdSettings: () => void;
  ttdForm: { tempat: string; tanggal: string; jabatan: string; nama: string; nip: string };
  onTtdFormChange: (next: any) => void;
  onSaveTtd: () => void;
  savingTtd: boolean;
  onExportExcel: () => void;
  onResetDistribusi: () => void;
  onOpenPreviewKartu: (studentId: string) => void;
}

const RUANG_COLUMNS: MobileTableColumn[] = [
  { header: 'Ruang', key: 'ruang', transform: (v) => v?.namaRuang || '-' },
  { header: 'No. Meja', key: 'nomorMeja', transform: (v) => v || '-' },
  { header: 'NIS', key: 'siswa', transform: (v) => v?.nis || '-' },
  { header: 'NISN', key: 'siswa', transform: (v) => v?.nisn || '-' },
  { header: 'Nama Peserta', key: 'siswa', transform: (v) => v?.fullName || '-' },
  { header: 'Kelas', key: 'siswa', transform: (v) => v?.fullClassName || v?.className || '-' },
];

export const MobileRuangView: React.FC<MobileRuangViewProps> = ({
  ujian,
  ruangList,
  ruangStats,
  distribusi,
  filtered,
  classesList,
  loading,
  search,
  onSearchChange,
  filterRuang,
  onFilterRuangChange,
  showAddRuang,
  editRuangId,
  ruangForm,
  onRuangFormChange,
  onToggleAddRuang,
  onCloseAddRuang,
  onSaveRuang,
  onEditRuang,
  onDeleteRuang,
  showDistribusi,
  onToggleDistribusi,
  distMode,
  onDistModeChange,
  roomAssignments,
  unassignedClasses,
  selectedClassForAssign,
  onClassClick,
  onRoomClickForAssign,
  onRemoveClassFromRoom,
  onAutoAssign,
  onClearAssignments,
  onGenerateDistribusi,
  generating,
  showTtdSettings,
  onToggleTtdSettings,
  ttdForm,
  onTtdFormChange,
  onSaveTtd,
  savingTtd,
  onExportExcel,
  onResetDistribusi,
  onOpenPreviewKartu,
}) => {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [entriesPerPage, setEntriesPerPage] = useState(10);

  const effectiveLimit = entriesPerPage >= 9999 ? Math.max(1, filtered.length) : entriesPerPage;
  const totalPages = Math.max(1, Math.ceil(filtered.length / effectiveLimit));
  const curPage = Math.min(page, totalPages);
  const pagedStudents = filtered.slice((curPage - 1) * effectiveLimit, curPage * effectiveLimit);

  const totalAssignedClasses = Object.values(roomAssignments).flat().length;
  const totalUnassigned = classesList.length - totalAssignedClasses;

  return (
    <div className="md:hidden space-y-3 pb-24">
      {/* Primary CTA Row */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onToggleAddRuang}
          className="flex-1 min-h-[44px] px-3 rounded-2xl bg-[#059669] hover:bg-[#047857] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-sm active:scale-[0.98]"
        >
          <Plus size={15} />
          <span>Tambah Ruang</span>
        </button>
        <button
          type="button"
          onClick={onToggleDistribusi}
          className="min-h-[44px] px-3 rounded-2xl bg-[#D1FAE5] dark:bg-emerald-950/60 text-[#065F46] dark:text-emerald-300 text-xs font-bold inline-flex items-center gap-1.5 shrink-0 active:scale-95"
        >
          <Wand2 size={15} />
          <span>Distribusi</span>
        </button>
        <button
          type="button"
          onClick={() => setSheetOpen(true)}
          aria-label="Menu lainnya ruang peserta"
          className="w-11 h-11 rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] flex items-center justify-center shrink-0 active:scale-95"
        >
          <MoreVertical size={17} />
        </button>
      </div>

      {/* Add/Edit Ruang Form */}
      {showAddRuang && (
        <div className="rounded-2xl border border-emerald-200 dark:border-emerald-800/40 bg-[#F4FBF8] dark:bg-[#14221B] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-extrabold text-[#065F46] dark:text-emerald-300">
              {editRuangId ? 'Edit Ruang Ujian' : 'Tambah Ruang Baru'}
            </h4>
            <button type="button" onClick={onCloseAddRuang} aria-label="Tutup form ruang">
              <X size={16} />
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <label className="col-span-2 block">
              <span className="text-[11px] font-bold text-text-secondary mb-1 block">Nama Ruang</span>
              <input
                value={ruangForm.namaRuang}
                placeholder="RUANG 01"
                onChange={(e) => onRuangFormChange({ ...ruangForm, namaRuang: e.target.value })}
                className="w-full h-11 px-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#0D1612] text-sm"
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-bold text-text-secondary mb-1 block">Kapasitas</span>
              <input
                type="number"
                value={ruangForm.kapasitas}
                onChange={(e) => onRuangFormChange({ ...ruangForm, kapasitas: Number(e.target.value) })}
                className="w-full h-11 px-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#0D1612] text-sm"
              />
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onCloseAddRuang} className="min-h-[40px] px-3.5 rounded-xl border border-[#DCE5E0] bg-white text-xs font-bold">
              Batal
            </button>
            <button type="button" onClick={onSaveRuang} className="min-h-[40px] px-4 rounded-xl bg-[#059669] text-white text-xs font-bold">
              {editRuangId ? 'Update' : 'Simpan'}
            </button>
          </div>
        </div>
      )}

      {/* Touch-Friendly Distribusi Panel */}
      {showDistribusi && (
        <div className="rounded-2xl border border-violet-200 dark:border-violet-800/40 bg-violet-50/40 dark:bg-violet-950/15 p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs font-extrabold text-violet-800 dark:text-violet-300 flex items-center gap-1.5">
              <Wand2 size={14} /> Distribusi Kelas ke Ruang
            </h4>
            <div className="flex items-center gap-2">
              <button type="button" onClick={onAutoAssign} className="text-[11px] font-bold text-violet-700 underline">
                Atur Otomatis
              </button>
              {Object.keys(roomAssignments).length > 0 && (
                <button type="button" onClick={onClearAssignments} className="text-[11px] font-bold text-gray-500">
                  Reset
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {([
              ['kelas', 'Nama A-Z'],
              ['acak', 'Acak'],
              ['urut', 'NIS'],
            ] as const).map(([mode, lbl]) => (
              <button
                key={mode}
                type="button"
                onClick={() => onDistModeChange(mode)}
                className={`min-h-[38px] rounded-xl text-xs font-bold border ${
                  distMode === mode
                    ? 'bg-violet-600 text-white border-violet-600'
                    : 'bg-white dark:bg-[#0D1612] border-[#DCE5E0] text-text-secondary'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div>
            <p className="text-[11px] font-bold text-text-secondary mb-1">
              1. Ketuk Kelas ({unassignedClasses.length} tersedia) lalu ketuk Ruang:
            </p>
            <div className="flex flex-wrap gap-1.5 p-2 rounded-xl bg-white dark:bg-[#0D1612] border border-dashed border-[#CBD5E1]">
              {unassignedClasses.length > 0 ? (
                unassignedClasses.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onClassClick(c.id)}
                    className={`min-h-[34px] px-2.5 rounded-lg text-xs font-bold ${
                      selectedClassForAssign === c.id
                        ? 'bg-violet-600 text-white ring-2 ring-violet-400'
                        : 'bg-violet-100 text-violet-700'
                    }`}
                  >
                    {c.name}
                  </button>
                ))
              ) : (
                <span className="text-[11px] text-gray-400">Semua kelas sudah masuk ke ruang</span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2">
            {ruangList.map((r) => {
              const ids = roomAssignments[r.id] || [];
              const assigned = classesList.filter((c) => ids.includes(c.id));
              return (
                <div
                  key={r.id}
                  onClick={() => onRoomClickForAssign(r.id)}
                  className={`rounded-xl border p-2.5 bg-white dark:bg-[#0D1612] ${
                    selectedClassForAssign ? 'border-dashed border-violet-400' : 'border-[#DCE5E0]'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                    <span>{r.namaRuang}</span>
                    <span className="text-[11px] text-gray-400">Kap. {r.kapasitas}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {assigned.map((c) => (
                      <span
                        key={c.id}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-violet-100 text-violet-800 text-xs font-bold"
                      >
                        {c.name}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onRemoveClassFromRoom(c.id, r.id);
                          }}
                          aria-label={`Keluarkan ${c.name}`}
                        >
                          <X size={12} />
                        </button>
                      </span>
                    ))}
                    {assigned.length === 0 && (
                      <span className="text-[11px] text-gray-400 italic">
                        {selectedClassForAssign ? 'Ketuk untuk memasukkan kelas ke ruang ini' : 'Kosong'}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {totalUnassigned > 0 && Object.keys(roomAssignments).length > 0 && (
            <div className="flex items-center gap-2 text-[11px] text-amber-700 bg-amber-50 p-2 rounded-xl">
              <AlertTriangle size={14} className="shrink-0" />
              <span>{totalUnassigned} kelas belum di-assign.</span>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button type="button" onClick={onToggleDistribusi} className="min-h-[42px] px-4 rounded-xl border border-[#DCE5E0] bg-white text-xs font-bold">
              Batal
            </button>
            <button
              type="button"
              disabled={generating || Object.keys(roomAssignments).length === 0}
              onClick={onGenerateDistribusi}
              className="min-h-[42px] px-4 rounded-xl bg-violet-600 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              {generating ? <RefreshCw size={14} className="animate-spin" /> : <Wand2 size={14} />}
              <span>Generate</span>
            </button>
          </div>
        </div>
      )}

      {/* TTD Export Form */}
      {showTtdSettings && (
        <div className="rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-extrabold flex items-center gap-1.5">
              <Settings size={14} className="text-[#059669]" /> Pengaturan TTD Export
            </h4>
            <button type="button" onClick={onToggleTtdSettings}>
              <X size={16} />
            </button>
          </div>
          <div className="grid grid-cols-1 gap-2">
            <input placeholder="Tempat (cth: Wanasaba)" value={ttdForm.tempat} onChange={(e) => onTtdFormChange({ ...ttdForm, tempat: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-[#DCE5E0] text-xs" />
            <input type="date" value={ttdForm.tanggal} onChange={(e) => onTtdFormChange({ ...ttdForm, tanggal: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-[#DCE5E0] text-xs" />
            <input placeholder="Jabatan" value={ttdForm.jabatan} onChange={(e) => onTtdFormChange({ ...ttdForm, jabatan: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-[#DCE5E0] text-xs" />
            <input placeholder="Nama Penanda Tangan" value={ttdForm.nama} onChange={(e) => onTtdFormChange({ ...ttdForm, nama: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-[#DCE5E0] text-xs" />
            <input placeholder="NIP" value={ttdForm.nip} onChange={(e) => onTtdFormChange({ ...ttdForm, nip: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-[#DCE5E0] text-xs" />
          </div>
          <button type="button" disabled={savingTtd} onClick={onSaveTtd} className="w-full min-h-[42px] rounded-xl bg-[#059669] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5">
            <Save size={14} /> Simpan Pengaturan TTD
          </button>
        </div>
      )}

      {/* Horizontal Master Ruang Pills (handles 15+ rooms R.01..R.15 cleanly) */}
      {ruangStats.length === 0 ? (
        <div className="rounded-2xl border border-[#DCE5E0] bg-white p-5 text-center text-xs text-text-secondary">
          <DoorOpen size={24} className="mx-auto text-gray-300 mb-1" />
          Belum ada ruang ujian. Ketuk "Tambah Ruang".
        </div>
      ) : (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] px-0.5">
            <span className="font-bold text-text-secondary">
              {ruangStats.length} Ruang • {distribusi.length} Peserta
            </span>
            {filterRuang && (
              <button
                type="button"
                onClick={() => {
                  onFilterRuangChange('');
                  setPage(1);
                }}
                className="font-extrabold text-[#059669]"
              >
                Tampilkan Semua Ruang
              </button>
            )}
          </div>
          <div className="flex gap-2 overflow-x-auto hide-scrollbar pb-0.5">
            {ruangStats.map((r) => {
              const pct = Math.min(100, Math.round((r.pesertaCount / Math.max(1, r.kapasitas)) * 100));
              const active = filterRuang === r.id;
              return (
                <div
                  key={r.id}
                  onClick={() => {
                    onFilterRuangChange(active ? '' : r.id);
                    setPage(1);
                  }}
                  className={`min-w-[126px] shrink-0 rounded-2xl border p-2.5 cursor-pointer transition-all ${
                    active
                      ? 'bg-[#ECFDF5] dark:bg-emerald-950/50 border-[#059669] ring-1 ring-[#059669]/30'
                      : 'bg-white dark:bg-[#121D18] border-[#DCE5E0] dark:border-[#273B31]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <strong className="text-xs font-extrabold">{r.namaRuang}</strong>
                    <span className="text-[11px] font-bold text-[#059669] tabular-nums">
                      {r.pesertaCount}/{r.kapasitas}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-gray-200 dark:bg-[#273B31] overflow-hidden my-1.5">
                    <div className="h-full bg-[#059669]" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-text-secondary">
                    <span>{r.pesertaCount === 0 ? 'Kosong' : `${Math.max(0, r.kapasitas - r.pesertaCount)} sisa`}</span>
                    <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                      <button type="button" onClick={() => onEditRuang(r)} aria-label={`Edit ${r.namaRuang}`} className="p-0.5 text-blue-600">
                        <Edit2 size={12} />
                      </button>
                      <button type="button" onClick={() => onDeleteRuang(r.id)} aria-label={`Hapus ${r.namaRuang}`} className="p-0.5 text-red-500">
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Search */}
      <div className="relative">
        <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input
          type="search"
          value={search}
          onChange={(e) => {
            onSearchChange(e.target.value);
            setPage(1);
          }}
          placeholder="Cari nama peserta atau NIS..."
          className="w-full h-11 pl-10 pr-4 rounded-full border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#0D1612] text-sm outline-none focus:border-[#059669]"
        />
      </div>

      {/* Participant Cards + On-Demand Single Card Trigger */}
      {loading ? (
        <div className="py-8 text-center text-xs text-text-secondary">Memuat distribusi peserta...</div>
      ) : pagedStudents.length === 0 ? (
        <div className="rounded-2xl border border-[#DCE5E0] bg-white p-6 text-center text-xs text-text-secondary">
          Belum ada distribusi peserta. Gunakan menu "Distribusi".
        </div>
      ) : (
        <div className="space-y-2.5">
          {pagedStudents.map((item, idx) => {
            const noPeserta = formatNomorPeserta(item, ujian, (curPage - 1) * effectiveLimit + idx);
            return (
              <article
                key={item.id}
                className="rounded-2xl border border-[#E5ECE9] dark:border-[#273B31] bg-white dark:bg-[#121D18] p-3 shadow-sm flex items-start justify-between gap-2.5"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <h4 className="text-sm font-extrabold text-text-primary dark:text-text-darkPrimary leading-snug break-words">
                    {item.siswa?.fullName || '-'}
                  </h4>
                  <p className="text-[11px] font-mono text-[#047857] dark:text-emerald-400 font-bold">
                    {noPeserta} • NIS {item.siswa?.nis || '-'}
                  </p>
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    <span className="px-2 py-0.5 rounded-md bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] text-[10.5px] font-bold">
                      {item.ruang?.namaRuang || '-'}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-[#F2F6F4] border border-[#DCE5E0] text-text-secondary text-[10.5px] font-bold">
                      Meja {item.nomorMeja || '-'}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-[#F2F6F4] border border-[#DCE5E0] text-text-secondary text-[10.5px] font-bold">
                      {item.siswa?.fullClassName || item.siswa?.className || '-'}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenPreviewKartu(item.id)}
                  aria-label={`Preview Kartu ${item.siswa?.fullName || ''}`}
                  className="min-h-[42px] px-3 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/60 text-[#047857] dark:text-emerald-300 text-xs font-extrabold inline-flex items-center gap-1 shrink-0 active:scale-95"
                >
                  <CreditCard size={14} />
                  <span>Kartu</span>
                </button>
              </article>
            );
          })}
        </div>
      )}

      <MobilePaginationBar
        page={curPage}
        entriesPerPage={entriesPerPage}
        total={filtered.length}
        onPageChange={setPage}
        onEntriesChange={setEntriesPerPage}
      />

      <ActionSheet
        isOpen={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="Tindakan Ruang & Distribusi"
        items={[
          ...(distribusi.length > 0
            ? [
                {
                  id: 'preview-1-card',
                  label: 'Preview 1 Kartu Peserta (On-Demand)',
                  icon: <CreditCard size={16} />,
                  variant: 'primary' as const,
                  onClick: () => onOpenPreviewKartu(filtered[0]?.id || distribusi[0]?.id),
                },
                {
                  id: 'export-excel-srv',
                  label: 'Export Excel Resmi Distribusi',
                  icon: <Download size={16} />,
                  onClick: onExportExcel,
                },
                {
                  id: 'copy',
                  label: 'Copy Daftar Peserta Ruang',
                  icon: <Copy size={16} />,
                  onClick: () => copyRowsToClipboard(filtered, RUANG_COLUMNS, 'Distribusi Peserta'),
                },
                {
                  id: 'print',
                  label: 'Print Ringkasan Ruang',
                  icon: <Printer size={16} />,
                  onClick: () => printRowsTable(filtered, RUANG_COLUMNS, 'Distribusi Peserta Ujian'),
                },
                {
                  id: 'excel-client',
                  label: 'Export Tabel Excel Cepat',
                  icon: <FileSpreadsheet size={16} />,
                  onClick: () => exportRowsToExcel(filtered, RUANG_COLUMNS, 'Distribusi_Peserta'),
                },
              ]
            : []),
          {
            id: 'ttd',
            label: 'Pengaturan TTD Export',
            icon: <Settings size={16} />,
            onClick: onToggleTtdSettings,
          },
          ...(distribusi.length > 0
            ? [
                {
                  id: 'reset-dist',
                  label: 'Reset Semua Distribusi',
                  icon: <Trash2 size={16} />,
                  variant: 'danger' as const,
                  onClick: onResetDistribusi,
                },
              ]
            : []),
        ]}
      />
    </div>
  );
};
