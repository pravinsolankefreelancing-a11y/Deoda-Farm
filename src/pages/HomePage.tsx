import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  Globe,
  Maximize2,
  MessageCircle,
  Moon,
  Pause,
  Phone,
  Play,
  RefreshCw,
  Search,
  Shield,
  Sun,
  Table2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getT } from '../data/translations';
import { OFFICIAL_AREA_STATEMENT, PROJECT_META, SQM_TO_SQFT, SQM_TO_SQYD } from '../data/cadData';
import { GALLERY_ITEMS } from '../data/galleryData';
import { InteractiveMapStage } from '../components/InteractiveMapStage';
import { CameraHandle } from '../components/Masterplan3D';
import { ExplorerQuickFilter, PlotExplorerSection } from '../components/PlotExplorerSection';
import { SiteVisitForm } from '../components/SiteVisitForm';
import { InfoDrawerTab, MapTheme, MergedPlot } from '../types';
import {
  buildGoogleMapsEmbedUrl,
  buildGoogleMapsUrl,
  buildTelUrl,
  buildWhatsappPinUrl,
  buildWhatsappVisitUrl,
  formatCoordinatesLabel,
  formatNumber,
  isSafeAssetOrHttpUrl,
} from '../utils/formatters';

interface HomePageProps {
  onGoLayout: () => void;
  onSelectPlot: (plot: MergedPlot) => void;
  selectedPlotId: string | null;
  onOpenDrawer: (tab: InfoDrawerTab) => void;
  onOpenAdmin: () => void;
  cameraRef: React.MutableRefObject<CameraHandle | null>;
}

const LAND_BREAKDOWN_SEGMENTS = [
  { id: 'plots-area', color: 'bg-emerald-500', swatch: 'bg-emerald-500', sqm: 12859.29 },
  { id: 'internal-road', color: 'bg-sky-500', swatch: 'bg-sky-500', sqm: 3340.71 },
  { id: 'open-space', color: 'bg-lime-400', swatch: 'bg-lime-400', sqm: 1800.0 },
  { id: 'dp-road', color: 'bg-amber-400', swatch: 'bg-amber-400', sqm: 1000.0 },
  { id: 'non-used', color: 'bg-slate-500', swatch: 'bg-slate-500', sqm: 100.0 },
] as const;

const SECTION_IDS = ['interactive-map', 'plot-explorer', 'area-statement', 'gallery', 'location'] as const;

