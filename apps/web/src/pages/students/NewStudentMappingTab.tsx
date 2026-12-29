import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Button } from '@mandaapp/ui/src/components/Button';
import { toast } from 'sonner';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Lock,
  Search,
  Sparkles,
  UserPlus,
  Users,
} from 'lucide-react';
import type { ClassItem, UnassignedCandidateItem } from './types';

interface Props {
  classes: ClassItem[];
  academicYearId?: string | null;
  semester?: string | null;
  periodLabel: string;
  isReadOnly: boolean;
  apiClient: any;
  onRefreshAll: () => void;
  onCountsUpdated?: (total: number) => void;
}

type SourceFilter = 'all' | 'ppdb' | 'nis' | 'students';
type AssignMode = 'single' | 'auto';

export const NewStudentMappingTab: React.FC<Props> = ({
  classes,
  academicYearId,
  semester,
  periodLabel,
  isReadOnly,
  apiClient,
  onRefreshAll,
  onCountsUpdated,
}) => {
  const [loading, setLoading] = useState(false);
  const [candidates, setCandidates] = useState<UnassignedCandidateItem[]>([]);
  const [counts, setCounts] = useState({ total: 0, ppdb: 0, nis: 0, otherStudents: 0 });
  const [ppdbConfigs, setPpdbConfigs] = useState<Array<{ id: string; tahunAjaran: string; namaSistem: string; isActive: boolean }>>([]);

  const [source, setSource] = useState<SourceFilter>('all');
  const [ppdbConfigId, setPpdbConfigId] = useState('');
  const [genderFilter, setGenderFilter] = useState('');
  const [search, setSearch] = useState('');
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);

  const [assignMode, setAssignMode] = useState<AssignMode>('single');
  const [singleTargetClassId, setSingleTargetClassId] = useState('');
  const [autoTargetClassIds, setAutoTargetClassIds] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const loadCandidates = useCallback(async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams();
      if (academicYearId) p.set('academicYearId', academicYearId);
      if (semester) p.set('semester', semester);
      p.set('source', source);
      if (ppdbConfigId) p.set('ppdbConfigId', ppdbConfigId);

      const res = await apiClient<any>(`/classes/unassigned-candidates?${p.toString()}`);
      const list = Array.isArray(res?.candidates) ? res.candidates : [];
      setCandidates(list);
      const nextCounts = res?.counts || { total: list.length, ppdb: 0, nis: 0, otherStudents: 0 };
      setCounts(nextCounts);
      onCountsUpdated?.(nextCounts.total || 0);
      setPpdbConfigs(Array.isArray(res?.ppdbConfigs) ? res.ppdbConfigs : []);
    } catch (err: any) {
      toast.error(err.message || 'Gagal memuat daftar kandidat siswa baru.');
    } finally {
      setLoading(false);
    }
  }, [academicYearId, semester, source, ppdbConfigId, apiClient, onCountsUpdated]);

  useEffect(() => {
    loadCandidates();
    setSelectedKeys([]);
  }, [loadCandidates]);

  const filteredCandidates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return candidates.filter((c) => {
      if (genderFilter === 'L' && /^p|perempuan/i.test(c.gender)) return false;
      if (genderFilter === 'P' && !/^p|perempuan/i.test(c.gender)) return false;
      if (!q) return true;
      return (
        c.fullName.toLowerCase().includes(q) ||
        c.nisn.toLowerCase().includes(q) ||
        c.nis.toLowerCase().includes(q) ||
        (c.asalSekolah || '').toLowerCase().includes(q)
      );
    });
  }, [candidates, search, genderFilter]);

  const activeClasses = useMemo(
    () =>
      classes
        .filter((c) => c.isActiveInPeriod !== false)
        .map((c) => {
          const cap = c.kapasitas ?? 36;
          const cur = c.activeStudentCount ?? c.studentCount ?? 0;
          const rem = Math.max(0, cap - cur);
          return { ...c, effectiveCap: cap, effectiveCur: cur, remaining: rem };
        }),
    [classes]
  );

  const selectedSingleClass = activeClasses.find((c) => c.id === singleTargetClassId);
  const singleOverflow = selectedSingleClass
    ? selectedKeys.length > selectedSingleClass.remaining
    : false;

  const autoOpenSlots = useMemo(
    () =>
      activeClasses
        .filter((c) => autoTargetClassIds.includes(c.id))
        .reduce((sum, c) => sum + c.remaining, 0),
    [activeClasses, autoTargetClassIds]
  );

  const toggleCandidate = (key: string) => {
    setSelectedKeys((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  const toggleAutoClass = (cid: string) => {
    setAutoTargetClassIds((prev) => (prev.includes(cid) ? prev.filter((id) => id !== cid) : [...prev, cid]));
  };

  const handleSelectMaxFit = () => {
    const capLimit = assignMode === 'single' ? selectedSingleClass?.remaining ?? 36 : autoOpenSlots || 36;
    if (capLimit <= 0) {
      toast.error('Tidak ada kursi tersisa pada rombel target terpilih.');
      return;
    }
    setSelectedKeys(filteredCandidates.slice(0, capLimit).map((c) => c.candidateKey));
  };

  const handleSubmitMapping = async () => {
    if (isReadOnly || selectedKeys.length === 0) return;
    const chosen = candidates.filter((c) => selectedKeys.includes(c.candidateKey));
    const studentIds = chosen.filter((c) => c.kind === 'student' && c.studentId).map((c) => c.studentId!);
    const ppdbPendaftarIds = chosen
      .filter((c) => c.kind === 'ppdb' && c.ppdbPendaftarId)
      .map((c) => c.ppdbPendaftarId!);

    if (assignMode === 'single') {
      if (!singleTargetClassId) {
        toast.error('Pilih rombel tujuan terlebih dahulu.');
        return;
      }
      if (singleOverflow) {
        toast.error(
          `Blokir Keras Kuota: Sisa kursi di ${selectedSingleClass?.name} hanya ${selectedSingleClass?.remaining}.`
        );
        return;
      }
      setSubmitting(true);
      try {
        const res = await apiClient<any>(`/classes/${singleTargetClassId}/members/map-candidates`, {
          method: 'POST',
          data: { studentIds, ppdbPendaftarIds, academicYearId, semester },
        });
        toast.success(
          `${res?.mappedCount || chosen.length} siswa dipetakan ke ${res?.className || selectedSingleClass?.name}.`
        );
        setSelectedKeys([]);
        await loadCandidates();
        onRefreshAll();
      } catch (err: any) {
        toast.error(err.message || 'Gagal memetakan siswa ke rombel.');
      } finally {
        setSubmitting(false);
      }
    } else {
      if (autoTargetClassIds.length === 0) {
        toast.error('Centang minimal satu rombel tujuan untuk distribusi merata.');
        return;
      }
      setSubmitting(true);
      try {
        const res = await apiClient<any>('/classes/auto-distribute', {
          method: 'POST',
          data: {
            targetClassIds: autoTargetClassIds,
            studentIds,
            ppdbPendaftarIds,
            academicYearId,
            semester,
          },
        });
        const msg =
          res?.unplacedCount > 0
            ? `${res.placedCount} siswa berhasil didistribusikan; ${res.unplacedCount} siswa belum ditempatkan karena kuota rombel terpilih sudah penuh.`
            : `${res?.placedCount || chosen.length} siswa berhasil didistribusikan secara seimbang (L/P)!`;
        toast.success(msg);
        setSelectedKeys([]);
        await loadCandidates();
        onRefreshAll();
      } catch (err: any) {
        toast.error(err.message || 'Gagal mendistribusikan siswa.');
      } finally {
        setSubmitting(false);
      }
    }
  };

  return (
    <div className="space-y-4">
      {isReadOnly && (
        <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2">
          <Lock size={15} className="shrink-0" />
          <span>Mode arsip aktif. Pemetaan siswa baru dinonaktifkan untuk periode {periodLabel}.</span>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {[
          { key: 'all' as SourceFilter, label: 'Total Belum Terpetakan', value: counts.total, color: 'text-[#0F1F18] dark:text-[#EDF4F0]' },
          { key: 'ppdb' as SourceFilter, label: 'PPDB Diterima', value: counts.ppdb, color: 'text-amber-600 dark:text-amber-400' },
          { key: 'nis' as SourceFilter, label: 'Dari Bank NIS', value: counts.nis, color: 'text-[#059669] dark:text-[#34D399]' },
          { key: 'students' as SourceFilter, label: 'Siswa Tanpa Rombel', value: counts.otherStudents, color: 'text-blue-600 dark:text-blue-400' },
        ].map((card) => (
          <button
            key={card.key}
            type="button"
            onClick={() => setSource(card.key)}
            className={`text-left rounded-2xl border p-3.5 transition-all ${
              source === card.key
                ? 'bg-[#D1FAE5]/35 dark:bg-[#182921] border-[#059669] shadow-xs'
                : 'bg-white dark:bg-[#121D18] border-[#DCE5E0] dark:border-[#273B31] hover:border-[#059669]/50'
            }`}
          >
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#4A6156] dark:text-[#9BB2A7] truncate">
              {card.label}
            </p>
            <p className={`text-xl font-extrabold tabular-nums mt-0.5 ${card.color}`}>
              {card.value}
            </p>
          </button>
        ))}
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Candidate Pool */}
        <div className="lg:col-span-7 bg-white dark:bg-[#121D18] rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[#0F1F18] dark:text-[#EDF4F0] flex items-center gap-2">
              <UserPlus size={16} className="text-[#059669]" />
              Kandidat Siswa Belum Masuk Rombel ({filteredCandidates.length})
            </h3>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSelectMaxFit}
                disabled={isReadOnly || filteredCandidates.length === 0}
                className="text-xs font-semibold text-[#059669] dark:text-[#34D399] hover:underline disabled:opacity-40"
              >
                Pilih Sesuai Sisa Kuota
              </button>
              {selectedKeys.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedKeys([])}
                  className="text-xs font-medium text-[#4A6156] hover:underline"
                >
                  Batal ({selectedKeys.length})
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <div className="sm:col-span-6 relative">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#4A6156]" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama, NISN, atau sekolah asal..."
                className="w-full min-h-[40px] pl-9 pr-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-sm text-[#0F1F18] dark:text-[#EDF4F0] outline-none focus:border-[#059669]"
              />
            </div>
            <div className="sm:col-span-3">
              <select
                value={genderFilter}
                onChange={(e) => setGenderFilter(e.target.value)}
                className="w-full min-h-[40px] rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] px-2.5 text-xs font-semibold text-[#0F1F18] dark:text-[#EDF4F0]"
              >
                <option value="">Semua L/P</option>
                <option value="L">Laki-laki</option>
                <option value="P">Perempuan</option>
              </select>
            </div>
            <div className="sm:col-span-3">
              <select
                value={ppdbConfigId}
                onChange={(e) => setPpdbConfigId(e.target.value)}
                disabled={source === 'nis' || source === 'students'}
                className="w-full min-h-[40px] rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] px-2.5 text-xs font-semibold text-[#0F1F18] dark:text-[#EDF4F0] disabled:opacity-40"
              >
                <option value="">Semua PPDB</option>
                {ppdbConfigs.map((cfg) => (
                  <option key={cfg.id} value={cfg.id}>
                    {cfg.namaSistem} ({cfg.tahunAjaran})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {loading ? (
            <div className="py-12 flex items-center justify-center">
              <Loader2 className="animate-spin text-[#059669]" size={24} />
            </div>
          ) : filteredCandidates.length === 0 ? (
            <div className="py-12 text-center space-y-1.5">
              <CheckCircle2 size={28} className="mx-auto text-[#059669]/60" />
              <p className="text-sm font-semibold text-[#0F1F18] dark:text-[#EDF4F0]">
                Semua siswa &amp; kandidat PPDB Diterima sudah masuk rombel!
              </p>
              <p className="text-xs text-[#4A6156] dark:text-[#9BB2A7]">
                Tidak ada kandidat tertunda untuk filter ini pada periode {periodLabel}.
              </p>
            </div>
          ) : (
            <div className="max-h-[420px] overflow-y-auto divide-y divide-[#DCE5E0]/70 dark:divide-[#273B31]/70">
              {filteredCandidates.map((c) => {
                const checked = selectedKeys.includes(c.candidateKey);
                return (
                  <label
                    key={c.candidateKey}
                    className={`py-2.5 px-2 flex items-start gap-3 cursor-pointer rounded-xl transition-colors ${
                      checked ? 'bg-[#D1FAE5]/35 dark:bg-[#182921]' : 'hover:bg-[#F8FBF9] dark:hover:bg-[#0D1612]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      disabled={isReadOnly}
                      checked={checked}
                      onChange={() => toggleCandidate(c.candidateKey)}
                      className="mt-1 w-4 h-4 accent-[#059669] shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="text-xs font-bold text-[#0F1F18] dark:text-[#EDF4F0]">
                          {c.fullName}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            c.kind === 'ppdb'
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                              : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                          }`}
                        >
                          {c.sourceLabel}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#4A6156] dark:text-[#9BB2A7] font-mono mt-0.5">
                        NISN: {c.nisn} {c.nis !== '-' ? `• NIS: ${c.nis}` : ''} • {c.gender}
                      </p>
                      {c.asalSekolah && (
                        <p className="text-[11px] text-[#4A6156] dark:text-[#9BB2A7]">
                          Sekolah Asal: {c.asalSekolah}
                          {c.daftarUlangStatus && ` • Daftar Ulang: ${c.daftarUlangStatus.replace('_', ' ')}`}
                        </p>
                      )}
                    </div>
                  </label>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Target Class / Auto-Distribute Assignment */}
        <div className="lg:col-span-5 bg-white dark:bg-[#121D18] rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] p-4 space-y-4 h-fit">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#0F1F18] dark:text-[#EDF4F0] flex items-center gap-2">
              <Users size={16} className="text-[#059669]" />
              Target Penempatan Rombel
            </h3>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#D1FAE5] dark:bg-[#182921] text-[#059669] dark:text-[#34D399] tabular-nums">
              {selectedKeys.length} dipilih
            </span>
          </div>

          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#F2F6F4] dark:bg-[#0A110E]">
            <button
              type="button"
              onClick={() => setAssignMode('single')}
              className={`py-2 px-2 rounded-lg text-xs font-bold transition-all ${
                assignMode === 'single'
                  ? 'bg-white dark:bg-[#121D18] text-[#059669] dark:text-[#34D399] shadow-xs'
                  : 'text-[#4A6156] dark:text-[#9BB2A7]'
              }`}
            >
              1 Rombel Spesifik
            </button>
            <button
              type="button"
              onClick={() => setAssignMode('auto')}
              className={`py-2 px-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1 ${
                assignMode === 'auto'
                  ? 'bg-white dark:bg-[#121D18] text-[#059669] dark:text-[#34D399] shadow-xs'
                  : 'text-[#4A6156] dark:text-[#9BB2A7]'
              }`}
            >
              <Sparkles size={12} /> Bagi Merata L/P
            </button>
          </div>

          {assignMode === 'single' ? (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#0F1F18] dark:text-[#EDF4F0]">
                  Pilih Rombel Tujuan *
                </label>
                <select
                  value={singleTargetClassId}
                  onChange={(e) => setSingleTargetClassId(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-[40px] rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] px-3 text-sm text-[#0F1F18] dark:text-[#EDF4F0]"
                >
                  <option value="">-- Pilih Rombel --</option>
                  {activeClasses.map((c) => (
                    <option key={c.id} value={c.id} disabled={c.remaining <= 0}>
                      {c.name} • {c.effectiveCur}/{c.effectiveCap}{' '}
                      {c.remaining <= 0 ? '(PENUH)' : `(Sisa ${c.remaining} kursi)`}
                    </option>
                  ))}
                </select>
              </div>

              {selectedSingleClass && (
                <div className="p-3 rounded-xl bg-[#F8FBF9] dark:bg-[#0D1612] border border-[#DCE5E0] dark:border-[#273B31] space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[#4A6156] dark:text-[#9BB2A7]">Terisi saat ini:</span>
                    <strong className="tabular-nums">
                      {selectedSingleClass.effectiveCur} / {selectedSingleClass.effectiveCap} siswa
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#4A6156] dark:text-[#9BB2A7]">Proyeksi setelah dipetakan:</span>
                    <strong
                      className={`tabular-nums ${
                        singleOverflow ? 'text-rose-600 dark:text-rose-400' : 'text-[#059669] dark:text-[#34D399]'
                      }`}
                    >
                      {selectedSingleClass.effectiveCur + selectedKeys.length} / {selectedSingleClass.effectiveCap} siswa
                    </strong>
                  </div>
                </div>
              )}

              {singleOverflow && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
                  <AlertTriangle size={15} className="shrink-0 mt-0.5" />
                  <span>
                    <strong>Blokir Keras Kuota:</strong> Pilihan melebihi sisa kuota rombel {selectedSingleClass?.name} ({selectedSingleClass?.remaining} kursi). Kurangi centangan atau gunakan mode <strong>Bagi Merata L/P</strong>.
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#0F1F18] dark:text-[#EDF4F0]">
                  Centang Rombel Target Distribusi:
                </span>
                <span className="text-[#059669] dark:text-[#34D399] font-bold tabular-nums">
                  Total Sisa {autoOpenSlots} Kursi
                </span>
              </div>

              <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
                {activeClasses.map((c) => {
                  const checked = autoTargetClassIds.includes(c.id);
                  return (
                    <label
                      key={c.id}
                      className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border cursor-pointer text-xs ${
                        checked
                          ? 'bg-[#D1FAE5]/35 dark:bg-[#182921] border-[#059669]'
                          : 'bg-[#F8FBF9] dark:bg-[#0D1612] border-[#DCE5E0] dark:border-[#273B31]'
                      } ${c.remaining <= 0 ? 'opacity-50' : ''}`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <input
                          type="checkbox"
                          disabled={c.remaining <= 0}
                          checked={checked}
                          onChange={() => toggleAutoClass(c.id)}
                          className="w-4 h-4 accent-[#059669]"
                        />
                        <span className="font-bold text-[#0F1F18] dark:text-[#EDF4F0] truncate">
                          {c.name}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] text-[#4A6156] dark:text-[#9BB2A7] shrink-0">
                        {c.effectiveCur}/{c.effectiveCap} (Sisa {c.remaining})
                      </span>
                    </label>
                  );
                })}
              </div>

              {selectedKeys.length > autoOpenSlots && autoTargetClassIds.length > 0 && (
                <p className="text-[11px] text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 p-2 rounded-lg border border-amber-200 dark:border-amber-800/50">
                  Catatan: Hanya maksimal <strong>{autoOpenSlots}</strong> siswa teratas yang akan dimasukkan sampai rombel penuh; sisanya tetap di daftar belum terpetakan.
                </p>
              )}
            </div>
          )}

          <Button
            type="button"
            disabled={
              isReadOnly ||
              submitting ||
              selectedKeys.length === 0 ||
              (assignMode === 'single' ? !singleTargetClassId || singleOverflow : autoTargetClassIds.length === 0 || autoOpenSlots <= 0)
            }
            onClick={handleSubmitMapping}
            className="w-full min-h-[44px] flex items-center justify-center gap-2"
          >
            {submitting ? <Loader2 size={16} className="animate-spin" /> : <ArrowRight size={16} />}
            {assignMode === 'single'
              ? `Tempatkan ${selectedKeys.length || ''} Siswa ke Rombel`
              : `Distribusikan ${selectedKeys.length || ''} Siswa Secara Merata`}
          </Button>
        </div>
      </div>
    </div>
  );
};
