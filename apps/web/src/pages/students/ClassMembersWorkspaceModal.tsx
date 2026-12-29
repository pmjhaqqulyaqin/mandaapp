import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Button } from '@mandaapp/ui/src/components/Button';
import { ConfirmSheet } from '../../components/mobile/ConfirmSheet';
import { toast } from 'sonner';
import {
  AlertTriangle,
  ArrowRightLeft,
  Check,
  History,
  Loader2,
  Lock,
  Plus,
  Search,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  ClassItem,
  ClassMemberItem,
  UnassignedCandidateItem,
} from './types';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  targetClass: ClassItem | null;
  allClasses: ClassItem[];
  academicYearId?: string | null;
  semester?: string | null;
  periodLabel: string;
  isReadOnly: boolean;
  apiClient: any;
  onUpdated: () => void;
}

type MobileTab = 'members' | 'add' | 'history';

export const ClassMembersWorkspaceModal: React.FC<Props> = ({
  isOpen,
  onClose,
  targetClass,
  allClasses,
  academicYearId,
  semester,
  periodLabel,
  isReadOnly,
  apiClient,
  onUpdated,
}) => {
  const [mobileTab, setMobileTab] = useState<MobileTab>('members');
  const [loading, setLoading] = useState(false);
  const [members, setMembers] = useState<ClassMemberItem[]>([]);
  const [transferredOut, setTransferredOut] = useState<ClassMemberItem[]>([]);
  const [classMeta, setClassMeta] = useState<{
    className: string;
    kapasitas: number;
    activeCount: number;
    remainingQuota: number;
  }>({ className: '', kapasitas: 36, activeCount: 0, remainingQuota: 36 });

  const [candidates, setCandidates] = useState<UnassignedCandidateItem[]>([]);
  const [candSource, setCandSource] = useState<'all' | 'ppdb' | 'nis' | 'students'>('all');
  const [candSearch, setCandSearch] = useState('');
  const [selectedCandidateKeys, setSelectedCandidateKeys] = useState<string[]>([]);
  const [assigning, setAssigning] = useState(false);

  const [memberSearch, setMemberSearch] = useState('');
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);

  // Intra-semester Transfer Dialog
  const [transferOpen, setTransferOpen] = useState(false);
  const [transferTargetClassId, setTransferTargetClassId] = useState('');
  const [transferDate, setTransferDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [transferReason, setTransferReason] = useState('');
  const [transferSurat, setTransferSurat] = useState('');
  const [transferring, setTransferring] = useState(false);

  // Confirm Remove Dialog
  const [removeTarget, setRemoveTarget] = useState<ClassMemberItem | null>(null);
  const [removing, setRemoving] = useState(false);

  const periodQuery = useMemo(() => {
    const p = new URLSearchParams();
    if (academicYearId) p.set('academicYearId', academicYearId);
    if (semester) p.set('semester', semester);
    return p.toString();
  }, [academicYearId, semester]);

  const loadWorkspaceData = useCallback(async () => {
    if (!targetClass) return;
    setLoading(true);
    try {
      const candParams = new URLSearchParams();
      if (academicYearId) candParams.set('academicYearId', academicYearId);
      if (semester) candParams.set('semester', semester);
      candParams.set('source', candSource);

      const [mRes, cRes] = await Promise.all([
        apiClient<any>(`/classes/${targetClass.id}/members${periodQuery ? `?${periodQuery}` : ''}`),
        isReadOnly
          ? Promise.resolve({ candidates: [] })
          : apiClient<any>(`/classes/unassigned-candidates?${candParams.toString()}`),
      ]);

      setMembers(Array.isArray(mRes?.members) ? mRes.members : []);
      setTransferredOut(Array.isArray(mRes?.transferredOut) ? mRes.transferredOut : []);
      setClassMeta({
        className: mRes?.className || targetClass.name,
        kapasitas: mRes?.kapasitas ?? targetClass.kapasitas ?? 36,
        activeCount: mRes?.activeCount ?? (mRes?.members?.length || 0),
        remainingQuota: mRes?.remainingQuota ?? 0,
      });
      setCandidates(Array.isArray(cRes?.candidates) ? cRes.candidates : []);
    } catch (err: any) {
      toast.error(err.message || 'Gagal memuat anggota rombel.');
    } finally {
      setLoading(false);
    }
  }, [targetClass, academicYearId, semester, candSource, periodQuery, isReadOnly, apiClient]);

  useEffect(() => {
    if (isOpen && targetClass) {
      setMobileTab('members');
      setSelectedCandidateKeys([]);
      setSelectedMemberIds([]);
      setCandSearch('');
      setMemberSearch('');
      loadWorkspaceData();
    }
  }, [isOpen, targetClass?.id, loadWorkspaceData]);

  const filteredCandidates = useMemo(() => {
    const q = candSearch.trim().toLowerCase();
    if (!q) return candidates;
    return candidates.filter(
      (c) =>
        c.fullName.toLowerCase().includes(q) ||
        c.nisn.toLowerCase().includes(q) ||
        c.nis.toLowerCase().includes(q) ||
        (c.asalSekolah || '').toLowerCase().includes(q)
    );
  }, [candidates, candSearch]);

  const filteredMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (m) =>
        String(m.fullName || '').toLowerCase().includes(q) ||
        String(m.nis || '').toLowerCase().includes(q) ||
        String(m.nisn || '').toLowerCase().includes(q)
    );
  }, [members, memberSearch]);

  const projectedAddTotal = classMeta.activeCount + selectedCandidateKeys.length;
  const exceedsQuota = projectedAddTotal > classMeta.kapasitas;
  const isFull = classMeta.activeCount >= classMeta.kapasitas;

  const toggleCandidate = (key: string) => {
    setSelectedCandidateKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const selectUpToQuota = () => {
    if (classMeta.remainingQuota <= 0) {
      toast.error(`Kuota rombel sudah penuh (${classMeta.kapasitas} siswa).`);
      return;
    }
    const keys = filteredCandidates.slice(0, classMeta.remainingQuota).map((c) => c.candidateKey);
    setSelectedCandidateKeys(keys);
  };

  const handleAssignCandidates = async () => {
    if (!targetClass || selectedCandidateKeys.length === 0 || isReadOnly) return;
    if (exceedsQuota) {
      toast.error(
        `Diblokir Keras: Penambahan ${selectedCandidateKeys.length} siswa melebihi sisa kuota (${classMeta.remainingQuota} kursi dari batas ${classMeta.kapasitas}).`
      );
      return;
    }

    const chosen = candidates.filter((c) => selectedCandidateKeys.includes(c.candidateKey));
    const studentIds = chosen.filter((c) => c.kind === 'student' && c.studentId).map((c) => c.studentId!);
    const ppdbPendaftarIds = chosen
      .filter((c) => c.kind === 'ppdb' && c.ppdbPendaftarId)
      .map((c) => c.ppdbPendaftarId!);

    setAssigning(true);
    try {
      const res = await apiClient<any>(`/classes/${targetClass.id}/members/map-candidates`, {
        method: 'POST',
        data: {
          studentIds,
          ppdbPendaftarIds,
          academicYearId,
          semester,
        },
      });
      toast.success(
        `${res?.mappedCount || chosen.length} siswa berhasil dimasukkan ke ${classMeta.className}.`
      );
      setSelectedCandidateKeys([]);
      await loadWorkspaceData();
      onUpdated();
    } catch (err: any) {
      toast.error(err.message || 'Gagal memasukkan siswa ke rombel.');
    } finally {
      setAssigning(false);
    }
  };

  const openTransferModal = (ids: string[]) => {
    if (isReadOnly) return;
    if (ids.length === 0) {
      toast.error('Pilih minimal satu siswa terlebih dahulu.');
      return;
    }
    setSelectedMemberIds(ids);
    setTransferTargetClassId('');
    setTransferDate(new Date().toISOString().slice(0, 10));
    setTransferReason('');
    setTransferSurat('');
    setTransferOpen(true);
  };

  const otherClasses = useMemo(
    () =>
      allClasses
        .filter((c) => c.id !== targetClass?.id && c.isActiveInPeriod !== false)
        .map((c) => {
          const cap = c.kapasitas ?? 36;
          const cur = c.activeStudentCount ?? c.studentCount ?? 0;
          const rem = Math.max(0, cap - cur);
          return { ...c, effectiveCap: cap, effectiveCur: cur, remaining: rem };
        }),
    [allClasses, targetClass?.id]
  );

  const selectedTransferDst = otherClasses.find((c) => c.id === transferTargetClassId);
  const transferOverflow = selectedTransferDst
    ? selectedMemberIds.length > selectedTransferDst.remaining
    : false;

  const handleConfirmTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetClass || !transferTargetClassId || selectedMemberIds.length === 0) return;
    if (transferOverflow) {
      toast.error(`Kuota rombel ${selectedTransferDst?.name} tidak mencukupi.`);
      return;
    }
    setTransferring(true);
    try {
      const res = await apiClient<any>(`/classes/${targetClass.id}/members/transfer`, {
        method: 'POST',
        data: {
          studentIds: selectedMemberIds,
          targetClassId: transferTargetClassId,
          effectiveDate: transferDate,
          reason: transferReason || 'Mutasi pindah rombel tengah semester',
          suratNumber: transferSurat || undefined,
          academicYearId,
          semester,
        },
      });
      toast.success(
        `${res?.transferredCount || selectedMemberIds.length} siswa dipindahkan ke ${res?.targetClassName}. Catatan presensi lama tetap terjaga.`
      );
      setTransferOpen(false);
      setSelectedMemberIds([]);
      await loadWorkspaceData();
      onUpdated();
    } catch (err: any) {
      toast.error(err.message || 'Gagal memindahkan siswa.');
    } finally {
      setTransferring(false);
    }
  };

  const handleConfirmRemove = async () => {
    if (!targetClass || !removeTarget) return;
    setRemoving(true);
    try {
      await apiClient(
        `/classes/${targetClass.id}/members/${removeTarget.studentId}${periodQuery ? `?${periodQuery}` : ''}`,
        { method: 'DELETE' }
      );
      toast.success(`${removeTarget.fullName || 'Siswa'} dikeluarkan dari rombel ${classMeta.className}.`);
      setRemoveTarget(null);
      await loadWorkspaceData();
      onUpdated();
    } catch (err: any) {
      toast.error(err.message || 'Gagal mengeluarkan siswa.');
    } finally {
      setRemoving(false);
    }
  };

  if (!isOpen || !targetClass) return null;

  const pct = Math.min(100, Math.round((classMeta.activeCount / Math.max(1, classMeta.kapasitas)) * 100));

  return (
    <div className="mp-mobile-overlay-center fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white dark:bg-[#121D18] rounded-t-3xl sm:rounded-2xl w-full max-w-6xl shadow-2xl overflow-hidden border border-[#DCE5E0] dark:border-[#273B31] max-h-[92vh] sm:max-h-[88vh] flex flex-col">
        {/* Header */}
        <div className="p-4 md:px-6 md:py-4 border-b border-[#DCE5E0] dark:border-[#273B31] bg-[#F8FBF9] dark:bg-[#0D1612] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base md:text-lg font-bold text-[#0F1F18] dark:text-[#EDF4F0]">
                Anggota Rombel — {classMeta.className}
              </h3>
              <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-[#D1FAE5] dark:bg-[#182921] text-[#059669] dark:text-[#34D399]">
                Tingkat {targetClass.tingkatKode || '-'} • Fase {targetClass.fase || '-'}
              </span>
              {targetClass.jurusanNama && (
                <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300">
                  {targetClass.jurusanNama}
                </span>
              )}
              <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-gray-100 dark:bg-[#1D2D25] text-[#4A6156] dark:text-[#9BB2A7]">
                {periodLabel}
              </span>
            </div>
            <p className="text-xs text-[#4A6156] dark:text-[#9BB2A7] mt-1">
              Wali Kelas: <strong className="text-[#0F1F18] dark:text-[#EDF4F0]">{targetClass.homeroomTeacherName || 'Belum ditetapkan'}</strong> • Kapasitas Blokir Keras:{' '}
              <strong className={isFull ? 'text-rose-600 dark:text-rose-400' : 'text-[#059669] dark:text-[#34D399]'}>
                {classMeta.activeCount} / {classMeta.kapasitas} siswa
              </strong>
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="w-32 hidden sm:block">
              <div className="flex justify-between text-[11px] font-semibold mb-1 tabular-nums">
                <span className={isFull ? 'text-rose-600 dark:text-rose-400' : 'text-[#4A6156] dark:text-[#9BB2A7]'}>
                  {isFull ? 'Kuota Penuh' : `Sisa ${classMeta.remainingQuota}`}
                </span>
                <span className="text-[#0F1F18] dark:text-[#EDF4F0]">{pct}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-[#DCE5E0] dark:bg-[#273B31] overflow-hidden">
                <div
                  className={`h-2 rounded-full transition-all duration-300 ${
                    isFull ? 'bg-rose-500' : pct >= 85 ? 'bg-amber-500' : 'bg-[#059669]'
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="h-10 w-10 inline-flex items-center justify-center rounded-xl text-[#4A6156] hover:bg-[#E8F1EA] dark:hover:bg-[#182921]"
              aria-label="Tutup Workspace"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Mobile Tab Switcher */}
        <div className="md:hidden flex border-b border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] px-3 pt-2 gap-1.5">
          {[
            { id: 'members' as MobileTab, label: `Anggota (${classMeta.activeCount}/${classMeta.kapasitas})`, icon: <Users size={14} /> },
            { id: 'add' as MobileTab, label: `Tambah (${candidates.length})`, icon: <UserPlus size={14} /> },
            { id: 'history' as MobileTab, label: `Riwayat (${transferredOut.length})`, icon: <History size={14} /> },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setMobileTab(t.id)}
              className={`flex-1 min-h-[42px] px-2 py-2 text-xs font-bold rounded-t-xl flex items-center justify-center gap-1.5 border-b-2 transition-colors ${
                mobileTab === t.id
                  ? 'border-[#059669] text-[#059669] dark:text-[#34D399] bg-[#EAF4EF]/60 dark:bg-[#182921]'
                  : 'border-transparent text-[#4A6156] dark:text-[#9BB2A7]'
              }`}
            >
              {t.icon} {t.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 md:p-5">
          {loading ? (
            <div className="py-16 flex flex-col items-center justify-center gap-2 text-[#4A6156]">
              <Loader2 className="animate-spin text-[#059669]" size={28} />
              <span className="text-xs font-medium">Memuat data rombel &amp; kandidat...</span>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
              {/* LEFT PANE: Unassigned Candidates (Hidden in ReadOnlyArchive or non-add tab on mobile) */}
              <div
                className={`md:col-span-5 space-y-3 ${
                  mobileTab === 'add' ? 'block' : 'hidden md:block'
                }`}
              >
                <div className="bg-[#F8FBF9] dark:bg-[#0D1612] rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-sm font-bold text-[#0F1F18] dark:text-[#EDF4F0] flex items-center gap-1.5">
                      <UserPlus size={16} className="text-[#059669]" />
                      Tambah Anggota Rombel
                    </h4>
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-white dark:bg-[#182921] border border-[#DCE5E0] dark:border-[#273B31] text-[#4A6156] dark:text-[#9BB2A7]">
                      {filteredCandidates.length} kandidat
                    </span>
                  </div>

                  {isReadOnly ? (
                    <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
                      <Lock size={15} className="shrink-0 mt-0.5" />
                      <span>Periode arsip hanya baca. Penambahan anggota dinonaktifkan.</span>
                    </div>
                  ) : (
                    <>
                      {/* Source Filters */}
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          { key: 'all' as const, label: 'Semua' },
                          { key: 'ppdb' as const, label: 'PPDB Diterima' },
                          { key: 'nis' as const, label: 'Bank NIS' },
                          { key: 'students' as const, label: 'Tanpa Rombel' },
                        ].map((src) => (
                          <button
                            key={src.key}
                            type="button"
                            onClick={() => {
                              setSelectedCandidateKeys([]);
                              setCandSource(src.key);
                            }}
                            className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                              candSource === src.key
                                ? 'bg-[#059669] text-white shadow-xs'
                                : 'bg-white dark:bg-[#182921] text-[#4A6156] dark:text-[#9BB2A7] border border-[#DCE5E0] dark:border-[#273B31]'
                            }`}
                          >
                            {src.label}
                          </button>
                        ))}
                      </div>

                      <div className="relative">
                        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#4A6156]" />
                        <input
                          value={candSearch}
                          onChange={(e) => setCandSearch(e.target.value)}
                          placeholder="Cari nama, NISN, atau asal sekolah..."
                          className="w-full min-h-[40px] pl-9 pr-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] text-sm text-[#0F1F18] dark:text-[#EDF4F0] outline-none focus:border-[#059669]"
                        />
                      </div>

                      {exceedsQuota && (
                        <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
                          <AlertTriangle size={15} className="shrink-0 mt-0.5" />
                          <span>
                            <strong>Blokir Keras Kuota:</strong> Anda memilih {selectedCandidateKeys.length} siswa, padahal tersisa{' '}
                            <strong>{classMeta.remainingQuota} kursi</strong> (batas maks {classMeta.kapasitas}).
                          </span>
                        </div>
                      )}

                      <div className="flex items-center justify-between text-xs">
                        <button
                          type="button"
                          onClick={selectUpToQuota}
                          disabled={isFull || filteredCandidates.length === 0}
                          className="text-[#059669] dark:text-[#34D399] font-semibold hover:underline disabled:opacity-40"
                        >
                          Pilih Pas Sisa Kuota ({Math.min(classMeta.remainingQuota, filteredCandidates.length)})
                        </button>
                        {selectedCandidateKeys.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setSelectedCandidateKeys([])}
                            className="text-[#4A6156] hover:underline"
                          >
                            Reset ({selectedCandidateKeys.length})
                          </button>
                        )}
                      </div>

                      <div className="max-h-[300px] overflow-y-auto space-y-1.5 pr-1">
                        {filteredCandidates.length === 0 ? (
                          <p className="py-8 text-center text-xs text-[#4A6156] dark:text-[#9BB2A7]">
                            Tidak ada kandidat siswa tanpa rombel yang cocok.
                          </p>
                        ) : (
                          filteredCandidates.map((c) => {
                            const checked = selectedCandidateKeys.includes(c.candidateKey);
                            return (
                              <label
                                key={c.candidateKey}
                                className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-all ${
                                  checked
                                    ? 'bg-[#D1FAE5]/40 dark:bg-[#182921] border-[#059669]'
                                    : 'bg-white dark:bg-[#121D18] border-[#DCE5E0] dark:border-[#273B31] hover:border-[#059669]/50'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleCandidate(c.candidateKey)}
                                  className="mt-0.5 w-4 h-4 accent-[#059669] shrink-0"
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center justify-between gap-2">
                                    <p className="text-xs font-bold text-[#0F1F18] dark:text-[#EDF4F0] truncate">
                                      {c.fullName}
                                    </p>
                                    <span
                                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                                        c.kind === 'ppdb'
                                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                          : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                                      }`}
                                    >
                                      {c.kind === 'ppdb' ? 'PPDB' : c.nis !== '-' ? 'NIS' : 'SISWA'}
                                    </span>
                                  </div>
                                  <p className="text-[11px] text-[#4A6156] dark:text-[#9BB2A7] font-mono mt-0.5 truncate">
                                    NISN {c.nisn} {c.nis !== '-' ? `• NIS ${c.nis}` : ''} • {c.gender}
                                  </p>
                                  {c.asalSekolah && (
                                    <p className="text-[10px] text-[#4A6156] dark:text-[#9BB2A7] truncate">
                                      Asal: {c.asalSekolah}
                                    </p>
                                  )}
                                </div>
                              </label>
                            );
                          })
                        )}
                      </div>

                      <Button
                        type="button"
                        onClick={handleAssignCandidates}
                        disabled={assigning || selectedCandidateKeys.length === 0 || exceedsQuota || isFull}
                        className="w-full min-h-[44px] flex items-center justify-center gap-2"
                      >
                        {assigning ? (
                          <Loader2 size={16} className="animate-spin" />
                        ) : (
                          <Plus size={16} />
                        )}
                        {isFull
                          ? `Rombel Penuh (${classMeta.activeCount}/${classMeta.kapasitas})`
                          : `Masukkan ${selectedCandidateKeys.length || ''} ke ${classMeta.className}`}
                      </Button>
                    </>
                  )}
                </div>
              </div>

              {/* RIGHT PANE: Current Members & Intra-Semester Transfer History */}
              <div
                className={`md:col-span-7 space-y-4 ${
                  mobileTab === 'members' || mobileTab === 'history' ? 'block' : 'hidden md:block'
                }`}
              >
                {/* Active Members List */}
                <div className={mobileTab === 'history' ? 'hidden md:block' : 'block'}>
                  <div className="bg-white dark:bg-[#121D18] rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] p-3.5 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <h4 className="text-sm font-bold text-[#0F1F18] dark:text-[#EDF4F0] flex items-center gap-1.5">
                        <UserCheck size={16} className="text-[#059669]" />
                        Daftar Anggota Aktif ({members.length} / {classMeta.kapasitas})
                      </h4>
                      {!isReadOnly && selectedMemberIds.length > 0 && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openTransferModal(selectedMemberIds)}
                          className="flex items-center gap-1.5 border-amber-300 text-amber-700 hover:bg-amber-50 dark:border-amber-700 dark:text-amber-300"
                        >
                          <ArrowRightLeft size={14} /> Pindah Kelas ({selectedMemberIds.length})
                        </Button>
                      )}
                    </div>

                    <div className="relative">
                      <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#4A6156]" />
                      <input
                        value={memberSearch}
                        onChange={(e) => setMemberSearch(e.target.value)}
                        placeholder="Cari anggota dalam rombel ini..."
                        className="w-full min-h-[40px] pl-9 pr-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-sm text-[#0F1F18] dark:text-[#EDF4F0] outline-none focus:border-[#059669]"
                      />
                    </div>

                    <div className="max-h-[300px] overflow-y-auto divide-y divide-[#DCE5E0]/70 dark:divide-[#273B31]/70">
                      {filteredMembers.length === 0 ? (
                        <p className="py-10 text-center text-xs text-[#4A6156] dark:text-[#9BB2A7]">
                          Belum ada anggota aktif terdaftar di rombel ini pada periode {periodLabel}.
                        </p>
                      ) : (
                        filteredMembers.map((m, idx) => {
                          const checked = selectedMemberIds.includes(m.studentId);
                          return (
                            <div key={m.enrollmentId} className="py-2.5 flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2.5 min-w-0">
                                {!isReadOnly && (
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() =>
                                      setSelectedMemberIds((prev) =>
                                        prev.includes(m.studentId)
                                          ? prev.filter((id) => id !== m.studentId)
                                          : [...prev, m.studentId]
                                      )
                                    }
                                    className="w-4 h-4 accent-[#059669] shrink-0"
                                  />
                                )}
                                <span className="text-[11px] font-mono text-[#4A6156] w-5 shrink-0 tabular-nums">
                                  {idx + 1}.
                                </span>
                                <div className="min-w-0">
                                  <p className="text-xs font-bold text-[#0F1F18] dark:text-[#EDF4F0] truncate">
                                    {m.fullName || '-'}
                                  </p>
                                  <p className="text-[11px] text-[#4A6156] dark:text-[#9BB2A7] font-mono truncate">
                                    NIS {m.nis || '-'} • NISN {m.nisn} • {m.gender || '-'}
                                    {m.tanggalMasuk ? ` • Masuk ${m.tanggalMasuk}` : ''}
                                  </p>
                                </div>
                              </div>

                              {!isReadOnly && (
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => openTransferModal([m.studentId])}
                                    className="h-8 px-2.5 rounded-lg text-[11px] font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 hover:bg-amber-100 inline-flex items-center gap-1"
                                    title="Pindah Rombel Tengah Semester"
                                  >
                                    <ArrowRightLeft size={12} /> <span className="hidden sm:inline">Pindah</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setRemoveTarget(m)}
                                    className="h-8 w-8 rounded-lg text-[#4A6156] hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 inline-flex items-center justify-center"
                                    title="Keluarkan dari Rombel"
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                </div>

                {/* Transferred Out Intra-Semester History */}
                <div
                  className={`${
                    mobileTab === 'history' ? 'block' : 'hidden md:block'
                  } bg-[#F8FBF9] dark:bg-[#0D1612] rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] p-3.5 space-y-2`}
                >
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#4A6156] dark:text-[#9BB2A7] flex items-center gap-1.5">
                      <History size={14} /> Riwayat Mutasi Keluar Rombel Ini ({transferredOut.length})
                    </h4>
                  </div>
                  {transferredOut.length === 0 ? (
                    <p className="text-xs text-[#4A6156] dark:text-[#9BB2A7]">
                      Belum ada riwayat pindah kelas dari rombel ini pada periode berjalan.
                    </p>
                  ) : (
                    <div className="max-h-32 overflow-y-auto divide-y divide-[#DCE5E0]/60 dark:divide-[#273B31]/60">
                      {transferredOut.map((h) => (
                        <div key={h.enrollmentId} className="py-1.5 flex items-center justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            <span className="font-semibold text-[#0F1F18] dark:text-[#EDF4F0]">{h.fullName}</span>
                            <span className="text-[11px] text-[#4A6156] dark:text-[#9BB2A7] ml-1.5">
                              ({h.transferReason || 'Pindah rombel'})
                            </span>
                          </div>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 shrink-0">
                            {h.enrollmentStatus.toUpperCase()} {h.tanggalKeluar || ''}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="px-4 py-3 border-t border-[#DCE5E0] dark:border-[#273B31] flex justify-end">
          <Button variant="outline" onClick={onClose}>
            Tutup Workspace
          </Button>
        </div>
      </div>

      {/* Stacked Modal: Pindah Kelas Tengah Semester */}
      {transferOpen && (
        <div className="mp-mobile-overlay-center fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-sm">
          <form
            onSubmit={handleConfirmTransfer}
            className="bg-white dark:bg-[#121D18] rounded-t-3xl sm:rounded-2xl w-full max-w-md shadow-2xl border border-[#DCE5E0] dark:border-[#273B31] overflow-hidden"
          >
            <div className="p-4 border-b border-[#DCE5E0] dark:border-[#273B31] flex items-center justify-between">
              <div>
                <h4 className="text-sm font-bold text-[#0F1F18] dark:text-[#EDF4F0] flex items-center gap-2">
                  <ArrowRightLeft size={16} className="text-amber-500" />
                  Pindah Kelas Tengah Semester
                </h4>
                <p className="text-xs text-[#4A6156] dark:text-[#9BB2A7] mt-0.5">
                  Memindahkan {selectedMemberIds.length} siswa tanpa merusak presensi sebelumnya.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTransferOpen(false)}
                className="h-9 w-9 inline-flex items-center justify-center rounded-xl text-[#4A6156]"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-4 space-y-3.5">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#0F1F18] dark:text-[#EDF4F0]">
                  Rombel Tujuan *
                </label>
                <select
                  required
                  value={transferTargetClassId}
                  onChange={(e) => setTransferTargetClassId(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-[40px] rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] px-3 text-sm text-[#0F1F18] dark:text-[#EDF4F0]"
                >
                  <option value="">-- Pilih Rombel Tujuan --</option>
                  {otherClasses.map((c) => {
                    const cantFit = selectedMemberIds.length > c.remaining;
                    return (
                      <option key={c.id} value={c.id} disabled={cantFit}>
                        {c.name} ({c.effectiveCur}/{c.effectiveCap} •{' '}
                        {cantFit ? 'PENUH' : `Sisa ${c.remaining}`})
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#0F1F18] dark:text-[#EDF4F0]">
                    Tanggal Efektif *
                  </label>
                  <input
                    type="date"
                    required
                    value={transferDate}
                    onChange={(e) => setTransferDate(e.target.value)}
                    className="w-full min-h-[44px] sm:min-h-[40px] rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] px-3 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#0F1F18] dark:text-[#EDF4F0]">
                    No. Surat (Opsional)
                  </label>
                  <input
                    type="text"
                    placeholder="Nomor SK/Memo..."
                    value={transferSurat}
                    onChange={(e) => setTransferSurat(e.target.value)}
                    className="w-full min-h-[44px] sm:min-h-[40px] rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] px-3 text-sm"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#0F1F18] dark:text-[#EDF4F0]">
                  Alasan Pindah Rombel
                </label>
                <textarea
                  rows={2}
                  placeholder="Contoh: Penyesuaian peminatan / pemerataan rombel..."
                  value={transferReason}
                  onChange={(e) => setTransferReason(e.target.value)}
                  className="w-full rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] p-3 text-sm outline-none"
                />
              </div>
            </div>

            <div className="p-4 border-t border-[#DCE5E0] dark:border-[#273B31] flex flex-col-reverse sm:flex-row justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setTransferOpen(false)}>
                Batal
              </Button>
              <Button
                type="submit"
                disabled={transferring || !transferTargetClassId || transferOverflow}
                className="flex items-center justify-center gap-1.5"
              >
                {transferring ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
                Proses Pindah Rombel
              </Button>
            </div>
          </form>
        </div>
      )}

      <ConfirmSheet
        isOpen={!!removeTarget}
        onClose={() => !removing && setRemoveTarget(null)}
        onConfirm={handleConfirmRemove}
        title="Keluarkan dari Rombel?"
        message={`Keluarkan ${removeTarget?.fullName || 'siswa'} dari rombel ${classMeta.className}? (Gunakan "Pindah" jika siswa pindah ke rombel lain agar riwayat tercatat).`}
        confirmLabel="Ya, Keluarkan"
        cancelLabel="Batal"
        variant="warning"
        isLoading={removing}
      />
    </div>
  );
};
