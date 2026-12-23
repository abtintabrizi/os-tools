import type { MetaCharacterStats } from "@os-tools/shared";

import type { PlayingRole } from "./constants";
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
};
