import type { MetaCharacterStats, MetaPerformanceTotals } from "@os-tools/shared";

import type { PlayingRole } from "./constants";
import type { RadarRanges } from "./metaPerformance";
import type { TierBaseline } from "./metaTiers";

export type SortKey = "character" | "tier" | "winRate" | "pickRate" | "banRate" | "presence" | "picks";
export type ItemSortKey = "item" | "tier" | "winRate" | "pickRate" | "picks";
export type SortState<Key extends string> = { key: Key; descending: boolean };
export type SelectedStriker = { character: string; role: PlayingRole };
export type MetaRow = MetaCharacterStats & {
  role: PlayingRole;
  presence: number | null;
  winRate: number | null;
  pickRate: number | null;
  banRate: number | null;
  tier: number | null;
  baseline: TierBaseline;
  performanceBaseline: MetaPerformanceTotals;
  radarRanges: RadarRanges;
};

export interface MetaStrikerView {
  sorted: MetaRow[];
  selectedRow?: MetaRow;
  sort: SortState<SortKey>;
  toggleSort: (key: SortKey) => void;
  openStriker: (row: MetaRow) => void;
  loading: boolean;
  error: boolean;
  refresh: () => void;
  search: string;
  setSearch: (search: string) => void;
  hideLowSamples: boolean;
  setHideLowSamples: (hide: boolean) => void;
  hiddenCount: number;
}
