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

export type RankedTierId = Exclude<Tier, Tier.Unranked> | `custom:${string}`;
export type TierlistTierId = RankedTierId | Tier.Unranked;
export type CustomTierlist = Partial<Record<RankedTierId, TierlistEntryId[]>> &
  Record<Tier.Unranked, TierlistEntryId[]>;

export interface CustomTier {
  id: RankedTierId;
  label: string;
  backgroundColor: string;
  textColor: string;
}

export interface CustomTierlistState {
  board: CustomTierlist;
  tiers: CustomTier[];
}

export interface TierlistPlacement {
  tier: TierlistTierId;
  anchor?: TierlistEntryId;
  after?: boolean;
}

export const CUSTOM_TIERLIST_STORAGE_KEY = "os-tools:custom-tierlist:v1";
export const TIERLIST_DRAG_TYPE = "application/x-os-tools-tierlist-entry";
export const MAX_TIER_LABEL_LENGTH = 24;
export const DEFAULT_CUSTOM_TIERS: readonly CustomTier[] = [
  { id: Tier.SPlus, label: Tier.SPlus, backgroundColor: "#292316", textColor: "#f59e0b" },
  { id: Tier.S, label: Tier.S, backgroundColor: "#292316", textColor: "#f59e0b" },
  { id: Tier.A, label: Tier.A, backgroundColor: "#13271b", textColor: "#4ade80" },
  { id: Tier.B, label: Tier.B, backgroundColor: "#152033", textColor: "#3b82f6" },
  { id: Tier.C, label: Tier.C, backgroundColor: "#1d1d24", textColor: "#c8c8ce" },
  { id: Tier.D, label: Tier.D, backgroundColor: "#27151a", textColor: "#f87171" },
  { id: Tier.F, label: Tier.F, backgroundColor: "#27151a", textColor: "#f87171" },
];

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

export function getTierlistEntries(
  board: CustomTierlist,
  tier: TierlistTierId,
  role: MetaRole,
  kind?: TierlistEntryKind,
) {
  const visible = (board[tier] ?? []).flatMap((id) => {
    const entry = getTierlistEntry(id);
    return entry && matchesTierlistRole(entry, role) && (kind === undefined || entry.kind === kind) ? [entry] : [];
  });
  if (tier === Tier.Unranked && kind === TierlistEntryKind.Gear) {
    return visible.sort((left, right) => gearOrder.indexOf(left.name as Gear) - gearOrder.indexOf(right.name as Gear));
  }
  return visible;
}

function isRankedTierId(value: unknown): value is RankedTierId {
  return (
    typeof value === "string" &&
    (DEFAULT_CUSTOM_TIERS.some((tier) => tier.id === value) || /^custom:[a-z0-9-]+$/u.test(value))
  );
}

function validColor(value: unknown, fallback: string) {
  return typeof value === "string" && /^#[0-9a-f]{6}$/iu.test(value) ? value : fallback;
}

function validLabel(value: unknown, fallback: string) {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, MAX_TIER_LABEL_LENGTH) : fallback;
}

export function createCustomTier(): CustomTier {
  return { id: `custom:${crypto.randomUUID()}`, label: "New tier", backgroundColor: "#1d1d24", textColor: "#ffffff" };
}

function normalizeCustomTiers(value: unknown): CustomTier[] {
  const stored = value && typeof value === "object" ? Reflect.get(value, "tiers") : undefined;
  if (Array.isArray(stored)) {
    const seen = new Set<RankedTierId>();
    return stored.flatMap((item: unknown) => {
      if (!item || typeof item !== "object") {
        return [];
      }
      const id: unknown = Reflect.get(item, "id");
      if (!isRankedTierId(id) || seen.has(id)) {
        return [];
      }
      seen.add(id);
      const fallback = DEFAULT_CUSTOM_TIERS.find((tier) => tier.id === id);
      return [
        {
          id,
          label: validLabel(Reflect.get(item, "label"), fallback?.label ?? "New tier"),
          backgroundColor: validColor(Reflect.get(item, "backgroundColor"), fallback?.backgroundColor ?? "#1d1d24"),
          textColor: validColor(Reflect.get(item, "textColor"), fallback?.textColor ?? "#ffffff"),
        },
      ];
    });
  }

  const labels: unknown = value && typeof value === "object" ? Reflect.get(value, "labels") : undefined;
  return DEFAULT_CUSTOM_TIERS.map((tier) => ({
    ...tier,
    label: validLabel(labels && typeof labels === "object" ? Reflect.get(labels, tier.id) : undefined, tier.label),
  }));
}

export function normalizeCustomTierlist(value: unknown): CustomTierlistState {
  const tiers = normalizeCustomTiers(value);
  const board: CustomTierlist = { [Tier.Unranked]: [] };
  const seen = new Set<TierlistEntryId>();
  for (const tier of [...tiers.map((tier) => tier.id), Tier.Unranked]) {
    const ids: TierlistEntryId[] = [];
    const stored: unknown = value && typeof value === "object" ? Reflect.get(value, tier) : undefined;
    if (Array.isArray(stored)) {
      for (const id of stored) {
        const entry = typeof id === "string" ? getTierlistEntry(id) : undefined;
        if (entry && !seen.has(entry.id)) {
          seen.add(entry.id);
          ids.push(entry.id);
        }
      }
    }
    board[tier] = ids;
  }

  for (const entry of entries) {
    if (!seen.has(entry.id)) {
      board[Tier.Unranked].push(entry.id);
    }
  }

  return { board, tiers };
}

export function moveTierlistEntry(
  board: CustomTierlist,
  id: TierlistEntryId,
  target: TierlistPlacement,
): CustomTierlist {
  const source = Object.entries(board).find(([, ids]) => ids?.includes(id));
  const targetIds = board[target.tier];
  if (!source || !targetIds || target.anchor === id) {
    return board;
  }

  const [sourceTier, sourceIds] = source;
  const sourceEntries = (sourceIds ?? []).filter((entry) => entry !== id);
  const targetEntries = sourceTier === target.tier ? sourceEntries : [...targetIds];
  const anchorIndex = target.anchor ? targetEntries.indexOf(target.anchor) : -1;
  const index = anchorIndex === -1 ? targetEntries.length : anchorIndex + (target.after ? 1 : 0);
  targetEntries.splice(index, 0, id);

  return { ...board, [sourceTier]: sourceEntries, [target.tier]: targetEntries };
}

export function resetTierlistRole(board: CustomTierlist, role: MetaRole): CustomTierlist {
  const resetIds = new Set(entries.filter((entry) => matchesTierlistRole(entry, role)).map((entry) => entry.id));
  const result = Object.fromEntries(
    Object.entries(board).map(([tier, ids]) => [tier, (ids ?? []).filter((id) => !resetIds.has(id))]),
  ) as CustomTierlist;
  result[Tier.Unranked].push(...resetIds);

  return result;
}

export function removeCustomTier(state: CustomTierlistState, id: RankedTierId): CustomTierlistState {
  const board: CustomTierlist = {
    ...state.board,
    [Tier.Unranked]: [...state.board[Tier.Unranked], ...(state.board[id] ?? [])],
  };
  delete board[id];
  return { board, tiers: state.tiers.filter((tier) => tier.id !== id) };
}
