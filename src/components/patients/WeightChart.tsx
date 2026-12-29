import React, { useState } from 'react';
import { Measurement } from '../../types';
import { formatDatePL } from '../../utils/nutrition';
import { formatMeasure } from '../../lib/formatMeasure.js';
import { TrendingDown, TrendingUp, Minus } from 'lucide-react';

interface WeightChartProps {
  measurements: Measurement[];
  targetWeight?: number;
}

export const WeightChart: React.FC<WeightChartProps> = ({ measurements, targetWeight }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (!measurements || measurements.length === 0) {
    return (
      <div className="py-8 text-center text-slate-400 bg-slate-50/50 rounded-xl border border-dashed border-slate-200">
        Brak zarejestrowanych pomiarów wagi dla tego pacjenta.
      </div>
    );
  }

  // If only 1 measurement
  if (measurements.length === 1) {
    const single = measurements[0];
    return (
      <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
        <div>
          <span className="text-xs text-slate-500">Pierwszy pomiar ({formatDatePL(single.date)})</span>
          <div className="text-xl font-bold text-slate-900 mt-0.5">{formatMeasure(single.weight)} kg</div>
        </div>
        {targetWeight && (
          <div className="text-right">
            <span className="text-xs text-slate-500">Waga docelowa</span>
            <div className="text-xl font-bold text-emerald-600 mt-0.5">{formatMeasure(targetWeight)} kg</div>
          </div>
        )}
      </div>
    );
  }

  const weights = measurements.map(m => m.weight);
  const minWeight = Math.min(...weights, targetWeight || 999);
  const maxWeight = Math.max(...weights, targetWeight || 0);

  // Add padding to domain
  const yMin = Math.floor(minWeight - 1);
  const yMax = Math.ceil(maxWeight + 1);
  const yRange = yMax - yMin || 1;

  // Dimensions
  const height = 180;
  const paddingX = 35;
  const paddingY = 25;
  const chartWidth = 500; // SVG viewBox coordinate width

  const getX = (index: number) => {
    return paddingX + (index / (measurements.length - 1)) * (chartWidth - paddingX * 2);
  };

  const getY = (val: number) => {
    return height - paddingY - ((val - yMin) / yRange) * (height - paddingY * 2);
  };

  const points = measurements.map((m, idx) => ({
    x: getX(idx),
    y: getY(m.weight),
    ...m,
  }));

  const pathD = points.reduce((acc, pt, idx) => {
    return idx === 0 ? `M ${pt.x},${pt.y}` : `${acc} L ${pt.x},${pt.y}`;
  }, '');

  // Gradient area under curve
  const areaD = `${pathD} L ${points[points.length - 1].x},${height - paddingY} L ${points[0].x},${height - paddingY} Z`;

  // Start vs latest diff
  const firstWeight = measurements[0].weight;
  const lastWeight = measurements[measurements.length - 1].weight;
  const delta = lastWeight - firstWeight;

  return (
    <div className="space-y-3">
      {/* Stat header */}
      <div className="flex items-center justify-between text-xs pb-1 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <span className="text-slate-500 font-medium">Postęp wagi:</span>
          <div className="flex items-center gap-1 font-bold">
            {delta < 0 ? (
              <span className="text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded flex items-center gap-1 border border-emerald-200">
                <TrendingDown className="w-3.5 h-3.5" />
                {formatMeasure(delta)} kg
              </span>
            ) : delta > 0 ? (
              <span className="text-amber-700 bg-amber-50 px-2 py-0.5 rounded flex items-center gap-1 border border-amber-200">
                <TrendingUp className="w-3.5 h-3.5" />
                +{formatMeasure(delta)} kg
              </span>
            ) : (
              <span className="text-slate-700 bg-slate-100 px-2 py-0.5 rounded flex items-center gap-1">
                <Minus className="w-3.5 h-3.5" />
                0,00 kg
              </span>
            )}
          </div>
        </div>

        {targetWeight && (
          <div className="text-slate-500 font-medium">
            Cel: <span className="font-bold text-slate-800">{formatMeasure(targetWeight)} kg</span>
            <span className="text-slate-400 ml-1">
              ({lastWeight > targetWeight ? `pozostało ${formatMeasure(lastWeight - targetWeight)} kg` : 'Osiągnięto!'})
            </span>
          </div>
        )}
      </div>

      {/* SVG Chart */}
      <div className="relative w-full bg-slate-50/70 p-2 rounded-xl border border-slate-200/80">
        <svg 
          viewBox={`0 0 ${chartWidth} ${height}`} 
          className="w-full h-40 sm:h-48 overflow-visible"
        >
          <defs>
            <linearGradient id="weightGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#059669" stopOpacity="0.25" />
              <stop offset="100%" stopColor="#059669" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Horizontal Grid lines */}
          {[yMin, Math.round((yMin + yMax) / 2), yMax].map((tickVal, i) => (
            <g key={i}>
              <line
                x1={paddingX}
                y1={getY(tickVal)}
                x2={chartWidth - paddingX}
                y2={getY(tickVal)}
                stroke="#e2e8f0"
                strokeDasharray="4 4"
                strokeWidth="1"
              />
              <text
                x={paddingX - 6}
                y={getY(tickVal) + 4}
                textAnchor="end"
                className="text-[10px] fill-slate-500 font-medium"
              >
                {formatMeasure(tickVal)}
              </text>
            </g>
          ))}

          {/* Target weight line */}
          {targetWeight && (
            <g>
              <line
                x1={paddingX}
                y1={getY(targetWeight)}
                x2={chartWidth - paddingX}
                y2={getY(targetWeight)}
                stroke="#10b981"
                strokeDasharray="6 3"
                strokeWidth="1.5"
              />
              <text
                x={chartWidth - paddingX + 5}
                y={getY(targetWeight) + 3}
                textAnchor="start"
                className="text-[9px] fill-emerald-700 font-bold"
              >
                Cel {formatMeasure(targetWeight)}
              </text>
            </g>
          )}

          {/* Area fill */}
          <path d={areaD} fill="url(#weightGradient)" />

          {/* Stroke line */}
          <path
            d={pathD}
            fill="none"
            stroke="#059669"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Data Points */}
          {points.map((pt, idx) => {
            const isHovered = hoveredIdx === idx;
            return (
              <g key={pt.id || idx}>
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isHovered ? 6 : 4.5}
                  fill="#ffffff"
                  stroke="#059669"
                  strokeWidth="2.5"
                  className="cursor-pointer transition-all"
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                />
                <text
                  x={pt.x}
                  y={height - 6}
                  textAnchor="middle"
                  className="text-[9px] fill-slate-500 font-medium"
                >
                  {formatDatePL(pt.date).slice(0, 5)}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Floating Tooltip if point hovered */}
        {hoveredIdx !== null && points[hoveredIdx] && (
          <div 
            className="absolute top-2 left-1/2 -translate-x-1/2 bg-slate-900 text-white px-3 py-1.5 rounded-lg text-xs shadow-lg pointer-events-none flex items-center gap-2 z-10"
          >
            <span className="font-semibold">{formatDatePL(points[hoveredIdx].date)}:</span>
            <span className="font-bold text-emerald-400">{formatMeasure(points[hoveredIdx].weight)} kg</span>
            {points[hoveredIdx].waist && (
              <span className="text-slate-300">| Talia: {formatMeasure(points[hoveredIdx].waist)} cm</span>
            )}
            {points[hoveredIdx].hips && (
              <span className="text-slate-300">| Biodra: {formatMeasure(points[hoveredIdx].hips)} cm</span>
            )}
            {points[hoveredIdx].chest && (
              <span className="text-slate-300">| Klatka: {formatMeasure(points[hoveredIdx].chest)} cm</span>
            )}
            {points[hoveredIdx].biceps && (
              <span className="text-slate-300">| Biceps: {formatMeasure(points[hoveredIdx].biceps)} cm</span>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
