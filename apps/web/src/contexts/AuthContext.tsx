import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { authClient } from '../lib/auth-client';
import { API_BASE_URL } from '../lib/api';
import { cacheCredentials, offlineLogin, clearCachedCredentials } from '../lib/offlineAuth';

import { invalidateApiCache } from '../lib/apiCache';

export type UserRole = string;

export interface RoleMeta {
  slug: string;
  name: string;
  color?: string;
  isAutoFromClass?: boolean;
  isExclusive?: boolean;
  exclusivityMode?: 'strict' | 'guru_wali_only' | 'none';
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  approvalStatus?: 'approved' | 'pending' | 'rejected';
  roleLabel?: string;
  roleColor?: string;
  switchableRoles?: RoleMeta[];
  tugasTambahan?: RoleMeta[];
  homeroomClassIds?: string[];
  homeroomClassNames?: string[];
  image?: string | null;
  banned?: boolean;
  banReason?: string | null;
  banExpires?: number | null;
  emailVerified: boolean;
}

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  loginParent: (nisn: string, password: string, rememberMe?: boolean) => Promise<void>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
  switchActiveRole: (roleSlug: string) => Promise<void>;
  isLoading: boolean;
  isStaffRole: boolean;
  isAdmin: boolean;
  needsRoleSelection: boolean;
}

