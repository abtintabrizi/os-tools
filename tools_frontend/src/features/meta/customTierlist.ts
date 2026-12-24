import { Awakening, type Gear, type MetaRole, type Striker, STRIKER_POOL } from "@os-tools/shared";

import { AWAKENING_ICONS, STRIKER_METADATA } from "../common/constants/constants";
import { GEAR_BY_ROLE, GEAR_ICONS, PLAYING_ROLES, type PlayingRole } from "./constants";
import { Tier } from "./metaTiers";

export enum TierlistEntryKind {
  Striker = "striker",
  Gear = "gear",
  Awakening = "awakening",
}

export type TierlistEntryId =
  `${PlayingRole}:${Striker}` | `${TierlistEntryKind.Gear}:${Gear}` | `${TierlistEntryKind.Awakening}:${Awakening}`;

export type TierlistEntry = { id: TierlistEntryId; icon: string } & (
  | { kind: TierlistEntryKind.Striker; name: Striker; role: PlayingRole }
  | { kind: TierlistEntryKind.Gear; name: Gear }
  | { kind: TierlistEntryKind.Awakening; name: Awakening }
);

export type CustomTierlist = Record<Tier, TierlistEntryId[]>;
export type TierlistLabels = Partial<Record<Tier, string>>;

export interface TierlistPlacement {
  tier: Tier;
  anchor?: TierlistEntryId;
  after?: boolean;
}

export const CUSTOM_TIERLIST_STORAGE_KEY = "os-tools:custom-tierlist:v1";
export const TIERLIST_DRAG_TYPE = "application/x-os-tools-tierlist-entry";
export const MAX_TIER_LABEL_LENGTH = 24;
export const RANKED_TIERS = Object.values(Tier).filter((tier) => tier !== Tier.Unranked);

export const TIERLIST_POOL_LABELS: Record<TierlistEntryKind, string> = {
  [TierlistEntryKind.Striker]: "Strikers",
  [TierlistEntryKind.Gear]: "Gear",
  [TierlistEntryKind.Awakening]: "Awakenings",
};

const gearOrder = PLAYING_ROLES.flatMap((role) => GEAR_BY_ROLE[role]);

const entries: TierlistEntry[] = [
  ...STRIKER_POOL.flatMap((name) =>
    PLAYING_ROLES.map((role): TierlistEntry => ({
      id: `${role}:${name}`,
      kind: TierlistEntryKind.Striker,
      name,
      role,
      icon: STRIKER_METADATA[name].icon,
    })),
  ),
  ...gearOrder.map((name): TierlistEntry => ({
    id: `${TierlistEntryKind.Gear}:${name}`,
    kind: TierlistEntryKind.Gear,
    name,
    icon: GEAR_ICONS[name],
  })),
  ...Object.values(Awakening).map((name): TierlistEntry => ({
    id: `${TierlistEntryKind.Awakening}:${name}`,
    kind: TierlistEntryKind.Awakening,
    name,
    icon: AWAKENING_ICONS[name],
  })),
];
const entriesById = new Map<string, TierlistEntry>(entries.map((entry) => [entry.id, entry]));

export function getTierlistEntry(id: string) {
  return entriesById.get(id);
}

export function matchesTierlistRole(entry: TierlistEntry, role: MetaRole) {
  return entry.kind !== TierlistEntryKind.Striker || role === "All" || entry.role === role;
}

export function getTierlistEntries(board: CustomTierlist, tier: Tier, role: MetaRole, kind?: TierlistEntryKind) {
  const visible = board[tier].flatMap((id) => {
    const entry = getTierlistEntry(id);
    return entry && matchesTierlistRole(entry, role) && (kind === undefined || entry.kind === kind) ? [entry] : [];
  });
  if (tier === Tier.Unranked && kind === TierlistEntryKind.Gear) {
    return visible.sort((left, right) => gearOrder.indexOf(left.name as Gear) - gearOrder.indexOf(right.name as Gear));
  }
  return visible;
}

export function normalizeTierlistLabels(value: unknown): TierlistLabels {
  const labels: TierlistLabels = {};
  if (value && typeof value === "object") {
    const stored: unknown = Reflect.get(value, "labels");
    if (stored && typeof stored === "object") {
      for (const tier of RANKED_TIERS) {
        const label: unknown = Reflect.get(stored, tier);
        if (typeof label === "string" && label.trim()) {
          labels[tier] = label.trim().slice(0, MAX_TIER_LABEL_LENGTH);
        }
      }
    }
  }
  return labels;
}

export function normalizeCustomTierlist(value: unknown): CustomTierlist {
  const board: CustomTierlist = {
    [Tier.SPlus]: [],
    [Tier.S]: [],
    [Tier.A]: [],
    [Tier.B]: [],
    [Tier.C]: [],
    [Tier.D]: [],
    [Tier.F]: [],
    [Tier.Unranked]: [],
  };
  const seen = new Set<TierlistEntryId>();

  if (value && typeof value === "object") {
    for (const tier of Object.values(Tier)) {
      const stored: unknown = Reflect.get(value, tier);
      if (!Array.isArray(stored)) {
        continue;
      }

      for (const id of stored) {
        const entry = typeof id === "string" ? getTierlistEntry(id) : undefined;
        if (entry && !seen.has(entry.id)) {
          seen.add(entry.id);
          board[tier].push(entry.id);
        }
      }
    }
  }

  for (const entry of entries) {
    if (!seen.has(entry.id)) {
      board[Tier.Unranked].push(entry.id);
    }
  }

  return board;
}

export function moveTierlistEntry(
  board: CustomTierlist,
  id: TierlistEntryId,
  target: TierlistPlacement,
): CustomTierlist {
  const source = Object.values(Tier).find((tier) => board[tier].includes(id));
  if (source === undefined || target.anchor === id) {
    return board;
  }

  const sourceEntries = board[source].filter((entry) => entry !== id);
  const targetEntries = source === target.tier ? sourceEntries : [...board[target.tier]];
  const anchorIndex = target.anchor ? targetEntries.indexOf(target.anchor) : -1;
  const index = anchorIndex === -1 ? targetEntries.length : anchorIndex + (target.after ? 1 : 0);
  targetEntries.splice(index, 0, id);

  return { ...board, [source]: sourceEntries, [target.tier]: targetEntries };
}

export function resetTierlistRole(board: CustomTierlist, role: MetaRole): CustomTierlist {
  const resetIds = new Set(entries.filter((entry) => matchesTierlistRole(entry, role)).map((entry) => entry.id));
  const result = { ...board };

  for (const tier of Object.values(Tier)) {
    result[tier] = board[tier].filter((id) => !resetIds.has(id));
  }
  result[Tier.Unranked].push(...resetIds);

  return result;
}
