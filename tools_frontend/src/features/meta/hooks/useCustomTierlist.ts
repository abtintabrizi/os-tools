import type { MetaRole } from "@os-tools/shared";
import { useEffect, useState } from "react";

import {
  CUSTOM_TIERLIST_STORAGE_KEY,
  moveTierlistEntry,
  normalizeCustomTierlist,
  resetTierlistRole,
  type TierlistEntryId,
  type TierlistPlacement,
} from "../customTierlist";

function loadTierlist() {
  try {
    const stored = localStorage.getItem(CUSTOM_TIERLIST_STORAGE_KEY);
    return normalizeCustomTierlist(stored ? JSON.parse(stored) : undefined);
  } catch {
    return normalizeCustomTierlist(undefined);
  }
}

export function useCustomTierlist() {
  const [board, setBoard] = useState(loadTierlist);
  const [saved, setSaved] = useState(true);

  useEffect(() => {
    try {
      localStorage.setItem(CUSTOM_TIERLIST_STORAGE_KEY, JSON.stringify(board));
      setSaved(true);
    } catch {
      setSaved(false);
    }
  }, [board]);

  function move(id: TierlistEntryId, target: TierlistPlacement) {
    setBoard((previous) => moveTierlistEntry(previous, id, target));
  }

  function reset(role: MetaRole) {
    setBoard((previous) => resetTierlistRole(previous, role));
  }

  return { board, saved, move, reset };
}
