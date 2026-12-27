import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  Loader2,
  MoreVertical,
  Printer,
  RotateCcw,
  Save,
  Search,
  Settings2,
  X,
} from 'lucide-react';
import { ActionSheet } from '../../../../components/mobile/ActionSheet';
import { MobilePaginationBar } from '../MobilePaginationBar';

interface FormatConfig {
  tipe: 'pilihan_ganda' | 'esai' | 'campuran';
  jumlahPG: number;
  jumlahEsai: number;
  bobotPG: number;
  bobotEsai: number;
  kolomRemedial: boolean;
}

interface MobileFormatNilaiViewProps {
  uniqueMapelList: string[];
  selectedMapel: string;
  onSelectMapel: (m: string) => void;
  getFormatForMapel: (m: string) => FormatConfig;
  perMapelFormat: Record<string, FormatConfig>;
  currentFormat: FormatConfig;
  hasCustomFormat: boolean;
  onUpdateFormat: (patch: Partial<FormatConfig>) => void;
  onSaveConfig: () => void;
  saving: boolean;
  onResetMapel: (m: string) => void;
  rooms: any[];
  selectedRoomId: string;
  onSelectRoomId: (id: string) => void;
  search: string;
  onSearchChange: (v: string) => void;
  previewStudents: any[];
  getNomorPeserta: (item: any, idx: number) => string;
  onPrintPdf: (mapel?: string) => void;
  onExportExcel: (mapel?: string) => void;
}

