import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import { ThemeToggle } from '@mandaapp/ui';
import { useAuth } from '../contexts/AuthContext';
import { useAcademicPeriod, canUserSwitchAcademicPeriod } from '../contexts/AcademicPeriodContext';
import { apiClient, ApiError, API_BASE_URL } from '../lib/api';
import {
  clearPendingRedirect,
  formatLocationPath,
  savePendingRedirect,
  showNavigationNotice,
} from '../lib/pendingRedirect';
import { useNetworkStatus } from '../hooks/useNetworkStatus';
import { getUnsyncedLkhCount } from '../lib/lkhOfflineDb';
import { useSiteSettings } from '../hooks/api/useSettings';
import { NetworkStatusBanner } from '../components/NetworkStatusBanner';
import { ActionSheet, type ActionSheetItem } from '../components/mobile/ActionSheet';
import {
  ALL_MENU_ITEMS,
  ROUTE_TO_MENU_KEY,
  SIDEBAR_CATEGORIES,
  MENU_CATEGORY_MAP,
  SUB_APP_CONFIGS,
  MOBILE_MENU_SECTIONS,
  ROLE_BOTTOM_BAR_KEYS,
  BOTTOM_NAV_3D_STYLES,
  getMenuTactileTileProps,
  getVisibleSubItems,
  type MenuItemConfig,
  type DashboardOutletContext,
} from './menuConfig';
import {
  Home,
  Newspaper,
  Calendar,
  CalendarDays,
  CreditCard,
  Image as ImageIcon,
  MessageSquare,
  FileText,
  ListTree,
  Settings as SettingsIcon,
  Users,
  UserSquare2,
  Hash,
  ChevronDown,
  User as UserIcon,
  LogOut,
  ClipboardCheck,
  QrCode,
  GraduationCap,
  Star,
  LayoutGrid,
  BookOpen,
  NotebookPen,
  ClipboardList,
  Wifi,
  WifiOff,
  Loader2,
  CloudOff,
  Database,
  ArrowLeftRight,
  Shield,
  PanelLeftClose,
  PanelLeft,
  ChevronRight,
  Eye,
  Pencil,
  Printer,
  ArrowLeft,
  History,
  Palette,
  DoorOpen,
  ListChecks,
  FileSpreadsheet,
  MapPin,
  Link,
  Globe,
  Wrench,
  Monitor,
  ScrollText,
  Lock,
  ArrowDownToLine,
  ArrowUpFromLine,
  RefreshCw,
  BarChart3,
  Trophy,
  LayoutDashboard,
  Megaphone,
  Download,
  Plug,
  Search,
  X,
  MoreVertical,
  Check,
  Repeat,
  CalendarRange,
  Archive,
  RotateCcw,
} from 'lucide-react';
import { toast } from 'sonner';
import { ProfileModal } from '../components/modals/ProfileModal';
import { getRoleBadgeClass } from '../hooks/api/useUsers';
import { ExternalAttendanceRealtimeNotifier } from '../components/ExternalAttendanceRealtimeNotifier';
import { ExternalAttendanceReminderModal } from '../components/ExternalAttendanceReminderModal';
import { resolveDashboardMenuKeyFromPath } from '../lib/quickActionLayout';
import { fetchAndSyncMenuUsage, trackMenuUsage } from '../lib/menuUsage';
import {
  getPresensiSecurityPlugin,
  isNativeAndroidAttendanceSupported,
} from '../lib/nativePresensiSecurity';
import { extAttendanceApi } from '../pages/presensi-kegiatan/api';

// ── Standalone Network Status Icon ──
const NetworkStatusIcon = () => {
  const { isOnline, pendingCount, isSyncing } = useNetworkStatus();

  if (isSyncing) {
    return (
      <div className="relative" title={`Menyinkronkan ${pendingCount} data...`}>
        <Loader2 size={16} className="text-blue-500 animate-spin" />
      </div>
    );
  }

  if (!isOnline) {
    return (
      <div className="relative" title={`Offline — ${pendingCount} data menunggu sync`}>
        <WifiOff size={16} className="text-orange-500" />
        {pendingCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 bg-orange-500 text-white text-[8px] font-bold rounded-full flex items-center justify-center animate-pulse">
            {pendingCount > 9 ? '9+' : pendingCount}
          </span>
        )}
      </div>
    );
  }

  if (pendingCount > 0) {
    return (
      <div className="relative" title={`Online — ${pendingCount} data menunggu sync`}>
        <CloudOff size={16} className="text-amber-500" />
        <span className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 bg-amber-500 text-white text-[8px] font-bold rounded-full flex items-center justify-center">
          {pendingCount > 9 ? '9+' : pendingCount}
        </span>
      </div>
    );
  }

  return null;
};

const SERVER_BASE = API_BASE_URL.replace(/\/api$/, '');

