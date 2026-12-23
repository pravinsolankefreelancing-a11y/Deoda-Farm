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
import { DewadaLogo } from '../components/DewadaLogo';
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

  const [theme, setTheme] = useState<MapTheme>(settings.defaultMapTheme ?? 'light');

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
    <div className="h-[100dvh] w-screen flex flex-col overflow-hidden bg-[#F5F3ED] text-[#172B25]">
      {/* Dedicated Single-Line Full-Screen Masterplan Header */}
      <header className="h-14 sm:h-16 shrink-0 px-3 sm:px-5 bg-[#F5F3ED] border-b border-[#DDD5C7] flex items-center justify-between gap-2 sm:gap-3 z-30">
        {/* Left: Home Back + Compact Logo */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={onGoHome}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 h-10 rounded-lg border border-[#DDD5C7] bg-white hover:border-[#172B25] text-xs font-semibold text-[#172B25] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t.nav.home}</span>
          </button>
          <div className="hidden md:flex items-center gap-2.5 min-w-0">
            <DewadaLogo compact />
            <span className="text-[#C4A46B]">|</span>
            <span className="text-xs text-[#61655F] font-mono-num truncate">
              {settings.surveyNumber?.trim() || PROJECT_META.surveyNumber}
            </span>
          </div>
        </div>

        {/* Center: Numeric Plot Search Bar */}
        <form onSubmit={handleLocate} className="flex items-center gap-1.5 shrink-0">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#85877F] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchVal}
              onChange={(e) => setSearchVal(e.target.value)}
              placeholder={t.mapSection.locatePlaceholder}
              className={`w-24 sm:w-36 h-10 pl-8 pr-2 rounded-lg bg-white border text-xs text-[#172B25] font-mono-num placeholder-[#85877F] focus:outline-none ${
                notFound ? 'border-[#C0392B]' : 'border-[#DDD5C7] focus:border-[#172B25]'
              }`}
            />
          </div>
          <button
            type="submit"
            className="px-3 h-10 rounded-lg bg-[#172B25] hover:bg-[#254638] text-[#F5F3ED] font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {t.mapSection.locateBtn}
          </button>
        </form>

        {/* Right: Language, Light/Dark, Call, Schedule, Admin */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={toggleLang}
            className="inline-flex items-center gap-1 px-2.5 h-10 rounded-lg border border-[#DDD5C7] bg-white hover:border-[#172B25] text-xs font-semibold text-[#172B25] cursor-pointer whitespace-nowrap shrink-0"
          >
            <Globe className="w-3.5 h-3.5 text-[#254638]" />
            <span className="hidden sm:inline">{lang === 'en' ? 'मराठी' : 'EN'}</span>
          </button>
          <button
            type="button"
            onClick={() => setTheme((m) => (m === 'dark' ? 'light' : 'dark'))}
            title={theme === 'dark' ? t.mapSection.lightMode : t.mapSection.darkMode}
            aria-label={theme === 'dark' ? t.mapSection.lightMode : t.mapSection.darkMode}
            className="w-10 h-10 rounded-lg border border-[#DDD5C7] bg-white hover:border-[#172B25] flex items-center justify-center text-[#172B25] cursor-pointer shrink-0"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-[#C98A2E]" />
            ) : (
              <Moon className="w-4 h-4 text-[#172B25]" />
            )}
          </button>
          <a
            href={buildTelUrl(settings.phoneNumber)}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 h-10 rounded-lg border border-[#DDD5C7] bg-white hover:border-[#172B25] text-xs font-semibold text-[#172B25] whitespace-nowrap shrink-0"
          >
            <Phone className="w-3.5 h-3.5 text-[#254638]" />
            <span>{t.nav.call}</span>
          </a>
          <button
            type="button"
            onClick={() => onOpenDrawer('schedule')}
            className="hidden lg:inline-flex items-center gap-1.5 px-3 h-10 rounded-lg border border-[#DDD5C7] bg-white hover:border-[#172B25] text-xs font-semibold text-[#172B25] cursor-pointer whitespace-nowrap shrink-0"
          >
            <Table2 className="w-3.5 h-3.5 text-[#254638]" />
            <span>{t.nav.schedule}</span>
          </button>
          <button
            type="button"
            onClick={onOpenAdmin}
            aria-label={t.nav.admin}
            className="inline-flex items-center gap-1 px-2.5 h-10 rounded-lg border border-[#DDD5C7] bg-white hover:border-[#172B25] text-xs font-semibold text-[#172B25] cursor-pointer whitespace-nowrap shrink-0"
          >
            <Shield className="w-3.5 h-3.5 text-[#254638]" />
            <span className="hidden xl:inline">{t.nav.admin}</span>
          </button>
        </div>
      </header>

      {dataError && (
        <div
          role="alert"
          className="shrink-0 bg-[#FDF3E3] border-b border-[#C98A2E]/40 px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B4A14]"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="w-3.5 h-3.5 text-[#C98A2E] shrink-0" />
            <span className="truncate">{t.hero.dataErrorBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              retryLoadPublicState();
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#C98A2E] hover:bg-[#C98A2E]/15 font-semibold cursor-pointer shrink-0"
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
