import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Droplets,
  ExternalLink,
  FileText,
  Globe,
  Home,
  Lamp,
  MapPin,
  Maximize2,
  Menu,
  MessageCircle,
  Moon,
  Phone,
  RefreshCw,
  Route,
  Search,
  Shield,
  Sun,
  Table2,
  Trees,
  Users,
  Waves,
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
import { DewadaLogo } from '../components/DewadaLogo';
import { LegalModal, LegalModalType } from '../components/LegalModal';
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
  { id: 'plots-area', color: 'bg-[#172B25]', swatch: 'bg-[#172B25]', sqm: 12859.29 },
  { id: 'internal-road', color: 'bg-[#254638]', swatch: 'bg-[#254638]', sqm: 3340.71 },
  { id: 'open-space', color: 'bg-[#5E8C6A]', swatch: 'bg-[#5E8C6A]', sqm: 1800.0 },
  { id: 'dp-road', color: 'bg-[#C4A46B]', swatch: 'bg-[#C4A46B]', sqm: 1000.0 },
  { id: 'non-used', color: 'bg-[#85877F]', swatch: 'bg-[#85877F]', sqm: 100.0 },
] as const;

const INFRA_ICONS = {
  roads: Route,
  lighting: Lamp,
  water: Droplets,
  drainage: Waves,
  landscaping: Trees,
  community: Users,
} as const;

// Put entrance gate first to match luxury architectural hero composition
const HERO_SLIDES = [
  GALLERY_ITEMS.find((g) => g.id === 'entrance-gate') || GALLERY_ITEMS[0],
  ...GALLERY_ITEMS.filter((g) => g.id !== 'entrance-gate'),
];

