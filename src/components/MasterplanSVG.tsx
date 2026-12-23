import { useState, useRef } from 'react';
import {
  DP_ROAD_AFFECTED_POLYGON,
  DP_ROAD_CORRIDOR_POLYGON,
  INTERNAL_ROAD_POLYGONS,
  OPEN_SPACE_POLYGON,
  SITE_BOUNDARY,
} from '../data/cadData';
import { MapTheme, MergedPlot, PlotStatus, Point2D } from '../types';
import { getEffectivePlotColor } from '../utils/plotColors';

interface MasterplanSVGProps {
  plots: MergedPlot[];
  selectedPlotId: string | null;
  statusFilter: PlotStatus | 'all';
  colorFilter?: string | null;
  colorLegend?: Record<string, string>;
  showOverlay: boolean;
  theme: MapTheme;
  onSelectPlot: (plot: MergedPlot) => void;
  zoomScale: number;
}

function pts(poly: Point2D[]): string {
  return poly.map((p) => `${p.x.toFixed(2)},${p.z.toFixed(2)}`).join(' ');
}

export function MasterplanSVG({
  plots,
  selectedPlotId,
  statusFilter,
  colorFilter = null,
  colorLegend,
  showOverlay,
  theme,
  onSelectPlot,
  zoomScale,
}: MasterplanSVGProps) {
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ active: boolean; sx: number; sy: number; px: number; py: number }>({
    active: false,
    sx: 0,
    sy: 0,
    px: 0,
    py: 0,
  });

  const isDark = theme === 'dark';

  const getPlotFill = (plot: MergedPlot, isSelected: boolean, isDimmed: boolean) => {
    if (!showOverlay) {
      return isDark ? (isSelected ? '#1e3a5f' : '#182235') : isSelected ? '#bfdbfe' : '#e2e8f0';
    }
    if (isDimmed) {
      return isDark ? '#111827' : '#cbd5e1';
    }
    const effectiveColor = getEffectivePlotColor(plot, colorLegend);
    if (effectiveColor) {
      return effectiveColor;
    }
    const base =
      plot.status === 'available'
        ? isDark
          ? isSelected
            ? '#34d399'
            : '#059669'
          : isSelected
            ? '#10b981'
            : '#34d399'
        : plot.status === 'booked'
          ? isDark
            ? isSelected
              ? '#fbbf24'
              : '#b45309'
            : isSelected
              ? '#f59e0b'
              : '#fbbf24'
          : isDark
            ? isSelected
              ? '#fb7185'
              : '#be123c'
            : isSelected
              ? '#e11d48'
              : '#fb7185';
    return base;
  };

  return (
    <div
      className="w-full h-full overflow-hidden select-none cursor-grab active:cursor-grabbing"
      style={{ backgroundColor: isDark ? '#050914' : '#e9eef4' }}
      onPointerDown={(e) => {
        dragRef.current = { active: true, sx: e.clientX, sy: e.clientY, px: pan.x, py: pan.y };
      }}
      onPointerMove={(e) => {
        if (!dragRef.current.active) return;
        setPan({
          x: dragRef.current.px + (e.clientX - dragRef.current.sx),
          y: dragRef.current.py + (e.clientY - dragRef.current.sy),
        });
      }}
      onPointerUp={() => {
        dragRef.current.active = false;
      }}
      onPointerLeave={() => {
        dragRef.current.active = false;
      }}
    >
      <svg
        viewBox="-24 -16 148 265"
        className="w-full h-full"
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoomScale})`,
          transformOrigin: 'center center',
        }}
      >
        <defs>
          <pattern id="dpHatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="4" stroke={isDark ? '#475569' : '#94a3b8'} strokeWidth="1" />
          </pattern>
        </defs>

        {/* Surrounding context labels */}
        <text x="48" y="-7" textAnchor="middle" fill={isDark ? '#64748b' : '#475569'} fontSize="3.4" fontWeight="600">
          GUT NO. 18 (pt) / 19 (pt)
        </text>
        <text
          x="-11"
          y="110"
          textAnchor="middle"
          fill={isDark ? '#64748b' : '#475569'}
          fontSize="3.4"
          fontWeight="600"
          transform="rotate(-90 -11 110)"
        >
          GUT NO. 18 (pt)
        </text>
        <text
          x="104"
          y="96"
          textAnchor="middle"
          fill={isDark ? '#64748b' : '#475569'}
          fontSize="3.4"
          fontWeight="600"
          transform="rotate(-90 104 96)"
        >
          GUT NO. 17 (pt)
        </text>

        {/* 36.00m D.P. Road */}
        <polygon points={pts(DP_ROAD_CORRIDOR_POLYGON)} fill={isDark ? '#111827' : '#cbd5e1'} />
        <text
          x="46"
          y="220"
          textAnchor="middle"
          fill={isDark ? '#94a3b8' : '#334155'}
          fontSize="3.8"
          fontWeight="700"
          transform="rotate(-29 46 220)"
        >
          36.00 M. WIDE D.P. ROAD
        </text>

        {/* Site Boundary Plate */}
        <polygon
          points={pts(SITE_BOUNDARY)}
          fill={isDark ? '#0f172a' : '#dce4ee'}
          stroke={isDark ? '#475569' : '#334155'}
          strokeWidth="0.9"
        />

        {/* D.P. Road Affected Hatch */}
        <polygon
          points={pts(DP_ROAD_AFFECTED_POLYGON)}
          fill="url(#dpHatch)"
          stroke={isDark ? '#475569' : '#64748b'}
          strokeWidth="0.4"
        />
        <text
          x="48"
          y="195"
          textAnchor="middle"
          fill={isDark ? '#cbd5e1' : '#1e293b'}
          fontSize="2.7"
          fontWeight="600"
          transform="rotate(-27 48 195)"
        >
          AREA AFFECTED IN D.P. ROAD
        </text>

        {/* Internal Roads */}
        {INTERNAL_ROAD_POLYGONS.map((r) => (
          <g key={r.id}>
            <polygon
              points={pts(r.polygon)}
              fill={isDark ? '#172033' : '#cbd5e1'}
              stroke={isDark ? '#334155' : '#94a3b8'}
              strokeWidth="0.3"
            />
            <text
              x={r.center.x}
              y={r.center.z}
              textAnchor="middle"
              dominantBaseline="middle"
              fill={isDark ? '#94a3b8' : '#334155'}
              fontSize="2.6"
              fontWeight="600"
              transform={`rotate(${(r.rotation * 180) / Math.PI} ${r.center.x} ${r.center.z})`}
            >
              {r.widthLabel}
            </text>
          </g>
        ))}

        {/* Open Space / Park */}
        <polygon
          points={pts(OPEN_SPACE_POLYGON)}
          fill={isDark ? '#134e3a' : '#86efac'}
          stroke={isDark ? '#34d399' : '#16a34a'}
          strokeWidth="0.5"
        />
        <text
          x="56.5"
          y="141"
          textAnchor="middle"
          fill={isDark ? '#d1fae5' : '#064e3b'}
          fontSize="3.4"
          fontWeight="700"
        >
          OPEN SPACE
        </text>
        <text
          x="56.5"
          y="146"
          textAnchor="middle"
          fill={isDark ? '#a7f3d0' : '#065f46'}
          fontSize="2.2"
          fontWeight="600"
        >
          1,800 sq.m*
        </text>

        {/* All 54 Plots */}
        {plots.map((plot) => {
          const isSelected = selectedPlotId === plot.id;
          const effColor = getEffectivePlotColor(plot, colorLegend);
          const colorMiss = colorFilter !== null && effColor !== colorFilter.toLowerCase();
          const isDimmed = (statusFilter !== 'all' && plot.status !== statusFilter) || colorMiss;
          return (
            <g
              key={plot.id}
              className="cursor-pointer transition-opacity"
              opacity={isDimmed ? 0.35 : 1}
              onClick={(e) => {
                e.stopPropagation();
                onSelectPlot(plot);
              }}
            >
              <polygon
                points={pts(plot.polygon)}
                fill={getPlotFill(plot, isSelected, isDimmed)}
                stroke={isSelected ? '#ffffff' : isDark ? '#020617' : '#1e293b'}
                strokeWidth={isSelected ? 1.1 : 0.4}
              />
              <text
                x={plot.center.x}
                y={plot.center.z}
                textAnchor="middle"
                dominantBaseline="middle"
                fill="#ffffff"
                stroke="#020617"
                strokeWidth="0.65"
                paintOrder="stroke"
                fontSize={plot.plotType === 'large' ? '4.8' : '3.3'}
                fontWeight="700"
                fontFamily="Manrope, system-ui, sans-serif"
              >
                {plot.plotNumber}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
