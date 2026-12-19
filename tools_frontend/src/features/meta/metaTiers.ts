export interface TierSample {
  picks: number;
  wins: number;
  pickRate: number | null;
  banRate?: number | null;
}

export interface TierBaseline {
  winRate: number;
  pickRate: number;
  banRate: number;
}

export function tierBaseline(samples: TierSample[]): TierBaseline {
  const totals = samples.reduce<{ picks: number; wins: number; pickRate: number; banRate: number }>(
    (sum, sample) => ({
      picks: sum.picks + sample.picks,
      wins: sum.wins + sample.wins,
      pickRate: sum.pickRate + (sample.pickRate ?? 0),
      banRate: sum.banRate + (sample.banRate ?? 0),
    }),
    { picks: 0, wins: 0, pickRate: 0, banRate: 0 },
  );

  return {
    winRate: totals.picks ? (totals.wins / totals.picks) * 100 : 50,
    pickRate: totals.pickRate / Math.max(1, samples.length),
    banRate: totals.banRate / Math.max(1, samples.length),
  };
}

function popularityScore(rate: number | null | undefined, average: number, weight: number) {
  if (rate === null || rate === undefined || average <= 0) {
    return 0;
  }
  // A bounded log ratio rewards above-average presence without dominating performance.
  return weight * Math.max(-2, Math.min(2, Math.log2(Math.max(0.25, rate / average))));
}

export function tierScore(sample: TierSample, baseline: TierBaseline, kind: "striker" | "item"): number | null {
  if (!sample.picks) {
    return null;
  }

  const priorWeight = kind === "striker" ? 100 : 35;
  const adjustedWinRate = (100 * sample.wins + priorWeight * baseline.winRate) / (sample.picks + priorWeight);

  return (
    adjustedWinRate -
    baseline.winRate +
    popularityScore(sample.pickRate, baseline.pickRate, kind === "striker" ? 1.1 : 0.9) +
    (kind === "striker" ? popularityScore(sample.banRate, baseline.banRate, 0.5) : 0)
  );
}

export function tierLabel(score: number | null) {
  if (score === null) {
    return "—";
  }
  if (score >= 6) {
    return "S+";
  }
  if (score >= 4) {
    return "S";
  }
  if (score >= 2) {
    return "A";
  }
  if (score >= 0) {
    return "B";
  }
  if (score >= -2) {
    return "C";
  }
  if (score >= -4) {
    return "D";
  }
  return "F";
}
