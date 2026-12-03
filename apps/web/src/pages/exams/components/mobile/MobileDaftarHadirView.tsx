import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Clock,
  Copy,
  Download,
  FileSpreadsheet,
  MoreVertical,
  Printer,
  Search,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { ActionSheet } from '../../../../components/mobile/ActionSheet';
import { MobilePaginationBar } from '../MobilePaginationBar';
import {
  copyRowsToClipboard,
  exportRowsToExcel,
  formatNomorPeserta,
  MobileTableColumn,
  printRowsTable,
} from '../examMobileUtils';

type AttendanceStatus = 'Hadir' | 'Izin' | 'Sakit' | 'Tidak Hadir';

interface MobileDaftarHadirViewProps {
  ujian: any;
  rooms: any[];
  distribusi: any[];
  filtered: any[];
  employees: any[];
  panitia: any[];
  kelasList: string[];
  loading: boolean;
  activePreview: string;
  onSelectDocType: (key: string) => void;
  selectedRoomId: string;
  onSelectRoomId: (id: string) => void;
  selectedKelas: string;
  onSelectKelas: (cls: string) => void;
  search: string;
  onSearchChange: (v: string) => void;
  onPrintPdf: () => void;
  onExportExcel: (key: string) => void;
}

const DH_COLUMNS: MobileTableColumn[] = [
  { header: 'NIS', key: 'siswa', transform: (v) => v?.nis || '-' },
  { header: 'NISN', key: 'siswa', transform: (v) => v?.nisn || '-' },
  { header: 'Nama Peserta', key: 'siswa', transform: (v) => v?.fullName || '-' },
  { header: 'Kelas', key: 'siswa', transform: (v) => v?.fullClassName || v?.className || '-' },
  { header: 'Ruang', key: 'ruang', transform: (v) => v?.namaRuang || '-' },
];

