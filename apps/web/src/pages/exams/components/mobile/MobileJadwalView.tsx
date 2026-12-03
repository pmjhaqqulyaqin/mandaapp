import React, { useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Download,
  Edit2,
  FileSpreadsheet,
  MoreVertical,
  Pencil,
  Plus,
  Printer,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ActionSheet } from '../../../../components/mobile/ActionSheet';
import { MobilePaginationBar } from '../MobilePaginationBar';
import {
  copyRowsToClipboard,
  exportRowsToExcel,
  formatIndoDateFull,
  MobileTableColumn,
  printRowsTable,
  stripSeconds,
} from '../examMobileUtils';

interface MobileJadwalViewProps {
  jadwal: any[];
  filtered: any[];
  uniqueClasses: string[];
  loading: boolean;
  canEdit: boolean;
  search: string;
  onSearchChange: (v: string) => void;
  showAdd: boolean;
  editId: string | null;
  form: {
    tanggal: string;
    waktuMulai: string;
    waktuSelesai: string;
    subjectId: string;
    kelas: string;
    sesiKe: string;
  };
  subjects: any[];
  classList: any[];
  ujianData: any;
  holidays: any[];
  isEditMode: boolean;
  onToggleEditMode: () => void;
  onOpenAdd: () => void;
  onCloseAdd: () => void;
  onFormChange: (next: any) => void;
  onSave: () => void;
  onEditItem: (item: any) => void;
  onDeleteItem: (id: string) => void;
  onDownloadTemplate: () => void;
  onUploadExcel: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onExportPdf: () => void;
  onNotifyError: (msg: string) => void;
}

const JADWAL_COLUMNS: MobileTableColumn[] = [
  { header: 'Tanggal', key: 'tanggal', transform: (v) => (v ? new Date(v).toLocaleDateString('id-ID') : '-') },
  { header: 'Waktu Mulai', key: 'waktuMulai', transform: (v) => stripSeconds(v) },
  { header: 'Waktu Selesai', key: 'waktuSelesai', transform: (v) => stripSeconds(v) },
  { header: 'Mata Pelajaran', key: 'mataPelajaran', transform: (v) => v || '-' },
  { header: 'Kelas', key: 'kelas', transform: (v) => v || '-' },
];

