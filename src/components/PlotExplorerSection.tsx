import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Calculator,
  Compass,
  Filter,
  MessageCircle,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getT } from '../data/translations';
import { MergedPlot, PlotStatus } from '../types';
import {
  buildWhatsappPlotUrl,
  formatINR,
  formatNumber,
} from '../utils/formatters';
import { PROJECT_META } from '../data/cadData';
import {
  getEffectivePlotColor,
  getPlotColorMeaning,
  getUsedPlotColors,
} from '../utils/plotColors';

export type ExplorerQuickFilter = 'all' | 'available' | 'corner' | 'large' | 'east-north';

interface PlotExplorerSectionProps {
  selectedPlotId: string | null;
  statusFilter: ExplorerQuickFilter;
  onStatusFilterChange: (next: ExplorerQuickFilter) => void;
  onLocateIn3D: (plot: MergedPlot) => void;
  onInspectPlot: (plot: MergedPlot) => void;
  onRequestVisit: (plot: MergedPlot) => void;
}

type AreaUnit = 'sqft' | 'sqm' | 'sqyd';

const PLOT_CARD_THUMBS = [
  '/src/assets/images/internal_concrete_roads_1797947595461.jpg',
  '/src/assets/images/street_plot_view_1797947597149.jpg',
];

const STATUS_BADGE_STYLE: Record<PlotStatus, string> = {
  available: 'bg-[#1F7A4D] text-white',
  booked: 'bg-[#C98A2E] text-white',
  sold: 'bg-[#C0392B] text-white',
};