export const MobileFormatNilaiView: React.FC<MobileFormatNilaiViewProps> = ({
  uniqueMapelList,
  selectedMapel,
  onSelectMapel,
  getFormatForMapel,
  perMapelFormat,
  currentFormat,
  hasCustomFormat,
  onUpdateFormat,
  onSaveConfig,
  saving,
  onResetMapel,
  rooms,
  selectedRoomId,
  onSelectRoomId,
  search,
  onSearchChange,
  previewStudents,
  getNomorPeserta,
  onPrintPdf,
  onExportExcel,
}) => {
  const [configOpen, setConfigOpen] = useState(false);
  const [mapelPickerOpen, setMapelPickerOpen] = useState(false);
  const [mapelSearch, setMapelSearch] = useState('');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [entriesPerPage, setEntriesPerPage] = useState(10);

  const filteredMapels = useMemo(() => {
    const q = mapelSearch.trim().toLowerCase();
    if (!q) return uniqueMapelList;
    return uniqueMapelList.filter((m) => m.toLowerCase().includes(q));
  }, [uniqueMapelList, mapelSearch]);

  const effectiveLimit = entriesPerPage >= 9999 ? Math.max(1, previewStudents.length) : entriesPerPage;
  const totalPages = Math.max(1, Math.ceil(previewStudents.length / effectiveLimit));
  const curPage = Math.min(page, totalPages);
  const pagedStudents = previewStudents.slice((curPage - 1) * effectiveLimit, curPage * effectiveLimit);

  if (uniqueMapelList.length === 0) {
    return (
      <div className="md:hidden pb-24">
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-center space-y-1">
          <BookOpen size={28} className="mx-auto text-amber-500" />
          <p className="text-sm font-bold text-amber-800">Belum ada jadwal ujian</p>
          <p className="text-xs text-amber-700">
            Tambahkan jadwal di tab Jadwal Ujian agar daftar mata pelajaran otomatis muncul di sini.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="md:hidden space-y-3 pb-24">
      {/* Primary CTA */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onPrintPdf(selectedMapel || undefined)}
          className="flex-1 min-h-[44px] px-3.5 rounded-2xl bg-[#059669] hover:bg-[#047857] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-sm active:scale-[0.98] min-w-0"
        >
          <Printer size={15} className="shrink-0" />
          <span className="truncate">Cetak PDF ({selectedMapel || 'Mapel'})</span>
        </button>
        <button
          type="button"
          onClick={() => setSheetOpen(true)}
          className="min-h-[44px] px-3.5 rounded-2xl bg-[#D1FAE5] dark:bg-emerald-950/60 text-[#065F46] dark:text-emerald-300 text-xs font-bold inline-flex items-center gap-1.5 shrink-0 active:scale-95"
        >
          <MoreVertical size={16} />
          <span>Sheet</span>
        </button>
      </div>

      {/* Prominent Searchable Mapel Picker Trigger (handles 28+ subjects cleanly!) */}
      <button
        type="button"
        onClick={() => setMapelPickerOpen(true)}
        className="w-full min-h-[48px] px-3.5 py-2.5 rounded-2xl border border-[#059669]/40 bg-[#ECFDF5] dark:bg-emerald-950/40 text-left flex items-center justify-between gap-2 active:scale-[0.99]"
      >
        <div className="min-w-0 flex-1">
          <div className="text-[10.5px] font-extrabold uppercase tracking-wide text-[#047857] dark:text-emerald-300">
            Pilih Mata Pelajaran ({uniqueMapelList.length} Mapel)
          </div>
          <div className="text-sm font-extrabold text-text-primary dark:text-text-darkPrimary truncate flex items-center gap-1.5">
            <span className="truncate">{selectedMapel || '-'}</span>
            {hasCustomFormat && (
              <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9.5px] font-extrabold shrink-0">
                CUSTOM
              </span>
            )}
          </div>
        </div>
        <div className="px-2.5 py-1 rounded-xl bg-white dark:bg-[#121D18] border border-[#DCE5E0] text-xs font-bold text-[#059669] inline-flex items-center gap-1 shrink-0">
          <span>Ganti</span>
          <ChevronDown size={14} />
        </div>
      </button>

      {/* Horizontal Quick Mapel Chips */}
      <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar pb-0.5">
        {uniqueMapelList.map((m) => {
          const active = selectedMapel === m;
          const fmt = getFormatForMapel(m);
          return (
            <button
              key={m}
              type="button"
              onClick={() => {
                onSelectMapel(m);
                setPage(1);
              }}
              className={`shrink-0 min-h-[38px] px-3 rounded-xl border text-left transition-all ${
                active
                  ? 'bg-[#065F46] text-white border-[#065F46]'
                  : 'bg-white dark:bg-[#121D18] border-[#DCE5E0] dark:border-[#273B31] text-text-primary'
              }`}
            >
              <div className="text-xs font-bold flex items-center gap-1.5">
                <span>{m}</span>
                {perMapelFormat[m] && (
                  <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" title="Custom" />
                )}
              </div>
              <div className={`text-[10px] ${active ? 'text-emerald-100' : 'text-text-secondary'}`}>
                {fmt.tipe === 'campuran'
                  ? `PG ${fmt.bobotPG}% / Esai ${fmt.bobotEsai}%`
                  : fmt.tipe === 'pilihan_ganda'
                  ? 'Pilihan Ganda'
                  : 'Esai'}
              </div>
            </button>
          );
        })}
      </div>

      {/* Accordion Config Format Card */}
      <section className="rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] overflow-hidden shadow-sm">
        <button
          type="button"
          onClick={() => setConfigOpen(!configOpen)}
          className="w-full px-3.5 py-3 flex items-center justify-between gap-2 text-left"
        >
          <div className="min-w-0 flex items-center gap-2">
            <Settings2 size={16} className="text-[#059669] shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-text-primary dark:text-text-darkPrimary truncate">
                Atur Format — {selectedMapel || 'Default'}
              </div>
              <div className="text-[11px] text-[#047857] font-bold">
                {currentFormat.tipe === 'pilihan_ganda'
                  ? `${currentFormat.jumlahPG} Soal PG (100%)`
                  : currentFormat.tipe === 'esai'
                  ? `${currentFormat.jumlahEsai} Soal Esai (100%)`
                  : `PG ${currentFormat.jumlahPG} (${currentFormat.bobotPG}%) • Esai ${currentFormat.jumlahEsai} (${currentFormat.bobotEsai}%)`}
              </div>
            </div>
          </div>
          {configOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>

        {configOpen && (
          <div className="px-3.5 pb-3.5 pt-2 border-t border-[#EEF2F0] dark:border-[#22352C] space-y-3">
            <div className="grid grid-cols-3 gap-1.5">
              {([
                ['pilihan_ganda', 'PG'],
                ['esai', 'Esai'],
                ['campuran', 'Campuran'],
              ] as const).map(([val, lbl]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => onUpdateFormat({ tipe: val })}
                  className={`min-h-[38px] rounded-xl text-xs font-bold border ${
                    currentFormat.tipe === val
                      ? 'bg-[#059669] text-white border-[#059669]'
                      : 'bg-[#F8FAF9] border-[#DCE5E0] text-text-secondary'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2">
              {(currentFormat.tipe === 'pilihan_ganda' || currentFormat.tipe === 'campuran') && (
                <label className="block">
                  <span className="text-[11px] font-bold text-text-secondary mb-1 block">Jumlah Soal PG</span>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={currentFormat.jumlahPG}
                    onChange={(e) => onUpdateFormat({ jumlahPG: parseInt(e.target.value, 10) || 0 })}
                    className="w-full h-10 px-3 rounded-xl border border-[#DCE5E0] bg-white text-sm font-mono font-bold text-center"
                  />
                </label>
              )}
              {(currentFormat.tipe === 'esai' || currentFormat.tipe === 'campuran') && (
                <label className="block">
                  <span className="text-[11px] font-bold text-text-secondary mb-1 block">Jumlah Soal Esai</span>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={currentFormat.jumlahEsai}
                    onChange={(e) => onUpdateFormat({ jumlahEsai: parseInt(e.target.value, 10) || 0 })}
                    className="w-full h-10 px-3 rounded-xl border border-[#DCE5E0] bg-white text-sm font-mono font-bold text-center"
                  />
                </label>
              )}
              {currentFormat.tipe === 'campuran' && (
                <>
                  <label className="block">
                    <span className="text-[11px] font-bold text-text-secondary mb-1 block">Bobot PG (%)</span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={currentFormat.bobotPG}
                      onChange={(e) => {
                        const pg = Math.max(0, Math.min(100, parseInt(e.target.value, 10) || 0));
                        onUpdateFormat({ bobotPG: pg, bobotEsai: 100 - pg });
                      }}
                      className="w-full h-10 px-3 rounded-xl border border-[#DCE5E0] bg-white text-sm font-mono font-bold text-center"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[11px] font-bold text-text-secondary mb-1 block">Bobot Esai (%)</span>
                    <input
                      type="number"
                      readOnly
                      value={currentFormat.bobotEsai}
                      className="w-full h-10 px-3 rounded-xl border border-[#DCE5E0] bg-gray-100 text-sm font-mono font-bold text-center text-gray-500"
                    />
                  </label>
                </>
              )}
            </div>

            <label className="flex items-center gap-2 text-xs font-bold text-text-primary cursor-pointer">
              <input
                type="checkbox"
                checked={currentFormat.kolomRemedial}
                onChange={(e) => onUpdateFormat({ kolomRemedial: e.target.checked })}
                className="w-4 h-4 rounded accent-[#059669]"
              />
              <span>Sertakan kolom Remedial pada lembar penilaian</span>
            </label>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={onSaveConfig}
                className="flex-1 min-h-[42px] rounded-xl bg-[#059669] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                <span>Simpan Konfigurasi</span>
              </button>
              {hasCustomFormat && (
                <button
                  type="button"
                  onClick={() => onResetMapel(selectedMapel)}
                  className="min-h-[42px] px-3 rounded-xl border border-[#DCE5E0] bg-white text-xs font-bold inline-flex items-center gap-1"
                >
                  <RotateCcw size={13} /> Reset
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Filter Ruang + Search */}
      <div className="grid grid-cols-2 gap-2">
        <select
          aria-label="Filter Ruang Format Nilai"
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
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              onSearchChange(e.target.value);
              setPage(1);
            }}
            placeholder="Cari peserta..."
            className="w-full h-11 pl-8 pr-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#0D1612] text-xs outline-none focus:border-[#059669]"
          />
        </div>
      </div>

      {/* Preview Assessment Format Cards */}
      {pagedStudents.length === 0 ? (
        <div className="rounded-2xl border border-[#DCE5E0] bg-white p-6 text-center text-xs text-text-secondary">
          Belum ada peserta terdistribusi untuk mapel ini.
        </div>
      ) : (
        <div className="space-y-2.5">
          {pagedStudents.map((item, idx) => {
            const showPg = currentFormat.tipe === 'pilihan_ganda' || currentFormat.tipe === 'campuran';
            const showEsai = currentFormat.tipe === 'esai' || currentFormat.tipe === 'campuran';
            const colsCount = 1 + (showPg ? 1 : 0) + (showEsai ? 1 : 0) + (currentFormat.kolomRemedial ? 1 : 0);

            return (
              <article
                key={item.id}
                className="rounded-2xl border border-[#E5ECE9] dark:border-[#273B31] bg-white dark:bg-[#121D18] p-3 shadow-sm space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h4 className="text-sm font-extrabold text-text-primary dark:text-text-darkPrimary truncate">
                      {item.siswa?.fullName || '-'}
                    </h4>
                    <p className="text-[11px] font-mono text-[#047857] font-bold">
                      {getNomorPeserta(item, (curPage - 1) * effectiveLimit + idx)}
                    </p>
                  </div>
                  <span className="shrink-0 px-2 py-0.5 rounded-md bg-emerald-50 text-[#065F46] text-[10.5px] font-bold">
                    {item.ruang?.namaRuang || '-'}
                  </span>
                </div>

                <div
                  className="grid gap-1.5"
                  style={{ gridTemplateColumns: `repeat(${colsCount}, minmax(0, 1fr))` }}
                >
                  {showPg && (
                    <div className="rounded-xl border border-[#E5ECE9] bg-[#F8FAF9] py-1.5 px-1 text-center">
                      <div className="text-xs font-mono text-gray-400">____</div>
                      <div className="text-[10px] font-bold text-text-secondary">
                        PG {currentFormat.tipe === 'campuran' ? `${currentFormat.bobotPG}%` : '100%'}
                      </div>
                    </div>
                  )}
                  {showEsai && (
                    <div className="rounded-xl border border-[#E5ECE9] bg-[#F8FAF9] py-1.5 px-1 text-center">
                      <div className="text-xs font-mono text-gray-400">____</div>
                      <div className="text-[10px] font-bold text-text-secondary">
                        Esai {currentFormat.tipe === 'campuran' ? `${currentFormat.bobotEsai}%` : '100%'}
                      </div>
                    </div>
                  )}
                  <div className="rounded-xl border border-emerald-200 bg-[#ECFDF5] py-1.5 px-1 text-center">
                    <div className="text-xs font-mono text-[#059669] font-extrabold">____</div>
                    <div className="text-[10px] font-extrabold text-[#065F46]">Akhir</div>
                  </div>
                  {currentFormat.kolomRemedial && (
                    <div className="rounded-xl border border-[#E5ECE9] bg-[#F8FAF9] py-1.5 px-1 text-center">
                      <div className="text-xs font-mono text-gray-400">____</div>
                      <div className="text-[10px] font-bold text-text-secondary">Rem</div>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <MobilePaginationBar
        page={curPage}
        entriesPerPage={entriesPerPage}
        total={previewStudents.length}
        onPageChange={setPage}
        onEntriesChange={setEntriesPerPage}
      />

      {/* Searchable Mapel Picker Bottom Sheet */}
      {mapelPickerOpen && (
        <div
          className="mp-mobile-overlay-sheet fixed inset-0 z-[2150] flex items-end justify-center print:hidden"
          onClick={() => setMapelPickerOpen(false)}
        >
          <div className="fixed inset-0 bg-black/55 backdrop-blur-sm" aria-hidden="true" />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Pilih Mata Pelajaran"
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 w-full max-w-md bg-white dark:bg-[#121D18] rounded-t-3xl shadow-2xl overflow-hidden flex flex-col max-h-[82dvh] animate-in slide-in-from-bottom-4 duration-200"
          >
            <div className="pt-2.5 pb-1 flex justify-center shrink-0">
              <div className="h-1.5 w-11 rounded-full bg-gray-300" />
            </div>
            <div className="px-4 py-2.5 border-b border-[#DCE5E0] flex items-center justify-between gap-2 shrink-0">
              <h3 className="text-sm font-extrabold">Pilih Mata Pelajaran ({uniqueMapelList.length})</h3>
              <button type="button" onClick={() => setMapelPickerOpen(false)} className="w-9 h-9 rounded-xl bg-[#F2F6F4] flex items-center justify-center">
                <X size={17} />
              </button>
            </div>
            <div className="p-3 border-b border-[#EEF2F0] shrink-0">
              <div className="relative">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="search"
                  value={mapelSearch}
                  onChange={(e) => setMapelSearch(e.target.value)}
                  placeholder="Cari nama mata pelajaran..."
                  className="w-full h-10 pl-9 pr-3 rounded-xl border border-[#DCE5E0] bg-[#F8FAF9] text-xs outline-none focus:border-[#059669]"
                />
              </div>
            </div>
            <div className="p-3 overflow-y-auto space-y-1.5 pb-safe flex-1">
              {filteredMapels.map((m) => {
                const active = selectedMapel === m;
                const fmt = getFormatForMapel(m);
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      onSelectMapel(m);
                      setPage(1);
                      setMapelPickerOpen(false);
                    }}
                    className={`w-full px-3 py-2.5 rounded-xl border text-left flex items-center justify-between gap-2 ${
                      active
                        ? 'bg-[#ECFDF5] border-[#059669]'
                        : 'bg-white border-[#E5ECE9]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold truncate">{m}</div>
                      <div className="text-[10.5px] text-text-secondary">
                        {fmt.tipe === 'campuran'
                          ? `Campuran • PG ${fmt.bobotPG}% / Esai ${fmt.bobotEsai}%`
                          : fmt.tipe === 'pilihan_ganda'
                          ? `Pilihan Ganda (${fmt.jumlahPG} soal)`
                          : `Esai (${fmt.jumlahEsai} soal)`}
                      </div>
                    </div>
                    {active && <Check size={16} className="text-[#059669] shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <ActionSheet
        isOpen={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="Export Lembar Format Nilai"
        items={[
          {
            id: 'pdf-mapel',
            label: `Cetak PDF (${selectedMapel || 'Mapel Ini'})`,
            icon: <Printer size={16} />,
            variant: 'primary',
            onClick: () => onPrintPdf(selectedMapel || undefined),
          },
          {
            id: 'excel-mapel',
            label: `Export Excel (${selectedMapel || 'Mapel Ini'})`,
            icon: <Download size={16} />,
            onClick: () => onExportExcel(selectedMapel || undefined),
          },
          {
            id: 'pdf-all',
            label: 'Cetak Semua Mapel (PDF)',
            icon: <Printer size={16} />,
            onClick: () => onPrintPdf(),
          },
          {
            id: 'excel-all',
            label: 'Export Semua Mapel (Excel)',
            icon: <Download size={16} />,
            onClick: () => onExportExcel(),
          },
          ...(hasCustomFormat
            ? [
                {
                  id: 'reset-mapel',
                  label: `Reset ${selectedMapel} ke Default`,
                  icon: <RotateCcw size={16} />,
                  variant: 'danger' as const,
                  onClick: () => onResetMapel(selectedMapel),
                },
              ]
            : []),
        ]}
      />
    </div>
  );
};
