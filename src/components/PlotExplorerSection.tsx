import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Calculator,
  Compass,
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

const STATUS_TEXT_COLOR: Record<PlotStatus, string> = {
  available: 'text-emerald-400',
  booked: 'text-amber-400',
  sold: 'text-rose-400',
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

  // Default estimator plot: selected map plot -> user picked calc plot -> first available -> first plot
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

  const visibleCards = filteredPlots.slice(0, 9);

  return (
    <section
      id="plot-explorer"
      className="px-5 lg:px-10 py-16 border-t border-slate-800/80 bg-[#050a14]"
    >
      <div className="max-w-[1360px] mx-auto space-y-8">
        {/* Section Heading & Unit Toggle */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <p className="text-xs text-emerald-400 font-medium">{t.explorer.kicker}</p>
            <h2 className="font-display text-3xl font-bold text-white tracking-tight text-balance">
              {t.explorer.title}
            </h2>
            <p className="text-sm text-slate-400">{t.explorer.subtitle}</p>
          </div>

          <div
            className="flex items-center gap-1 p-1 rounded-lg bg-[#080f1e] border border-slate-800"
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
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {unit === 'sqft' ? 'sq.ft' : unit === 'sqm' ? 'm²' : 'sq.yd'}
              </button>
            ))}
          </div>
        </div>

        {/* 12-Col Workbench: Filterable Plot Grid + Optional Budget & EMI Estimator */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 7 Cols (or full width when prices hidden): Interactive Filter & Live Plot Cards */}
          <div className={`${showPrices ? 'lg:col-span-7' : 'lg:col-span-12'} space-y-5`}>
            {/* Search + Sort Bar */}
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t.explorer.searchPlaceholder}
                  className="w-full pl-10 pr-9 py-2.5 rounded-lg bg-[#080f1e] border border-slate-800 focus:border-emerald-500/70 focus:outline-none text-sm text-white placeholder:text-slate-500 transition-colors"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="relative shrink-0">
                <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                  aria-label="Sort plots"
                  className="w-full sm:w-auto pl-9 pr-8 py-2.5 rounded-lg bg-[#080f1e] border border-slate-800 focus:border-emerald-500/70 focus:outline-none text-xs font-semibold text-slate-200 cursor-pointer"
                >
                  <option value="number">{t.explorer.sortNumber}</option>
                  <option value="area-asc">{t.explorer.sortSmallest}</option>
                  <option value="area-desc">{t.explorer.sortLargest}</option>
                  {showPrices && <option value="price-asc">{t.explorer.sortPriceLow}</option>}
                </select>
              </div>
            </div>

            {/* Interactive Filter Tabs */}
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
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
                      statusFilter === chip.key
                        ? 'bg-emerald-500 text-slate-950 border-emerald-500'
                        : 'bg-[#080f1e] text-slate-300 border-slate-800 hover:border-slate-600 hover:text-white'
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
              <span className="text-xs font-mono-num text-slate-400">
                {filteredPlots.length} {t.explorer.matches}
              </span>
            </div>

            {colorOptions.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-slate-400 mr-1">{t.explorer.filterByColor}</span>
                <button
                  type="button"
                  onClick={() => setColorFilter(null)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap border ${
                    colorFilter === null
                      ? 'bg-slate-200 text-slate-950 border-slate-200'
                      : 'bg-[#080f1e] text-slate-300 border-slate-800 hover:border-slate-600'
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
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap border ${
                        active
                          ? 'bg-slate-800 text-white border-slate-400'
                          : 'bg-[#080f1e] text-slate-300 border-slate-800 hover:border-slate-600'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: opt.hex }}
                        aria-hidden="true"
                      />
                      <span>{opt.label}</span>
                      <span className="font-mono-num text-slate-400">({opt.count})</span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Plot Selection Cards */}
            {visibleCards.length === 0 ? (
              <div className="rounded-xl border border-slate-800 bg-[#080f1e] p-10 text-center space-y-2">
                <p className="text-sm font-medium text-slate-200">{t.explorer.emptyTitle}</p>
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setColorFilter(null);
                    onStatusFilterChange('all');
                  }}
                  className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 cursor-pointer"
                >
                  {t.explorer.resetFilters}
                </button>
              </div>
            ) : (
              <div className={`grid grid-cols-1 sm:grid-cols-2 ${showPrices ? 'xl:grid-cols-3' : 'lg:grid-cols-3 xl:grid-cols-4'} gap-3`}>
                {visibleCards.map((plot) => {
                  const isEstimatorActive = showPrices && estimatorPlot?.id === plot.id;
                  const effColor = getEffectivePlotColor(plot, settings.colorLegend);
                  return (
                    <div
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
                      className={`group rounded-xl border p-4 transition-colors cursor-pointer flex flex-col justify-between gap-3 ${
                        isEstimatorActive
                          ? 'bg-[#0d182e] border-emerald-500/70'
                          : 'bg-[#080f1e] border-slate-800 hover:border-slate-600'
                      }`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="inline-flex items-center gap-2 font-display text-base font-bold text-white">
                            {effColor && (
                              <span
                                className="w-2.5 h-2.5 rounded-sm shrink-0"
                                style={{ backgroundColor: effColor }}
                                aria-hidden="true"
                              />
                            )}
                            <span>
                              {t.plotModal.plotLabel} {plot.plotNumber}
                            </span>
                          </span>
                          <span className={`text-[11px] font-semibold ${STATUS_TEXT_COLOR[plot.status]}`}>
                            {t.status[plot.status]}
                          </span>
                        </div>
                        <p className="text-xs font-mono-num text-slate-400">
                          {formatPlotArea(plot)} · {t.facing[plot.facing]}
                        </p>
                        <p className="text-[11px] font-mono-num text-slate-500">
                          {plot.dimensionsLabel} · {plot.frontRoadM}m {plot.isCorner ? `· ${t.plotModal.cornerBadge}` : ''}
                        </p>
                        {effColor && (
                          <p className="text-[11px] text-slate-300 flex items-center gap-1.5 truncate">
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

                      <div className="pt-2.5 border-t border-slate-800/80 flex items-center justify-between gap-2">
                        {showPrices ? (
                          <span className="font-mono-num text-sm font-semibold text-white">
                            {formatINR(plot.estimatedPriceINR, lang)}
                          </span>
                        ) : (
                          <span className="font-mono-num text-xs text-slate-400">
                            {formatPlotArea(plot)}
                          </span>
                        )}
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onLocateIn3D(plot);
                            }}
                            title={t.explorer.flyTo3d}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-700 hover:border-emerald-500/70 text-[11px] font-semibold text-slate-200 hover:text-emerald-300 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <Compass className="w-3 h-3" />
                            <span>3D</span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onInspectPlot(plot);
                            }}
                            className="inline-flex items-center gap-0.5 px-2 py-1 rounded-md bg-slate-800 hover:bg-emerald-500 hover:text-slate-950 text-[11px] font-semibold text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <span>{t.explorer.detailsBtn}</span>
                            <ArrowUpRight className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {filteredPlots.length > visibleCards.length && (
              <p className="text-xs text-slate-400">
                {t.explorer.showingSubset
                  .replace('{shown}', String(visibleCards.length))
                  .replace('{total}', String(filteredPlots.length))}
              </p>
            )}
          </div>

          {/* Right 5 Cols: Interactive Budget & EMI Estimator (hidden when prices disabled) */}
          {showPrices && (
          <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#080f1e] p-6 space-y-5 lg:sticky lg:top-24">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-emerald-400 text-xs font-medium">
                  <Calculator className="w-3.5 h-3.5" />
                  <span>{t.explorer.estimatorKicker}</span>
                </div>
                <h3 className="font-display text-xl font-bold text-white mt-1">
                  {t.explorer.estimatorTitle}
                </h3>
              </div>
              {estimatorPlot && (
                <select
                  value={estimatorPlot.id}
                  onChange={(e) => setActiveCalcId(e.target.value)}
                  aria-label="Choose plot to estimate"
                  className="px-3 py-1.5 rounded-lg bg-[#0b1326] border border-slate-700 text-xs font-mono-num font-semibold text-white cursor-pointer"
                >
                  {plots.map((p) => (
                    <option key={p.id} value={p.id}>
                      #{p.plotNumber} · {formatNumber(p.areaSqm, 0)} m²
                    </option>
                  ))}
                </select>
              )}
            </div>

            {estimatorPlot && (
              <>
                {/* Selected Plot Readout */}
                <div className="pb-4 border-b border-slate-800 space-y-2">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-xs text-slate-400">{t.explorer.estPlotValue}</span>
                    <span className="font-mono-num text-2xl sm:text-3xl font-bold text-white">
                      {formatINR(emiSummary.price, lang)}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 font-mono-num">
                    <span>
                      {t.plotModal.plotLabel} {estimatorPlot.plotNumber} · {formatPlotArea(estimatorPlot)}
                    </span>
                    <span>₹{formatNumber(estimatorPlot.ratePerSqFt, 0)} / sq.ft</span>
                  </div>
                </div>

                {/* Interactive Sliders */}
                <div className="space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-300">{t.explorer.downPayment}</span>
                      <span className="font-mono-num font-semibold text-white">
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
                      <span className="text-slate-300">{t.explorer.loanTenure}</span>
                      <span className="font-mono-num font-semibold text-white">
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
                      <span className="text-slate-300">{t.explorer.interestRate}</span>
                      <span className="font-mono-num font-semibold text-white">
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
                <div className="rounded-xl bg-[#050b17] border border-slate-800/90 p-4 space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs text-slate-400">{t.explorer.monthlyEmi}</span>
                    <span className="font-mono-num text-2xl font-bold text-emerald-400">
                      ₹{formatNumber(emiSummary.monthlyEmi, 0)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-mono-num text-slate-500">
                    <span>{t.explorer.loanPrincipal}: {formatINR(emiSummary.loanAmount, lang)}</span>
                    <span>{t.explorer.indicativeNote}</span>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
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
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs transition-colors whitespace-nowrap"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>{t.explorer.inquirePlotBtn}</span>
                  </a>
                  <button
                    type="button"
                    disabled={estimatorPlot.status === 'sold'}
                    onClick={() => onRequestVisit(estimatorPlot)}
                    title={estimatorPlot.status === 'sold' ? t.plotModal.soldInquiryBlocked : undefined}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg border border-slate-700 hover:border-slate-500 disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:border-slate-700 text-white font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap"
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
