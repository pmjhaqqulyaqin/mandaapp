import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useLocation, useNavigate, useOutletContext } from 'react-router-dom';
import type { DashboardOutletContext } from '../layouts/menuConfig';
import { Breadcrumbs } from '@mandaapp/ui/src/components/Breadcrumbs';
import { Button } from '@mandaapp/ui/src/components/Button';
import { Input } from '@mandaapp/ui/src/components/Input';
import { Modal } from '@mandaapp/ui/src/components/Modal';
import { apiClient } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { useAcademicPeriod } from '../contexts/AcademicPeriodContext';
import { toast } from 'sonner';
import {
  CalendarRange,
  Calendar,
  CheckCircle2,
  Lock,
  Unlock,
  Plus,
  Edit2,
  RefreshCw,
  Users,
  BookOpen,
  ShieldCheck,
  Loader2,
} from 'lucide-react';
import { ModuleHeaderChips } from '../components/mobile/ModuleHeaderChips';
import { ConfirmSheet } from '../components/mobile/ConfirmSheet';
import { TransitionWizardPanel } from './academic-periods/TransitionWizardPanel';

interface SemesterItem {
  id: string;
  academicYearId: string;
  semester: 'ganjil' | 'genap' | string;
  label: string;
  tanggalMulai: string | null;
  tanggalSelesai: string | null;
  isActive: boolean;
  isLocked: boolean;
  lockedAt?: string | null;
  kbmDistribusiCount?: number;
}

interface AcademicYearItem {
  id: string;
  tahunAjaran: string;
  kodeTahun: string;
  tanggalMulai: string;
  tanggalSelesai: string;
  isActive: boolean;
  lastNisSequence: number;
  semesters: SemesterItem[];
}

interface ActivePeriodDTO {
  academicYearId: string | null;
  semesterId: string | null;
  tahunAjaran: string;
  kodeTahun: string;
  semester: 'ganjil' | 'genap';
  semesterLabel: 'Ganjil' | 'Genap';
  tanggalMulai: string | null;
  tanggalSelesai: string | null;
  isLocked: boolean;
}

interface PeriodsResponse {
  items: AcademicYearItem[];
  activePeriod: ActivePeriodDTO;
  stats: {
    totalClasses: number;
    activeStudents: number;
    totalAcademicYears: number;
  };
}

type TabKey = 'periods' | 'transition';

const MANAGER_ROLES = new Set([
  'admin',
  'kepala_madrasah',
  'wakil_kepala',
  'kepala_tu',
  'pegawai_tu',
  'operator',
]);