export function PlotExplorerSection({
  selectedPlotId,
  statusFilter,
  onStatusFilterChange,
  onLocateIn3D,
  onInspectPlot,
  onRequestVisit,
}: PlotExplorerSectionProps) {
  const { lang, plots, settings } = useApp();
  const t = getT(lang);
  const showPrices = settings.showPrices !== false;

  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<'number' | 'area-asc' | 'area-desc' | 'price-asc'>('number');
  const [areaUnit, setAreaUnit] = useState<AreaUnit>('sqft');
  const [colorFilter, setColorFilter] = useState<string | null>(null);
  const [filtersOpenMobile, setFiltersOpenMobile] = useState(false);
  const [showAllMatching, setShowAllMatching] = useState(false);
  const [activeCalcId, setActiveCalcId] = useState<string>('');
  const [downPct, setDownPct] = useState(25);
  const [tenureYears, setTenureYears] = useState(10);
  const [interestRate, setInterestRate] = useState(8.8);

  const activeSurvey = settings.surveyNumber?.trim() || PROJECT_META.surveyNumber;

  const colorOptions = useMemo(() => {
    return getUsedPlotColors(plots, settings.colorLegend).map((hex) => ({
      hex,
      label: getPlotColorMeaning(hex, lang, settings.colorLegend),
      count: plots.filter((p) => getEffectivePlotColor(p, settings.colorLegend) === hex).length,
    }));
  }, [plots, lang, settings.colorLegend]);

  const filteredPlots = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = plots.filter((p) => {
      if (statusFilter === 'available' && p.status !== 'available') return false;
      if (statusFilter === 'corner' && !p.isCorner) return false;
      if (statusFilter === 'large' && p.areaSqm < 250) return false;
      if (
        statusFilter === 'east-north' &&
        !['East', 'North', 'North-East'].includes(p.facing)
      ) {
        return false;
      }
      const effColor = getEffectivePlotColor(p, settings.colorLegend);
      if (colorFilter !== null && effColor !== colorFilter) {
        return false;
      }
      if (!q) return true;
      const colorText = effColor
        ? getPlotColorMeaning(effColor, lang, settings.colorLegend).toLowerCase()
        : '';
      return (
        p.plotNumber.toLowerCase().includes(q) ||
        p.facing.toLowerCase().includes(q) ||
        p.dimensionsLabel.toLowerCase().includes(q) ||
        (colorText && colorText.includes(q))
      );
    });

    const sorted = [...list];
    if (sortBy === 'area-asc') sorted.sort((a, b) => a.areaSqm - b.areaSqm);
    else if (sortBy === 'area-desc') sorted.sort((a, b) => b.areaSqm - a.areaSqm);
    else if (sortBy === 'price-asc' && showPrices) sorted.sort((a, b) => a.estimatedPriceINR - b.estimatedPriceINR);
    else {
      sorted.sort((a, b) => parseInt(a.plotNumber, 10) - parseInt(b.plotNumber, 10));
    }
    return sorted;
  }, [plots, query, statusFilter, colorFilter, sortBy, showPrices, lang, settings.colorLegend]);

  const estimatorPlot: MergedPlot | null = useMemo(() => {
    if (activeCalcId) {
      const found = plots.find((p) => p.id === activeCalcId);
      if (found) return found;
    }
    if (selectedPlotId) {
      const found = plots.find((p) => p.id === selectedPlotId);
      if (found) return found;
    }
    return plots.find((p) => p.status === 'available') || plots[0] || null;
  }, [activeCalcId, selectedPlotId, plots]);

  const emiSummary = useMemo(() => {
    if (!estimatorPlot) return { price: 0, downAmount: 0, loanAmount: 0, monthlyEmi: 0 };
    const price = estimatorPlot.estimatedPriceINR;
    const downAmount = Math.round((price * downPct) / 100);
    const loanAmount = Math.max(0, price - downAmount);
    const monthlyRate = interestRate / 12 / 100;
    const months = tenureYears * 12;
    let monthlyEmi = 0;
    if (loanAmount > 0 && months > 0) {
      if (monthlyRate === 0) {
        monthlyEmi = loanAmount / months;
      } else {
        const factor = Math.pow(1 + monthlyRate, months);
        monthlyEmi = (loanAmount * monthlyRate * factor) / (factor - 1);
      }
    }
    return {
      price,
      downAmount,
      loanAmount,
      monthlyEmi: Math.round(monthlyEmi),
    };
  }, [estimatorPlot, downPct, tenureYears, interestRate]);

  const formatPlotArea = (p: MergedPlot) => {
    if (areaUnit === 'sqm') return `${formatNumber(p.areaSqm, 1)} m²`;
    if (areaUnit === 'sqyd') return `${formatNumber(p.areaSqyd, 1)} sq.yd`;
    return `${formatNumber(p.areaSqft, 0)} sq.ft`;
  };

  const initialLimit = 6;
  const visibleCards = showAllMatching ? filteredPlots : filteredPlots.slice(0, initialLimit);
  const activeFilterCount =
    (statusFilter !== 'all' ? 1 : 0) +
    (colorFilter !== null ? 1 : 0) +
    (query.trim() ? 1 : 0);

  return (
    <section
      id="plot-explorer"
      className="px-4 sm:px-6 lg:px-10 py-14 sm:py-20 bg-[#F5F3ED] border-t border-[#DDD5C7] scroll-mt-16"
    >
      <div className="max-w-[1320px] mx-auto space-y-6 sm:space-y-8">
        {/* Section Heading + Mobile Filter Toggle & Unit Switch */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8A6D3B]">
              <span className="h-[1px] w-7 bg-[#C4A46B]" aria-hidden="true" />
              <span>{t.explorer.kicker}</span>
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-normal text-[#172B25] tracking-tight text-balance">
              {t.explorer.title}
            </h2>
            <p className="text-sm text-[#61655F] leading-relaxed">{t.explorer.subtitle}</p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Unit Toggle (Desktop/Tablet) */}
            <div
              className="hidden sm:flex items-center gap-0.5 p-1 rounded-lg bg-[#EBE5D9] border border-[#DDD5C7]"
              role="group"
              aria-label="Area unit"
            >
              {(['sqft', 'sqm', 'sqyd'] as const).map((unit) => (
                <button
                  key={unit}
                  type="button"
                  onClick={() => setAreaUnit(unit)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    areaUnit === unit
                      ? 'bg-[#172B25] text-[#F5F3ED]'
                      : 'text-[#61655F] hover:text-[#172B25]'
                  }`}
                >
                  {unit === 'sqft' ? 'sq.ft' : unit === 'sqm' ? 'm²' : 'sq.yd'}
                </button>
              ))}
            </div>

            {/* Mobile Expandable Filter Toggle Button */}
            <button
              type="button"
              onClick={() => setFiltersOpenMobile((v) => !v)}
              aria-expanded={filtersOpenMobile}
              className="lg:hidden inline-flex items-center gap-2 px-4 h-11 rounded-lg bg-[#172B25] hover:bg-[#254638] text-[#F5F3ED] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Filter className="w-3.5 h-3.5" />
              <span>{t.explorer.filterBtn}</span>
              {activeFilterCount > 0 && (
                <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-[#C4A46B] text-[#172B25] text-[10px] font-bold font-mono-num">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* 12-Col Workbench: Filterable Plot Cards + Sticky Budget & EMI Estimator */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Left Column: Filters + Plot Cards */}
          <div className={`${showPrices ? 'lg:col-span-8' : 'lg:col-span-12'} space-y-5`}>
            {/* Filter Controls (Collapsible on mobile, open on lg+) */}
            <div
              className={`${
                filtersOpenMobile ? 'block' : 'hidden'
              } lg:block rounded-2xl bg-white border border-[#DDD5C7] p-4 space-y-4`}
            >
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#85877F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={t.explorer.searchPlaceholder}
                    className="w-full h-11 pl-10 pr-9 rounded-lg bg-[#F5F3ED] border border-[#DDD5C7] focus:border-[#172B25] focus:outline-none text-sm text-[#172B25] placeholder:text-[#85877F] transition-colors"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => setQuery('')}
                      aria-label="Clear search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[#85877F] hover:text-[#172B25] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="relative shrink-0">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#85877F] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                    aria-label="Sort plots"
                    className="w-full sm:w-auto h-11 pl-9 pr-8 rounded-lg bg-[#F5F3ED] border border-[#DDD5C7] focus:border-[#172B25] focus:outline-none text-xs font-semibold text-[#172B25] cursor-pointer"
                  >
                    <option value="number">{t.explorer.sortNumber}</option>
                    <option value="area-asc">{t.explorer.sortSmallest}</option>
                    <option value="area-desc">{t.explorer.sortLargest}</option>
                    {showPrices && <option value="price-asc">{t.explorer.sortPriceLow}</option>}
                  </select>
                </div>
              </div>

              {/* Mobile Unit Switch */}
              <div className="flex sm:hidden items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#61655F]">Unit</span>
                <div className="flex items-center gap-0.5 p-1 rounded-lg bg-[#EBE5D9] border border-[#DDD5C7]">
                  {(['sqft', 'sqm', 'sqyd'] as const).map((unit) => (
                    <button
                      key={unit}
                      type="button"
                      onClick={() => setAreaUnit(unit)}
                      className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                        areaUnit === unit ? 'bg-[#172B25] text-[#F5F3ED]' : 'text-[#61655F]'
                      }`}
                    >
                      {unit === 'sqft' ? 'sq.ft' : unit === 'sqm' ? 'm²' : 'sq.yd'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Quick Filter Tabs */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { key: 'all', label: t.explorer.filterAll },
                      { key: 'available', label: t.explorer.filterAvailable },
                      { key: 'corner', label: t.explorer.filterCorner },
                      { key: 'large', label: t.explorer.filterLarge },
                      { key: 'east-north', label: t.explorer.filterVastu },
                    ] as const
                  ).map((chip) => (
                    <button
                      key={chip.key}
                      type="button"
                      onClick={() => onStatusFilterChange(chip.key)}
                      className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
                        statusFilter === chip.key
                          ? 'bg-[#172B25] text-[#F5F3ED] border-[#172B25]'
                          : 'bg-[#F5F3ED] text-[#333B35] border-[#DDD5C7] hover:border-[#172B25]/40'
                      }`}
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
                <span className="text-xs font-mono-num text-[#61655F]">
                  {filteredPlots.length} {t.explorer.matches}
                </span>
              </div>

              {/* Plot Color Category Filters */}
              {colorOptions.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#EBE5D9]">
                  <span className="text-xs text-[#61655F] mr-1">{t.explorer.filterByColor}</span>
                  <button
                    type="button"
                    onClick={() => setColorFilter(null)}
                    className={`px-2.5 py-1.5 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap border ${
                      colorFilter === null
                        ? 'bg-[#172B25] text-[#F5F3ED] border-[#172B25]'
                        : 'bg-[#F5F3ED] text-[#333B35] border-[#DDD5C7] hover:border-[#172B25]/40'
                    }`}
                  >
                    {t.explorer.allColors}
                  </button>
                  {colorOptions.map((opt) => {
                    const active = colorFilter === opt.hex;
                    return (
                      <button
                        key={opt.hex}
                        type="button"
                        onClick={() => setColorFilter((prev) => (prev === opt.hex ? null : opt.hex))}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap border ${
                          active
                            ? 'bg-[#EBE5D9] text-[#172B25] border-[#172B25]/60 font-semibold'
                            : 'bg-white text-[#333B35] border-[#DDD5C7] hover:border-[#172B25]/40'
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-sm shrink-0"
                          style={{ backgroundColor: opt.hex }}
                          aria-hidden="true"
                        />
                        <span>{opt.label}</span>
                        <span className="font-mono-num text-[#85877F]">({opt.count})</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Plot Cards Grid: 2-column on mobile, 3-column on desktop */}
            {visibleCards.length === 0 ? (
              <div className="rounded-2xl border border-[#DDD5C7] bg-white p-10 text-center space-y-3">
                <p className="text-sm font-medium text-[#333B35]">{t.explorer.emptyTitle}</p>
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setColorFilter(null);
                    onStatusFilterChange('all');
                  }}
                  className="px-4 py-2 rounded-lg bg-[#172B25] text-[#F5F3ED] text-xs font-semibold hover:bg-[#254638] cursor-pointer transition-colors"
                >
                  {t.explorer.resetFilters}
                </button>
              </div>
            ) : (
              <div
                className={`grid grid-cols-1 min-[360px]:grid-cols-2 ${
                  showPrices ? 'xl:grid-cols-3' : 'lg:grid-cols-3 xl:grid-cols-4'
                } gap-3 sm:gap-4`}
              >
                {visibleCards.map((plot, idx) => {
                  const isEstimatorActive = showPrices && estimatorPlot?.id === plot.id;
                  const effColor = getEffectivePlotColor(plot, settings.colorLegend);
                  const thumb = PLOT_CARD_THUMBS[idx % PLOT_CARD_THUMBS.length];
                  return (
                    <article
                      key={plot.id}
                      onClick={() => (showPrices ? setActiveCalcId(plot.id) : onInspectPlot(plot))}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          if (showPrices) setActiveCalcId(plot.id);
                          else onInspectPlot(plot);
                        }
                      }}
                      className={`group rounded-2xl overflow-hidden bg-white border transition-all cursor-pointer flex flex-col ${
                        isEstimatorActive
                          ? 'border-[#172B25] ring-1 ring-[#172B25]/25'
                          : 'border-[#DDD5C7] hover:border-[#C4A46B]'
                      }`}
                    >
                      {/* Thumbnail with Availability Badge */}
                      <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#EBE5D9]">
                        <img
                          src={thumb}
                          alt={`${settings.projectName} Plot ${plot.plotNumber}`}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                        />
                        <span
                          className={`absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full text-[11px] font-semibold tracking-wide ${STATUS_BADGE_STYLE[plot.status]}`}
                        >
                          {t.status[plot.status]}
                        </span>
                        <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-[#172B25]/70 text-[9px] font-medium text-[#F5F3ED] tracking-wide">
                          {t.gallery.illustrativeLabel}
                        </span>
                      </div>

                      {/* Card Body */}
                      <div className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between gap-3">
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-1.5">
                            <h3 className="font-display text-lg font-normal text-[#172B25] leading-tight">
                              {t.plotModal.plotLabel} {plot.plotNumber}
                            </h3>
                            {effColor && (
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0 ring-1 ring-black/10"
                                style={{ backgroundColor: effColor }}
                                title={getPlotColorMeaning(effColor, lang, settings.colorLegend)}
                              />
                            )}
                          </div>

                          <p className="text-xs font-mono-num text-[#333B35]">
                            {formatPlotArea(plot)}
                            <span className="hidden sm:inline text-[#85877F]"> · {plot.dimensionsLabel}</span>
                          </p>
                          <p className="text-[11px] text-[#85877F] truncate sm:hidden font-mono-num">
                            {plot.dimensionsLabel}
                          </p>

                          <p className="text-[11px] text-[#61655F] truncate">
                            {t.facing[plot.facing]} · {plot.frontRoadM}m
                            {plot.isCorner ? ` · ${t.plotModal.cornerBadge}` : ''}
                          </p>

                          {effColor && (
                            <p className="text-[11px] text-[#333B35] flex items-center gap-1.5 truncate">
                              <span
                                className="w-2 h-2 rounded-sm shrink-0"
                                style={{ backgroundColor: effColor }}
                                aria-hidden="true"
                              />
                              <span className="truncate">
                                {getPlotColorMeaning(effColor, lang, settings.colorLegend)}
                              </span>
                            </p>
                          )}
                        </div>

                        <div className="pt-2.5 border-t border-[#EBE5D9] space-y-2">
                          {showPrices && (
                            <div className="font-mono-num text-sm font-semibold text-[#172B25]">
                              {formatINR(plot.estimatedPriceINR, lang)}
                            </div>
                          )}
                          <div className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onInspectPlot(plot);
                              }}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#172B25] hover:text-[#254638] cursor-pointer whitespace-nowrap"
                            >
                              <span>{t.explorer.detailsBtn}</span>
                              <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onLocateIn3D(plot);
                              }}
                              title={t.explorer.flyTo3d}
                              aria-label={t.explorer.flyTo3d}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[#DDD5C7] hover:border-[#172B25] text-[11px] font-semibold text-[#333B35] hover:text-[#172B25] transition-colors cursor-pointer shrink-0"
                            >
                              <Compass className="w-3 h-3" />
                              <span>3D</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {/* Show More / Fewer Plots Toggle */}
            {filteredPlots.length > initialLimit && (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <p className="text-xs text-[#61655F]">
                  {t.explorer.showingSubset
                    .replace('{shown}', String(visibleCards.length))
                    .replace('{total}', String(filteredPlots.length))}
                </p>
                <button
                  type="button"
                  onClick={() => setShowAllMatching((v) => !v)}
                  className="px-4 py-2.5 rounded-lg border border-[#172B25] text-[#172B25] hover:bg-[#172B25] hover:text-[#F5F3ED] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  {showAllMatching ? t.explorer.showLessBtn : `${t.explorer.showMoreBtn} (${filteredPlots.length})`}
                </button>
              </div>
            )}
          </div>

          {/* Right Column: Interactive Budget & EMI Estimator (when prices visible) */}
          {showPrices && (
            <div className="lg:col-span-4 rounded-2xl border border-[#DDD5C7] bg-white p-5 sm:p-6 space-y-5 lg:sticky lg:top-24">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-1.5 text-[#8A6D3B] text-[11px] uppercase tracking-[0.14em] font-semibold">
                    <Calculator className="w-3.5 h-3.5" />
                    <span>{t.explorer.estimatorKicker}</span>
                  </div>
                  <h3 className="font-display text-2xl font-normal text-[#172B25] mt-1">
                    {t.explorer.estimatorTitle}
                  </h3>
                </div>
              </div>

              {estimatorPlot && (
                <>
                  <select
                    value={estimatorPlot.id}
                    onChange={(e) => setActiveCalcId(e.target.value)}
                    aria-label="Choose plot to estimate"
                    className="w-full h-11 px-3 rounded-lg bg-[#F5F3ED] border border-[#DDD5C7] focus:border-[#172B25] focus:outline-none text-xs font-mono-num font-semibold text-[#172B25] cursor-pointer"
                  >
                    {plots.map((p) => (
                      <option key={p.id} value={p.id}>
                        {t.plotModal.plotLabel} {p.plotNumber} · {formatNumber(p.areaSqm, 0)} m² ({t.status[p.status]})
                      </option>
                    ))}
                  </select>

                  <div className="pb-4 border-b border-[#EBE5D9] space-y-1.5">
                    <span className="text-xs text-[#61655F]">{t.explorer.estPlotValue}</span>
                    <div className="font-mono-num text-3xl font-bold text-[#172B25]">
                      {formatINR(emiSummary.price, lang)}
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#85877F] font-mono-num">
                      <span>{formatPlotArea(estimatorPlot)}</span>
                      <span>₹{formatNumber(estimatorPlot.ratePerSqFt, 0)} / sq.ft</span>
                    </div>
                  </div>

                  {/* Interactive Sliders */}
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#333B35] font-medium">{t.explorer.downPayment}</span>
                        <span className="font-mono-num font-semibold text-[#172B25]">
                          {downPct}% · {formatINR(emiSummary.downAmount, lang)}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={10}
                        max={80}
                        step={5}
                        value={downPct}
                        onChange={(e) => setDownPct(Number(e.target.value))}
                        className="w-full studio-slider"
                      />
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#333B35] font-medium">{t.explorer.loanTenure}</span>
                        <span className="font-mono-num font-semibold text-[#172B25]">
                          {tenureYears} {t.explorer.yearsUnit}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={3}
                        max={20}
                        step={1}
                        value={tenureYears}
                        onChange={(e) => setTenureYears(Number(e.target.value))}
                        className="w-full studio-slider"
                      />
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#333B35] font-medium">{t.explorer.interestRate}</span>
                        <span className="font-mono-num font-semibold text-[#172B25]">
                          {interestRate.toFixed(1)}% p.a.
                        </span>
                      </div>
                      <input
                        type="range"
                        min={7}
                        max={12}
                        step={0.1}
                        value={interestRate}
                        onChange={(e) => setInterestRate(Number(e.target.value))}
                        className="w-full studio-slider"
                      />
                    </div>
                  </div>

                  {/* Live EMI Result */}
                  <div className="rounded-xl bg-[#EBE5D9] p-4 space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs text-[#333B35] font-medium">{t.explorer.monthlyEmi}</span>
                      <span className="font-mono-num text-2xl font-bold text-[#172B25]">
                        ₹{formatNumber(emiSummary.monthlyEmi, 0)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] font-mono-num text-[#61655F]">
                      <span>{t.explorer.loanPrincipal}: {formatINR(emiSummary.loanAmount, lang)}</span>
                      <span>{t.explorer.indicativeNote}</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5">
                    <a
                      href={buildWhatsappPlotUrl(
                        settings.whatsappNumber,
                        settings.projectName,
                        estimatorPlot,
                        lang,
                        activeSurvey
                      )}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center justify-center gap-2 px-4 h-11 rounded-lg bg-[#172B25] hover:bg-[#254638] text-[#F5F3ED] font-semibold text-xs transition-colors whitespace-nowrap"
                    >
                      <MessageCircle className="w-4 h-4 text-[#C4A46B]" />
                      <span>{t.explorer.inquirePlotBtn}</span>
                    </a>
                    <button
                      type="button"
                      disabled={estimatorPlot.status === 'sold'}
                      onClick={() => onRequestVisit(estimatorPlot)}
                      title={estimatorPlot.status === 'sold' ? t.plotModal.soldInquiryBlocked : undefined}
                      className="inline-flex items-center justify-center gap-2 px-4 h-11 rounded-lg border border-[#172B25] hover:bg-[#EBE5D9] disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:bg-transparent text-[#172B25] font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <span>{t.explorer.bookVisitBtn}</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