export const MobileJadwalView: React.FC<MobileJadwalViewProps> = ({
  filtered,
  uniqueClasses,
  loading,
  canEdit,
  search,
  onSearchChange,
  showAdd,
  editId,
  form,
  subjects,
  classList,
  ujianData,
  holidays,
  isEditMode,
  onToggleEditMode,
  onOpenAdd,
  onCloseAdd,
  onFormChange,
  onSave,
  onEditItem,
  onDeleteItem,
  onDownloadTemplate,
  onUploadExcel,
  onExportPdf,
  onNotifyError,
}) => {
  const [selectedClass, setSelectedClass] = useState<string>('ALL');
  const [expandedDays, setExpandedDays] = useState<Record<string, boolean>>({});
  const [sheetOpen, setSheetOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [entriesPerPage, setEntriesPerPage] = useState(5);
  const uploadRef = useRef<HTMLInputElement>(null);

  const classFiltered = useMemo(() => {
    if (selectedClass === 'ALL') return filtered;
    return filtered.filter((j) => {
      const arr = String(j.kelas || '')
        .split(',')
        .map((c) => c.trim());
      return arr.includes(selectedClass);
    });
  }, [filtered, selectedClass]);

  const groupedDays = useMemo(() => {
    const map = new Map<string, any>();
    classFiltered.forEach((j) => {
      if (!map.has(j.tanggal)) {
        map.set(j.tanggal, { tanggal: j.tanggal, sessions: new Map<string, any>() });
      }
      const dObj = map.get(j.tanggal);
      const start = stripSeconds(j.waktuMulai);
      const end = stripSeconds(j.waktuSelesai);
      const sKey = `${start}__${end}`;
      if (!dObj.sessions.has(sKey)) {
        dObj.sessions.set(sKey, {
          key: sKey,
          waktuMulai: start,
          waktuSelesai: end,
          subjectMap: new Map<string, any>(),
        });
      }
      const sObj = dObj.sessions.get(sKey);
      const subjName = j.mataPelajaran || '-';
      if (!sObj.subjectMap.has(subjName)) {
        sObj.subjectMap.set(subjName, {
          mapel: subjName,
          kelasTags: new Set<string>(),
          sourceItems: [],
        });
      }
      const mObj = sObj.subjectMap.get(subjName);
      String(j.kelas || '')
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean)
        .forEach((c) => mObj.kelasTags.add(c));
      mObj.sourceItems.push(j);
    });

    return Array.from(map.values())
      .sort((a, b) => String(a.tanggal).localeCompare(String(b.tanggal)))
      .map((d) => ({
        ...d,
        fullDate: formatIndoDateFull(d.tanggal),
        sessions: Array.from(d.sessions.values())
          .sort((a: any, b: any) => String(a.waktuMulai).localeCompare(String(b.waktuMulai)))
          .map((s: any) => ({
            ...s,
            groups: Array.from(s.subjectMap.values()).map((g: any) => ({
              ...g,
              kelasList: Array.from(g.kelasTags),
            })),
          })),
      }));
  }, [classFiltered]);

  const effectiveLimit = entriesPerPage >= 9999 ? Math.max(1, groupedDays.length) : entriesPerPage;
  const totalPages = Math.max(1, Math.ceil(groupedDays.length / effectiveLimit));
  const curPage = Math.min(page, totalPages);
  const pagedDays = groupedDays.slice((curPage - 1) * effectiveLimit, curPage * effectiveLimit);

  return (
    <div className="md:hidden space-y-3 pb-24">
      <input
        ref={uploadRef}
        type="file"
        accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
        className="hidden"
        onChange={onUploadExcel}
      />

      {/* Primary CTA + Grouped Sheet Action */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => (showAdd ? onCloseAdd() : onOpenAdd())}
          className="flex-1 min-h-[44px] px-4 rounded-2xl bg-[#059669] hover:bg-[#047857] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-sm shadow-emerald-600/20 active:scale-[0.98] transition-all"
        >
          {showAdd ? <X size={16} /> : <Plus size={16} />}
          <span>{showAdd ? 'Tutup Form' : 'Input Manual'}</span>
        </button>

        <button
          type="button"
          onClick={() => setSheetOpen(true)}
          className="min-h-[44px] px-3.5 rounded-2xl bg-[#D1FAE5] dark:bg-emerald-950/60 text-[#065F46] dark:text-emerald-300 text-xs font-bold inline-flex items-center gap-1.5 shrink-0 active:scale-95"
        >
          <MoreVertical size={16} />
          <span>Sheet Aksi</span>
        </button>
      </div>

      {/* Mobile Add/Edit Form */}
      {showAdd && (
        <div className="rounded-2xl border border-emerald-200 dark:border-emerald-800/40 bg-[#F4FBF8] dark:bg-[#14221B] p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-extrabold text-[#065F46] dark:text-emerald-300">
              {editId ? 'Edit Jadwal Sesi' : 'Tambah Jadwal Ujian Manual'}
            </h4>
            <button type="button" onClick={onCloseAdd} aria-label="Tutup form" className="text-gray-400">
              <X size={16} />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2.5">
            <label className="block">
              <span className="text-[11px] font-bold text-text-secondary mb-1 block">Tanggal Ujian</span>
              <input
                type="date"
                min={ujianData?.tanggalMulai}
                max={ujianData?.tanggalSelesai}
                value={form.tanggal}
                onChange={(e) => {
                  const t = e.target.value;
                  if (!t) return onFormChange({ ...form, tanggal: '' });
                  if (new Date(t).getDay() === 0) {
                    onNotifyError('Hari Minggu tidak diperbolehkan');
                    return onFormChange({ ...form, tanggal: '' });
                  }
                  const isHoliday = holidays.find((h) => t >= h.eventDate && t <= (h.endDate || h.eventDate));
                  if (isHoliday) {
                    onNotifyError(`Hari libur: ${isHoliday.title}`);
                    return onFormChange({ ...form, tanggal: '' });
                  }
                  onFormChange({ ...form, tanggal: t });
                }}
                className="w-full h-11 px-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#0D1612] text-sm"
              />
            </label>

            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="text-[11px] font-bold text-text-secondary mb-1 block">Waktu Mulai</span>
                <input
                  type="time"
                  value={form.waktuMulai}
                  onChange={(e) => onFormChange({ ...form, waktuMulai: e.target.value })}
                  className="w-full h-11 px-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#0D1612] text-sm"
                />
              </label>
              <label className="block">
                <span className="text-[11px] font-bold text-text-secondary mb-1 block">Waktu Selesai</span>
                <input
                  type="time"
                  value={form.waktuSelesai}
                  onChange={(e) => onFormChange({ ...form, waktuSelesai: e.target.value })}
                  className="w-full h-11 px-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#0D1612] text-sm"
                />
              </label>
            </div>

            <label className="block">
              <span className="text-[11px] font-bold text-text-secondary mb-1 block">Mata Pelajaran</span>
              <select
                value={form.subjectId}
                onChange={(e) => onFormChange({ ...form, subjectId: e.target.value })}
                className="w-full h-11 px-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#0D1612] text-sm font-medium"
              >
                <option value="">Pilih Mata Pelajaran...</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nama}
                  </option>
                ))}
              </select>
            </label>

            <div>
              <span className="text-[11px] font-bold text-text-secondary mb-1 block">Kelas</span>
              <input
                value={form.kelas}
                placeholder="Contoh: X-1, X-2"
                onChange={(e) => onFormChange({ ...form, kelas: e.target.value })}
                className="w-full h-11 px-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#0D1612] text-sm mb-2"
              />
              <div className="flex flex-wrap gap-1.5">
                {classList
                  .filter((c) => (ujianData?.pengaturan?.kelasPeserta || []).includes(c.id))
                  .map((c) => {
                    const label = c.name;
                    const active = form.kelas.includes(label);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          const current = form.kelas
                            .split(',')
                            .map((x) => x.trim())
                            .filter(Boolean);
                          const next = current.includes(label)
                            ? current.filter((x) => x !== label)
                            : [...current, label];
                          onFormChange({ ...form, kelas: next.join(', ') });
                        }}
                        className={`min-h-[32px] px-2.5 rounded-lg text-xs font-bold border ${
                          active
                            ? 'bg-[#059669] text-white border-[#059669]'
                            : 'bg-white dark:bg-[#0D1612] border-[#DCE5E0] dark:border-[#273B31] text-text-secondary'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onCloseAdd}
              className="min-h-[42px] px-4 rounded-xl border border-[#DCE5E0] bg-white text-xs font-bold"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={onSave}
              className="min-h-[42px] px-5 rounded-xl bg-[#059669] text-white text-xs font-bold shadow-sm"
            >
              {editId ? 'Update' : 'Simpan'}
            </button>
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
          placeholder="Cari mapel atau kelas..."
          className="w-full h-11 pl-10 pr-4 rounded-full border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#0D1612] text-sm outline-none focus:border-[#059669]"
        />
      </div>

      {/* Horizontal Class Filter Chips */}
      {uniqueClasses.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar pb-0.5">
          <button
            type="button"
            onClick={() => {
              setSelectedClass('ALL');
              setPage(1);
            }}
            className={`shrink-0 min-h-[36px] px-3 rounded-xl text-xs font-bold border ${
              selectedClass === 'ALL'
                ? 'bg-[#065F46] text-white border-[#065F46]'
                : 'bg-white dark:bg-[#121D18] border-[#DCE5E0] dark:border-[#273B31] text-text-secondary'
            }`}
          >
            Semua Kelas ({uniqueClasses.length})
          </button>
          {uniqueClasses.map((cls) => (
            <button
              key={cls}
              type="button"
              onClick={() => {
                setSelectedClass(cls);
                setPage(1);
              }}
              className={`shrink-0 min-h-[36px] px-3 rounded-xl text-xs font-bold border ${
                selectedClass === cls
                  ? 'bg-[#065F46] text-white border-[#065F46]'
                  : 'bg-white dark:bg-[#121D18] border-[#DCE5E0] dark:border-[#273B31] text-text-secondary'
              }`}
            >
              {cls}
            </button>
          ))}
        </div>
      )}

      {/* Material Timeline Date Cards (Merged by Mapel per Session + Clean HH:MM) */}
      {loading ? (
        <div className="py-10 text-center text-xs text-text-secondary">Memuat jadwal ujian...</div>
      ) : pagedDays.length === 0 ? (
        <div className="rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] p-6 text-center text-xs text-text-secondary">
          Belum ada jadwal ujian sesuai filter. Ketuk "Input Manual" atau gunakan "Template Excel".
        </div>
      ) : (
        <div className="space-y-2.5">
          {pagedDays.map((day, dIdx) => {
            const isOpen = expandedDays[day.tanggal] !== undefined ? expandedDays[day.tanggal] : dIdx < 3;
            return (
              <section
                key={day.tanggal}
                className="rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] shadow-sm overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setExpandedDays((p) => ({ ...p, [day.tanggal]: !isOpen }))}
                  className="w-full px-3.5 py-3 flex items-center justify-between gap-2 text-left"
                >
                  <h3 className="text-sm font-extrabold text-text-primary dark:text-text-darkPrimary">
                    {day.fullDate}
                  </h3>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#ECFDF5] dark:bg-emerald-950/60 text-[#047857] dark:text-emerald-300 text-[11px] font-extrabold">
                      {day.sessions.length} Sesi
                    </span>
                    {isOpen ? <ChevronUp size={16} className="text-text-secondary" /> : <ChevronDown size={16} className="text-text-secondary" />}
                  </div>
                </button>

                {isOpen && (
                  <div className="px-3.5 pb-3.5 pt-2 border-t border-[#EEF2F0] dark:border-[#22352C] space-y-3">
                    {day.sessions.map((ses: any) => (
                      <div key={ses.key} className="pl-3 border-l-[3px] border-[#10B981] space-y-2">
                        <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#047857] dark:text-emerald-400">
                          <Clock size={13} />
                          <span className="tabular-nums">
                            {ses.waktuMulai} – {ses.waktuSelesai}
                          </span>
                        </div>

                        <div className="space-y-1.5">
                          {ses.groups.map((grp: any) => {
                            const primaryItem = grp.sourceItems[0];
                            return (
                              <div
                                key={`${ses.key}-${grp.mapel}`}
                                className="rounded-xl bg-[#F4FBF8] dark:bg-[#16271F] border border-[#D1FAE5] dark:border-emerald-900/40 p-2.5 flex items-start justify-between gap-2"
                              >
                                <div className="min-w-0 flex-1 space-y-1">
                                  <div className="text-[13px] font-bold text-text-primary dark:text-text-darkPrimary leading-snug break-words">
                                    {grp.mapel}
                                  </div>
                                  {grp.kelasList.length > 0 && (
                                    <div className="flex flex-wrap gap-1">
                                      {grp.kelasList.map((k: string) => (
                                        <span
                                          key={k}
                                          className="px-2 py-0.5 rounded-md bg-white dark:bg-[#0D1612] border border-[#A7F3D0] dark:border-emerald-800/40 text-[#065F46] dark:text-emerald-300 text-[10px] font-bold"
                                        >
                                          {k}
                                        </span>
                                      ))}
                                    </div>
                                  )}
                                </div>

                                {canEdit && primaryItem && (
                                  <div className="flex items-center gap-1 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => onEditItem(primaryItem)}
                                      aria-label={`Edit ${grp.mapel}`}
                                      className="w-8 h-8 rounded-lg bg-white dark:bg-[#0D1612] border border-[#DCE5E0] dark:border-[#273B31] text-indigo-600 flex items-center justify-center active:scale-95"
                                    >
                                      <Edit2 size={13} />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => onDeleteItem(primaryItem.id)}
                                      aria-label={`Hapus ${grp.mapel}`}
                                      className="w-8 h-8 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/40 text-red-600 flex items-center justify-center active:scale-95"
                                    >
                                      <Trash2 size={13} />
                                    </button>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      <MobilePaginationBar
        page={curPage}
        entriesPerPage={entriesPerPage}
        total={groupedDays.length}
        onPageChange={setPage}
        onEntriesChange={setEntriesPerPage}
      />

      <ActionSheet
        isOpen={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="Tindakan Jadwal Ujian"
        subtitle={`${filtered.length} entri jadwal terdaftar`}
        items={[
          {
            id: 'template',
            label: 'Download Template Excel',
            icon: <Download size={16} />,
            onClick: onDownloadTemplate,
          },
          {
            id: 'upload',
            label: 'Upload Excel Jadwal',
            icon: <Upload size={16} />,
            onClick: () => uploadRef.current?.click(),
          },
          {
            id: 'export-pdf',
            label: 'Export / Cetak Jadwal',
            icon: <Printer size={16} />,
            variant: 'primary',
            onClick: onExportPdf,
          },
          ...(canEdit
            ? [
                {
                  id: 'toggle-edit',
                  label: isEditMode ? 'Matikan Mode Edit' : 'Aktifkan Mode Edit Cepat',
                  icon: <Pencil size={16} />,
                  onClick: onToggleEditMode,
                },
              ]
            : []),
          {
            id: 'copy',
            label: 'Copy Tabel Jadwal',
            icon: <Copy size={16} />,
            onClick: () => copyRowsToClipboard(filtered, JADWAL_COLUMNS, 'Jadwal Ujian'),
          },
          {
            id: 'print',
            label: 'Print Ringkasan Jadwal',
            icon: <Printer size={16} />,
            onClick: () => printRowsTable(filtered, JADWAL_COLUMNS, 'Jadwal Ujian'),
          },
          {
            id: 'excel',
            label: 'Export Excel Data',
            icon: <FileSpreadsheet size={16} />,
            onClick: () => exportRowsToExcel(filtered, JADWAL_COLUMNS, 'Jadwal_Ujian'),
          },
        ]}
      />
    </div>
  );
};
