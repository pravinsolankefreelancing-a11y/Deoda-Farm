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
  updatePlot: (
    plotId: string,
    patch: { status: PlotStatus; ratePerSqFt: number; color?: string | null; notes?: string }
  ) => Promise<void>;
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
  ghlConfigured: boolean;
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
    contactEmail: '',
    officeHours: '',
    heroKicker: '',
    heroHeadline: '',
    footerTagline: '',
    latitude: PROJECT_META.gps.lat,
    longitude: PROJECT_META.gps.lng,
    googleMapsUrl: '',
    locationTitle: '',
    addressText: `${PROJECT_META.mouza}, ${PROJECT_META.talukaDistrict}`,
    surveyNumber: PROJECT_META.surveyNumber,
    sanctionCode: PROJECT_META.sanctionCode,
    sanctionDate: PROJECT_META.sanctionDate,
    architect: PROJECT_META.architect,
    ownersText: PROJECT_META.owners[0],
    cadPdfUrl: PROJECT_META.cadPdfUrl,
    defaultMapTheme: 'dark',
    showPrices: true,
    colorLegend: {},
  });
  const [inquiries, setInquiries] = useState<BuyerInquiry[]>([]);
  const [ghlConfigured, setGhlConfigured] = useState(false);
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

  useEffect(() => {
    if (settings.projectName) {
      document.title = settings.projectName;
    }
  }, [settings.projectName]);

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
        const s = data.settings;
        setSettings((prev) => ({
          projectName:
            typeof s.projectName === 'string' && s.projectName.trim()
              ? s.projectName
              : prev.projectName,
          whatsappNumber:
            typeof s.whatsappNumber === 'string' && s.whatsappNumber.trim()
              ? s.whatsappNumber
              : prev.whatsappNumber,
          phoneNumber:
            typeof s.phoneNumber === 'string' && s.phoneNumber.trim()
              ? s.phoneNumber
              : prev.phoneNumber,
          defaultRatePerSqFt:
            typeof s.defaultRatePerSqFt === 'number' && Number.isFinite(s.defaultRatePerSqFt)
              ? s.defaultRatePerSqFt
              : prev.defaultRatePerSqFt,
          contactEmail: typeof s.contactEmail === 'string' ? s.contactEmail : prev.contactEmail,
          officeHours: typeof s.officeHours === 'string' ? s.officeHours : prev.officeHours,
          heroKicker: typeof s.heroKicker === 'string' ? s.heroKicker : prev.heroKicker,
          heroHeadline: typeof s.heroHeadline === 'string' ? s.heroHeadline : prev.heroHeadline,
          footerTagline: typeof s.footerTagline === 'string' ? s.footerTagline : prev.footerTagline,
          latitude:
            typeof s.latitude === 'number' && Number.isFinite(s.latitude) ? s.latitude : prev.latitude,
          longitude:
            typeof s.longitude === 'number' && Number.isFinite(s.longitude) ? s.longitude : prev.longitude,
          googleMapsUrl: typeof s.googleMapsUrl === 'string' ? s.googleMapsUrl : prev.googleMapsUrl,
          locationTitle: typeof s.locationTitle === 'string' ? s.locationTitle : prev.locationTitle,
          addressText: typeof s.addressText === 'string' ? s.addressText : prev.addressText,
          surveyNumber: typeof s.surveyNumber === 'string' ? s.surveyNumber : prev.surveyNumber,
          sanctionCode: typeof s.sanctionCode === 'string' ? s.sanctionCode : prev.sanctionCode,
          sanctionDate: typeof s.sanctionDate === 'string' ? s.sanctionDate : prev.sanctionDate,
          architect: typeof s.architect === 'string' ? s.architect : prev.architect,
          ownersText: typeof s.ownersText === 'string' ? s.ownersText : prev.ownersText,
          cadPdfUrl: typeof s.cadPdfUrl === 'string' && s.cadPdfUrl.trim() ? s.cadPdfUrl : prev.cadPdfUrl,
          defaultMapTheme: s.defaultMapTheme === 'light' ? 'light' : 'dark',
          showPrices: s.showPrices !== false,
          colorLegend:
            s.colorLegend && typeof s.colorLegend === 'object' && !Array.isArray(s.colorLegend)
              ? (s.colorLegend as Record<string, string>)
              : prev.colorLegend ?? {},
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
      const data = await apiRequest<{ inquiries: BuyerInquiry[]; ghlConfigured?: boolean }>('/api/inquiries', { token });
      setInquiries(Array.isArray(data.inquiries) ? data.inquiries : []);
      setGhlConfigured(Boolean(data.ghlConfigured));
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
      const color = typeof live?.color === 'string' && live.color.trim() ? live.color.trim() : undefined;
      return {
        ...cad,
        status,
        ratePerSqFt,
        color,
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
    async (
      plotId: string,
      patch: { status: PlotStatus; ratePerSqFt: number; color?: string | null; notes?: string }
    ) => {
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
        ghlConfigured,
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
