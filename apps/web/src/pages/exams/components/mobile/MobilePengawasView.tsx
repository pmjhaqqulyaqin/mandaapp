import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Download,
  MoreVertical,
  RefreshCw,
  Search,
  Settings2,
  ShieldCheck,
  Users,
  Wand2,
} from 'lucide-react';
import { ActionSheet } from '../../../../components/mobile/ActionSheet';
import { MobilePaginationBar } from '../MobilePaginationBar';
import { formatIndoDateFull, stripSeconds } from '../examMobileUtils';

interface MobilePengawasViewProps {
  sessions: any[];
  ruangList: any[];
  ujian: any;
  allEmployees: any[];
  loading: boolean;
  generating: boolean;
  search: string;
  onSearchChange: (v: string) => void;
  onGenerate: () => void;
  onOpenSettings: () => void;
  onExportExcel: () => void;
}

export const MobilePengawasView: React.FC<MobilePengawasViewProps> = ({
  sessions,
  ruangList,
  ujian,
  allEmployees,
  loading,
  generating,
  search,
  onSearchChange,
  onGenerate,
  onOpenSettings,
  onExportExcel,
}) => {
  const [selectedRoomId, setSelectedRoomId] = useState<string>('ALL');
  const [showLegend, setShowLegend] = useState(false);
  const [legendSearch, setLegendSearch] = useState('');
  const [expandedKeys, setExpandedKeys] = useState<Record<string, boolean>>({});
  const [sheetOpen, setSheetOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [entriesPerPage, setEntriesPerPage] = useState(5);

  const codeDirectory = useMemo(() => {
    const map = new Map<string, { code: string; group: 'I' | 'II'; emp: any }>();
    const g1: string[] = ujian?.pengaturan?.pengawasGroups?.group1 || [];
    const g2: string[] = ujian?.pengaturan?.pengawasGroups?.group2 || [];

    g1.forEach((empId, idx) => {
      const code = String(idx + 1);
      const emp = allEmployees.find((e) => e.id === empId);
      map.set(code, { code, group: 'I', emp });
    });
    g2.forEach((empId, idx) => {
      const code = String.fromCharCode(65 + (idx % 26)) + (idx >= 26 ? String(Math.floor(idx / 26)) : '');
      const emp = allEmployees.find((e) => e.id === empId);
      map.set(code, { code, group: 'II', emp });
    });
    return map;
  }, [ujian, allEmployees]);

  const enrichedSessions = useMemo(() => {
    const q = search.trim().toLowerCase();
    const visibleRooms =
      selectedRoomId === 'ALL' ? ruangList : ruangList.filter((r) => r.id === selectedRoomId);

    return sessions
      .map((sess, i) => {
        const daySess = sessions.filter((s) => s.jadwal.tanggal === sess.jadwal.tanggal);
        const sessIdx = daySess.indexOf(sess);
        const roman = ['I', 'II', 'III', 'IV', 'V'][sessIdx] || String(sessIdx + 1);

        const roomAssignments = visibleRooms.map((r) => {
          const codes: string[] = sess.assignments[r.id] || [];
          const officers = codes.map((c) => {
            const found = codeDirectory.get(c);
            return {
              code: c,
              group: found?.group || (/^\d+$/.test(c) ? 'I' : 'II'),
              name: found?.emp?.name || `Pengawas ${c}`,
              nip: found?.emp?.nip || '-',
            };
          });
          return { room: r, officers };
        });

        return {
          key: `${sess.jadwal.tanggal}-${sess.jadwal.waktuMulai}-${i}`,
          fullDate: formatIndoDateFull(sess.jadwal.tanggal),
          roman,
          waktuMulai: stripSeconds(sess.jadwal.waktuMulai),
          waktuSelesai: stripSeconds(sess.jadwal.waktuSelesai),
          mapelList: Array.isArray(sess.mapelList) ? sess.mapelList : [],
          roomAssignments,
        };
      })
      .filter((s) => {
        if (!q) return true;
        const matchDate = s.fullDate.toLowerCase().includes(q);
        const matchMapel = s.mapelList.some((m: string) => m.toLowerCase().includes(q));
        const matchOfficer = s.roomAssignments.some(
          (ra) =>
            ra.room.namaRuang.toLowerCase().includes(q) ||
            ra.officers.some((o) => o.name.toLowerCase().includes(q) || o.code.toLowerCase() === q)
        );
        return matchDate || matchMapel || matchOfficer;
      });
  }, [sessions, ruangList, selectedRoomId, search, codeDirectory]);

  const filteredLegend = useMemo(() => {
    const q = legendSearch.trim().toLowerCase();
    const list = Array.from(codeDirectory.values());
    if (!q) return list;
    return list.filter(
      (x) =>
        x.code.toLowerCase().includes(q) ||
        String(x.emp?.name || '').toLowerCase().includes(q) ||
        String(x.emp?.nip || '').includes(q)
    );
  }, [codeDirectory, legendSearch]);

  const effectiveLimit = entriesPerPage >= 9999 ? Math.max(1, enrichedSessions.length) : entriesPerPage;
  const totalPages = Math.max(1, Math.ceil(enrichedSessions.length / effectiveLimit));
  const curPage = Math.min(page, totalPages);
  const pagedSessions = enrichedSessions.slice((curPage - 1) * effectiveLimit, curPage * effectiveLimit);

  return (
    <div className="md:hidden space-y-3 pb-24">
      {/* Primary Action Bar */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onGenerate}
          disabled={generating || loading}
          className="flex-1 min-h-[44px] px-3.5 rounded-2xl bg-[#059669] hover:bg-[#047857] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-sm disabled:opacity-50 active:scale-[0.98]"
        >
          {generating ? <RefreshCw size={15} className="animate-spin" /> : <Wand2 size={15} />}
          <span>Rotasi Otomatis</span>
        </button>
        <button
          type="button"
          onClick={onOpenSettings}
          className="min-h-[44px] px-3 rounded-2xl bg-[#D1FAE5] dark:bg-emerald-950/60 text-[#065F46] dark:text-emerald-300 text-xs font-bold inline-flex items-center gap-1.5 shrink-0 active:scale-95"
        >
          <Settings2 size={15} />
          <span>Kelompok</span>
        </button>
        <button
          type="button"
          onClick={() => setSheetOpen(true)}
          aria-label="Menu lainnya pengawas"
          className="w-11 h-11 rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] text-text-primary dark:text-text-darkPrimary flex items-center justify-center shrink-0 active:scale-95"
        >
          <MoreVertical size={17} />
        </button>
      </div>

      {/* Collapsible Searchable Legend Accordion */}
      <div className="rounded-2xl border border-amber-200 dark:border-amber-800/30 bg-amber-50/70 dark:bg-amber-950/20 p-3">
        <button
          type="button"
          onClick={() => setShowLegend(!showLegend)}
          className="w-full flex items-center justify-between gap-2 text-left"
        >
          <div className="flex items-center gap-2 min-w-0">
            <ShieldCheck size={16} className="text-amber-600 shrink-0" />
            <span className="text-xs font-bold text-amber-800 dark:text-amber-300 truncate">
              Legenda ({codeDirectory.size} Pengawas) &amp; Aturan Rotasi
            </span>
          </div>
          {showLegend ? <ChevronUp size={16} className="text-amber-600 shrink-0" /> : <ChevronDown size={16} className="text-amber-600 shrink-0" />}
        </button>

        {showLegend && (
          <div className="mt-2.5 pt-2.5 border-t border-amber-200/70 dark:border-amber-800/30 space-y-2">
            <input
              type="search"
              value={legendSearch}
              onChange={(e) => setLegendSearch(e.target.value)}
              placeholder="Cari kode (1, A) atau nama pengawas..."
              className="w-full h-9 px-3 rounded-xl border border-amber-200 bg-white text-xs outline-none"
            />
            <div className="grid grid-cols-1 gap-1.5 max-h-60 overflow-y-auto pr-0.5">
              {filteredLegend.map((entry) => (
                <div
                  key={`${entry.group}-${entry.code}`}
                  className="flex items-center gap-2 bg-white dark:bg-[#0D1612] rounded-xl px-2.5 py-1.5 border border-amber-200/50 text-xs"
                >
                  <span
                    className={`w-6 h-6 rounded-lg font-extrabold text-[11px] flex items-center justify-center shrink-0 ${
                      entry.group === 'I'
                        ? 'bg-indigo-100 text-indigo-700'
                        : 'bg-emerald-100 text-emerald-700'
                    }`}
                  >
                    {entry.code}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="font-bold text-text-primary dark:text-text-darkPrimary truncate">
                      {entry.emp?.name || '-'}
                    </div>
                    <div className="text-[10px] text-text-secondary">
                      Kelompok {entry.group} • NIP {entry.emp?.nip || '-'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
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
          placeholder="Cari nama pengawas, ruang, atau tanggal..."
          className="w-full h-11 pl-10 pr-4 rounded-full border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#0D1612] text-sm outline-none focus:border-[#059669]"
        />
      </div>

      {/* Horizontal Room Filter Chips */}
      {ruangList.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar pb-0.5">
          <button
            type="button"
            onClick={() => {
              setSelectedRoomId('ALL');
              setPage(1);
            }}
            className={`shrink-0 min-h-[36px] px-3 rounded-xl text-xs font-bold border ${
              selectedRoomId === 'ALL'
                ? 'bg-[#065F46] text-white border-[#065F46]'
                : 'bg-white dark:bg-[#121D18] border-[#DCE5E0] dark:border-[#273B31] text-text-secondary'
            }`}
          >
            Semua ({ruangList.length} Ruang)
          </button>
          {ruangList.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => {
                setSelectedRoomId(r.id);
                setPage(1);
              }}
              className={`shrink-0 min-h-[36px] px-3 rounded-xl text-xs font-bold border ${
                selectedRoomId === r.id
                  ? 'bg-[#065F46] text-white border-[#065F46]'
                  : 'bg-white dark:bg-[#121D18] border-[#DCE5E0] dark:border-[#273B31] text-text-secondary'
              }`}
            >
              {r.namaRuang}
            </button>
          ))}
        </div>
      )}

      {/* Session Supervisor Cards — Accordion + Dense 2-Col Room Grid for ALL Rooms */}
      {loading ? (
        <div className="py-10 text-center text-xs text-text-secondary">Memuat jadwal pengawas...</div>
      ) : pagedSessions.length === 0 ? (
        <div className="rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] p-6 text-center text-xs text-text-secondary">
          Belum ada penugasan pengawas sesuai filter.
        </div>
      ) : (
        <div className="space-y-2.5">
          {pagedSessions.map((sess, idx) => {
            const autoOpen = selectedRoomId !== 'ALL' || search.trim().length > 0 || idx === 0;
            const isOpen = expandedKeys[sess.key] !== undefined ? expandedKeys[sess.key] : autoOpen;
            const activeRoomCount = sess.roomAssignments.filter((ra) => ra.officers.length > 0).length;

            return (
              <section
                key={sess.key}
                className="rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] shadow-sm overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setExpandedKeys((p) => ({ ...p, [sess.key]: !isOpen }))}
                  className="w-full px-3.5 py-3 flex items-center justify-between gap-2 text-left"
                >
                  <div className="min-w-0">
                    <h3 className="text-sm font-extrabold text-text-primary dark:text-text-darkPrimary">
                      {sess.fullDate}
                    </h3>
                    <div className="text-[11px] font-bold text-[#047857] dark:text-emerald-400">
                      Jam {sess.roman} • {sess.waktuMulai} – {sess.waktuSelesai} • {activeRoomCount} Ruang
                    </div>
                  </div>
                  {isOpen ? <ChevronUp size={16} className="text-text-secondary shrink-0" /> : <ChevronDown size={16} className="text-text-secondary shrink-0" />}
                </button>

                {isOpen && (
                  <div className="px-3.5 pb-3.5 pt-2 border-t border-[#EEF2F0] dark:border-[#22352C] space-y-2.5">
                    {sess.mapelList.length > 0 && (
                      <div className="text-xs text-text-secondary">
                        Mapel: <strong className="text-text-primary dark:text-text-darkPrimary">{sess.mapelList.join(' / ')}</strong>
                      </div>
                    )}

                    {selectedRoomId === 'ALL' ? (
                      <div className="grid grid-cols-2 gap-1.5">
                        {sess.roomAssignments.map((ra) => (
                          <div
                            key={ra.room.id}
                            className="rounded-xl bg-[#F8FAF9] dark:bg-[#16271F] border border-[#E5ECE9] dark:border-[#273B31] p-2 space-y-1 min-w-0"
                          >
                            <div className="text-[11px] font-extrabold text-[#065F46] dark:text-emerald-300 border-b border-[#E5ECE9] dark:border-[#273B31] pb-0.5">
                              {ra.room.namaRuang}
                            </div>
                            {ra.officers.length === 0 ? (
                              <div className="text-[10.5px] text-gray-400 italic">Kosong</div>
                            ) : (
                              ra.officers.map((ofc) => (
                                <div key={`${ra.room.id}-${ofc.code}`} className="flex items-center gap-1 text-[11px] min-w-0">
                                  <span
                                    className={`w-4 h-4 rounded font-extrabold text-[9.5px] flex items-center justify-center shrink-0 ${
                                      ofc.group === 'I'
                                        ? 'bg-indigo-100 text-indigo-700'
                                        : 'bg-emerald-100 text-emerald-700'
                                    }`}
                                  >
                                    {ofc.code}
                                  </span>
                                  <span className="truncate font-semibold text-text-primary dark:text-text-darkPrimary">
                                    {ofc.name}
                                  </span>
                                </div>
                              ))
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {sess.roomAssignments.map((ra) => (
                          <div
                            key={ra.room.id}
                            className="rounded-xl bg-[#F8FAF9] dark:bg-[#16271F] border border-[#E5ECE9] dark:border-[#273B31] p-2.5 space-y-1.5"
                          >
                            <div className="text-xs font-extrabold">{ra.room.namaRuang}</div>
                            {ra.officers.length === 0 ? (
                              <div className="text-xs text-gray-400 italic">Belum ada pengawas</div>
                            ) : (
                              ra.officers.map((ofc) => (
                                <div key={`${ra.room.id}-${ofc.code}`} className="flex items-center gap-2 text-xs">
                                  <span
                                    className={`w-6 h-6 rounded-lg font-extrabold text-[11px] flex items-center justify-center shrink-0 ${
                                      ofc.group === 'I'
                                        ? 'bg-indigo-100 text-indigo-700'
                                        : 'bg-emerald-100 text-emerald-700'
                                    }`}
                                  >
                                    {ofc.code}
                                  </span>
                                  <div className="min-w-0 flex-1">
                                    <div className="font-bold text-text-primary dark:text-text-darkPrimary">
                                      {ofc.name}
                                    </div>
                                    <div className="text-[10.5px] text-text-secondary">
                                      Kelompok {ofc.group} • NIP {ofc.nip}
                                    </div>
                                  </div>
                                </div>
                              ))
                            )}
                          </div>
                        ))}
                      </div>
                    )}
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
        total={enrichedSessions.length}
        onPageChange={setPage}
        onEntriesChange={setEntriesPerPage}
      />

      <ActionSheet
        isOpen={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="Tindakan Pengawas"
        items={[
          {
            id: 'regen',
            label: 'Generate Otomatis Jadwal Pengawas',
            icon: <Wand2 size={16} />,
            variant: 'primary',
            onClick: onGenerate,
          },
          {
            id: 'set-group',
            label: 'Atur Kelompok I & II',
            icon: <Users size={16} />,
            onClick: onOpenSettings,
          },
          {
            id: 'export-excel',
            label: 'Export Excel Matrix Pengawas',
            icon: <Download size={16} />,
            onClick: onExportExcel,
          },
        ]}
      />
    </div>
  );
};
