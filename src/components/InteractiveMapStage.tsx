import { lazy, Suspense, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Compass, Image, MapPin, Minus, Pause, Play, Plus, RotateCcw } from 'lucide-react';
import type { CameraHandle } from './Masterplan3D';

const Masterplan3D = lazy(() =>
  import('./Masterplan3D').then((m) => ({ default: m.Masterplan3D }))
);
import { InfoDrawerTab, MapTheme, MergedPlot, PlotStatus } from '../types';
import { useApp } from '../context/AppContext';
import { getT } from '../data/translations';
import { getEffectivePlotColor, getPlotColorMeaning, getUsedPlotColors } from '../utils/plotColors';

interface InteractiveMapStageProps {
  selectedPlotId: string | null;
  onSelectPlot: (plot: MergedPlot) => void;
  onOpenDrawer: (tab: InfoDrawerTab) => void;
  theme: MapTheme;
  cameraRef: React.MutableRefObject<CameraHandle | null>;
  className?: string;
}

export function InteractiveMapStage({
  selectedPlotId,
  onSelectPlot,
  onOpenDrawer,
  theme,
  cameraRef,
  className = 'h-[560px]',
}: InteractiveMapStageProps) {
  const { lang, plots, counts, settings } = useApp();
  const t = getT(lang);

  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [statusFilter, setStatusFilter] = useState<PlotStatus | 'all'>('all');
  const [colorFilter, setColorFilter] = useState<string | null>(null);
  const [showOverlay, setShowOverlay] = useState(true);
  const [autoOrbit, setAutoOrbit] = useState(false);
  const [legendExpandedMobile, setLegendExpandedMobile] = useState(false);
  const [telemetry, setTelemetry] = useState({ azimuthDeg: 0, zoomPct: 100 });
  const internalCamRef = useRef<CameraHandle | null>(null);

  const colorLegendItems = useMemo(() => {
    const used = getUsedPlotColors(plots, settings.colorLegend);
    return used.map((hex) => ({
      hex,
      label: getPlotColorMeaning(hex, lang, settings.colorLegend),
      count: plots.filter((p) => getEffectivePlotColor(p, settings.colorLegend) === hex).length,
    }));
  }, [plots, lang, settings.colorLegend]);

  const activeCamRef = cameraRef || internalCamRef;
  const isDark = theme === 'dark';

  const handleToggleView = (mode: '3d' | '2d') => {
    setViewMode(mode);
    activeCamRef.current?.setViewMode(mode);
  };

  const handleToggleAutoOrbit = () => {
    setAutoOrbit((prev) => {
      const next = !prev;
      activeCamRef.current?.setAutoRotate(next);
      return next;
    });
  };

  const handleResetAll = () => {
    setStatusFilter('all');
    setColorFilter(null);
    setShowOverlay(true);
    setAutoOrbit(false);
    activeCamRef.current?.setAutoRotate(false);
    activeCamRef.current?.resetAll();
  };

  const hudSurface = isDark
    ? 'bg-[#101c18]/94 border-[#2b4238] text-[#F5F3ED] shadow-md'
    : 'bg-white/95 border-[#DDD5C7] text-[#172B25] shadow-sm';

  const dividerClass = isDark ? 'border-[#2b4238]' : 'border-[#EBE5D9]';

  const statusRows = [
    { key: 'available' as const, label: t.status.available, count: counts.available, hex: '#1F7A4D' },
    { key: 'booked' as const, label: t.status.booked, count: counts.booked, hex: '#C98A2E' },
    { key: 'sold' as const, label: t.status.sold, count: counts.sold, hex: '#C0392B' },
  ];

  return (
    <div
      className={`relative w-full overflow-hidden touch-none ${
        isDark ? 'bg-[#0e1915]' : 'bg-[#e8e3d7]'
      } ${className}`}
    >
      {/* 3D WebGL Masterplan Canvas */}
      <Suspense
        fallback={
          <div
            className={`w-full h-full flex items-center justify-center text-xs font-medium ${
              isDark ? 'text-[#C4A46B]' : 'text-[#254638]'
            }`}
          >
            Loading Master Plan...
          </div>
        }
      >
        <Masterplan3D
          plots={plots}
          selectedPlotId={selectedPlotId}
          statusFilter={statusFilter}
          colorFilter={colorFilter}
          colorLegend={settings.colorLegend}
          showOverlay={showOverlay}
          theme={theme}
          viewMode={viewMode}
          onSelectPlot={onSelectPlot}
          onCameraTelemetry={setTelemetry}
          cameraRef={activeCamRef}
          webglNotice={t.mapSection.webglFallbackNotice}
        />
      </Suspense>

      {/* Top-Left HUD: North Compass + 3D / 2D Toggle + Orbit */}
      <div className="absolute top-3 left-3 sm:top-4 sm:left-4 z-10 flex items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={() => activeCamRef.current?.resetNorth()}
          title={t.mapSection.resetNorth}
          aria-label={t.mapSection.resetNorth}
          className={`flex items-center justify-center gap-1.5 min-w-[44px] h-10 sm:h-10 px-2.5 sm:px-3 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${hudSurface} hover:border-[#C4A46B]`}
        >
          <span
            className="inline-flex items-center justify-center transition-transform duration-150"
            style={{ transform: `rotate(${-telemetry.azimuthDeg}deg)` }}
          >
            <Compass className={`w-4 h-4 ${isDark ? 'text-[#C4A46B]' : 'text-[#254638]'}`} />
          </span>
          <span className="font-mono-num">N</span>
        </button>

        <div className={`flex items-center p-1 rounded-lg border h-10 ${hudSurface}`}>
          <button
            type="button"
            onClick={() => handleToggleView('3d')}
            className={`px-3 h-8 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              viewMode === '3d'
                ? 'bg-[#172B25] text-[#F5F3ED]'
                : isDark
                  ? 'text-[#F5F3ED]/75 hover:text-[#F5F3ED]'
                  : 'text-[#85877F] hover:text-[#172B25]'
            }`}
          >
            {t.mapSection.view3d}
          </button>
          <button
            type="button"
            onClick={() => handleToggleView('2d')}
            className={`px-3 h-8 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              viewMode === '2d'
                ? 'bg-[#172B25] text-[#F5F3ED]'
                : isDark
                  ? 'text-[#F5F3ED]/75 hover:text-[#F5F3ED]'
                  : 'text-[#85877F] hover:text-[#172B25]'
            }`}
          >
            {t.mapSection.view2d}
          </button>
        </div>

        <button
          type="button"
          onClick={handleToggleAutoOrbit}
          title={autoOrbit ? 'Pause Orbit' : 'Auto-Orbit'}
          aria-label={autoOrbit ? 'Pause Orbit' : 'Auto-Orbit'}
          className={`flex items-center justify-center gap-1.5 min-w-[44px] h-10 px-2.5 sm:px-3 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            autoOrbit
              ? 'bg-[#172B25] text-[#F5F3ED] border-[#172B25]'
              : `${hudSurface} hover:border-[#C4A46B]`
          }`}
        >
          {autoOrbit ? (
            <Pause className="w-3.5 h-3.5 text-[#C4A46B]" />
          ) : (
            <Play className={`w-3.5 h-3.5 ${isDark ? 'text-[#C4A46B]' : 'text-[#254638]'}`} />
          )}
          <span className="hidden sm:inline">Orbit</span>
        </button>
      </div>

      {/* Desktop / Tablet Top-Right Click Hint */}
      <div
        className={`hidden lg:block absolute top-4 right-4 z-10 px-3.5 py-2 rounded-lg border text-[11px] font-medium pointer-events-none ${hudSurface} opacity-95`}
      >
        {t.mapSection.clickHint}
      </div>

      {/* Bottom-Left HUD: Availability Legend (Compact on mobile, expandable to full filters) */}
      <div
        className={`absolute bottom-3 left-3 sm:bottom-4 sm:left-4 z-10 rounded-xl border transition-all ${hudSurface} ${
          legendExpandedMobile ? 'w-[228px] p-3' : 'w-auto p-2'
        } sm:w-[244px] sm:p-3.5`}
      >
        {/* Mobile Compact Toggle Header */}
        <button
          type="button"
          onClick={() => setLegendExpandedMobile((v) => !v)}
          className="sm:hidden w-full flex items-center justify-between gap-2.5 text-left cursor-pointer"
          aria-expanded={legendExpandedMobile}
        >
          <span className="flex items-center gap-2 text-[11px] font-semibold whitespace-nowrap">
            {statusRows.map((row) => (
              <span key={row.key} className="inline-flex items-center gap-1">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: row.hex }}
                />
                {legendExpandedMobile ? null : (
                  <span className="font-mono-num">{row.count}</span>
                )}
              </span>
            ))}
            {legendExpandedMobile && <span>{t.mapSection.liveStatus}</span>}
          </span>
          {legendExpandedMobile ? (
            <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-70" />
          ) : (
            <ChevronUp className="w-3.5 h-3.5 shrink-0 opacity-70" />
          )}
        </button>

        {/* Desktop Header with Overlay Switch */}
        <div className={`hidden sm:flex items-center justify-between gap-2 pb-2.5 border-b ${dividerClass}`}>
          <span className="text-xs font-semibold tracking-wide">{t.mapSection.liveStatus}</span>
          <button
            type="button"
            role="switch"
            aria-checked={showOverlay}
            aria-label={t.mapSection.statusOverlay}
            onClick={() => setShowOverlay((v) => !v)}
            className={`relative w-9 h-5 rounded-full transition-colors cursor-pointer shrink-0 ${
              showOverlay ? 'bg-[#172B25]' : isDark ? 'bg-[#2b4238]' : 'bg-[#d4cbb8]'
            }`}
          >
            <span
              className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-[#F5F3ED] transition-transform ${
                showOverlay ? 'translate-x-4' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {/* Status Filter Rows & Color Legend (Always visible on sm+, toggled on mobile) */}
        <div className={`${legendExpandedMobile ? 'block mt-2 pt-2 border-t ' + dividerClass : 'hidden'} sm:block sm:mt-2`}>
          <div className="space-y-1">
            {statusRows.map((row) => {
              const active = statusFilter === row.key;
              return (
                <button
                  key={row.key}
                  type="button"
                  onClick={() => setStatusFilter((prev) => (prev === row.key ? 'all' : row.key))}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                    active
                      ? isDark
                        ? 'bg-[#254638] text-[#F5F3ED] ring-1 ring-[#C4A46B]/70'
                        : 'bg-[#EBE5D9] text-[#172B25] ring-1 ring-[#172B25]/40 font-semibold'
                      : isDark
                        ? 'hover:bg-white/10 text-[#F5F3ED]/85'
                        : 'hover:bg-[#F5F3ED] text-[#333B35]'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: row.hex }}
                    />
                    <span className="whitespace-nowrap">{row.label}</span>
                  </span>
                  <span className="font-mono-num font-semibold">{row.count}</span>
                </button>
              );
            })}
          </div>

          {colorLegendItems.length > 0 && (
            <div className={`mt-2.5 pt-2 border-t ${dividerClass} space-y-1 max-h-32 overflow-y-auto`}>
              <div className={`px-2 text-[10px] font-semibold uppercase tracking-wider ${isDark ? 'text-[#C4A46B]' : 'text-[#85877F]'}`}>
                {t.mapSection.colorLegendTitle}
              </div>
              {colorLegendItems.map((item) => {
                const active = colorFilter === item.hex;
                return (
                  <button
                    key={item.hex}
                    type="button"
                    onClick={() => setColorFilter((prev) => (prev === item.hex ? null : item.hex))}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-1 rounded-lg text-xs transition-colors cursor-pointer ${
                      active
                        ? isDark
                          ? 'bg-[#254638] text-[#F5F3ED] ring-1 ring-[#C4A46B]/70'
                          : 'bg-[#EBE5D9] text-[#172B25] ring-1 ring-[#172B25]/40 font-semibold'
                        : isDark
                          ? 'hover:bg-white/10 text-[#F5F3ED]/85'
                          : 'hover:bg-[#F5F3ED] text-[#333B35]'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: item.hex }}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    <span className="font-mono-num font-semibold shrink-0">{item.count}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Mobile Overlay Toggle inside expanded card */}
          <div className={`sm:hidden mt-2 pt-2 border-t ${dividerClass} flex items-center justify-between text-[11px]`}>
            <span>{t.mapSection.statusOverlay}</span>
            <button
              type="button"
              role="switch"
              aria-checked={showOverlay}
              onClick={() => setShowOverlay((v) => !v)}
              className={`relative w-8 h-4.5 rounded-full transition-colors cursor-pointer shrink-0 ${
                showOverlay ? 'bg-[#172B25]' : isDark ? 'bg-[#2b4238]' : 'bg-[#d4cbb8]'
              }`}
            >
              <span
                className={`absolute top-0.5 left-0.5 w-3.5 h-3.5 rounded-full bg-[#F5F3ED] transition-transform ${
                  showOverlay ? 'translate-x-3.5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className={`mt-2 pt-2 border-t ${dividerClass} flex items-center justify-between text-[11px]`}>
            <span className={isDark ? 'text-[#F5F3ED]/70' : 'text-[#85877F]'}>
              {t.kpi.totalPlots}: <strong className={`font-mono-num ${isDark ? 'text-[#F5F3ED]' : 'text-[#172B25]'}`}>{counts.total}</strong>
            </span>
            {(statusFilter !== 'all' || colorFilter !== null) && (
              <button
                type="button"
                onClick={() => {
                  setStatusFilter('all');
                  setColorFilter(null);
                }}
                className={`font-semibold cursor-pointer whitespace-nowrap ${
                  isDark ? 'text-[#C4A46B] hover:text-[#F5F3ED]' : 'text-[#172B25] hover:text-[#254638] underline'
                }`}
              >
                {t.mapSection.showAll}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Bottom-Center HUD: Gallery & Location Drawer Triggers (Desktop/Tablet) */}
      <div className="hidden md:flex absolute bottom-4 left-1/2 -translate-x-1/2 z-10 items-center gap-2">
        <button
          type="button"
          onClick={() => onOpenDrawer('gallery')}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${hudSurface} hover:border-[#C4A46B]`}
        >
          <Image className={`w-3.5 h-3.5 ${isDark ? 'text-[#C4A46B]' : 'text-[#254638]'}`} />
          <span>{t.mapSection.galleryBtn}</span>
        </button>
        <button
          type="button"
          onClick={() => onOpenDrawer('location')}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${hudSurface} hover:border-[#C4A46B]`}
        >
          <MapPin className={`w-3.5 h-3.5 ${isDark ? 'text-[#C4A46B]' : 'text-[#254638]'}`} />
          <span>{t.mapSection.locationBtn}</span>
        </button>
      </div>

      {/* Bottom-Right HUD: Zoom In / Out / Reset (44px touch targets) */}
      <div className="absolute bottom-3 right-3 sm:bottom-4 sm:right-4 z-10 flex flex-col items-end gap-1.5">
        <div className={`px-2 py-0.5 rounded border text-[11px] font-mono-num font-semibold ${hudSurface}`}>
          {telemetry.zoomPct}%
        </div>
        <div className={`flex flex-col rounded-xl border overflow-hidden ${hudSurface}`}>
          <button
            type="button"
            onClick={() => activeCamRef.current?.zoomIn()}
            aria-label={t.mapSection.zoomIn}
            title={t.mapSection.zoomIn}
            className={`w-11 h-11 flex items-center justify-center transition-colors cursor-pointer border-b ${dividerClass} ${
              isDark ? 'hover:bg-[#254638]' : 'hover:bg-[#EBE5D9]'
            }`}
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => activeCamRef.current?.zoomOut()}
            aria-label={t.mapSection.zoomOut}
            title={t.mapSection.zoomOut}
            className={`w-11 h-11 flex items-center justify-center transition-colors cursor-pointer border-b ${dividerClass} ${
              isDark ? 'hover:bg-[#254638]' : 'hover:bg-[#EBE5D9]'
            }`}
          >
            <Minus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleResetAll}
            aria-label={t.mapSection.resetAll}
            title={t.mapSection.resetAll}
            className={`w-11 h-11 flex items-center justify-center transition-colors cursor-pointer ${
              isDark ? 'hover:bg-[#254638]' : 'hover:bg-[#EBE5D9]'
            }`}
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
