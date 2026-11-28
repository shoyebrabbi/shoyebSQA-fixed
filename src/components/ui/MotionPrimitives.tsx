import React from 'react';
import { motion } from 'motion/react';
import { RotateCcw, SearchX } from 'lucide-react';

interface RadialGaugeProps {
  percent: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
  tone?: 'accent' | 'emerald' | 'amber' | 'rose';
}

export const RadialGauge: React.FC<RadialGaugeProps> = ({
  percent,
  size = 54,
  strokeWidth = 5,
  label,
  tone = 'accent',
}) => {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const center = size / 2;
  const radius = center - strokeWidth;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  const strokeColor =
    tone === 'emerald'
      ? '#10b981'
      : tone === 'amber'
      ? '#f59e0b'
      : tone === 'rose'
      ? '#ef4444'
      : 'var(--accent)';

  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
      aria-label={label ? `${label}: ${clamped}%` : `${clamped}%`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="var(--bg-subtle)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          style={{ transition: 'stroke-dashoffset 320ms cubic-bezier(0.16, 1, 0.3, 1)' }}
        />
      </svg>
      <span className="absolute font-mono text-[10px] font-extrabold tabular-nums">
        {clamped}%
      </span>
    </div>
  );
};

interface LatencySparkChartProps {
  samples: number[];
  slaMs?: number;
  unitLabel?: string;
}

export const LatencySparkChart: React.FC<LatencySparkChartProps> = ({
  samples,
  slaMs = 250,
  unitLabel = 'ms',
}) => {
  if (samples.length === 0) return null;
  const width = 320;
  const height = 84;
  const padX = 14;
  const padTop = 12;
  const padBottom = 18;
  const chartH = height - padTop - padBottom;
  const maxVal = Math.max(slaMs * 1.15, ...samples, 40);
  const slaY = padTop + chartH - (slaMs / maxVal) * chartH;
  const slotW = (width - padX * 2) / samples.length;
  const barW = Math.min(30, Math.max(14, slotW * 0.52));

  const avgMs = Math.round(samples.reduce((a, b) => a + b, 0) / samples.length);
  const peakMs = Math.round(Math.max(...samples));

  return (
    <div className="w-full space-y-1.5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10px] text-[var(--text-muted)] tabular-nums">
        <span>
          Avg: <strong className="text-[var(--text-primary)]">{avgMs}{unitLabel}</strong>
        </span>
        <span aria-hidden="true">·</span>
        <span>
          Peak:{' '}
          <strong className={peakMs > slaMs ? 'text-rose-500' : 'text-emerald-500'}>
            {peakMs}{unitLabel}
          </strong>
        </span>
        <span aria-hidden="true">·</span>
        <span>Samples: {samples.length}</span>
      </div>
      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-24 w-full max-w-md"
          role="img"
          aria-label="API probe latency chart"
        >
          {/* Baseline */}
          <line
            x1={padX}
            y1={padTop + chartH}
            x2={width - padX}
            y2={padTop + chartH}
            stroke="var(--border-subtle)"
            strokeWidth="1"
          />

          {/* SLA Threshold Line */}
          <line
            x1={padX}
            y1={slaY}
            x2={width - padX}
            y2={slaY}
            stroke="#f59e0b"
            strokeWidth="1"
            strokeDasharray="4 3"
            opacity="0.85"
          />
          <text
            x={width - padX}
            y={Math.max(9, slaY - 3)}
            textAnchor="end"
            fill="#d97706"
            fontSize="8"
            fontFamily="var(--font-mono)"
            fontWeight="700"
          >
            SLA {slaMs}
            {unitLabel}
          </text>

          {samples.map((ms, idx) => {
            const barH = Math.max(4, (ms / maxVal) * chartH);
            const x = padX + idx * slotW + (slotW - barW) / 2;
            const y = padTop + chartH - barH;
            const overSla = ms > slaMs;
            return (
              <g key={`probe-${idx}-${Math.round(ms)}`}>
                <motion.rect
                  x={x}
                  y={y}
                  width={barW}
                  height={barH}
                  rx="4"
                  fill={overSla ? '#f43f5e' : 'var(--accent)'}
                  opacity="0.9"
                  initial={{ scaleY: 0, opacity: 0.25 }}
                  animate={{ scaleY: 1, opacity: 0.9 }}
                  transition={{ duration: 0.28, delay: idx * 0.03, ease: [0.16, 1, 0.3, 1] }}
                  style={{ transformOrigin: '50% 100%', transformBox: 'fill-box' }}
                />
                <text
                  x={x + barW / 2}
                  y={Math.max(9, y - 3)}
                  textAnchor="middle"
                  fill="var(--text-primary)"
                  fontSize="8"
                  fontFamily="var(--font-mono)"
                  fontWeight="700"
                >
                  {Math.round(ms)}
                </text>
                <text
                  x={x + barW / 2}
                  y={height - 4}
                  textAnchor="middle"
                  fill="var(--text-muted)"
                  fontSize="8"
                  fontFamily="var(--font-mono)"
                >
                  #{idx + 1}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};

interface SqaEmptyStateProps {
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: React.ReactNode;
}

export const SqaEmptyState: React.FC<SqaEmptyStateProps> = ({
  title,
  description,
  actionLabel,
  onAction,
  icon,
}) => (
  <div className="sqa-subtle flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--border-subtle)] px-4 py-7 text-center">
    <div className="sqa-surface flex h-10 w-10 items-center justify-center rounded-xl text-[var(--text-muted)]">
      {icon ?? <SearchX className="h-5 w-5" aria-hidden="true" />}
    </div>
    <p className="text-xs font-bold text-[var(--text-primary)] sm:text-sm">{title}</p>
    {description && <p className="max-w-sm text-xs leading-relaxed text-[var(--text-muted)]">{description}</p>}
    {actionLabel && onAction && (
      <button
        type="button"
        onClick={onAction}
        className="sqa-surface mt-1 inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-[var(--accent)] hover:border-[var(--accent)]"
      >
        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{actionLabel}</span>
      </button>
    )}
  </div>
);

export const SqaSkeletonRows: React.FC<{ count?: number }> = ({ count = 3 }) => (
  <div className="space-y-2.5 p-3" aria-busy="true" aria-label="Loading records">
    {Array.from({ length: count }).map((_, idx) => (
      <div
        key={idx}
        className="sqa-subtle h-11 animate-pulse rounded-lg opacity-65"
      />
    ))}
  </div>
);
