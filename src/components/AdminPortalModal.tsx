import { useEffect, useMemo, useState, FormEvent } from 'react';
import { X, Shield, LogOut, Trash2, Search, Check, UserPlus } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getT } from '../data/translations';
import { ADMIN_EMAIL, DEVELOPER_EMAIL } from '../lib/firebase';
import { PlotStatus } from '../types';
import { formatNumber } from '../utils/formatters';

interface AdminPortalModalProps {
  onClose: () => void;
}

const EMAIL_RE = /^[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}$/;

export function AdminPortalModal({ onClose }: AdminPortalModalProps) {
  const {
    lang,
    plots,
    settings,
    user,
    isDeveloper,
    isAdmin,
    signInAdmin,
    signOutAdmin,
    updatePlot,
    saveSettings,
    inquiries,
    removeInquiry,
    companyAdmins,
    addCompanyAdmin,
    removeCompanyAdmin,
  } = useApp();
  const t = getT(lang);

  const [tab, setTab] = useState<'inventory' | 'inquiries' | 'settings' | 'admins'>('inventory');
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState('');

  // Inventory tab state
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | PlotStatus>('all');
  const [rateDrafts, setRateDrafts] = useState<Record<string, string>>({});
  const [savingPlotId, setSavingPlotId] = useState<string | null>(null);
  const [savedPlotId, setSavedPlotId] = useState<string | null>(null);

  // Settings tab state
  const [projName, setProjName] = useState(settings.projectName);
  const [waNum, setWaNum] = useState(settings.whatsappNumber);
  const [phNum, setPhNum] = useState(settings.phoneNumber);
  const [defRate, setDefRate] = useState(String(settings.defaultRatePerSqFt));
  const [settingsSaved, setSettingsSaved] = useState(false);

  // Company Admins tab state (Developer-only)
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminLabel, setNewAdminLabel] = useState('');
  const [addingAdmin, setAddingAdmin] = useState(false);
  const [adminMsg, setAdminMsg] = useState('');
  const [adminErr, setAdminErr] = useState('');

  useEffect(() => {
    setProjName(settings.projectName);
    setWaNum(settings.whatsappNumber);
    setPhNum(settings.phoneNumber);
    setDefRate(String(settings.defaultRatePerSqFt));
  }, [settings]);

  const filteredPlots = useMemo(() => {
    const q = search.trim().toLowerCase();
    return plots.filter((p) => {
      if (filter !== 'all' && p.status !== filter) return false;
      if (!q) return true;
      return p.plotNumber.toLowerCase().includes(q);
    });
  }, [plots, search, filter]);

  const handleSignIn = async () => {
    if (signingIn) return;
    setSigningIn(true);
    setAuthError('');
    try {
      await signInAdmin();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleStatusChange = async (plotId: string, status: PlotStatus, currentRate: number, notes: string) => {
    setSavingPlotId(plotId);
    try {
      await updatePlot(plotId, { status, ratePerSqFt: currentRate, notes });
      setSavedPlotId(plotId);
      setTimeout(() => setSavedPlotId((prev) => (prev === plotId ? null : prev)), 1500);
    } finally {
      setSavingPlotId(null);
    }
  };

  const handleRateSave = async (plotId: string, status: PlotStatus, fallbackRate: number, notes: string) => {
    const draft = rateDrafts[plotId];
    const parsed = draft !== undefined ? Number(draft) : fallbackRate;
    if (!Number.isFinite(parsed) || parsed < 0) return;
    setSavingPlotId(plotId);
    try {
      await updatePlot(plotId, { status, ratePerSqFt: parsed, notes });
      setSavedPlotId(plotId);
      setTimeout(() => setSavedPlotId((prev) => (prev === plotId ? null : prev)), 1500);
    } finally {
      setSavingPlotId(null);
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    await saveSettings({
      projectName: projName,
      whatsappNumber: waNum,
      phoneNumber: phNum,
      defaultRatePerSqFt: Number(defRate) || settings.defaultRatePerSqFt,
    });
    setSettingsSaved(true);
    setTimeout(() => setSettingsSaved(false), 2000);
  };

  const handleAddCompanyAdmin = async (e: FormEvent) => {
    e.preventDefault();
    setAdminErr('');
    setAdminMsg('');
    const normalized = newAdminEmail.trim().toLowerCase();
    if (!EMAIL_RE.test(normalized)) {
      setAdminErr(t.admin.invalidEmail);
      return;
    }
    setAddingAdmin(true);
    try {
      await addCompanyAdmin(normalized, newAdminLabel);
      setNewAdminEmail('');
      setNewAdminLabel('');
      setAdminMsg(t.admin.adminAdded);
      setTimeout(() => setAdminMsg(''), 2500);
    } catch (err) {
      setAdminErr(err instanceof Error ? err.message : 'Failed to add company admin.');
    } finally {
      setAddingAdmin(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-5xl max-h-[90vh] flex flex-col bg-[#080f1e] border border-slate-700/80 rounded-2xl overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 bg-[#080f1e] border-b border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <Shield className="w-5 h-5 text-emerald-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-white font-display truncate">{t.admin.title}</h2>
              <p className="text-xs text-slate-400 truncate">{t.admin.subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {user && (
              <button
                type="button"
                onClick={signOutAdmin}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 text-xs text-slate-300 hover:text-white hover:border-slate-500 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{t.admin.signOut}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="w-9 h-9 rounded-lg border border-slate-700 text-slate-300 hover:text-white hover:border-slate-500 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Auth Gate — Only for Developer & Company Admins; buyers never need to log in */}
        {!isAdmin ? (
          <div className="flex-1 flex flex-col items-center justify-center p-10 text-center space-y-4">
            <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center">
              <Shield className="w-6 h-6 text-emerald-400" />
            </div>
            <h3 className="text-xl font-bold text-white font-display">{t.admin.signInTitle}</h3>
            <p className="text-sm text-slate-400 max-w-md">{t.admin.signInDesc}</p>
            <div className="text-xs font-mono-num text-slate-500 space-y-0.5">
              <div>{t.admin.developerBadge}: {DEVELOPER_EMAIL}</div>
              <div>Company Admin: {ADMIN_EMAIL}</div>
            </div>

            {user && !isAdmin && (
              <div className="px-4 py-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 max-w-md">
                {t.admin.unauthorized} ({user.email})
              </div>
            )}
            {authError && <p className="text-xs text-rose-400 max-w-md">{authError}</p>}

            <button
              type="button"
              disabled={signingIn}
              onClick={handleSignIn}
              className="px-6 py-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer disabled:opacity-60"
            >
              {signingIn ? t.admin.signingIn : t.admin.signInBtn}
            </button>
          </div>
        ) : (
          <>
            {/* Admin Tab Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3 bg-[#050a14] border-b border-slate-800">
              <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#0b1326] border border-slate-800">
                <button
                  type="button"
                  onClick={() => setTab('inventory')}
                  className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    tab === 'inventory' ? 'bg-emerald-500 text-slate-950' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {t.admin.tabInventory}
                </button>
                <button
                  type="button"
                  onClick={() => setTab('inquiries')}
                  className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    tab === 'inquiries' ? 'bg-emerald-500 text-slate-950' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {t.admin.tabInquiries} ({inquiries.length})
                </button>
                <button
                  type="button"
                  onClick={() => setTab('settings')}
                  className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    tab === 'settings' ? 'bg-emerald-500 text-slate-950' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {t.admin.tabSettings}
                </button>
                {isDeveloper && (
                  <button
                    type="button"
                    onClick={() => setTab('admins')}
                    className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      tab === 'admins' ? 'bg-emerald-500 text-slate-950' : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {t.admin.tabAdmins} ({companyAdmins.length})
                  </button>
                )}
              </div>
              <div className="hidden sm:flex items-center gap-2 text-xs font-mono-num text-slate-400">
                {isDeveloper && <span className="text-emerald-400">{t.admin.developerBadge} ·</span>}
                <span>{user?.email}</span>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              {/* INVENTORY TAB */}
              {tab === 'inventory' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder={t.mapSection.locatePlaceholder}
                        className="pl-8 pr-3 py-2 rounded-lg bg-[#04070f] border border-slate-700 text-xs text-white focus:outline-none focus:border-emerald-500 w-44"
                      />
                    </div>
                    <select
                      value={filter}
                      onChange={(e) => setFilter(e.target.value as 'all' | PlotStatus)}
                      className="px-3 py-2 rounded-lg bg-[#04070f] border border-slate-700 text-xs text-white focus:outline-none focus:border-emerald-500"
                    >
                      <option value="all">{t.schedule.filterAll}</option>
                      <option value="available">{t.status.available}</option>
                      <option value="booked">{t.status.booked}</option>
                      <option value="sold">{t.status.sold}</option>
                    </select>
                  </div>

                  <div className="rounded-xl border border-slate-800 overflow-x-auto">
                    <table className="w-full text-xs text-left whitespace-nowrap">
                      <thead className="bg-[#0b1326] text-slate-400 border-b border-slate-800">
                        <tr>
                          <th className="px-4 py-3 font-semibold">{t.schedule.colPlot}</th>
                          <th className="px-4 py-3 font-semibold text-right">{t.schedule.colSqft}</th>
                          <th className="px-4 py-3 font-semibold">{t.admin.ratePlaceholder}</th>
                          <th className="px-4 py-3 font-semibold">{t.schedule.colStatus}</th>
                          <th className="px-4 py-3 font-semibold text-right">Sync</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70">
                        {filteredPlots.map((p) => {
                          const draftVal = rateDrafts[p.id] ?? String(p.ratePerSqFt);
                          const isSaving = savingPlotId === p.id;
                          const isSaved = savedPlotId === p.id;
                          return (
                            <tr key={p.id} className="hover:bg-slate-800/30">
                              <td className="px-4 py-2.5 font-mono-num font-bold text-white">{p.plotNumber}</td>
                              <td className="px-4 py-2.5 text-right font-mono-num text-slate-300">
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
                                    className="w-24 px-2 py-1 rounded bg-[#04070f] border border-slate-700 text-xs text-white font-mono-num focus:outline-none focus:border-emerald-500"
                                  />
                                  <button
                                    type="button"
                                    disabled={isSaving}
                                    onClick={() => handleRateSave(p.id, p.status, p.ratePerSqFt, p.notes)}
                                    className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-medium cursor-pointer"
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
                                        ? 'bg-emerald-500 text-slate-950'
                                        : st === 'booked'
                                          ? 'bg-amber-500 text-slate-950'
                                          : 'bg-rose-500 text-white'
                                      : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800';
                                    return (
                                      <button
                                        key={st}
                                        type="button"
                                        disabled={isSaving}
                                        onClick={() => handleStatusChange(p.id, st, p.ratePerSqFt, p.notes)}
                                        className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-colors cursor-pointer ${cls}`}
                                      >
                                        {t.status[st]}
                                      </button>
                                    );
                                  })}
                                </div>
                              </td>
                              <td className="px-4 py-2.5 text-right text-emerald-400">
                                {isSaved ? (
                                  <span className="inline-flex items-center gap-1 text-[11px]">
                                    <Check className="w-3.5 h-3.5" /> {t.admin.saved}
                                  </span>
                                ) : isSaving ? (
                                  <span className="text-[11px] text-slate-400">...</span>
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
                  {inquiries.length === 0 ? (
                    <p className="text-sm text-slate-400 py-10 text-center">{t.admin.noInquiries}</p>
                  ) : (
                    inquiries.map((inq) => (
                      <div
                        key={inq.id}
                        className="flex flex-wrap items-start justify-between gap-4 p-4 rounded-xl bg-[#0b1326] border border-slate-800"
                      >
                        <div className="space-y-1 text-sm">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-white">{inq.name}</span>
                            <span className="text-slate-500">·</span>
                            <span className="font-mono-num text-emerald-400">
                              {t.plotModal.plotLabel} {inq.plotNumber}
                            </span>
                            {inq.preferredDate && (
                              <>
                                <span className="text-slate-500">·</span>
                                <span className="text-xs text-slate-400 font-mono-num">
                                  {inq.preferredDate}
                                </span>
                              </>
                            )}
                          </div>
                          <div className="text-xs text-slate-300 font-mono-num">
                            {inq.phone}
                            {inq.email ? ` · ${inq.email}` : ''}
                          </div>
                          {inq.message && <p className="text-xs text-slate-400 pt-1">{inq.message}</p>}
                        </div>
                        <button
                          type="button"
                          onClick={() => removeInquiry(inq.id)}
                          className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-rose-500/30 text-rose-400 hover:bg-rose-500/10 text-xs font-medium cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{t.admin.deleteInquiry}</span>
                        </button>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* SETTINGS TAB */}
              {tab === 'settings' && (
                <form onSubmit={handleSaveSettings} className="max-w-lg space-y-4">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1.5">{t.admin.settingsProjectName}</label>
                    <input
                      type="text"
                      required
                      value={projName}
                      onChange={(e) => setProjName(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#04070f] border border-slate-700 text-sm text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1.5">{t.admin.settingsWhatsapp}</label>
                    <input
                      type="text"
                      required
                      value={waNum}
                      onChange={(e) => setWaNum(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#04070f] border border-slate-700 text-sm text-white font-mono-num focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1.5">{t.admin.settingsPhone}</label>
                    <input
                      type="text"
                      required
                      value={phNum}
                      onChange={(e) => setPhNum(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#04070f] border border-slate-700 text-sm text-white font-mono-num focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1.5">{t.admin.settingsDefaultRate}</label>
                    <input
                      type="number"
                      min={0}
                      value={defRate}
                      onChange={(e) => setDefRate(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#04070f] border border-slate-700 text-sm text-white font-mono-num focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div className="flex items-center gap-3 pt-2">
                    <button
                      type="submit"
                      className="px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
                    >
                      {t.admin.saveSettings}
                    </button>
                    {settingsSaved && (
                      <span className="text-xs text-emerald-400 font-medium">{t.admin.saved}</span>
                    )}
                  </div>
                </form>
              )}

              {/* DEVELOPER-ONLY COMPANY ADMINS TAB */}
              {tab === 'admins' && isDeveloper && (
                <div className="max-w-2xl space-y-6">
                  <div className="space-y-1">
                    <h3 className="font-display text-base font-bold text-white">{t.admin.adminsTitle}</h3>
                    <p className="text-xs text-slate-400 leading-relaxed">{t.admin.adminsDesc}</p>
                  </div>

                  <form
                    onSubmit={handleAddCompanyAdmin}
                    className="p-4 rounded-xl bg-[#0b1326] border border-slate-800 space-y-3"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="email"
                        required
                        value={newAdminEmail}
                        onChange={(e) => setNewAdminEmail(e.target.value)}
                        placeholder={t.admin.adminEmailPlaceholder}
                        maxLength={160}
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#04070f] border border-slate-700 text-sm text-white font-mono-num placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                      />
                      <input
                        type="text"
                        value={newAdminLabel}
                        onChange={(e) => setNewAdminLabel(e.target.value)}
                        placeholder={t.admin.adminLabelPlaceholder}
                        maxLength={100}
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#04070f] border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="submit"
                        disabled={addingAdmin}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs transition-colors cursor-pointer disabled:opacity-60"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>{addingAdmin ? t.admin.addingAdmin : t.admin.addAdminBtn}</span>
                      </button>
                      {adminMsg && <span className="text-xs text-emerald-400">{adminMsg}</span>}
                      {adminErr && <span className="text-xs text-rose-400">{adminErr}</span>}
                    </div>
                  </form>

                  <div className="rounded-xl border border-slate-800 divide-y divide-slate-800/70 bg-[#0b1326]">
                    {companyAdmins.map((adm) => (
                      <div key={adm.email} className="flex items-center justify-between gap-4 px-4 py-3">
                        <div className="min-w-0">
                          <div className="font-mono-num text-sm text-white truncate">{adm.email}</div>
                          {adm.label && <div className="text-xs text-slate-400">{adm.label}</div>}
                        </div>
                        {adm.builtIn ? (
                          <span className="text-xs text-slate-400 shrink-0">{t.admin.builtInBadge}</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => removeCompanyAdmin(adm.email)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-rose-500/30 text-rose-400 hover:bg-rose-500/10 text-xs font-medium cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>{t.admin.removeAdmin}</span>
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
