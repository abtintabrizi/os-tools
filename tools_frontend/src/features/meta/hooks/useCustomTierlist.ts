import type { MetaRole } from "@os-tools/shared";
import { useEffect, useState } from "react";

import {
  createCustomTier,
  CUSTOM_TIERLIST_STORAGE_KEY,
  type CustomTier,
  moveTierlistEntry,
  normalizeCustomTierlist,
  type RankedTierId,
  removeCustomTier,
  resetTierlistRole,
  type TierlistEntryId,
  type TierlistPlacement,
} from "../customTierlist";

function loadTierlist() {
  try {
    const stored = localStorage.getItem(CUSTOM_TIERLIST_STORAGE_KEY);
    const value: unknown = stored ? JSON.parse(stored) : undefined;
    return normalizeCustomTierlist(value);
  } catch {
    return normalizeCustomTierlist(undefined);
  }
}

export function useCustomTierlist() {
  const [{ board, tiers }, setTierlist] = useState(loadTierlist);
  const [saved, setSaved] = useState(true);

  useEffect(() => {
    try {
      localStorage.setItem(CUSTOM_TIERLIST_STORAGE_KEY, JSON.stringify({ ...board, tiers }));
      setSaved(true);
    } catch {
      setSaved(false);
    }
  }, [board, tiers]);

  function move(id: TierlistEntryId, target: TierlistPlacement) {
    setTierlist((previous) => ({ ...previous, board: moveTierlistEntry(previous.board, id, target) }));
  }

  function reset(role: MetaRole) {
    setTierlist((previous) => ({ ...previous, board: resetTierlistRole(previous.board, role) }));
  }

  function updateTier(value: CustomTier) {
    setTierlist((previous) => ({
      ...previous,
      tiers: previous.tiers.map((tier) => (tier.id === value.id ? value : tier)),
    }));
  }

  function addTier(after?: RankedTierId) {
    const tier = createCustomTier();
    setTierlist((previous) => {
      const index =
        after === undefined ? previous.tiers.length : previous.tiers.findIndex((item) => item.id === after) + 1;
      const next = [...previous.tiers];
      next.splice(index, 0, tier);
      return { tiers: next, board: { ...previous.board, [tier.id]: [] } };
    });
  }

  function removeTier(id: RankedTierId) {
    setTierlist((previous) => removeCustomTier(previous, id));
  }

  return { board, tiers, saved, move, reset, updateTier, addTier, removeTier };
}
