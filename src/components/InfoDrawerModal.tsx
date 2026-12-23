import { useMemo, useState } from 'react';
import {
  X,
  Image as ImageIcon,
  MapPin,
  Table2,
  ExternalLink,
  MessageCircle,
  Phone,
  Search,
  FileText,
} from 'lucide-react';
import { InfoDrawerTab, MergedPlot, PlotStatus } from '../types';
import { useApp } from '../context/AppContext';
import { getT } from '../data/translations';
import { GALLERY_ITEMS } from '../data/galleryData';
import { PROJECT_META } from '../data/cadData';
import {
  buildGoogleMapsEmbedUrl,
  buildGoogleMapsUrl,
  buildTelUrl,
  buildWhatsappPinUrl,
  formatCoordinatesLabel,
  formatINR,
  formatNumber,
  isSafeAssetOrHttpUrl,
} from '../utils/formatters';
import {
  getEffectivePlotColor,
  getPlotColorMeaning,
  getUsedPlotColors,
} from '../utils/plotColors';

interface InfoDrawerModalProps {
  activeTab: InfoDrawerTab;
  onTabChange: (tab: InfoDrawerTab) => void;
  onClose: () => void;
  onFlyToPlot: (plot: MergedPlot) => void;
}

export function InfoDrawerModal({
  activeTab,
  onTabChange,
  onClose,
  onFlyToPlot,
}: InfoDrawerModalProps) {
  const { lang, plots, settings } = useApp();
  const t = getT(lang);
  const showPrices = settings.showPrices !== false;

  const [galleryCat, setGalleryCat] = useState<'all' | 'masterplan' | 'infrastructure' | 'amenities'>('all');
  const [lightboxSrc, setLightboxSrc] = useState<{ src: string; title: string } | null>(null);
  const [scheduleSearch, setScheduleSearch] = useState('');
  const [scheduleStatus, setScheduleStatus] = useState<'all' | PlotStatus>('all');
  const [scheduleColor, setScheduleColor] = useState<string>('all');

  const colorOptions = useMemo(() => {
    return getUsedPlotColors(plots, settings.colorLegend).map((hex) => ({
      hex,
      label: getPlotColorMeaning(hex, lang, settings.colorLegend),
    }));
  }, [plots, lang, settings.colorLegend]);

  const filteredGallery = useMemo(() => {
    if (galleryCat === 'all') return GALLERY_ITEMS;
    return GALLERY_ITEMS.filter((g) => g.category === galleryCat);
  }, [galleryCat]);

  const filteredPlots = useMemo(() => {
    const q = scheduleSearch.trim().toLowerCase();
    return plots.filter((p) => {
      if (scheduleStatus !== 'all' && p.status !== scheduleStatus) return false;
      const effColor = getEffectivePlotColor(p, settings.colorLegend);
      if (scheduleColor !== 'all' && effColor !== scheduleColor) return false;
      if (!q) return true;
      const colorText = effColor
        ? getPlotColorMeaning(effColor, lang, settings.colorLegend).toLowerCase()
        : '';
      return (
        p.plotNumber.toLowerCase().includes(q) ||
        p.facing.toLowerCase().includes(q) ||
        t.facing[p.facing].toLowerCase().includes(q) ||
        (colorText && colorText.includes(q))
      );
    });
  }, [plots, scheduleSearch, scheduleStatus, scheduleColor, lang, settings.colorLegend, t]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="relative w-full max-w-5xl max-h-[90vh] flex flex-col bg-[#080f1e] border border-slate-700/80 rounded-2xl overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header with Tab Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 bg-[#080f1e] border-b border-slate-800">
          <div className="flex items-center gap-1 p-1 bg-[#04070f] rounded-lg border border-slate-800">
            {(
              [
                { id: 'gallery', label: t.mapSection.galleryBtn, Icon: ImageIcon },
                { id: 'location', label: t.mapSection.locationBtn, Icon: MapPin },
                { id: 'schedule', label: t.nav.schedule, Icon: Table2 },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => onTabChange(id)}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === id
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-9 h-9 rounded-lg border border-slate-700 text-slate-300 hover:text-white hover:border-slate-500 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {/* TAB 1: GALLERY */}
          {activeTab === 'gallery' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-xl font-bold text-white font-display">{t.gallery.title}</h3>
                  <p className="text-sm text-slate-400 mt-0.5">{t.gallery.subtitle}</p>
                </div>
                <div className="flex items-center gap-1 p-1 bg-[#04070f] rounded-lg border border-slate-800">
                  {(['all', 'masterplan', 'infrastructure', 'amenities'] as const).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setGalleryCat(cat)}
                      className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        galleryCat === cat ? 'bg-slate-200 text-slate-950' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {t.gallery.tabs[cat]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredGallery.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      setLightboxSrc({
                        src: item.src,
                        title: lang === 'mr' ? item.titleMr : item.titleEn,
                      })
                    }
                    className="group text-left rounded-xl border border-slate-800 overflow-hidden bg-[#0b1326] hover:border-emerald-500/60 transition-colors cursor-pointer"
                  >
                    <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-900">
                      <img
                        src={item.src}
                        alt={lang === 'mr' ? item.titleMr : item.titleEn}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                      <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-black/75 text-[10px] font-medium text-slate-200 tracking-wide">
                        {t.gallery.illustrativeLabel}
                      </span>
                    </div>
                    <div className="p-4">
                      <h4 className="font-semibold text-white">
                        {lang === 'mr' ? item.titleMr : item.titleEn}
                      </h4>
                      <p className="text-xs text-slate-400 mt-1">
                        {lang === 'mr' ? item.subtitleMr : item.subtitleEn}
                      </p>
                      <p className="text-[11px] font-mono-num text-emerald-400 mt-2">
                        {lang === 'mr' ? item.specsMr : item.specsEn}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* TAB 2: LOCATION */}
          {activeTab === 'location' && (
            <div className="space-y-6">
              <div>
                <h3 className="text-xl font-bold text-white font-display">
                  {settings.locationTitle?.trim() || t.location.title}
                </h3>
                <p className="text-sm text-slate-400 mt-0.5">
                  {settings.addressText?.trim() || t.location.subtitle}
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                <div className="lg:col-span-7 rounded-xl overflow-hidden border border-slate-800 bg-slate-900 min-h-[280px]">
                  <iframe
                    title={`${settings.projectName} Site Map`}
                    src={buildGoogleMapsEmbedUrl(settings)}
                    className="w-full h-full min-h-[280px] border-0"
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                  />
                </div>
                <div className="lg:col-span-5 flex flex-col justify-between gap-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3.5 rounded-xl bg-[#0b1326] border border-slate-800">
                      <div className="text-[11px] text-slate-400">{t.kpi.totalLand}</div>
                      <div className="text-lg font-bold text-white font-mono-num mt-0.5">19,100 m²</div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-[#0b1326] border border-slate-800">
                      <div className="text-[11px] text-slate-400">{t.kpi.totalPlots}</div>
                      <div className="text-lg font-bold text-white font-mono-num mt-0.5">54</div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-[#0b1326] border border-slate-800">
                      <div className="text-[11px] text-slate-400">{t.kpi.openSpace}</div>
                      <div className="text-lg font-bold text-white font-mono-num mt-0.5">1,800 m²*</div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-[#0b1326] border border-slate-800">
                      <div className="text-[11px] text-slate-400">{t.location.gpsLabel}</div>
                      <div className="text-xs font-semibold text-emerald-400 font-mono-num mt-1">
                        {formatCoordinatesLabel(settings.latitude, settings.longitude)}
                      </div>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-[#0b1326] border border-slate-800 space-y-2 text-xs">
                    <div className="font-semibold text-white">{t.location.boundariesTitle}</div>
                    <div className="grid grid-cols-2 gap-2 text-slate-300">
                      <div>
                        <span className="text-slate-500">{t.location.north}:</span>{' '}
                        {PROJECT_META.boundaries.north[lang]}
                      </div>
                      <div>
                        <span className="text-slate-500">{t.location.south}:</span>{' '}
                        {PROJECT_META.boundaries.south[lang]}
                      </div>
                      <div>
                        <span className="text-slate-500">{t.location.east}:</span>{' '}
                        {PROJECT_META.boundaries.east[lang]}
                      </div>
                      <div>
                        <span className="text-slate-500">{t.location.west}:</span>{' '}
                        {PROJECT_META.boundaries.west[lang]}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <a
                      href={buildGoogleMapsUrl(settings)}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>{t.location.openMapsBtn}</span>
                    </a>
                    <a
                      href={buildWhatsappPinUrl(settings.whatsappNumber, settings.projectName, lang, settings)}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border border-slate-700 hover:border-slate-500 bg-slate-900 text-white font-semibold text-xs transition-colors"
                    >
                      <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />
                      <span>{t.location.whatsappPinBtn}</span>
                    </a>
                    <a
                      href={buildTelUrl(settings.phoneNumber)}
                      className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border border-slate-700 hover:border-slate-500 bg-slate-900 text-white font-semibold text-xs transition-colors"
                    >
                      <Phone className="w-3.5 h-3.5 text-emerald-400" />
                      <span>{t.location.callNowBtn}</span>
                    </a>
                    <a
                      href={
                        isSafeAssetOrHttpUrl(settings.cadPdfUrl)
                          ? settings.cadPdfUrl!.trim()
                          : PROJECT_META.cadPdfUrl
                      }
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border border-slate-700 hover:border-slate-500 bg-slate-900 text-white font-semibold text-xs transition-colors"
                    >
                      <FileText className="w-3.5 h-3.5 text-emerald-400" />
                      <span>{t.areaSection.originalPdfBtn}</span>
                    </a>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: PLOT SCHEDULE */}
          {activeTab === 'schedule' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-xl font-bold text-white font-display">{t.schedule.title}</h3>
                  <p className="text-xs text-slate-400 mt-0.5">{t.schedule.subtitle}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={scheduleSearch}
                      onChange={(e) => setScheduleSearch(e.target.value)}
                      placeholder={t.schedule.searchPlaceholder}
                      className="pl-8 pr-3 py-2 rounded-lg bg-[#04070f] border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 w-48"
                    />
                  </div>
                  <select
                    value={scheduleStatus}
                    onChange={(e) => setScheduleStatus(e.target.value as 'all' | PlotStatus)}
                    className="px-3 py-2 rounded-lg bg-[#04070f] border border-slate-700 text-xs text-white focus:outline-none focus:border-emerald-500"
                  >
                    <option value="all">{t.schedule.filterAll}</option>
                    <option value="available">{t.status.available}</option>
                    <option value="booked">{t.status.booked}</option>
                    <option value="sold">{t.status.sold}</option>
                  </select>
                  {colorOptions.length > 0 && (
                    <select
                      value={scheduleColor}
                      onChange={(e) => setScheduleColor(e.target.value)}
                      className="px-3 py-2 rounded-lg bg-[#04070f] border border-slate-700 text-xs text-white focus:outline-none focus:border-emerald-500"
                    >
                      <option value="all">{t.schedule.filterAllColors}</option>
                      {colorOptions.map((opt) => (
                        <option key={opt.hex} value={opt.hex}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 overflow-x-auto">
                <table className="w-full text-xs text-left whitespace-nowrap">
                  <thead className="bg-[#0b1326] text-slate-400 border-b border-slate-800">
                    <tr>
                      <th className="px-4 py-3 font-semibold">{t.schedule.colPlot}</th>
                      <th className="px-4 py-3 font-semibold">{t.schedule.colDim}</th>
                      <th className="px-4 py-3 font-semibold text-right">{t.schedule.colSqm}</th>
                      <th className="px-4 py-3 font-semibold text-right">{t.schedule.colSqft}</th>
                      <th className="px-4 py-3 font-semibold text-right">{t.schedule.colRoad}</th>
                      <th className="px-4 py-3 font-semibold">{t.schedule.colFacing}</th>
                      <th className="px-4 py-3 font-semibold">{t.schedule.colStatus}</th>
                      {showPrices && <th className="px-4 py-3 font-semibold text-right">{t.schedule.colEst}</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {filteredPlots.length === 0 ? (
                      <tr>
                        <td colSpan={showPrices ? 8 : 7} className="px-4 py-8 text-center text-slate-500">
                          {t.schedule.noResults}
                        </td>
                      </tr>
                    ) : (
                      filteredPlots.map((p) => {
                        const effColor = getEffectivePlotColor(p, settings.colorLegend);
                        return (
                        <tr
                          key={p.id}
                          onClick={() => {
                            onClose();
                            onFlyToPlot(p);
                          }}
                          className="hover:bg-slate-800/50 cursor-pointer transition-colors"
                        >
                          <td className="px-4 py-2.5 font-mono-num font-bold text-white">
                            <span className="inline-flex items-center gap-2">
                              {effColor && (
                                <span
                                  className="w-2.5 h-2.5 rounded-sm shrink-0"
                                  style={{ backgroundColor: effColor }}
                                  title={getPlotColorMeaning(effColor, lang, settings.colorLegend)}
                                  aria-label={getPlotColorMeaning(effColor, lang, settings.colorLegend)}
                                />
                              )}
                              <span>{p.plotNumber}</span>
                            </span>
                            {effColor && (
                              <span className="ml-2 text-[10px] font-normal text-slate-400">
                                {getPlotColorMeaning(effColor, lang, settings.colorLegend)}
                              </span>
                            )}
                            {p.isCorner && (
                              <span className="ml-2 text-[10px] font-normal text-amber-400">
                                {lang === 'mr' ? 'कॉर्नर' : 'Corner'}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-slate-300 font-mono-num">{p.dimensionsLabel}</td>
                          <td className="px-4 py-2.5 text-right text-slate-200 font-mono-num">
                            {formatNumber(p.areaSqm, p.plotNumber === '41' ? 3 : 2)}
                          </td>
                          <td className="px-4 py-2.5 text-right text-slate-300 font-mono-num">
                            {formatNumber(p.areaSqft, 0)}
                          </td>
                          <td className="px-4 py-2.5 text-right text-slate-300 font-mono-num">
                            {p.frontRoadM.toFixed(1)}
                          </td>
                          <td className="px-4 py-2.5 text-slate-300">{t.facing[p.facing]}</td>
                          <td
                            className={`px-4 py-2.5 font-semibold ${
                              p.status === 'available'
                                ? 'text-emerald-400'
                                : p.status === 'booked'
                                  ? 'text-amber-400'
                                  : 'text-rose-400'
                            }`}
                          >
                            {t.status[p.status]}
                          </td>
                          {showPrices && (
                            <td className="px-4 py-2.5 text-right text-slate-100 font-mono-num font-medium">
                              {formatINR(p.estimatedPriceINR, lang)}
                            </td>
                          )}
                        </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Fullscreen Lightbox for Gallery */}
      {lightboxSrc && (
        <div
          className="fixed inset-0 z-[60] bg-black/95 flex items-center justify-center p-4"
          onClick={(e) => {
            e.stopPropagation();
            setLightboxSrc(null);
          }}
        >
          <button
            type="button"
            onClick={() => setLightboxSrc(null)}
            className="absolute top-5 right-5 px-4 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
          >
            {t.gallery.closeLightbox}
          </button>
          <div className="max-w-5xl w-full space-y-3" onClick={(e) => e.stopPropagation()}>
            <img
              src={lightboxSrc.src}
              alt={lightboxSrc.title}
              referrerPolicy="no-referrer"
              className="w-full max-h-[82vh] object-contain rounded-xl border border-slate-800"
            />
            <p className="text-center text-sm text-slate-300">{lightboxSrc.title}</p>
          </div>
        </div>
      )}
    </div>
  );
}
