import { useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  ExternalLink,
  FileText,
  Globe,
  Maximize2,
  MessageCircle,
  Moon,
  Phone,
  Shield,
  Sun,
  Table2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getT } from '../data/translations';
import { OFFICIAL_AREA_STATEMENT, PROJECT_META, SQM_TO_SQFT } from '../data/cadData';
import { GALLERY_ITEMS, HERO_RENDER_PATH } from '../data/galleryData';
import { InteractiveMapStage } from '../components/InteractiveMapStage';
import { CameraHandle } from '../components/Masterplan3D';
import { InfoDrawerTab, MapTheme, MergedPlot } from '../types';
import {
  buildGoogleMapsEmbedUrl,
  buildGoogleMapsUrl,
  buildTelUrl,
  buildWhatsappPinUrl,
  buildWhatsappVisitUrl,
  formatNumber,
} from '../utils/formatters';

interface HomePageProps {
  onGoLayout: () => void;
  onSelectPlot: (plot: MergedPlot) => void;
  selectedPlotId: string | null;
  onOpenDrawer: (tab: InfoDrawerTab) => void;
  onOpenAdmin: () => void;
  cameraRef: React.MutableRefObject<CameraHandle | null>;
}

export function HomePage({
  onGoLayout,
  onSelectPlot,
  selectedPlotId,
  onOpenDrawer,
  onOpenAdmin,
  cameraRef,
}: HomePageProps) {
  const { lang, toggleLang, counts, settings } = useApp();
  const t = getT(lang);

  const [mapTheme, setMapTheme] = useState<MapTheme>('dark');
  const [galleryFilter, setGalleryFilter] = useState<'all' | 'masterplan' | 'infrastructure' | 'amenities'>('all');
  const [lightbox, setLightbox] = useState<{ src: string; title: string } | null>(null);
  const [heroImgError, setHeroImgError] = useState(false);

  const mapSectionRef = useRef<HTMLElement | null>(null);

  const filteredGallery = useMemo(() => {
    if (galleryFilter === 'all') return GALLERY_ITEMS;
    return GALLERY_ITEMS.filter((g) => g.category === galleryFilter);
  }, [galleryFilter]);

  const totalSqm = 19100;
  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#04070f] text-slate-100">
      {/* Sticky Single-Line Navigation Header */}
      <header className="sticky top-0 z-40 h-16 bg-[#04070f]/95 border-b border-slate-800/80 px-5 lg:px-10">
        <div className="max-w-[1360px] h-full mx-auto flex items-center justify-between gap-6">
          {/* Brand Wordmark */}
          <a
            href="#/"
            className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            {settings.projectName}
          </a>

          {/* Single-Line Section Links */}
          <nav className="hidden lg:flex items-center gap-6 text-sm text-slate-300">
            <button
              type="button"
              onClick={() => scrollTo('interactive-map')}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.nav.map}
            </button>
            <button
              type="button"
              onClick={onGoLayout}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.nav.layoutPage}
            </button>
            <button
              type="button"
              onClick={() => scrollTo('area-statement')}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.nav.areaStatement}
            </button>
            <button
              type="button"
              onClick={() => scrollTo('gallery')}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.nav.gallery}
            </button>
            <button
              type="button"
              onClick={() => scrollTo('location')}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.nav.location}
            </button>
          </nav>

          {/* Language Switch + Primary CTA */}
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
      </header>

      <main>
        {/* HERO SECTION */}
        <section className="px-5 lg:px-10 pt-10 pb-12 lg:pt-14 lg:pb-16">
          <div className="max-w-[1360px] mx-auto space-y-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
              {/* Left Copy Column */}
              <div className="lg:col-span-6 flex flex-col justify-between py-2 space-y-6">
                <div className="space-y-4">
                  <p className="text-xs sm:text-sm text-emerald-400 font-medium tracking-wide">
                    {t.hero.kicker}
                  </p>
                  <h1 className="font-display font-bold text-white text-balance leading-[1.08] tracking-tight text-[clamp(2.2rem,4vw,3.6rem)]">
                    {t.hero.headline}
                  </h1>
                  <p className="text-slate-300 text-base leading-relaxed max-w-xl">
                    {t.hero.subcopy}
                  </p>
                </div>

                <div className="space-y-4">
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
                      href={buildWhatsappVisitUrl(settings.whatsappNumber, settings.projectName, lang)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-2 px-4 py-3 rounded-lg border border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/10 font-semibold text-sm transition-colors whitespace-nowrap"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>{t.hero.whatsappCta}</span>
                    </a>
                  </div>

                  <p className="text-xs text-slate-500 font-mono-num">
                    {t.hero.sanctionNote}
                  </p>
                </div>
              </div>

              {/* Right Hero Architectural Render Card */}
              <div className="lg:col-span-6">
                <div className="relative h-full min-h-[300px] lg:min-h-[410px] rounded-2xl overflow-hidden border border-slate-800 bg-[#0b1326]">
                  {!heroImgError ? (
                    <img
                      src={HERO_RENDER_PATH}
                      alt={settings.projectName}
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImgError(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-emerald-950/50 to-slate-900 p-8 text-center">
                      <span className="font-display text-2xl font-bold text-white">{settings.projectName}</span>
                      <span className="text-xs text-slate-400 mt-1">{PROJECT_META.surveyNumber}</span>
                    </div>
                  )}
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent p-5 flex items-end justify-between gap-4">
                    <div>
                      <div className="text-xs text-emerald-300 font-mono-num">
                        {PROJECT_META.surveyNumber} · {PROJECT_META.scale}
                      </div>
                      <div className="text-sm font-semibold text-white mt-0.5">
                        {PROJECT_META.mouza}, {PROJECT_META.talukaDistrict}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={onGoLayout}
                      className="hidden sm:inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-950/85 border border-slate-600 text-xs font-semibold text-white hover:border-emerald-400 cursor-pointer whitespace-nowrap"
                    >
                      <span>{t.nav.open3dMap}</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* 4-COLUMN LIVE KPI & SPECIFICATION STRIP */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-xl border border-slate-800 bg-[#080f1e] p-5">
                <div className="text-xs text-slate-400">{t.kpi.liveInventory}</div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-3xl font-bold text-emerald-400 font-mono-num">
                    {counts.available}
                  </span>
                  <span className="text-sm text-slate-400 font-mono-num">/ {counts.total}</span>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-mono-num text-slate-400">
                  <span className="text-emerald-400">
                    {t.kpi.available}: {counts.available}
                  </span>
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

              <div className="rounded-xl border border-slate-800 bg-[#080f1e] p-5">
                <div className="text-xs text-slate-400">{t.kpi.totalLand}</div>
                <div className="mt-2 text-2xl sm:text-3xl font-bold text-white font-mono-num">
                  19,100 m²
                </div>
                <div className="mt-2 text-xs text-slate-400">{t.kpi.totalLandSub}</div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-[#080f1e] p-5">
                <div className="text-xs text-slate-400">{t.kpi.openSpace}</div>
                <div className="mt-2 text-2xl sm:text-3xl font-bold text-white font-mono-num">
                  1,800 m²*
                </div>
                <div className="mt-2 text-xs text-slate-400">{t.kpi.openSpaceSub}</div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-[#080f1e] p-5">
                <div className="text-xs text-slate-400">{t.kpi.roadWidths}</div>
                <div className="mt-2 text-xl sm:text-2xl font-bold text-white font-mono-num">
                  {t.kpi.roadWidthsVal}
                </div>
                <div className="mt-2 text-xs text-slate-400">{t.kpi.roadWidthsSub}</div>
              </div>
            </div>
          </div>
        </section>

        {/* EMBEDDED INTERACTIVE 3D LAYOUT MAP SECTION */}
        <section id="interactive-map" ref={mapSectionRef} className="px-5 lg:px-10 py-14 border-t border-slate-800/80">
          <div className="max-w-[1360px] mx-auto space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="space-y-1.5 max-w-2xl">
                <p className="text-xs text-emerald-400 font-medium">{t.mapSection.kicker}</p>
                <h2 className="font-display text-3xl font-bold text-white tracking-tight text-balance">
                  {t.mapSection.title}
                </h2>
                <p className="text-sm text-slate-400">{t.mapSection.subtitle}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMapTheme((m) => (m === 'dark' ? 'light' : 'dark'))}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-slate-700 hover:border-slate-500 bg-[#0b1326] text-xs font-semibold text-slate-200 cursor-pointer whitespace-nowrap"
                >
                  {mapTheme === 'dark' ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-slate-300" />}
                  <span>{mapTheme === 'dark' ? t.mapSection.lightMode : t.mapSection.darkMode}</span>
                </button>
                <button
                  type="button"
                  onClick={onGoLayout}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>{t.mapSection.fullScreenBtn}</span>
                </button>
              </div>
            </div>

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

        {/* OFFICIAL AREA STATEMENT & INFRASTRUCTURE SECTION */}
        <section id="area-statement" className="px-5 lg:px-10 py-16 border-t border-slate-800/80 bg-[#060b16]">
          <div className="max-w-[1360px] mx-auto space-y-10">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="space-y-1.5 max-w-2xl">
                <p className="text-xs text-emerald-400 font-medium">{t.areaSection.kicker}</p>
                <h2 className="font-display text-3xl font-bold text-white tracking-tight text-balance">
                  {t.areaSection.title}
                </h2>
                <p className="text-sm text-slate-400">{t.areaSection.subtitle}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onOpenDrawer('schedule')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-slate-100 hover:bg-white text-slate-950 font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Table2 className="w-3.5 h-3.5" />
                  <span>{t.areaSection.viewScheduleBtn}</span>
                </button>
                <a
                  href={PROJECT_META.cadPdfUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-700 hover:border-emerald-500/70 text-slate-200 font-semibold text-xs transition-colors whitespace-nowrap"
                >
                  <FileText className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{t.areaSection.originalPdfBtn}</span>
                </a>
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
                        {t.areaSection.colSqm}
                      </th>
                      <th className="px-5 py-3.5 font-semibold text-right whitespace-nowrap">
                        {t.areaSection.colSqft}
                      </th>
                      <th className="px-5 py-3.5 font-semibold text-right whitespace-nowrap">
                        {t.areaSection.colShare}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {OFFICIAL_AREA_STATEMENT.map((row) => (
                      <tr
                        key={row.id}
                        className={row.highlight ? 'bg-emerald-500/5' : ''}
                      >
                        <td className="px-5 py-3.5">
                          <div className={row.highlight ? 'font-semibold text-white' : 'text-slate-200'}>
                            {lang === 'mr' ? row.labelMr : row.labelEn}
                          </div>
                          {(row.noteEn || row.noteMr) && (
                            <p className="text-[11px] text-slate-400 mt-1">
                              {lang === 'mr' ? row.noteMr : row.noteEn}
                            </p>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono-num font-semibold text-white whitespace-nowrap">
                          {formatNumber(row.sqm, 2)}
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono-num text-slate-300 whitespace-nowrap">
                          {formatNumber(row.sqm * SQM_TO_SQFT, 0)}
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono-num text-slate-400 whitespace-nowrap">
                          {((row.sqm / totalSqm) * 100).toFixed(1)}%
                        </td>
                      </tr>
                    ))}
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
                      <span className="font-mono-num text-white text-right">{PROJECT_META.surveyNumber}</span>
                    </div>
                    <div className="flex justify-between gap-4 pt-2">
                      <span className="text-slate-400">{t.areaSection.mouzaLabel}</span>
                      <span className="text-slate-200 text-right">{PROJECT_META.mouza}</span>
                    </div>
                    <div className="flex justify-between gap-4 pt-2">
                      <span className="text-slate-400">{t.areaSection.sanctionCodeLabel}</span>
                      <span className="font-mono-num text-emerald-400 text-right">
                        {PROJECT_META.sanctionCode}
                      </span>
                    </div>
                    <div className="flex justify-between gap-4 pt-2">
                      <span className="text-slate-400">{t.areaSection.architectLabel}</span>
                      <span className="text-slate-200 text-right">{PROJECT_META.architect}</span>
                    </div>
                    <div className="flex justify-between gap-4 pt-2">
                      <span className="text-slate-400">{t.areaSection.ownersLabel}</span>
                      <span className="text-slate-300 text-right">
                        {PROJECT_META.owners[0]}
                      </span>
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
        <section id="gallery" className="px-5 lg:px-10 py-16 border-t border-slate-800/80">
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
                  onClick={() =>
                    setLightbox({
                      src: item.src,
                      title: lang === 'mr' ? item.titleMr : item.titleEn,
                    })
                  }
                  className={`group text-left rounded-2xl border border-slate-800 overflow-hidden bg-[#080f1e] hover:border-emerald-500/60 transition-colors cursor-pointer ${
                    idx === 0 && galleryFilter === 'all' ? 'md:col-span-2' : ''
                  }`}
                >
                  <div
                    className={`w-full overflow-hidden bg-slate-900 ${
                      idx === 0 && galleryFilter === 'all' ? 'aspect-[16/9]' : 'aspect-[4/3]'
                    }`}
                  >
                    <img
                      src={item.src}
                      alt={lang === 'mr' ? item.titleMr : item.titleEn}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                  </div>
                  <div className="p-5 space-y-1">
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
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* SITE LOCATION & CONNECTIVITY */}
        <section id="location" className="px-5 lg:px-10 py-16 border-t border-slate-800/80 bg-[#060b16]">
          <div className="max-w-[1360px] mx-auto space-y-8">
            <div className="space-y-1.5 max-w-2xl">
              <p className="text-xs text-emerald-400 font-medium">{t.location.kicker}</p>
              <h2 className="font-display text-3xl font-bold text-white tracking-tight text-balance">
                {t.location.title}
              </h2>
              <p className="text-sm text-slate-400">{t.location.subtitle}</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <div className="lg:col-span-7 rounded-2xl overflow-hidden border border-slate-800 bg-slate-900 min-h-[340px]">
                <iframe
                  title="Dewada Green Location Map"
                  src={buildGoogleMapsEmbedUrl()}
                  className="w-full h-full min-h-[340px] border-0"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </div>

              <div className="lg:col-span-5 flex flex-col justify-between gap-5 rounded-2xl border border-slate-800 bg-[#080f1e] p-6">
                <div className="space-y-4">
                  <div className="space-y-1">
                    <div className="text-xs text-slate-400">{t.location.gpsLabel}</div>
                    <div className="font-mono-num text-lg font-semibold text-white">
                      {PROJECT_META.gps.label}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {lang === 'mr' ? PROJECT_META.gps.localityNoteMr : PROJECT_META.gps.localityNoteEn}
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-800 space-y-1">
                    <div className="text-xs text-slate-400">{t.location.surveyLabel}</div>
                    <div className="text-sm font-semibold text-white">
                      {PROJECT_META.surveyNumber}, {PROJECT_META.mouza}
                    </div>
                    <div className="text-xs text-slate-400">{PROJECT_META.talukaDistrict}</div>
                  </div>

                  <div className="pt-4 border-t border-slate-800 grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="text-slate-500">{t.location.north}:</span>
                      <div className="text-slate-200 mt-0.5">{PROJECT_META.boundaries.north[lang]}</div>
                    </div>
                    <div>
                      <span className="text-slate-500">{t.location.south}:</span>
                      <div className="text-slate-200 mt-0.5">{PROJECT_META.boundaries.south[lang]}</div>
                    </div>
                    <div>
                      <span className="text-slate-500">{t.location.east}:</span>
                      <div className="text-slate-200 mt-0.5">{PROJECT_META.boundaries.east[lang]}</div>
                    </div>
                    <div>
                      <span className="text-slate-500">{t.location.west}:</span>
                      <div className="text-slate-200 mt-0.5">{PROJECT_META.boundaries.west[lang]}</div>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-800">
                    <div className="text-xs text-slate-400">{t.location.bookingDeskLabel}</div>
                    <div className="font-mono-num text-xl font-bold text-emerald-400 mt-0.5">
                      {settings.phoneNumber}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <a
                    href={buildGoogleMapsUrl()}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs transition-colors whitespace-nowrap"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>{t.location.openMapsBtn}</span>
                  </a>
                  <a
                    href={buildWhatsappPinUrl(settings.whatsappNumber, settings.projectName, lang)}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border border-slate-700 hover:border-slate-500 text-white font-semibold text-xs transition-colors whitespace-nowrap"
                  >
                    <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{t.location.whatsappPinBtn}</span>
                  </a>
                  <a
                    href={buildTelUrl(settings.phoneNumber)}
                    className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border border-slate-700 hover:border-slate-500 text-white font-semibold text-xs transition-colors whitespace-nowrap"
                  >
                    <Phone className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{t.location.callNowBtn}</span>
                  </a>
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
            <p className="text-xs text-slate-400 max-w-md">{t.footer.tagline}</p>
            <p className="text-[11px] text-slate-500 pt-1">{t.footer.rights}</p>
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

      {/* Lightbox Preview */}
      {lightbox && (
        <div
          className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center p-4"
          onClick={() => setLightbox(null)}
        >
          <button
            type="button"
            onClick={() => setLightbox(null)}
            className="absolute top-5 right-5 px-4 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
          >
            {t.gallery.closeLightbox}
          </button>
          <div className="max-w-5xl w-full space-y-3" onClick={(e) => e.stopPropagation()}>
            <img
              src={lightbox.src}
              alt={lightbox.title}
              referrerPolicy="no-referrer"
              className="w-full max-h-[82vh] object-contain rounded-xl border border-slate-800"
            />
            <p className="text-center text-sm text-slate-300">{lightbox.title}</p>
          </div>
        </div>
      )}
    </div>
  );
}