export function HomePage({
  onGoLayout,
  onSelectPlot,
  selectedPlotId,
  onOpenDrawer,
  onOpenAdmin,
  cameraRef,
}: HomePageProps) {
  const { lang, toggleLang, plots, counts, settings, dataError, retryLoadPublicState } = useApp();
  const t = getT(lang);

  const [mapTheme, setMapTheme] = useState<MapTheme>(settings.defaultMapTheme ?? 'dark');
  const [heroSlideIdx, setHeroSlideIdx] = useState(0);
  const [heroAutoPlay, setHeroAutoPlay] = useState(true);
  const [heroImgErrors, setHeroImgErrors] = useState<Record<string, boolean>>({});
  const [scrollProgress, setScrollProgress] = useState(0);
  const [activeSection, setActiveSection] = useState<string>('');

  // Quick plot jump bar above 3D canvas
  const [locateInput, setLocateInput] = useState('');
  const [locateError, setLocateError] = useState<string | null>(null);

  // Linked filter between hero/KPI shortcuts and Plot Explorer
  const [explorerFilter, setExplorerFilter] = useState<ExplorerQuickFilter>('all');

  // Interactive Area Statement unit toggle & hovered/selected segment
  const [areaUnit, setAreaUnit] = useState<'sqm' | 'sqft' | 'sqyd'>('sqm');
  const [activeLandId, setActiveLandId] = useState<string | null>('plots-area');

  // Gallery filter & keyboard-navigable lightbox index
  const [galleryFilter, setGalleryFilter] = useState<'all' | 'masterplan' | 'infrastructure' | 'amenities'>('all');
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  // Pre-selected plot for the front-page site visit form
  const [visitPlot, setVisitPlot] = useState<MergedPlot | null>(null);

  useEffect(() => {
    if (settings.defaultMapTheme) {
      setMapTheme(settings.defaultMapTheme);
    }
  }, [settings.defaultMapTheme]);

  // Smooth auto-cycle for hero architectural showcase
  useEffect(() => {
    if (!heroAutoPlay || GALLERY_ITEMS.length <= 1) return;
    const timer = window.setInterval(() => {
      setHeroSlideIdx((prev) => (prev + 1) % GALLERY_ITEMS.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [heroAutoPlay]);

  // Compositor-friendly scroll progress hairline
  useEffect(() => {
    let rafId = 0;
    const onScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        const scrollTop = window.scrollY;
        const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        setScrollProgress(Math.min(1, Math.max(0, scrollTop / maxScroll)));
        rafId = 0;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  // Track active nav section via IntersectionObserver
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target?.id) {
          setActiveSection(visible[0].target.id);
        }
      },
      { rootMargin: '-25% 0px -55% 0px', threshold: [0.1, 0.25, 0.5] }
    );
    for (const id of SECTION_IDS) {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, []);

  const safePdfUrl = isSafeAssetOrHttpUrl(settings.cadPdfUrl)
    ? settings.cadPdfUrl!.trim()
    : PROJECT_META.cadPdfUrl;
  const activeSurvey = settings.surveyNumber?.trim() || PROJECT_META.surveyNumber;
  const activeAddress = settings.addressText?.trim() || `${PROJECT_META.mouza}, ${PROJECT_META.talukaDistrict}`;
  const activeSanctionCode = settings.sanctionCode?.trim() || PROJECT_META.sanctionCode;
  const activeSanctionDate = settings.sanctionDate?.trim() || PROJECT_META.sanctionDate;
  const activeArchitect = settings.architect?.trim() || PROJECT_META.architect;
  const activeOwners = settings.ownersText?.trim() || PROJECT_META.owners[0];
  const reraNumber = settings.reraNumber?.trim() || '';
  const reraQrUrl =
    settings.reraQrUrl?.trim() && isSafeAssetOrHttpUrl(settings.reraQrUrl)
      ? settings.reraQrUrl.trim()
      : '';
  const reraWebsiteUrl =
    settings.reraWebsiteUrl?.trim() && isSafeAssetOrHttpUrl(settings.reraWebsiteUrl)
      ? settings.reraWebsiteUrl.trim()
      : 'https://maharera.maharashtra.gov.in';

  const mapSectionRef = useRef<HTMLElement | null>(null);

  const filteredGallery = useMemo(() => {
    if (galleryFilter === 'all') return GALLERY_ITEMS;
    return GALLERY_ITEMS.filter((g) => g.category === galleryFilter);
  }, [galleryFilter]);

  // Reset lightbox if filter changes out of range
  useEffect(() => {
    if (lightboxIdx !== null && lightboxIdx >= filteredGallery.length) {
      setLightboxIdx(null);
    }
  }, [filteredGallery.length, lightboxIdx]);

  // Keyboard navigation for gallery lightbox
  useEffect(() => {
    if (lightboxIdx === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIdx(null);
      else if (e.key === 'ArrowRight') {
        setLightboxIdx((prev) => (prev === null ? null : (prev + 1) % filteredGallery.length));
      } else if (e.key === 'ArrowLeft') {
        setLightboxIdx((prev) =>
          prev === null ? null : (prev - 1 + filteredGallery.length) % filteredGallery.length
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxIdx, filteredGallery.length]);

  const totalSqm = 19100;
  const availPct = counts.total > 0 ? (counts.available / counts.total) * 100 : 0;
  const bookedPct = counts.total > 0 ? (counts.booked / counts.total) * 100 : 0;
  const soldPct = counts.total > 0 ? (counts.sold / counts.total) * 100 : 0;

  const scrollTo = useCallback((id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const handleQuickFilterJump = (filter: ExplorerQuickFilter) => {
    setExplorerFilter(filter);
    scrollTo('plot-explorer');
  };

  const handleLocatePlotIn3D = useCallback(
    (plot: MergedPlot) => {
      scrollTo('interactive-map');
      window.setTimeout(() => {
        cameraRef.current?.flyToPlot(plot);
      }, 280);
      onSelectPlot(plot);
    },
    [cameraRef, onSelectPlot, scrollTo]
  );

  const handleQuickLocateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLocateError(null);
    const cleaned = locateInput.trim().replace(/^#/, '').replace(/^plot\s*/i, '');
    if (!cleaned) return;
    const found = plots.find(
      (p) => p.plotNumber.toLowerCase() === cleaned.toLowerCase() || p.id.toLowerCase() === cleaned.toLowerCase()
    );
    if (!found) {
      setLocateError(t.mapSection.notFound);
      return;
    }
    cameraRef.current?.flyToPlot(found);
    onSelectPlot(found);
  };

  const handleRequestVisitFromExplorer = useCallback(
    (plot: MergedPlot) => {
      setVisitPlot(plot);
      scrollTo('location');
    },
    [scrollTo]
  );

  const formatAreaByUnit = (sqm: number) => {
    if (areaUnit === 'sqft') return formatNumber(sqm * SQM_TO_SQFT, 0);
    if (areaUnit === 'sqyd') return formatNumber(sqm * SQM_TO_SQYD, 1);
    return formatNumber(sqm, 2);
  };

  const activeSlide = GALLERY_ITEMS[heroSlideIdx] || GALLERY_ITEMS[0];
  const activeLandRow = OFFICIAL_AREA_STATEMENT.find((r) => r.id === activeLandId) || OFFICIAL_AREA_STATEMENT[4];
  const activeLightboxItem = lightboxIdx !== null ? filteredGallery[lightboxIdx] : null;

  return (
    <div className="min-h-screen bg-[#04070f] text-slate-100">
      {/* Sticky Single-Line Navigation Header with Live Scroll Progress */}
      <header className="sticky top-0 z-40 h-16 bg-[#04070f]/95 backdrop-blur-md border-b border-slate-800/80 px-5 lg:px-10">
        <div className="max-w-[1360px] h-full mx-auto flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <a
            href="#/"
            className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            {settings.projectName}
          </a>

          {/* Zone 2: Clean Single-Line Section Links */}
          <nav className="hidden lg:flex items-center gap-6 text-sm">
            {[
              { id: 'interactive-map', label: t.nav.map, onClick: () => scrollTo('interactive-map') },
              { id: 'plot-explorer', label: t.explorer.filterAvailable, onClick: () => scrollTo('plot-explorer') },
              { id: 'area-statement', label: t.nav.areaStatement, onClick: () => scrollTo('area-statement') },
              { id: 'gallery', label: t.nav.gallery, onClick: () => scrollTo('gallery') },
              { id: 'location', label: t.nav.location, onClick: () => scrollTo('location') },
            ].map((item) => {
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.onClick}
                  className={`relative py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive ? 'text-white font-semibold' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <span>{item.label}</span>
                  <span
                    className={`absolute left-0 right-0 -bottom-0.5 h-[2px] bg-emerald-400 transition-transform origin-left duration-200 ${
                      isActive ? 'scale-x-100' : 'scale-x-0'
                    }`}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Language Switch + Primary CTA */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700 hover:border-slate-500 text-xs font-semibold text-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Globe className="w-3.5 h-3.5 text-emerald-400" />
              <span>{lang === 'en' ? 'मराठी' : 'English'}</span>
            </button>
            <button
              type="button"
              onClick={onGoLayout}
              className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs sm:text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {t.nav.open3dMap}
            </button>
          </div>
        </div>

        {/* Hairline Scroll Progress Bar */}
        <div
          className="absolute left-0 right-0 bottom-0 h-[2px] bg-emerald-500/80 origin-left pointer-events-none"
          style={{ transform: `scaleX(${scrollProgress})` }}
          aria-hidden="true"
        />
      </header>

      <main>
        {dataError && (
          <div
            role="alert"
            className="bg-amber-500/12 border-b border-amber-500/40 px-5 lg:px-10 py-3"
          >
            <div className="max-w-[1360px] mx-auto flex flex-wrap items-center justify-between gap-3 text-xs text-amber-200">
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                <span>{t.hero.dataErrorBanner}</span>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={buildTelUrl(settings.phoneNumber)}
                  className="font-mono-num font-semibold underline hover:text-white whitespace-nowrap"
                >
                  {settings.phoneNumber}
                </a>
                <button
                  type="button"
                  onClick={() => {
                    retryLoadPublicState();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md border border-amber-400/50 hover:bg-amber-500/20 text-amber-100 font-semibold cursor-pointer whitespace-nowrap"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>{t.hero.retryBtn}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* HERO SECTION WITH INTERACTIVE ARCHITECTURAL SHOWCASE */}
        <section className="px-5 lg:px-10 pt-10 pb-12 lg:pt-12 lg:pb-16">
          <div className="max-w-[1360px] mx-auto space-y-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
              {/* Left Copy & Quick Finder Column */}
              <div className="lg:col-span-6 flex flex-col justify-between py-2 space-y-7">
                <div className="space-y-4">
                  <p className="text-xs sm:text-sm text-emerald-400 font-medium tracking-wide">
                    {settings.heroKicker?.trim() || t.hero.kicker}
                  </p>
                  <h1 className="font-display font-extrabold text-white text-balance leading-[1.06] tracking-tight text-[clamp(2.3rem,4.1vw,3.75rem)]">
                    {settings.heroHeadline?.trim() || t.hero.headline}
                  </h1>
                  <p className="text-slate-300 text-base leading-relaxed max-w-xl">
                    {t.hero.subcopy}
                  </p>
                </div>

                <div className="space-y-5">
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={onGoLayout}
                      className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Maximize2 className="w-4 h-4" />
                      <span>{t.hero.primaryCta}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => scrollTo('interactive-map')}
                      className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-slate-700 hover:border-slate-500 bg-[#0b1326] text-white font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <span>{t.hero.secondaryCta}</span>
                    </button>
                    <a
                      href={buildWhatsappVisitUrl(settings.whatsappNumber, settings.projectName, lang, activeSurvey)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-2 px-4 py-3 rounded-lg border border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/10 font-semibold text-sm transition-colors whitespace-nowrap"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>{t.hero.whatsappCta}</span>
                    </a>
                  </div>

                  {/* Interactive Quick-Jump Presets */}
                  <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                    <span className="text-slate-500">{t.hero.quickFindLabel}</span>
                    <button
                      type="button"
                      onClick={() => handleQuickFilterJump('available')}
                      className="px-2.5 py-1 rounded-md border border-slate-800 hover:border-emerald-500/60 bg-[#080f1e] text-slate-200 hover:text-emerald-300 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {t.hero.quickAvailable} ({counts.available})
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickFilterJump('corner')}
                      className="px-2.5 py-1 rounded-md border border-slate-800 hover:border-emerald-500/60 bg-[#080f1e] text-slate-200 hover:text-emerald-300 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {t.hero.quickCorner}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickFilterJump('large')}
                      className="px-2.5 py-1 rounded-md border border-slate-800 hover:border-emerald-500/60 bg-[#080f1e] text-slate-200 hover:text-emerald-300 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {t.hero.quickLarge}
                    </button>
                  </div>

                  <p className="text-xs text-slate-500 font-mono-num">
                    {activeSanctionCode} · {activeSanctionDate}
                    {reraNumber ? (
                      <>
                        {' · '}
                        <a
                          href={reraWebsiteUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-slate-400 hover:text-emerald-400 underline underline-offset-2"
                        >
                          {t.hero.reraLabel}: {reraNumber}
                        </a>
                      </>
                    ) : null}
                  </p>
                </div>
              </div>

              {/* Right Interactive Architectural Showcase Slider */}
              <div
                className="lg:col-span-6 flex flex-col gap-3"
                onMouseEnter={() => setHeroAutoPlay(false)}
                onMouseLeave={() => setHeroAutoPlay(true)}
              >
                <div className="relative flex-1 min-h-[320px] lg:min-h-[420px] rounded-2xl overflow-hidden border border-slate-800 bg-[#0b1326]">
                  {GALLERY_ITEMS.map((slide, idx) => {
                    const isCurrent = idx === heroSlideIdx;
                    const failed = heroImgErrors[slide.id];
                    return (
                      <div
                        key={slide.id}
                        className={`absolute inset-0 transition-opacity duration-700 ${
                          isCurrent ? 'opacity-100 z-[1]' : 'opacity-0 z-0 pointer-events-none'
                        }`}
                        aria-hidden={!isCurrent}
                      >
                        {!failed ? (
                          <img
                            src={slide.src}
                            alt={lang === 'mr' ? slide.titleMr : slide.titleEn}
                            referrerPolicy="no-referrer"
                            loading={idx === 0 ? 'eager' : 'lazy'}
                            decoding="async"
                            onError={() =>
                              setHeroImgErrors((prev) => ({ ...prev, [slide.id]: true }))
                            }
                            className={`w-full h-full object-cover ${isCurrent ? 'animate-hero-pan' : ''}`}
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-emerald-950/50 to-slate-900 p-8 text-center">
                            <span className="font-display text-2xl font-bold text-white">
                              {settings.projectName}
                            </span>
                            <span className="text-xs text-slate-400 mt-1">{activeSurvey}</span>
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {/* Top-Right Showcase Controls */}
                  <div className="absolute top-4 right-4 z-[3] flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setHeroAutoPlay((p) => !p)}
                      aria-label={heroAutoPlay ? t.hero.pauseSlides : t.hero.playSlides}
                      className="w-8 h-8 rounded-lg bg-slate-950/75 border border-slate-700/80 text-slate-200 hover:border-emerald-400 flex items-center justify-center cursor-pointer transition-colors"
                    >
                      {heroAutoPlay ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setHeroSlideIdx((prev) => (prev - 1 + GALLERY_ITEMS.length) % GALLERY_ITEMS.length)
                      }
                      aria-label={t.gallery.prevImage}
                      className="w-8 h-8 rounded-lg bg-slate-950/75 border border-slate-700/80 text-slate-200 hover:border-emerald-400 flex items-center justify-center cursor-pointer transition-colors"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setHeroSlideIdx((prev) => (prev + 1) % GALLERY_ITEMS.length)}
                      aria-label={t.gallery.nextImage}
                      className="w-8 h-8 rounded-lg bg-slate-950/75 border border-slate-700/80 text-slate-200 hover:border-emerald-400 flex items-center justify-center cursor-pointer transition-colors"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Measured Contrast Scrim & Slide Caption */}
                  <div className="absolute inset-x-0 bottom-0 z-[2] bg-gradient-to-t from-black/90 via-black/45 to-transparent p-5 flex items-end justify-between gap-4">
                    <div className="min-w-0">
                      <div className="text-[11px] text-emerald-300 font-mono-num">
                        {String(heroSlideIdx + 1).padStart(2, '0')} / {String(GALLERY_ITEMS.length).padStart(2, '0')} · {activeSurvey} · {t.gallery.illustrativeLabel}
                      </div>
                      <div className="text-sm sm:text-base font-semibold text-white mt-0.5 truncate">
                        {lang === 'mr' ? activeSlide.titleMr : activeSlide.titleEn}
                      </div>
                      <div className="text-xs text-slate-300 mt-0.5 truncate">
                        {lang === 'mr' ? activeSlide.specsMr : activeSlide.specsEn}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={onGoLayout}
                      className="hidden sm:inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-950/85 border border-slate-600 text-xs font-semibold text-white hover:border-emerald-400 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                    >
                      <span>{t.nav.open3dMap}</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Clickable Showcase Index Tabs */}
                <div className="grid grid-cols-5 gap-2">
                  {GALLERY_ITEMS.map((item, idx) => {
                    const active = idx === heroSlideIdx;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setHeroSlideIdx(idx)}
                        className={`text-left px-2.5 py-2 rounded-lg border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#0b1326] border-emerald-500/80 text-white'
                            : 'bg-[#080f1e] border-slate-800/90 text-slate-400 hover:border-slate-600 hover:text-slate-200'
                        }`}
                      >
                        <div className="h-[2px] w-full rounded-full bg-slate-800 overflow-hidden mb-1.5">
                          <div
                            className={`h-full transition-all duration-300 ${
                              active ? 'w-full bg-emerald-400' : 'w-0'
                            }`}
                          />
                        </div>
                        <span className="block text-[11px] font-medium truncate">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* 4-COLUMN LIVE KPI & INTERACTIVE AVAILABILITY RIBBON */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-xl border border-slate-800 bg-[#080f1e] p-5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-400">{t.kpi.liveInventory}</span>
                  <span className="text-[11px] font-mono-num text-emerald-400">
                    {availPct.toFixed(0)}%
                  </span>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-bold text-emerald-400 font-mono-num">
                    {counts.available}
                  </span>
                  <span className="text-sm text-slate-400 font-mono-num">/ {counts.total}</span>
                </div>
                {/* Proportional Availability Bar */}
                <div className="flex h-1.5 w-full rounded-full overflow-hidden bg-slate-800">
                  <div className="bg-emerald-500" style={{ width: `${availPct}%` }} />
                  <div className="bg-amber-400" style={{ width: `${bookedPct}%` }} />
                  <div className="bg-rose-500" style={{ width: `${soldPct}%` }} />
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-mono-num text-slate-400">
                  <button
                    type="button"
                    onClick={() => handleQuickFilterJump('available')}
                    className="text-emerald-400 hover:underline cursor-pointer"
                  >
                    {t.kpi.available}: {counts.available}
                  </button>
                  <span>·</span>
                  <span className="text-amber-400">
                    {t.kpi.booked}: {counts.booked}
                  </span>
                  <span>·</span>
                  <span className="text-rose-400">
                    {t.kpi.sold}: {counts.sold}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => scrollTo('area-statement')}
                className="text-left rounded-xl border border-slate-800 hover:border-slate-600 bg-[#080f1e] p-5 transition-colors cursor-pointer"
              >
                <div className="text-xs text-slate-400">{t.kpi.totalLand}</div>
                <div className="mt-2 text-2xl sm:text-3xl font-bold text-white font-mono-num">
                  19,100 m²
                </div>
                <div className="mt-2 text-xs text-slate-400">{t.kpi.totalLandSub}</div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveLandId('open-space');
                  scrollTo('area-statement');
                }}
                className="text-left rounded-xl border border-slate-800 hover:border-slate-600 bg-[#080f1e] p-5 transition-colors cursor-pointer"
              >
                <div className="text-xs text-slate-400">{t.kpi.openSpace}</div>
                <div className="mt-2 text-2xl sm:text-3xl font-bold text-white font-mono-num">
                  1,800 m²*
                </div>
                <div className="mt-2 text-xs text-slate-400">{t.kpi.openSpaceSub}</div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveLandId('internal-road');
                  scrollTo('area-statement');
                }}
                className="text-left rounded-xl border border-slate-800 hover:border-slate-600 bg-[#080f1e] p-5 transition-colors cursor-pointer"
              >
                <div className="text-xs text-slate-400">{t.kpi.roadWidths}</div>
                <div className="mt-2 text-xl sm:text-2xl font-bold text-white font-mono-num">
                  {t.kpi.roadWidthsVal}
                </div>
                <div className="mt-2 text-xs text-slate-400">{t.kpi.roadWidthsSub}</div>
              </button>
            </div>
          </div>
        </section>

        {/* EMBEDDED INTERACTIVE 3D LAYOUT MAP SECTION */}
        <section id="interactive-map" ref={mapSectionRef} className="px-5 lg:px-10 py-14 border-t border-slate-800/80 scroll-mt-16">
          <div className="max-w-[1360px] mx-auto space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="space-y-1.5 max-w-2xl">
                <p className="text-xs text-emerald-400 font-medium">{t.mapSection.kicker}</p>
                <h2 className="font-display text-3xl font-bold text-white tracking-tight text-balance">
                  {t.mapSection.title}
                </h2>
                <p className="text-sm text-slate-400">{t.mapSection.subtitle}</p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Instant Plot Number Locator */}
                <form onSubmit={handleQuickLocateSubmit} className="flex items-center gap-1.5">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={locateInput}
                      onChange={(e) => {
                        setLocateInput(e.target.value);
                        if (locateError) setLocateError(null);
                      }}
                      placeholder={t.mapSection.locatePlaceholder}
                      aria-label={t.mapSection.locatePlaceholder}
                      className="w-24 sm:w-28 pl-8 pr-2.5 py-2 rounded-lg bg-[#080f1e] border border-slate-700 focus:border-emerald-500/70 focus:outline-none text-xs font-mono-num text-white placeholder:text-slate-500"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-3 py-2 rounded-lg border border-slate-700 hover:border-emerald-500/70 bg-[#0b1326] text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
                  >
                    {t.mapSection.locateBtn}
                  </button>
                </form>

                <button
                  type="button"
                  onClick={() => setMapTheme((m) => (m === 'dark' ? 'light' : 'dark'))}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-700 hover:border-slate-500 bg-[#0b1326] text-xs font-semibold text-slate-200 cursor-pointer whitespace-nowrap"
                >
                  {mapTheme === 'dark' ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-slate-300" />}
                  <span>{mapTheme === 'dark' ? t.mapSection.lightMode : t.mapSection.darkMode}</span>
                </button>
                <button
                  type="button"
                  onClick={onGoLayout}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>{t.mapSection.fullScreenBtn}</span>
                </button>
              </div>
            </div>

            {locateError && (
              <p className="text-xs text-amber-400">{locateError}</p>
            )}

            <div className="rounded-2xl overflow-hidden border border-slate-800">
              <InteractiveMapStage
                selectedPlotId={selectedPlotId}
                onSelectPlot={onSelectPlot}
                onOpenDrawer={onOpenDrawer}
                theme={mapTheme}
                cameraRef={cameraRef}
                className="h-[580px] lg:h-[640px]"
              />
            </div>
          </div>
        </section>

        {/* INTERACTIVE PLOT FINDER & BUDGET/EMI ESTIMATOR */}
        <PlotExplorerSection
          selectedPlotId={selectedPlotId}
          statusFilter={explorerFilter}
          onStatusFilterChange={setExplorerFilter}
          onLocateIn3D={handleLocatePlotIn3D}
          onInspectPlot={onSelectPlot}
          onRequestVisit={handleRequestVisitFromExplorer}
        />

        {/* OFFICIAL AREA STATEMENT & INTERACTIVE LAND BREAKDOWN */}
        <section id="area-statement" className="px-5 lg:px-10 py-16 border-t border-slate-800/80 bg-[#060b16] scroll-mt-16">
          <div className="max-w-[1360px] mx-auto space-y-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="space-y-1.5 max-w-2xl">
                <p className="text-xs text-emerald-400 font-medium">{t.areaSection.kicker}</p>
                <h2 className="font-display text-3xl font-bold text-white tracking-tight text-balance">
                  {t.areaSection.title}
                </h2>
                <p className="text-sm text-slate-400">{t.areaSection.subtitle}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="flex items-center gap-1 p-1 rounded-lg bg-[#080f1e] border border-slate-800">
                  {(['sqm', 'sqft', 'sqyd'] as const).map((unit) => (
                    <button
                      key={unit}
                      type="button"
                      onClick={() => setAreaUnit(unit)}
                      className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        areaUnit === unit
                          ? 'bg-emerald-500 text-slate-950'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {unit === 'sqm' ? 'm²' : unit === 'sqft' ? 'sq.ft' : 'sq.yd'}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => onOpenDrawer('schedule')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-slate-100 hover:bg-white text-slate-950 font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Table2 className="w-3.5 h-3.5" />
                  <span>{t.areaSection.viewScheduleBtn}</span>
                </button>
                <a
                  href={safePdfUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-700 hover:border-emerald-500/70 text-slate-200 font-semibold text-xs transition-colors whitespace-nowrap"
                >
                  <FileText className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{t.areaSection.originalPdfBtn}</span>
                </a>
              </div>
            </div>

            {/* Interactive Proportional Land-Use Breakdown Bar */}
            <div className="rounded-2xl border border-slate-800 bg-[#080f1e] p-5 space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-white">{t.areaSection.breakdownTitle}</div>
                  <p className="text-[11px] text-slate-400 mt-0.5">{t.areaSection.breakdownHint}</p>
                </div>
                <div className="text-right font-mono-num">
                  <div className="text-sm font-semibold text-white">
                    {lang === 'mr' ? activeLandRow.labelMr : activeLandRow.labelEn}
                  </div>
                  <div className="text-xs text-emerald-400">
                    {formatAreaByUnit(activeLandRow.sqm)} {areaUnit === 'sqm' ? 'm²' : areaUnit === 'sqft' ? 'sq.ft' : 'sq.yd'} · {((activeLandRow.sqm / totalSqm) * 100).toFixed(1)}%
                  </div>
                </div>
              </div>

              <div className="flex h-4 w-full rounded-lg overflow-hidden gap-0.5 bg-slate-900">
                {LAND_BREAKDOWN_SEGMENTS.map((seg) => {
                  const sharePct = (seg.sqm / totalSqm) * 100;
                  const isActive = activeLandId === seg.id;
                  return (
                    <button
                      key={seg.id}
                      type="button"
                      onMouseEnter={() => setActiveLandId(seg.id)}
                      onFocus={() => setActiveLandId(seg.id)}
                      onClick={() => setActiveLandId(seg.id)}
                      aria-label={seg.id}
                      style={{ width: `${Math.max(sharePct, 1.2)}%` }}
                      className={`h-full transition-opacity cursor-pointer ${seg.color} ${
                        isActive ? 'opacity-100' : 'opacity-55 hover:opacity-90'
                      }`}
                    />
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
                {LAND_BREAKDOWN_SEGMENTS.map((seg) => {
                  const row = OFFICIAL_AREA_STATEMENT.find((r) => r.id === seg.id);
                  if (!row) return null;
                  const isActive = activeLandId === seg.id;
                  return (
                    <button
                      key={seg.id}
                      type="button"
                      onClick={() => setActiveLandId(seg.id)}
                      className={`inline-flex items-center gap-2 transition-colors cursor-pointer ${
                        isActive ? 'text-white font-semibold' : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <span className={`w-2.5 h-2.5 rounded-sm shrink-0 ${seg.swatch}`} />
                      <span className="truncate max-w-[200px]">
                        {lang === 'mr' ? row.labelMr : row.labelEn.replace('Area Under ', '')}
                      </span>
                      <span className="font-mono-num text-[11px] text-slate-400">
                        {((seg.sqm / totalSqm) * 100).toFixed(1)}%
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Official Area Table */}
              <div className="lg:col-span-7 rounded-2xl border border-slate-800 overflow-x-auto bg-[#080f1e]">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#0b1326] text-slate-400 text-xs border-b border-slate-800">
                    <tr>
                      <th className="px-5 py-3.5 font-semibold">{t.areaSection.colParticulars}</th>
                      <th className="px-5 py-3.5 font-semibold text-right whitespace-nowrap">
                        {areaUnit === 'sqm'
                          ? t.areaSection.colSqm
                          : areaUnit === 'sqft'
                            ? t.areaSection.colSqft
                            : t.areaSection.colSqyd}
                      </th>
                      <th className="px-5 py-3.5 font-semibold text-right whitespace-nowrap">
                        {t.areaSection.colShare}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {OFFICIAL_AREA_STATEMENT.map((row) => {
                      const isHighlighted = activeLandId === row.id;
                      return (
                        <tr
                          key={row.id}
                          onMouseEnter={() => setActiveLandId(row.id)}
                          onClick={() => setActiveLandId(row.id)}
                          className={`transition-colors cursor-pointer ${
                            isHighlighted
                              ? 'bg-emerald-500/10'
                              : row.highlight
                                ? 'bg-emerald-500/5 hover:bg-emerald-500/10'
                                : 'hover:bg-slate-800/40'
                          }`}
                        >
                          <td className="px-5 py-3.5">
                            <div className={row.highlight || isHighlighted ? 'font-semibold text-white' : 'text-slate-200'}>
                              {lang === 'mr' ? row.labelMr : row.labelEn}
                            </div>
                            {(row.noteEn || row.noteMr) && (
                              <p className="text-[11px] text-slate-400 mt-1">
                                {lang === 'mr' ? row.noteMr : row.noteEn}
                              </p>
                            )}
                          </td>
                          <td className="px-5 py-3.5 text-right font-mono-num font-semibold text-white whitespace-nowrap">
                            {formatAreaByUnit(row.sqm)}
                          </td>
                          <td className="px-5 py-3.5 text-right font-mono-num text-slate-400 whitespace-nowrap">
                            {((row.sqm / totalSqm) * 100).toFixed(1)}%
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Sanction Metadata & Numbered Highlights */}
              <div className="lg:col-span-5 space-y-6">
                <div className="rounded-2xl border border-slate-800 bg-[#080f1e] p-5 space-y-3 text-xs">
                  <h3 className="font-display text-base font-bold text-white">
                    {t.areaSection.sanctionTitle}
                  </h3>
                  <div className="space-y-2 pt-1 divide-y divide-slate-800/70">
                    <div className="flex justify-between gap-4 pt-2 first:pt-0">
                      <span className="text-slate-400">{t.areaSection.surveyLabel}</span>
                      <span className="font-mono-num text-white text-right">{activeSurvey}</span>
                    </div>
                    <div className="flex justify-between gap-4 pt-2">
                      <span className="text-slate-400">{t.areaSection.mouzaLabel}</span>
                      <span className="text-slate-200 text-right">{activeAddress}</span>
                    </div>
                    <div className="flex justify-between gap-4 pt-2">
                      <span className="text-slate-400">{t.areaSection.sanctionCodeLabel}</span>
                      <span className="font-mono-num text-emerald-400 text-right">
                        {activeSanctionCode} · {activeSanctionDate}
                      </span>
                    </div>
                    <div className="flex justify-between gap-4 pt-2">
                      <span className="text-slate-400">{t.areaSection.architectLabel}</span>
                      <span className="text-slate-200 text-right">{activeArchitect}</span>
                    </div>
                    <div className="flex justify-between gap-4 pt-2">
                      <span className="text-slate-400">{t.areaSection.ownersLabel}</span>
                      <span className="text-slate-300 text-right">
                        {activeOwners}
                      </span>
                    </div>
                    <div className="flex items-start justify-between gap-4 pt-2">
                      <span className="text-slate-400">{t.hero.reraLabel}</span>
                      <div className="text-right space-y-1.5">
                        {reraNumber ? (
                          <a
                            href={reraWebsiteUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="font-mono-num text-emerald-400 hover:underline block"
                          >
                            {reraNumber}
                          </a>
                        ) : (
                          <span className="text-amber-300/90 text-[11px] block">
                            {t.hero.reraPendingNote}
                          </span>
                        )}
                        {reraQrUrl && (
                          <a
                            href={reraWebsiteUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-block bg-white p-1 rounded border border-slate-700"
                          >
                            <img
                              src={reraQrUrl}
                              alt={t.hero.reraLabel}
                              loading="lazy"
                              decoding="async"
                              className="w-16 h-16 object-contain"
                            />
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <h3 className="font-display text-base font-bold text-white">
                    {t.areaSection.highlightsTitle}
                  </h3>
                  <div className="divide-y divide-slate-800/80 border-t border-b border-slate-800/80">
                    {t.areaSection.highlights.map((h) => (
                      <div key={h.title} className="py-3.5">
                        <div className="text-sm font-semibold text-white">{h.title}</div>
                        <p className="text-xs text-slate-400 mt-1 leading-relaxed">{h.desc}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3D ARCHITECTURAL RENDER GALLERY */}
        <section id="gallery" className="px-5 lg:px-10 py-16 border-t border-slate-800/80 scroll-mt-16">
          <div className="max-w-[1360px] mx-auto space-y-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="space-y-1.5 max-w-2xl">
                <p className="text-xs text-emerald-400 font-medium">{t.gallery.kicker}</p>
                <h2 className="font-display text-3xl font-bold text-white tracking-tight text-balance">
                  {t.gallery.title}
                </h2>
                <p className="text-sm text-slate-400">{t.gallery.subtitle}</p>
              </div>
              <div className="flex items-center gap-1 p-1 rounded-lg bg-[#080f1e] border border-slate-800">
                {(['all', 'masterplan', 'infrastructure', 'amenities'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setGalleryFilter(cat)}
                    className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      galleryFilter === cat
                        ? 'bg-emerald-500 text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {t.gallery.tabs[cat]}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredGallery.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setLightboxIdx(idx)}
                  className={`group text-left rounded-2xl border border-slate-800 overflow-hidden bg-[#080f1e] hover:border-emerald-500/60 transition-colors cursor-pointer ${
                    idx === 0 && galleryFilter === 'all' ? 'md:col-span-2' : ''
                  }`}
                >
                  <div
                    className={`relative w-full overflow-hidden bg-slate-900 ${
                      idx === 0 && galleryFilter === 'all' ? 'aspect-[16/9]' : 'aspect-[4/3]'
                    }`}
                  >
                    <img
                      src={item.src}
                      alt={lang === 'mr' ? item.titleMr : item.titleEn}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                    <span className="absolute bottom-2.5 left-2.5 px-2 py-0.5 rounded bg-black/75 text-[10px] font-medium text-slate-200 tracking-wide">
                      {t.gallery.illustrativeLabel}
                    </span>
                    <span className="absolute top-3 right-3 w-8 h-8 rounded-lg bg-slate-950/75 border border-slate-700/80 flex items-center justify-center text-white opacity-0 group-hover:opacity-100 transition-opacity">
                      <Maximize2 className="w-3.5 h-3.5" />
                    </span>
                  </div>
                  <div className="p-5 flex items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <h3 className="font-display font-semibold text-white text-base">
                        {lang === 'mr' ? item.titleMr : item.titleEn}
                      </h3>
                      <p className="text-xs text-slate-400 leading-relaxed">
                        {lang === 'mr' ? item.subtitleMr : item.subtitleEn}
                      </p>
                      <p className="text-[11px] font-mono-num text-emerald-400 pt-1">
                        {lang === 'mr' ? item.specsMr : item.specsEn}
                      </p>
                    </div>
                    <ArrowUpRight className="w-4 h-4 text-slate-500 group-hover:text-emerald-400 shrink-0 mt-1 transition-colors" />
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* SITE LOCATION, CONNECTIVITY & DIRECT CALLBACK FORM */}
        <section id="location" className="px-5 lg:px-10 py-16 border-t border-slate-800/80 bg-[#060b16] scroll-mt-16">
          <div className="max-w-[1360px] mx-auto space-y-8">
            <div className="space-y-1.5 max-w-2xl">
              <p className="text-xs text-emerald-400 font-medium">{t.location.kicker}</p>
              <h2 className="font-display text-3xl font-bold text-white tracking-tight text-balance">
                {settings.locationTitle?.trim() || t.location.title}
              </h2>
              <p className="text-sm text-slate-400">{activeAddress}</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <div className="lg:col-span-7 flex flex-col gap-5">
                <div className="rounded-2xl overflow-hidden border border-slate-800 bg-slate-900 min-h-[340px] flex-1">
                  <iframe
                    title={`${settings.projectName} Location Map`}
                    src={buildGoogleMapsEmbedUrl(settings)}
                    className="w-full h-full min-h-[340px] border-0"
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                  />
                </div>

                {/* Compact Survey Boundaries & Quick Action Strip */}
                <div className="rounded-2xl border border-slate-800 bg-[#080f1e] p-5 space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <span className="text-slate-500">{t.location.north}</span>
                      <div className="text-slate-200 mt-0.5">{PROJECT_META.boundaries.north[lang]}</div>
                    </div>
                    <div>
                      <span className="text-slate-500">{t.location.south}</span>
                      <div className="text-slate-200 mt-0.5">{PROJECT_META.boundaries.south[lang]}</div>
                    </div>
                    <div>
                      <span className="text-slate-500">{t.location.east}</span>
                      <div className="text-slate-200 mt-0.5">{PROJECT_META.boundaries.east[lang]}</div>
                    </div>
                    <div>
                      <span className="text-slate-500">{t.location.west}</span>
                      <div className="text-slate-200 mt-0.5">{PROJECT_META.boundaries.west[lang]}</div>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="text-[11px] text-slate-400">{t.location.gpsLabel}</div>
                      <div className="font-mono-num text-sm font-semibold text-white">
                        {formatCoordinatesLabel(settings.latitude, settings.longitude)}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={buildGoogleMapsUrl(settings)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs transition-colors whitespace-nowrap"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>{t.location.openMapsBtn}</span>
                      </a>
                      <a
                        href={buildWhatsappPinUrl(settings.whatsappNumber, settings.projectName, lang, settings)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700 hover:border-slate-500 text-white font-semibold text-xs transition-colors whitespace-nowrap"
                      >
                        <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />
                        <span>{t.location.whatsappPinBtn}</span>
                      </a>
                      <a
                        href={buildTelUrl(settings.phoneNumber)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700 hover:border-slate-500 text-white font-semibold text-xs transition-colors whitespace-nowrap"
                      >
                        <Phone className="w-3.5 h-3.5 text-emerald-400" />
                        <span>{t.location.callNowBtn}</span>
                      </a>
                    </div>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5 flex flex-col gap-5">
                <SiteVisitForm preselectedPlot={visitPlot} />

                <div className="rounded-2xl border border-slate-800 bg-[#080f1e] p-5 space-y-1.5">
                  <div className="text-xs text-slate-400">{t.location.bookingDeskLabel}</div>
                  <div className="font-mono-num text-xl font-bold text-emerald-400">
                    {settings.phoneNumber}
                  </div>
                  {settings.contactEmail && (
                    <div className="text-xs font-mono-num text-slate-300">{settings.contactEmail}</div>
                  )}
                  {settings.officeHours && (
                    <div className="text-xs text-slate-400">{settings.officeHours}</div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* QUIET FOOTER */}
      <footer className="border-t border-slate-800 px-5 lg:px-10 py-10 bg-[#04070f]">
        <div className="max-w-[1360px] mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-1">
            <div className="font-display text-lg font-bold text-white">{settings.projectName}</div>
            <p className="text-xs text-slate-400 max-w-md">{settings.footerTagline?.trim() || t.footer.tagline}</p>
            <p className="text-[11px] text-slate-500 pt-1">
              {settings.projectName} · {activeSurvey} · {activeAddress}
            </p>
            <p className="text-[11px] text-slate-500">
              {reraNumber ? (
                <a
                  href={reraWebsiteUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-emerald-400 underline underline-offset-2 font-mono-num"
                >
                  {t.hero.reraLabel}: {reraNumber}
                </a>
              ) : (
                <span>{t.hero.reraPendingNote}</span>
              )}
              {' · '}
              <span>{t.gallery.illustrativeNote}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-xs text-slate-300">
            <button
              type="button"
              onClick={onGoLayout}
              className="hover:text-white cursor-pointer whitespace-nowrap"
            >
              {t.nav.layoutPage}
            </button>
            <button
              type="button"
              onClick={() => onOpenDrawer('schedule')}
              className="hover:text-white cursor-pointer whitespace-nowrap"
            >
              {t.nav.schedule}
            </button>
            <a
              href={buildTelUrl(settings.phoneNumber)}
              className="font-mono-num text-emerald-400 hover:text-emerald-300 whitespace-nowrap"
            >
              {settings.phoneNumber}
            </a>
            <button
              type="button"
              onClick={onOpenAdmin}
              className="inline-flex items-center gap-1.5 text-slate-400 hover:text-white cursor-pointer whitespace-nowrap"
            >
              <Shield className="w-3.5 h-3.5" />
              <span>{t.footer.adminPortal}</span>
            </button>
          </div>
        </div>
      </footer>

      {/* Interactive Keyboard-Navigable Gallery Lightbox */}
      {activeLightboxItem && lightboxIdx !== null && (
        <div
          className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center p-4"
          onClick={() => setLightboxIdx(null)}
          role="dialog"
          aria-modal="true"
          aria-label={lang === 'mr' ? activeLightboxItem.titleMr : activeLightboxItem.titleEn}
        >
          <button
            type="button"
            onClick={() => setLightboxIdx(null)}
            className="absolute top-5 right-5 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>{t.gallery.closeLightbox}</span>
          </button>

          {filteredGallery.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxIdx((lightboxIdx - 1 + filteredGallery.length) % filteredGallery.length);
                }}
                aria-label={t.gallery.prevImage}
                className="absolute left-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-slate-900/90 border border-slate-700 text-white hover:border-emerald-400 flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxIdx((lightboxIdx + 1) % filteredGallery.length);
                }}
                aria-label={t.gallery.nextImage}
                className="absolute right-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-slate-900/90 border border-slate-700 text-white hover:border-emerald-400 flex items-center justify-center cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </>
          )}

          <div className="max-w-5xl w-full space-y-3" onClick={(e) => e.stopPropagation()}>
            <img
              src={activeLightboxItem.src}
              alt={lang === 'mr' ? activeLightboxItem.titleMr : activeLightboxItem.titleEn}
              referrerPolicy="no-referrer"
              className="w-full max-h-[78vh] object-contain rounded-xl border border-slate-800"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm px-1">
              <div>
                <p className="font-semibold text-white">
                  {lang === 'mr' ? activeLightboxItem.titleMr : activeLightboxItem.titleEn}
                </p>
                <p className="text-xs text-slate-400 mt-0.5">
                  {lang === 'mr' ? activeLightboxItem.specsMr : activeLightboxItem.specsEn} · {t.gallery.illustrativeLabel}
                </p>
              </div>
              <span className="font-mono-num text-xs text-emerald-400">
                {lightboxIdx + 1} / {filteredGallery.length}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
