import type { MetaHistoryPoint } from "@os-tools/shared";
import { useState } from "react";

import type { TierBaseline } from "../metaTiers";

const METRICS = [
  { key: "winRate", label: "Win rate", color: "#4ade80" },
  { key: "pickRate", label: "Pick rate", color: "#60a5fa" },
  { key: "banRate", label: "Ban rate", color: "#f87171" },
] as const;

type Rates = Record<(typeof METRICS)[number]["key"], number | null>;

function percent(value: number | null) {
  return value === null ? "—" : `${value.toFixed(1)}%`;
}

function rate(numerator: number, denominator: number) {
  return denominator ? (100 * numerator) / denominator : null;
}

function radarPoint(index: number, ratio: number) {
  const angle = -Math.PI / 2 + (index * 2 * Math.PI) / 3;
  return [150 + (Math.cos(angle) * 96 * ratio) / 2, 116 + (Math.sin(angle) * 96 * ratio) / 2] as const;
}

export function MetaRadar({ values, baseline }: { values: Rates; baseline: TierBaseline }) {
  const polygon = (ratio: number) => METRICS.map((_, index) => radarPoint(index, ratio).join(",")).join(" ");
  const points = METRICS.map(({ key }, index) => {
    const average = baseline[key];
    const ratio = average > 0 && values[key] !== null ? Math.min(2, values[key] / average) : 0;
    return radarPoint(index, ratio).join(",");
  }).join(" ");

  return (
    <section className="rounded-xl border border-white/10 bg-tools-carbon p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-bold">Performance vs role average</h3>
        <span className="flex items-center gap-1.5 text-xs text-white/50">
          <span className="w-4 border-t border-dashed border-tools-green-light" /> Role average
        </span>
      </div>
      <svg
        viewBox="0 0 300 240"
        className="mx-auto block max-h-48 w-full"
        role="img"
        aria-label="Win, pick and ban rates compared with role averages; outer boundary is twice the average"
      >
        {[0.5, 1, 1.5, 2].map((ratio) => (
          <polygon
            key={ratio}
            points={polygon(ratio)}
            fill="none"
            stroke={ratio === 1 ? "var(--color-tools-green-light)" : "white"}
            strokeOpacity={ratio === 1 ? 0.9 : 0.12}
            strokeDasharray={ratio === 1 ? "4 3" : undefined}
          />
        ))}
        {METRICS.map(({ key }, index) => {
          const [x, y] = radarPoint(index, 2);
          return <line key={key} x1="150" y1="116" x2={x} y2={y} stroke="white" strokeOpacity="0.15" />;
        })}
        <polygon
          points={points}
          fill="#f59e0b"
          fillOpacity="0.23"
          stroke="#f59e0b"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        {METRICS.map(({ key, label }, index) => {
          const [x, y] = radarPoint(index, 2.45);
          return (
            <text
              key={key}
              x={x}
              y={y + (index === 0 ? 8 : 3)}
              textAnchor="middle"
              className="fill-white/75 text-[10px]"
            >
              {label}
            </text>
          );
        })}
      </svg>
      <div className="grid grid-cols-3 divide-x divide-white/10 text-center tabular-nums">
        {METRICS.map(({ key, label }) => (
          <div key={key} className="px-2">
            <p className="text-xs text-white/50">{label}</p>
            <p className="font-bold text-tools-gold">{percent(values[key])}</p>
            <p className="text-xs text-white/45">Avg {percent(baseline[key])}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function smoothPath(points: [number, number][]) {
  const [first, ...rest] = points;
  if (!first) {
    return "";
  }
  const slopes = rest.map((point, index) => {
    const previous = points[index]!;
    return (point[1] - previous[1]) / (point[0] - previous[0]);
  });
  const tangents = points.map((_, index) => {
    const before = slopes[index - 1];
    const after = slopes[index];
    if (before === undefined || after === undefined) {
      return before ?? after ?? 0;
    }
    if (before * after <= 0) {
      return 0;
    }
    return (2 * before * after) / (before + after);
  });
  let path = `M ${first[0]} ${first[1]}`;
  for (const [index, point] of rest.entries()) {
    const previous = points[index]!;
    const handle = (point[0] - previous[0]) / 5;
    path += ` C ${previous[0] + handle} ${previous[1] + handle * tangents[index]!} ${point[0] - handle} ${point[1] - handle * tangents[index + 1]!} ${point[0]} ${point[1]}`;
  }
  return path;
}

export function MetaHistoryChart({ history, loading = false }: { history: MetaHistoryPoint[]; loading?: boolean }) {
  const [hovered, setHovered] = useState<string | null>(null);
  const width = 600;
  const left = 42;
  const right = 580;
  const top = 16;
  const bottom = 190;
  const first = history[0];
  const last = history[history.length - 1];
  const points = history.map((day) => ({
    ...day,
    winRate: rate(day.wins, day.picks),
    pickRate: rate(day.pickCount, day.matches),
    banRate: rate(day.bans, day.matches),
  }));
  const firstTime = first ? Date.parse(first.day) : 0;
  const lastTime = last ? Date.parse(last.day) : firstTime;
  const x = (day: string) =>
    lastTime > firstTime
      ? left + ((Date.parse(day) - firstTime) / (lastTime - firstTime)) * (right - left)
      : (left + right) / 2;
  const y = (value: number) => bottom - (Math.min(100, value) / 100) * (bottom - top);
  const active = points.find((point) => point.day === hovered);

  return (
    <section className="rounded-xl border border-white/10 bg-tools-carbon p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-bold">Patch history</h3>
        <div className="flex flex-wrap gap-3 text-xs text-white/60">
          {METRICS.map(({ key, label, color }) => (
            <span key={key} className="flex items-center gap-1.5">
              <span className="size-2 rounded-full" style={{ backgroundColor: color }} />
              {label}
            </span>
          ))}
        </div>
      </div>
      <div className="mt-4 grid grid-cols-4 gap-2 rounded-lg border border-white/10 bg-tools-graphite/60 p-3 text-xs tabular-nums">
        <div>
          <p className="text-white/50">Day</p>
          <p className="font-bold">{active?.day ?? last?.day ?? "—"}</p>
        </div>
        {METRICS.map(({ key, label, color }) => (
          <div key={key}>
            <p className="text-white/50">{label}</p>
            <p className="font-bold" style={{ color }}>
              {percent((active ?? points[points.length - 1])?.[key] ?? null)}
            </p>
          </div>
        ))}
      </div>
      {loading ? (
        <div
          className="mt-4 aspect-[600/218] w-full rounded-lg bg-white/5 animate-pulse motion-reduce:animate-none"
          role="status"
          aria-label="Loading patch history"
        />
      ) : first && last ? (
        <svg
          viewBox={`0 0 ${width} 218`}
          className="mt-4 block w-full touch-pan-y"
          onPointerMove={(event) => {
            const matrix = event.currentTarget.getScreenCTM();
            if (!matrix) {
              return;
            }
            const position = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
            const nearest = points.reduce(
              (best, point) =>
                Math.abs(x(point.day) - position.x) < Math.abs(x(best.day) - position.x) ? point : best,
              points[0]!,
            );
            setHovered(nearest.day);
          }}
          onPointerLeave={() => setHovered(null)}
          role="img"
          aria-label="Daily win, pick and ban rate during the current patch"
        >
          {[0, 25, 50, 75, 100].map((value) => (
            <g key={value}>
              <line x1={left} x2={right} y1={y(value)} y2={y(value)} stroke="white" strokeOpacity="0.1" />
              <text x={left - 7} y={y(value) + 3} textAnchor="end" className="fill-white/45 text-[11px]">
                {value}%
              </text>
            </g>
          ))}
          {active && (
            <line
              x1={x(active.day)}
              x2={x(active.day)}
              y1={top}
              y2={bottom}
              stroke="white"
              strokeOpacity="0.4"
              strokeDasharray="4 4"
            />
          )}
          {METRICS.map(({ key, color }) => {
            const segments: [number, number][][] = [[]];
            for (const point of points) {
              const value = point[key];
              if (value === null) {
                segments.push([]);
              } else {
                segments[segments.length - 1]!.push([x(point.day), y(value)]);
              }
            }
            return (
              <g key={key}>
                {segments
                  .filter((segment) => segment.length > 1)
                  .map((segment, index) => (
                    <path
                      key={index}
                      d={smoothPath(segment)}
                      fill="none"
                      stroke={color}
                      strokeWidth="2"
                      strokeLinejoin="round"
                    />
                  ))}
                {points.map(
                  (point) =>
                    point[key] !== null && (
                      <circle
                        key={point.day}
                        cx={x(point.day)}
                        cy={y(point[key])}
                        r={hovered === point.day ? 5 : 3}
                        fill={color}
                        tabIndex={0}
                        onFocus={() => setHovered(point.day)}
                        onBlur={() => setHovered(null)}
                      >
                        <title>
                          {point.day}: {percent(point[key])}
                        </title>
                      </circle>
                    ),
                )}
              </g>
            );
          })}
          <text x={left} y={bottom + 18} className="fill-white/50 text-[11px]">
            {first.day}
          </text>
          {last.day !== first.day && (
            <text x={right} y={bottom + 18} textAnchor="end" className="fill-white/50 text-[11px]">
              {last.day}
            </text>
          )}
        </svg>
      ) : (
        <p className="py-12 text-center text-sm text-white/50">No daily statistics for this selection.</p>
      )}
    </section>
  );
}