const SECTION_IDS = [
  'overview',
  'interactive-map',
  'plot-explorer',
  'infrastructure',
  'gallery',
  'location',
] as const;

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

  const [mapTheme, setMapTheme] = useState<MapTheme>(settings.defaultMapTheme ?? 'light');
  const [heroSlideIdx, setHeroSlideIdx] = useState(0);
  const [heroImgErrors, setHeroImgErrors] = useState<Record<string, boolean>>({});
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<string>('overview');

  // Quick plot jump bar above masterplan
  const [locateInput, setLocateInput] = useState('');
  const [locateError, setLocateError] = useState<string | null>(null);

  // Linked filter for Plot Explorer
  const [explorerFilter, setExplorerFilter] = useState<ExplorerQuickFilter>('all');

  // Area Statement unit & active segment
  const [areaUnit, setAreaUnit] = useState<'sqm' | 'sqft' | 'sqyd'>('sqm');
  const [activeLandId, setActiveLandId] = useState<string>('plots-area');

  // Gallery filter & lightbox
  const [galleryFilter, setGalleryFilter] = useState<'all' | 'masterplan' | 'infrastructure' | 'amenities'>('all');
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  // Pre-selected plot for site visit form
  const [visitPlot, setVisitPlot] = useState<MergedPlot | null>(null);

  // Legal modal (Privacy Policy / Terms)
  const [legalDoc, setLegalDoc] = useState<LegalModalType | null>(null);

  const mapSectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (settings.defaultMapTheme) {
      setMapTheme(settings.defaultMapTheme);
    }
  }, [settings.defaultMapTheme]);

  // Smooth hero slideshow (respects reduced motion)
  useEffect(() => {
    if (HERO_SLIDES.length <= 1) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => {
      setHeroSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 7000);
    return () => window.clearInterval(timer);
  }, []);

  // Header scroll state
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Lock body scroll when mobile drawer open
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mobileMenuOpen]);

  // Track active nav section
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

  const filteredGallery = useMemo(() => {
    if (galleryFilter === 'all') return GALLERY_ITEMS;
    return GALLERY_ITEMS.filter((g) => g.category === galleryFilter);
  }, [galleryFilter]);

  useEffect(() => {
    if (lightboxIdx !== null && lightboxIdx >= filteredGallery.length) {
      setLightboxIdx(null);
    }
  }, [filteredGallery.length, lightboxIdx]);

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

  const scrollTo = useCallback((id: string) => {
    setMobileMenuOpen(false);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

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
      (p) =>
        p.plotNumber.toLowerCase() === cleaned.toLowerCase() ||
        p.plotNumber.replace(/^0+/, '').toLowerCase() === cleaned.replace(/^0+/, '').toLowerCase() ||
        p.id.toLowerCase() === cleaned.toLowerCase()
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
      scrollTo('enquiry');
    },
    [scrollTo]
  );

  const totalSqm = 19100;
  const formatAreaByUnit = (sqm: number) => {
    if (areaUnit === 'sqft') return formatNumber(sqm * SQM_TO_SQFT, 0);
    if (areaUnit === 'sqyd') return formatNumber(sqm * SQM_TO_SQYD, 1);
    return formatNumber(sqm, 2);
  };

  const navItems = [
    { id: 'overview', label: t.nav.overview },
    { id: 'interactive-map', label: t.nav.map },
    { id: 'plot-explorer', label: t.nav.plots },
    { id: 'infrastructure', label: t.nav.infrastructure },
    { id: 'gallery', label: t.nav.gallery },
    { id: 'location', label: t.nav.location },
  ] as const;

  const activeLandRow = OFFICIAL_AREA_STATEMENT.find((r) => r.id === activeLandId) || OFFICIAL_AREA_STATEMENT[4];
  const activeLightboxItem = lightboxIdx !== null ? filteredGallery[lightboxIdx] : null;
  const featuredGalleryItem = GALLERY_ITEMS.find((g) => g.id === 'landscaped-park') || GALLERY_ITEMS[0];
  const supportingGalleryItems = [
    GALLERY_ITEMS.find((g) => g.id === 'entrance-gate') || GALLERY_ITEMS[1],
    GALLERY_ITEMS.find((g) => g.id === 'internal-roads') || GALLERY_ITEMS[2],
  ].filter(Boolean);

  return (
    <div className="min-h-screen bg-[#F5F3ED] text-[#333B35] pb-16 md:pb-0 overflow-x-clip">
      {/* HEADER — Transparent over Hero, solid warm ivory on scroll */}
      <header
        className={`fixed top-0 inset-x-0 z-40 h-16 sm:h-[72px] transition-all duration-300 ${
          scrolled
            ? 'bg-[#F5F3ED]/96 backdrop-blur-md border-b border-[#DDD5C7]'
            : 'bg-gradient-to-b from-[#F5F3ED]/85 to-transparent'
        }`}
      >
        <div className="max-w-[1320px] h-full mx-auto px-4 sm:px-6 lg:px-10 flex items-center justify-between gap-4">
          {/* Left: Logo */}
          <a
            href="#/"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="shrink-0"
            aria-label={settings.projectName}
          >
            <span className="lg:hidden">
              <DewadaLogo name={settings.projectName} compact />
            </span>
            <span className="hidden lg:inline-flex">
              <DewadaLogo name={settings.projectName} />
            </span>
          </a>

          {/* Center: Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-6 text-[13px] font-medium">
            {navItems.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => scrollTo(item.id)}
                  className={`relative py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive ? 'text-[#172B25] font-semibold' : 'text-[#333B35]/80 hover:text-[#172B25]'
                  }`}
                >
                  <span>{item.label}</span>
                  <span
                    className={`absolute left-0 right-0 -bottom-0.5 h-[1.5px] bg-[#C4A46B] transition-transform origin-left duration-200 ${
                      isActive ? 'scale-x-100' : 'scale-x-0'
                    }`}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </nav>

          {/* Right: Desktop Actions */}
          <div className="hidden lg:flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex items-center gap-1.5 px-3 h-9 rounded-full border border-[#172B25]/25 hover:border-[#172B25] text-xs font-semibold text-[#172B25] bg-[#F5F3ED]/60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Globe className="w-3.5 h-3.5 text-[#254638]" />
              <span>{lang === 'en' ? 'मराठी' : 'EN'}</span>
            </button>
            <a
              href={buildWhatsappVisitUrl(settings.whatsappNumber, settings.projectName, lang, activeSurvey)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-full border border-[#172B25]/35 hover:bg-[#EBE5D9] text-xs font-semibold text-[#172B25] transition-colors whitespace-nowrap shrink-0"
            >
              <MessageCircle className="w-3.5 h-3.5 text-[#1F7A4D]" />
              <span>{t.nav.whatsapp}</span>
            </a>
            <button
              type="button"
              onClick={() => scrollTo('enquiry')}
              className="px-4 h-9 rounded-full bg-[#172B25] hover:bg-[#254638] text-[#F5F3ED] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {t.nav.enquire}
            </button>
          </div>

          {/* Mobile: Hamburger Menu Trigger */}
          <div className="flex lg:hidden items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={toggleLang}
              aria-label="Toggle Language"
              className="h-10 px-2.5 rounded-full border border-[#172B25]/20 bg-[#F5F3ED]/70 text-[11px] font-semibold text-[#172B25] cursor-pointer whitespace-nowrap"
            >
              {lang === 'en' ? 'मराठी' : 'EN'}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="w-11 h-11 rounded-full flex items-center justify-center text-[#172B25] hover:bg-[#172B25]/10 cursor-pointer transition-colors"
            >
              <Menu className="w-6 h-6" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Full-Height Slide-Out Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-[#172B25]/45 backdrop-blur-[2px]"
          onClick={() => setMobileMenuOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="absolute right-0 top-0 bottom-0 w-[min(320px,88vw)] bg-[#F5F3ED] border-l border-[#DDD5C7] flex flex-col justify-between p-6 overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-6">
              <div className="flex items-center justify-between pb-4 border-b border-[#DDD5C7]">
                <DewadaLogo compact />
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close menu"
                  className="w-11 h-11 rounded-full flex items-center justify-center text-[#172B25] hover:bg-[#EBE5D9] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <nav className="flex flex-col">
                {navItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => scrollTo(item.id)}
                    className="h-12 flex items-center justify-between text-left border-b border-[#EBE5D9] text-base font-display text-[#172B25] hover:text-[#254638] cursor-pointer"
                  >
                    <span>{item.label}</span>
                    <ArrowRight className="w-4 h-4 text-[#C4A46B]" />
                  </button>
                ))}
              </nav>
            </div>

            <div className="space-y-3 pt-6">
              <button
                type="button"
                onClick={() => scrollTo('enquiry')}
                className="w-full h-12 rounded-full bg-[#172B25] hover:bg-[#254638] text-[#F5F3ED] font-semibold text-sm cursor-pointer transition-colors"
              >
                {t.hero.secondaryCta}
              </button>
              <a
                href={buildWhatsappVisitUrl(settings.whatsappNumber, settings.projectName, lang, activeSurvey)}
                target="_blank"
                rel="noreferrer"
                className="w-full h-12 rounded-full border border-[#172B25] text-[#172B25] hover:bg-[#EBE5D9] font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <MessageCircle className="w-4 h-4 text-[#1F7A4D]" />
                <span>{t.hero.whatsappCta}</span>
              </a>
              <a
                href={buildTelUrl(settings.phoneNumber)}
                className="w-full h-10 flex items-center justify-center gap-2 text-xs font-mono-num font-semibold text-[#61655F]"
              >
                <Phone className="w-3.5 h-3.5 text-[#C4A46B]" />
                <span>{settings.phoneNumber}</span>
              </a>
            </div>
          </div>
        </div>
      )}

      <main>
        {/* HERO SECTION — Full-Width Architectural First Impression */}
        <section
          id="overview"
          className="relative w-full min-h-[560px] h-[78svh] max-h-[660px] sm:h-[82vh] sm:min-h-[620px] sm:max-h-[820px] overflow-hidden bg-[#EBE5D9]"
        >
          {/* Background Architectural Imagery Slides */}
          {HERO_SLIDES.map((slide, idx) => {
            const isCurrent = idx === heroSlideIdx;
            const failed = heroImgErrors[slide.id];
            return (
              <div
                key={slide.id}
                className={`absolute inset-0 transition-opacity duration-1000 ${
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
                    decoding={idx === 0 ? 'sync' : 'async'}
                    onError={() => setHeroImgErrors((prev) => ({ ...prev, [slide.id]: true }))}
                    className={`w-full h-full object-cover object-center ${
                      isCurrent ? 'animate-hero-pan' : ''
                    }`}
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-[#EBE5D9] to-[#D8CEBA]" />
                )}
              </div>
            );
          })}

          {/* Warm Ivory Architectural Readability Scrim */}
          <div
            className="absolute inset-0 z-[2] bg-gradient-to-b from-[#F5F3ED]/94 via-[#F5F3ED]/72 to-[#F5F3ED]/30 lg:bg-gradient-to-r lg:from-[#F5F3ED]/95 lg:via-[#F5F3ED]/74 lg:to-transparent"
            aria-hidden="true"
          />

          {/* Foreground Editorial Content */}
          <div className="relative z-[3] h-full max-w-[1320px] mx-auto px-5 sm:px-6 lg:px-10 pt-24 sm:pt-28 pb-16 flex flex-col justify-between">
            <div className="max-w-xl my-auto space-y-5 sm:space-y-6">
              <div className="inline-flex items-center gap-2 text-xs sm:text-[13px] font-semibold uppercase tracking-[0.16em] text-[#7D6333]">
                <MapPin className="w-4 h-4 text-[#C4A46B] shrink-0" />
                <span>{settings.heroKicker?.trim() || t.hero.kicker}</span>
              </div>

              <h1 className="font-display font-normal text-[#172B25] leading-[1.06] tracking-[-0.015em] text-[clamp(2.5rem,7.2vw,4.5rem)]">
                {settings.heroHeadline?.trim() ? (
                  settings.heroHeadline.trim()
                ) : (
                  <>
                    <span className="block">{t.hero.headlineLine1}</span>
                    <span className="block italic text-[#1E3B31]">{t.hero.headlineLine2}</span>
                  </>
                )}
              </h1>

              <p className="text-[15px] sm:text-lg text-[#2C3630] leading-relaxed max-w-md font-medium">
                {t.hero.subcopy}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => scrollTo('plot-explorer')}
                  className="inline-flex items-center justify-center gap-2 px-6 h-12 rounded-full bg-[#172B25] hover:bg-[#254638] text-[#F5F3ED] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>{t.hero.primaryCta}</span>
                  <ArrowRight className="w-4 h-4 text-[#C4A46B]" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollTo('enquiry')}
                  className="inline-flex items-center justify-center gap-2 px-6 h-12 rounded-full border border-[#172B25]/70 bg-[#F5F3ED]/75 hover:bg-[#F5F3ED] text-[#172B25] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>{t.hero.secondaryCta}</span>
                </button>
              </div>
            </div>

            {/* Bottom Hero Controls: Carousel Dots + Illustrative Label */}
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                {HERO_SLIDES.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setHeroSlideIdx(idx)}
                    aria-label={`Slide ${idx + 1}`}
                    className={`transition-all rounded-full cursor-pointer ${
                      idx === heroSlideIdx
                        ? 'w-7 h-2 bg-[#172B25]'
                        : 'w-2 h-2 bg-[#172B25]/35 hover:bg-[#172B25]/60'
                    }`}
                  />
                ))}
              </div>
              <span className="px-2.5 py-1 rounded-full bg-[#172B25]/70 text-[#F5F3ED] text-[10px] font-medium tracking-wide">
                {t.gallery.illustrativeLabel}
              </span>
            </div>
          </div>
        </section>

        {/* Live Data Failure Warning Banner */}
        {dataError && (
          <div
            role="alert"
            className="bg-[#FDF3E3] border-b border-[#C98A2E]/45 px-4 sm:px-6 lg:px-10 py-3"
          >
            <div className="max-w-[1320px] mx-auto flex flex-wrap items-center justify-between gap-3 text-xs text-[#6B4A14]">
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="w-4 h-4 text-[#C98A2E] shrink-0" />
                <span>{t.hero.dataErrorBanner}</span>
              </div>
              <div className="flex items-center gap-3">
                <a
                  href={buildTelUrl(settings.phoneNumber)}
                  className="font-mono-num font-semibold underline whitespace-nowrap"
                >
                  {settings.phoneNumber}
                </a>
                <button
                  type="button"
                  onClick={() => {
                    retryLoadPublicState();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#C98A2E] hover:bg-[#C98A2E]/15 font-semibold cursor-pointer whitespace-nowrap"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>{t.hero.retryBtn}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* PROJECT STATISTICS BAR — Overlapping 2×2 Mobile / 4-Col Desktop */}
        <section className="relative z-10 -mt-8 sm:-mt-10 px-4 sm:px-6 lg:px-10 pb-8 sm:pb-12">
          <div className="max-w-[1180px] mx-auto rounded-2xl bg-[#FAF8F3] border border-[#DDD5C7] shadow-sm overflow-hidden">
            <div className="grid grid-cols-2 lg:grid-cols-4">
              {[
                {
                  Icon: Home,
                  value: String(counts.total || 54),
                  label: t.kpi.totalPlots,
                  sub: `${counts.available} ${t.kpi.available} · ${counts.booked} ${t.kpi.booked} · ${counts.sold} ${t.kpi.sold}`,
                  action: () => scrollTo('plot-explorer'),
                },
                {
                  Icon: Maximize2,
                  value: '19,100 m²',
                  label: t.kpi.totalLand,
                  sub: t.kpi.totalLandSub,
                  action: () => scrollTo('area-statement'),
                },
                {
                  Icon: Trees,
                  value: '1,800 m²',
                  label: t.kpi.openSpace,
                  sub: t.kpi.openSpaceSub,
                  action: () => {
                    setActiveLandId('open-space');
                    scrollTo('area-statement');
                  },
                },
                {
                  Icon: Route,
                  value: '36 / 9 / 7.5 m',
                  label: t.kpi.roadWidths,
                  sub: t.kpi.roadWidthsSub,
                  action: () => {
                    setActiveLandId('internal-road');
                    scrollTo('area-statement');
                  },
                },
              ].map((stat, idx) => (
                <button
                  key={stat.label}
                  type="button"
                  onClick={stat.action}
                  className={`flex flex-col items-center justify-center text-center px-3 py-5 sm:px-5 sm:py-6 hover:bg-[#EBE5D9]/60 transition-colors cursor-pointer ${
                    idx % 2 === 1 ? 'border-l border-[#C4A46B]/35' : ''
                  } ${idx >= 2 ? 'border-t lg:border-t-0 lg:border-l border-[#C4A46B]/35' : ''}`}
                >
                  <stat.Icon className="w-5 h-5 text-[#254638] stroke-[1.6] mb-2" />
                  <span className="font-mono-num text-xl sm:text-2xl font-bold text-[#172B25] leading-tight">
                    {stat.value}
                  </span>
                  <span className="text-xs font-semibold text-[#333B35] mt-1">{stat.label}</span>
                  <span className="hidden sm:block text-[11px] text-[#85877F] mt-0.5 line-clamp-1">
                    {stat.sub}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* INTERACTIVE MASTER PLAN SECTION */}
        <section
          id="interactive-map"
          ref={mapSectionRef}
          className="px-4 sm:px-6 lg:px-10 py-10 sm:py-16 scroll-mt-16"
        >
          <div className="max-w-[1320px] mx-auto space-y-6">
            <div className="text-center max-w-2xl mx-auto space-y-2.5">
              <div className="flex items-center justify-center gap-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8A6D3B]">
                <span className="h-[1px] w-8 bg-[#C4A46B]" aria-hidden="true" />
                <span>{t.mapSection.kicker}</span>
                <span className="h-[1px] w-8 bg-[#C4A46B]" aria-hidden="true" />
              </div>
              <h2 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-normal text-[#172B25] tracking-tight">
                {t.mapSection.title}
              </h2>
              <p className="text-sm sm:text-base text-[#61655F] leading-relaxed">
                {t.mapSection.subtitle}
              </p>
            </div>

            {/* Clean Toolbar: Quick Locate + Theme + Full-Screen */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <form onSubmit={handleQuickLocateSubmit} className="flex items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#85877F] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={locateInput}
                    onChange={(e) => {
                      setLocateInput(e.target.value);
                      if (locateError) setLocateError(null);
                    }}
                    placeholder={t.mapSection.locatePlaceholder}
                    aria-label={t.mapSection.locatePlaceholder}
                    className="w-28 sm:w-36 h-10 pl-9 pr-3 rounded-lg bg-white border border-[#DDD5C7] focus:border-[#172B25] focus:outline-none text-xs font-mono-num text-[#172B25] placeholder:text-[#85877F]"
                  />
                </div>
                <button
                  type="submit"
                  className="px-3.5 h-10 rounded-lg border border-[#DDD5C7] bg-white hover:border-[#172B25] text-xs font-semibold text-[#172B25] cursor-pointer whitespace-nowrap"
                >
                  {t.mapSection.locateBtn}
                </button>
                {locateError && (
                  <span className="text-xs font-medium text-[#C0392B]">{locateError}</span>
                )}
              </form>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMapTheme((m) => (m === 'dark' ? 'light' : 'dark'))}
                  className="inline-flex items-center gap-1.5 px-3.5 h-10 rounded-lg border border-[#DDD5C7] bg-white hover:border-[#172B25] text-xs font-semibold text-[#172B25] cursor-pointer whitespace-nowrap"
                >
                  {mapTheme === 'dark' ? (
                    <Sun className="w-3.5 h-3.5 text-[#C98A2E]" />
                  ) : (
                    <Moon className="w-3.5 h-3.5 text-[#172B25]" />
                  )}
                  <span>{mapTheme === 'dark' ? t.mapSection.lightMode : t.mapSection.darkMode}</span>
                </button>
                <button
                  type="button"
                  onClick={onGoLayout}
                  className="inline-flex items-center gap-2 px-4 h-10 rounded-lg bg-[#172B25] hover:bg-[#254638] text-[#F5F3ED] font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Maximize2 className="w-3.5 h-3.5 text-[#C4A46B]" />
                  <span className="hidden sm:inline">{t.mapSection.fullScreenBtn}</span>
                  <span className="sm:hidden">Full View</span>
                </button>
              </div>
            </div>

            <div className="rounded-2xl overflow-hidden border border-[#DDD5C7] shadow-sm">
              <InteractiveMapStage
                selectedPlotId={selectedPlotId}
                onSelectPlot={onSelectPlot}
                onOpenDrawer={onOpenDrawer}
                theme={mapTheme}
                cameraRef={cameraRef}
                className="h-[460px] sm:h-[540px] lg:h-[640px]"
              />
            </div>

            <p className="text-center text-xs text-[#85877F]">
              {activeSanctionCode} · {activeSanctionDate} · {t.mapSection.clickHint}
            </p>
          </div>
        </section>

        {/* AVAILABLE PLOTS EXPLORER */}
        <PlotExplorerSection
          selectedPlotId={selectedPlotId}
          statusFilter={explorerFilter}
          onStatusFilterChange={setExplorerFilter}
          onLocateIn3D={handleLocatePlotIn3D}
          onInspectPlot={onSelectPlot}
          onRequestVisit={handleRequestVisitFromExplorer}
        />

        {/* WORLD-CLASS INFRASTRUCTURE SECTION */}
        <section
          id="infrastructure"
          className="px-4 sm:px-6 lg:px-10 py-14 sm:py-20 bg-[#FAF8F3] border-t border-[#DDD5C7] scroll-mt-16"
        >
          <div className="max-w-[1320px] mx-auto space-y-10 sm:space-y-12">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="space-y-2 max-w-xl">
                <div className="flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8A6D3B]">
                  <span className="h-[1px] w-7 bg-[#C4A46B]" aria-hidden="true" />
                  <span>{t.areaSection.kicker}</span>
                </div>
                <h2 className="font-display text-3xl sm:text-4xl font-normal text-[#172B25] tracking-tight">
                  {t.areaSection.highlightsTitle}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onOpenDrawer('schedule')}
                className="inline-flex items-center gap-2 px-4 h-10 rounded-lg border border-[#172B25] text-[#172B25] hover:bg-[#172B25] hover:text-[#F5F3ED] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <Table2 className="w-3.5 h-3.5" />
                <span>{t.areaSection.viewScheduleBtn}</span>
              </button>
            </div>

            {/* Circular Soft-Cream Medallion Grid (Matching Reference) */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-6 sm:gap-5">
              {t.areaSection.infraItems.map((item) => {
                const Icon = INFRA_ICONS[item.id as keyof typeof INFRA_ICONS] || Route;
                return (
                  <div
                    key={item.id}
                    className="flex flex-col items-center text-center space-y-3"
                  >
                    <div className="w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-full bg-[#EBE5D9] border border-[#DDD5C7] flex items-center justify-center text-[#172B25]">
                      <Icon className="w-7 h-7 stroke-[1.5]" />
                    </div>
                    <div className="space-y-1">
                      <h3 className="font-sans text-sm font-semibold text-[#172B25] leading-snug">
                        {item.label}
                      </h3>
                      <p className="text-xs text-[#61655F] leading-relaxed max-w-[200px] mx-auto">
                        {item.detail}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* OFFICIAL AREA STATEMENT & SANCTION / MAHARERA RECORD */}
        <section
          id="area-statement"
          className="px-4 sm:px-6 lg:px-10 py-14 sm:py-20 bg-[#F5F3ED] border-t border-[#DDD5C7] scroll-mt-16"
        >
          <div className="max-w-[1320px] mx-auto space-y-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="space-y-2 max-w-2xl">
                <div className="flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8A6D3B]">
                  <span className="h-[1px] w-7 bg-[#C4A46B]" aria-hidden="true" />
                  <span>{activeSurvey}</span>
                </div>
                <h2 className="font-display text-3xl sm:text-4xl font-normal text-[#172B25] tracking-tight">
                  {t.areaSection.title}
                </h2>
                <p className="text-sm text-[#61655F] leading-relaxed">{t.areaSection.subtitle}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-0.5 p-1 rounded-lg bg-[#EBE5D9] border border-[#DDD5C7]">
                  {(['sqm', 'sqft', 'sqyd'] as const).map((unit) => (
                    <button
                      key={unit}
                      type="button"
                      onClick={() => setAreaUnit(unit)}
                      className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        areaUnit === unit
                          ? 'bg-[#172B25] text-[#F5F3ED]'
                          : 'text-[#61655F] hover:text-[#172B25]'
                      }`}
                    >
                      {unit === 'sqm' ? 'm²' : unit === 'sqft' ? 'sq.ft' : 'sq.yd'}
                    </button>
                  ))}
                </div>
                <a
                  href={safePdfUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 px-4 h-10 rounded-lg border border-[#DDD5C7] bg-white hover:border-[#172B25] text-[#172B25] font-semibold text-xs transition-colors whitespace-nowrap"
                >
                  <FileText className="w-3.5 h-3.5 text-[#254638]" />
                  <span>{t.areaSection.originalPdfBtn}</span>
                </a>
              </div>
            </div>

            {/* Interactive Land-Use Bar */}
            <div className="rounded-2xl border border-[#DDD5C7] bg-white p-5 space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-[#172B25]">{t.areaSection.breakdownTitle}</div>
                  <p className="text-[11px] text-[#85877F] mt-0.5">{t.areaSection.breakdownHint}</p>
                </div>
                <div className="text-right font-mono-num">
                  <div className="text-sm font-semibold text-[#172B25]">
                    {lang === 'mr' ? activeLandRow.labelMr : activeLandRow.labelEn}
                  </div>
                  <div className="text-xs text-[#254638] font-semibold">
                    {formatAreaByUnit(activeLandRow.sqm)}{' '}
                    {areaUnit === 'sqm' ? 'm²' : areaUnit === 'sqft' ? 'sq.ft' : 'sq.yd'} ·{' '}
                    {((activeLandRow.sqm / totalSqm) * 100).toFixed(1)}%
                  </div>
                </div>
              </div>

              <div className="flex h-4 w-full rounded-full overflow-hidden gap-0.5 bg-[#EBE5D9]">
                {LAND_BREAKDOWN_SEGMENTS.map((seg) => {
                  const sharePct = (seg.sqm / totalSqm) * 100;
                  const isActive = activeLandId === seg.id;
                  return (
                    <button
                      key={seg.id}
                      type="button"
                      onMouseEnter={() => setActiveLandId(seg.id)}
                      onClick={() => setActiveLandId(seg.id)}
                      aria-label={seg.id}
                      style={{ width: `${Math.max(sharePct, 1.5)}%` }}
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
                        isActive ? 'text-[#172B25] font-semibold' : 'text-[#61655F] hover:text-[#172B25]'
                      }`}
                    >
                      <span className={`w-2.5 h-2.5 rounded-sm shrink-0 ${seg.swatch}`} />
                      <span className="truncate max-w-[200px]">
                        {lang === 'mr' ? row.labelMr : row.labelEn.replace('Area Under ', '')}
                      </span>
                      <span className="font-mono-num text-[11px] text-[#85877F]">
                        {((seg.sqm / totalSqm) * 100).toFixed(1)}%
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
              {/* Official Area Table */}
              <div className="lg:col-span-7 rounded-2xl border border-[#DDD5C7] overflow-x-auto bg-white">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#EBE5D9]/65 text-[#333B35] text-xs border-b border-[#DDD5C7]">
                    <tr>
                      <th className="px-4 sm:px-5 py-3.5 font-semibold">{t.areaSection.colParticulars}</th>
                      <th className="px-4 sm:px-5 py-3.5 font-semibold text-right whitespace-nowrap">
                        {areaUnit === 'sqm'
                          ? t.areaSection.colSqm
                          : areaUnit === 'sqft'
                            ? t.areaSection.colSqft
                            : t.areaSection.colSqyd}
                      </th>
                      <th className="px-4 sm:px-5 py-3.5 font-semibold text-right whitespace-nowrap">
                        {t.areaSection.colShare}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EBE5D9]">
                    {OFFICIAL_AREA_STATEMENT.map((row) => {
                      const isHighlighted = activeLandId === row.id;
                      return (
                        <tr
                          key={row.id}
                          onMouseEnter={() => setActiveLandId(row.id)}
                          onClick={() => setActiveLandId(row.id)}
                          className={`transition-colors cursor-pointer ${
                            isHighlighted
                              ? 'bg-[#EBE5D9]/70'
                              : row.highlight
                                ? 'bg-[#F5F3ED]'
                                : 'hover:bg-[#FAF8F3]'
                          }`}
                        >
                          <td className="px-4 sm:px-5 py-3.5">
                            <div className={row.highlight || isHighlighted ? 'font-semibold text-[#172B25]' : 'text-[#333B35]'}>
                              {lang === 'mr' ? row.labelMr : row.labelEn}
                            </div>
                            {(row.noteEn || row.noteMr) && (
                              <p className="text-[11px] text-[#85877F] mt-0.5">
                                {lang === 'mr' ? row.noteMr : row.noteEn}
                              </p>
                            )}
                          </td>
                          <td className="px-4 sm:px-5 py-3.5 text-right font-mono-num font-semibold text-[#172B25] whitespace-nowrap">
                            {formatAreaByUnit(row.sqm)}
                          </td>
                          <td className="px-4 sm:px-5 py-3.5 text-right font-mono-num text-[#61655F] whitespace-nowrap">
                            {((row.sqm / totalSqm) * 100).toFixed(1)}%
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Sanction & MahaRERA Record Card */}
              <div className="lg:col-span-5 rounded-2xl border border-[#DDD5C7] bg-white p-5 sm:p-6 space-y-4 text-xs">
                <h3 className="font-display text-2xl font-normal text-[#172B25]">
                  {t.areaSection.sanctionTitle}
                </h3>
                <div className="space-y-2.5 divide-y divide-[#EBE5D9]">
                  <div className="flex justify-between gap-4 pt-2.5 first:pt-0">
                    <span className="text-[#85877F]">{t.areaSection.surveyLabel}</span>
                    <span className="font-mono-num font-semibold text-[#172B25] text-right">{activeSurvey}</span>
                  </div>
                  <div className="flex justify-between gap-4 pt-2.5">
                    <span className="text-[#85877F]">{t.areaSection.mouzaLabel}</span>
                    <span className="text-[#333B35] text-right">{activeAddress}</span>
                  </div>
                  <div className="flex justify-between gap-4 pt-2.5">
                    <span className="text-[#85877F]">{t.areaSection.sanctionCodeLabel}</span>
                    <span className="font-mono-num font-semibold text-[#254638] text-right">
                      {activeSanctionCode} · {activeSanctionDate}
                    </span>
                  </div>
                  <div className="flex justify-between gap-4 pt-2.5">
                    <span className="text-[#85877F]">{t.areaSection.architectLabel}</span>
                    <span className="text-[#333B35] text-right">{activeArchitect}</span>
                  </div>
                  <div className="flex justify-between gap-4 pt-2.5">
                    <span className="text-[#85877F]">{t.areaSection.ownersLabel}</span>
                    <span className="text-[#333B35] text-right">{activeOwners}</span>
                  </div>
                  <div className="flex items-start justify-between gap-4 pt-3">
                    <div className="space-y-1">
                      <span className="text-[#85877F] block">{t.hero.reraLabel}</span>
                      {reraNumber ? (
                        <a
                          href={reraWebsiteUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="font-mono-num font-semibold text-[#172B25] hover:text-[#254638] underline underline-offset-2 inline-block"
                        >
                          {reraNumber}
                        </a>
                      ) : (
                        <span className="text-[#8A6D3B] font-medium block">{t.hero.reraPendingNote}</span>
                      )}
                    </div>
                    {reraQrUrl && (
                      <img
                        src={reraQrUrl}
                        alt="MahaRERA QR Code"
                        className="w-16 h-16 rounded-lg border border-[#DDD5C7] bg-white p-1 shrink-0 object-contain"
                      />
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* GALLERY SECTION — Editorial Mosaic Desktop / Swipe Strip Mobile */}
        <section
          id="gallery"
          className="px-4 sm:px-6 lg:px-10 py-14 sm:py-20 bg-[#FAF8F3] border-t border-[#DDD5C7] scroll-mt-16"
        >
          <div className="max-w-[1320px] mx-auto space-y-6 sm:space-y-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="space-y-2 max-w-2xl">
                <div className="flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8A6D3B]">
                  <span className="h-[1px] w-7 bg-[#C4A46B]" aria-hidden="true" />
                  <span>{t.gallery.kicker}</span>
                </div>
                <h2 className="font-display text-3xl sm:text-4xl font-normal text-[#172B25] tracking-tight">
                  {t.gallery.title}
                </h2>
                <p className="text-sm text-[#61655F] leading-relaxed">{t.gallery.illustrativeNote}</p>
              </div>

              <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#EBE5D9] border border-[#DDD5C7]">
                {(['all', 'masterplan', 'infrastructure', 'amenities'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setGalleryFilter(cat)}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      galleryFilter === cat
                        ? 'bg-[#172B25] text-[#F5F3ED]'
                        : 'text-[#61655F] hover:text-[#172B25]'
                    }`}
                  >
                    {t.gallery.tabs[cat]}
                  </button>
                ))}
              </div>
            </div>

            {galleryFilter === 'all' ? (
              <div className="space-y-4">
                {/* Editorial Bento Grid (matches visual reference!) */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                  <button
                    type="button"
                    onClick={() => {
                      const i = filteredGallery.findIndex((g) => g.id === featuredGalleryItem.id);
                      setLightboxIdx(i >= 0 ? i : 0);
                    }}
                    className="lg:col-span-7 relative group rounded-2xl overflow-hidden border border-[#DDD5C7] aspect-[16/10] lg:aspect-auto lg:min-h-[380px] text-left cursor-pointer bg-[#EBE5D9]"
                  >
                    <img
                      src={featuredGalleryItem.src}
                      alt={lang === 'mr' ? featuredGalleryItem.titleMr : featuredGalleryItem.titleEn}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#172B25]/55 via-transparent to-transparent" />
                    <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-[#172B25]/70 text-[10px] font-medium text-[#F5F3ED]">
                      {t.gallery.illustrativeLabel}
                    </span>
                    <span className="absolute bottom-4 left-4 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white text-[#172B25] text-xs font-semibold shadow-sm group-hover:bg-[#F5F3ED] transition-colors">
                      <span>{t.gallery.viewGalleryBtn}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </button>

                  <div className="lg:col-span-5 grid grid-cols-2 lg:grid-cols-1 gap-3 sm:gap-4">
                    {supportingGalleryItems.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          const i = filteredGallery.findIndex((g) => g.id === item.id);
                          setLightboxIdx(i >= 0 ? i : 0);
                        }}
                        className="relative group rounded-2xl overflow-hidden border border-[#DDD5C7] aspect-[16/10] lg:min-h-[180px] text-left cursor-pointer bg-[#EBE5D9]"
                      >
                        <img
                          src={item.src}
                          alt={lang === 'mr' ? item.titleMr : item.titleEn}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                        />
                        <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-[#172B25]/65 text-[9px] font-medium text-[#F5F3ED]">
                          {t.gallery.illustrativeLabel}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Swipeable Horizontal Strip for Remaining Renders */}
                <div className="flex lg:grid lg:grid-cols-5 gap-3 overflow-x-auto snap-x snap-mandatory no-scrollbar pb-1">
                  {GALLERY_ITEMS.map((item, idx) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setLightboxIdx(idx)}
                      className="shrink-0 w-[68vw] sm:w-[240px] lg:w-auto snap-start group text-left rounded-xl overflow-hidden bg-white border border-[#DDD5C7] hover:border-[#C4A46B] transition-colors cursor-pointer"
                    >
                      <div className="relative aspect-[16/10] overflow-hidden bg-[#EBE5D9]">
                        <img
                          src={item.src}
                          alt={lang === 'mr' ? item.titleMr : item.titleEn}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                        />
                      </div>
                      <div className="p-2.5">
                        <div className="text-xs font-semibold text-[#172B25] truncate">
                          {lang === 'mr' ? item.titleMr : item.titleEn}
                        </div>
                        <div className="text-[11px] text-[#85877F] truncate mt-0.5">
                          {lang === 'mr' ? item.specsMr : item.specsEn}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredGallery.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setLightboxIdx(idx)}
                    className="group text-left rounded-2xl overflow-hidden bg-white border border-[#DDD5C7] hover:border-[#C4A46B] transition-colors cursor-pointer"
                  >
                    <div className="relative aspect-[16/10] overflow-hidden bg-[#EBE5D9]">
                      <img
                        src={item.src}
                        alt={lang === 'mr' ? item.titleMr : item.titleEn}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                      <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-full bg-[#172B25]/70 text-[10px] font-medium text-[#F5F3ED]">
                        {t.gallery.illustrativeLabel}
                      </span>
                    </div>
                    <div className="p-4 space-y-1">
                      <h3 className="font-sans text-sm font-semibold text-[#172B25]">
                        {lang === 'mr' ? item.titleMr : item.titleEn}
                      </h3>
                      <p className="text-xs text-[#61655F]">
                        {lang === 'mr' ? item.subtitleMr : item.subtitleEn}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* LOCATION SECTION — 2-Col Editorial + Live Map Embed */}
        <section
          id="location"
          className="px-4 sm:px-6 lg:px-10 py-14 sm:py-20 bg-[#F5F3ED] border-t border-[#DDD5C7] scroll-mt-16"
        >
          <div className="max-w-[1320px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            <div className="lg:col-span-5 space-y-5">
              <div className="space-y-2">
                <div className="flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8A6D3B]">
                  <span className="h-[1px] w-7 bg-[#C4A46B]" aria-hidden="true" />
                  <span>{t.location.kicker}</span>
                </div>
                <h2 className="font-display text-3xl sm:text-4xl font-normal text-[#172B25] tracking-tight">
                  {settings.locationTitle?.trim() || t.location.title}
                </h2>
                <p className="text-sm text-[#61655F] leading-relaxed">
                  {settings.addressText?.trim() || t.location.subtitle}
                </p>
              </div>

              <div className="rounded-2xl bg-white border border-[#DDD5C7] p-4 space-y-3 text-xs">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[#85877F]">{t.location.gpsLabel}</span>
                  <span className="font-mono-num font-semibold text-[#172B25]">
                    {formatCoordinatesLabel(settings.latitude, settings.longitude)}
                  </span>
                </div>
                <div className="pt-2.5 border-t border-[#EBE5D9] space-y-2">
                  <div className="font-semibold text-[#172B25]">{t.location.boundariesTitle}</div>
                  <div className="grid grid-cols-2 gap-2 text-[#61655F]">
                    <div>
                      <span className="text-[#85877F]">{t.location.north}:</span>{' '}
                      {PROJECT_META.boundaries.north[lang]}
                    </div>
                    <div>
                      <span className="text-[#85877F]">{t.location.south}:</span>{' '}
                      {PROJECT_META.boundaries.south[lang]}
                    </div>
                    <div>
                      <span className="text-[#85877F]">{t.location.east}:</span>{' '}
                      {PROJECT_META.boundaries.east[lang]}
                    </div>
                    <div>
                      <span className="text-[#85877F]">{t.location.west}:</span>{' '}
                      {PROJECT_META.boundaries.west[lang]}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <a
                  href={buildGoogleMapsUrl(settings)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 px-5 h-11 rounded-full bg-[#172B25] hover:bg-[#254638] text-[#F5F3ED] text-xs font-semibold transition-colors whitespace-nowrap"
                >
                  <MapPin className="w-4 h-4 text-[#C4A46B]" />
                  <span>{t.location.openMapsBtn}</span>
                  <ExternalLink className="w-3.5 h-3.5 opacity-80" />
                </a>
                <a
                  href={buildWhatsappPinUrl(settings.whatsappNumber, settings.projectName, lang, settings)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 px-4 h-11 rounded-full border border-[#172B25] text-[#172B25] hover:bg-[#EBE5D9] text-xs font-semibold transition-colors whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4 text-[#1F7A4D]" />
                  <span>{t.location.whatsappPinBtn}</span>
                </a>
              </div>
            </div>

            <div className="lg:col-span-7 rounded-2xl overflow-hidden border border-[#DDD5C7] bg-white shadow-sm min-h-[290px] sm:min-h-[380px]">
              <iframe
                title={`${settings.projectName} Location Map`}
                src={buildGoogleMapsEmbedUrl(settings)}
                className="w-full h-full min-h-[290px] sm:min-h-[380px] border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          </div>
        </section>

        {/* SITE VISIT ENQUIRY SECTION */}
        <section
          id="enquiry"
          className="px-4 sm:px-6 lg:px-10 py-14 sm:py-20 bg-[#EBE5D9] border-t border-[#DDD5C7] scroll-mt-16"
        >
          <div className="max-w-[1180px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
            <div className="lg:col-span-7">
              <SiteVisitForm preselectedPlot={visitPlot} />
            </div>

            <div className="lg:col-span-5 rounded-2xl bg-[#172B25] text-[#F5F3ED] p-6 sm:p-8 flex flex-col justify-between gap-8">
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C4A46B]">
                  <span className="h-[1px] w-6 bg-[#C4A46B]" aria-hidden="true" />
                  <span>{t.location.bookingDeskLabel}</span>
                </div>
                <h3 className="font-display text-3xl font-normal leading-tight text-[#F5F3ED]">
                  {settings.projectName}
                </h3>
                <p className="text-sm text-[#F5F3ED]/80 leading-relaxed">
                  {activeAddress}
                </p>
                {settings.officeHours && (
                  <p className="text-xs text-[#C4A46B]">{settings.officeHours}</p>
                )}
              </div>

              <div className="space-y-3">
                <a
                  href={buildTelUrl(settings.phoneNumber)}
                  className="w-full h-12 rounded-lg bg-[#F5F3ED] hover:bg-white text-[#172B25] font-semibold text-sm flex items-center justify-center gap-2.5 transition-colors font-mono-num"
                >
                  <Phone className="w-4 h-4 text-[#254638]" />
                  <span>{settings.phoneNumber}</span>
                </a>
                <a
                  href={buildWhatsappVisitUrl(settings.whatsappNumber, settings.projectName, lang, activeSurvey)}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full h-12 rounded-lg border border-[#C4A46B]/60 hover:bg-[#254638] text-[#F5F3ED] font-semibold text-sm flex items-center justify-center gap-2.5 transition-colors"
                >
                  <MessageCircle className="w-4 h-4 text-[#C4A46B]" />
                  <span>{t.hero.whatsappCta}</span>
                </a>
                {settings.contactEmail && (
                  <p className="text-center text-xs text-[#F5F3ED]/75 pt-1">{settings.contactEmail}</p>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* LUXURY FOREST GREEN FOOTER */}
      <footer className="bg-[#172B25] text-[#F5F3ED] border-t border-[#C4A46B]/25 px-4 sm:px-6 lg:px-10 py-12 sm:py-16">
        <div className="max-w-[1320px] mx-auto space-y-10">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
            <div className="md:col-span-5 space-y-4">
              <DewadaLogo light />
              <p className="text-sm text-[#F5F3ED]/75 max-w-sm leading-relaxed">
                {settings.footerTagline?.trim() || t.footer.tagline}
              </p>
              <p className="text-xs font-mono-num text-[#C4A46B]">
                {activeSanctionCode} · {activeSanctionDate}
              </p>
            </div>

            <div className="md:col-span-3 space-y-3">
              <h4 className="font-sans text-xs font-semibold uppercase tracking-[0.16em] text-[#C4A46B]">
                {t.footer.quickLinks}
              </h4>
              <ul className="space-y-2 text-sm text-[#F5F3ED]/80">
                {navItems.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => scrollTo(item.id)}
                      className="hover:text-[#C4A46B] transition-colors cursor-pointer"
                    >
                      {item.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="md:col-span-4 space-y-3">
              <h4 className="font-sans text-xs font-semibold uppercase tracking-[0.16em] text-[#C4A46B]">
                {t.footer.contact}
              </h4>
              <div className="space-y-2 text-sm text-[#F5F3ED]/85">
                <a
                  href={buildTelUrl(settings.phoneNumber)}
                  className="block font-mono-num hover:text-[#C4A46B] transition-colors"
                >
                  {settings.phoneNumber}
                </a>
                <a
                  href={buildWhatsappVisitUrl(settings.whatsappNumber, settings.projectName, lang, activeSurvey)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-[#C4A46B] transition-colors"
                >
                  <MessageCircle className="w-4 h-4 text-[#C4A46B]" />
                  <span>{t.nav.whatsapp}</span>
                </a>
                <p className="text-xs text-[#F5F3ED]/70 pt-1">{activeAddress}</p>
                {reraNumber ? (
                  <p className="text-xs font-mono-num text-[#C4A46B]">
                    {t.hero.reraLabel}:{' '}
                    <a
                      href={reraWebsiteUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="underline underline-offset-2"
                    >
                      {reraNumber}
                    </a>
                  </p>
                ) : (
                  <p className="text-[11px] text-[#C4A46B]/85">{t.hero.reraPendingNote}</p>
                )}
              </div>
            </div>
          </div>

          <div className="pt-6 border-t border-[#F5F3ED]/15 flex flex-wrap items-center justify-between gap-4 text-xs text-[#F5F3ED]/65">
            <span>{t.footer.rights}</span>
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => setLegalDoc('privacy')}
                className="hover:text-[#F5F3ED] transition-colors cursor-pointer"
              >
                {t.footer.privacy}
              </button>
              <button
                type="button"
                onClick={() => setLegalDoc('terms')}
                className="hover:text-[#F5F3ED] transition-colors cursor-pointer"
              >
                {t.footer.terms}
              </button>
              <button
                type="button"
                onClick={onOpenAdmin}
                className="inline-flex items-center gap-1 hover:text-[#C4A46B] transition-colors cursor-pointer"
              >
                <Shield className="w-3 h-3" />
                <span>{t.footer.adminPortal}</span>
              </button>
            </div>
          </div>
        </div>
      </footer>

      {/* FIXED MOBILE BOTTOM CONTACT BAR (<= 56px + safe area) */}
      <div className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[#172B25] border-t border-[#C4A46B]/30 pb-safe">
        <div className="grid grid-cols-2 h-14">
          <a
            href={buildTelUrl(settings.phoneNumber)}
            className="flex items-center justify-center gap-2 text-[#F5F3ED] text-xs font-semibold font-mono-num border-r border-[#C4A46B]/30 active:bg-[#254638]"
          >
            <Phone className="w-4 h-4 text-[#C4A46B] shrink-0" />
            <span className="truncate">{settings.phoneNumber}</span>
          </a>
          <a
            href={buildWhatsappVisitUrl(settings.whatsappNumber || settings.phoneNumber, settings.projectName, lang, activeSurvey)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 text-[#F5F3ED] text-xs font-semibold active:bg-[#254638]"
          >
            <MessageCircle className="w-4 h-4 text-[#5AC27E] shrink-0" />
            <span className="truncate">{t.hero.whatsappCta}</span>
          </a>
        </div>
      </div>

      {/* FLOATING WHATSAPP BUTTON — Bottom Right (clears mobile bar on < md) */}
      <a
        href={buildWhatsappVisitUrl(settings.whatsappNumber || settings.phoneNumber, settings.projectName, lang, activeSurvey)}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={lang === 'mr' ? `व्हॉट्सअ‍ॅपवर संपर्क साधा (${settings.whatsappNumber || settings.phoneNumber})` : `Chat on WhatsApp (${settings.whatsappNumber || settings.phoneNumber})`}
        title={`WhatsApp · ${settings.whatsappNumber || settings.phoneNumber}`}
        className="fixed right-4 bottom-[72px] md:right-6 md:bottom-6 mb-[env(safe-area-inset-bottom,0px)] md:mb-0 z-40 w-[52px] h-[52px] sm:w-14 sm:h-14 rounded-full bg-[#25D366] hover:bg-[#1FB858] text-white shadow-lg ring-2 ring-white/90 flex items-center justify-center transition-transform duration-200 hover:scale-105 active:scale-95"
      >
        <svg
          viewBox="0 0 24 24"
          className="w-7 h-7 fill-current"
          aria-hidden="true"
        >
          <path d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.5 0 .16 5.34.16 11.9c0 2.1.55 4.15 1.59 5.95L.06 24l6.31-1.66a11.87 11.87 0 0 0 5.68 1.45h.01c6.56 0 11.9-5.34 11.9-11.9 0-3.18-1.24-6.17-3.44-8.41ZM12.06 21.78h-.01a9.86 9.86 0 0 1-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.86 9.86 0 0 1-1.51-5.25c0-5.45 4.44-9.89 9.9-9.89 2.64 0 5.13 1.03 6.99 2.9a9.83 9.83 0 0 1 2.9 7c0 5.45-4.44 9.87-9.9 9.87Zm5.43-7.4c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.21 3.08.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.22 1.36.19 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35Z" />
        </svg>
      </a>

      {/* Fullscreen Gallery Lightbox */}
      {activeLightboxItem && (
        <div
          className="fixed inset-0 z-50 bg-[#172B25]/95 flex items-center justify-center p-4"
          onClick={() => setLightboxIdx(null)}
          role="dialog"
          aria-modal="true"
        >
          <button
            type="button"
            onClick={() => setLightboxIdx(null)}
            aria-label={t.gallery.closeLightbox}
            className="absolute top-4 right-4 w-11 h-11 rounded-full bg-[#F5F3ED]/15 hover:bg-[#F5F3ED]/25 text-[#F5F3ED] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setLightboxIdx((prev) =>
                prev === null ? null : (prev - 1 + filteredGallery.length) % filteredGallery.length
              );
            }}
            aria-label={t.gallery.prevImage}
            className="absolute left-3 sm:left-6 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-[#F5F3ED]/15 hover:bg-[#F5F3ED]/25 text-[#F5F3ED] flex items-center justify-center cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setLightboxIdx((prev) => (prev === null ? null : (prev + 1) % filteredGallery.length));
            }}
            aria-label={t.gallery.nextImage}
            className="absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-[#F5F3ED]/15 hover:bg-[#F5F3ED]/25 text-[#F5F3ED] flex items-center justify-center cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
          <div className="max-w-5xl w-full space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="relative">
              <img
                src={activeLightboxItem.src}
                alt={lang === 'mr' ? activeLightboxItem.titleMr : activeLightboxItem.titleEn}
                className="w-full max-h-[78vh] object-contain rounded-xl"
              />
              <span className="absolute bottom-3 left-3 px-2.5 py-1 rounded-full bg-[#172B25]/80 text-[11px] text-[#F5F3ED]">
                {t.gallery.illustrativeLabel}
              </span>
            </div>
            <div className="text-center space-y-1">
              <p className="font-display text-xl text-[#F5F3ED]">
                {lang === 'mr' ? activeLightboxItem.titleMr : activeLightboxItem.titleEn}
              </p>
              <p className="text-xs text-[#F5F3ED]/75">
                {lang === 'mr' ? activeLightboxItem.subtitleMr : activeLightboxItem.subtitleEn}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Privacy Policy & Terms Modal */}
      {legalDoc && (
        <LegalModal
          type={legalDoc}
          projectName={settings.projectName}
          phoneNumber={settings.phoneNumber}
          lang={lang}
          onClose={() => setLegalDoc(null)}
        />
      )}
    </div>
  );
}