export const DashboardLayout = () => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isProfileDropdownOpen, setIsProfileDropdownOpen] = useState(false);
  const [isRoleSwitcherOpen, setIsRoleSwitcherOpen] = useState(false);
  const [isPeriodSwitcherOpen, setIsPeriodSwitcherOpen] = useState(false);
  const [switchingRole, setSwitchingRole] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [profileInitialView, setProfileInitialView] = useState<'main' | 'link-nip'>('main');
  const [activeBottomSheet, setActiveBottomSheet] = useState<'menu' | null>(null);
  const [menuSearchQuery, setMenuSearchQuery] = useState('');
  const [openCollapsedPopover, setOpenCollapsedPopover] = useState<string | null>(null);
  const [expandedPopoverSubMenu, setExpandedPopoverSubMenu] = useState<string | null>(null);
  const [subMenuSheetItem, setSubMenuSheetItem] = useState<MenuItemConfig | null>(null);
  const isSubSheetOpenRef = useRef(false);
  isSubSheetOpenRef.current = Boolean(subMenuSheetItem);
  const mainContentRef = useRef<HTMLDivElement>(null);
  
  const { user, logout, switchActiveRole } = useAuth();
  const {
    periods,
    systemActivePeriod,
    viewingPeriod,
    isArchiveView,
    isViewingPeriodLocked,
    setViewingPeriodBySemesterId,
    resetToSystemActive,
  } = useAcademicPeriod();
  const navigate = useNavigate();
  const location = useLocation();
  const { get } = useSiteSettings();
  // Start empty until permissions settle so unauthorized menus never flash
  const [allowedMenus, setAllowedMenus] = useState<string[]>([]);
  const [permissionsLoaded, setPermissionsLoaded] = useState(false);
  const [hasUserOverride, setHasUserOverride] = useState(false);
  const [hasPenilaianTests, setHasPenilaianTests] = useState<boolean | null>(null);

  // Sidebar collapse state (persisted in localStorage)
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
    try { return localStorage.getItem('sidebar-collapsed') === 'true'; } catch { return false; }
  });
  // Expanded sidebar groups (persisted in localStorage)
  const [expandedGroups, setExpandedGroups] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('sidebar-expanded-groups');
      return saved ? JSON.parse(saved) : ['app-master'];
    } catch { return ['app-master']; }
  });

  // Expanded sub-menu items (for items with subItems like Pengaturan Sistem)
  const [expandedSubMenu, setExpandedSubMenu] = useState<string | null>(() => {
    // Auto-expand if currently on a sub-item page
    if (location.pathname.startsWith('/dashboard/academic-periods')) return 'academic-periods';
    if (location.pathname.startsWith('/dashboard/settings')) return 'settings';
    if (location.pathname.startsWith('/dashboard/users')) return 'users';
    if (location.pathname.startsWith('/dashboard/mutasi')) return 'mutasi';
    if (location.pathname.startsWith('/dashboard/ppdb')) return 'ppdb';
    if (location.pathname.startsWith('/dashboard/alumni')) return 'alumni';
    if (location.pathname.startsWith('/dashboard/kbm')) return 'kbm';
    if (location.pathname.startsWith('/dashboard/nis')) return 'nis';
    if (location.pathname.startsWith('/dashboard/ijazah')) return 'ijazah';
    if (location.pathname.startsWith('/dashboard/rapor')) return 'rapor';
    if (location.pathname.startsWith('/dashboard/guru-wali')) return 'guru-wali';
    return null;
  });

  // Close dropdown and collapsed sidebar popover when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Element;
      if (!target.closest('#profile-dropdown-container')) {
        setIsProfileDropdownOpen(false);
      }
      if (!target.closest('#role-switcher-container')) {
        setIsRoleSwitcherOpen(false);
      }
      if (!target.closest('#period-switcher-container') && !target.closest('#mobile-period-switcher-sheet')) {
        setIsPeriodSwitcherOpen(false);
      }
      if (!target.closest('[data-collapsed-popover]')) {
        setOpenCollapsedPopover(null);
        setExpandedPopoverSubMenu(null);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenCollapsedPopover(null);
        setExpandedPopoverSubMenu(null);
        setIsPeriodSwitcherOpen(false);
        if (!isSubSheetOpenRef.current) {
          setActiveBottomSheet(null);
        }
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  // Focus trap for profile dropdown
  const dropdownRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!isProfileDropdownOpen || !dropdownRef.current) return;
    const focusableEls = dropdownRef.current.querySelectorAll<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    const firstEl = focusableEls[0];
    const lastEl = focusableEls[focusableEls.length - 1];
    firstEl?.focus();
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setIsProfileDropdownOpen(false); return; }
      if (e.key === 'Tab') {
        if (e.shiftKey && document.activeElement === firstEl) {
          e.preventDefault(); lastEl?.focus();
        } else if (!e.shiftKey && document.activeElement === lastEl) {
          e.preventDefault(); firstEl?.focus();
        }
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isProfileDropdownOpen]);

  const roleLabel = user?.roleLabel || (
    user?.role === 'admin' ? 'Admin Sistem'
      : user?.role === 'kepala_madrasah' ? 'Kepala Madrasah'
      : user?.role === 'wakil_kepala' ? 'Wakil Kepala'
      : user?.role === 'kepala_unit' ? 'Kepala Unit'
      : user?.role === 'wali_kelas' ? 'Wali Kelas'
      : user?.role === 'pembina_ekstra' ? 'Pembina Ekstra'
      : user?.role === 'kepala_tu' ? 'Kepala TU'
      : user?.role === 'pegawai_tu' ? 'Pegawai TU'
      : user?.role === 'operator' ? 'Operator'
      : user?.role === 'guru_bk' ? 'Guru BK'
      : user?.role === 'guru_wali' ? 'Guru Wali'
      : user?.role === 'guru' ? 'Guru'
      : user?.role === 'orang_tua' ? 'Orang Tua / Wali'
      : 'Pengguna'
  );

  const switchableRoles = user?.switchableRoles || [];
  const canSwitchRole = switchableRoles.length > 1 && user?.role !== 'admin';

  const handleSwitchRole = async (targetSlug: string, targetName: string) => {
    if (switchingRole || targetSlug === user?.role) {
      setIsRoleSwitcherOpen(false);
      setIsProfileDropdownOpen(false);
      return;
    }
    setSwitchingRole(true);
    try {
      await switchActiveRole(targetSlug);
      setIsRoleSwitcherOpen(false);
      setIsProfileDropdownOpen(false);
      toast.success(`Role aktif beralih ke ${targetName}`);
    } catch (err: any) {
      toast.error(err?.message || 'Gagal mengganti role aktif');
    } finally {
      setSwitchingRole(false);
    }
  };

  // Resolve logo URL from system settings
  const logoRaw = get('logo_url');
  const logoUrl = logoRaw ? (logoRaw.startsWith('/') ? `${SERVER_BASE}${logoRaw}` : logoRaw) : undefined;
  const schoolName = get('school_name');
  const schoolNpsn = get('npsn');

  const lastPermSyncRef = useRef<number>(0);

  const loadMyPermissions = useCallback(() => {
    if (!user) return;
    lastPermSyncRef.current = Date.now();
    apiClient<{ allowedMenus: string[]; hasUserOverride?: boolean; role?: string }>('/users/my-permissions')
      .then((result) => {
        const nextMenus = Array.isArray(result.allowedMenus) ? result.allowedMenus : [];
        setAllowedMenus(nextMenus);
        setHasUserOverride(Boolean(result.hasUserOverride));
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401 && navigator.onLine) {
          savePendingRedirect(formatLocationPath(location));
          showNavigationNotice(
            'warning',
            'Sesi login Anda telah berakhir. Silakan login kembali untuk melanjutkan.',
            'session-expired-notice'
          );
          logout().finally(() => {
            navigate('/login', { replace: true });
          });
          return;
        }
        console.error('Failed to fetch permissions:', err);
        // Safe minimal fallback — never expose restricted admin menus on network/transient error
        setAllowedMenus((prev) => (prev.length > 0 ? prev : ['overview']));
      })
      .finally(() => setPermissionsLoaded(true));
  }, [user?.id, user?.role, location, logout, navigate]);

  // Fetch user menu permissions + penilaian tests in PARALLEL, and refresh on permission updates / tab return
  useEffect(() => {
    if (!user) return;
    setPermissionsLoaded(false);
    loadMyPermissions();

    const refreshPengujiTests = () => {
      if (user.role === 'admin') {
        setHasPenilaianTests(true);
      } else {
        apiClient<any[]>('/ppdb/penguji/tes')
          .then((res) => setHasPenilaianTests(Boolean(res && res.length > 0)))
          .catch(() => setHasPenilaianTests(false));
      }
    };

    refreshPengujiTests();

    const handlePermissionsUpdated = () => {
      loadMyPermissions();
      refreshPengujiTests();
    };
    const handleFocusOrVisible = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      if (Date.now() - lastPermSyncRef.current < 8000) return;
      loadMyPermissions();
    };
    window.addEventListener('mandaapp:permissions-updated', handlePermissionsUpdated);
    window.addEventListener('focus', handleFocusOrVisible);
    document.addEventListener('visibilitychange', handleFocusOrVisible);
    return () => {
      window.removeEventListener('mandaapp:permissions-updated', handlePermissionsUpdated);
      window.removeEventListener('focus', handleFocusOrVisible);
      document.removeEventListener('visibilitychange', handleFocusOrVisible);
    };
  }, [user?.id, user?.role, loadMyPermissions]);

  const isStudentOrParent = user?.role === 'orang_tua';

  // Sinkronisasi token FCM perangkat Android untuk seluruh guru & pegawai (bukan hanya pimpinan)
  // agar pengingat presensi kegiatan eksternal terkirim meski aplikasi sedang ditutup.
  useEffect(() => {
    if (!user?.id || isStudentOrParent || !isNativeAndroidAttendanceSupported()) return;
    let active = true;
    (async () => {
      try {
        const plugin = getPresensiSecurityPlugin();
        const [fcm, keyInfo] = await Promise.all([
          plugin.getFcmToken().catch(() => ({ available: false, token: null })),
          plugin.getDeviceKeyInfo().catch(() => null),
        ]);
        if (active && fcm.available && fcm.token) {
          await extAttendanceApi.registerFcmToken(
            fcm.token,
            keyInfo?.deviceMeta?.model || undefined
          );
        }
      } catch {
        // Non-blocking: Firebase optional atau izin notifikasi ditolak user
      }
    })();
    return () => {
      active = false;
    };
  }, [user?.id, user?.role, isStudentOrParent]);

  // Single source of truth for effective allowed menus
  // Non-parent staff roles always retain access to core BottomNav tabs (overview, jurnal, lkh-generator, attendance)
  const finalAllowedMenusForRender = useMemo(() => {
    const effective = [...allowedMenus];
    if (!isStudentOrParent && user) {
      for (const coreKey of ['overview', 'jurnal', 'lkh-generator', 'attendance']) {
        if (!effective.includes(coreKey)) {
          effective.push(coreKey);
        }
      }
    }
    if (!hasUserOverride && user?.role !== 'admin' && hasPenilaianTests !== true) {
      const idx = effective.indexOf('penilaian-pmb');
      if (idx > -1) effective.splice(idx, 1);
    }
    return effective;
  }, [allowedMenus, hasUserOverride, user, isStudentOrParent, hasPenilaianTests]);

  const allVisibleMenuItems = useMemo(
    () => ALL_MENU_ITEMS.filter((item) => finalAllowedMenusForRender.includes(item.key)),
    [finalAllowedMenusForRender]
  );

  const canSwitchPeriod = useMemo(
    () =>
      canUserSwitchAcademicPeriod({
        role: user?.role,
        allowedMenus: finalAllowedMenusForRender,
        permissionsLoaded,
      }),
    [user?.role, finalAllowedMenusForRender, permissionsLoaded]
  );

  useEffect(() => {
    if (permissionsLoaded && !canSwitchPeriod) {
      setIsPeriodSwitcherOpen(false);
      if (isArchiveView) {
        resetToSystemActive();
      }
    }
  }, [permissionsLoaded, canSwitchPeriod, isArchiveView, resetToSystemActive]);

  useEffect(() => {
    const closeOnOverlayEvent = () => setIsPeriodSwitcherOpen(false);
    window.addEventListener('mandaapp:close-mobile-overlays', closeOnOverlayEvent);
    return () => window.removeEventListener('mandaapp:close-mobile-overlays', closeOnOverlayEvent);
  }, []);

  useEffect(() => {
    const openProfileListener = (evt: Event) => {
      const targetView = (evt as CustomEvent<{ view?: 'main' | 'link-nip' }>)?.detail?.view;
      setActiveBottomSheet(null);
      setSubMenuSheetItem(null);
      setIsPeriodSwitcherOpen(false);
      setProfileInitialView(targetView === 'link-nip' ? 'link-nip' : 'main');
      setIsProfileModalOpen(true);
    };
    window.addEventListener('mandaapp:open-profile-modal', openProfileListener);
    return () => window.removeEventListener('mandaapp:open-profile-modal', openProfileListener);
  }, []);

  // Navigation from native notifications / App Links is handled globally in App.tsx NativeBackHandler

  const openPeriodSwitcher = useCallback(() => {
    if (!canSwitchPeriod) return;
    setActiveBottomSheet(null);
    setSubMenuSheetItem(null);
    setIsProfileModalOpen(false);
    setIsPeriodSwitcherOpen(true);
  }, [canSwitchPeriod]);

  const outletContext = useMemo<DashboardOutletContext>(
    () => ({
      allowedMenuKeys: finalAllowedMenusForRender,
      visibleMenuItems: allVisibleMenuItems,
      permissionsLoaded,
      canSwitchPeriod,
      isPeriodSwitcherOpen,
      openPeriodSwitcher,
    }),
    [finalAllowedMenusForRender, allVisibleMenuItems, permissionsLoaded, canSwitchPeriod, isPeriodSwitcherOpen, openPeriodSwitcher]
  );

  // Reset scroll position when navigating between routes
  useEffect(() => {
    if (mainContentRef.current) mainContentRef.current.scrollTop = 0;
  }, [location.pathname]);

  // Sinkronisasi & pelacakan kunjungan menu agar menu pintas menampilkan menu tersering user
  const lastTrackedMenuRef = useRef<string>('');

  useEffect(() => {
    if (!user?.id) return;
    fetchAndSyncMenuUsage(user.id).catch(() => {});
  }, [user?.id]);

  useEffect(() => {
    if (!permissionsLoaded || !user?.id) return;
    const menuKey = resolveDashboardMenuKeyFromPath(location.pathname, ROUTE_TO_MENU_KEY);
    if (!menuKey || menuKey === 'overview') {
      lastTrackedMenuRef.current = `${user.id}:overview`;
      return;
    }
    if (!finalAllowedMenusForRender.includes(menuKey)) return;
    const signature = `${user.id}:${menuKey}`;
    if (lastTrackedMenuRef.current === signature) return;
    lastTrackedMenuRef.current = signature;
    trackMenuUsage(user.id, menuKey);
  }, [permissionsLoaded, user?.id, location.pathname, finalAllowedMenusForRender]);

  // Tandai halaman ber-BottomNav agar modal/sheet mobile mengambang di antara Header & BottomNav
  useEffect(() => {
    document.body.classList.add('mp-has-bottomnav');
    return () => {
      document.body.classList.remove('mp-has-bottomnav');
    };
  }, []);

  const handleMainScroll = useCallback((_e: React.UIEvent<HTMLDivElement>) => {
    // Bottom navigation stays persistently visible (no autohide on scroll across any menu)
  }, []);

  const routeAccess = useMemo(() => {
    const cleanSubPath = location.pathname.split('?')[0].replace(/^\/dashboard\/?/, '');
    const isOverviewRoute = cleanSubPath === '' || cleanSubPath === 'index';
    const fallbackHref = finalAllowedMenusForRender.includes('overview')
      ? '/dashboard'
      : allVisibleMenuItems[0]?.href;

    if (!user || !permissionsLoaded) {
      return { settled: false, allowed: isOverviewRoute, fallbackHref };
    }

    const waitingForTests = !hasUserOverride && hasPenilaianTests === null && user.role !== 'admin';

    if (location.pathname.startsWith('/dashboard/settings')) {
      const canAccessSettings = location.pathname === '/dashboard/settings'
        ? finalAllowedMenusForRender.includes('settings') || finalAllowedMenusForRender.includes('identity')
        : finalAllowedMenusForRender.includes('settings');
      return { settled: !waitingForTests, allowed: canAccessSettings, fallbackHref };
    }

    const menuKey = resolveDashboardMenuKeyFromPath(location.pathname, ROUTE_TO_MENU_KEY);
    const allowed = !menuKey || finalAllowedMenusForRender.includes(menuKey);
    return { settled: !waitingForTests, allowed, fallbackHref };
  }, [
    location.pathname,
    user,
    permissionsLoaded,
    hasUserOverride,
    hasPenilaianTests,
    finalAllowedMenusForRender,
    allVisibleMenuItems,
  ]);

  // Route protection: redirect immediately once permissions settle with explicit denial toast
  useEffect(() => {
    if (!routeAccess.settled) return;
    if (!routeAccess.allowed) {
      showNavigationNotice(
        'error',
        'Anda tidak memiliki hak akses untuk membuka menu ini.',
        'menu-access-denied'
      );
      const target = routeAccess.fallbackHref || '/dashboard';
      if (target !== location.pathname) {
        navigate(target, { replace: true });
      }
    }
  }, [routeAccess, location.pathname, navigate]);

  const handleLogout = async (e: React.MouseEvent) => {
    e.preventDefault();
    if (user?.id) {
      try {
        const unsyncedCount = await getUnsyncedLkhCount(user.id);
        if (unsyncedCount > 0) {
          const proceed = window.confirm(
            `Masih ada ${unsyncedCount} perubahan LKH di perangkat yang belum disinkronkan ke server.\n\nData lokal tetap disimpan aman untuk akun Anda dan tidak dihapus. Tetap keluar?`
          );
          if (!proceed) return;
        }
      } catch {
        // Ignore IndexedDB unavailability during logout
      }
    }
    clearPendingRedirect();
    logout();
    navigate('/login');
  };

  // Sidebar collapse toggle
  const toggleSidebarCollapse = () => {
    setIsSidebarCollapsed(prev => {
      const next = !prev;
      try { localStorage.setItem('sidebar-collapsed', String(next)); } catch {}
      return next;
    });
  };

  // Sidebar group expand/collapse toggle
  const toggleGroup = (groupKey: string) => {
    setExpandedGroups(prev => {
      const next = prev.includes(groupKey) ? prev.filter(k => k !== groupKey) : [...prev, groupKey];
      try { localStorage.setItem('sidebar-expanded-groups', JSON.stringify(next)); } catch {}
      return next;
    });
  };

  // Auto-expand sidebar group based on active route & close transient popovers on navigation
  useEffect(() => {
    setOpenCollapsedPopover(null);
    setExpandedPopoverSubMenu(null);
    setActiveBottomSheet(null);
    setSubMenuSheetItem(null);
    setMenuSearchQuery('');
    const activeItem = [...ALL_MENU_ITEMS]
      .filter(item => {
        if (item.exact) return location.pathname === item.href;
        return location.pathname === item.href || location.pathname.startsWith(item.href + '/');
      })
      .sort((a, b) => b.href.length - a.href.length)[0];

    const activeCategory = activeItem ? MENU_CATEGORY_MAP[activeItem.key] : undefined;
    if (activeCategory) {
      setExpandedGroups(prev => {
        if (prev.includes(activeCategory)) return prev;
        const next = [...prev, activeCategory];
        try { localStorage.setItem('sidebar-expanded-groups', JSON.stringify(next)); } catch {}
        return next;
      });
    }

    // Auto-expand sub-menu for items with subItems (hidden by default otherwise)
    if (location.pathname.startsWith('/dashboard/academic-periods')) {
      setExpandedSubMenu('academic-periods');
    } else if (location.pathname.startsWith('/dashboard/settings')) {
      setExpandedSubMenu('settings');
    } else if (location.pathname.startsWith('/dashboard/users')) {
      setExpandedSubMenu('users');
    } else if (location.pathname.startsWith('/dashboard/mutasi')) {
      setExpandedSubMenu('mutasi');
    } else if (location.pathname.startsWith('/dashboard/ppdb') && !location.pathname.startsWith('/dashboard/ppdb/penilaian')) {
      setExpandedSubMenu('ppdb');
    } else if (location.pathname.startsWith('/dashboard/alumni')) {
      setExpandedSubMenu('alumni');
    } else if (location.pathname.startsWith('/dashboard/kbm')) {
      setExpandedSubMenu('kbm');
    } else if (location.pathname.startsWith('/dashboard/nis')) {
      setExpandedSubMenu('nis');
    } else if (location.pathname.startsWith('/dashboard/ijazah')) {
      setExpandedSubMenu('ijazah');
    } else if (location.pathname.startsWith('/dashboard/rapor')) {
      setExpandedSubMenu('rapor');
    } else if (location.pathname.startsWith('/dashboard/guru-wali')) {
      setExpandedSubMenu('guru-wali');
    } else {
      setExpandedSubMenu(null);
    }
  }, [location.pathname]);

  // Group filtered menu items by category for desktop sidebar
  const categorizedMenuItems = SIDEBAR_CATEGORIES.reduce((acc, cat) => {
    acc[cat.key] = ALL_MENU_ITEMS.filter(item =>
      MENU_CATEGORY_MAP[item.key] === cat.key &&
      finalAllowedMenusForRender.includes(item.key)
    );
    return acc;
  }, {} as Record<string, typeof ALL_MENU_ITEMS>);

  // Detect active sub-app for contextual sidebar (only when module permission is allowed)
  const activeSubApp = SUB_APP_CONFIGS.find(config => {
    const matchesRoute = location.pathname === config.basePath || location.pathname.startsWith(config.basePath + '/');
    if (!matchesRoute) return false;
    return finalAllowedMenusForRender.includes(config.menuKey);
  });
  const filteredSubAppItems = activeSubApp
    ? activeSubApp.items.filter(item => !item.roles || item.roles.includes(user?.role || ''))
    : [];

  // ── Unified visible menu items (main + system) for Role-Aware Mobile Nav & Searchable Launcher ──
  const menuSections = MOBILE_MENU_SECTIONS;

  const getMenuItemsByKeys = (keys: string[]) =>
    keys.map((k) => allVisibleMenuItems.find((i) => i.key === k)).filter(Boolean) as typeof allVisibleMenuItems;

  const categorizedKeys = new Set([...MOBILE_MENU_SECTIONS.flatMap((s) => s.keys)]);
  const uncategorizedItems = allVisibleMenuItems.filter((i) => !categorizedKeys.has(i.key));

  // Role-Aware Mobile Bottom Bar
  // Staff roles (all roles except student & orang_tua) always show: Beranda, Jurnal, LKH Gen, Presensi (+ Semua)
  const STAFF_BOTTOM_NAV_KEYS = ['overview', 'jurnal', 'lkh-generator', 'attendance'];
  const preferredBottomKeys = !isStudentOrParent
    ? STAFF_BOTTOM_NAV_KEYS
    : (ROLE_BOTTOM_BAR_KEYS[user?.role || ''] || ['overview', 'attendance', 'student-card', 'calendar']);
  const roleBottomItems = (() => {
    const sourcePool = !isStudentOrParent ? ALL_MENU_ITEMS : allVisibleMenuItems;
    const picked: typeof ALL_MENU_ITEMS = [];
    for (const k of preferredBottomKeys) {
      const found = sourcePool.find((i) => i.key === k);
      if (found && !picked.some((p) => p.key === found.key)) picked.push(found);
    }
    if (isStudentOrParent) {
      for (const fallbackItem of allVisibleMenuItems) {
        if (picked.length >= 4) break;
        if (!picked.some((p) => p.key === fallbackItem.key)) picked.push(fallbackItem);
      }
    }
    return picked.slice(0, 4);
  })();

  const activeRouteItem = [...allVisibleMenuItems]
    .filter((item) =>
      item.exact
        ? location.pathname === item.href
        : location.pathname === item.href || location.pathname.startsWith(item.href + '/')
    )
    .sort((a, b) => b.href.length - a.href.length)[0];

  return (
    <div className="flex h-[100dvh] print:h-auto print:min-h-0 w-screen print:w-full overflow-hidden print:overflow-visible print:block bg-[#F2F6F4] dark:bg-[#0A110E] text-[#0D1F17] dark:text-[#ECF5F0] print:bg-white relative">
      {/* Skip Navigation — visible only on keyboard focus */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-[9999] focus:px-4 focus:py-2 focus:bg-primary focus:text-white focus:rounded-xl focus:text-sm focus:font-semibold focus:shadow-lg"
      >
        Langsung ke konten utama
      </a>

      <aside
        className={`hidden md:flex fixed inset-y-0 left-0 z-50 ${isSidebarCollapsed ? 'w-[72px]' : 'w-64'} border-r border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] flex-col md:relative print:hidden transition-all duration-300 ease-in-out`}
      >
        {/* Sidebar Header — School Branding */}
        <div className={`border-b border-[#DCE5E0] dark:border-[#273B31] shrink-0 transition-all duration-300 ${isSidebarCollapsed ? 'px-2 py-3.5' : 'px-4 py-3.5'}`}>
          {isSidebarCollapsed ? (
            <div className="flex justify-center">
              {logoUrl ? (
                <img src={logoUrl} alt="Logo" className="w-9 h-9 object-contain" />
              ) : (
                <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-[#065F46] to-[#059669] flex items-center justify-center text-white font-bold text-sm shadow-sm">M</div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-3">
              {logoUrl ? (
                <img src={logoUrl} alt="Logo" className="w-9 h-9 object-contain shrink-0" />
              ) : (
                <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-[#065F46] to-[#059669] flex items-center justify-center text-white font-bold text-sm shrink-0 shadow-sm">M</div>
              )}
              <div className="min-w-0">
                <h1 className="text-sm font-heading font-extrabold text-[#065F46] dark:text-emerald-300 leading-tight truncate">{schoolName || 'MANDALOTIM'}</h1>
                <p className="text-[11px] text-text-secondary dark:text-text-darkSecondary leading-tight truncate mt-0.5 tabular-nums">{schoolNpsn ? `NPSN: ${schoolNpsn}` : 'Manda Pocket App'}</p>
              </div>
            </div>
          )}
        </div>

        {/* Navigation — Grouped Categories */}
        <nav className={`flex-1 py-2 flex flex-col gap-0.5 overflow-y-auto custom-scrollbar ${isSidebarCollapsed ? 'px-1.5' : 'px-2'}`} aria-label="Navigasi sidebar">
          {!permissionsLoaded ? (
            <div className="space-y-2 p-2 animate-pulse" aria-label="Memuat menu">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-9 rounded-xl bg-[#EAF4EF]/70 dark:bg-[#182921]/70" />
              ))}
            </div>
          ) : (
            <>
              {/* ── Contextual Sub-App Section (when inside a sub-app) ── */}
          {activeSubApp && (
            <>
              {/* Back button */}
              {!isSidebarCollapsed ? (
                <NavLink
                  to="/dashboard"
                  end
                  className="flex items-center gap-2 px-2.5 py-2 mb-1 rounded-lg text-[12px] font-medium text-text-secondary hover:text-primary hover:bg-gray-50 dark:hover:bg-white/5 transition-colors"
                >
                  <ArrowLeft size={14} />
                  <span>Kembali ke Dashboard</span>
                </NavLink>
              ) : (
                <NavLink
                  to="/dashboard"
                  end
                  className="w-full p-2.5 flex justify-center rounded-lg text-text-secondary hover:text-primary hover:bg-gray-100 dark:hover:bg-white/5 transition-colors mb-0.5"
                  title="Kembali ke Dashboard"
                >
                  <ArrowLeft size={18} />
                </NavLink>
              )}

              {/* Sub-app items */}
              {!isSidebarCollapsed ? (
                <div className="mb-1">
                  <div className="flex items-center gap-2 px-3 py-2 text-xs font-bold uppercase tracking-wider text-[#065F46] dark:text-emerald-300 bg-[#D1FAE5]/70 dark:bg-emerald-950/50 rounded-xl">
                    <div className="[&>svg]:w-4 [&>svg]:h-4 shrink-0">{activeSubApp.icon}</div>
                    <span className="flex-1 text-left truncate">{activeSubApp.label}</span>
                  </div>
                  <div className="pl-3 flex flex-col gap-0.5 mt-1">
                    {filteredSubAppItems.map(item => (
                      <NavLink
                        key={item.key}
                        to={item.path}
                        end={item.exact}
                        className={({ isActive }) => `sidebar-link px-3 py-2 rounded-xl text-[13px] font-semibold flex items-center gap-2.5 transition-colors ${
                          isActive
                            ? 'sidebar-link-active bg-[#D1FAE5] text-[#065F46] dark:bg-emerald-950/70 dark:text-emerald-300'
                            : 'text-text-secondary dark:text-text-darkSecondary hover:bg-[#EAF4EF] dark:hover:bg-[#182921] hover:text-text-primary dark:hover:text-text-darkPrimary'
                        }`}
                      >
                        {item.icon}
                        {item.label}
                      </NavLink>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="relative mb-0.5" data-collapsed-popover>
                  <button
                    type="button"
                    onClick={() => setOpenCollapsedPopover(prev => prev === '__subapp__' ? null : '__subapp__')}
                    className="w-full p-2.5 flex justify-center rounded-xl transition-colors cursor-pointer bg-[#D1FAE5] text-[#065F46] dark:bg-emerald-950/70 dark:text-emerald-300"
                    title={activeSubApp.label}
                    aria-expanded={openCollapsedPopover === '__subapp__'}
                  >
                    <div className="[&>svg]:w-[18px] [&>svg]:h-[18px]">{activeSubApp.icon}</div>
                  </button>
                  {openCollapsedPopover === '__subapp__' && (
                    <div className="absolute left-full top-0 z-[100] pl-2">
                      <div className="bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-2xl shadow-2xl p-2 min-w-[220px]">
                        <div className="text-xs font-bold text-[#065F46] dark:text-emerald-300 uppercase tracking-wider px-2.5 py-1.5 mb-1">{activeSubApp.label}</div>
                        {filteredSubAppItems.map(item => (
                          <NavLink
                            key={item.key}
                            to={item.path}
                            end={item.exact}
                            onClick={() => setOpenCollapsedPopover(null)}
                            className={({ isActive }) => `flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-semibold transition-colors ${
                              isActive
                                ? 'bg-[#D1FAE5] text-[#065F46] dark:bg-emerald-950/70 dark:text-emerald-300'
                                : 'text-text-secondary dark:text-text-darkSecondary hover:bg-[#EAF4EF] dark:hover:bg-[#182921] hover:text-text-primary dark:hover:text-text-darkPrimary'
                            }`}
                          >
                            {item.icon}
                            {item.label}
                          </NavLink>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Separator */}
              {!isSidebarCollapsed && <div className="h-px bg-border-light dark:bg-border-dark my-2 mx-2" />}
            </>
          )}

          {/* ── Normal Categories ── */}
          {(activeSubApp ? SIDEBAR_CATEGORIES.filter(c => c.key === 'app-dashboard') : SIDEBAR_CATEGORIES).map(cat => {
            const catItems = categorizedMenuItems[cat.key];
            if (!catItems || catItems.length === 0) return null;

            const isExpanded = expandedGroups.includes(cat.key);
            const hasActiveItem = catItems.some(item => {
              if (item.exact) return location.pathname === item.href;
              return location.pathname === item.href || location.pathname.startsWith(item.href + '/');
            });

            {/* ── Collapsed Mode: Touch/Click-Safe Popover Menu ── */}
            if (isSidebarCollapsed) {
              const isPopoverOpen = openCollapsedPopover === cat.key;
              return (
                <div key={cat.key} className="relative mb-1" data-collapsed-popover>
                  <button
                    type="button"
                    onClick={() => setOpenCollapsedPopover(prev => prev === cat.key ? null : cat.key)}
                    className={`w-full p-2.5 flex justify-center rounded-xl transition-colors cursor-pointer ${
                      hasActiveItem || isPopoverOpen
                        ? 'bg-[#D1FAE5] text-[#065F46] dark:bg-emerald-950/70 dark:text-emerald-300'
                        : 'text-text-secondary dark:text-text-darkSecondary hover:bg-[#EAF4EF] dark:hover:bg-[#182921] hover:text-text-primary dark:hover:text-text-darkPrimary'
                    }`}
                    title={cat.label}
                    aria-expanded={isPopoverOpen}
                  >
                    <div className="[&>svg]:w-[18px] [&>svg]:h-[18px]">{cat.icon}</div>
                  </button>
                  {isPopoverOpen && (
                    <div className="absolute left-full top-0 z-[100] pl-2">
                      <div className="bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-2xl shadow-2xl p-2 min-w-[230px] max-h-[70vh] overflow-y-auto">
                        <div className="text-xs font-bold text-text-secondary dark:text-text-darkSecondary uppercase tracking-wider px-2.5 py-1.5 mb-0.5">{cat.label}</div>
                        {catItems.map(item => {
                          const visibleSubs = getVisibleSubItems(item, user?.role);
                          if (visibleSubs.length > 0) {
                            const isPopoverSubOpen = expandedPopoverSubMenu === item.key;
                            return (
                              <div key={`${item.key}-${item.href}`}>
                                <div className="flex items-center gap-1">
                                  <NavLink
                                    to={item.href}
                                    end={item.exact}
                                    onClick={() => {
                                      setOpenCollapsedPopover(null);
                                      setExpandedPopoverSubMenu(null);
                                    }}
                                    className={({ isActive }) => `flex-1 min-w-0 flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-semibold transition-colors ${
                                      isActive
                                        ? 'bg-[#D1FAE5] text-[#065F46] dark:bg-emerald-950/70 dark:text-emerald-300'
                                        : 'text-text-secondary dark:text-text-darkSecondary hover:bg-[#EAF4EF] dark:hover:bg-[#182921] hover:text-text-primary dark:hover:text-text-darkPrimary'
                                    }`}
                                  >
                                    {item.icon}
                                    <span className="truncate">{item.label}</span>
                                  </NavLink>
                                  <button
                                    type="button"
                                    onClick={() => setExpandedPopoverSubMenu(isPopoverSubOpen ? null : item.key)}
                                    aria-label={`Tampilkan sub-menu ${item.label}`}
                                    aria-expanded={isPopoverSubOpen}
                                    className="w-8 h-8 rounded-lg flex items-center justify-center text-text-secondary hover:text-primary hover:bg-[#EAF4EF] dark:hover:bg-[#182921] shrink-0"
                                  >
                                    <MoreVertical size={15} />
                                  </button>
                                </div>
                                {isPopoverSubOpen && (
                                  <div className="pl-3 py-1 space-y-0.5">
                                    {visibleSubs.map(sub => (
                                      <NavLink
                                        key={sub.key}
                                        to={sub.href}
                                        end={sub.exact}
                                        onClick={() => {
                                          setOpenCollapsedPopover(null);
                                          setExpandedPopoverSubMenu(null);
                                        }}
                                        className={({ isActive }) => `flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                                          isActive
                                            ? 'bg-[#D1FAE5] text-[#065F46] dark:bg-emerald-950/70 dark:text-emerald-300'
                                            : 'text-text-secondary dark:text-text-darkSecondary hover:bg-[#EAF4EF] dark:hover:bg-[#182921] hover:text-text-primary dark:hover:text-text-darkPrimary'
                                        }`}
                                      >
                                        {sub.icon}
                                        {sub.label}
                                      </NavLink>
                                    ))}
                                  </div>
                                )}
                              </div>
                            );
                          }
                          return (
                            <NavLink
                              key={`${item.key}-${item.href}`}
                              to={item.href}
                              end={item.exact}
                              onClick={() => {
                                setOpenCollapsedPopover(null);
                                setExpandedPopoverSubMenu(null);
                              }}
                              className={({ isActive }) => `flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-semibold transition-colors ${
                                isActive
                                  ? 'bg-[#D1FAE5] text-[#065F46] dark:bg-emerald-950/70 dark:text-emerald-300'
                                  : 'text-text-secondary dark:text-text-darkSecondary hover:bg-[#EAF4EF] dark:hover:bg-[#182921] hover:text-text-primary dark:hover:text-text-darkPrimary'
                              }`}
                            >
                              {item.icon}
                              {item.label}
                            </NavLink>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            }

            {/* ── Expanded Mode: Collapsible group ── */}
            return (
              <div key={cat.key} className="mb-1">
                <button
                  onClick={() => toggleGroup(cat.key)}
                  className={`w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors ${
                    hasActiveItem
                      ? 'text-[#065F46] dark:text-emerald-300 bg-[#EAF4EF] dark:bg-[#182921]'
                      : 'text-text-secondary dark:text-text-darkSecondary hover:bg-[#EAF4EF]/60 dark:hover:bg-[#182921]/70 hover:text-text-primary dark:hover:text-text-darkPrimary'
                  }`}
                >
                  <div className="[&>svg]:w-4 [&>svg]:h-4 shrink-0">{cat.icon}</div>
                  <span className="flex-1 text-left truncate">{cat.label}</span>
                  <ChevronRight size={13} className={`transition-transform duration-200 shrink-0 ${isExpanded ? 'rotate-90' : ''}`} />
                </button>
                <div
                  className={`grid transition-all duration-300 ease-in-out ${
                    isExpanded ? 'grid-rows-[1fr] opacity-100 mt-1' : 'grid-rows-[0fr] opacity-0'
                  }`}
                >
                  <div className="overflow-hidden min-h-0">
                    <div className="pl-2.5 flex flex-col gap-0.5">
                      {catItems.map(item => {
                        const visibleSubs = getVisibleSubItems(item, user?.role);
                        const hasSubItems = visibleSubs.length > 0;
                        const isSubExpanded = expandedSubMenu === item.key;
                        const isSubActive = location.pathname === item.href || location.pathname.startsWith(item.href + '/');

                        if (hasSubItems) {
                          return (
                            <div key={`${item.key}-${item.href}`}>
                              <button
                                onClick={() => {
                                  setExpandedSubMenu(isSubExpanded ? null : item.key);
                                  if (!isSubActive) navigate(item.href);
                                }}
                                className={`w-full sidebar-link px-3 py-2 rounded-xl text-[13px] font-semibold flex items-center gap-2.5 transition-colors ${
                                  isSubActive
                                    ? 'sidebar-link-active bg-[#D1FAE5] text-[#065F46] dark:bg-emerald-950/70 dark:text-emerald-300'
                                    : 'text-text-secondary dark:text-text-darkSecondary hover:bg-[#EAF4EF] dark:hover:bg-[#182921] hover:text-text-primary dark:hover:text-text-darkPrimary'
                                }`}
                              >
                                {item.icon}
                                <span className="flex-1 text-left truncate">{item.label}</span>
                                <ChevronDown size={13} className={`transition-transform duration-200 shrink-0 ${isSubExpanded ? 'rotate-180' : ''}`} />
                              </button>
                              <div className={`grid transition-all duration-300 ease-in-out ${
                                isSubExpanded ? 'grid-rows-[1fr] opacity-100 mt-0.5' : 'grid-rows-[0fr] opacity-0'
                              }`}>
                                <div className="overflow-hidden min-h-0">
                                  <div className="pl-3.5 flex flex-col gap-0.5">
                                    {visibleSubs.map(sub => (
                                      <NavLink
                                        key={sub.key}
                                        to={sub.href}
                                        end={sub.exact}
                                        className={({ isActive }) => `px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition-colors ${
                                          isActive
                                            ? 'bg-[#D1FAE5] text-[#065F46] dark:bg-emerald-950/70 dark:text-emerald-300'
                                            : 'text-text-secondary dark:text-text-darkSecondary hover:bg-[#EAF4EF]/60 dark:hover:bg-[#182921]/70 hover:text-text-primary dark:hover:text-text-darkPrimary'
                                        }`}
                                      >
                                        {sub.icon}
                                        {sub.label}
                                      </NavLink>
                                    ))}
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        }

                        return (
                          <NavLink
                            key={`${item.key}-${item.href}`}
                            to={item.href}
                            end={item.exact}
                            className={({ isActive }) => `sidebar-link px-3 py-2 rounded-xl text-[13px] font-semibold flex items-center gap-2.5 transition-colors ${
                              isActive
                                ? 'sidebar-link-active bg-[#D1FAE5] text-[#065F46] dark:bg-emerald-950/70 dark:text-emerald-300'
                                : 'text-text-secondary dark:text-text-darkSecondary hover:bg-[#EAF4EF] dark:hover:bg-[#182921] hover:text-text-primary dark:hover:text-text-darkPrimary'
                            }`}
                          >
                            {item.icon}
                            <span className="truncate">{item.label}</span>
                          </NavLink>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
            </>
          )}
        </nav>

        {/* Sidebar Footer — Toggle Collapse */}
        <div className="border-t border-border-light dark:border-border-dark shrink-0">
          <button
            onClick={toggleSidebarCollapse}
            className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-text-secondary hover:text-primary hover:bg-gray-50 dark:hover:bg-white/5 transition-colors ${isSidebarCollapsed ? 'justify-center' : ''}`}
            title={isSidebarCollapsed ? 'Perluas Sidebar' : 'Kecilkan Sidebar'}
          >
            {isSidebarCollapsed ? <PanelLeft size={16} /> : <PanelLeftClose size={16} />}
            {!isSidebarCollapsed && <span className="text-[12px] font-medium">Kecilkan</span>}
          </button>
        </div>
      </aside>
      
      <main className="flex-1 flex flex-col min-w-0 w-full overflow-hidden print:overflow-visible print:block" aria-hidden={activeBottomSheet !== null ? 'true' : undefined}>
        <header className="h-14 border-b border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] flex items-center justify-between px-3 sm:px-5 shrink-0 z-50 print:hidden relative md:sticky top-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {/* Mobile: Launcher Icon + Context Page & User */}
            <div className="md:hidden flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => setActiveBottomSheet(activeBottomSheet === 'menu' ? null : 'menu')}
                aria-label={activeBottomSheet === 'menu' ? 'Tutup semua modul' : 'Buka semua modul'}
                className="w-11 h-11 rounded-xl bg-[#EAF4EF] dark:bg-[#182921] text-[#065F46] dark:text-emerald-300 flex items-center justify-center shrink-0 active:scale-95 transition-transform"
              >
                {activeBottomSheet === 'menu' ? <X size={20} /> : <LayoutGrid size={20} />}
              </button>
              <div className="min-w-0 relative" id="role-switcher-container">
                <p className="text-sm font-bold text-text-primary dark:text-text-darkPrimary truncate leading-tight">
                  {activeRouteItem?.label || 'MANDALOTIM App'}
                </p>
                {canSwitchRole ? (
                  <button
                    type="button"
                    onClick={() => setIsRoleSwitcherOpen(!isRoleSwitcherOpen)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline truncate max-w-full leading-tight"
                    title="Pilih role aktif"
                  >
                    <span className="truncate">{user?.name || 'User'} &bull; {roleLabel}</span>
                    <ChevronDown size={12} className="shrink-0" />
                  </button>
                ) : (
                  <p className="text-xs font-semibold text-primary truncate leading-tight">
                    {user?.name || 'User'} &bull; {roleLabel}
                  </p>
                )}

                {canSwitchRole && isRoleSwitcherOpen && (
                  <div className="md:hidden absolute left-0 top-full mt-2 w-60 bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-2xl shadow-xl py-2 z-[120]">
                    <div className="px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-text-secondary dark:text-text-darkSecondary flex items-center gap-1.5">
                      <Repeat size={12} className="text-primary" /> Pilih Role Aktif
                    </div>
                    {switchableRoles.map((r) => {
                      const active = r.slug === user?.role;
                      return (
                        <button
                          key={r.slug}
                          type="button"
                          disabled={switchingRole}
                          onClick={() => handleSwitchRole(r.slug, r.name)}
                          className={`w-full text-left px-3.5 py-2 text-xs font-semibold flex items-center justify-between gap-2 transition-colors ${
                            active
                              ? 'bg-[#EAF4EF] dark:bg-[#182921] text-primary'
                              : 'text-text-primary dark:text-text-darkPrimary hover:bg-gray-50 dark:hover:bg-white/5'
                          }`}
                        >
                          <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${getRoleBadgeClass(r.color, r.slug)}`}>
                            {r.name}
                          </span>
                          {active && <Check size={14} className="text-primary shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Desktop Collapse Toggle + Identity */}
            <button
              onClick={toggleSidebarCollapse}
              className="hidden md:flex items-center justify-center w-10 h-10 rounded-xl text-text-secondary hover:text-primary hover:bg-[#EAF4EF] dark:hover:bg-[#182921] transition-colors"
              title={isSidebarCollapsed ? 'Perluas Sidebar' : 'Kecilkan Sidebar'}
              aria-label={isSidebarCollapsed ? 'Perluas sidebar navigasi' : 'Kecilkan sidebar navigasi'}
            >
              {isSidebarCollapsed ? <PanelLeft size={18} /> : <PanelLeftClose size={18} />}
            </button>
            <div className="hidden md:flex items-center gap-3 min-w-0 relative" id="role-switcher-container">
              {user?.image ? (
                <img src={user.image.startsWith('http') ? user.image : `${SERVER_BASE}${user.image}`} alt="" className="w-9 h-9 rounded-xl object-cover ring-1 ring-[#DCE5E0] dark:ring-[#273B31]" />
              ) : (
                <div className="w-9 h-9 rounded-xl bg-[#D1FAE5] dark:bg-emerald-950/70 text-[#065F46] dark:text-emerald-300 flex items-center justify-center text-sm font-bold uppercase shrink-0">
                  {user?.name?.charAt(0) || '?'}
                </div>
              )}
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-text-primary dark:text-text-darkPrimary truncate leading-tight">{user?.name}</h3>
                {canSwitchRole ? (
                  <button
                    type="button"
                    onClick={() => setIsRoleSwitcherOpen(!isRoleSwitcherOpen)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline leading-tight mt-0.5"
                    title="Klik untuk ganti role aktif"
                  >
                    <span>{roleLabel}</span>
                    <ChevronDown size={12} />
                  </button>
                ) : (
                  <p className="text-xs font-semibold text-primary truncate leading-tight">
                    {roleLabel}
                  </p>
                )}
              </div>

              {canSwitchRole && isRoleSwitcherOpen && (
                <div className="hidden md:block absolute left-12 top-full mt-2 w-60 bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-2xl shadow-xl py-2 z-[120]">
                  <div className="px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-text-secondary dark:text-text-darkSecondary flex items-center gap-1.5">
                    <Repeat size={12} className="text-primary" /> Pilih Role Aktif
                  </div>
                  {switchableRoles.map((r) => {
                    const active = r.slug === user?.role;
                    return (
                      <button
                        key={r.slug}
                        type="button"
                        disabled={switchingRole}
                        onClick={() => handleSwitchRole(r.slug, r.name)}
                        className={`w-full text-left px-3.5 py-2 text-xs font-semibold flex items-center justify-between gap-2 transition-colors ${
                          active
                            ? 'bg-[#EAF4EF] dark:bg-[#182921] text-primary'
                            : 'text-text-primary dark:text-text-darkPrimary hover:bg-gray-50 dark:hover:bg-white/5'
                        }`}
                      >
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${getRoleBadgeClass(r.color, r.slug)}`}>
                          {r.name}
                        </span>
                        {active && <Check size={14} className="text-primary shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Desktop Topbar Period Switcher (Clickable only for Admin & authorized roles; Read-Only badge otherwise) */}
            {viewingPeriod && periods.length > 0 && (
              <div id="period-switcher-container" className="hidden md:block relative">
                {canSwitchPeriod ? (
                  <button
                    type="button"
                    onClick={() => setIsPeriodSwitcherOpen((prev) => !prev)}
                    aria-expanded={isPeriodSwitcherOpen}
                    aria-label={`Periode Akademik: TA ${viewingPeriod.tahunAjaran} Semester ${viewingPeriod.semesterLabel}`}
                    title={
                      isArchiveView
                        ? `Mode Arsip: TA ${viewingPeriod.tahunAjaran} • ${viewingPeriod.semesterLabel} (Klik untuk ganti)`
                        : `Periode Aktif: TA ${viewingPeriod.tahunAjaran} • ${viewingPeriod.semesterLabel} (Klik untuk ganti)`
                    }
                    className={`h-10 px-3 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all active:scale-[0.97] ${
                      isArchiveView || isViewingPeriodLocked
                        ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-300 dark:border-amber-700/70 text-amber-800 dark:text-amber-300 hover:bg-amber-100/80 dark:hover:bg-amber-900/50'
                        : 'bg-[#EAF4EF] dark:bg-[#182921] border-[#DCE5E0] dark:border-[#273B31] text-[#065F46] dark:text-emerald-300 hover:bg-[#D1FAE5]/70 dark:hover:bg-[#1F352B]'
                    }`}
                  >
                    {isViewingPeriodLocked ? (
                      <Lock size={14} className="shrink-0" />
                    ) : isArchiveView ? (
                      <Archive size={14} className="shrink-0" />
                    ) : (
                      <CalendarRange size={14} className="shrink-0" />
                    )}
                    <span className="whitespace-nowrap">
                      {isArchiveView ? 'Arsip: ' : 'TA '}
                      {viewingPeriod.tahunAjaran} • {viewingPeriod.semesterLabel}
                    </span>
                    <ChevronDown
                      size={12}
                      className={`shrink-0 transition-transform duration-150 ${
                        isPeriodSwitcherOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                ) : (
                  <div
                    role="status"
                    title="Periode akademik aktif sistem (Read-Only)"
                    className="h-10 px-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F8FBF9] dark:bg-[#16241E] text-text-secondary dark:text-text-darkSecondary text-xs font-bold flex items-center gap-1.5 select-none pointer-events-none"
                  >
                    {isViewingPeriodLocked ? (
                      <Lock size={13} className="shrink-0 opacity-75" />
                    ) : (
                      <CalendarRange size={13} className="shrink-0 text-primary opacity-80" />
                    )}
                    <span className="whitespace-nowrap">
                      TA {viewingPeriod.tahunAjaran} • {viewingPeriod.semesterLabel}
                    </span>
                  </div>
                )}

                {canSwitchPeriod && isPeriodSwitcherOpen && (
                  <div className="hidden md:flex absolute right-0 top-full mt-2 w-80 bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-2xl shadow-2xl z-[120] overflow-hidden flex-col max-h-[460px]">
                    <div className="px-3.5 py-2.5 border-b border-[#DCE5E0] dark:border-[#273B31] flex items-center justify-between gap-2 bg-[#F8FBF9] dark:bg-[#16241E]">
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-text-primary dark:text-text-darkPrimary flex items-center gap-1.5">
                          <CalendarRange size={14} className="text-primary shrink-0" />
                          <span>Periode Tampilan</span>
                        </p>
                        <p className="text-[11px] text-text-secondary dark:text-text-darkSecondary truncate mt-0.5">
                          Aktif sistem: TA {systemActivePeriod?.tahunAjaran} • {systemActivePeriod?.semesterLabel}
                        </p>
                      </div>
                    </div>

                    {isArchiveView && (
                      <div className="px-3 py-2 bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-800/50">
                        <button
                          type="button"
                          onClick={() => {
                            resetToSystemActive();
                            setIsPeriodSwitcherOpen(false);
                          }}
                          className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <RotateCcw size={13} />
                          <span>Kembali ke Periode Aktif</span>
                        </button>
                      </div>
                    )}

                    <div className="overflow-y-auto custom-scrollbar p-2.5 space-y-2">
                      {periods.map((yr) => (
                        <div
                          key={yr.id}
                          className="rounded-xl border border-[#E6ECE8] dark:border-[#24362D] bg-[#FCFDFC] dark:bg-[#15221C] p-2"
                        >
                          <div className="flex items-center justify-between gap-2 px-1 mb-1.5">
                            <span className="text-xs font-bold text-text-primary dark:text-text-darkPrimary">
                              TA {yr.tahunAjaran}
                            </span>
                            {yr.isActive && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300">
                                Tahun Aktif
                              </span>
                            )}
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            {(yr.semesters || []).map((sem) => {
                              const isSelected = viewingPeriod?.semesterId === sem.id;
                              const isSystemActiveSem = systemActivePeriod?.semesterId === sem.id;
                              return (
                                <button
                                  key={sem.id}
                                  type="button"
                                  onClick={() => {
                                    setViewingPeriodBySemesterId(sem.id);
                                    setIsPeriodSwitcherOpen(false);
                                  }}
                                  className={`min-h-[40px] px-2.5 py-1.5 rounded-xl text-left border transition-all flex items-center justify-between gap-1 ${
                                    isSelected
                                      ? isSystemActiveSem && !sem.isLocked
                                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                                        : 'bg-amber-600 text-white border-amber-600 shadow-xs'
                                      : 'bg-white dark:bg-[#121D18] text-text-primary dark:text-text-darkPrimary border-[#DCE5E0] dark:border-[#273B31] hover:border-emerald-400 dark:hover:border-emerald-600'
                                  }`}
                                >
                                  <div className="min-w-0">
                                    <div className="text-xs font-bold leading-tight truncate flex items-center gap-1">
                                      <span>{sem.label}</span>
                                      {sem.isLocked && <Lock size={11} className="shrink-0 opacity-90" />}
                                    </div>
                                    <div
                                      className={`text-[10px] leading-tight mt-0.5 truncate ${
                                        isSelected
                                          ? 'text-white/90'
                                          : isSystemActiveSem
                                            ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                                            : 'text-text-secondary dark:text-text-darkSecondary'
                                      }`}
                                    >
                                      {isSystemActiveSem ? 'Aktif Sistem' : sem.isLocked ? 'Arsip Terkunci' : 'Arsip'}
                                    </div>
                                  </div>
                                  {isSelected && <Check size={14} className="shrink-0" />}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>

                    {finalAllowedMenusForRender.includes('academic-periods') && (
                      <div className="px-3 py-2 border-t border-[#DCE5E0] dark:border-[#273B31] bg-[#F8FBF9] dark:bg-[#16241E]">
                        <button
                          type="button"
                          onClick={() => {
                            setIsPeriodSwitcherOpen(false);
                            navigate('/dashboard/academic-periods');
                          }}
                          className="w-full min-h-[36px] text-xs font-bold text-primary hover:underline flex items-center justify-center gap-1"
                        >
                          <span>Kelola Master Tahun Ajaran</span>
                          <ChevronRight size={14} />
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
            <NetworkStatusIcon />
            <ThemeToggle />
            {/* Mobile: Avatar button (44x44 touch area) -> opens ProfileModal directly */}
            <button
              onClick={() => setIsProfileModalOpen(true)}
              className={`md:hidden relative w-11 h-11 rounded-xl shadow-sm active:scale-95 transition-transform shrink-0 border ${
                canSwitchPeriod && isArchiveView
                  ? 'border-amber-500 ring-2 ring-amber-400/35'
                  : 'border-[#DCE5E0] dark:border-[#273B31]'
              }`}
              aria-label="Buka profil pengguna"
            >
              <div className="w-full h-full rounded-[10px] overflow-hidden">
                {user?.image ? (
                  <img src={user.image.startsWith('http') ? user.image : `${SERVER_BASE}${user.image}`} alt="" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-[#065F46] to-[#059669] text-white flex items-center justify-center text-sm font-bold uppercase">
                    {user?.name?.charAt(0) || '?'}
                  </div>
                )}
              </div>
              {canSwitchPeriod && isArchiveView && (
                <span
                  aria-hidden="true"
                  className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-amber-500 border-2 border-white dark:border-[#121D18]"
                  title="Sedang meninjau arsip periode"
                />
              )}
            </button>
            {/* Desktop: Dropdown menu */}
            <div id="profile-dropdown-container" className="relative hidden md:block">
              <button
                onClick={() => setIsProfileDropdownOpen(!isProfileDropdownOpen)}
                className="h-10 px-2.5 rounded-xl bg-[#EAF4EF] dark:bg-[#182921] flex items-center justify-center gap-1 text-[#065F46] dark:text-emerald-300 hover:bg-[#D1FAE5] transition-colors border border-[#DCE5E0] dark:border-[#273B31]"
                aria-label="Menu profil"
                aria-expanded={isProfileDropdownOpen}
                aria-haspopup="true"
              >
                <UserIcon size={16} />
                <ChevronDown size={14} />
              </button>

              {isProfileDropdownOpen && (
                <div ref={dropdownRef} className="absolute right-0 mt-2 w-60 bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-2xl shadow-xl py-1.5 z-[100] overflow-hidden" role="menu">
                  {canSwitchRole && (
                    <>
                      <div className="px-4 py-1.5 text-[11px] font-bold uppercase tracking-wider text-text-secondary dark:text-text-darkSecondary flex items-center gap-1.5">
                        <Repeat size={12} className="text-primary" /> Ganti Role Aktif
                      </div>
                      <div className="px-2 pb-1 space-y-0.5">
                        {switchableRoles.map((r) => {
                          const active = r.slug === user?.role;
                          return (
                            <button
                              key={r.slug}
                              type="button"
                              disabled={switchingRole}
                              onClick={() => handleSwitchRole(r.slug, r.name)}
                              className={`w-full text-left px-2.5 py-1.5 rounded-xl text-xs font-semibold flex items-center justify-between transition-colors ${
                                active
                                  ? 'bg-[#EAF4EF] dark:bg-[#182921] text-primary'
                                  : 'text-text-primary dark:text-text-darkPrimary hover:bg-gray-50 dark:hover:bg-white/5'
                              }`}
                            >
                              <span className="truncate">{r.name}</span>
                              {active && <Check size={13} className="text-primary shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                      <div className="h-px bg-[#DCE5E0] dark:bg-[#273B31] my-1" />
                    </>
                  )}
                  <button
                    onClick={() => {
                      setIsProfileDropdownOpen(false);
                      setIsProfileModalOpen(true);
                    }}
                    className="w-full text-left px-4 py-2.5 text-sm font-medium text-text-primary dark:text-text-darkPrimary hover:bg-[#EAF4EF] dark:hover:bg-[#182921] flex items-center gap-2.5 transition-colors"
                  >
                    <UserIcon size={16} className="text-primary" />
                    <span>Profil &amp; Akun</span>
                  </button>
                  <div className="h-px bg-[#DCE5E0] dark:bg-[#273B31] my-1" />
                  <button
                    onClick={handleLogout}
                    className="w-full text-left px-4 py-2.5 text-sm font-medium text-error hover:bg-error/10 flex items-center gap-2.5 transition-colors"
                  >
                    <LogOut size={16} />
                    <span>Keluar Sistem</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>
        {canSwitchPeriod && isArchiveView && viewingPeriod && (
          <div className="bg-amber-50 dark:bg-amber-950/50 border-b border-amber-200 dark:border-amber-800/60 px-3 sm:px-5 py-1.5 flex items-center justify-between gap-2 text-xs text-amber-900 dark:text-amber-200 shrink-0 print:hidden">
            <div className="flex items-center gap-2 min-w-0">
              {isViewingPeriodLocked ? (
                <Lock size={14} className="text-amber-600 dark:text-amber-400 shrink-0" />
              ) : (
                <Archive size={14} className="text-amber-600 dark:text-amber-400 shrink-0" />
              )}
              <span className="truncate font-semibold">
                Mode Arsip (Read-Only): TA {viewingPeriod.tahunAjaran} • {viewingPeriod.semesterLabel}
              </span>
            </div>
            <button
              type="button"
              onClick={resetToSystemActive}
              className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-[11px] flex items-center gap-1 shrink-0 transition-colors"
            >
              <RotateCcw size={12} />
              <span className="hidden sm:inline">Kembali ke Periode Aktif</span>
              <span className="sm:hidden">Periode Aktif</span>
            </button>
          </div>
        )}
        <NetworkStatusBanner />
        <div
          id="main-content"
          ref={mainContentRef}
          onScroll={handleMainScroll}
          tabIndex={-1}
          className="flex-1 px-3.5 pt-3 pb-28 md:p-5 md:pb-6 print:p-0 overflow-auto print:overflow-visible print:block custom-scrollbar"
        >
          {routeAccess.allowed ? (
            <Outlet context={outletContext} />
          ) : (
            <div className="flex min-h-[45vh] items-center justify-center">
              <Loader2 className="h-7 w-7 animate-spin text-primary" />
            </div>
          )}
        </div>
      </main>

      {/* --- CONTEXTUAL MOBILE FAB (Thumb Zone on Overview) --- */}
      {location.pathname === '/dashboard' && !activeBottomSheet && !isProfileModalOpen && (() => {
        const canScan = finalAllowedMenusForRender.includes('attendance');
        const canJurnal = finalAllowedMenusForRender.includes('jurnal');
        const targetHref = canScan ? '/dashboard/attendance' : canJurnal ? '/dashboard/jurnal' : null;
        if (!targetHref) return null;
        return (
          <button
            type="button"
            onClick={() => navigate(targetHref)}
            className="md:hidden fixed right-4 bottom-[86px] z-40 h-12 px-4 rounded-2xl bg-primary text-white font-bold text-xs shadow-lg shadow-emerald-600/30 flex items-center gap-2 active:scale-95 transition-all duration-200 print:hidden"
            aria-label={canScan ? 'Buka Scanner Presensi' : 'Buka Jurnal Mengajar'}
          >
            {canScan ? <QrCode size={18} /> : <NotebookPen size={18} />}
            <span>{canScan ? 'Scan QR' : 'Isi Jurnal'}</span>
          </button>
        );
      })()}

      {/* --- UNIFORM TACTILE 3D PERSISTENT MOBILE BOTTOM NAVIGATION --- */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 min-h-[72px] bg-white/95 dark:bg-[#121D18]/95 backdrop-blur-md border-t border-[#DCE5E0] dark:border-[#273B31] z-50 flex items-end justify-around px-1.5 pt-2 pb-1.5 pb-safe shadow-[0_-4px_20px_rgba(5,46,30,0.08)] dark:shadow-[0_-4px_20px_rgba(0,0,0,0.45)] print:hidden"
        aria-label="Navigasi utama mobile"
      >
        {roleBottomItems.map((item) => {
          const isActive =
            activeBottomSheet === null &&
            (item.exact
              ? location.pathname === item.href
              : location.pathname === item.href || location.pathname.startsWith(item.href + '/'));
          const shortLabel = item.key === 'overview'
            ? 'Beranda'
            : item.key === 'e-office'
            ? 'e-Office'
            : item.key === 'attendance'
            ? 'Presensi'
            : item.key === 'jurnal'
            ? 'Jurnal'
            : item.key === 'lkh-generator'
            ? 'LKH Gen'
            : item.key === 'rapor'
            ? 'e-Nilai'
            : item.key === 'ptsp'
            ? 'PTSP'
            : item.key === 'student-card'
            ? 'Kartu'
            : item.label.split(' ')[0];

          const fallbackTile = getMenuTactileTileProps(item.key);
          const tileStyle = BOTTOM_NAV_3D_STYLES[item.key] || {
            gradient: fallbackTile.bg,
            glow: fallbackTile.shadow,
            activeGlow: `${fallbackTile.shadow} ring-2 ring-white dark:ring-[#121D18]`,
            activeText: 'text-[#065F46] dark:text-emerald-300',
            indicatorBg: 'bg-emerald-600 dark:bg-emerald-400',
          };

          return (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                setActiveBottomSheet(null);
                setSubMenuSheetItem(null);
                setIsProfileModalOpen(false);
                window.dispatchEvent(new CustomEvent('mandaapp:close-mobile-overlays'));
                navigate(item.href);
              }}
              className="flex flex-col items-center justify-end flex-1 min-w-0 gap-1 transition-all active:scale-95 active:translate-y-0.5"
              aria-label={item.label}
            >
              <div
                className={`w-[34px] h-[34px] rounded-[11px] text-white flex items-center justify-center transition-all duration-200 [&>svg]:w-[17px] [&>svg]:h-[17px] [&>svg]:stroke-[2.2] ${
                  tileStyle.gradient
                } ${
                  isActive
                    ? `${tileStyle.activeGlow} -translate-y-0.5 scale-[1.06] opacity-100`
                    : `${tileStyle.glow} opacity-90`
                }`}
              >
                {item.icon}
              </div>
              <span
                className={`text-[11px] leading-none truncate max-w-full px-0.5 transition-colors ${
                  isActive
                    ? `font-extrabold ${tileStyle.activeText}`
                    : 'font-bold text-text-secondary dark:text-text-darkSecondary'
                }`}
              >
                {shortLabel}
              </span>
              <div
                aria-hidden="true"
                className={`h-[3px] rounded-full transition-all duration-200 ${tileStyle.indicatorBg} ${
                  isActive ? 'w-4 opacity-100' : 'w-1 opacity-0'
                }`}
              />
            </button>
          );
        })}

        {/* Launcher Semua Modul */}
        {(() => {
          const isSemuaActive = activeBottomSheet === 'menu';
          const semuaStyle = BOTTOM_NAV_3D_STYLES.semua;
          return (
            <button
              type="button"
              onClick={() => {
                setSubMenuSheetItem(null);
                setIsProfileModalOpen(false);
                window.dispatchEvent(new CustomEvent('mandaapp:close-mobile-overlays'));
                setActiveBottomSheet(isSemuaActive ? null : 'menu');
              }}
              className="flex flex-col items-center justify-end flex-1 min-w-0 gap-1 transition-all active:scale-95 active:translate-y-0.5"
              aria-label={isSemuaActive ? 'Tutup semua menu' : 'Buka semua menu'}
              aria-expanded={isSemuaActive}
            >
              <div
                className={`w-[34px] h-[34px] rounded-[11px] text-white flex items-center justify-center transition-all duration-200 [&>svg]:w-[17px] [&>svg]:h-[17px] [&>svg]:stroke-[2.2] ${
                  semuaStyle.gradient
                } ${
                  isSemuaActive
                    ? `${semuaStyle.activeGlow} -translate-y-0.5 scale-[1.06] opacity-100`
                    : `${semuaStyle.glow} opacity-90`
                }`}
              >
                <LayoutGrid />
              </div>
              <span
                className={`text-[11px] leading-none transition-colors ${
                  isSemuaActive
                    ? `font-extrabold ${semuaStyle.activeText}`
                    : 'font-bold text-text-secondary dark:text-text-darkSecondary'
                }`}
              >
                Semua
              </span>
              <div
                aria-hidden="true"
                className={`h-[3px] rounded-full transition-all duration-200 ${semuaStyle.indicatorBg} ${
                  isSemuaActive ? 'w-4 opacity-100' : 'w-1 opacity-0'
                }`}
              />
            </button>
          );
        })()}
      </nav>

      {/* --- SEARCHABLE APP LAUNCHER DRAWER (MOBILE) --- */}
      <div
        className={`md:hidden fixed inset-x-0 bottom-[calc(72px_+_env(safe-area-inset-bottom,0px))] top-14 z-40 bg-[#F2F6F4] dark:bg-[#0A110E] transform transition-all duration-300 ease-out flex flex-col overflow-hidden print:hidden ${
          activeBottomSheet === 'menu' ? 'translate-y-0 opacity-100' : 'translate-y-full opacity-0 pointer-events-none'
        }`}
        role="dialog"
        aria-modal="true"
        aria-label="Pusat Modul MandaApp"
      >
        {/* Sticky Search Bar */}
        <div className="p-3.5 bg-white dark:bg-[#121D18] border-b border-[#DCE5E0] dark:border-[#273B31] shrink-0">
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <div>
              <h2 className="text-base font-bold text-text-primary dark:text-text-darkPrimary">Pusat Aplikasi &amp; Modul</h2>
              <p className="text-xs text-text-secondary dark:text-text-darkSecondary">
                {permissionsLoaded ? `${roleLabel} • ${allVisibleMenuItems.length} modul tersedia` : `${roleLabel} • Memuat modul...`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveBottomSheet(null)}
              aria-label="Tutup daftar modul"
              className="w-11 h-11 rounded-xl bg-[#F2F6F4] dark:bg-[#182921] text-text-primary dark:text-text-darkPrimary flex items-center justify-center shrink-0"
            >
              <X size={18} />
            </button>
          </div>
          <div className="relative">
            <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-secondary pointer-events-none" />
            <input
              type="search"
              value={menuSearchQuery}
              onChange={(e) => setMenuSearchQuery(e.target.value)}
              placeholder="Cari modul (cth: Ujian, PMB, Siswa, e-Office)..."
              className="w-full min-h-[44px] pl-10 pr-9 rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#182921] text-base text-text-primary dark:text-text-darkPrimary placeholder:text-text-secondary outline-none focus:border-primary"
            />
            {menuSearchQuery && (
              <button
                type="button"
                onClick={() => setMenuSearchQuery('')}
                aria-label="Hapus pencarian"
                className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-text-secondary"
              >
                <X size={15} />
              </button>
            )}
          </div>
        </div>

        {/* Scrollable Modules List (Period Hub + Descriptions + Hidden Sub-menus via ActionSheet Trigger) */}
        <div className="flex-1 overflow-y-auto p-3.5 custom-scrollbar pb-10 space-y-5">
          {viewingPeriod && periods.length > 0 && (
            <div
              className={`p-3 rounded-2xl border flex items-center justify-between gap-2.5 ${
                canSwitchPeriod && isArchiveView
                  ? 'bg-amber-50/90 dark:bg-amber-950/35 border-amber-300 dark:border-amber-700/60'
                  : !canSwitchPeriod
                    ? 'bg-white/80 dark:bg-[#121D18] border-dashed border-[#CBD7D0] dark:border-[#273B31]'
                    : 'bg-[#EAF4EF] dark:bg-[#182921] border-[#DCE5E0] dark:border-[#273B31]'
              }`}
            >
              <div className="min-w-0">
                <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-text-secondary dark:text-text-darkSecondary flex items-center gap-1">
                  <CalendarRange size={12} className="text-primary shrink-0" />
                  <span>Periode Akademik Berjalan</span>
                </p>
                <p className="text-sm font-extrabold text-text-primary dark:text-text-darkPrimary truncate mt-0.5">
                  TA {viewingPeriod.tahunAjaran} &bull; Semester {viewingPeriod.semesterLabel}
                </p>
                <p className="text-[11px] text-text-secondary dark:text-text-darkSecondary truncate mt-0.5">
                  {canSwitchPeriod
                    ? 'Anda memiliki izin beralih periode arsip'
                    : 'Periode dikunci pada tahun aktif sistem'}
                </p>
              </div>
              {canSwitchPeriod ? (
                <button
                  type="button"
                  onClick={openPeriodSwitcher}
                  className="shrink-0 min-h-[38px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1 active:scale-95 transition-all shadow-xs"
                >
                  <span>Ganti</span>
                  <ChevronDown size={13} />
                </button>
              ) : (
                <span
                  className="shrink-0 px-2.5 py-1 rounded-full bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] text-text-secondary dark:text-text-darkSecondary text-[11px] font-bold inline-flex items-center gap-1 select-none"
                  title="Hanya Admin & role berizin yang dapat mengganti periode"
                >
                  <Lock size={11} />
                  <span>Read-Only</span>
                </span>
              )}
            </div>
          )}
          {(() => {
            if (!permissionsLoaded) {
              return (
                <div className="space-y-2.5 animate-pulse" aria-label="Memuat daftar modul">
                  {[1, 2, 3, 4].map((n) => (
                    <div key={n} className="h-[72px] rounded-2xl bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31]" />
                  ))}
                </div>
              );
            }

            if (allVisibleMenuItems.length === 0) {
              return (
                <div className="bg-white dark:bg-[#121D18] rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] p-6 text-center">
                  <p className="text-sm font-semibold text-text-primary dark:text-text-darkPrimary">Belum ada modul yang diaktifkan</p>
                  <p className="text-xs text-text-secondary mt-1">Hubungi Administrator untuk mengatur hak akses menu pada akun Anda.</p>
                </div>
              );
            }

            const renderMobileModuleCard = (item: MenuItemConfig) => {
              const colors = getMenuTactileTileProps(item.key);
              const visibleSubs = getVisibleSubItems(item, user?.role);
              const isCurrent = item.exact
                ? location.pathname === item.href
                : location.pathname === item.href || location.pathname.startsWith(item.href + '/');

              return (
                <div
                  key={`${item.key}-${item.href}`}
                  className={`bg-white dark:bg-[#121D18] rounded-2xl border shadow-sm transition-colors flex items-center gap-1 overflow-hidden ${
                    isCurrent
                      ? 'border-emerald-500 ring-1 ring-emerald-500/30'
                      : 'border-[#DCE5E0] dark:border-[#273B31]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setActiveBottomSheet(null);
                      navigate(item.href);
                    }}
                    className="flex-1 min-w-0 flex items-center gap-3 p-3.5 text-left min-h-[64px] active:bg-[#F2F6F4]/70 dark:active:bg-[#182921]/70 transition-colors"
                  >
                    <div className={`w-11 h-11 rounded-[13px] flex items-center justify-center shrink-0 ${colors.bg} ${colors.text} ${colors.shadow}`}>
                      <div className="[&>svg]:w-5 [&>svg]:h-5 [&>svg]:stroke-[2.1]">{item.icon}</div>
                    </div>
                    <div className="flex-1 min-w-0">
                      <span className="block text-sm font-bold text-text-primary dark:text-text-darkPrimary leading-snug">
                        {item.label}
                      </span>
                      <span className="block text-xs text-text-secondary dark:text-text-darkSecondary mt-0.5 leading-snug line-clamp-2">
                        {item.desc}
                      </span>
                    </div>
                    {visibleSubs.length === 0 && (
                      <ChevronRight size={16} className="text-text-secondary shrink-0" />
                    )}
                  </button>

                  {visibleSubs.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSubMenuSheetItem(item)}
                      aria-label={`Tampilkan sub-menu ${item.label}`}
                      title={`Sub-menu ${item.label}`}
                      className="w-11 h-11 mr-1.5 rounded-xl flex items-center justify-center text-text-secondary dark:text-text-darkSecondary hover:text-primary hover:bg-[#EAF4EF] dark:hover:bg-[#182921] active:scale-95 transition-all shrink-0"
                    >
                      <MoreVertical size={18} />
                    </button>
                  )}
                </div>
              );
            };

            const q = menuSearchQuery.trim().toLowerCase();
            if (q) {
              const matched = allVisibleMenuItems.filter((item) => {
                const visibleSubs = getVisibleSubItems(item, user?.role);
                return (
                  item.label.toLowerCase().includes(q) ||
                  item.desc.toLowerCase().includes(q) ||
                  item.key.toLowerCase().includes(q) ||
                  visibleSubs.some((s) => s.label.toLowerCase().includes(q))
                );
              });
              if (matched.length === 0) {
                return (
                  <div className="bg-white dark:bg-[#121D18] rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] p-6 text-center">
                    <p className="text-sm font-semibold text-text-primary dark:text-text-darkPrimary">Modul &ldquo;{menuSearchQuery}&rdquo; tidak ditemukan</p>
                    <p className="text-xs text-text-secondary mt-1">Coba kata kunci lain atau hapus pencarian.</p>
                  </div>
                );
              }
              return (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {matched.map(renderMobileModuleCard)}
                </div>
              );
            }

            return (
              <>
                {menuSections.map((section) => {
                  const items = getMenuItemsByKeys(section.keys);
                  if (items.length === 0) return null;
                  return (
                    <div key={section.title}>
                      <h3 className="text-xs font-extrabold text-text-secondary dark:text-text-darkSecondary uppercase tracking-wider mb-2.5 px-1">
                        {section.title}
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {items.map(renderMobileModuleCard)}
                      </div>
                    </div>
                  );
                })}

                {uncategorizedItems.length > 0 && (
                  <div>
                    <h3 className="text-xs font-extrabold text-text-secondary dark:text-text-darkSecondary uppercase tracking-wider mb-2.5 px-1">
                      Modul Lainnya
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {uncategorizedItems.map(renderMobileModuleCard)}
                    </div>
                  </div>
                )}
              </>
            );
          })()}
        </div>
      </div>

      <ActionSheet
        isOpen={Boolean(subMenuSheetItem)}
        onClose={() => setSubMenuSheetItem(null)}
        title={subMenuSheetItem?.label || ''}
        subtitle={subMenuSheetItem?.desc}
        items={(() => {
          if (!subMenuSheetItem) return [] as ActionSheetItem[];
          const visibleSubs = getVisibleSubItems(subMenuSheetItem, user?.role);
          const sheetItems: ActionSheetItem[] = visibleSubs.map((sub, idx) => ({
            id: `${subMenuSheetItem.key}-${sub.key}-${idx}`,
            label: sub.label,
            icon: sub.icon,
            variant: (sub.href === subMenuSheetItem.href ? 'primary' : 'default') as 'primary' | 'default',
            onClick: () => {
              setActiveBottomSheet(null);
              setSubMenuSheetItem(null);
              navigate(sub.href);
            },
          }));
          if (!visibleSubs.some((sub) => sub.href === subMenuSheetItem.href)) {
            sheetItems.unshift({
              id: `${subMenuSheetItem.key}-main`,
              label: `Buka Halaman Utama ${subMenuSheetItem.label}`,
              icon: subMenuSheetItem.icon,
              variant: 'primary',
              onClick: () => {
                setActiveBottomSheet(null);
                setSubMenuSheetItem(null);
                navigate(subMenuSheetItem.href);
              },
            });
          }
          return sheetItems;
        })()}
      />

      {/* --- MOBILE BOUNDED PERIOD SWITCHER SHEET (Only for Admin & role with academic-periods permission) --- */}
      {canSwitchPeriod && isPeriodSwitcherOpen && viewingPeriod && periods.length > 0 && (
        <div
          className="md:hidden mp-mobile-overlay-sheet fixed inset-0 z-[2100] flex items-end justify-center p-0 print:hidden"
          onClick={() => setIsPeriodSwitcherOpen(false)}
        >
          <div className="fixed inset-0 bg-black/45 backdrop-blur-[2px]" aria-hidden="true" />
          <div
            id="mobile-period-switcher-sheet"
            role="dialog"
            aria-modal="true"
            aria-label="Pilih Tahun Ajaran dan Semester"
            data-mp-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 w-full max-w-md max-h-[85dvh] bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-3xl shadow-2xl overflow-hidden flex flex-col animate-in slide-in-from-bottom-4 duration-200"
          >
            <div className="pt-2.5 pb-1 flex justify-center shrink-0" aria-hidden="true">
              <div className="h-1.5 w-11 rounded-full bg-gray-300 dark:bg-gray-700" />
            </div>
            <div className="px-4 pt-1 pb-3 border-b border-[#DCE5E0] dark:border-[#273B31] flex items-start justify-between gap-2 bg-[#F8FBF9] dark:bg-[#16241E] shrink-0">
              <div className="min-w-0">
                <h3 className="text-sm font-extrabold text-text-primary dark:text-text-darkPrimary flex items-center gap-1.5">
                  <CalendarRange size={15} className="text-primary shrink-0" />
                  <span>Tahun Ajaran &amp; Semester</span>
                </h3>
                <p className="text-[11px] text-text-secondary dark:text-text-darkSecondary truncate mt-0.5">
                  Aktif sistem: TA {systemActivePeriod?.tahunAjaran} &bull; {systemActivePeriod?.semesterLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsPeriodSwitcherOpen(false)}
                className="w-9 h-9 rounded-xl flex items-center justify-center text-text-secondary hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
                aria-label="Tutup pemilih periode"
              >
                <X size={17} />
              </button>
            </div>

            {isArchiveView && (
              <div className="px-3.5 py-2 bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-800/50 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    resetToSystemActive();
                    setIsPeriodSwitcherOpen(false);
                  }}
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <RotateCcw size={13} />
                  <span>Kembali ke Periode Aktif</span>
                </button>
              </div>
            )}

            <div className="overflow-y-auto custom-scrollbar p-3 space-y-2.5 flex-1 min-h-0">
              {periods.map((yr) => (
                <div
                  key={yr.id}
                  className="rounded-2xl border border-[#E6ECE8] dark:border-[#24362D] bg-[#FCFDFC] dark:bg-[#15221C] p-2.5"
                >
                  <div className="flex items-center justify-between gap-2 px-1 mb-2">
                    <span className="text-xs font-extrabold text-text-primary dark:text-text-darkPrimary">
                      TA {yr.tahunAjaran}
                    </span>
                    {yr.isActive && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300">
                        Tahun Aktif
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {(yr.semesters || []).map((sem) => {
                      const isSelected = viewingPeriod?.semesterId === sem.id;
                      const isSystemActiveSem = systemActivePeriod?.semesterId === sem.id;
                      return (
                        <button
                          key={sem.id}
                          type="button"
                          onClick={() => {
                            setViewingPeriodBySemesterId(sem.id);
                            setIsPeriodSwitcherOpen(false);
                          }}
                          className={`min-h-[44px] px-3 py-2 rounded-xl text-left border transition-all flex items-center justify-between gap-1 ${
                            isSelected
                              ? isSystemActiveSem && !sem.isLocked
                                ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                                : 'bg-amber-600 text-white border-amber-600 shadow-xs'
                              : 'bg-white dark:bg-[#121D18] text-text-primary dark:text-text-darkPrimary border-[#DCE5E0] dark:border-[#273B31] hover:border-emerald-400 dark:hover:border-emerald-600'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold leading-tight truncate flex items-center gap-1">
                              <span>{sem.label}</span>
                              {sem.isLocked && <Lock size={11} className="shrink-0 opacity-90" />}
                            </div>
                            <div
                              className={`text-[10px] leading-tight mt-0.5 truncate ${
                                isSelected
                                  ? 'text-white/90'
                                  : isSystemActiveSem
                                    ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                                    : 'text-text-secondary dark:text-text-darkSecondary'
                              }`}
                            >
                              {isSystemActiveSem ? 'Aktif Sistem' : sem.isLocked ? 'Arsip Terkunci' : 'Arsip'}
                            </div>
                          </div>
                          {isSelected && <Check size={14} className="shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {finalAllowedMenusForRender.includes('academic-periods') && (
              <div className="px-3.5 py-2.5 border-t border-[#DCE5E0] dark:border-[#273B31] bg-[#F8FBF9] dark:bg-[#16241E] shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setIsPeriodSwitcherOpen(false);
                    navigate('/dashboard/academic-periods');
                  }}
                  className="w-full min-h-[40px] rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] text-xs font-bold text-primary hover:underline flex items-center justify-center gap-1"
                >
                  <span>Kelola Master Tahun Ajaran</span>
                  <ChevronRight size={14} />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <ProfileModal
        isOpen={isProfileModalOpen}
        initialView={profileInitialView}
        onClose={() => {
          setIsProfileModalOpen(false);
          setProfileInitialView('main');
        }}
        onLogout={handleLogout}
        canSwitchPeriod={canSwitchPeriod}
        onOpenPeriodSwitcher={openPeriodSwitcher}
      />

      <ExternalAttendanceRealtimeNotifier role={user?.role} />
      <ExternalAttendanceReminderModal userId={user?.id} role={user?.role} />

      {/* CSS for sidebar link hover */}
      <style>{`
        .sidebar-link:not(.sidebar-link-active):hover {
          background-color: rgba(5, 150, 105, 0.06);
        }
        .dark .sidebar-link:not(.sidebar-link-active):hover {
          background-color: rgba(52, 211, 153, 0.08);
        }
      `}</style>
    </div>
  );
};
