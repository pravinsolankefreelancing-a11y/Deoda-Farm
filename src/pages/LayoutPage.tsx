import { FormEvent, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Globe,
  Moon,
  Phone,
  RefreshCw,
  Search,
  Shield,
  Sun,
  Table2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getT } from '../data/translations';
import { PROJECT_META } from '../data/cadData';
import { InteractiveMapStage } from '../components/InteractiveMapStage';
import { CameraHandle } from '../components/Masterplan3D';
import { InfoDrawerTab, MapTheme, MergedPlot } from '../types';
import { buildTelUrl } from '../utils/formatters';

interface LayoutPageProps {
  onGoHome: () => void;
  onSelectPlot: (plot: MergedPlot) => void;
  selectedPlotId: string | null;
  onOpenDrawer: (tab: InfoDrawerTab) => void;
  onOpenAdmin: () => void;
  cameraRef: React.MutableRefObject<CameraHandle | null>;
}

export function LayoutPage({
  onGoHome,
  onSelectPlot,
  selectedPlotId,
  onOpenDrawer,
  onOpenAdmin,
  cameraRef,
}: LayoutPageProps) {
  const { lang, toggleLang, plots, settings, dataError, retryLoadPublicState } = useApp();
  const t = getT(lang);

  const [theme, setTheme] = useState<MapTheme>(settings.defaultMapTheme ?? 'dark');

  useEffect(() => {
    if (settings.defaultMapTheme) {
      setTheme(settings.defaultMapTheme);
    }
  }, [settings.defaultMapTheme]);
  const [searchVal, setSearchVal] = useState('');
  const [notFound, setNotFound] = useState(false);

  const handleLocate = (e: FormEvent) => {
    e.preventDefault();
    const raw = searchVal.trim().toUpperCase().replace(/^PLOT\s*/i, '');
    if (!raw) return;
    // Match exact plotNumber ignoring leading zero (e.g. "1" -> "01", "18A" -> "18A")
    const found = plots.find(
      (p) =>
        p.plotNumber.toUpperCase() === raw ||
        p.plotNumber.replace(/^0+/, '').toUpperCase() === raw.replace(/^0+/, '')
    );
    if (found) {
      setNotFound(false);
      cameraRef.current?.flyToPlot(found);
      onSelectPlot(found);
    } else {
      setNotFound(true);
      setTimeout(() => setNotFound(false), 2000);
    }
  };

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-[#04070f]">
      {/* Dedicated Single-Line Full-Screen Layout Header */}
      <header className="h-14 shrink-0 px-3 sm:px-5 bg-[#04070f] border-b border-slate-800 flex items-center justify-between gap-3 z-30">
        {/* Left: Home Back + Project Badge & Title */}
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onGoHome}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 hover:border-slate-500 text-xs font-semibold text-slate-200 hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t.nav.home}</span>
          </button>
          <div className="min-w-0 hidden md:flex items-center gap-2">
            <span className="font-display text-sm font-bold text-white truncate">
              {settings.projectName}
            </span>
            <span className="text-slate-600">·</span>
            <span className="text-xs text-slate-400 font-mono-num truncate">
              {settings.surveyNumber?.trim() || PROJECT_META.surveyNumber}
            </span>
          </div>
        </div>

        {/* Center: Numeric Plot Search Bar */}
        <form onSubmit={handleLocate} className="flex items-center gap-1.5 shrink-0">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchVal}
              onChange={(e) => setSearchVal(e.target.value)}
              placeholder={t.mapSection.locatePlaceholder}
              className={`w-28 sm:w-36 pl-8 pr-2.5 py-1.5 rounded-lg bg-[#0b1326] border text-xs text-white font-mono-num placeholder-slate-500 focus:outline-none ${
                notFound ? 'border-rose-500' : 'border-slate-700 focus:border-emerald-500'
              }`}
            />
          </div>
          <button
            type="submit"
            className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {t.mapSection.locateBtn}
          </button>
        </form>

        {/* Right: Language, Dark/Light, Call, Schedule, Admin */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={toggleLang}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-700 hover:border-slate-500 text-xs font-semibold text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Globe className="w-3.5 h-3.5 text-emerald-400" />
            <span className="hidden sm:inline">{lang === 'en' ? 'मराठी' : 'EN'}</span>
          </button>
          <button
            type="button"
            onClick={() => setTheme((m) => (m === 'dark' ? 'light' : 'dark'))}
            title={theme === 'dark' ? t.mapSection.lightMode : t.mapSection.darkMode}
            className="w-8 h-8 rounded-lg border border-slate-700 hover:border-slate-500 flex items-center justify-center text-slate-200 cursor-pointer shrink-0"
          >
            {theme === 'dark' ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-slate-300" />}
          </button>
          <a
            href={buildTelUrl(settings.phoneNumber)}
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-700 hover:border-slate-500 text-xs font-semibold text-slate-200 whitespace-nowrap shrink-0"
          >
            <Phone className="w-3.5 h-3.5 text-emerald-400" />
            <span>{t.nav.call}</span>
          </a>
          <button
            type="button"
            onClick={() => onOpenDrawer('schedule')}
            className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-700 hover:border-slate-500 text-xs font-semibold text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Table2 className="w-3.5 h-3.5 text-emerald-400" />
            <span>{t.nav.schedule}</span>
          </button>
          <button
            type="button"
            onClick={onOpenAdmin}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-700 hover:border-emerald-500/70 text-xs font-semibold text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Shield className="w-3.5 h-3.5 text-emerald-400" />
            <span className="hidden lg:inline">{t.nav.admin}</span>
          </button>
        </div>
      </header>

      {dataError && (
        <div
          role="alert"
          className="shrink-0 bg-amber-500/15 border-b border-amber-500/40 px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-200"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="truncate">{t.hero.dataErrorBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              retryLoadPublicState();
            }}
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded border border-amber-400/50 hover:bg-amber-500/20 text-amber-100 font-semibold cursor-pointer shrink-0"
          >
            <RefreshCw className="w-3 h-3" />
            <span>{t.hero.retryBtn}</span>
          </button>
        </div>
      )}

      {/* Full-Viewport 3D Interactive Masterplan Stage */}
      <div className="flex-1 min-h-0 relative">
        <InteractiveMapStage
          selectedPlotId={selectedPlotId}
          onSelectPlot={onSelectPlot}
          onOpenDrawer={onOpenDrawer}
          theme={theme}
          cameraRef={cameraRef}
          className="h-full"
        />
      </div>
    </div>
  );
}
