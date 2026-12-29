import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { apiClient } from '../lib/api';
import { useAuth } from './AuthContext';

export type AcademicSemesterType = 'ganjil' | 'genap';

export interface AcademicSemesterItem {
  id: string;
  academicYearId: string;
  semester: AcademicSemesterType | string;
  label: string;
  tanggalMulai: string | null;
  tanggalSelesai: string | null;
  isActive: boolean;
  isLocked: boolean;
  lockedAt?: string | null;
  kbmDistribusiCount?: number;
}

export interface AcademicYearPeriodItem {
  id: string;
  tahunAjaran: string;
  kodeTahun: string;
  tanggalMulai: string;
  tanggalSelesai: string;
  isActive: boolean;
  lastNisSequence: number;
  semesters: AcademicSemesterItem[];
}

export interface ActiveAcademicPeriodDTO {
  academicYearId: string | null;
  semesterId: string | null;
  tahunAjaran: string;
  kodeTahun: string;
  semester: AcademicSemesterType;
  semesterLabel: 'Ganjil' | 'Genap';
  tanggalMulai: string | null;
  tanggalSelesai: string | null;
  isLocked: boolean;
}

interface AcademicPeriodsApiResponse {
  items: AcademicYearPeriodItem[];
  activePeriod: ActiveAcademicPeriodDTO;
  stats?: {
    totalClasses: number;
    activeStudents: number;
    totalAcademicYears: number;
  };
}

interface AcademicPeriodContextValue {
  periods: AcademicYearPeriodItem[];
  systemActivePeriod: ActiveAcademicPeriodDTO | null;
  viewingPeriod: ActiveAcademicPeriodDTO | null;
  isLoading: boolean;
  /** True when viewing a period that differs from the global system active period */
  isArchiveView: boolean;
  /** True when the currently viewed semester is explicitly locked (isLocked === true) */
  isViewingPeriodLocked: boolean;
  /** Combined guard for UI forms: read-only if viewing historical period OR locked semester */
  isReadOnlyArchive: boolean;
  setViewingPeriodBySemesterId: (semesterId: string) => void;
  setViewingPeriodByYearAndSemester: (
    academicYearIdOrTahunAjaran: string,
    semester: AcademicSemesterType
  ) => void;
  resetToSystemActive: () => void;
  refreshPeriods: () => Promise<void>;
  findPeriodByYearIdOrLabel: (
    academicYearIdOrTahunAjaran?: string | null
  ) => AcademicYearPeriodItem | undefined;
  isSemesterLocked: (
    academicYearIdOrTahunAjaran?: string | null,
    semester?: string | null
  ) => boolean;
  isYearFullyLocked: (academicYearIdOrTahunAjaran?: string | null) => boolean;
  isYearSystemActive: (academicYearIdOrTahunAjaran?: string | null) => boolean;
}

const SESSION_VIEW_KEY = 'mandaapp:viewing-semester-id';

const AcademicPeriodContext = createContext<AcademicPeriodContextValue | undefined>(
  undefined
);

function buildDTOFromYearAndSemester(
  year: AcademicYearPeriodItem,
  sem: AcademicSemesterItem
): ActiveAcademicPeriodDTO {
  const normalizedSem: AcademicSemesterType =
    sem.semester === 'genap' ? 'genap' : 'ganjil';
  return {
    academicYearId: year.id,
    semesterId: sem.id,
    tahunAjaran: year.tahunAjaran,
    kodeTahun: year.kodeTahun,
    semester: normalizedSem,
    semesterLabel: normalizedSem === 'genap' ? 'Genap' : 'Ganjil',
    tanggalMulai: sem.tanggalMulai ?? year.tanggalMulai ?? null,
    tanggalSelesai: sem.tanggalSelesai ?? year.tanggalSelesai ?? null,
    isLocked: Boolean(sem.isLocked),
  };
}

