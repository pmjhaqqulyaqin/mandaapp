import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiClient } from '../../lib/api';

export interface GwAccessState {
  userId: string;
  userRole: string;
  employeeId: string | null;
  employeeName: string | null;
  isAdmin: boolean;
  isOperator: boolean;
  isKamad: boolean;
  isWakamad: boolean;
  isGuruBk: boolean;
  isGuruWali: boolean;
  canManagePenugasan: boolean;
  canManageMasterKatalog: boolean;
  canViewAllAggregates: boolean;
  assignedStudentIds: string[];
}

export interface GwConstants {
  jalurPascaLulus: string[];
  bidangJurusan: string[];
  pdpKategori: Array<{ key: string; label: string }>;
  monitoringAspek: Array<{ key: string; label: string }>;
  monitoringRating: string[];
  subjects: Array<{ id: string; kode: string; nama: string }>;
}

interface ContextValue {
  access: GwAccessState | null;
  constants: GwConstants | null;
  loading: boolean;
  refreshAccess: () => Promise<void>;
}

const GuruWaliContext = createContext<ContextValue>({
  access: null,
  constants: null,
  loading: true,
  refreshAccess: async () => {},
});

export function todayWita(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Makassar',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export const GuruWaliProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [access, setAccess] = useState<GwAccessState | null>(null);
  const [constants, setConstants] = useState<GwConstants | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshAccess = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient<{ access: GwAccessState; constants: GwConstants }>('/guru-wali/access');
      setAccess(res.access);
      setConstants(res.constants);
    } catch {
      // ignore initial error; page handles fallback
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAccess();
  }, [refreshAccess]);

  return (
    <GuruWaliContext.Provider value={{ access, constants, loading, refreshAccess }}>
      {children}
    </GuruWaliContext.Provider>
  );
};

export function useGuruWali() {
  return useContext(GuruWaliContext);
}