function parseUser(raw: any): User {
  const safeRole = raw.role === 'student' || raw.role === 'user' ? '' : (raw.role || '');
  const approvalStatus = (raw.approvalStatus as User['approvalStatus']) || (safeRole ? 'approved' : 'pending');
  return {
    id: raw.id,
    name: raw.name,
    email: raw.email,
    role: safeRole,
    approvalStatus,
    roleLabel: raw.roleLabel,
    roleColor: raw.roleColor,
    switchableRoles: Array.isArray(raw.switchableRoles) ? raw.switchableRoles : undefined,
    tugasTambahan: Array.isArray(raw.tugasTambahan) ? raw.tugasTambahan : undefined,
    homeroomClassIds: Array.isArray(raw.homeroomClassIds) ? raw.homeroomClassIds : undefined,
    homeroomClassNames: Array.isArray(raw.homeroomClassNames) ? raw.homeroomClassNames : undefined,
    image: raw.image,
    banned: raw.banned || false,
    banReason: raw.banReason || null,
    emailVerified: raw.emailVerified,
  };
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

async function fetchLiveRoleContext(): Promise<{
  role: string;
  approvalStatus?: 'approved' | 'pending' | 'rejected';
  roleLabel: string;
  roleColor?: string;
  switchableRoles?: RoleMeta[];
  tugasTambahan?: RoleMeta[];
  homeroomClassIds?: string[];
  homeroomClassNames?: string[];
} | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/users/role-context`, {
      credentials: 'include',
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// PERSISTENT USER STORAGE
// Triple-backup strategy: localStorage + IndexedDB + persist request
// Mobile browsers (especially iOS Safari ITP) can silently delete
// localStorage after 7 days without visits. IndexedDB is more durable.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const IDB_NAME = 'simanda-auth';
const IDB_STORE = 'session';
const IDB_KEY = 'current_user';
const LS_KEY = 'mandualotim_user';

/** Write user to both localStorage AND IndexedDB */
async function persistUser(user: User): Promise<void> {
  // 1. localStorage (synchronous, fast)
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(user));
  } catch {}
  
  // 2. IndexedDB (async, more durable on mobile)
  try {
    const db = await openAuthDb();
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put({ key: IDB_KEY, user, updatedAt: Date.now() });
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (e) {
    console.warn('[Auth] IndexedDB write failed:', e);
  }
}

/** Clear user from both localStorage AND IndexedDB */
async function clearPersistedUser(): Promise<void> {
  try { localStorage.removeItem(LS_KEY); } catch {}
  try {
    const db = await openAuthDb();
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).delete(IDB_KEY);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {}
}

/** Read user from localStorage first (fast), then IndexedDB as fallback */
function readUserSync(): User | null {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return null;
}

async function readUserFromIdb(): Promise<User | null> {
  try {
    const db = await openAuthDb();
    const tx = db.transaction(IDB_STORE, 'readonly');
    const req = tx.objectStore(IDB_STORE).get(IDB_KEY);
    const result = await new Promise<any>((resolve, reject) => {
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    if (result?.user) return result.user as User;
  } catch (e) {
    console.warn('[Auth] IndexedDB read failed:', e);
  }
  return null;
}

/** Open auth-specific IndexedDB (separate from main app DB to avoid version conflicts) */
let authDbInstance: IDBDatabase | null = null;
function openAuthDb(): Promise<IDBDatabase> {
  if (authDbInstance) {
    try {
      // Quick health check
      authDbInstance.objectStoreNames;
      return Promise.resolve(authDbInstance);
    } catch {
      authDbInstance = null;
    }
  }
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => {
      authDbInstance = req.result;
      authDbInstance.onclose = () => { authDbInstance = null; };
      resolve(authDbInstance);
    };
    req.onerror = () => reject(req.error);
  });
}

/** Request persistent storage so browser doesn't evict our data */
async function requestPersistentStorage(): Promise<void> {
  try {
    if (navigator.storage?.persist) {
      const granted = await navigator.storage.persist();
      console.log('[Auth] Persistent storage:', granted ? 'granted ✓' : 'denied');
    }
  } catch {}
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(() => {
    // Optimistically load from localStorage (synchronous, fast)
    return readUserSync();
  });
  const [isLoading, setIsLoading] = useState(() => {
    // If localStorage has user, show UI immediately. But also need to check IDB.
    return !readUserSync();
  });
  const idbChecked = useRef(false);

  // On mount: check IndexedDB as fallback if localStorage was empty
  // Also request persistent storage to prevent data eviction
  useEffect(() => {
    const init = async () => {
      // Request persistent storage
      requestPersistentStorage();

      // If localStorage had no user, check IndexedDB
      if (!user && !idbChecked.current) {
        idbChecked.current = true;
        const idbUser = await readUserFromIdb();
        if (idbUser) {
          console.log('[Auth] Restored user from IndexedDB (localStorage was empty!)');
          setUser(idbUser);
          try { localStorage.setItem(LS_KEY, JSON.stringify(idbUser)); } catch {}
          setIsLoading(false);
          if (!navigator.onLine) return;
        }
      }

      // Background session check (non-blocking, never causes logout)
      if (navigator.onLine) {
        try {
          const { data, error } = await authClient.getSession();
          if (error) {
            console.log('[Auth] Session fetch error (non-fatal):', error);
          } else if (data?.user) {
            let parsedUser = parseUser(data.user);
            const liveCtx = await fetchLiveRoleContext();
            if (liveCtx) {
              parsedUser = {
                ...parsedUser,
                role: liveCtx.role !== undefined ? liveCtx.role : parsedUser.role,
                approvalStatus: liveCtx.approvalStatus || parsedUser.approvalStatus,
                roleLabel: liveCtx.roleLabel,
                roleColor: liveCtx.roleColor,
                switchableRoles: liveCtx.switchableRoles,
                tugasTambahan: liveCtx.tugasTambahan,
                homeroomClassIds: liveCtx.homeroomClassIds,
                homeroomClassNames: liveCtx.homeroomClassNames,
              };
            }
            setUser(parsedUser);
            persistUser(parsedUser); // Dual-write
          } else {
            // Server says no session — DON'T clear anything!
            // On mobile PWA, cookies get purged but our local storage persists.
            console.log('[Auth] Server returned no session — keeping local user state');
          }
        } catch (e) {
          console.log('[Auth] Session fetch exception (non-fatal):', e);
        }
      } else {
        console.log('[Auth] Offline — skipping session fetch, using cached user');
      }

      setIsLoading(false);
    };

    init();
  }, []);

  // Silent session refresh every 14 minutes
  useEffect(() => {
    const interval = setInterval(async () => {
      if (!navigator.onLine) return;
      try {
        const { data } = await authClient.getSession();
        if (data?.user) {
          let parsedUser = parseUser(data.user);
          const liveCtx = await fetchLiveRoleContext();
          if (liveCtx) {
            parsedUser = {
              ...parsedUser,
              role: liveCtx.role !== undefined ? liveCtx.role : parsedUser.role,
              approvalStatus: liveCtx.approvalStatus || parsedUser.approvalStatus,
              roleLabel: liveCtx.roleLabel,
              roleColor: liveCtx.roleColor,
              switchableRoles: liveCtx.switchableRoles,
              tugasTambahan: liveCtx.tugasTambahan,
              homeroomClassIds: liveCtx.homeroomClassIds,
              homeroomClassNames: liveCtx.homeroomClassNames,
            };
          }
          setUser(parsedUser);
          persistUser(parsedUser);
        }
        // If no session, DON'T clear — same as mount logic
      } catch {}
    }, 14 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    setIsLoading(true);
    console.log('[Auth] Login attempt for:', email, 'online:', navigator.onLine);

    // ━━ FAST PATH: If clearly offline, skip network ━━
    if (!navigator.onLine) {
      try {
        const result = await offlineLogin(email, password);
        console.log('[Auth] Offline login result:', result);
        if (result.success) {
          setUser(result.user);
          persistUser(result.user);
          return;
        }
        throw new Error(`OFFLINE_${result.reason.toUpperCase()}`);
      } finally {
        setIsLoading(false);
      }
    }

    // ━━ ONLINE PATH: Try server, fall back to offline ━━
    try {
      // Race login against 8-second timeout
      const loginPromise = authClient.signIn.email({ email, password });
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('TIMEOUT')), 8000)
      );

      let data: any, error: any;
      try {
        const result = await Promise.race([loginPromise, timeoutPromise]);
        data = result?.data;
        error = result?.error;
      } catch (raceError: any) {
        // Timeout or network error → try offline
        console.log('[Auth] Online login failed:', raceError.message);
        const offResult = await offlineLogin(email, password);
        if (offResult.success) {
          setUser(offResult.user);
          persistUser(offResult.user);
          return;
        }
        throw new Error(`OFFLINE_${offResult.reason.toUpperCase()}`);
      }

      if (error) {
        const errMsg = (error.message || error.statusText || '').toLowerCase();
        const isNetErr = errMsg.includes('fetch') || errMsg.includes('network') || errMsg.includes('abort');
        if (isNetErr) {
          const offResult = await offlineLogin(email, password);
          if (offResult.success) {
            setUser(offResult.user);
            persistUser(offResult.user);
            return;
          }
          throw new Error(`OFFLINE_${offResult.reason.toUpperCase()}`);
        }
        throw new Error(error.message || 'Login gagal');
      }

      if (data?.user) {
        let parsedUser = parseUser(data.user);
        const liveCtx = await fetchLiveRoleContext();
        if (liveCtx) {
          parsedUser = {
            ...parsedUser,
            role: liveCtx.role !== undefined ? liveCtx.role : parsedUser.role,
            approvalStatus: liveCtx.approvalStatus || parsedUser.approvalStatus,
            roleLabel: liveCtx.roleLabel,
            roleColor: liveCtx.roleColor,
            switchableRoles: liveCtx.switchableRoles,
            tugasTambahan: liveCtx.tugasTambahan,
            homeroomClassIds: liveCtx.homeroomClassIds,
            homeroomClassNames: liveCtx.homeroomClassNames,
          };
        }
        setUser(parsedUser);
        persistUser(parsedUser); // Dual-write to localStorage + IndexedDB
        
        // Cache credentials for offline login ONLY when account is approved
        if (parsedUser.approvalStatus === 'approved' && parsedUser.role) {
          try {
            await cacheCredentials(email, password, parsedUser);
            const verifyKey = 'simanda_offline_cred_' + email.toLowerCase().trim().replace(/[^a-z0-9@._-]/g, '');
            const stored = localStorage.getItem(verifyKey);
            console.log('[Auth] Credential cache verified:', !!stored, 'key:', verifyKey);
          } catch (cacheErr) {
            console.error('[Auth] FAILED to cache credentials:', cacheErr);
          }
        }
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  const loginParent = useCallback(async (nisn: string, password: string, rememberMe = true) => {
    const trimmedNisn = nisn.trim();
    setIsLoading(true);

    if (!navigator.onLine) {
      try {
        const result = await offlineLogin(trimmedNisn, password);
        if (result.success) {
          setUser(result.user);
          persistUser(result.user);
          return;
        }
        throw new Error(`OFFLINE_${result.reason.toUpperCase()}`);
      } finally {
        setIsLoading(false);
      }
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    try {
      let response: Response;
      try {
        response = await fetch(`${API_BASE_URL}/parent-portal/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ nisn: trimmedNisn, password, rememberMe }),
          signal: controller.signal,
        });
      } catch (networkErr: any) {
        const offResult = await offlineLogin(trimmedNisn, password);
        if (offResult.success) {
          setUser(offResult.user);
          persistUser(offResult.user);
          return;
        }
        throw new Error(`OFFLINE_${offResult.reason.toUpperCase()}`);
      } finally {
        clearTimeout(timeoutId);
      }

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload?.error || payload?.message || 'NISN atau password salah.');
      }

      if (payload?.user) {
        const parsedUser = parseUser(payload.user);
        setUser(parsedUser);
        await persistUser(parsedUser);
        if (rememberMe) {
          try {
            await cacheCredentials(trimmedNisn, password, parsedUser);
          } catch {}
        }
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await authClient.signOut();
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      setUser(null);
      clearPersistedUser(); // Clear both localStorage + IndexedDB
      // NOTE: Do NOT clear offline credentials here!
      // They must persist across logouts so the user can log back in offline.
      // clearCachedCredentials() is only for "forget this device" scenarios.
    }
  }, []);

  const refreshSession = useCallback(async () => {
    try {
      const [{ data }, liveCtx] = await Promise.all([
        authClient.getSession(),
        fetchLiveRoleContext(),
      ]);
      if (data?.user) {
        let parsedUser = parseUser(data.user);
        if (liveCtx) {
          parsedUser = {
            ...parsedUser,
            role: liveCtx.role !== undefined ? liveCtx.role : parsedUser.role,
            approvalStatus: liveCtx.approvalStatus || parsedUser.approvalStatus,
            roleLabel: liveCtx.roleLabel,
            roleColor: liveCtx.roleColor,
            switchableRoles: liveCtx.switchableRoles,
            tugasTambahan: liveCtx.tugasTambahan,
            homeroomClassIds: liveCtx.homeroomClassIds,
            homeroomClassNames: liveCtx.homeroomClassNames,
          };
        }
        setUser(parsedUser);
        persistUser(parsedUser);
      } else if (liveCtx) {
        setUser((prev) => {
          if (!prev) return prev;
          const updated: User = {
            ...prev,
            role: liveCtx.role !== undefined ? liveCtx.role : prev.role,
            approvalStatus: liveCtx.approvalStatus || prev.approvalStatus,
            roleLabel: liveCtx.roleLabel,
            roleColor: liveCtx.roleColor,
            switchableRoles: liveCtx.switchableRoles,
            tugasTambahan: liveCtx.tugasTambahan,
            homeroomClassIds: liveCtx.homeroomClassIds,
            homeroomClassNames: liveCtx.homeroomClassNames,
          };
          persistUser(updated);
          return updated;
        });
      } else {
        // Server returned no session — DON'T clear user (mobile PWA cookie loss)
        console.log('[Auth] refreshSession: server returned no session, keeping cached user');
      }
    } catch (error) {
      console.error('[Auth] refreshSession error (non-fatal):', error);
    }
  }, []);

  // Re-sync live role metadata whenever admin modifies master roles or employee tugas tambahan
  useEffect(() => {
    const onRolesUpdated = () => {
      if (navigator.onLine) {
        refreshSession();
      }
    };
    window.addEventListener('mandaapp:roles-updated', onRolesUpdated);
    return () => window.removeEventListener('mandaapp:roles-updated', onRolesUpdated);
  }, [refreshSession]);

  const switchActiveRole = useCallback(async (roleSlug: string) => {
    const res = await fetch(`${API_BASE_URL}/users/switch-role`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: roleSlug }),
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(payload?.error || 'Gagal mengganti role aktif');
    }
    setUser((prev) => {
      if (!prev) return prev;
      const updated: User = {
        ...prev,
        role: payload.role,
        roleLabel: payload.roleLabel,
        roleColor: payload.roleColor,
        switchableRoles: payload.switchableRoles,
        tugasTambahan: payload.tugasTambahan,
        homeroomClassIds: payload.homeroomClassIds,
        homeroomClassNames: payload.homeroomClassNames,
      };
      persistUser(updated);
      return updated;
    });
    await invalidateApiCache(/\/users\/(my-permissions|role-context)/).catch(() => {});
    window.dispatchEvent(new CustomEvent('mandaapp:permissions-updated'));
  }, []);

  const isAdmin = user?.role === 'admin' && user?.approvalStatus !== 'pending' && user?.approvalStatus !== 'rejected';
  const isStaffRole = Boolean(
    user?.role &&
    user.role !== 'orang_tua' &&
    (user.approvalStatus ? user.approvalStatus === 'approved' : true)
  );
  // Unapproved or unassigned staff users must complete registration & await approval
  const needsRoleSelection = Boolean(
    user &&
    user.role !== 'orang_tua' &&
    (!user.role || user.approvalStatus !== 'approved')
  );

  return (
    <AuthContext.Provider value={{ 
      user, 
      isAuthenticated: !!user, 
      login, 
      loginParent,
      logout, 
      refreshSession,
      switchActiveRole,
      isLoading,
      isStaffRole,
      isAdmin,
      needsRoleSelection,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
