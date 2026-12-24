import type { MetaRole } from "@os-tools/shared";
import { useEffect, useState } from "react";

import {
  CUSTOM_TIERLIST_STORAGE_KEY,
  type CustomTierlist,
  MAX_TIER_LABEL_LENGTH,
  moveTierlistEntry,
  normalizeCustomTierlist,
  normalizeTierlistLabels,
  resetTierlistRole,
  type TierlistEntryId,
  type TierlistLabels,
  type TierlistPlacement,
} from "../customTierlist";
import { Tier } from "../metaTiers";

function loadTierlist(): { board: CustomTierlist; labels: TierlistLabels } {
  try {
    const stored = localStorage.getItem(CUSTOM_TIERLIST_STORAGE_KEY);
    const value: unknown = stored ? JSON.parse(stored) : undefined;
    return { board: normalizeCustomTierlist(value), labels: normalizeTierlistLabels(value) };
  } catch {
    return { board: normalizeCustomTierlist(undefined), labels: {} };
  }
}

export function useCustomTierlist() {
  const [{ board, labels }, setTierlist] = useState(loadTierlist);
  const [saved, setSaved] = useState(true);

  useEffect(() => {
    try {
      localStorage.setItem(CUSTOM_TIERLIST_STORAGE_KEY, JSON.stringify({ ...board, labels }));
      setSaved(true);
    } catch {
      setSaved(false);
    }
  }, [board, labels]);

  function move(id: TierlistEntryId, target: TierlistPlacement) {
    setTierlist((previous) => ({ ...previous, board: moveTierlistEntry(previous.board, id, target) }));
  }

  function reset(role: MetaRole) {
    setTierlist((previous) => ({ ...previous, board: resetTierlistRole(previous.board, role) }));
  }

  function rename(tier: Tier, label: string) {
    setTierlist((previous) => ({
      ...previous,
      labels: { ...previous.labels, [tier]: label.trim().slice(0, MAX_TIER_LABEL_LENGTH) || tier },
    }));
  }

  return { board, labels, saved, move, reset, rename };
}
