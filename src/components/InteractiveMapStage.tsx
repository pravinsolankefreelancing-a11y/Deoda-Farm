import { lazy, Suspense, useMemo, useRef, useState } from 'react';
import { Compass, Image, MapPin, Minus, Pause, Play, Plus, RotateCcw } from 'lucide-react';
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
  className = 'h-[620px]',
}: InteractiveMapStageProps) {
  const { lang, plots, counts, settings } = useApp();
  const t = getT(lang);

  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [statusFilter, setStatusFilter] = useState<PlotStatus | 'all'>('all');
  const [colorFilter, setColorFilter] = useState<string | null>(null);
  const [showOverlay, setShowOverlay] = useState(true);
  const [autoOrbit, setAutoOrbit] = useState(false);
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
    ? 'bg-[#080f1e]/92 border-slate-700/80 text-slate-100'
    : 'bg-white/95 border-slate-300 text-slate-900 shadow-sm';

  return (
    <div
      className={`relative w-full overflow-hidden ${
        isDark ? 'bg-[#04070f]' : 'bg-[#e9eef4]'
      } ${className}`}
    >
      {/* 3D WebGL Masterplan Canvas */}
      <Suspense
        fallback={
          <div className="w-full h-full flex items-center justify-center text-xs text-slate-400">
            Loading 3D Masterplan...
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

      {/* Top-Left HUD: Live Rotating North Compass + 3D / 2D Perspective Toggle (No backdrop-blur over WebGL) */}
      <div className="absolute top-4 left-4 z-10 flex items-center gap-2">
        <button
          type="button"
          onClick={() => activeCamRef.current?.resetNorth()}
          title={t.mapSection.resetNorth}
          className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${hudSurface} hover:border-emerald-500/70`}
        >
          <span
            className="inline-flex items-center justify-center transition-transform duration-150"
            style={{ transform: `rotate(${-telemetry.azimuthDeg}deg)` }}
          >
            <Compass className="w-4 h-4 text-emerald-500" />
          </span>
          <span className="font-mono-num">N</span>
        </button>

        <div className={`flex items-center p-1 rounded-lg border ${hudSurface}`}>
          <button
            type="button"
            onClick={() => handleToggleView('3d')}
            className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              viewMode === '3d'
                ? 'bg-emerald-500 text-slate-950'
                : isDark
                  ? 'text-slate-300 hover:text-white'
                  : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.mapSection.view3d}
          </button>
          <button
            type="button"
            onClick={() => handleToggleView('2d')}
            className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              viewMode === '2d'
                ? 'bg-emerald-500 text-slate-950'
                : isDark
                  ? 'text-slate-300 hover:text-white'
                  : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.mapSection.view2d}
          </button>
        </div>

        <button
          type="button"
          onClick={handleToggleAutoOrbit}
          title={autoOrbit ? 'Pause Auto-Orbit' : 'Auto-Orbit'}
          className={`flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            autoOrbit
              ? 'bg-emerald-500 text-slate-950 border-emerald-500'
              : `${hudSurface} hover:border-emerald-500/70`
          }`}
        >
          {autoOrbit ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 text-emerald-500" />}
          <span className="hidden sm:inline">Orbit</span>
        </button>
      </div>

      {/* Bottom-Left HUD: Live Plot Status Card + Overlay Switch + Clickable Filters */}
      <div
        className={`absolute bottom-4 left-4 z-10 w-[238px] rounded-xl border p-3.5 ${hudSurface}`}
      >
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-500/20">
          <span className="text-xs font-semibold tracking-wide">{t.mapSection.liveStatus}</span>
          <button
            type="button"
            role="switch"
            aria-checked={showOverlay}
            aria-label={t.mapSection.statusOverlay}
            onClick={() => setShowOverlay((v) => !v)}
            className={`relative w-9 h-5 rounded-full transition-colors cursor-pointer shrink-0 ${
              showOverlay ? 'bg-emerald-500' : isDark ? 'bg-slate-700' : 'bg-slate-300'
            }`}
          >
            <span
              className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white transition-transform ${
                showOverlay ? 'translate-x-4' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="mt-2 space-y-1">
          {(
            [
              { key: 'available', label: t.status.available, count: counts.available, swatch: 'bg-emerald-500' },
              { key: 'booked', label: t.status.booked, count: counts.booked, swatch: 'bg-amber-500' },
              { key: 'sold', label: t.status.sold, count: counts.sold, swatch: 'bg-rose-500' },
            ] as const
          ).map((row) => {
            const active = statusFilter === row.key;
            return (
              <button
                key={row.key}
                type="button"
                onClick={() => setStatusFilter((prev) => (prev === row.key ? 'all' : row.key))}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                  active
                    ? isDark
                      ? 'bg-slate-800 text-white ring-1 ring-slate-500'
                      : 'bg-slate-200 text-slate-900 ring-1 ring-slate-400'
                    : isDark
                      ? 'hover:bg-slate-800/70 text-slate-300'
                      : 'hover:bg-slate-100 text-slate-700'
                }`}
              >
                <span className="flex items-center gap-2">
                  <span className={`w-2.5 h-2.5 rounded-sm shrink-0 ${row.swatch}`} />
                  <span className="whitespace-nowrap">{row.label}</span>
                </span>
                <span className="font-mono-num font-semibold">{row.count}</span>
              </button>
            );
          })}
        </div>

        {colorLegendItems.length > 0 && (
          <div className="mt-2.5 pt-2 border-t border-slate-500/20 space-y-1 max-h-36 overflow-y-auto">
            <div className={`px-2 text-[10px] font-semibold uppercase tracking-wider ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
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
                        ? 'bg-slate-800 text-white ring-1 ring-slate-500'
                        : 'bg-slate-200 text-slate-900 ring-1 ring-slate-400'
                      : isDark
                        ? 'hover:bg-slate-800/70 text-slate-300'
                        : 'hover:bg-slate-100 text-slate-700'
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

        <div className="mt-2.5 pt-2 border-t border-slate-500/20 flex items-center justify-between text-[11px]">
          <span className={isDark ? 'text-slate-400' : 'text-slate-600'}>
            {t.kpi.totalPlots}: <strong className="font-mono-num">{counts.total}</strong>
          </span>
          {(statusFilter !== 'all' || colorFilter !== null) && (
            <button
              type="button"
              onClick={() => {
                setStatusFilter('all');
                setColorFilter(null);
              }}
              className="text-emerald-500 hover:text-emerald-400 font-semibold cursor-pointer whitespace-nowrap"
            >
              {t.mapSection.showAll}
            </button>
          )}
        </div>
      </div>

      {/* Bottom-Center HUD: Gallery & Location Drawer Triggers */}
      <div className="hidden md:flex absolute bottom-4 left-1/2 -translate-x-1/2 z-10 items-center gap-2">
        <button
          type="button"
          onClick={() => onOpenDrawer('gallery')}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${hudSurface} hover:border-emerald-500/70`}
        >
          <Image className="w-3.5 h-3.5 text-emerald-500" />
          <span>{t.mapSection.galleryBtn}</span>
        </button>
        <button
          type="button"
          onClick={() => onOpenDrawer('location')}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${hudSurface} hover:border-emerald-500/70`}
        >
          <MapPin className="w-3.5 h-3.5 text-emerald-500" />
          <span>{t.mapSection.locationBtn}</span>
        </button>
      </div>

      {/* Bottom-Right HUD: Zoom In / Out / Reset & Zoom % Badge */}
      <div className="absolute bottom-4 right-4 z-10 flex flex-col items-end gap-1.5">
        <div className={`px-2 py-0.5 rounded border text-[11px] font-mono-num font-semibold ${hudSurface}`}>
          {telemetry.zoomPct}%
        </div>
        <div className={`flex flex-col rounded-lg border overflow-hidden ${hudSurface}`}>
          <button
            type="button"
            onClick={() => activeCamRef.current?.zoomIn()}
            aria-label={t.mapSection.zoomIn}
            title={t.mapSection.zoomIn}
            className="w-9 h-9 flex items-center justify-center hover:bg-emerald-500/20 transition-colors cursor-pointer border-b border-slate-500/20"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => activeCamRef.current?.zoomOut()}
            aria-label={t.mapSection.zoomOut}
            title={t.mapSection.zoomOut}
            className="w-9 h-9 flex items-center justify-center hover:bg-emerald-500/20 transition-colors cursor-pointer border-b border-slate-500/20"
          >
            <Minus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleResetAll}
            aria-label={t.mapSection.resetAll}
            title={t.mapSection.resetAll}
            className="w-9 h-9 flex items-center justify-center gap-0.5 text-[10px] font-mono-num font-bold hover:bg-emerald-500/20 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Subtle Bottom Helper Tip on Desktop */}
      <div
        className={`hidden xl:block absolute top-4 right-4 z-10 px-3 py-1.5 rounded-lg border text-[11px] ${hudSurface} opacity-90 pointer-events-none`}
      >
        {t.mapSection.clickHint}
      </div>
    </div>
  );
}