export const MobileDaftarHadirView: React.FC<MobileDaftarHadirViewProps> = ({
  ujian,
  rooms,
  distribusi,
  filtered,
  employees,
  panitia,
  kelasList,
  loading,
  activePreview,
  onSelectDocType,
  selectedRoomId,
  onSelectRoomId,
  selectedKelas,
  onSelectKelas,
  search,
  onSearchChange,
  onPrintPdf,
  onExportExcel,
}) => {
  const [statusMap, setStatusMap] = useState<Record<string, AttendanceStatus>>({});
  const [statusFilter, setStatusFilter] = useState<'ALL' | AttendanceStatus>('ALL');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [entriesPerPage, setEntriesPerPage] = useState(10);
  const tapLockRef = useRef<Record<string, number>>({});

  const docs = [
    { key: 'dh-peserta', label: 'Peserta' },
    { key: 'dh-pengawas', label: 'Pengawas' },
    { key: 'dh-panitia', label: 'Panitia' },
    { key: 'dh-kelas', label: 'Per Kelas' },
  ];

  const handleSetStatus = (row: any, nextStatus: AttendanceStatus) => {
    const now = Date.now();
    if (tapLockRef.current[row.id] && now - tapLockRef.current[row.id] < 350) {
      return;
    }
    tapLockRef.current[row.id] = now;
    setStatusMap((prev) => ({ ...prev, [row.id]: nextStatus }));
    toast.success(`${row.siswa?.fullName || 'Peserta'} ditandai ${nextStatus}`);
  };

  const summary = useMemo(() => {
    const out = { hadir: 0, izin: 0, sakit: 0, alfa: 0 };
    distribusi.forEach((d) => {
      const st = statusMap[d.id] || 'Hadir';
      if (st === 'Hadir') out.hadir++;
      else if (st === 'Izin') out.izin++;
      else if (st === 'Sakit') out.sakit++;
      else out.alfa++;
    });
    return out;
  }, [distribusi, statusMap]);

  const studentRows = useMemo(() => {
    return filtered.filter((d) => {
      const cls = d.siswa?.fullClassName || d.siswa?.className || '';
      const matchClass = selectedKelas === 'ALL' || cls === selectedKelas;
      const st = statusMap[d.id] || 'Hadir';
      const matchStatus = statusFilter === 'ALL' || st === statusFilter;
      return matchClass && matchStatus;
    });
  }, [filtered, selectedKelas, statusFilter, statusMap]);

  const pengawasEmployees = useMemo(() => {
    const g1: string[] = ujian?.pengaturan?.pengawasGroups?.group1 || [];
    const g2: string[] = ujian?.pengaturan?.pengawasGroups?.group2 || [];
    return employees
      .filter((e) => g1.includes(e.id) || g2.includes(e.id))
      .map((e) => ({
        ...e,
        kelompok: g1.includes(e.id) ? 'Kelompok I (Angka)' : 'Kelompok II (Huruf)',
      }));
  }, [employees, ujian]);

  const effectiveLimit = entriesPerPage >= 9999 ? Math.max(1, studentRows.length) : entriesPerPage;
  const totalPages = Math.max(1, Math.ceil(studentRows.length / effectiveLimit));
  const curPage = Math.min(page, totalPages);
  const pagedStudents = studentRows.slice((curPage - 1) * effectiveLimit, curPage * effectiveLimit);

  return (
    <div className="md:hidden space-y-3 pb-24">
      {/* Top Action Row */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => (activePreview === 'dh-peserta' ? onPrintPdf() : onExportExcel(activePreview))}
          className="flex-1 min-h-[44px] px-4 rounded-2xl bg-[#059669] hover:bg-[#047857] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-sm active:scale-[0.98]"
        >
          {activePreview === 'dh-peserta' ? <Printer size={15} /> : <Download size={15} />}
          <span>{activePreview === 'dh-peserta' ? 'Cetak PDF Peserta' : 'Export Excel'}</span>
        </button>
        <button
          type="button"
          onClick={() => setSheetOpen(true)}
          className="min-h-[44px] px-3.5 rounded-2xl bg-[#D1FAE5] dark:bg-emerald-950/60 text-[#065F46] dark:text-emerald-300 text-xs font-bold inline-flex items-center gap-1.5 shrink-0 active:scale-95"
        >
          <MoreVertical size={16} />
          <span>Export Sheet</span>
        </button>
      </div>

      {/* Document Type Chips */}
      <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar pb-0.5">
        {docs.map((d) => (
          <button
            key={d.key}
            type="button"
            onClick={() => {
              onSelectDocType(d.key);
              setPage(1);
            }}
            className={`shrink-0 min-h-[36px] px-3.5 rounded-xl text-xs font-bold border ${
              activePreview === d.key
                ? 'bg-[#065F46] text-white border-[#065F46]'
                : 'bg-white dark:bg-[#121D18] border-[#DCE5E0] dark:border-[#273B31] text-text-secondary'
            }`}
          >
            {d.label}
          </button>
        ))}
      </div>

      {activePreview === 'dh-pengawas' ? (
        loading ? (
          <div className="py-8 text-center text-xs text-text-secondary">Memuat pengawas...</div>
        ) : pengawasEmployees.length === 0 ? (
          <div className="rounded-2xl border border-[#DCE5E0] bg-white p-6 text-center text-xs text-text-secondary">
            Belum ada pengawas ditugaskan pada ujian ini.
          </div>
        ) : (
          <div className="space-y-2">
            {pengawasEmployees.map((emp) => (
              <div
                key={emp.id}
                className="rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] p-3 flex items-center gap-3"
              >
                <div className="w-10 h-10 rounded-xl bg-emerald-100 text-[#065F46] font-extrabold text-sm flex items-center justify-center shrink-0">
                  {(emp.name || 'P')[0]}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-extrabold truncate">{emp.name || '-'}</div>
                  <div className="text-[11px] text-text-secondary font-mono">
                    NIP {emp.nip || '-'} • {emp.pangkatGolongan || emp.pangkat_golongan || '-'}
                  </div>
                  <span className="inline-block mt-1 px-2 py-0.5 rounded-md bg-emerald-50 text-[#047857] text-[10px] font-bold">
                    {emp.kelompok}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )
      ) : activePreview === 'dh-panitia' ? (
        loading ? (
          <div className="py-8 text-center text-xs text-text-secondary">Memuat panitia...</div>
        ) : panitia.length === 0 ? (
          <div className="rounded-2xl border border-[#DCE5E0] bg-white p-6 text-center text-xs text-text-secondary">
            Belum ada anggota panitia pada ujian ini.
          </div>
        ) : (
          <div className="space-y-2">
            {panitia
              .slice()
              .sort((a, b) => (a.urutan || 0) - (b.urutan || 0))
              .map((p) => {
                const emp = p.pegawai || {};
                return (
                  <div
                    key={p.id}
                    className="rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] p-3 flex items-center gap-3"
                  >
                    <div className="w-10 h-10 rounded-xl bg-violet-100 text-violet-700 font-extrabold text-sm flex items-center justify-center shrink-0">
                      {(emp.name || 'P')[0]}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-extrabold truncate">{emp.name || '-'}</div>
                      <div className="text-[11px] text-text-secondary font-mono">NIP {emp.nip || '-'}</div>
                      <span className="inline-block mt-1 px-2 py-0.5 rounded-md bg-violet-50 text-violet-700 text-[10px] font-bold">
                        {p.jabatan || '-'}
                      </span>
                    </div>
                  </div>
                );
              })}
          </div>
        )
      ) : (
        <>
          {/* Clickable Summary Attendance Tiles */}
          <div className="grid grid-cols-4 gap-1.5">
            {([
              ['Hadir', summary.hadir, 'text-[#059669]', 'Hadir'],
              ['Izin', summary.izin, 'text-blue-600', 'Izin'],
              ['Sakit', summary.sakit, 'text-amber-600', 'Sakit'],
              ['Tidak Hadir', summary.alfa, 'text-red-600', 'Alfa'],
            ] as const).map(([key, count, colorCls, lbl]) => {
              const active = statusFilter === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setStatusFilter(active ? 'ALL' : key);
                    setPage(1);
                  }}
                  className={`rounded-2xl border p-2 text-center transition-all ${
                    active
                      ? 'bg-[#ECFDF5] dark:bg-emerald-950/60 border-[#059669]'
                      : 'bg-white dark:bg-[#121D18] border-[#DCE5E0] dark:border-[#273B31]'
                  }`}
                >
                  <div className={`text-base font-extrabold tabular-nums ${colorCls}`}>{count}</div>
                  <div className="text-[10.5px] font-bold text-text-secondary">{lbl}</div>
                </button>
              );
            })}
          </div>

          {/* Room & Class Filters */}
          <div className="grid grid-cols-2 gap-2">
            <select
              aria-label="Filter Ruang Daftar Hadir"
              value={selectedRoomId}
              onChange={(e) => {
                onSelectRoomId(e.target.value);
                setPage(1);
              }}
              className="w-full h-11 px-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] text-xs font-bold outline-none"
            >
              <option value="ALL">Semua Ruang</option>
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.namaRuang}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter Kelas Daftar Hadir"
              value={selectedKelas}
              onChange={(e) => {
                onSelectKelas(e.target.value);
                setPage(1);
              }}
              className="w-full h-11 px-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] text-xs font-bold outline-none"
            >
              <option value="ALL">Semua Kelas</option>
              {kelasList.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
          </div>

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
              placeholder="Cari nama / NIS / NISN..."
              className="w-full h-11 pl-10 pr-4 rounded-full border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#0D1612] text-sm outline-none focus:border-[#059669]"
            />
          </div>

          <p className="text-[11px] text-text-secondary bg-[#F2F6F4] dark:bg-[#182921] px-3 py-2 rounded-xl leading-snug">
            Roll-call cepat ruang: penandaan Hadir/Izin/Sakit/Alfa tersimpan pada sesi perangkat; export lembar resmi melalui Cetak PDF atau Excel.
          </p>

          {/* 1-Hand Ergonomic Roll-Call Cards */}
          {loading ? (
            <div className="py-8 text-center text-xs text-text-secondary">Memuat daftar hadir...</div>
          ) : pagedStudents.length === 0 ? (
            <div className="rounded-2xl border border-[#DCE5E0] bg-white p-6 text-center text-xs text-text-secondary">
              Tidak ada data peserta sesuai filter.
            </div>
          ) : (
            <div className="space-y-2.5">
              {pagedStudents.map((item, idx) => {
                const curStatus: AttendanceStatus = statusMap[item.id] || 'Hadir';
                const noPeserta = formatNomorPeserta(item, ujian, (curPage - 1) * effectiveLimit + idx);
                const opts: { val: AttendanceStatus; label: string; icon: React.ReactNode; activeCls: string }[] = [
                  { val: 'Hadir', label: 'Hadir', icon: <Check size={14} />, activeCls: 'bg-[#059669] text-white shadow-sm' },
                  { val: 'Izin', label: 'Izin', icon: <Clock size={14} />, activeCls: 'bg-blue-600 text-white shadow-sm' },
                  { val: 'Sakit', label: 'Sakit', icon: <AlertCircle size={14} />, activeCls: 'bg-amber-600 text-white shadow-sm' },
                  { val: 'Tidak Hadir', label: 'Alfa', icon: <X size={14} />, activeCls: 'bg-red-600 text-white shadow-sm' },
                ];

                return (
                  <article
                    key={item.id}
                    className="rounded-2xl border border-[#E5ECE9] dark:border-[#273B31] bg-white dark:bg-[#121D18] p-3 shadow-sm space-y-2.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-block font-mono text-[11px] font-extrabold text-[#047857] bg-[#ECFDF5] dark:bg-emerald-950/60 px-2 py-0.5 rounded-md whitespace-nowrap">
                          {noPeserta}
                        </span>
                        <span className="text-[10.5px] font-bold text-text-secondary whitespace-nowrap">
                          {item.siswa?.fullClassName || item.siswa?.className || '-'} • {item.ruang?.namaRuang || '-'} (Meja {item.nomorMeja || '-'})
                        </span>
                      </div>
                      <h4 className="text-sm font-extrabold text-text-primary dark:text-text-darkPrimary leading-snug break-words mt-1">
                        {item.siswa?.fullName || '-'}
                      </h4>
                    </div>

                    <div className="grid grid-cols-4 gap-1 bg-[#F2F6F4] dark:bg-[#182921] p-1 rounded-2xl">
                      {opts.map((o) => {
                        const active = curStatus === o.val;
                        return (
                          <button
                            key={o.val}
                            type="button"
                            onClick={() => handleSetStatus(item, o.val)}
                            className={`min-h-[46px] rounded-xl text-[11px] font-extrabold flex flex-col items-center justify-center gap-0.5 transition-all active:scale-95 ${
                              active ? o.activeCls : 'text-text-secondary hover:text-text-primary'
                            }`}
                          >
                            {o.icon}
                            <span>{o.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          <MobilePaginationBar
            page={curPage}
            entriesPerPage={entriesPerPage}
            total={studentRows.length}
            onPageChange={setPage}
            onEntriesChange={setEntriesPerPage}
          />
        </>
      )}

      <ActionSheet
        isOpen={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="Export & Cetak Daftar Hadir"
        items={[
          ...(activePreview === 'dh-peserta'
            ? [
                {
                  id: 'pdf',
                  label: 'Cetak PDF Daftar Hadir Peserta',
                  icon: <Printer size={16} />,
                  variant: 'primary' as const,
                  onClick: onPrintPdf,
                },
              ]
            : []),
          {
            id: 'excel-server',
            label: 'Export Excel Resmi',
            icon: <Download size={16} />,
            onClick: () => onExportExcel(activePreview),
          },
          {
            id: 'copy',
            label: 'Copy Daftar Peserta',
            icon: <Copy size={16} />,
            onClick: () => copyRowsToClipboard(studentRows, DH_COLUMNS, 'Daftar Hadir'),
          },
          {
            id: 'print-list',
            label: 'Print Daftar Cepat',
            icon: <Printer size={16} />,
            onClick: () => printRowsTable(studentRows, DH_COLUMNS, 'Daftar Hadir Ujian'),
          },
          {
            id: 'excel-quick',
            label: 'Unduh Tabel Excel Cepat',
            icon: <FileSpreadsheet size={16} />,
            onClick: () => exportRowsToExcel(studentRows, DH_COLUMNS, 'Daftar_Hadir_Peserta'),
          },
        ]}
      />
    </div>
  );
};
