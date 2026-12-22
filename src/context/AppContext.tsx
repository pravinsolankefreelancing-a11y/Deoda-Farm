import { createContext, useContext, useEffect, useMemo, useState, ReactNode, useCallback } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  setDoc,
  addDoc,
  deleteDoc,
  query,
  limit,
  orderBy,
  serverTimestamp,
} from 'firebase/firestore';
import {
  ADMIN_EMAIL,
  DEVELOPER_EMAIL,
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogleLocked,
  testConnection,
} from '../lib/firebase';
import { CAD_PLOTS, PROJECT_META } from '../data/cadData';
import {
  BuyerInquiry,
  CompanyAdminRecord,
  Language,
  MergedPlot,
  PlotLiveRecord,
  PlotStatus,
  ProjectSettings,
} from '../types';

const LANG_KEY = 'dewada_green_lang';

interface AppContextValue {
  lang: Language;
  setLang: (l: Language) => void;
  toggleLang: () => void;
  plots: MergedPlot[];
  counts: { available: number; booked: number; sold: number; total: number };
  settings: ProjectSettings;
  user: User | null;
  authReady: boolean;
  isDeveloper: boolean;
  isAdmin: boolean;
  signInAdmin: () => Promise<void>;
  signOutAdmin: () => Promise<void>;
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
  companyAdmins: CompanyAdminRecord[];
  addCompanyAdmin: (email: string, label?: string) => Promise<void>;
  removeCompanyAdmin: (email: string) => Promise<void>;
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

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isDynamicAdmin, setIsDynamicAdmin] = useState(false);
  const [liveMap, setLiveMap] = useState<Record<string, PlotLiveRecord>>({});
  const [dataLoaded, setDataLoaded] = useState(false);
  const [settings, setSettings] = useState<ProjectSettings>({
    projectName: PROJECT_META.defaultName,
    whatsappNumber: PROJECT_META.defaultWhatsapp,
    phoneNumber: PROJECT_META.defaultPhone,
    defaultRatePerSqFt: PROJECT_META.defaultRatePerSqFt,
  });
  const [inquiries, setInquiries] = useState<BuyerInquiry[]>([]);
  const [companyAdmins, setCompanyAdmins] = useState<CompanyAdminRecord[]>([]);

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
    testConnection();
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const normalizedEmail = user?.email?.toLowerCase() ?? '';
  const isDeveloper = Boolean(user && user.emailVerified && normalizedEmail === DEVELOPER_EMAIL.toLowerCase());
  const isInitialAdmin = Boolean(user && user.emailVerified && normalizedEmail === ADMIN_EMAIL.toLowerCase());

  // Check dynamic company admin allowlist for signed-in verified users
  useEffect(() => {
    let active = true;
    if (!authReady || !user || !user.emailVerified || !normalizedEmail || isDeveloper || isInitialAdmin) {
      setIsDynamicAdmin(false);
      return;
    }
    getDoc(doc(db, 'admin_emails', normalizedEmail))
      .then((snap) => {
        if (active) setIsDynamicAdmin(snap.exists());
      })
      .catch(() => {
        if (active) setIsDynamicAdmin(false);
      });
    return () => {
      active = false;
    };
  }, [authReady, user, normalizedEmail, isDeveloper, isInitialAdmin]);

  const isAdmin = isDeveloper || isInitialAdmin || isDynamicAdmin;

  // Public live plots listener (zero login required for visitors/buyers)
  useEffect(() => {
    const q = query(collection(db, 'plots'), limit(100));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const next: Record<string, PlotLiveRecord> = {};
        snap.forEach((docSnap) => {
          const data = docSnap.data() as PlotLiveRecord;
          if (data.plotId) {
            next[data.plotId] = data;
          }
        });
        setLiveMap(next);
        setDataLoaded(true);
      },
      (err) => {
        console.warn('Plots listener warning:', err.message);
        setDataLoaded(true);
      }
    );
    return unsub;
  }, []);

  // Public settings/main listener
  useEffect(() => {
    const ref = doc(db, 'settings', 'main');
    const unsub = onSnapshot(
      ref,
      (snap) => {
        if (snap.exists()) {
          const d = snap.data() as Partial<ProjectSettings>;
          setSettings((prev) => ({
            projectName: typeof d.projectName === 'string' && d.projectName.trim() ? d.projectName : prev.projectName,
            whatsappNumber:
              typeof d.whatsappNumber === 'string' && d.whatsappNumber.trim()
                ? d.whatsappNumber
                : prev.whatsappNumber,
            phoneNumber:
              typeof d.phoneNumber === 'string' && d.phoneNumber.trim() ? d.phoneNumber : prev.phoneNumber,
            defaultRatePerSqFt:
              typeof d.defaultRatePerSqFt === 'number' && Number.isFinite(d.defaultRatePerSqFt)
                ? d.defaultRatePerSqFt
                : prev.defaultRatePerSqFt,
          }));
        }
      },
      (err) => {
        console.warn('Settings listener warning:', err.message);
      }
    );
    return unsub;
  }, []);

  // Admin-only inquiries live listener
  useEffect(() => {
    if (!authReady || !isAdmin) {
      setInquiries([]);
      return;
    }
    const q = query(collection(db, 'inquiries'), orderBy('createdAt', 'desc'), limit(100));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: BuyerInquiry[] = [];
        snap.forEach((d) => {
          const data = d.data() as Record<string, unknown>;
          const ts = data.createdAt as { toMillis?: () => number } | undefined;
          list.push({
            id: d.id,
            plotId: String(data.plotId ?? ''),
            plotNumber: String(data.plotNumber ?? ''),
            name: String(data.name ?? ''),
            phone: String(data.phone ?? ''),
            email: data.email ? String(data.email) : undefined,
            preferredDate: data.preferredDate ? String(data.preferredDate) : undefined,
            message: data.message ? String(data.message) : undefined,
            language: data.language === 'mr' ? 'mr' : 'en',
            createdAtMillis: ts?.toMillis ? ts.toMillis() : undefined,
          });
        });
        setInquiries(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'inquiries');
      }
    );
    return unsub;
  }, [authReady, isAdmin]);

  // Developer-only live list of company admins
  useEffect(() => {
    if (!authReady || !isDeveloper) {
      setCompanyAdmins([]);
      return;
    }
    const q = query(collection(db, 'admin_emails'), limit(50));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: CompanyAdminRecord[] = [
          {
            email: ADMIN_EMAIL.toLowerCase(),
            label: 'Primary Company Admin',
            addedBy: 'system',
            builtIn: true,
          },
        ];
        snap.forEach((d) => {
          const data = d.data() as Record<string, unknown>;
          const email = String(data.email ?? d.id).toLowerCase();
          if (email === ADMIN_EMAIL.toLowerCase()) return;
          const ts = data.createdAt as { toMillis?: () => number } | undefined;
          list.push({
            email,
            label: data.label ? String(data.label) : undefined,
            addedBy: String(data.addedBy ?? DEVELOPER_EMAIL),
            createdAtMillis: ts?.toMillis ? ts.toMillis() : undefined,
          });
        });
        setCompanyAdmins(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'admin_emails');
      }
    );
    return unsub;
  }, [authReady, isDeveloper]);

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

  const signInAdmin = useCallback(async () => {
    await signInWithGoogleLocked();
  }, []);

  const signOutAdmin = useCallback(async () => {
    await signOut(auth);
  }, []);

  const updatePlot = useCallback(
    async (plotId: string, patch: { status: PlotStatus; ratePerSqFt: number; notes?: string }) => {
      const safeId = plotId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 16);
      const safeRate = Math.max(0, Math.min(1000000, Number(patch.ratePerSqFt) || 0));
      const payload: Record<string, unknown> = {
        plotId: safeId,
        status: patch.status,
        ratePerSqFt: safeRate,
        updatedAt: serverTimestamp(),
      };
      if (patch.notes !== undefined) {
        payload.notes = patch.notes.trim().slice(0, 500);
      }
      try {
        await setDoc(doc(db, 'plots', safeId), payload, { merge: false });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `plots/${safeId}`);
      }
    },
    []
  );

  const saveSettings = useCallback(async (next: ProjectSettings) => {
    const payload = {
      projectName: next.projectName.trim().slice(0, 100),
      whatsappNumber: next.whatsappNumber.trim().slice(0, 20),
      phoneNumber: next.phoneNumber.trim().slice(0, 20),
      defaultRatePerSqFt: Math.max(0, Math.min(1000000, Number(next.defaultRatePerSqFt) || 0)),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'settings', 'main'), payload, { merge: false });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'settings/main');
    }
  }, []);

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
      const payload: Record<string, unknown> = {
        plotId: input.plotId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 16),
        plotNumber: input.plotNumber.trim().slice(0, 16),
        name: input.name.trim().slice(0, 120),
        phone: input.phone.trim().slice(0, 20),
        language: lang,
        createdAt: serverTimestamp(),
      };
      if (input.email?.trim()) payload.email = input.email.trim().slice(0, 160);
      if (input.preferredDate?.trim()) payload.preferredDate = input.preferredDate.trim().slice(0, 32);
      if (input.message?.trim()) payload.message = input.message.trim().slice(0, 1000);

      try {
        await addDoc(collection(db, 'inquiries'), payload);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'inquiries');
      }
    },
    [lang]
  );

  const removeInquiry = useCallback(async (id: string) => {
    try {
      await deleteDoc(doc(db, 'inquiries', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `inquiries/${id}`);
    }
  }, []);

  const addCompanyAdmin = useCallback(async (rawEmail: string, label?: string) => {
    const email = rawEmail.trim().toLowerCase();
    const payload: Record<string, unknown> = {
      email,
      addedBy: DEVELOPER_EMAIL.toLowerCase(),
      createdAt: serverTimestamp(),
    };
    if (label?.trim()) {
      payload.label = label.trim().slice(0, 100);
    }
    try {
      await setDoc(doc(db, 'admin_emails', email), payload, { merge: false });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `admin_emails/${email}`);
    }
  }, []);

  const removeCompanyAdmin = useCallback(async (rawEmail: string) => {
    const email = rawEmail.trim().toLowerCase();
    try {
      await deleteDoc(doc(db, 'admin_emails', email));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `admin_emails/${email}`);
    }
  }, []);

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
        isDeveloper,
        isAdmin,
        signInAdmin,
        signOutAdmin,
        updatePlot,
        saveSettings,
        submitInquiry,
        inquiries,
        removeInquiry,
        companyAdmins,
        addCompanyAdmin,
        removeCompanyAdmin,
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
