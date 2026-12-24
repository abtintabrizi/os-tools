import type { MetaRole } from "@os-tools/shared";
import { Download, RotateCcw } from "lucide-react";
import { useRef, useState } from "react";
import { useLocation } from "react-router-dom";

import { CustomTierlistLane } from "../components/CustomTierlistLane";
import { RoleSelector } from "../components/RoleSelector";
import { ROLES } from "../constants";
import {
  getTierlistEntries,
  RANKED_TIERS,
  TIERLIST_DRAG_TYPE,
  type TierlistEntryId,
  TierlistEntryKind,
  type TierlistPlacement,
} from "../customTierlist";
import { useCustomTierlist } from "../hooks/useCustomTierlist";
import { Tier } from "../metaTiers";
import { exportCustomTierlist } from "../util/exportCustomTierlist";

interface ActiveDropTarget extends TierlistPlacement {
  pool?: TierlistEntryKind;
}

export default function CustomTierlistPage() {
  const location = useLocation();
  const [role, setRole] = useState<MetaRole>(() => ROLES.find((value) => value === location.state?.role) ?? "All");
  const { board, labels, saved, move, reset, rename } = useCustomTierlist();
  const [selected, setSelected] = useState<TierlistEntryId | null>(null);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<ActiveDropTarget | null>(null);
  const dragging = useRef<{ id: TierlistEntryId; tier: Tier } | null>(null);
  const hasRanked = RANKED_TIERS.some((tier) => getTierlistEntries(board, tier, role).length > 0);

  function changeRole(value: MetaRole) {
    setSelected(null);
    setRole(value);
  }

  function place(id: TierlistEntryId, target: TierlistPlacement) {
    dragging.current = null;
    setDropTarget(null);
    move(id, target);
    setSelected(null);
  }

  function startDrag(id: TierlistEntryId, tier: Tier) {
    dragging.current = { id, tier };
    setDropTarget(null);
    setSelected(null);
  }

  function finishDrag() {
    const drag = dragging.current;
    dragging.current = null;
    setDropTarget(null);
    if (drag && drag.tier !== Tier.Unranked) {
      move(drag.id, { tier: Tier.Unranked });
      setSelected(null);
    }
  }

  function updateDropTarget(tier: Tier, pool: TierlistEntryKind | undefined, target: TierlistPlacement | null) {
    setDropTarget((previous) => {
      const sameLane = previous?.tier === tier && previous.pool === pool;
      if (!target) {
        return sameLane ? null : previous;
      }
      if (sameLane && previous.anchor === target.anchor && previous.after === target.after) {
        return previous;
      }
      return { ...target, pool };
    });
  }

  async function download() {
    setExporting(true);
    setError(null);
    try {
      await exportCustomTierlist(board, role, labels);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not export the tierlist.");
    } finally {
      setExporting(false);
    }
  }

  return (
    <div
      className="grid gap-5"
      onDragOver={(event) => {
        if (dragging.current && event.dataTransfer.types.includes(TIERLIST_DRAG_TYPE)) {
          event.preventDefault();
          event.dataTransfer.dropEffect = "move";
          setDropTarget(null);
        }
      }}
      onDrop={(event) => {
        if (dragging.current && event.dataTransfer.types.includes(TIERLIST_DRAG_TYPE)) {
          event.preventDefault();
          finishDrag();
        }
      }}
    >
      <section className="rounded-xl border border-white/10 bg-tools-carbon p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-2xl font-extrabold">Custom tierlist</h2>
            <p className="mt-1 text-sm text-white/55">
              Drag strikers, gear and awakenings into tiers or select an item and click a tier.
            </p>
          </div>
          <p role="status" className="text-xs text-white/50">
            {saved ? "Saved locally" : "Changes could not be saved"}
          </p>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <RoleSelector role={role} setRole={changeRole} />
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!hasRanked}
              onClick={() => {
                reset(role);
                setSelected(null);
              }}
              className="flex h-[46px] items-center gap-2 rounded-lg border border-white/10 px-4 text-sm font-bold transition-colors enabled:hover:bg-white/10 disabled:cursor-default! disabled:opacity-50"
              title="Reset visible rankings"
            >
              <RotateCcw size={16} /> Reset
            </button>
            <button
              type="button"
              disabled={!hasRanked || exporting}
              onClick={download}
              className="flex h-[46px] items-center gap-2 rounded-lg bg-tools-gold px-4 text-sm font-bold text-black transition-colors enabled:hover:brightness-110 disabled:cursor-default! disabled:opacity-50"
            >
              <Download size={16} /> {exporting ? "Exporting…" : "Download PNG"}
            </button>
          </div>
        </div>
        {error && (
          <p role="alert" className="mt-3 text-sm text-tools-red-light">
            {error}
          </p>
        )}
      </section>
      <div className="overflow-hidden rounded-xl border border-white/10 bg-tools-carbon divide-y divide-white/10">
        {RANKED_TIERS.map((tier) => (
          <CustomTierlistLane
            key={tier}
            tier={tier}
            label={labels[tier]}
            onRename={(label) => rename(tier, label)}
            entries={getTierlistEntries(board, tier, role)}
            selected={selected}
            onSelect={(id) => setSelected((previous) => (previous === id ? null : id))}
            onMove={place}
            onDragStart={startDrag}
            onDragEnd={finishDrag}
            target={dropTarget?.tier === tier ? dropTarget : null}
            onTargetChange={(target) => updateDropTarget(tier, undefined, target)}
          />
        ))}
      </div>
      <h3 className="text-lg font-bold">Unranked</h3>
      {Object.values(TierlistEntryKind).map((pool) => (
        <div key={pool} className="overflow-hidden rounded-xl border border-white/10 bg-tools-carbon">
          <CustomTierlistLane
            tier={Tier.Unranked}
            pool={pool}
            entries={getTierlistEntries(board, Tier.Unranked, role, pool)}
            selected={selected}
            onSelect={(id) => setSelected((previous) => (previous === id ? null : id))}
            onMove={place}
            onDragStart={startDrag}
            onDragEnd={finishDrag}
            target={dropTarget?.tier === Tier.Unranked && dropTarget.pool === pool ? dropTarget : null}
            onTargetChange={(target) => updateDropTarget(Tier.Unranked, pool, target)}
          />
        </div>
      ))}
    </div>
  );
}
