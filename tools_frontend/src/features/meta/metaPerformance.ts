import type { MetaCharacterStats, MetaPerformanceTotals } from "@os-tools/shared";

import type { TierBaseline } from "./metaTiers";

export interface RadarRange {
  min: number;
  max: number;
}

type RateSample = Record<keyof TierBaseline, number | null>;
type RadarSample = MetaCharacterStats & RateSample;
export interface RadarRanges {
  winRate: RadarRange;
  mvps: RadarRange;
}

function range(values: (number | null)[]): RadarRange {
  const observed = values.filter((value) => value !== null);
  return observed.length ? { min: Math.min(...observed), max: Math.max(...observed) } : { min: 0, max: 0 };
}

export function radarRanges(samples: RadarSample[]): RadarRanges {
  return {
    winRate: range(samples.map(({ winRate }) => winRate)),
    mvps: range(samples.map(({ performance }) => (performance?.picks ? performance.mvps / performance.picks : null))),
  };
}

export function radarRadius(value: number | null, average: number, bounds?: RadarRange): number {
  if (!bounds) {
    return average > 0 && value !== null ? Math.min(2, value / average) : 0;
  }

  const { min, max } = bounds;
  const innerRadius = 0.3;
  const averageRadius = 1;
  const outerRadius = 2;
  const rangeWeight = 0.75;

  if (value === null) {
    return innerRadius;
  }

  const delta = value - average;
  if (delta === 0) {
    return averageRadius;
  }

  // Scale either side independently so the role average stays on the reference ring.
  const spread = delta > 0 ? max - average : average - min;
  const limit = delta > 0 ? outerRadius : innerRadius;
  const rangeFraction = spread > 0 ? Math.min(1, Math.abs(delta) / spread) : 0;
  const rangeRadius = averageRadius + (limit - averageRadius) * rangeFraction;
  const ratioRadius = average > 0 ? Math.max(innerRadius, Math.min(outerRadius, value / average)) : rangeRadius;

  return rangeWeight * rangeRadius + (1 - rangeWeight) * ratioRadius;
}

export function rolePerformance(samples: MetaCharacterStats[]): MetaPerformanceTotals {
  const totals = { picks: 0, goals: 0, assists: 0, saves: 0, kos: 0, mvps: 0 };
  for (const { performance } of samples) {
    if (performance) {
      totals.picks += performance.picks;
      totals.goals += performance.goals;
      totals.assists += performance.assists;
      totals.saves += performance.saves;
      totals.kos += performance.kos;
      totals.mvps += performance.mvps;
    }
  }
  return totals;
}
