import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiClient } from '../../lib/api';
import { toast } from 'sonner';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CalendarRange,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  GraduationCap,
  Layers,
  Loader2,
  Lock,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
  AlertTriangle,
} from 'lucide-react';
import { ConfirmSheet } from '../../components/mobile/ConfirmSheet';

interface SemesterItem {
  id: string;
  academicYearId: string;
  semester: string;
  label: string;
  tanggalMulai: string | null;
  tanggalSelesai: string | null;
  isActive: boolean;
  isLocked: boolean;
}

interface AcademicYearItem {
  id: string;
  tahunAjaran: string;
  kodeTahun: string;
  tanggalMulai: string;
  tanggalSelesai: string;
  isActive: boolean;
  semesters: SemesterItem[];
}

interface Props {
  items: AcademicYearItem[];
  canManage: boolean;
  onRefreshAll: () => Promise<void>;
  onGoToPeriodsTab: () => void;
}

type WizardMode = 'semester' | 'year';
type YearStep = 1 | 2 | 3 | 4; // 4 = done summary

export const TransitionWizardPanel: React.FC<Props> = ({
  items,
  canManage,
  onRefreshAll,
  onGoToPeriodsTab,
}) => {
  const navigate = useNavigate();
  const [mode, setMode] = useState<WizardMode>('semester');

  // Ordered newest -> oldest
  const sortedYears = useMemo(
    () => [...items].sort((a, b) => b.tahunAjaran.localeCompare(a.tahunAjaran)),
    [items]
  );
  const activeYear = useMemo(() => items.find((y) => y.isActive) || sortedYears[0], [items, sortedYears]);

  // ── MODE 1 STATE (Ganjil -> Genap) ──────────────────────────────────────────
  const [semYearId, setSemYearId] = useState<string>('');
  const [sourceSemId, setSourceSemId] = useState<string>('');
  const [targetSemId, setTargetSemId] = useState<string>('');
  const [semPreview, setSemPreview] = useState<any>(null);
  const [semPreviewLoading, setSemPreviewLoading] = useState(false);
  const [copyEnrollments, setCopyEnrollments] = useState(true);
  const [copyHomerooms, setCopyHomerooms] = useState(true);
  const [copyKbm, setCopyKbm] = useState(true);
  const [activateTargetSem, setActivateTargetSem] = useState(true);
  const [lockSourceSem, setLockSourceSem] = useState(false);
  const [confirmSemOpen, setConfirmSemOpen] = useState(false);
  const [semExecuting, setSemExecuting] = useState(false);
  const [semResult, setSemResult] = useState<any>(null);

  useEffect(() => {
    if (!semYearId && activeYear) {
      setSemYearId(activeYear.id);
    }
  }, [activeYear, semYearId]);

  const selectedSemYear = useMemo(
    () => items.find((y) => y.id === semYearId) || activeYear,
    [items, semYearId, activeYear]
  );

  useEffect(() => {
    if (!selectedSemYear) return;
    const ganjil = selectedSemYear.semesters.find((s) => s.semester === 'ganjil');
    const genap = selectedSemYear.semesters.find((s) => s.semester === 'genap');
    if (ganjil && genap) {
      setSourceSemId(ganjil.id);
      setTargetSemId(genap.id);
    } else if (selectedSemYear.semesters.length >= 2) {
      setSourceSemId(selectedSemYear.semesters[0].id);
      setTargetSemId(selectedSemYear.semesters[1].id);
    }
    setSemResult(null);
  }, [selectedSemYear]);

  const loadSemesterPreview = useCallback(async () => {
    if (!sourceSemId || !targetSemId || sourceSemId === targetSemId) {
      setSemPreview(null);
      return;
    }
    setSemPreviewLoading(true);
    try {
      const res = await apiClient<any>(
        `/academic-periods/transition/preview-semester?sourceSemesterId=${encodeURIComponent(
          sourceSemId
        )}&targetSemesterId=${encodeURIComponent(targetSemId)}`
      );
      setSemPreview(res);
    } catch (err: any) {
      setSemPreview(null);
      toast.error(err?.message || 'Gagal memuat pratinjau transisi semester');
    } finally {
      setSemPreviewLoading(false);
    }
  }, [sourceSemId, targetSemId]);

  useEffect(() => {
    if (mode === 'semester') {
      loadSemesterPreview();
    }
  }, [mode, loadSemesterPreview]);

  const handleExecuteSemester = async () => {
    if (!canManage) return;
    setSemExecuting(true);
    try {
      const res = await apiClient<any>('/academic-periods/transition/semester-ganjil-to-genap', {
        method: 'POST',
        data: {
          sourceSemesterId: sourceSemId,
          targetSemesterId: targetSemId,
          copyEnrollments,
          copyHomerooms,
          copyKbm,
          activateTargetSemester: activateTargetSem,
          lockSourceSemester: lockSourceSem,
        },
      });
      setConfirmSemOpen(false);
      setSemResult(res);
      toast.success('Transisi semester berhasil diterapkan!');
      await onRefreshAll();
      await loadSemesterPreview();
    } catch (err: any) {
      toast.error(err?.message || 'Gagal menjalankan transisi semester');
    } finally {
      setSemExecuting(false);
    }
  };

  // ── MODE 2 STATE (Genap -> Tahun Ajaran Baru / EMIS 4.0) ───────────────────
  const [srcYearId, setSrcYearId] = useState<string>('');
  const [dstYearId, setDstYearId] = useState<string>('');
  const [yearStep, setYearStep] = useState<YearStep>(1);
  const [yearPreview, setYearPreview] = useState<any>(null);
  const [yearPreviewLoading, setYearPreviewLoading] = useState(false);

  // Step 1: Kelulusan XII
  const [gradYear, setGradYear] = useState<string>('');
  const [selectedGradIds, setSelectedGradIds] = useState<Set<string>>(new Set());
  const [deactivateKomiteBills, setDeactivateKomiteBills] = useState(true);
  const [step1Result, setStep1Result] = useState<any>(null);

  // Step 2: Kenaikan Kelas X -> XI, XI -> XII
  const [classTargetMap, setClassTargetMap] = useState<Record<string, string>>({});
  const [excludedByClass, setExcludedByClass] = useState<Record<string, Set<string>>>({});
  const [expandedExcludeClassId, setExpandedExcludeClassId] = useState<string | null>(null);
  const [step2Result, setStep2Result] = useState<any>(null);

  // Step 3: Wali Kelas & Aktivasi
  const [homeroomMap, setHomeroomMap] = useState<Record<string, string>>({});
  const [activateDstYear, setActivateDstYear] = useState(true);
  const [lockSrcGenap, setLockSrcGenap] = useState(true);
  const [step3Result, setStep3Result] = useState<any>(null);
  const [confirmYearFinalOpen, setConfirmYearFinalOpen] = useState(false);
  const [yearBusy, setYearBusy] = useState(false);

  useEffect(() => {
    if (sortedYears.length === 0) return;
    if (!srcYearId && activeYear) {
      setSrcYearId(activeYear.id);
    }
    if (!dstYearId) {
      const otherNewer = sortedYears.find(
        (y) => activeYear && y.id !== activeYear.id && y.tahunAjaran > activeYear.tahunAjaran
      );
      const other = otherNewer || sortedYears.find((y) => y.id !== (srcYearId || activeYear?.id));
      if (other) setDstYearId(other.id);
    }
  }, [sortedYears, activeYear, srcYearId, dstYearId]);

  const loadYearPreview = useCallback(async () => {
    if (!srcYearId) return;
    setYearPreviewLoading(true);
    try {
      const qs = new URLSearchParams({ sourceAcademicYearId: srcYearId });
      if (dstYearId) qs.set('targetAcademicYearId', dstYearId);
      const res = await apiClient<any>(`/academic-periods/transition/preview-year?${qs.toString()}`);
      setYearPreview(res);
      setGradYear(res.suggestedGraduationYear || String(new Date().getFullYear()));
      setSelectedGradIds(new Set((res.grade12Students || []).map((s: any) => s.id)));

      const nextMap: Record<string, string> = {};
      for (const grp of res.promotionGroups || []) {
        if (grp.suggestedTargetClassId) {
          nextMap[grp.classId] = grp.suggestedTargetClassId;
        }
      }
      setClassTargetMap(nextMap);
      setExcludedByClass({});

      const nextHom: Record<string, string> = {};
      for (const h of res.homerooms || []) {
        nextHom[h.classId] = h.targetEmployeeId ?? h.sourceEmployeeId ?? '';
      }
      setHomeroomMap(nextHom);
    } catch (err: any) {
      toast.error(err?.message || 'Gagal memuat pratinjau kenaikan kelas');
    } finally {
      setYearPreviewLoading(false);
    }
  }, [srcYearId, dstYearId]);

  useEffect(() => {
    if (mode === 'year' && srcYearId) {
      loadYearPreview();
    }
  }, [mode, srcYearId, dstYearId, loadYearPreview]);

  const toggleGradStudent = (sid: string) => {
    setSelectedGradIds((prev) => {
      const next = new Set(prev);
      if (next.has(sid)) next.delete(sid);
      else next.add(sid);
      return next;
    });
  };

  const toggleExcludeStudent = (classId: string, sid: string) => {
    setExcludedByClass((prev) => {
      const current = new Set(prev[classId] || []);
      if (current.has(sid)) current.delete(sid);
      else current.add(sid);
      return { ...prev, [classId]: current };
    });
  };

  const handleRunStep1Graduate = async () => {
    if (!canManage || !yearPreview) return;
    const all12Ids: string[] = (yearPreview.grade12Students || []).map((s: any) => s.id);
    if (all12Ids.length === 0) {
      setStep1Result({ graduatedCount: 0, heldBackCount: 0, deactivatedBillsCount: 0, skipped: true });
      setYearStep(2);
      return;
    }
    const gradIds = Array.from(selectedGradIds);
    const holdIds = all12Ids.filter((id) => !selectedGradIds.has(id));
    setYearBusy(true);
    try {
      const res = await apiClient<any>('/academic-periods/transition/graduate', {
        method: 'POST',
        data: {
          sourceAcademicYearId: srcYearId,
          sourceSemester: yearPreview.sourceSemesterKey || 'genap',
          graduationYear: gradYear,
          studentIds: gradIds,
          holdBackStudentIds: holdIds,
          deactivateKomiteBills,
        },
      });
      setStep1Result(res);
      toast.success(`${res.graduatedCount} siswa Kelas XII berhasil diluluskan`);
      setYearStep(2);
      await onRefreshAll();
    } catch (err: any) {
      toast.error(err?.message || 'Gagal memproses kelulusan kelas XII');
    } finally {
      setYearBusy(false);
    }
  };

  const handleRunStep2Promote = async () => {
    if (!canManage || !yearPreview) return;
    if (!dstYearId || dstYearId === srcYearId) {
      toast.error('Pilih Tahun Ajaran Tujuan yang berbeda (misal tahun baru). Tambahkan di tab Periode & Semester jika belum ada.');
      return;
    }
    const groups: any[] = yearPreview.promotionGroups || [];
    const mappings = groups
      .filter((g) => Boolean(classTargetMap[g.classId]))
      .map((g) => ({
        sourceClassId: g.classId,
        targetClassId: classTargetMap[g.classId],
        excludeStudentIds: Array.from(excludedByClass[g.classId] || []),
      }));

    if (groups.length > 0 && mappings.length === 0) {
      toast.error('Pilih kelas tujuan minimal untuk satu rombel sebelum melanjutkan.');
      return;
    }

    setYearBusy(true);
    try {
      const res = await apiClient<any>('/academic-periods/transition/promote', {
        method: 'POST',
        data: {
          sourceAcademicYearId: srcYearId,
          sourceSemester: yearPreview.sourceSemesterKey || 'genap',
          targetAcademicYearId: dstYearId,
          targetSemester: 'ganjil',
          mappings,
        },
      });
      setStep2Result(res);
      toast.success(`${res.promotedCount} siswa diproses naik kelas (${res.heldBackCount} tinggal kelas)`);
      setYearStep(3);
    } catch (err: any) {
      toast.error(err?.message || 'Gagal memproses kenaikan kelas');
    } finally {
      setYearBusy(false);
    }
  };

  const handleRunStep3Homerooms = async () => {
    if (!canManage || !dstYearId) return;
    setYearBusy(true);
    try {
      const assignments = Object.entries(homeroomMap).map(([classId, employeeId]) => ({
        classId,
        employeeId: employeeId || null,
      }));
      const sourceGenapSem = (yearPreview?.sourceSemesters || []).find((s: any) => s.semester === 'genap');
      const res = await apiClient<any>('/academic-periods/transition/homerooms', {
        method: 'POST',
        data: {
          targetAcademicYearId: dstYearId,
          targetSemester: 'ganjil',
          assignments,
          activateTargetPeriod: activateDstYear,
          lockSourceSemesterId: lockSrcGenap && sourceGenapSem ? sourceGenapSem.id : null,
        },
      });
      setConfirmYearFinalOpen(false);
      setStep3Result(res);
      setYearStep(4);
      toast.success('Wali Kelas, role akun, dan Tahun Ajaran baru berhasil diterapkan!');
      await onRefreshAll();
    } catch (err: any) {
      toast.error(err?.message || 'Gagal menetapkan Wali Kelas & aktivasi periode');
    } finally {
      setYearBusy(false);
    }
  };

  const formatRp = (val: number) => `Rp ${Number(val || 0).toLocaleString('id-ID')}`;

  return (
    <div className="space-y-4">
      {/* Mode Selector Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => setMode('semester')}
          className={`text-left rounded-2xl p-4 border transition-all flex items-start gap-3 ${
            mode === 'semester'
              ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30 shadow-xs'
              : 'border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] hover:border-emerald-300'
          }`}
        >
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              mode === 'semester'
                ? 'bg-emerald-600 text-white'
                : 'bg-[#EAF4EF] dark:bg-[#182921] text-emerald-700 dark:text-emerald-300'
            }`}
          >
            <RefreshCw size={18} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-sm font-extrabold text-text-primary dark:text-text-darkPrimary">
                Mode 1: Ganjil → Genap
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300">
                1 Tahun Ajaran
              </span>
            </div>
            <p className="text-xs text-text-secondary dark:text-text-darkSecondary mt-1 leading-snug">
              Aktifkan Semester Genap dan salin rombel siswa, wali kelas, serta distribusi jam &amp; tugas KBM sekaligus.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setMode('year')}
          className={`text-left rounded-2xl p-4 border transition-all flex items-start gap-3 ${
            mode === 'year'
              ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30 shadow-xs'
              : 'border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] hover:border-emerald-300'
          }`}
        >
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              mode === 'year'
                ? 'bg-emerald-600 text-white'
                : 'bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-300'
            }`}
          >
            <GraduationCap size={18} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-sm font-extrabold text-text-primary dark:text-text-darkPrimary">
                Mode 2: Genap → Tahun Baru
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-300">
                Alur EMIS 4.0
              </span>
            </div>
            <p className="text-xs text-text-secondary dark:text-text-darkSecondary mt-1 leading-snug">
              Kelulusan Kelas XII, Kenaikan Kelas X→XI &amp; XI→XII, Penetapan Wali Kelas baru, dan penguncian arsip.
            </p>
          </div>
        </button>
      </div>

      {!canManage && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-900/40 bg-amber-50/80 dark:bg-amber-950/20 p-3.5 text-xs text-amber-900 dark:text-amber-200 flex items-center gap-2">
          <Lock size={15} className="shrink-0" />
          <span>Mode hanya baca: hanya Admin / Operator / Pimpinan / Kepala TU yang dapat mengeksekusi transisi periode.</span>
        </div>
      )}

      {/* ═══════════════════════ MODE 1: GANJIL -> GENAP ═══════════════════════ */}
      {mode === 'semester' && (
        <div className="bg-white dark:bg-[#121D18] rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#DCE5E0]/70 dark:border-[#273B31]">
            <div>
              <h2 className="text-base font-extrabold text-text-primary dark:text-text-darkPrimary">
                Wizard Pindah Semester (Ganjil → Genap)
              </h2>
              <p className="text-xs text-text-secondary dark:text-text-darkSecondary mt-0.5">
                Menyalin struktur rombel, penugasan wali kelas, dan jam KBM tanpa membuat duplikasi kelas.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-text-secondary uppercase mb-1">Tahun Ajaran</label>
              <select
                value={semYearId}
                onChange={(e) => setSemYearId(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F8FAF9] dark:bg-[#16241E] text-sm font-semibold"
              >
                {sortedYears.map((y) => (
                  <option key={y.id} value={y.id}>
                    TA {y.tahunAjaran} {y.isActive ? '(Aktif)' : ''}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-text-secondary uppercase mb-1">Dari Semester</label>
              <select
                value={sourceSemId}
                onChange={(e) => setSourceSemId(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F8FAF9] dark:bg-[#16241E] text-sm font-semibold"
              >
                {(selectedSemYear?.semesters || []).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label} {s.isActive ? '(Aktif)' : ''} {s.isLocked ? '🔒' : ''}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-text-secondary uppercase mb-1">Ke Semester Tujuan</label>
              <select
                value={targetSemId}
                onChange={(e) => setTargetSemId(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F8FAF9] dark:bg-[#16241E] text-sm font-semibold"
              >
                {(selectedSemYear?.semesters || []).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label} {s.isActive ? '(Aktif)' : ''} {s.isLocked ? '🔒' : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {semPreviewLoading ? (
            <div className="py-6 flex items-center justify-center gap-2 text-xs text-text-secondary">
              <Loader2 size={16} className="animate-spin text-emerald-600" /> Memuat pratinjau data sumber...
            </div>
          ) : semPreview ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="rounded-xl p-3 bg-[#F8FAF9] dark:bg-[#16241E] border border-[#DCE5E0] dark:border-[#273B31]">
                  <span className="text-[11px] text-text-secondary block">Anggota Rombel Sumber</span>
                  <strong className="text-lg font-extrabold text-emerald-700 dark:text-emerald-300 tabular-nums">
                    {semPreview.source.enrollmentCount} siswa
                  </strong>
                  <span className="text-[10px] text-text-secondary block">
                    Di tujuan saat ini: {semPreview.target.existingEnrollmentCount}
                  </span>
                </div>
                <div className="rounded-xl p-3 bg-[#F8FAF9] dark:bg-[#16241E] border border-[#DCE5E0] dark:border-[#273B31]">
                  <span className="text-[11px] text-text-secondary block">Wali Kelas Sumber</span>
                  <strong className="text-lg font-extrabold text-emerald-700 dark:text-emerald-300 tabular-nums">
                    {semPreview.source.homeroomCount} rombel
                  </strong>
                  <span className="text-[10px] text-text-secondary block">
                    Di tujuan saat ini: {semPreview.target.existingHomeroomCount}
                  </span>
                </div>
                <div className="rounded-xl p-3 bg-[#F8FAF9] dark:bg-[#16241E] border border-[#DCE5E0] dark:border-[#273B31]">
                  <span className="text-[11px] text-text-secondary block">Distribusi Jam KBM</span>
                  <strong className="text-lg font-extrabold text-text-primary dark:text-text-darkPrimary tabular-nums">
                    {semPreview.source.kbmDistribusiCount} entri
                  </strong>
                </div>
                <div className="rounded-xl p-3 bg-[#F8FAF9] dark:bg-[#16241E] border border-[#DCE5E0] dark:border-[#273B31]">
                  <span className="text-[11px] text-text-secondary block">Tugas Tambahan KBM</span>
                  <strong className="text-lg font-extrabold text-text-primary dark:text-text-darkPrimary tabular-nums">
                    {semPreview.source.kbmTugasCount} tugas
                  </strong>
                </div>
              </div>

              {semPreview.target.isLocked && (
                <div className="rounded-xl p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2">
                  <Lock size={15} className="shrink-0" />
                  <span>Semester tujuan saat ini berstatus <b>Terkunci (Arsip)</b>. Buka kunci terlebih dahulu di tab Periode &amp; Semester.</span>
                </div>
              )}

              <div className="space-y-2 pt-1">
                <p className="text-xs font-bold text-text-primary dark:text-text-darkPrimary">Opsi Proses Transisi:</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {[
                    {
                      checked: copyEnrollments,
                      set: setCopyEnrollments,
                      title: 'Salin Anggota Rombel Siswa',
                      desc: 'Duplikasi histori keanggotaan siswa aktif ke semester tujuan',
                    },
                    {
                      checked: copyHomerooms,
                      set: setCopyHomerooms,
                      title: 'Salin Penugasan Wali Kelas',
                      desc: 'Pertahankan wali kelas pada masing-masing rombel di semester tujuan',
                    },
                    {
                      checked: copyKbm,
                      set: setCopyKbm,
                      title: 'Salin Distribusi Jam & Tugas KBM',
                      desc: 'Salin pembagian jam mengajar & tugas tambahan ke semester tujuan',
                    },
                    {
                      checked: activateTargetSem,
                      set: setActivateTargetSem,
                      title: 'Aktifkan Semester Tujuan',
                      desc: 'Ubah periode aktif madrasah & sinkronkan seluruh modul + LKH',
                    },
                    {
                      checked: lockSourceSem,
                      set: setLockSourceSem,
                      title: 'Kunci Arsip Semester Sumber',
                      desc: 'Kunci semester sebelumnya (Read-Only) agar data rapor/KBM aman',
                    },
                  ].map((opt) => (
                    <label
                      key={opt.title}
                      className="flex items-start gap-2.5 p-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#FCFDFC] dark:bg-[#15221C] cursor-pointer hover:border-emerald-400"
                    >
                      <input
                        type="checkbox"
                        checked={opt.checked}
                        onChange={(e) => opt.set(e.target.checked)}
                        className="mt-0.5 w-4 h-4 accent-emerald-600 rounded"
                      />
                      <div className="min-w-0">
                        <span className="block text-xs font-bold text-text-primary dark:text-text-darkPrimary">
                          {opt.title}
                        </span>
                        <span className="block text-[11px] text-text-secondary dark:text-text-darkSecondary leading-snug">
                          {opt.desc}
                        </span>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={!canManage || semExecuting || Boolean(semPreview.target.isLocked)}
                  onClick={() => setConfirmSemOpen(true)}
                  className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-sm transition-all"
                >
                  <Sparkles size={16} />
                  <span>Jalankan Transisi Semester</span>
                </button>
              </div>
            </>
          ) : (
            <p className="text-xs text-text-secondary py-4">Pilih semester sumber dan tujuan yang berbeda untuk melihat pratinjau.</p>
          )}

          {semResult && (
            <div className="rounded-xl p-4 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-2">
              <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-200 font-bold text-sm">
                <CheckCircle2 size={18} /> Transisi Semester Selesai ({semResult.targetPeriod?.tahunAjaran} • {semResult.targetPeriod?.semesterLabel})
              </div>
              <p className="text-xs text-emerald-700 dark:text-emerald-300">
                Disalin: <b>{semResult.copiedEnrollments}</b> anggota rombel, <b>{semResult.copiedHomerooms}</b> wali kelas, <b>{semResult.copiedDistribusi}</b> distribusi KBM, dan <b>{semResult.copiedTugas}</b> tugas tambahan.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => navigate('/dashboard/kbm')}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1"
                >
                  Cek Pembagian Tugas KBM <ArrowRight size={13} />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ═══════════════════════ MODE 2: GENAP -> TAHUN BARU (EMIS 4.0) ═══════════════════════ */}
      {mode === 'year' && (
        <div className="bg-white dark:bg-[#121D18] rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#DCE5E0]/70 dark:border-[#273B31]">
            <div>
              <h2 className="text-base font-extrabold text-text-primary dark:text-text-darkPrimary">
                Wizard Pergantian Tahun Ajaran (Standar EMIS 4.0)
              </h2>
              <p className="text-xs text-text-secondary dark:text-text-darkSecondary mt-0.5">
                Urutan aman: Kelulusan XII → Kenaikan Kelas X/XI → Penetapan Wali Kelas &amp; Aktivasi Tahun Baru.
              </p>
            </div>
            <button
              type="button"
              onClick={onGoToPeriodsTab}
              className="text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline inline-flex items-center gap-1 self-start sm:self-center"
            >
              <CalendarRange size={13} /> Tambah / Cek Tahun Baru di Tab Periode
            </button>
          </div>

          {/* Year Pair Selectors */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-text-secondary uppercase mb-1">Dari Tahun Ajaran Asal</label>
              <select
                value={srcYearId}
                onChange={(e) => {
                  setSrcYearId(e.target.value);
                  setYearStep(1);
                }}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F8FAF9] dark:bg-[#16241E] text-sm font-semibold"
              >
                {sortedYears.map((y) => (
                  <option key={y.id} value={y.id}>
                    TA {y.tahunAjaran} {y.isActive ? '(Aktif Sistem)' : ''}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-text-secondary uppercase mb-1">Ke Tahun Ajaran Tujuan (Baru)</label>
              <select
                value={dstYearId}
                onChange={(e) => setDstYearId(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F8FAF9] dark:bg-[#16241E] text-sm font-semibold"
              >
                <option value="">-- Pilih Tahun Ajaran Tujuan --</option>
                {sortedYears
                  .filter((y) => y.id !== srcYearId)
                  .map((y) => (
                    <option key={y.id} value={y.id}>
                      TA {y.tahunAjaran} {y.isActive ? '(Aktif)' : ''}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          {sortedYears.length < 2 && (
            <div className="rounded-xl p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
              <AlertTriangle size={16} className="shrink-0 mt-0.5" />
              <div>
                Belum ada Tahun Ajaran Baru tujuan. Langkah 1 (Kelulusan XII) tetap dapat dijalankan, lalu tambahkan Tahun Ajaran baru di tab <b>Periode &amp; Semester</b> sebelum Langkah 2 &amp; 3.
              </div>
            </div>
          )}

          {/* 3-Step Indicator */}
          <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
            {[
              { n: 1 as const, label: '1. Kelulusan XII' },
              { n: 2 as const, label: '2. Naik Kelas X/XI' },
              { n: 3 as const, label: '3. Wali & Aktivasi' },
            ].map((s) => {
              const isCurrent = yearStep === s.n;
              const isDone = yearStep > s.n;
              return (
                <button
                  key={s.n}
                  type="button"
                  onClick={() => yearStep !== 4 && setYearStep(s.n)}
                  className={`min-h-[42px] px-2.5 py-2 rounded-xl text-[11px] sm:text-xs font-bold border flex items-center justify-center gap-1.5 transition-all ${
                    isCurrent
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                      : isDone
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800'
                        : 'bg-[#F8FAF9] dark:bg-[#16241E] text-text-secondary border-[#DCE5E0] dark:border-[#273B31]'
                  }`}
                >
                  {isDone && <Check size={13} />}
                  <span className="truncate">{s.label}</span>
                </button>
              );
            })}
          </div>

          {yearPreviewLoading ? (
            <div className="py-10 flex items-center justify-center gap-2 text-xs text-text-secondary">
              <Loader2 size={18} className="animate-spin text-emerald-600" /> Memuat daftar siswa &amp; rombel...
            </div>
          ) : !yearPreview ? null : yearStep === 1 ? (
            /* ── STEP 1: KELULUSAN XII ── */
            <div className="space-y-3.5 pt-1">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 bg-[#F8FAF9] dark:bg-[#16241E] p-3.5 rounded-xl border border-[#DCE5E0] dark:border-[#273B31]">
                <div className="space-y-1">
                  <span className="text-xs font-extrabold text-text-primary dark:text-text-darkPrimary flex items-center gap-1.5">
                    <GraduationCap size={15} className="text-emerald-600" /> Kandidat Kelulusan Kelas XII ({yearPreview.grade12Students.length} siswa)
                  </span>
                  <p className="text-[11px] text-text-secondary">
                    Hapus centang jika ada siswa yang tidak lulus / mengulang. Siswa lulus tercatat sebagai Alumni dengan tahun lulus resmi.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <div>
                    <label className="block text-[10px] font-bold text-text-secondary uppercase">Tahun Lulus</label>
                    <input
                      type="text"
                      value={gradYear}
                      onChange={(e) => setGradYear(e.target.value)}
                      maxLength={10}
                      className="w-24 min-h-[38px] px-2.5 rounded-lg border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] text-xs font-bold text-center"
                    />
                  </div>
                </div>
              </div>

              <label className="flex items-center gap-2.5 p-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={deactivateKomiteBills}
                  onChange={(e) => setDeactivateKomiteBills(e.target.checked)}
                  className="w-4 h-4 accent-emerald-600 rounded"
                />
                <span>
                  Nonaktifkan otomatis tagihan Komite berjalan bagi siswa lulus (kebijakan <i>nonaktif sejak mutasi/lulus</i>)
                </span>
              </label>

              {yearPreview.grade12Students.length === 0 ? (
                <div className="py-8 text-center text-xs text-text-secondary border border-dashed border-[#DCE5E0] dark:border-[#273B31] rounded-xl">
                  Tidak ada siswa aktif di rombel Kelas XII pada tahun ajaran asal (mungkin sudah diluluskan sebelumnya). Anda dapat langsung melanjutkan ke Langkah 2.
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between text-xs px-1">
                    <span className="font-semibold text-text-secondary">
                      Terpilih Lulus: <b className="text-emerald-700 dark:text-emerald-300">{selectedGradIds.size}</b> / {yearPreview.grade12Students.length} siswa
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedGradIds(new Set(yearPreview.grade12Students.map((s: any) => s.id)))}
                        className="text-xs font-bold text-emerald-700 hover:underline"
                      >
                        Pilih Semua
                      </button>
                      <span className="text-gray-300">|</span>
                      <button
                        type="button"
                        onClick={() => setSelectedGradIds(new Set())}
                        className="text-xs font-semibold text-text-secondary hover:underline"
                      >
                        Kosongkan
                      </button>
                    </div>
                  </div>
                  <div className="max-h-72 overflow-y-auto custom-scrollbar border border-[#DCE5E0] dark:border-[#273B31] rounded-xl divide-y divide-[#EDF2EF] dark:divide-[#1F3128]">
                    {yearPreview.grade12Students.map((s: any) => {
                      const checked = selectedGradIds.has(s.id);
                      return (
                        <label
                          key={s.id}
                          className="flex items-center justify-between gap-2.5 p-2.5 sm:px-3.5 cursor-pointer hover:bg-[#F8FAF9] dark:hover:bg-[#16241E]"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleGradStudent(s.id)}
                              className="w-4 h-4 accent-emerald-600 rounded shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-text-primary dark:text-text-darkPrimary truncate">
                                {s.fullName}
                              </p>
                              <p className="text-[11px] text-text-secondary truncate">
                                {s.className} • NIS: {s.nis || '-'} • NISN: {s.nisn || '-'}
                              </p>
                            </div>
                          </div>
                          {s.openBillsCount > 0 && (
                            <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200 text-[10px] font-bold shrink-0">
                              {s.openBillsCount} tagihan ({formatRp(s.openBillsTotal)})
                            </span>
                          )}
                        </label>
                      );
                    })}
                  </div>
                </>
              )}

              <div className="flex flex-wrap justify-between gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setYearStep(2)}
                  className="min-h-[42px] px-4 py-2 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] text-xs font-bold text-text-secondary hover:bg-gray-50 dark:hover:bg-[#182921]"
                >
                  Lewati ke Langkah 2 →
                </button>
                <button
                  type="button"
                  disabled={!canManage || yearBusy}
                  onClick={handleRunStep1Graduate}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white text-xs sm:text-sm font-bold flex items-center gap-2"
                >
                  {yearBusy ? <Loader2 size={15} className="animate-spin" /> : <GraduationCap size={16} />}
                  <span>
                    {yearPreview.grade12Students.length === 0
                      ? 'Lanjut Langkah 2'
                      : `Luluskan ${selectedGradIds.size} Siswa & Lanjut`}
                  </span>
                </button>
              </div>
            </div>
          ) : yearStep === 2 ? (
            /* ── STEP 2: KENAIKAN KELAS X -> XI, XI -> XII ── */
            <div className="space-y-3.5 pt-1">
              <div className="bg-[#F8FAF9] dark:bg-[#16241E] p-3.5 rounded-xl border border-[#DCE5E0] dark:border-[#273B31]">
                <span className="text-xs font-extrabold text-text-primary dark:text-text-darkPrimary flex items-center gap-1.5">
                  <ArrowUpRight size={15} className="text-emerald-600" /> Pemetaan Kenaikan Rombel (TA {yearPreview.sourceAcademicYear?.tahunAjaran} → Tahun Baru)
                </span>
                <p className="text-[11px] text-text-secondary mt-0.5">
                  Setiap rombel sumber tetap menjaga arsip historisnya pada tahun lama sebelum siswa didaftarkan di rombel tujuan tahun baru.
                </p>
              </div>

              {(yearPreview.promotionGroups || []).length === 0 ? (
                <div className="py-8 text-center text-xs text-text-secondary border border-dashed border-[#DCE5E0] dark:border-[#273B31] rounded-xl">
                  Tidak ada siswa kelas X / XI aktif untuk dinaikkan. Anda dapat melanjutkan ke Langkah 3.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {yearPreview.promotionGroups.map((grp: any) => {
                    const excludedSet = excludedByClass[grp.classId] || new Set<string>();
                    const isExpanded = expandedExcludeClassId === grp.classId;
                    const promoteCount = grp.students.length - excludedSet.size;
                    return (
                      <div
                        key={grp.classId}
                        className="rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] p-3 space-y-2.5"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="px-2.5 py-1 rounded-lg bg-[#EAF4EF] dark:bg-[#182921] text-emerald-800 dark:text-emerald-300 text-xs font-extrabold shrink-0">
                              {grp.className}
                            </span>
                            <span className="text-xs text-text-secondary truncate">
                              {promoteCount} naik{excludedSet.size > 0 ? ` • ${excludedSet.size} tinggal kelas` : ''} (dari {grp.students.length} siswa)
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            <ArrowRight size={14} className="text-text-secondary shrink-0 hidden sm:inline" />
                            <select
                              value={classTargetMap[grp.classId] || ''}
                              onChange={(e) =>
                                setClassTargetMap((prev) => ({ ...prev, [grp.classId]: e.target.value }))
                              }
                              className="flex-1 sm:w-52 min-h-[40px] px-2.5 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F8FAF9] dark:bg-[#16241E] text-xs font-bold"
                            >
                              <option value="">-- Jangan Naikkan / Lewati --</option>
                              {(yearPreview.classes || []).map((c: any) => (
                                <option key={c.id} value={c.id}>
                                  {c.name}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => setExpandedExcludeClassId(isExpanded ? null : grp.classId)}
                              className="min-h-[40px] px-2.5 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] text-[11px] font-semibold flex items-center gap-1 shrink-0 hover:bg-gray-50 dark:hover:bg-[#182921]"
                              title="Tandai siswa yang tinggal kelas / tidak naik"
                            >
                              <span>Pengecualian ({excludedSet.size})</span>
                              <ChevronDown
                                size={13}
                                className={`transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                              />
                            </button>
                          </div>
                        </div>

                        {isExpanded && (
                          <div className="pt-2 border-t border-[#EDF2EF] dark:border-[#1F3128] space-y-1.5">
                            <p className="text-[11px] text-amber-700 dark:text-amber-300 font-semibold">
                              Centang siswa yang <b>TINGGAL KELAS / TIDAK NAIK</b> (akan tetap tercatat di {grp.className}):
                            </p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5 max-h-48 overflow-y-auto custom-scrollbar">
                              {grp.students.map((stu: any) => {
                                const isExcl = excludedSet.has(stu.id);
                                return (
                                  <label
                                    key={stu.id}
                                    className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer ${
                                      isExcl
                                        ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 font-bold'
                                        : 'border-[#E6ECE8] dark:border-[#24362D]'
                                    }`}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={isExcl}
                                      onChange={() => toggleExcludeStudent(grp.classId, stu.id)}
                                      className="w-3.5 h-3.5 accent-amber-600 rounded"
                                    />
                                    <span className="truncate">{stu.fullName}</span>
                                  </label>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="flex flex-wrap justify-between gap-2 pt-2">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setYearStep(1)}
                    className="min-h-[42px] px-4 py-2 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] text-xs font-bold"
                  >
                    ← Langkah 1
                  </button>
                  <button
                    type="button"
                    onClick={() => setYearStep(3)}
                    className="min-h-[42px] px-4 py-2 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] text-xs font-bold text-text-secondary"
                  >
                    Lewati ke Langkah 3 →
                  </button>
                </div>
                <button
                  type="button"
                  disabled={!canManage || yearBusy || !dstYearId}
                  onClick={handleRunStep2Promote}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white text-xs sm:text-sm font-bold flex items-center gap-2"
                >
                  {yearBusy ? <Loader2 size={15} className="animate-spin" /> : <ArrowUpRight size={16} />}
                  <span>Proses Kenaikan Kelas &amp; Lanjut</span>
                </button>
              </div>
            </div>
          ) : yearStep === 3 ? (
            /* ── STEP 3: WALI KELAS & AKTIVASI PERIODE BARU ── */
            <div className="space-y-3.5 pt-1">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#F8FAF9] dark:bg-[#16241E] p-3.5 rounded-xl border border-[#DCE5E0] dark:border-[#273B31]">
                <div>
                  <span className="text-xs font-extrabold text-text-primary dark:text-text-darkPrimary flex items-center gap-1.5">
                    <UserCheck size={15} className="text-emerald-600" /> Penetapan Wali Kelas &amp; Aktivasi Periode Baru
                  </span>
                  <p className="text-[11px] text-text-secondary mt-0.5">
                    Role `wali_kelas` pegawai akan diperbarui otomatis sesuai penugasan di Tahun Ajaran baru ini.
                  </p>
                </div>
                <div className="flex gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      const copied: Record<string, string> = {};
                      for (const h of yearPreview.homerooms || []) {
                        copied[h.classId] = h.sourceEmployeeId || '';
                      }
                      setHomeroomMap(copied);
                    }}
                    className="px-3 py-1.5 rounded-lg border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] text-[11px] font-bold"
                  >
                    Salin Tahun Lalu
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const cleared: Record<string, string> = {};
                      for (const h of yearPreview.homerooms || []) cleared[h.classId] = '';
                      setHomeroomMap(cleared);
                    }}
                    className="px-3 py-1.5 rounded-lg border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] text-[11px] font-semibold text-text-secondary"
                  >
                    Kosongkan
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-80 overflow-y-auto custom-scrollbar pr-0.5">
                {(yearPreview.homerooms || []).map((h: any) => (
                  <div
                    key={h.classId}
                    className="flex items-center justify-between gap-2.5 p-2.5 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18]"
                  >
                    <span className="text-xs font-extrabold text-text-primary dark:text-text-darkPrimary px-2 py-1 rounded-lg bg-[#F8FAF9] dark:bg-[#16241E] shrink-0">
                      {h.className}
                    </span>
                    <select
                      value={homeroomMap[h.classId] || ''}
                      onChange={(e) => setHomeroomMap((prev) => ({ ...prev, [h.classId]: e.target.value }))}
                      className="flex-1 min-w-0 min-h-[38px] px-2.5 rounded-lg border border-[#DCE5E0] dark:border-[#273B31] bg-[#FCFDFC] dark:bg-[#15221C] text-xs font-medium"
                    >
                      <option value="">-- Belum Ditentukan --</option>
                      {(yearPreview.employees || []).map((emp: any) => (
                        <option key={emp.id} value={emp.id}>
                          {emp.name}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <label className="flex items-start gap-2.5 p-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] cursor-pointer text-xs">
                  <input
                    type="checkbox"
                    checked={activateDstYear}
                    onChange={(e) => setActivateDstYear(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-emerald-600 rounded"
                  />
                  <div>
                    <span className="font-bold block">Aktifkan Tahun Ajaran Tujuan (Semester Ganjil)</span>
                    <span className="text-[11px] text-text-secondary">Menjadikan tahun ajaran baru aktif serentak di seluruh aplikasi</span>
                  </div>
                </label>
                <label className="flex items-start gap-2.5 p-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] cursor-pointer text-xs">
                  <input
                    type="checkbox"
                    checked={lockSrcGenap}
                    onChange={(e) => setLockSrcGenap(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-emerald-600 rounded"
                  />
                  <div>
                    <span className="font-bold block">Kunci Arsip Semester Genap Tahun Lalu</span>
                    <span className="text-[11px] text-text-secondary">Melindungi rapor, presensi, &amp; KBM tahun lalu dari perubahan tidak sengaja</span>
                  </div>
                </label>
              </div>

              <div className="flex flex-wrap justify-between gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setYearStep(2)}
                  className="min-h-[42px] px-4 py-2 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] text-xs font-bold"
                >
                  ← Langkah 2
                </button>
                <button
                  type="button"
                  disabled={!canManage || yearBusy || !dstYearId}
                  onClick={() => setConfirmYearFinalOpen(true)}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white text-xs sm:text-sm font-bold flex items-center gap-2"
                >
                  <ShieldCheck size={16} />
                  <span>Finalisasi &amp; Sinkron Role Wali Kelas</span>
                </button>
              </div>
            </div>
          ) : (
            /* ── STEP 4: SUMMARY COMPLETION ── */
            <div className="rounded-2xl p-5 bg-emerald-50/90 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <CheckCircle2 size={22} />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-emerald-900 dark:text-emerald-200">
                    Transisi Tahun Ajaran Selesai!
                  </h3>
                  <p className="text-xs text-emerald-800 dark:text-emerald-300 mt-0.5">
                    Periode aktif sekarang:{' '}
                    <b>
                      {step3Result?.activatedPeriod
                        ? `TA ${step3Result.activatedPeriod.tahunAjaran} • ${step3Result.activatedPeriod.semesterLabel}`
                        : 'Berhasil diperbarui'}
                    </b>
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                {step1Result && (
                  <div className="p-2.5 rounded-xl bg-white dark:bg-[#121D18] border border-emerald-200/70">
                    <span className="text-[10px] text-text-secondary block">Siswa Lulus</span>
                    <strong className="text-sm font-extrabold">{step1Result.graduatedCount}</strong>
                  </div>
                )}
                {step2Result && (
                  <div className="p-2.5 rounded-xl bg-white dark:bg-[#121D18] border border-emerald-200/70">
                    <span className="text-[10px] text-text-secondary block">Naik / Tinggal</span>
                    <strong className="text-sm font-extrabold">
                      {step2Result.promotedCount} / {step2Result.heldBackCount}
                    </strong>
                  </div>
                )}
                {step3Result && (
                  <div className="p-2.5 rounded-xl bg-white dark:bg-[#121D18] border border-emerald-200/70">
                    <span className="text-[10px] text-text-secondary block">Rombel Wali Kelas</span>
                    <strong className="text-sm font-extrabold">{step3Result.assignedClassesCount}</strong>
                  </div>
                )}
                {step3Result && (
                  <div className="p-2.5 rounded-xl bg-white dark:bg-[#121D18] border border-emerald-200/70">
                    <span className="text-[10px] text-text-secondary block">Role Akun Sinkron</span>
                    <strong className="text-sm font-extrabold">{step3Result.syncedEmployeesCount} pegawai</strong>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => navigate('/dashboard/students')}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1"
                >
                  <Users size={13} /> Cek Data Siswa <ChevronRight size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/dashboard/kbm')}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg border border-emerald-300 bg-white dark:bg-[#121D18] text-xs font-bold inline-flex items-center gap-1"
                >
                  <BookOpen size={13} /> Atur Distribusi KBM
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/dashboard/nis')}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg border border-emerald-300 bg-white dark:bg-[#121D18] text-xs font-bold inline-flex items-center gap-1"
                >
                  <Layers size={13} /> Tarik Siswa Baru / NIS
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setYearStep(1);
                    setStep1Result(null);
                    setStep2Result(null);
                    setStep3Result(null);
                  }}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold text-text-secondary hover:underline"
                >
                  Ulangi / Mulai Wizard Lagi
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Confirm Mode 1 */}
      <ConfirmSheet
        isOpen={confirmSemOpen}
        onClose={() => !semExecuting && setConfirmSemOpen(false)}
        onConfirm={handleExecuteSemester}
        title="Jalankan Transisi Semester?"
        message={`Sistem akan menyalin data terpilih ke Semester ${semPreview?.target?.label || ''} (${semPreview?.target?.tahunAjaran || ''})${
          activateTargetSem ? ', mengaktifkannya sebagai periode berjalan,' : ''
        }${lockSourceSem ? ' dan mengunci semester sumber sebagai arsip' : ''}.`}
        confirmLabel="Ya, Terapkan Transisi"
        cancelLabel="Batal"
        variant="info"
        isLoading={semExecuting}
      />

      {/* Confirm Mode 2 Step 3 */}
      <ConfirmSheet
        isOpen={confirmYearFinalOpen}
        onClose={() => !yearBusy && setConfirmYearFinalOpen(false)}
        onConfirm={handleRunStep3Homerooms}
        title="Finalisasi Wali Kelas & Tahun Baru?"
        message={`Penugasan Wali Kelas akan disimpan${
          activateDstYear ? ', Tahun Ajaran baru diaktifkan di seluruh aplikasi' : ''
        }${lockSrcGenap ? ', dan Semester Genap tahun lalu dikunci sebagai Arsip' : ''}. Role akun pegawai otomatis disesuaikan.`}
        confirmLabel="Ya, Finalisasi"
        cancelLabel="Periksa Lagi"
        variant="info"
        isLoading={yearBusy}
      />
    </div>
  );
};