function formatDateID(ymd?: string | null): string {
  if (!ymd) return '-';
  const clean = String(ymd).slice(0, 10);
  const parts = clean.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return clean;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

function suggestDatesFromTahun(tahunAjaran: string) {
  const m = tahunAjaran.match(/(\d{4})\s*\/\s*(\d{4})/);
  if (!m) return null;
  const y1 = Number(m[1]);
  const y2 = Number(m[2]);
  return {
    kodeTahun: String(y1).slice(-2),
    tanggalMulai: `${y1}-07-01`,
    tanggalSelesai: `${y2}-06-30`,
    ganjilStart: `${y1}-07-01`,
    ganjilEnd: `${y1}-12-31`,
    genapStart: `${y2}-01-01`,
    genapEnd: `${y2}-06-30`,
  };
}

export const DashboardAcademicPeriods: React.FC = () => {
  const { user } = useAuth();
  const outletContext = useOutletContext<DashboardOutletContext | undefined>();
  const { refreshPeriods } = useAcademicPeriod();
  const canManage = Boolean(
    user?.role === 'admin' ||
    outletContext?.allowedMenuKeys?.includes('academic-periods') ||
    MANAGER_ROLES.has(user?.role || '')
  );
  const location = useLocation();
  const navigate = useNavigate();

  const tabSegment = location.pathname.split('/').filter(Boolean).pop();
  const activeTab: TabKey = tabSegment === 'transition' ? 'transition' : 'periods';

  const [data, setData] = useState<PeriodsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Create/Edit Year Modal
  const [yearModalOpen, setYearModalOpen] = useState(false);
  const [editingYear, setEditingYear] = useState<AcademicYearItem | null>(null);
  const [yearForm, setYearForm] = useState({
    tahunAjaran: '',
    kodeTahun: '',
    tanggalMulai: '',
    tanggalSelesai: '',
    ganjilStart: '',
    ganjilEnd: '',
    genapStart: '',
    genapEnd: '',
    isActive: true,
    activeSemester: 'ganjil' as 'ganjil' | 'genap',
  });

  // Confirm Sheets
  const [activateTarget, setActivateTarget] = useState<{
    semester: SemesterItem;
    year: AcademicYearItem;
  } | null>(null);
  const [lockTarget, setLockTarget] = useState<{
    semester: SemesterItem;
    year: AcademicYearItem;
    nextLocked: boolean;
  } | null>(null);

  const loadData = useCallback(async () => {
    try {
      const res = await apiClient<PeriodsResponse>('/academic-periods');
      setData(res);
    } catch (err: any) {
      toast.error(err?.message || 'Gagal memuat data tahun ajaran & semester');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleTabChange = (tab: TabKey) => {
    navigate(tab === 'periods' ? '/dashboard/academic-periods' : '/dashboard/academic-periods/transition');
  };

  const openCreateModal = () => {
    const nowYear = new Date().getFullYear();
    const defaultTahun = `${nowYear}/${nowYear + 1}`;
    const s = suggestDatesFromTahun(defaultTahun)!;
    setEditingYear(null);
    setYearForm({
      tahunAjaran: defaultTahun,
      kodeTahun: s.kodeTahun,
      tanggalMulai: s.tanggalMulai,
      tanggalSelesai: s.tanggalSelesai,
      ganjilStart: s.ganjilStart,
      ganjilEnd: s.ganjilEnd,
      genapStart: s.genapStart,
      genapEnd: s.genapEnd,
      isActive: false,
      activeSemester: 'ganjil',
    });
    setYearModalOpen(true);
  };

  const openEditModal = (year: AcademicYearItem) => {
    const ganjil = year.semesters.find((s) => s.semester === 'ganjil');
    const genap = year.semesters.find((s) => s.semester === 'genap');
    setEditingYear(year);
    setYearForm({
      tahunAjaran: year.tahunAjaran,
      kodeTahun: year.kodeTahun,
      tanggalMulai: String(year.tanggalMulai || '').slice(0, 10),
      tanggalSelesai: String(year.tanggalSelesai || '').slice(0, 10),
      ganjilStart: String(ganjil?.tanggalMulai || '').slice(0, 10),
      ganjilEnd: String(ganjil?.tanggalSelesai || '').slice(0, 10),
      genapStart: String(genap?.tanggalMulai || '').slice(0, 10),
      genapEnd: String(genap?.tanggalSelesai || '').slice(0, 10),
      isActive: year.isActive,
      activeSemester: genap?.isActive ? 'genap' : 'ganjil',
    });
    setYearModalOpen(true);
  };

  const handleSaveYear = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage) return;
    setSubmitting(true);
    try {
      if (editingYear) {
        await apiClient(`/academic-periods/${editingYear.id}`, {
          method: 'PUT',
          data: {
            tahunAjaran: yearForm.tahunAjaran,
            kodeTahun: yearForm.kodeTahun,
            tanggalMulai: yearForm.tanggalMulai,
            tanggalSelesai: yearForm.tanggalSelesai,
            ganjilStart: yearForm.ganjilStart,
            ganjilEnd: yearForm.ganjilEnd,
            genapStart: yearForm.genapStart,
            genapEnd: yearForm.genapEnd,
          },
        });
        toast.success(`Tahun Ajaran ${yearForm.tahunAjaran} diperbarui`);
      } else {
        await apiClient('/academic-periods', {
          method: 'POST',
          data: yearForm,
        });
        toast.success(`Tahun Ajaran ${yearForm.tahunAjaran} berhasil ditambahkan`);
      }
      setYearModalOpen(false);
      await loadData();
      await refreshPeriods();
    } catch (err: any) {
      toast.error(err?.message || 'Gagal menyimpan tahun ajaran');
    } finally {
      setSubmitting(false);
    }
  };

  const confirmActivateSemester = async () => {
    if (!activateTarget) return;
    setSubmitting(true);
    try {
      await apiClient(`/academic-periods/semesters/${activateTarget.semester.id}/activate`, {
        method: 'PUT',
      });
      toast.success(
        `Periode aktif diubah ke TA ${activateTarget.year.tahunAjaran} • Semester ${activateTarget.semester.label}`
      );
      setActivateTarget(null);
      await loadData();
      await refreshPeriods();
    } catch (err: any) {
      toast.error(err?.message || 'Gagal mengaktifkan semester');
    } finally {
      setSubmitting(false);
    }
  };

  const confirmToggleLock = async () => {
    if (!lockTarget) return;
    setSubmitting(true);
    try {
      await apiClient(`/academic-periods/semesters/${lockTarget.semester.id}/lock`, {
        method: 'PUT',
        data: { isLocked: lockTarget.nextLocked },
      });
      toast.success(
        lockTarget.nextLocked
          ? `Semester ${lockTarget.semester.label} ${lockTarget.year.tahunAjaran} dikunci sebagai Arsip`
          : `Kunci arsip Semester ${lockTarget.semester.label} ${lockTarget.year.tahunAjaran} dibuka`
      );
      setLockTarget(null);
      await loadData();
      await refreshPeriods();
    } catch (err: any) {
      toast.error(err?.message || 'Gagal mengubah status kunci');
    } finally {
      setSubmitting(false);
    }
  };

  const activePeriod = data?.activePeriod;
  const items = useMemo(() => data?.items || [], [data]);
  const stats = data?.stats;

  const tabs: { key: TabKey; label: string; shortLabel: string; icon: React.ReactNode }[] = [
    { key: 'periods', label: 'Periode & Semester', shortLabel: 'Periode', icon: <Calendar size={15} /> },
    { key: 'transition', label: 'Wizard Transisi & Kenaikan Kelas', shortLabel: 'Transisi', icon: <RefreshCw size={15} /> },
  ];

  return (
    <div className="flex flex-col gap-3 md:gap-4 pb-6">
      {/* Mobile Header */}
      <div className="md:hidden">
        <ModuleHeaderChips
          title="Tahun Ajaran & Semester"
          subtitle="Master periode aktif akademik madrasah"
          icon={<CalendarRange size={18} />}
          tabs={tabs.map((t) => ({ key: t.key, label: t.shortLabel, icon: t.icon }))}
          activeKey={activeTab}
          onSelect={(k) => handleTabChange(k as TabKey)}
        />
      </div>

      {/* Desktop Header */}
      <div className="hidden md:flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <Breadcrumbs
            items={[
              { label: 'Dashboard', href: '/dashboard' },
              { label: 'Data Master' },
              { label: 'Tahun Ajaran & Semester' },
            ]}
          />
          <h1 className="text-xl font-bold bg-gradient-to-r from-[#059669] to-teal-600 dark:from-emerald-400 dark:to-teal-400 bg-clip-text text-transparent mt-1">
            Tahun Ajaran &amp; Semester
          </h1>
          <p className="text-xs text-text-secondary dark:text-text-darkSecondary mt-0.5">
            Pusat kendali Single Source of Truth periode akademik, kode NIS, kunci arsip, dan transisi semester.
          </p>
        </div>

        {canManage && activeTab === 'periods' && (
          <Button
            onClick={openCreateModal}
            className="min-h-[42px] px-4 rounded-xl bg-gradient-to-r from-[#065F46] to-[#059669] text-white font-bold text-xs flex items-center gap-2 shadow-sm shrink-0"
          >
            <Plus size={16} /> Tambah Tahun Ajaran
          </Button>
        )}
      </div>

      {/* Active Period Hero Card */}
      <div className="rounded-2xl bg-gradient-to-br from-[#065F46] via-[#059669] to-[#0D9488] text-white p-4 sm:p-5 shadow-md relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 relative z-10">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 backdrop-blur-xs text-[11px] font-bold tracking-wide uppercase">
              <ShieldCheck size={13} /> Periode Aktif Berjalan (Global)
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight tabular-nums">
              {loading
                ? 'Memuat periode...'
                : `TA ${activePeriod?.tahunAjaran || '-'} • Semester ${activePeriod?.semesterLabel || '-'}`}
            </h2>
            <p className="text-xs sm:text-sm text-emerald-50/90 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>
                Rentang: <strong>{formatDateID(activePeriod?.tanggalMulai)}</strong> s.d.{' '}
                <strong>{formatDateID(activePeriod?.tanggalSelesai)}</strong>
              </span>
              <span className="hidden sm:inline opacity-60">•</span>
              <span>
                Kode NIS: <strong>{activePeriod?.kodeTahun || '-'}</strong>
              </span>
            </p>
          </div>

          {/* Live System Stats */}
          <div className="grid grid-cols-3 gap-2 sm:gap-3 shrink-0">
            <div className="rounded-xl bg-white/15 backdrop-blur-xs px-3 py-2.5 text-center border border-white/15">
              <div className="text-base sm:text-lg font-extrabold tabular-nums">
                {stats?.totalAcademicYears ?? '-'}
              </div>
              <div className="text-[10px] uppercase tracking-wider text-emerald-50/90 font-semibold">
                Tahun Ajaran
              </div>
            </div>
            <div className="rounded-xl bg-white/15 backdrop-blur-xs px-3 py-2.5 text-center border border-white/15">
              <div className="text-base sm:text-lg font-extrabold tabular-nums">
                {stats?.totalClasses ?? '-'}
              </div>
              <div className="text-[10px] uppercase tracking-wider text-emerald-50/90 font-semibold">
                Rombel
              </div>
            </div>
            <div className="rounded-xl bg-white/15 backdrop-blur-xs px-3 py-2.5 text-center border border-white/15">
              <div className="text-base sm:text-lg font-extrabold tabular-nums">
                {stats?.activeStudents ?? '-'}
              </div>
              <div className="text-[10px] uppercase tracking-wider text-emerald-50/90 font-semibold">
                Siswa Aktif
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Desktop Sub-Tabs + Mobile Action Button */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="hidden md:inline-flex gap-1.5 bg-white dark:bg-[#121D18] p-1.5 rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] shadow-xs">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => handleTabChange(tab.key)}
                className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all ${
                  isActive
                    ? 'bg-[#D1FAE5] dark:bg-emerald-950/70 text-[#065F46] dark:text-emerald-300 shadow-xs'
                    : 'text-text-secondary dark:text-text-darkSecondary hover:bg-[#EAF4EF] dark:hover:bg-[#182921]'
                }`}
              >
                {tab.icon}
                {tab.label}
              </button>
            );
          })}
        </div>

        {canManage && activeTab === 'periods' && (
          <Button
            onClick={openCreateModal}
            className="md:hidden w-full min-h-[44px] rounded-xl bg-gradient-to-r from-[#065F46] to-[#059669] text-white font-bold text-xs flex items-center justify-center gap-2 shadow-sm"
          >
            <Plus size={16} /> Tambah Tahun Ajaran Baru
          </Button>
        )}
      </div>

      {/* Tab Content */}
      {loading ? (
        <div className="bg-white dark:bg-[#121D18] rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] p-12 flex flex-col items-center justify-center gap-3">
          <Loader2 size={28} className="animate-spin text-primary" />
          <p className="text-xs text-text-secondary">Memuat daftar Tahun Ajaran &amp; Semester...</p>
        </div>
      ) : activeTab === 'periods' ? (
        <div className="space-y-3">
          {items.length === 0 ? (
            <div className="bg-white dark:bg-[#121D18] rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] p-10 text-center space-y-3">
              <CalendarRange size={36} className="mx-auto text-emerald-600/40" />
              <p className="text-sm font-bold text-text-primary dark:text-text-darkPrimary">
                Belum ada Tahun Ajaran terdaftar
              </p>
              {canManage && (
                <Button onClick={openCreateModal} className="text-xs">
                  <Plus size={14} className="mr-1.5" /> Tambah Tahun Ajaran Pertama
                </Button>
              )}
            </div>
          ) : (
            items.map((year) => {
              const ganjil = year.semesters.find((s) => s.semester === 'ganjil');
              const genap = year.semesters.find((s) => s.semester === 'genap');
              const orderedSems = [ganjil, genap].filter(Boolean) as SemesterItem[];

              return (
                <div
                  key={year.id}
                  className={`rounded-2xl border transition-all overflow-hidden bg-white dark:bg-[#121D18] shadow-xs ${
                    year.isActive
                      ? 'border-emerald-500/60 dark:border-emerald-700/60 ring-1 ring-emerald-500/20'
                      : 'border-[#DCE5E0] dark:border-[#273B31]'
                  }`}
                >
                  {/* Year Header */}
                  <div
                    className={`px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b ${
                      year.isActive
                        ? 'bg-[#EAF4EF]/70 dark:bg-emerald-950/30 border-emerald-200/70 dark:border-emerald-900/40'
                        : 'bg-[#F8FAF9] dark:bg-[#15221D] border-[#DCE5E0]/70 dark:border-[#273B31]'
                    }`}
                  >
                    <div className="flex items-start sm:items-center gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 font-bold text-xs tabular-nums ${
                          year.isActive
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : 'bg-gray-200/80 dark:bg-[#1F3129] text-text-secondary dark:text-text-darkSecondary'
                        }`}
                      >
                        {year.kodeTahun}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-extrabold text-text-primary dark:text-text-darkPrimary tabular-nums">
                            Tahun Ajaran {year.tahunAjaran}
                          </h3>
                          {year.isActive ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-600 text-white">
                              <CheckCircle2 size={11} /> Aktif
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-gray-100 dark:bg-[#1E2E26] text-text-secondary dark:text-text-darkSecondary">
                              Nonaktif / Arsip
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-text-secondary dark:text-text-darkSecondary mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                          <span>
                            {formatDateID(year.tanggalMulai)} – {formatDateID(year.tanggalSelesai)}
                          </span>
                          <span>•</span>
                          <span>Kode NIS: {year.kodeTahun} (Urut terakhir: {year.lastNisSequence})</span>
                        </p>
                      </div>
                    </div>

                    {canManage && (
                      <button
                        type="button"
                        onClick={() => openEditModal(year)}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] text-xs font-semibold text-text-primary dark:text-text-darkPrimary hover:bg-gray-50 dark:hover:bg-[#182921] flex items-center justify-center gap-1.5 self-start sm:self-center shrink-0"
                      >
                        <Edit2 size={13} /> Edit Tahun &amp; Tanggal
                      </button>
                    )}
                  </div>

                  {/* Semester Pair Grid */}
                  <div className="p-3.5 sm:p-4 grid grid-cols-1 md:grid-cols-2 gap-3">
                    {orderedSems.map((sem) => {
                      const isSemActive = sem.isActive;
                      const isSemLocked = sem.isLocked;
                      return (
                        <div
                          key={sem.id}
                          className={`rounded-xl p-3.5 border flex flex-col justify-between gap-3 transition-all ${
                            isSemActive
                              ? 'border-emerald-500 bg-[#EAF4EF]/60 dark:bg-emerald-950/25'
                              : isSemLocked
                              ? 'border-amber-300/70 dark:border-amber-900/50 bg-amber-50/40 dark:bg-amber-950/10'
                              : 'border-[#DCE5E0] dark:border-[#273B31] bg-[#F8FAF9] dark:bg-[#15221D]/60'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-bold text-text-primary dark:text-text-darkPrimary">
                                  Semester {sem.label}
                                </span>
                                {isSemActive && (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-600 text-white">
                                    Berjalan
                                  </span>
                                )}
                                {isSemLocked && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                                    <Lock size={10} /> Terkunci
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-text-secondary dark:text-text-darkSecondary mt-1">
                                {formatDateID(sem.tanggalMulai)} – {formatDateID(sem.tanggalSelesai)}
                              </p>
                              <p className="text-[11px] text-text-secondary/90 dark:text-text-darkSecondary/90 mt-1 flex items-center gap-1">
                                <BookOpen size={12} className="text-emerald-600" />
                                <span>{sem.kbmDistribusiCount ?? 0} entri distribusi jam KBM</span>
                              </p>
                            </div>
                          </div>

                          {canManage && (
                            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-black/5 dark:border-white/5">
                              {isSemActive ? (
                                <span className="min-h-[38px] inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                                  <CheckCircle2 size={14} /> Periode Aktif Saat Ini
                                </span>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    disabled={isSemLocked || submitting}
                                    onClick={() => setActivateTarget({ semester: sem, year })}
                                    className="min-h-[40px] flex-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                                  >
                                    <CheckCircle2 size={13} /> Aktifkan Semester
                                  </button>
                                  <button
                                    type="button"
                                    disabled={submitting}
                                    onClick={() =>
                                      setLockTarget({ semester: sem, year, nextLocked: !isSemLocked })
                                    }
                                    className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                                      isSemLocked
                                        ? 'border-amber-400 text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 hover:bg-amber-100'
                                        : 'border-[#DCE5E0] dark:border-[#273B31] text-text-secondary dark:text-text-darkSecondary hover:bg-white dark:hover:bg-[#182921]'
                                    }`}
                                    title={isSemLocked ? 'Buka kunci arsip' : 'Kunci sebagai arsip'}
                                  >
                                    {isSemLocked ? (
                                      <>
                                        <Unlock size={13} /> Buka Kunci
                                      </>
                                    ) : (
                                      <>
                                        <Lock size={13} /> Kunci
                                      </>
                                    )}
                                  </button>
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : (
        /* Tab 2: Fase 4 Transition & Promotion Wizard */
        <TransitionWizardPanel
          items={items}
          canManage={canManage}
          onRefreshAll={async () => {
            await loadData();
            await refreshPeriods();
          }}
          onGoToPeriodsTab={() => handleTabChange('periods')}
        />
      )}

      {/* Modal Tambah / Edit Tahun Ajaran */}
      <Modal
        isOpen={yearModalOpen}
        onClose={() => !submitting && setYearModalOpen(false)}
        title={editingYear ? `Edit Tahun Ajaran ${editingYear.tahunAjaran}` : 'Tambah Tahun Ajaran Baru'}
        description="Tahun ajaran otomatis dilengkapi dua semester (Ganjil & Genap) dan kode NIS."
        className="max-w-lg"
      >
        <form onSubmit={handleSaveYear} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-text-secondary block mb-1">Tahun Ajaran *</label>
              <Input
                placeholder="2027/2028"
                value={yearForm.tahunAjaran}
                onChange={(e) => {
                  const val = e.target.value;
                  const sug = suggestDatesFromTahun(val);
                  setYearForm((prev) => ({
                    ...prev,
                    tahunAjaran: val,
                    kodeTahun: sug ? sug.kodeTahun : val.split('/')[0]?.slice(-2) || prev.kodeTahun,
                    ...(sug && !editingYear
                      ? {
                          tanggalMulai: sug.tanggalMulai,
                          tanggalSelesai: sug.tanggalSelesai,
                          ganjilStart: sug.ganjilStart,
                          ganjilEnd: sug.ganjilEnd,
                          genapStart: sug.genapStart,
                          genapEnd: sug.genapEnd,
                        }
                      : {}),
                  }));
                }}
                required
              />
            </div>
            <div>
              <label className="text-xs font-bold text-text-secondary block mb-1">Kode Tahun NIS *</label>
              <Input
                placeholder="27"
                maxLength={4}
                value={yearForm.kodeTahun}
                onChange={(e) => setYearForm((prev) => ({ ...prev, kodeTahun: e.target.value }))}
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-text-secondary block mb-1">Mulai Tahun Ajaran *</label>
              <Input
                type="date"
                value={yearForm.tanggalMulai}
                onChange={(e) => setYearForm((prev) => ({ ...prev, tanggalMulai: e.target.value }))}
                required
              />
            </div>
            <div>
              <label className="text-xs font-bold text-text-secondary block mb-1">Akhir Tahun Ajaran *</label>
              <Input
                type="date"
                value={yearForm.tanggalSelesai}
                onChange={(e) => setYearForm((prev) => ({ ...prev, tanggalSelesai: e.target.value }))}
                required
              />
            </div>
          </div>

          <div className="rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F8FAF9] dark:bg-[#15221D] p-3 space-y-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
              Rentang Tanggal Efektif Per Semester
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="text-[11px] font-semibold text-text-secondary block mb-1">Mulai Ganjil</label>
                <Input
                  type="date"
                  value={yearForm.ganjilStart}
                  onChange={(e) => setYearForm((prev) => ({ ...prev, ganjilStart: e.target.value }))}
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-text-secondary block mb-1">Selesai Ganjil</label>
                <Input
                  type="date"
                  value={yearForm.ganjilEnd}
                  onChange={(e) => setYearForm((prev) => ({ ...prev, ganjilEnd: e.target.value }))}
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-text-secondary block mb-1">Mulai Genap</label>
                <Input
                  type="date"
                  value={yearForm.genapStart}
                  onChange={(e) => setYearForm((prev) => ({ ...prev, genapStart: e.target.value }))}
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-text-secondary block mb-1">Selesai Genap</label>
                <Input
                  type="date"
                  value={yearForm.genapEnd}
                  onChange={(e) => setYearForm((prev) => ({ ...prev, genapEnd: e.target.value }))}
                />
              </div>
            </div>
          </div>

          {!editingYear && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl border border-emerald-200 dark:border-emerald-900/50 bg-[#EAF4EF]/60 dark:bg-emerald-950/20">
              <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-text-primary dark:text-text-darkPrimary">
                <input
                  type="checkbox"
                  className="accent-emerald-600 w-4 h-4 rounded"
                  checked={yearForm.isActive}
                  onChange={(e) => setYearForm((prev) => ({ ...prev, isActive: e.target.checked }))}
                />
                <span>Langsung aktifkan setelah disimpan</span>
              </label>
              {yearForm.isActive && (
                <select
                  value={yearForm.activeSemester}
                  onChange={(e) =>
                    setYearForm((prev) => ({
                      ...prev,
                      activeSemester: e.target.value === 'genap' ? 'genap' : 'ganjil',
                    }))
                  }
                  className="px-2.5 py-1.5 rounded-lg border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] text-xs font-semibold"
                >
                  <option value="ganjil">Semester Ganjil</option>
                  <option value="genap">Semester Genap</option>
                </select>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-[#DCE5E0] dark:border-[#273B31]">
            <Button type="button" variant="ghost" onClick={() => setYearModalOpen(false)} disabled={submitting}>
              Batal
            </Button>
            <Button type="submit" disabled={submitting} className="bg-emerald-600 hover:bg-emerald-700 text-white">
              {submitting ? 'Menyimpan...' : editingYear ? 'Simpan Perubahan' : 'Simpan Tahun Ajaran'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Confirm Activate Semester */}
      <ConfirmSheet
        isOpen={!!activateTarget}
        onClose={() => !submitting && setActivateTarget(null)}
        onConfirm={confirmActivateSemester}
        title="Aktifkan Periode Akademik?"
        message={
          activateTarget
            ? `Aktifkan TA ${activateTarget.year.tahunAjaran} • Semester ${activateTarget.semester.label} sebagai periode aktif global? Seluruh modul (KBM, Rapor, Kartu Pelajar, Ujian, LKH, dan Jurnal) akan menyesuaikan ke periode ini.`
            : ''
        }
        confirmLabel="Ya, Aktifkan"
        cancelLabel="Batal"
        variant="warning"
        isLoading={submitting}
      />

      {/* Confirm Lock/Unlock Semester */}
      <ConfirmSheet
        isOpen={!!lockTarget}
        onClose={() => !submitting && setLockTarget(null)}
        onConfirm={confirmToggleLock}
        title={lockTarget?.nextLocked ? 'Kunci Semester sebagai Arsip?' : 'Buka Kunci Semester?'}
        message={
          lockTarget
            ? lockTarget.nextLocked
              ? `Semester ${lockTarget.semester.label} TA ${lockTarget.year.tahunAjaran} akan ditandai Terkunci agar tidak diaktifkan atau diubah secara tidak sengaja.`
              : `Kunci arsip Semester ${lockTarget.semester.label} TA ${lockTarget.year.tahunAjaran} akan dibuka.`
            : ''
        }
        confirmLabel={lockTarget?.nextLocked ? 'Ya, Kunci Arsip' : 'Ya, Buka Kunci'}
        cancelLabel="Batal"
        variant="warning"
        isLoading={submitting}
      />
    </div>
  );
};
