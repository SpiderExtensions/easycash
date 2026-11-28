import React, { useState } from 'react';
import { formatBDT } from '../../utils/finance';

export interface ChartPoint {
  label: string;
  value: number;
  secondaryValue?: number;
}

export const InteractiveBarAreaChart: React.FC<{
  data: ChartPoint[];
  primaryLabel: string;
  secondaryLabel?: string;
  isCurrency?: boolean;
  accentColor?: string;
}> = ({ data, primaryLabel, secondaryLabel, isCurrency = true, accentColor = '#3B82F6' }) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (data.length === 0) {
    return (
      <div className="h-56 flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
        No chart data for selected filter
      </div>
    );
  }

  const maxVal = Math.max(
    1,
    ...data.map((d) => Math.max(d.value, d.secondaryValue ?? 0))
  );

  const width = 640;
  const height = 220;
  const padX = 18;
  const padTop = 18;
  const padBottom = 32;
  const plotW = width - padX * 2;
  const plotH = height - padTop - padBottom;
  const slotW = plotW / data.length;
  const barW = Math.max(8, Math.min(28, slotW * (secondaryLabel ? 0.34 : 0.55)));

  const hovered = hoverIdx !== null ? data[hoverIdx] : null;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 min-h-[20px]">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm inline-block" style={{ backgroundColor: accentColor }} />
            {primaryLabel}
          </span>
          {secondaryLabel && (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm inline-block bg-emerald-500" />
              {secondaryLabel}
            </span>
          )}
        </div>
        {hovered && (
          <div className="font-mono tabular-nums text-slate-900 dark:text-slate-100 font-medium">
            {hovered.label}: {isCurrency ? formatBDT(hovered.value) : hovered.value}
            {secondaryLabel && hovered.secondaryValue !== undefined
              ? ` · ${secondaryLabel}: ${isCurrency ? formatBDT(hovered.secondaryValue) : hovered.secondaryValue}`
              : ''}
          </div>
        )}
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-56 overflow-visible">
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const y = padTop + plotH * (1 - t);
          return (
            <line
              key={t}
              x1={padX}
              x2={width - padX}
              y1={y}
              y2={y}
              className="stroke-slate-200 dark:stroke-slate-800"
              strokeDasharray="3 3"
              strokeWidth="1"
            />
          );
        })}

        {data.map((d, idx) => {
          const cx = padX + slotW * idx + slotW / 2;
          const h1 = (d.value / maxVal) * plotH;
          const y1 = padTop + plotH - h1;
          const x1 = secondaryLabel ? cx - barW - 2 : cx - barW / 2;
          const h2 = d.secondaryValue !== undefined ? (d.secondaryValue / maxVal) * plotH : 0;
          const y2 = padTop + plotH - h2;

          return (
            <g
              key={d.label + idx}
              onMouseEnter={() => setHoverIdx(idx)}
              onMouseLeave={() => setHoverIdx(null)}
              className="cursor-pointer"
            >
              <rect
                x={cx - slotW / 2}
                y={padTop}
                width={slotW}
                height={plotH}
                fill="transparent"
              />
              <rect
                x={x1}
                y={y1}
                width={barW}
                height={Math.max(2, h1)}
                rx="3"
                fill={accentColor}
                opacity={hoverIdx === null || hoverIdx === idx ? 0.92 : 0.45}
                className="transition-opacity duration-150"
              />
              {secondaryLabel && d.secondaryValue !== undefined && (
                <rect
                  x={cx + 2}
                  y={y2}
                  width={barW}
                  height={Math.max(2, h2)}
                  rx="3"
                  fill="#10B981"
                  opacity={hoverIdx === null || hoverIdx === idx ? 0.92 : 0.45}
                  className="transition-opacity duration-150"
                />
              )}
              {(data.length <= 12 || idx % Math.ceil(data.length / 8) === 0) && (
                <text
                  x={cx}
                  y={height - 8}
                  textAnchor="middle"
                  className="fill-slate-500 dark:fill-slate-400 text-[10px]"
                >
                  {d.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
};

export const RepaymentProgressRing: React.FC<{
  paidPaisa: number;
  totalPaisa: number;
  size?: number;
}> = ({ paidPaisa, totalPaisa, size = 112 }) => {
  const pct = totalPaisa > 0 ? Math.min(100, Math.round((paidPaisa / totalPaisa) * 100)) : 0;
  const r = (size - 14) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (pct / 100) * circ;

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth="10"
          className="stroke-slate-200 dark:stroke-slate-800"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth="10"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="stroke-emerald-500 transition-[stroke-dashoffset] duration-500"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white">{pct}%</span>
        <span className="text-[10px] text-slate-500 dark:text-slate-400">Repaid</span>
      </div>
    </div>
  );
};
