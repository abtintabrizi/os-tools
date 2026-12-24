import { type MetaRole, Striker, STRIKER_POOL } from "@os-tools/shared";

import { PLAYING_ROLES, type PlayingRole } from "./constants";
import { Tier } from "./metaTiers";

export type TierlistEntryId = `${PlayingRole}:${Striker}`;
export interface TierlistEntry {
  id: TierlistEntryId;
  character: Striker;
  role: PlayingRole;
}

export type CustomTierlist = Record<Tier, TierlistEntryId[]>;

export interface TierlistPlacement {
  tier: Tier;
  anchor?: TierlistEntryId;
  after?: boolean;
}

export const CUSTOM_TIERLIST_STORAGE_KEY = "os-tools:custom-tierlist:v1";
export const TIERLIST_DRAG_TYPE = "application/x-os-tools-tierlist-striker";
export const RANKED_TIERS = Object.values(Tier).filter((tier) => tier !== Tier.Unranked);

const entries: TierlistEntry[] = STRIKER_POOL.flatMap((character) =>
  PLAYING_ROLES.map((role) => ({ id: `${role}:${character}`, character, role })),
);
const entriesById = new Map<string, TierlistEntry>(entries.map((entry) => [entry.id, entry]));

export function getTierlistEntry(id: string) {
  return entriesById.get(id);
}

export function matchesTierlistRole(entry: TierlistEntry, role: MetaRole) {
  return role === "All" || entry.role === role;
}

export function getTierlistEntries(board: CustomTierlist, tier: Tier, role: MetaRole) {
  return board[tier].flatMap((id) => {
    const entry = getTierlistEntry(id);
    return entry && matchesTierlistRole(entry, role) ? [entry] : [];
  });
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