export const AcademicPeriodProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { isAuthenticated, user } = useAuth();
  const [periods, setPeriods] = useState<AcademicYearPeriodItem[]>([]);
  const [systemActivePeriod, setSystemActivePeriod] =
    useState<ActiveAcademicPeriodDTO | null>(null);
  const [selectedSemesterId, setSelectedSemesterId] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem(SESSION_VIEW_KEY);
    } catch {
      return null;
    }
  });
  const [isLoading, setIsLoading] = useState<boolean>(false);

  const persistSelectedSemesterId = useCallback((semesterId: string | null) => {
    setSelectedSemesterId(semesterId);
    try {
      if (semesterId) {
        sessionStorage.setItem(SESSION_VIEW_KEY, semesterId);
      } else {
        sessionStorage.removeItem(SESSION_VIEW_KEY);
      }
    } catch {
      // Ignore storage access errors in private/restricted webviews
    }
  }, []);

  const refreshPeriods = useCallback(async () => {
    if (!isAuthenticated) return;
    setIsLoading(true);
    try {
      const res = await apiClient<AcademicPeriodsApiResponse>('/academic-periods');
      const items = Array.isArray(res?.items) ? res.items : [];
      const active = res?.activePeriod ?? null;
      setPeriods(items);
      setSystemActivePeriod(active);

      setSelectedSemesterId((prevId) => {
        if (!prevId) return active?.semesterId ?? null;
        // Verify persisted selection still exists in server period list
        const exists = items.some((y) =>
          (y.semesters || []).some((s) => s.id === prevId)
        );
        if (!exists) {
          try {
            sessionStorage.removeItem(SESSION_VIEW_KEY);
          } catch {
            // noop
          }
          return active?.semesterId ?? null;
        }
        return prevId;
      });
    } catch {
      // Silently preserve existing state if offline/unauthorized before route guard redirects
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated || !user) {
      setPeriods([]);
      setSystemActivePeriod(null);
      persistSelectedSemesterId(null);
      return;
    }
    refreshPeriods();
  }, [isAuthenticated, user?.id, refreshPeriods, persistSelectedSemesterId]);

  // Listen for custom global period refresh events (e.g. external modules activating a period)
  useEffect(() => {
    const onExternalRefresh = () => {
      refreshPeriods();
    };
    window.addEventListener('mandaapp:academic-period-updated', onExternalRefresh);
    return () => {
      window.removeEventListener('mandaapp:academic-period-updated', onExternalRefresh);
    };
  }, [refreshPeriods]);

  const viewingPeriod = useMemo<ActiveAcademicPeriodDTO | null>(() => {
    if (selectedSemesterId) {
      for (const yr of periods) {
        const found = (yr.semesters || []).find((s) => s.id === selectedSemesterId);
        if (found) {
          return buildDTOFromYearAndSemester(yr, found);
        }
      }
    }
    return systemActivePeriod;
  }, [periods, selectedSemesterId, systemActivePeriod]);

  const isArchiveView = useMemo(() => {
    if (!viewingPeriod || !systemActivePeriod) return false;
    if (viewingPeriod.semesterId && systemActivePeriod.semesterId) {
      return viewingPeriod.semesterId !== systemActivePeriod.semesterId;
    }
    return (
      viewingPeriod.tahunAjaran !== systemActivePeriod.tahunAjaran ||
      viewingPeriod.semester !== systemActivePeriod.semester
    );
  }, [viewingPeriod, systemActivePeriod]);

  const isViewingPeriodLocked = Boolean(viewingPeriod?.isLocked);
  const isReadOnlyArchive = isArchiveView || isViewingPeriodLocked;

  const setViewingPeriodBySemesterId = useCallback(
    (semesterId: string) => {
      if (!semesterId) return;
      if (systemActivePeriod?.semesterId === semesterId) {
        persistSelectedSemesterId(null);
        return;
      }
      persistSelectedSemesterId(semesterId);
    },
    [systemActivePeriod?.semesterId, persistSelectedSemesterId]
  );

  const findPeriodByYearIdOrLabel = useCallback(
    (academicYearIdOrTahunAjaran?: string | null) => {
      if (!academicYearIdOrTahunAjaran) return undefined;
      const needle = String(academicYearIdOrTahunAjaran).trim();
      return periods.find(
        (y) => y.id === needle || y.tahunAjaran.trim() === needle
      );
    },
    [periods]
  );

  const setViewingPeriodByYearAndSemester = useCallback(
    (
      academicYearIdOrTahunAjaran: string,
      semester: AcademicSemesterType
    ) => {
      const year = findPeriodByYearIdOrLabel(academicYearIdOrTahunAjaran);
      if (!year) return;
      const sem = (year.semesters || []).find(
        (s) => String(s.semester).toLowerCase() === semester.toLowerCase()
      );
      if (sem) {
        setViewingPeriodBySemesterId(sem.id);
      }
    },
    [findPeriodByYearIdOrLabel, setViewingPeriodBySemesterId]
  );

  const resetToSystemActive = useCallback(() => {
    persistSelectedSemesterId(null);
  }, [persistSelectedSemesterId]);

  const isSemesterLocked = useCallback(
    (
      academicYearIdOrTahunAjaran?: string | null,
      semester?: string | null
    ): boolean => {
      const year = findPeriodByYearIdOrLabel(academicYearIdOrTahunAjaran);
      if (!year) return false;
      const targetSem = (semester || '').toLowerCase();
      if (!targetSem) return false;
      const sem = (year.semesters || []).find(
        (s) => String(s.semester).toLowerCase() === targetSem
      );
      return Boolean(sem?.isLocked);
    },
    [findPeriodByYearIdOrLabel]
  );

  const isYearFullyLocked = useCallback(
    (academicYearIdOrTahunAjaran?: string | null): boolean => {
      const year = findPeriodByYearIdOrLabel(academicYearIdOrTahunAjaran);
      if (!year || !year.semesters || year.semesters.length === 0) return false;
      return year.semesters.every((s) => Boolean(s.isLocked));
    },
    [findPeriodByYearIdOrLabel]
  );

  const isYearSystemActive = useCallback(
    (academicYearIdOrTahunAjaran?: string | null): boolean => {
      if (!academicYearIdOrTahunAjaran || !systemActivePeriod) return true;
      const needle = String(academicYearIdOrTahunAjaran).trim();
      return (
        systemActivePeriod.academicYearId === needle ||
        systemActivePeriod.tahunAjaran.trim() === needle
      );
    },
    [systemActivePeriod]
  );

  const value = useMemo<AcademicPeriodContextValue>(
    () => ({
      periods,
      systemActivePeriod,
      viewingPeriod,
      isLoading,
      isArchiveView,
      isViewingPeriodLocked,
      isReadOnlyArchive,
      setViewingPeriodBySemesterId,
      setViewingPeriodByYearAndSemester,
      resetToSystemActive,
      refreshPeriods,
      findPeriodByYearIdOrLabel,
      isSemesterLocked,
      isYearFullyLocked,
      isYearSystemActive,
    }),
    [
      periods,
      systemActivePeriod,
      viewingPeriod,
      isLoading,
      isArchiveView,
      isViewingPeriodLocked,
      isReadOnlyArchive,
      setViewingPeriodBySemesterId,
      setViewingPeriodByYearAndSemester,
      resetToSystemActive,
      refreshPeriods,
      findPeriodByYearIdOrLabel,
      isSemesterLocked,
      isYearFullyLocked,
      isYearSystemActive,
    ]
  );

  return (
    <AcademicPeriodContext.Provider value={value}>
      {children}
    </AcademicPeriodContext.Provider>
  );
};

export function useAcademicPeriod(): AcademicPeriodContextValue {
  const ctx = useContext(AcademicPeriodContext);
  if (!ctx) {
    throw new Error('useAcademicPeriod must be used inside AcademicPeriodProvider');
  }
  return ctx;
}

/**
 * Pure RBAC helper: determines whether the user is allowed to click/switch
 * viewing academic periods across UI entry points (Topbar, Overview Hero Pill,
 * App Drawer, and Profile Modal). Non-authorized roles stay strictly read-only.
 */
export function canUserSwitchAcademicPeriod(params: {
  role?: string | null;
  allowedMenus?: string[];
  permissionsLoaded?: boolean;
}): boolean {
  const role = String(params.role || '').trim();
  if (!role || role === 'orang_tua' || role === 'student') {
    return false;
  }
  if (role === 'admin') {
    return true;
  }
  if (!params.permissionsLoaded) {
    return false;
  }
  return Array.isArray(params.allowedMenus) && params.allowedMenus.includes('academic-periods');
}
