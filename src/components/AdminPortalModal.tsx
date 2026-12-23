import { useEffect, useMemo, useState, FormEvent } from 'react';
import {
  X,
  Shield,
  LogOut,
  Trash2,
  Search,
  Check,
  UserPlus,
  KeyRound,
  ArrowLeft,
  Power,
  Users,
  Tag,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getT } from '../data/translations';
import { MapTheme, PlotStatus, UserRole } from '../types';
import { formatNumber } from '../utils/formatters';
import {
  getConfiguredPlotColors,
  getPlotColorMeaning,
  normalizeColorHex,
  STANDARD_PLOT_COLORS,
} from '../utils/plotColors';

interface AdminPortalModalProps {
  onClose?: () => void;
  fullPage?: boolean;
  onGoHome?: () => void;
  onOpenFullPage?: () => void;
}

const USERNAME_RE = /^[a-z0-9._%+\-@]{3,120}$/;

export function AdminPortalModal({
  onClose,
  fullPage = false,
  onGoHome,
  onOpenFullPage,
}: AdminPortalModalProps) {
  const {
    lang,
    toggleLang,
    plots,
    settings,
    user,
    authReady,
    needsSetup,
    setupTokenRequired,
    setupDisabledInProd,
    isOwner,
    isAdmin,
    login,
    setupOwner,
    logout,
    changeMyPassword,
    updatePlot,
    saveSettings,
    inquiries,
    ghlConfigured,
    removeInquiry,
    users,
    createUser,
    updateUser,
    deleteUser,
  } = useApp();
  const t = getT(lang);

  const [tab, setTab] = useState<'inventory' | 'inquiries' | 'settings' | 'users' | 'password'>('inventory');

  // Login / First-run setup form
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [setupDisplayName, setSetupDisplayName] = useState('');
  const [setupToken, setSetupToken] = useState('');
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState('');

  // Inventory tab state
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | PlotStatus>('all');
  const [colorFilter, setColorFilter] = useState<string>('all');
  const [showLegendEditor, setShowLegendEditor] = useState(false);
  const [legendDraft, setLegendDraft] = useState<Record<string, string>>(settings.colorLegend ?? {});
  const [legendSaving, setLegendSaving] = useState(false);
  const [legendSaved, setLegendSaved] = useState(false);
  const [legendErr, setLegendErr] = useState('');
  const [rateDrafts, setRateDrafts] = useState<Record<string, string>>({});
  const [savingPlotId, setSavingPlotId] = useState<string | null>(null);
  const [savedPlotId, setSavedPlotId] = useState<string | null>(null);

  // Settings tab state
  const [projName, setProjName] = useState(settings.projectName);
  const [waNum, setWaNum] = useState(settings.whatsappNumber);
  const [phNum, setPhNum] = useState(settings.phoneNumber);
  const [defRate, setDefRate] = useState(String(settings.defaultRatePerSqFt));
  const [contactEmail, setContactEmail] = useState(settings.contactEmail ?? '');
  const [officeHours, setOfficeHours] = useState(settings.officeHours ?? '');
  const [heroKicker, setHeroKicker] = useState(settings.heroKicker ?? '');
  const [heroHeadline, setHeroHeadline] = useState(settings.heroHeadline ?? '');
  const [footerTagline, setFooterTagline] = useState(settings.footerTagline ?? '');
  const [latStr, setLatStr] = useState(String(settings.latitude));
  const [lngStr, setLngStr] = useState(String(settings.longitude));
  const [googleMapsUrl, setGoogleMapsUrl] = useState(settings.googleMapsUrl ?? '');
  const [locationTitle, setLocationTitle] = useState(settings.locationTitle ?? '');
  const [addressText, setAddressText] = useState(settings.addressText ?? '');
  const [surveyNumber, setSurveyNumber] = useState(settings.surveyNumber ?? '');
  const [sanctionCode, setSanctionCode] = useState(settings.sanctionCode ?? '');
  const [sanctionDate, setSanctionDate] = useState(settings.sanctionDate ?? '');
  const [architect, setArchitect] = useState(settings.architect ?? '');
  const [ownersText, setOwnersText] = useState(settings.ownersText ?? '');
  const [cadPdfUrl, setCadPdfUrl] = useState(settings.cadPdfUrl ?? '');
  const [reraNumber, setReraNumber] = useState(settings.reraNumber ?? '');
  const [reraQrUrl, setReraQrUrl] = useState(settings.reraQrUrl ?? '');
  const [reraWebsiteUrl, setReraWebsiteUrl] = useState(
    settings.reraWebsiteUrl ?? 'https://maharera.maharashtra.gov.in'
  );
  const [defaultMapTheme, setDefaultMapTheme] = useState<MapTheme>(settings.defaultMapTheme ?? 'dark');
  const [showPrices, setShowPrices] = useState<boolean>(settings.showPrices !== false);
  const [settingsSaved, setSettingsSaved] = useState(false);
  const [settingsErr, setSettingsErr] = useState('');

  // User Management table state (Owner only)
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('admin');
  const [creatingUser, setCreatingUser] = useState(false);
  const [userMsg, setUserMsg] = useState('');
  const [userErr, setUserErr] = useState('');
  const [resetUserId, setResetUserId] = useState<string | null>(null);
  const [resetPasswordVal, setResetPasswordVal] = useState('');
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  // Change my password state
  const [currentPwd, setCurrentPwd] = useState('');
  const [nextPwd, setNextPwd] = useState('');
  const [pwdSaving, setPwdSaving] = useState(false);
  const [pwdMsg, setPwdMsg] = useState('');
  const [pwdErr, setPwdErr] = useState('');

  useEffect(() => {
    setProjName(settings.projectName);
    setWaNum(settings.whatsappNumber);
    setPhNum(settings.phoneNumber);
    setDefRate(String(settings.defaultRatePerSqFt));
    setContactEmail(settings.contactEmail ?? '');
    setOfficeHours(settings.officeHours ?? '');
    setHeroKicker(settings.heroKicker ?? '');
    setHeroHeadline(settings.heroHeadline ?? '');
    setFooterTagline(settings.footerTagline ?? '');
    setLatStr(String(settings.latitude));
    setLngStr(String(settings.longitude));
    setGoogleMapsUrl(settings.googleMapsUrl ?? '');
    setLocationTitle(settings.locationTitle ?? '');
    setAddressText(settings.addressText ?? '');
    setSurveyNumber(settings.surveyNumber ?? '');
    setSanctionCode(settings.sanctionCode ?? '');
    setSanctionDate(settings.sanctionDate ?? '');
    setArchitect(settings.architect ?? '');
    setOwnersText(settings.ownersText ?? '');
    setCadPdfUrl(settings.cadPdfUrl ?? '');
    setReraNumber(settings.reraNumber ?? '');
    setReraQrUrl(settings.reraQrUrl ?? '');
    setReraWebsiteUrl(settings.reraWebsiteUrl ?? 'https://maharera.maharashtra.gov.in');
    setDefaultMapTheme(settings.defaultMapTheme ?? 'dark');
    setShowPrices(settings.showPrices !== false);
    setLegendDraft(settings.colorLegend ?? {});
  }, [settings]);

  const configuredColors = useMemo(
    () => getConfiguredPlotColors(settings.colorLegend),
    [settings.colorLegend]
  );

  const filteredPlots = useMemo(() => {
    const q = search.trim().toLowerCase();
    return plots.filter((p) => {
      if (filter !== 'all' && p.status !== filter) return false;
      if (colorFilter === 'none' && p.color) return false;
      if (
        colorFilter !== 'all' &&
        colorFilter !== 'none' &&
        normalizeColorHex(p.color) !== colorFilter
      ) {
        return false;
      }
      if (!q) return true;
      const colorText = p.color
        ? getPlotColorMeaning(p.color, lang, settings.colorLegend).toLowerCase()
        : '';
      return p.plotNumber.toLowerCase().includes(q) || (colorText && colorText.includes(q));
    });
  }, [plots, search, filter, colorFilter, lang, settings.colorLegend]);

  const handleAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (signingIn) return;
    setAuthError('');
    const uname = loginUsername.trim().toLowerCase();
    if (!USERNAME_RE.test(uname)) {
      setAuthError(needsSetup ? t.admin.invalidUsername : t.admin.loginErr);
      return;
    }
    if (needsSetup) {
      if (loginPassword.length < 10) {
        setAuthError(t.admin.invalidPassword);
        return;
      }
      if (setupTokenRequired && !setupToken.trim()) {
        setAuthError(t.admin.setupTokenPlaceholder);
        return;
      }
    } else if (loginPassword.length < 1) {
      setAuthError(t.admin.loginErr);
      return;
    }
    setSigningIn(true);
    try {
      if (needsSetup) {
        await setupOwner(
          uname,
          loginPassword,
          setupDisplayName.trim() || undefined,
          setupToken.trim() || undefined
        );
        setSetupDisplayName('');
        setSetupToken('');
      } else {
        await login(uname, loginPassword);
      }
      setLoginPassword('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : t.admin.loginErr);
    } finally {
      setSigningIn(false);
    }
  };

  const handleStatusChange = async (
    plotId: string,
    status: PlotStatus,
    currentRate: number,
    notes: string,
    color?: string
  ) => {
    setSavingPlotId(plotId);
    try {
      await updatePlot(plotId, { status, ratePerSqFt: currentRate, notes, color: color ?? null });
      setSavedPlotId(plotId);
      setTimeout(() => setSavedPlotId((prev) => (prev === plotId ? null : prev)), 1500);
    } finally {
      setSavingPlotId(null);
    }
  };

  const handleRateSave = async (
    plotId: string,
    status: PlotStatus,
    fallbackRate: number,
    notes: string,
    color?: string
  ) => {
    const draft = rateDrafts[plotId];
    const parsed = draft !== undefined ? Number(draft) : fallbackRate;
    if (!Number.isFinite(parsed) || parsed < 0) return;
    setSavingPlotId(plotId);
    try {
      await updatePlot(plotId, { status, ratePerSqFt: parsed, notes, color: color ?? null });
      setSavedPlotId(plotId);
      setTimeout(() => setSavedPlotId((prev) => (prev === plotId ? null : prev)), 1500);
    } finally {
      setSavingPlotId(null);
    }
  };

  const handleColorChange = async (
    plotId: string,
    status: PlotStatus,
    currentRate: number,
    notes: string,
    color: string | null
  ) => {
    setSavingPlotId(plotId);
    try {
      await updatePlot(plotId, { status, ratePerSqFt: currentRate, notes, color });
      setSavedPlotId(plotId);
      setTimeout(() => setSavedPlotId((prev) => (prev === plotId ? null : prev)), 1500);
    } finally {
      setSavingPlotId(null);
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    setSettingsErr('');
    const lat = Number(latStr);
    const lng = Number(lngStr);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
      setSettingsErr('Latitude must be between -90 and 90.');
      return;
    }
    if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
      setSettingsErr('Longitude must be between -180 and 180.');
      return;
    }
    try {
      await saveSettings({
        projectName: projName,
        whatsappNumber: waNum,
        phoneNumber: phNum,
        defaultRatePerSqFt: Number(defRate) || settings.defaultRatePerSqFt,
        contactEmail,
        officeHours,
        heroKicker,
        heroHeadline,
        footerTagline,
        latitude: lat,
        longitude: lng,
        googleMapsUrl,
        locationTitle,
        addressText,
        surveyNumber,
        sanctionCode,
        sanctionDate,
        architect,
        ownersText,
        cadPdfUrl,
        reraNumber,
        reraQrUrl,
        reraWebsiteUrl,
        defaultMapTheme,
        showPrices,
        colorLegend: legendDraft,
      });
      setSettingsSaved(true);
      setTimeout(() => setSettingsSaved(false), 2500);
    } catch (err) {
      setSettingsErr(err instanceof Error ? err.message : 'Failed to save settings.');
    }
  };

  const handleSaveColorLegend = async (e: FormEvent) => {
    e.preventDefault();
    setLegendErr('');
    setLegendSaving(true);
    try {
      const cleaned: Record<string, string> = {};
      for (const swatch of STANDARD_PLOT_COLORS) {
        const key = swatch.hex.toLowerCase();
        const val = (legendDraft[key] ?? '').trim().slice(0, 60);
        if (val) cleaned[key] = val;
      }
      await saveSettings({
        ...settings,
        colorLegend: cleaned,
      });
      setLegendSaved(true);
      setTimeout(() => setLegendSaved(false), 2500);
    } catch (err) {
      setLegendErr(err instanceof Error ? err.message : 'Failed to save color meanings.');
    } finally {
      setLegendSaving(false);
    }
  };

  const handleCreateUser = async (e: FormEvent) => {
    e.preventDefault();
    setUserErr('');
    setUserMsg('');
    const uname = newUsername.trim().toLowerCase();
    if (!USERNAME_RE.test(uname)) {
      setUserErr(t.admin.invalidUsername);
      return;
    }
    if (newPassword.length < 10) {
      setUserErr(t.admin.invalidPassword);
      return;
    }
    setCreatingUser(true);
    try {
      await createUser({
        username: uname,
        password: newPassword,
        displayName: newDisplayName.trim() || undefined,
        role: newRole,
      });
      setNewUsername('');
      setNewPassword('');
      setNewDisplayName('');
      setNewRole('admin');
      setUserMsg(t.admin.userCreated);
      setTimeout(() => setUserMsg(''), 3000);
    } catch (err) {
      setUserErr(err instanceof Error ? err.message : 'Failed to create user.');
    } finally {
      setCreatingUser(false);
    }
  };

  const handleToggleActive = async (targetId: string, currentlyActive: boolean) => {
    setUserErr('');
    setBusyUserId(targetId);
    try {
      await updateUser(targetId, { active: !currentlyActive });
    } catch (err) {
      setUserErr(err instanceof Error ? err.message : 'Failed to update user status.');
    } finally {
      setBusyUserId(null);
    }
  };

  const handleResetPassword = async (targetId: string) => {
    setUserErr('');
    if (resetPasswordVal.length < 10) {
      setUserErr(t.admin.invalidPassword);
      return;
    }
    setBusyUserId(targetId);
    try {
      await updateUser(targetId, { password: resetPasswordVal });
      setResetUserId(null);
      setResetPasswordVal('');
      setUserMsg(t.admin.pwdUpdated);
      setTimeout(() => setUserMsg(''), 2500);
    } catch (err) {
      setUserErr(err instanceof Error ? err.message : 'Failed to reset password.');
    } finally {
      setBusyUserId(null);
    }
  };

  const handleDeleteUser = async (targetId: string) => {
    setUserErr('');
    setBusyUserId(targetId);
    try {
      await deleteUser(targetId);
    } catch (err) {
      setUserErr(err instanceof Error ? err.message : 'Failed to delete user.');
    } finally {
      setBusyUserId(null);
    }
  };

  const handleChangeMyPassword = async (e: FormEvent) => {
    e.preventDefault();
    setPwdErr('');
    setPwdMsg('');
    if (nextPwd.length < 10) {
      setPwdErr(t.admin.invalidPassword);
      return;
    }
    setPwdSaving(true);
    try {
      await changeMyPassword(currentPwd, nextPwd);
      setCurrentPwd('');
      setNextPwd('');
      setPwdMsg(t.admin.pwdUpdated);
      setTimeout(() => setPwdMsg(''), 3000);
    } catch (err) {
      setPwdErr(err instanceof Error ? err.message : 'Failed to update password.');
    } finally {
      setPwdSaving(false);
    }
  };

  const shellContent = (
    <div
      className={
        fullPage
          ? 'w-full min-h-screen flex flex-col bg-[#F5F3ED] text-[#172B25]'
          : 'w-full max-w-5xl max-h-[90vh] flex flex-col bg-white border border-[#DDD5C7] rounded-2xl overflow-hidden shadow-2xl'
      }
      onClick={fullPage ? undefined : (e) => e.stopPropagation()}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-4 px-6 py-4 bg-white border-b border-[#DDD5C7]">
        <div className="flex items-center gap-3 min-w-0">
          {fullPage && onGoHome && (
            <button
              type="button"
              onClick={onGoHome}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DDD5C7] text-xs text-[#333B35] hover:text-[#172B25] hover:border-[#172B25] cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.admin.backHome}</span>
            </button>
          )}
          <Shield className="w-5 h-5 text-[#1F7A4D] shrink-0" />
          <div className="min-w-0">
            <h2 className="text-xl font-normal text-[#172B25] font-display truncate">
              {settings.projectName} · {t.admin.title}
            </h2>
            <p className="text-xs text-[#61655F] truncate">{t.admin.subtitle}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {fullPage && (
            <button
              type="button"
              onClick={toggleLang}
              className="px-2.5 py-1.5 rounded-lg border border-[#DDD5C7] text-xs font-semibold text-[#333B35] hover:text-[#172B25] hover:border-[#172B25] cursor-pointer"
            >
              {lang === 'en' ? 'मराठी' : 'EN'}
            </button>
          )}
          {!fullPage && onOpenFullPage && (
            <button
              type="button"
              onClick={onOpenFullPage}
              className="hidden sm:inline-flex items-center px-3 py-1.5 rounded-lg border border-[#DDD5C7] text-xs text-[#333B35] hover:text-[#172B25] hover:border-[#172B25] cursor-pointer"
            >
              {t.admin.openFullLogin}
            </button>
          )}
          {user && (
            <button
              type="button"
              onClick={logout}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DDD5C7] text-xs text-[#333B35] hover:text-[#172B25] hover:border-[#172B25] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{t.admin.signOut}</span>
            </button>
          )}
          {!fullPage && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="w-9 h-9 rounded-lg border border-[#DDD5C7] text-[#333B35] hover:text-[#172B25] hover:border-[#172B25] flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Auth Gate — Simple Username & Password (or First-Run Owner Setup) */}
      {!isAdmin ? (
        <div className="flex-1 flex flex-col items-center justify-center p-8 sm:p-12">
          <div className="w-full max-w-sm rounded-2xl bg-white border border-[#DDD5C7] p-7 space-y-5 shadow-xl">
            <div className="flex flex-col items-center text-center space-y-2">
              <div className="w-12 h-12 rounded-xl bg-[#EDF6F0] border border-[#1F7A4D]/40 flex items-center justify-center">
                <KeyRound className="w-6 h-6 text-[#1F7A4D]" />
              </div>
              <h3 className="text-2xl font-normal text-[#172B25] font-display">
                {needsSetup ? t.admin.setupTitle : t.admin.signInTitle}
              </h3>
              <p className="text-xs text-[#61655F] leading-relaxed">
                {needsSetup ? t.admin.setupDesc : t.admin.signInDesc}
              </p>
            </div>

            {!authReady ? (
              <div className="text-center text-xs text-[#61655F] py-4">Loading...</div>
            ) : needsSetup && setupDisabledInProd ? (
              <p className="text-xs text-[#7A5415] bg-[#FDF3E3] border border-[#C98A2E]/40 rounded-lg px-3.5 py-3 leading-relaxed">
                {t.admin.setupDisabledProdMsg}
              </p>
            ) : (
              <form onSubmit={handleAuthSubmit} className="space-y-3.5">
                <div>
                  <label className="block text-xs text-[#61655F] mb-1">{t.admin.usernameLabel}</label>
                  <input
                    type="text"
                    required
                    autoComplete="username"
                    value={loginUsername}
                    onChange={(e) => setLoginUsername(e.target.value)}
                    placeholder={t.admin.usernamePlaceholder}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#F5F3ED] border border-[#DDD5C7] text-sm text-[#172B25] font-mono-num placeholder-[#85877F] focus:outline-none focus:border-[#172B25]"
                  />
                </div>

                {needsSetup && (
                  <div>
                    <label className="block text-xs text-[#61655F] mb-1">{t.admin.displayNameLabel}</label>
                    <input
                      type="text"
                      value={setupDisplayName}
                      onChange={(e) => setSetupDisplayName(e.target.value)}
                      placeholder={t.admin.displayNamePlaceholder}
                      maxLength={80}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#F5F3ED] border border-[#DDD5C7] text-sm text-[#172B25] placeholder-[#85877F] focus:outline-none focus:border-[#172B25]"
                    />
                  </div>
                )}

                {needsSetup && setupTokenRequired && (
                  <div>
                    <label className="block text-xs text-[#61655F] mb-1">{t.admin.setupTokenLabel}</label>
                    <input
                      type="password"
                      required
                      value={setupToken}
                      onChange={(e) => setSetupToken(e.target.value)}
                      placeholder={t.admin.setupTokenPlaceholder}
                      autoComplete="off"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#F5F3ED] border border-[#DDD5C7] text-sm text-[#172B25] placeholder-[#85877F] focus:outline-none focus:border-[#172B25]"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs text-[#61655F] mb-1">{t.admin.passwordLabel}</label>
                  <input
                    type="password"
                    required
                    autoComplete={needsSetup ? 'new-password' : 'current-password'}
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder={needsSetup ? t.admin.passwordPlaceholder : '••••••••••'}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#F5F3ED] border border-[#DDD5C7] text-sm text-[#172B25] placeholder-[#85877F] focus:outline-none focus:border-[#172B25]"
                  />
                </div>

                {authError && (
                  <p className="text-xs text-[#C0392B] bg-[#FDF0EE] border border-[#C0392B]/35 rounded-lg px-3 py-2">
                    {authError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={signingIn}
                  className="w-full py-2.5 rounded-lg bg-[#172B25] hover:bg-[#254638] text-[#F5F3ED] font-semibold text-sm transition-colors cursor-pointer disabled:opacity-60"
                >
                  {signingIn
                    ? needsSetup
                      ? t.admin.settingUp
                      : t.admin.signingIn
                    : needsSetup
                      ? t.admin.setupBtn
                      : t.admin.signInBtn}
                </button>
              </form>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* Admin Tab Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3 bg-[#FAF8F3] border-b border-[#DDD5C7]">
            <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#EBE5D9] border border-[#DDD5C7]">
              <button
                type="button"
                onClick={() => setTab('inventory')}
                className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  tab === 'inventory' ? 'bg-[#172B25] text-[#F5F3ED]' : 'text-[#333B35] hover:text-[#172B25]'
                }`}
              >
                {t.admin.tabInventory}
              </button>
              <button
                type="button"
                onClick={() => setTab('inquiries')}
                className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  tab === 'inquiries' ? 'bg-[#172B25] text-[#F5F3ED]' : 'text-[#333B35] hover:text-[#172B25]'
                }`}
              >
                {t.admin.tabInquiries} ({inquiries.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('settings')}
                className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  tab === 'settings' ? 'bg-[#172B25] text-[#F5F3ED]' : 'text-[#333B35] hover:text-[#172B25]'
                }`}
              >
                {t.admin.tabSettings}
              </button>
              {isOwner && (
                <button
                  type="button"
                  onClick={() => setTab('users')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    tab === 'users' ? 'bg-[#172B25] text-[#F5F3ED]' : 'text-[#333B35] hover:text-[#172B25]'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>
                    {t.admin.tabAdmins} ({users.length})
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setTab('password')}
                className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  tab === 'password' ? 'bg-[#172B25] text-[#F5F3ED]' : 'text-[#333B35] hover:text-[#172B25]'
                }`}
              >
                {t.admin.tabPassword}
              </button>
            </div>
            <div className="hidden sm:flex items-center gap-2 text-xs font-mono-num text-[#61655F]">
              <span className="text-[#1F7A4D]">
                {user?.role === 'owner' ? t.admin.roleOwner : t.admin.roleAdmin} ·
              </span>
              <span>{user?.username}</span>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-6">
            {/* INVENTORY TAB */}
            {tab === 'inventory' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[#85877F] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder={t.mapSection.locatePlaceholder}
                      className="pl-8 pr-3 py-2 rounded-lg bg-[#F5F3ED] border border-[#DDD5C7] text-xs text-[#172B25] focus:outline-none focus:border-[#172B25] w-44"
                    />
                  </div>
                  <select
                    value={filter}
                    onChange={(e) => setFilter(e.target.value as 'all' | PlotStatus)}
                    className="px-3 py-2 rounded-lg bg-[#F5F3ED] border border-[#DDD5C7] text-xs text-[#172B25] focus:outline-none focus:border-[#172B25]"
                  >
                    <option value="all">{t.schedule.filterAll}</option>
                    <option value="available">{t.status.available}</option>
                    <option value="booked">{t.status.booked}</option>
                    <option value="sold">{t.status.sold}</option>
                  </select>
                  <select
                    value={colorFilter}
                    onChange={(e) => setColorFilter(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-[#F5F3ED] border border-[#DDD5C7] text-xs text-[#172B25] focus:outline-none focus:border-[#172B25]"
                  >
                    <option value="all">{t.admin.filterAllColors}</option>
                    <option value="none">{t.admin.defaultColor}</option>
                    {configuredColors.map((sw) => {
                      const hex = sw.hex.toLowerCase();
                      const count = plots.filter((p) => normalizeColorHex(p.color) === hex).length;
                      const label = getPlotColorMeaning(hex, lang, settings.colorLegend);
                      return (
                        <option key={hex} value={hex}>
                          {label} ({count})
                        </option>
                      );
                    })}
                  </select>
                  <button
                    type="button"
                    onClick={() => setShowLegendEditor((v) => !v)}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                      showLegendEditor
                        ? 'bg-[#172B25] text-[#F5F3ED] border-[#172B25]'
                        : 'bg-[#F5F3ED] border-[#DDD5C7] text-[#333B35] hover:border-[#172B25]'
                    }`}
                  >
                    <Tag className="w-3.5 h-3.5" />
                    <span>{t.admin.colorLegendBtn}</span>
                  </button>
                </div>

                {showLegendEditor && (
                  <form
                    onSubmit={handleSaveColorLegend}
                    className="rounded-xl bg-[#EBE5D9] border border-[#DDD5C7] p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="text-xs font-bold text-[#172B25]">{t.admin.colorLegendTitle}</h3>
                        <p className="text-[11px] text-[#61655F] mt-0.5">{t.admin.colorLegendHint}</p>
                      </div>
                      <button
                        type="submit"
                        disabled={legendSaving}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#172B25] hover:bg-[#254638] text-[#F5F3ED] text-xs font-semibold cursor-pointer disabled:opacity-60"
                      >
                        {legendSaved ? <Check className="w-3.5 h-3.5" /> : null}
                        <span>{legendSaved ? t.admin.saved : t.admin.saveColorLegend}</span>
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                      {STANDARD_PLOT_COLORS.map((swatch) => {
                        const key = swatch.hex.toLowerCase();
                        return (
                          <div key={key} className="flex items-center gap-2">
                            <span
                              className="w-4 h-4 rounded-sm shrink-0 border border-[#172B25]/20"
                              style={{ backgroundColor: swatch.hex }}
                              title={lang === 'mr' ? swatch.labelMr : swatch.labelEn}
                            />
                            <input
                              type="text"
                              maxLength={60}
                              value={legendDraft[key] ?? ''}
                              onChange={(e) =>
                                setLegendDraft((prev) => ({ ...prev, [key]: e.target.value }))
                              }
                              placeholder={lang === 'mr' ? swatch.labelMr : swatch.labelEn}
                              aria-label={`${swatch.labelEn} ${t.admin.colorLegendPlaceholder}`}
                              className="w-full min-w-0 px-2.5 py-1.5 rounded-md bg-[#F5F3ED] border border-[#DDD5C7] text-xs text-[#172B25] placeholder-[#85877F] focus:outline-none focus:border-[#172B25]"
                            />
                          </div>
                        );
                      })}
                    </div>
                    {legendErr && <p className="text-xs text-[#C0392B]">{legendErr}</p>}
                  </form>
                )}

                <div className="rounded-xl border border-[#DDD5C7] overflow-x-auto">
                  <table className="w-full text-xs text-left whitespace-nowrap">
                    <thead className="bg-[#EBE5D9] text-[#61655F] border-b border-[#DDD5C7]">
                      <tr>
                        <th className="px-4 py-3 font-semibold">{t.schedule.colPlot}</th>
                        <th className="px-4 py-3 font-semibold text-right">{t.schedule.colSqft}</th>
                        <th className="px-4 py-3 font-semibold">{t.admin.ratePlaceholder}</th>
                        <th className="px-4 py-3 font-semibold">{t.schedule.colStatus}</th>
                        <th className="px-4 py-3 font-semibold">{t.admin.colColor}</th>
                        <th className="px-4 py-3 font-semibold text-right">Sync</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EBE5D9]">
                      {filteredPlots.map((p) => {
                        const draftVal = rateDrafts[p.id] ?? String(p.ratePerSqFt);
                        const isSaving = savingPlotId === p.id;
                        const isSaved = savedPlotId === p.id;
                        return (
                          <tr key={p.id} className="hover:bg-[#FAF8F3]">
                            <td className="px-4 py-2.5 font-mono-num font-bold text-[#172B25]">{p.plotNumber}</td>
                            <td className="px-4 py-2.5 text-right font-mono-num text-[#333B35]">
                              {formatNumber(p.areaSqft, 0)}
                            </td>
                            <td className="px-4 py-2.5">
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="number"
                                  min={0}
                                  value={draftVal}
                                  onChange={(e) =>
                                    setRateDrafts((prev) => ({ ...prev, [p.id]: e.target.value }))
                                  }
                                  className="w-24 px-2 py-1 rounded bg-[#F5F3ED] border border-[#DDD5C7] text-xs text-[#172B25] font-mono-num focus:outline-none focus:border-[#172B25]"
                                />
                                <button
                                  type="button"
                                  disabled={isSaving}
                                  onClick={() => handleRateSave(p.id, p.status, p.ratePerSqFt, p.notes, p.color)}
                                  className="px-2 py-1 rounded bg-[#EBE5D9] hover:bg-[#DDD5C7] text-[#333B35] text-[11px] font-medium cursor-pointer"
                                >
                                  {t.admin.saveRate}
                                </button>
                              </div>
                            </td>
                            <td className="px-4 py-2.5">
                              <div className="flex items-center gap-1">
                                {(['available', 'booked', 'sold'] as const).map((st) => {
                                  const active = p.status === st;
                                  const cls = active
                                    ? st === 'available'
                                      ? 'bg-[#172B25] text-[#F5F3ED]'
                                      : st === 'booked'
                                        ? 'bg-[#C98A2E] text-[#F5F3ED]'
                                        : 'bg-[#C0392B] text-[#172B25]'
                                    : 'bg-white text-[#61655F] hover:text-[#172B25] border border-[#DDD5C7]';
                                  return (
                                    <button
                                      key={st}
                                      type="button"
                                      disabled={isSaving}
                                      onClick={() => handleStatusChange(p.id, st, p.ratePerSqFt, p.notes, p.color)}
                                      className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-colors cursor-pointer ${cls}`}
                                    >
                                      {t.status[st]}
                                    </button>
                                  );
                                })}
                              </div>
                            </td>
                            <td className="px-4 py-2.5">
                              {configuredColors.length === 0 ? (
                                <button
                                  type="button"
                                  onClick={() => setShowLegendEditor(true)}
                                  className="text-[11px] text-[#61655F] hover:text-[#172B25] underline underline-offset-2 cursor-pointer"
                                >
                                  {t.admin.noColorMeaningsHint}
                                </button>
                              ) : (
                                <div className="flex items-center gap-1">
                                  {configuredColors.map((swatch) => {
                                    const isSelected = p.color?.toLowerCase() === swatch.hex.toLowerCase();
                                    return (
                                      <button
                                        key={swatch.hex}
                                        type="button"
                                        disabled={isSaving}
                                        title={getPlotColorMeaning(swatch.hex, lang, settings.colorLegend)}
                                        aria-label={`${p.plotNumber} ${getPlotColorMeaning(swatch.hex, lang, settings.colorLegend)}`}
                                        onClick={() =>
                                          handleColorChange(
                                            p.id,
                                            p.status,
                                            p.ratePerSqFt,
                                            p.notes,
                                            isSelected ? null : swatch.hex
                                          )
                                        }
                                        style={{ backgroundColor: swatch.hex }}
                                        className={`w-4 h-4 rounded-sm transition-transform cursor-pointer disabled:opacity-50 ${
                                          isSelected
                                            ? 'ring-2 ring-[#172B25] ring-offset-1 ring-offset-white scale-110'
                                            : 'opacity-75 hover:opacity-100 hover:scale-110'
                                        }`}
                                      />
                                    );
                                  })}
                                  {p.color && (
                                    <button
                                      type="button"
                                      disabled={isSaving}
                                      title={t.admin.defaultColor}
                                      aria-label={t.admin.defaultColor}
                                      onClick={() =>
                                        handleColorChange(p.id, p.status, p.ratePerSqFt, p.notes, null)
                                      }
                                      className="w-4 h-4 ml-0.5 rounded-sm border border-[#DDD5C7] text-[#61655F] hover:text-[#172B25] hover:border-[#172B25] flex items-center justify-center cursor-pointer"
                                    >
                                      <X className="w-2.5 h-2.5" />
                                    </button>
                                  )}
                                  {p.color && (p.status === 'booked' || p.status === 'sold') && (
                                    <span
                                      className="ml-1 text-[10px] text-[#85877F]"
                                      title={t.admin.colorOverriddenHint}
                                    >
                                      ({t.status[p.status]})
                                    </span>
                                  )}
                                </div>
                              )}
                            </td>
                            <td className="px-4 py-2.5 text-right text-[#1F7A4D]">
                              {isSaved ? (
                                <span className="inline-flex items-center gap-1 text-[11px]">
                                  <Check className="w-3.5 h-3.5" /> {t.admin.saved}
                                </span>
                              ) : isSaving ? (
                                <span className="text-[11px] text-[#61655F]">...</span>
                              ) : null}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* INQUIRIES TAB */}
            {tab === 'inquiries' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#EBE5D9] text-xs">
                  <span className={ghlConfigured ? 'text-[#1F7A4D] font-medium' : 'text-[#61655F]'}>
                    {ghlConfigured ? t.admin.ghlConnected : t.admin.ghlNotConfigured}
                  </span>
                </div>
                {inquiries.length === 0 ? (
                  <p className="text-sm text-[#61655F] py-10 text-center">{t.admin.noInquiries}</p>
                ) : (
                  inquiries.map((inq) => {
                    const syncLabel =
                      inq.ghlSyncStatus === 'synced'
                        ? t.admin.ghlSynced
                        : inq.ghlSyncStatus === 'partial'
                          ? t.admin.ghlPartial
                          : inq.ghlSyncStatus === 'pending'
                            ? t.admin.ghlPending
                            : inq.ghlSyncStatus === 'failed'
                              ? t.admin.ghlFailed
                              : t.admin.ghlLocal;
                    const syncColor =
                      inq.ghlSyncStatus === 'synced'
                        ? 'text-[#1F7A4D]'
                        : inq.ghlSyncStatus === 'partial' || inq.ghlSyncStatus === 'pending'
                          ? 'text-[#C98A2E]'
                          : inq.ghlSyncStatus === 'failed'
                            ? 'text-[#C0392B]'
                            : 'text-[#85877F]';
                    return (
                    <div
                      key={inq.id}
                      className="flex flex-wrap items-start justify-between gap-4 p-4 rounded-xl bg-[#EBE5D9] border border-[#DDD5C7]"
                    >
                      <div className="space-y-1 text-sm">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-[#172B25]">{inq.name}</span>
                          <span className="text-[#85877F]">·</span>
                          <span className="font-mono-num text-[#1F7A4D]">
                            {t.plotModal.plotLabel} {inq.plotNumber}
                          </span>
                          {inq.preferredDate && (
                            <>
                              <span className="text-[#85877F]">·</span>
                              <span className="text-xs text-[#61655F] font-mono-num">
                                {inq.preferredDate}
                              </span>
                            </>
                          )}
                          <span className="text-[#85877F]">·</span>
                          <span className={`text-[11px] font-medium ${syncColor}`}>{syncLabel}</span>
                        </div>
                        <div className="text-xs text-[#333B35] font-mono-num">
                          {inq.phone}
                          {inq.email ? ` · ${inq.email}` : ''}
                        </div>
                        {inq.message && <p className="text-xs text-[#61655F] pt-1">{inq.message}</p>}
                      </div>
                      <button
                        type="button"
                        onClick={() => removeInquiry(inq.id)}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#C0392B]/35 text-[#C0392B] hover:bg-[#FDF0EE] text-xs font-medium cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{t.admin.deleteInquiry}</span>
                      </button>
                    </div>
                    );
                  })
                )}
              </div>
            )}

            {/* SETTINGS TAB */}
            {tab === 'settings' && (
              <form onSubmit={handleSaveSettings} className="max-w-4xl space-y-6">
                {/* Group 1: Branding & Pricing */}
                <div className="rounded-xl bg-[#EBE5D9] border border-[#DDD5C7] p-5 space-y-4">
                  <h3 className="font-display text-lg font-normal text-[#172B25]">{t.admin.settingsGroupBranding}</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs text-[#61655F] mb-1.5">{t.admin.settingsProjectName}</label>
                      <input
                        type="text"
                        required
                        maxLength={100}
                        value={projName}
                        onChange={(e) => setProjName(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#F5F3ED] border border-[#DDD5C7] text-sm text-[#172B25] focus:outline-none focus:border-[#172B25]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#61655F] mb-1.5">{t.admin.settingsDefaultRate}</label>
                      <input
                        type="number"
                        min={0}
                        value={defRate}
                        onChange={(e) => setDefRate(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#F5F3ED] border border-[#DDD5C7] text-sm text-[#172B25] font-mono-num focus:outline-none focus:border-[#172B25]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#61655F] mb-1.5">{t.admin.settingsDefaultMapTheme}</label>
                      <select
                        value={defaultMapTheme}
                        onChange={(e) => setDefaultMapTheme(e.target.value === 'light' ? 'light' : 'dark')}
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#F5F3ED] border border-[#DDD5C7] text-sm text-[#172B25] focus:outline-none focus:border-[#172B25]"
                      >
                        <option value="dark">{t.mapSection.darkMode}</option>
                        <option value="light">{t.mapSection.lightMode}</option>
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs text-[#61655F] mb-1.5">{t.admin.settingsHeroKicker}</label>
                      <input
                        type="text"
                        maxLength={180}
                        value={heroKicker}
                        onChange={(e) => setHeroKicker(e.target.value)}
                        placeholder={t.hero.kicker}
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#F5F3ED] border border-[#DDD5C7] text-sm text-[#172B25] placeholder-[#85877F] focus:outline-none focus:border-[#172B25]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#61655F] mb-1.5">{t.admin.settingsHeroHeadline}</label>
                      <input
                        type="text"
                        maxLength={180}
                        value={heroHeadline}
                        onChange={(e) => setHeroHeadline(e.target.value)}
                        placeholder={t.hero.headline}
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#F5F3ED] border border-[#DDD5C7] text-sm text-[#172B25] placeholder-[#85877F] focus:outline-none focus:border-[#172B25]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs text-[#61655F] mb-1.5">{t.admin.settingsFooterTagline}</label>
                    <input
                      type="text"
                      maxLength={240}
                      value={footerTagline}
                      onChange={(e) => setFooterTagline(e.target.value)}
                      placeholder={t.footer.tagline}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#F5F3ED] border border-[#DDD5C7] text-sm text-[#172B25] placeholder-[#85877F] focus:outline-none focus:border-[#172B25]"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-4 pt-3 border-t border-[#EBE5D9]">
                    <div className="space-y-0.5">
                      <div className="text-xs font-semibold text-[#172B25]">{t.admin.settingsShowPrices}</div>
                      <div className="text-[11px] text-[#61655F]">{t.admin.settingsShowPricesHint}</div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={showPrices}
                      onClick={() => setShowPrices((prev) => !prev)}
                      className={`relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors cursor-pointer ${
                        showPrices ? 'bg-[#172B25]' : 'bg-[#DDD5C7]'
                      }`}
                    >
                      <span
                        className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform mt-0.5 ${
                          showPrices ? 'translate-x-5' : 'translate-x-0.5'
                        }`}
                      />
                    </button>
                  </div>
                </div>

                {/* Group 2: Contact & WhatsApp */}
                <div className="rounded-xl bg-[#EBE5D9] border border-[#DDD5C7] p-5 space-y-4">
                  <h3 className="font-display text-lg font-normal text-[#172B25]">{t.admin.settingsGroupContact}</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs text-[#61655F] mb-1.5">{t.admin.settingsWhatsapp}</label>
                      <input
                        type="text"
                        required
                        maxLength={20}
                        value={waNum}
                        onChange={(e) => setWaNum(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#F5F3ED] border border-[#DDD5C7] text-sm text-[#172B25] font-mono-num focus:outline-none focus:border-[#172B25]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#61655F] mb-1.5">{t.admin.settingsPhone}</label>
                      <input
                        type="text"
                        required
                        maxLength={20}
                        value={phNum}
                        onChange={(e) => setPhNum(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#F5F3ED] border border-[#DDD5C7] text-sm text-[#172B25] font-mono-num focus:outline-none focus:border-[#172B25]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#61655F] mb-1.5">{t.admin.settingsContactEmail}</label>
                      <input
                        type="email"
                        maxLength={160}
                        value={contactEmail}
                        onChange={(e) => setContactEmail(e.target.value)}
                        placeholder="sales@example.com"
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#F5F3ED] border border-[#DDD5C7] text-sm text-[#172B25] font-mono-num placeholder-[#85877F] focus:outline-none focus:border-[#172B25]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#61655F] mb-1.5">{t.admin.settingsOfficeHours}</label>
                      <input
                        type="text"
                        maxLength={100}
                        value={officeHours}
                        onChange={(e) => setOfficeHours(e.target.value)}
                        placeholder="9:00 AM – 7:00 PM"
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#F5F3ED] border border-[#DDD5C7] text-sm text-[#172B25] placeholder-[#85877F] focus:outline-none focus:border-[#172B25]"
                      />
                    </div>
                  </div>
                </div>

                {/* Group 3: Google Location & Map */}
                <div className="rounded-xl bg-[#EBE5D9] border border-[#DDD5C7] p-5 space-y-4">
                  <h3 className="font-display text-lg font-normal text-[#172B25]">{t.admin.settingsGroupLocation}</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs text-[#61655F] mb-1.5">{t.admin.settingsLatitude}</label>
                      <input
                        type="number"
                        step="any"
                        min={-90}
                        max={90}
                        required
                        value={latStr}
                        onChange={(e) => setLatStr(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#F5F3ED] border border-[#DDD5C7] text-sm text-[#172B25] font-mono-num focus:outline-none focus:border-[#172B25]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#61655F] mb-1.5">{t.admin.settingsLongitude}</label>
                      <input
                        type="number"
                        step="any"
                        min={-180}
                        max={180}
                        required
                        value={lngStr}
                        onChange={(e) => setLngStr(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#F5F3ED] border border-[#DDD5C7] text-sm text-[#172B25] font-mono-num focus:outline-none focus:border-[#172B25]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs text-[#61655F] mb-1.5">{t.admin.settingsGoogleMapsUrl}</label>
                    <input
                      type="url"
                      maxLength={500}
                      value={googleMapsUrl}
                      onChange={(e) => setGoogleMapsUrl(e.target.value)}
                      placeholder="https://maps.google.com/..."
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#F5F3ED] border border-[#DDD5C7] text-sm text-[#172B25] font-mono-num placeholder-[#85877F] focus:outline-none focus:border-[#172B25]"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs text-[#61655F] mb-1.5">{t.admin.settingsLocationTitle}</label>
                      <input
                        type="text"
                        maxLength={140}
                        value={locationTitle}
                        onChange={(e) => setLocationTitle(e.target.value)}
                        placeholder={t.location.title}
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#F5F3ED] border border-[#DDD5C7] text-sm text-[#172B25] placeholder-[#85877F] focus:outline-none focus:border-[#172B25]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#61655F] mb-1.5">{t.admin.settingsAddressText}</label>
                      <input
                        type="text"
                        maxLength={240}
                        value={addressText}
                        onChange={(e) => setAddressText(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#F5F3ED] border border-[#DDD5C7] text-sm text-[#172B25] focus:outline-none focus:border-[#172B25]"
                      />
                    </div>
                  </div>
                </div>

                {/* Group 4: Sanction & Layout Record */}
                <div className="rounded-xl bg-[#EBE5D9] border border-[#DDD5C7] p-5 space-y-4">
                  <h3 className="font-display text-lg font-normal text-[#172B25]">{t.admin.settingsGroupSanction}</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs text-[#61655F] mb-1.5">{t.admin.settingsSurveyNumber}</label>
                      <input
                        type="text"
                        maxLength={80}
                        value={surveyNumber}
                        onChange={(e) => setSurveyNumber(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#F5F3ED] border border-[#DDD5C7] text-sm text-[#172B25] font-mono-num focus:outline-none focus:border-[#172B25]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#61655F] mb-1.5">{t.admin.settingsSanctionCode}</label>
                      <input
                        type="text"
                        maxLength={80}
                        value={sanctionCode}
                        onChange={(e) => setSanctionCode(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#F5F3ED] border border-[#DDD5C7] text-sm text-[#172B25] font-mono-num focus:outline-none focus:border-[#172B25]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#61655F] mb-1.5">{t.admin.settingsSanctionDate}</label>
                      <input
                        type="text"
                        maxLength={40}
                        value={sanctionDate}
                        onChange={(e) => setSanctionDate(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#F5F3ED] border border-[#DDD5C7] text-sm text-[#172B25] font-mono-num focus:outline-none focus:border-[#172B25]"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs text-[#61655F] mb-1.5">{t.admin.settingsArchitect}</label>
                      <input
                        type="text"
                        maxLength={140}
                        value={architect}
                        onChange={(e) => setArchitect(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#F5F3ED] border border-[#DDD5C7] text-sm text-[#172B25] focus:outline-none focus:border-[#172B25]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#61655F] mb-1.5">{t.admin.settingsOwnersText}</label>
                      <input
                        type="text"
                        maxLength={200}
                        value={ownersText}
                        onChange={(e) => setOwnersText(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#F5F3ED] border border-[#DDD5C7] text-sm text-[#172B25] focus:outline-none focus:border-[#172B25]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs text-[#61655F] mb-1.5">{t.admin.settingsCadPdfUrl}</label>
                    <input
                      type="text"
                      maxLength={500}
                      value={cadPdfUrl}
                      onChange={(e) => setCadPdfUrl(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#F5F3ED] border border-[#DDD5C7] text-sm text-[#172B25] font-mono-num focus:outline-none focus:border-[#172B25]"
                    />
                  </div>
                  <div className="pt-4 border-t border-[#EBE5D9] space-y-3">
                    <h4 className="text-xs font-semibold text-[#1F7A4D]">{t.admin.settingsGroupRera}</h4>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs text-[#61655F] mb-1.5">{t.admin.settingsReraNumber}</label>
                        <input
                          type="text"
                          maxLength={80}
                          value={reraNumber}
                          onChange={(e) => setReraNumber(e.target.value)}
                          placeholder="e.g. P5150000XXXX"
                          className="w-full px-3.5 py-2.5 rounded-lg bg-[#F5F3ED] border border-[#DDD5C7] text-sm text-[#172B25] font-mono-num placeholder-[#85877F] focus:outline-none focus:border-[#172B25]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-[#61655F] mb-1.5">{t.admin.settingsReraQrUrl}</label>
                        <input
                          type="text"
                          maxLength={500}
                          value={reraQrUrl}
                          onChange={(e) => setReraQrUrl(e.target.value)}
                          placeholder="https://... or /assets/..."
                          className="w-full px-3.5 py-2.5 rounded-lg bg-[#F5F3ED] border border-[#DDD5C7] text-sm text-[#172B25] font-mono-num placeholder-[#85877F] focus:outline-none focus:border-[#172B25]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-[#61655F] mb-1.5">{t.admin.settingsReraWebsiteUrl}</label>
                        <input
                          type="url"
                          maxLength={500}
                          value={reraWebsiteUrl}
                          onChange={(e) => setReraWebsiteUrl(e.target.value)}
                          placeholder="https://maharera.maharashtra.gov.in"
                          className="w-full px-3.5 py-2.5 rounded-lg bg-[#F5F3ED] border border-[#DDD5C7] text-sm text-[#172B25] font-mono-num placeholder-[#85877F] focus:outline-none focus:border-[#172B25]"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {settingsErr && <p className="text-xs text-[#C0392B]">{settingsErr}</p>}

                <div className="flex items-center gap-3 pt-1">
                  <button
                    type="submit"
                    className="px-6 py-2.5 rounded-lg bg-[#172B25] hover:bg-[#254638] text-[#F5F3ED] font-semibold text-sm transition-colors cursor-pointer"
                  >
                    {t.admin.saveSettings}
                  </button>
                  {settingsSaved && (
                    <span className="inline-flex items-center gap-1 text-xs text-[#1F7A4D] font-medium">
                      <Check className="w-3.5 h-3.5" /> {t.admin.saved}
                    </span>
                  )}
                </div>
              </form>
            )}

            {/* OWNER-ONLY CUSTOM USER MANAGEMENT TABLE */}
            {tab === 'users' && isOwner && (
              <div className="max-w-4xl space-y-6">
                <div className="space-y-1">
                  <h3 className="font-display text-xl font-normal text-[#172B25]">{t.admin.usersTitle}</h3>
                  <p className="text-xs text-[#61655F] leading-relaxed">{t.admin.usersDesc}</p>
                </div>

                <form
                  onSubmit={handleCreateUser}
                  className="p-4 rounded-xl bg-[#EBE5D9] border border-[#DDD5C7] space-y-3"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <input
                      type="text"
                      required
                      value={newUsername}
                      onChange={(e) => setNewUsername(e.target.value)}
                      placeholder={t.admin.usernamePlaceholder}
                      maxLength={120}
                      className="w-full px-3 py-2.5 rounded-lg bg-[#F5F3ED] border border-[#DDD5C7] text-sm text-[#172B25] font-mono-num placeholder-[#85877F] focus:outline-none focus:border-[#172B25]"
                    />
                    <input
                      type="password"
                      required
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder={t.admin.passwordPlaceholder}
                      minLength={10}
                      className="w-full px-3 py-2.5 rounded-lg bg-[#F5F3ED] border border-[#DDD5C7] text-sm text-[#172B25] placeholder-[#85877F] focus:outline-none focus:border-[#172B25]"
                    />
                    <input
                      type="text"
                      value={newDisplayName}
                      onChange={(e) => setNewDisplayName(e.target.value)}
                      placeholder={t.admin.displayNamePlaceholder}
                      maxLength={80}
                      className="w-full px-3 py-2.5 rounded-lg bg-[#F5F3ED] border border-[#DDD5C7] text-sm text-[#172B25] placeholder-[#85877F] focus:outline-none focus:border-[#172B25]"
                    />
                    <select
                      value={newRole}
                      onChange={(e) => setNewRole(e.target.value as UserRole)}
                      className="w-full px-3 py-2.5 rounded-lg bg-[#F5F3ED] border border-[#DDD5C7] text-sm text-[#172B25] focus:outline-none focus:border-[#172B25]"
                    >
                      <option value="admin">{t.admin.roleAdmin}</option>
                      <option value="owner">{t.admin.roleOwner}</option>
                    </select>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="submit"
                      disabled={creatingUser}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#172B25] hover:bg-[#254638] text-[#F5F3ED] font-semibold text-xs transition-colors cursor-pointer disabled:opacity-60"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>{creatingUser ? t.admin.addingUser : t.admin.addUserBtn}</span>
                    </button>
                    {userMsg && <span className="text-xs text-[#1F7A4D]">{userMsg}</span>}
                    {userErr && <span className="text-xs text-[#C0392B]">{userErr}</span>}
                  </div>
                </form>

                <div className="rounded-xl border border-[#DDD5C7] overflow-x-auto bg-[#EBE5D9]">
                  <table className="w-full text-xs text-left whitespace-nowrap">
                    <thead className="bg-[#FAF8F3] text-[#61655F] border-b border-[#DDD5C7]">
                      <tr>
                        <th className="px-4 py-3 font-semibold">{t.admin.colUsername}</th>
                        <th className="px-4 py-3 font-semibold">{t.admin.colName}</th>
                        <th className="px-4 py-3 font-semibold">{t.admin.colRole}</th>
                        <th className="px-4 py-3 font-semibold">{t.admin.colStatus}</th>
                        <th className="px-4 py-3 font-semibold text-right">{t.admin.colActions}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EBE5D9]">
                      {users.map((u) => {
                        const isMe = u.id === user?.id;
                        const isEnv = u.source === 'env';
                        const isBusy = busyUserId === u.id;
                        const isResetting = resetUserId === u.id;
                        return (
                          <tr key={u.id} className="hover:bg-[#FAF8F3]">
                            <td className="px-4 py-3 font-mono-num font-bold text-[#172B25]">
                              {u.username}
                              {isMe && (
                                <span className="ml-2 text-[11px] font-normal text-[#1F7A4D]">
                                  ({t.admin.youBadge})
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-[#333B35]">{u.displayName}</td>
                            <td className="px-4 py-3 text-[#333B35]">
                              {u.role === 'owner' ? t.admin.roleOwner : t.admin.roleAdmin}
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={
                                  u.active ? 'text-[#1F7A4D] font-medium' : 'text-[#C0392B] font-medium'
                                }
                              >
                                {u.active ? t.admin.statusActive : t.admin.statusDisabled}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right">
                              {isEnv ? (
                                <span className="text-[#61655F]">{t.admin.envBadge}</span>
                              ) : isResetting ? (
                                <div className="inline-flex items-center gap-1.5">
                                  <input
                                    type="password"
                                    value={resetPasswordVal}
                                    onChange={(e) => setResetPasswordVal(e.target.value)}
                                    placeholder={t.admin.newPasswordPlaceholder}
                                    className="w-40 px-2 py-1 rounded bg-[#F5F3ED] border border-[#DDD5C7] text-xs text-[#172B25] focus:outline-none focus:border-[#172B25]"
                                  />
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleResetPassword(u.id)}
                                    className="px-2.5 py-1 rounded bg-[#172B25] text-[#F5F3ED] font-semibold cursor-pointer"
                                  >
                                    {t.admin.savePwdBtn}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setResetUserId(null);
                                      setResetPasswordVal('');
                                    }}
                                    className="px-2 py-1 rounded border border-[#DDD5C7] text-[#333B35] cursor-pointer"
                                  >
                                    {t.admin.cancelBtn}
                                  </button>
                                </div>
                              ) : (
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => {
                                      setResetUserId(u.id);
                                      setResetPasswordVal('');
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#DDD5C7] text-[#333B35] hover:border-[#172B25] cursor-pointer"
                                  >
                                    <KeyRound className="w-3 h-3" />
                                    <span>{t.admin.resetPwdBtn}</span>
                                  </button>
                                  {!isMe && (
                                    <>
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() => handleToggleActive(u.id, u.active)}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#C98A2E]/40 text-[#8A6D3B] hover:bg-[#FDF3E3] cursor-pointer"
                                      >
                                        <Power className="w-3 h-3" />
                                        <span>{u.active ? t.admin.disableBtn : t.admin.enableBtn}</span>
                                      </button>
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() => handleDeleteUser(u.id)}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#C0392B]/35 text-[#C0392B] hover:bg-[#FDF0EE] cursor-pointer"
                                      >
                                        <Trash2 className="w-3 h-3" />
                                        <span>{t.admin.removeAdmin}</span>
                                      </button>
                                    </>
                                  )}
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* CHANGE MY PASSWORD TAB */}
            {tab === 'password' && (
              <div className="max-w-md space-y-4">
                <h3 className="font-display text-xl font-normal text-[#172B25]">{t.admin.changePwdTitle}</h3>
                {user?.source === 'env' ? (
                  <p className="text-xs text-[#61655F] bg-[#EBE5D9] border border-[#DDD5C7] rounded-xl p-4">
                    {t.admin.envPwdNotice}
                  </p>
                ) : (
                  <form onSubmit={handleChangeMyPassword} className="space-y-3.5">
                    <div>
                      <label className="block text-xs text-[#61655F] mb-1.5">{t.admin.currentPwdLabel}</label>
                      <input
                        type="password"
                        required
                        autoComplete="current-password"
                        value={currentPwd}
                        onChange={(e) => setCurrentPwd(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#F5F3ED] border border-[#DDD5C7] text-sm text-[#172B25] focus:outline-none focus:border-[#172B25]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#61655F] mb-1.5">{t.admin.newPwdLabel}</label>
                      <input
                        type="password"
                        required
                        minLength={10}
                        autoComplete="new-password"
                        value={nextPwd}
                        onChange={(e) => setNextPwd(e.target.value)}
                        placeholder={t.admin.passwordPlaceholder}
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#F5F3ED] border border-[#DDD5C7] text-sm text-[#172B25] focus:outline-none focus:border-[#172B25]"
                      />
                    </div>
                    {pwdErr && <p className="text-xs text-[#C0392B]">{pwdErr}</p>}
                    <div className="flex items-center gap-3 pt-1">
                      <button
                        type="submit"
                        disabled={pwdSaving}
                        className="px-5 py-2.5 rounded-lg bg-[#172B25] hover:bg-[#254638] text-[#F5F3ED] font-semibold text-sm transition-colors cursor-pointer disabled:opacity-60"
                      >
                        {t.admin.changePwdBtn}
                      </button>
                      {pwdMsg && <span className="text-xs text-[#1F7A4D]">{pwdMsg}</span>}
                    </div>
                  </form>
                )}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );

  if (fullPage) {
    return shellContent;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#172B25]/60 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      {shellContent}
    </div>
  );
}
