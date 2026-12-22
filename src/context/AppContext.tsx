import { createContext, useContext, useEffect, useMemo, useState, ReactNode, useCallback } from 'react';
import { CAD_PLOTS, PROJECT_META } from '../data/cadData';
import {
  AppUserRecord,
  BuyerInquiry,
  Language,
  MergedPlot,
  PlotLiveRecord,
  PlotStatus,
  ProjectSettings,
  UserRole,
} from '../types';

const LANG_KEY = 'dewada_green_lang';

async function apiRequest<T>(
  url: string,
  options: RequestInit & { token?: string | null } = {}
): Promise<T> {
  const { token, headers, ...rest } = options;
  const finalHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((headers as Record<string, string>) || {}),
  };
  if (token) {
    finalHeaders.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(url, { ...rest, headers: finalHeaders });
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) {
    const errMsg =
      data && typeof data === 'object' && 'error' in data && typeof (data as { error?: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `Request failed (${res.status})`;
    throw new Error(errMsg);
  }
  return data as T;
}

interface AppContextValue {
  lang: Language;
  setLang: (l: Language) => void;
  toggleLang: () => void;
  plots: MergedPlot[];
  counts: { available: number; booked: number; sold: number; total: number };
  settings: ProjectSettings;
  user: AppUserRecord | null;
  authReady: boolean;
  needsSetup: boolean;
  isOwner: boolean;
  isAdmin: boolean;
  login: (username: string, password: string) => Promise<void>;
  setupOwner: (username: string, password: string, displayName?: string) => Promise<void>;
  logout: () => void;
  changeMyPassword: (currentPassword: string, newPassword: string) => Promise<void>;
  updatePlot: (plotId: string, patch: { status: PlotStatus; ratePerSqFt: number; notes?: string }) => Promise<void>;
  saveSettings: (next: ProjectSettings) => Promise<void>;
  submitInquiry: (payload: {
    plotId: string;
    plotNumber: string;
    name: string;
    phone: string;
    email?: string;
    preferredDate?: string;
    message?: string;
  }) => Promise<void>;
  inquiries: BuyerInquiry[];
  removeInquiry: (id: string) => Promise<void>;
  users: AppUserRecord[];
  refreshUsers: () => Promise<void>;
  createUser: (payload: {
    username: string;
    password: string;
    displayName?: string;
    role: UserRole;
  }) => Promise<void>;
  updateUser: (
    id: string,
    patch: { displayName?: string; role?: UserRole; active?: boolean; password?: string }
  ) => Promise<void>;
  deleteUser: (id: string) => Promise<void>;
  dataLoaded: boolean;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Language>(() => {
    try {
      const saved = window.localStorage.getItem(LANG_KEY);
      return saved === 'mr' ? 'mr' : 'en';
    } catch {
      return 'en';
    }
  });

  // Bearer token held strictly in React memory (never persisted in localStorage or sessionStorage)
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AppUserRecord | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [needsSetup, setNeedsSetup] = useState(false);

  const [liveMap, setLiveMap] = useState<Record<string, PlotLiveRecord>>({});
  const [dataLoaded, setDataLoaded] = useState(false);
  const [settings, setSettings] = useState<ProjectSettings>({
    projectName: PROJECT_META.defaultName,
    whatsappNumber: PROJECT_META.defaultWhatsapp,
    phoneNumber: PROJECT_META.defaultPhone,
    defaultRatePerSqFt: PROJECT_META.defaultRatePerSqFt,
  });
  const [inquiries, setInquiries] = useState<BuyerInquiry[]>([]);
  const [users, setUsers] = useState<AppUserRecord[]>([]);

  const setLang = useCallback((next: Language) => {
    setLangState(next);
    document.documentElement.lang = next;
    try {
      window.localStorage.setItem(LANG_KEY, next);
    } catch {
      // ignore storage failure
    }
  }, []);

  const toggleLang = useCallback(() => {
    setLang(lang === 'en' ? 'mr' : 'en');
  }, [lang, setLang]);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  // Load public plot statuses & settings (zero login required for buyers)
  const loadPublicState = useCallback(async () => {
    try {
      const data = await apiRequest<{
        plots: Record<string, PlotLiveRecord>;
        settings: Partial<ProjectSettings>;
      }>('/api/public/state');
      if (data.plots && typeof data.plots === 'object') {
        setLiveMap(data.plots);
      }
      if (data.settings) {
        setSettings((prev) => ({
          projectName:
            typeof data.settings.projectName === 'string' && data.settings.projectName.trim()
              ? data.settings.projectName
              : prev.projectName,
          whatsappNumber:
            typeof data.settings.whatsappNumber === 'string' && data.settings.whatsappNumber.trim()
              ? data.settings.whatsappNumber
              : prev.whatsappNumber,
          phoneNumber:
            typeof data.settings.phoneNumber === 'string' && data.settings.phoneNumber.trim()
              ? data.settings.phoneNumber
              : prev.phoneNumber,
          defaultRatePerSqFt:
            typeof data.settings.defaultRatePerSqFt === 'number' &&
            Number.isFinite(data.settings.defaultRatePerSqFt)
              ? data.settings.defaultRatePerSqFt
              : prev.defaultRatePerSqFt,
        }));
      }
    } catch (err) {
      console.warn('Public state fetch warning:', err instanceof Error ? err.message : err);
    } finally {
      setDataLoaded(true);
    }
  }, []);

  const refreshAuthStatus = useCallback(async () => {
    try {
      const status = await apiRequest<{ needsSetup: boolean }>('/api/auth/status');
      setNeedsSetup(Boolean(status.needsSetup));
    } catch {
      setNeedsSetup(false);
    } finally {
      setAuthReady(true);
    }
  }, []);

  useEffect(() => {
    loadPublicState();
    refreshAuthStatus();
  }, [loadPublicState, refreshAuthStatus]);

  const isOwner = Boolean(user && user.role === 'owner' && user.active);
  const isAdmin = Boolean(user && user.active);

  const refreshInquiries = useCallback(async () => {
    if (!token || !isAdmin) {
      setInquiries([]);
      return;
    }
    try {
      const data = await apiRequest<{ inquiries: BuyerInquiry[] }>('/api/inquiries', { token });
      setInquiries(Array.isArray(data.inquiries) ? data.inquiries : []);
    } catch (err) {
      console.warn('Inquiries fetch warning:', err instanceof Error ? err.message : err);
    }
  }, [token, isAdmin]);

  const refreshUsers = useCallback(async () => {
    if (!token || !isOwner) {
      setUsers([]);
      return;
    }
    try {
      const data = await apiRequest<{ users: AppUserRecord[] }>('/api/users', { token });
      setUsers(Array.isArray(data.users) ? data.users : []);
    } catch (err) {
      console.warn('Users fetch warning:', err instanceof Error ? err.message : err);
    }
  }, [token, isOwner]);

  useEffect(() => {
    if (token && isAdmin) {
      refreshInquiries();
    } else {
      setInquiries([]);
    }
  }, [token, isAdmin, refreshInquiries]);

  useEffect(() => {
    if (token && isOwner) {
      refreshUsers();
    } else {
      setUsers([]);
    }
  }, [token, isOwner, refreshUsers]);

  const plots: MergedPlot[] = useMemo(() => {
    return CAD_PLOTS.map((cad) => {
      const live = liveMap[cad.id];
      const status: PlotStatus = live?.status ?? cad.defaultStatus;
      const ratePerSqFt =
        typeof live?.ratePerSqFt === 'number' && Number.isFinite(live.ratePerSqFt)
          ? live.ratePerSqFt
          : settings.defaultRatePerSqFt;
      const notes = live?.notes ?? '';
      return {
        ...cad,
        status,
        ratePerSqFt,
        notes,
        estimatedPriceINR: Math.round(cad.areaSqft * ratePerSqFt),
      };
    });
  }, [liveMap, settings.defaultRatePerSqFt]);

  const counts = useMemo(() => {
    let available = 0;
    let booked = 0;
    let sold = 0;
    for (const p of plots) {
      if (p.status === 'available') available++;
      else if (p.status === 'booked') booked++;
      else sold++;
    }
    return { available, booked, sold, total: plots.length };
  }, [plots]);

  const login = useCallback(async (username: string, password: string) => {
    const res = await apiRequest<{ token: string; user: AppUserRecord }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    setToken(res.token);
    setUser(res.user);
    setNeedsSetup(false);
  }, []);

  const setupOwner = useCallback(async (username: string, password: string, displayName?: string) => {
    const res = await apiRequest<{ token: string; user: AppUserRecord }>('/api/auth/setup', {
      method: 'POST',
      body: JSON.stringify({ username, password, displayName }),
    });
    setToken(res.token);
    setUser(res.user);
    setNeedsSetup(false);
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    setInquiries([]);
    setUsers([]);
  }, []);

  const changeMyPassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      const res = await apiRequest<{ token: string; user: AppUserRecord }>('/api/auth/change-password', {
        method: 'POST',
        token,
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setToken(res.token);
      setUser(res.user);
    },
    [token]
  );

  const updatePlot = useCallback(
    async (plotId: string, patch: { status: PlotStatus; ratePerSqFt: number; notes?: string }) => {
      const res = await apiRequest<{ plot: PlotLiveRecord }>(
        `/api/plots/${encodeURIComponent(plotId)}`,
        {
          method: 'PUT',
          token,
          body: JSON.stringify(patch),
        }
      );
      setLiveMap((prev) => ({ ...prev, [res.plot.plotId]: res.plot }));
    },
    [token]
  );

  const saveSettings = useCallback(
    async (next: ProjectSettings) => {
      const res = await apiRequest<{ settings: ProjectSettings }>('/api/settings', {
        method: 'PUT',
        token,
        body: JSON.stringify(next),
      });
      setSettings(res.settings);
    },
    [token]
  );

  const submitInquiry = useCallback(
    async (input: {
      plotId: string;
      plotNumber: string;
      name: string;
      phone: string;
      email?: string;
      preferredDate?: string;
      message?: string;
    }) => {
      await apiRequest<{ ok: boolean }>('/api/inquiries', {
        method: 'POST',
        body: JSON.stringify({ ...input, language: lang }),
      });
      if (token && isAdmin) {
        refreshInquiries();
      }
    },
    [lang, token, isAdmin, refreshInquiries]
  );

  const removeInquiry = useCallback(
    async (id: string) => {
      await apiRequest<{ ok: boolean }>(`/api/inquiries/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        token,
      });
      setInquiries((prev) => prev.filter((item) => item.id !== id));
    },
    [token]
  );

  const createUser = useCallback(
    async (payload: { username: string; password: string; displayName?: string; role: UserRole }) => {
      const res = await apiRequest<{ user: AppUserRecord }>('/api/users', {
        method: 'POST',
        token,
        body: JSON.stringify(payload),
      });
      setUsers((prev) => [...prev, res.user]);
    },
    [token]
  );

  const updateUser = useCallback(
    async (
      id: string,
      patch: { displayName?: string; role?: UserRole; active?: boolean; password?: string }
    ) => {
      const res = await apiRequest<{ user: AppUserRecord }>(`/api/users/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        token,
        body: JSON.stringify(patch),
      });
      setUsers((prev) => prev.map((u) => (u.id === id ? res.user : u)));
      if (user?.id === id) {
        setUser(res.user);
      }
    },
    [token, user?.id]
  );

  const deleteUser = useCallback(
    async (id: string) => {
      await apiRequest<{ ok: boolean }>(`/api/users/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        token,
      });
      setUsers((prev) => prev.filter((u) => u.id !== id));
    },
    [token]
  );

  return (
    <AppContext.Provider
      value={{
        lang,
        setLang,
        toggleLang,
        plots,
        counts,
        settings,
        user,
        authReady,
        needsSetup,
        isOwner,
        isAdmin,
        login,
        setupOwner,
        logout,
        changeMyPassword,
        updatePlot,
        saveSettings,
        submitInquiry,
        inquiries,
        removeInquiry,
        users,
        refreshUsers,
        createUser,
        updateUser,
        deleteUser,
        dataLoaded,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
