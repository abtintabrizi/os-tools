import type { MetaRole } from "@os-tools/shared";
import { Download, Plus, RotateCcw } from "lucide-react";
import { type DragEvent, useCallback, useRef, useState } from "react";
import { useLocation } from "react-router-dom";

import { CustomTierlistLane } from "../components/CustomTierlistLane";
import { RoleSelector } from "../components/RoleSelector";
import { TierlistQuickPlacement, TierlistTierEditor } from "../components/TierlistPopover";
import { ROLES } from "../constants";
import {
  DEFAULT_CUSTOM_TIERS,
  getTierlistEntries,
  getTierlistEntry,
  type RankedTierId,
  TIERLIST_DRAG_TYPE,
  type TierlistEntryId,
  TierlistEntryKind,
  type TierlistPlacement,
  type TierlistTierId,
} from "../customTierlist";
import { useCustomTierlist } from "../hooks/useCustomTierlist";
import { Tier } from "../metaTiers";
import { exportCustomTierlist } from "../util/exportCustomTierlist";

interface ActiveDropTarget extends TierlistPlacement {
  pool?: TierlistEntryKind;
}

type ActiveMenu = { anchor: HTMLButtonElement } & (
  { kind: "place"; id: TierlistEntryId; tier: TierlistTierId } | { kind: "edit"; tier: RankedTierId }
);

export default function CustomTierlistPage() {
  const location = useLocation();
  const [role, setRole] = useState<MetaRole>(() => ROLES.find((value) => value === location.state?.role) ?? "All");
  const { board, tiers, saved, move, reset, updateTier, addTier, removeTier } = useCustomTierlist();
  const [selected, setSelected] = useState<TierlistEntryId | null>(null);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<ActiveDropTarget | null>(null);
  const [menu, setMenu] = useState<ActiveMenu | null>(null);
  const dragging = useRef<{ id: TierlistEntryId; tier: TierlistTierId } | null>(null);
  const hasRanked = tiers.some((tier) => getTierlistEntries(board, tier.id, role).length > 0);
  const canReset =
    tiers.some((tier) => (board[tier.id]?.length ?? 0) > 0) ||
    tiers.length !== DEFAULT_CUSTOM_TIERS.length ||
    tiers.some((tier, index) => {
      const defaultTier = DEFAULT_CUSTOM_TIERS[index];
      return (
        tier.id !== defaultTier.id ||
        tier.label !== defaultTier.label ||
        tier.backgroundColor !== defaultTier.backgroundColor ||
        tier.textColor !== defaultTier.textColor
      );
    });
  const menuEntry = menu?.kind === "place" ? getTierlistEntry(menu.id) : undefined;
  const editedTier = menu?.kind === "edit" ? tiers.find((tier) => tier.id === menu.tier) : undefined;
  const openEntry = menu?.kind === "place" ? menu.id : null;
  const dismissMenu = useCallback(() => setMenu(null), []);

  function changeRole(value: MetaRole) {
    setSelected(null);
    setMenu(null);
    setRole(value);
  }

  function place(id: TierlistEntryId, target: TierlistPlacement) {
    dragging.current = null;
    setDropTarget(null);
    setMenu(null);
    move(id, target);
    setSelected(null);
  }

  function selectEntry(id: TierlistEntryId, tier: TierlistTierId, anchor: HTMLButtonElement) {
    if (menu?.kind === "place" && menu.id === id) {
      setSelected(null);
      setMenu(null);
      return;
    }
    setSelected(id);
    setMenu({ kind: "place", id, tier, anchor });
  }

  function editTier(tier: RankedTierId, anchor: HTMLButtonElement) {
    setSelected(null);
    setMenu((previous) =>
      previous?.kind === "edit" && previous.tier === tier ? null : { kind: "edit", tier, anchor },
    );
  }

  function startDrag(id: TierlistEntryId, tier: TierlistTierId) {
    dragging.current = { id, tier };
    setDropTarget(null);
    setMenu(null);
    setSelected(null);
  }

  function finishDrag(event: DragEvent) {
    const drag = dragging.current;
    dragging.current = null;
    setDropTarget(null);
    if (!drag) {
      return;
    }

    // A native drag may end without delivering a drop event to a lane.
    const hit = document.elementFromPoint(event.clientX, event.clientY)?.closest("[data-tierlist-tier]");
    const tier = tiers.find((tier) => tier.id === hit?.getAttribute("data-tierlist-tier"));
    if (tier && tier.id !== drag.tier) {
      move(drag.id, { tier: tier.id });
    } else if (!tier && drag.tier !== Tier.Unranked) {
      move(drag.id, { tier: Tier.Unranked });
    }
    setSelected(null);
  }

  function updateDropTarget(
    tier: TierlistTierId,
    pool: TierlistEntryKind | undefined,
    target: TierlistPlacement | null,
  ) {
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
      await exportCustomTierlist(board, role, tiers);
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
          finishDrag(event);
        }
      }}
    >
      <section className="rounded-xl border border-white/10 bg-tools-carbon p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-2xl font-extrabold">Custom Tier List</h2>
            <p className="mt-1 text-sm text-white/55">
              Drag strikers, gear and awakenings into tiers or click an item to move it.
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
              disabled={!canReset}
              onClick={() => {
                reset();
                setSelected(null);
                setMenu(null);
              }}
              className="flex h-[46px] items-center gap-2 rounded-lg border border-white/10 px-4 text-sm font-bold transition-colors enabled:hover:bg-white/10 disabled:cursor-default! disabled:opacity-50"
              title="Restore default tiers and clear all rankings"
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
        {tiers.map((tier) => (
          <CustomTierlistLane
            key={tier.id}
            tier={tier.id}
            definition={tier}
            onEdit={(anchor) => editTier(tier.id, anchor)}
            entries={getTierlistEntries(board, tier.id, role)}
            selected={selected}
            openEntry={openEntry}
            onSelect={(id, anchor) => selectEntry(id, tier.id, anchor)}
            onMove={place}
            onDragStart={startDrag}
            onDragEnd={finishDrag}
            target={dropTarget?.tier === tier.id ? dropTarget : null}
            onTargetChange={(target) => updateDropTarget(tier.id, undefined, target)}
          />
        ))}
        <button
          type="button"
          onClick={() => {
            addTier();
            setMenu(null);
          }}
          className="flex w-full items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-white/55 transition-colors hover:bg-white/5 hover:text-white"
        >
          <Plus size={16} /> Add tier
        </button>
      </div>
      <h3 className="text-lg font-bold">Unranked</h3>
      {Object.values(TierlistEntryKind).map((pool) => (
        <div key={pool} className="overflow-hidden rounded-xl border border-white/10 bg-tools-carbon">
          <CustomTierlistLane
            tier={Tier.Unranked}
            pool={pool}
            entries={getTierlistEntries(board, Tier.Unranked, role, pool)}
            selected={selected}
            openEntry={openEntry}
            onSelect={(id, anchor) => selectEntry(id, Tier.Unranked, anchor)}
            onMove={place}
            onDragStart={startDrag}
            onDragEnd={finishDrag}
            target={dropTarget?.tier === Tier.Unranked && dropTarget.pool === pool ? dropTarget : null}
            onTargetChange={(target) => updateDropTarget(Tier.Unranked, pool, target)}
          />
        </div>
      ))}
      {menu?.kind === "place" && menuEntry && (
        <TierlistQuickPlacement
          key={menu.id}
          anchor={menu.anchor}
          title={`Move ${menuEntry.name}`}
          tiers={tiers}
          currentTier={menu.tier}
          onPlace={(tier) => place(menu.id, { tier })}
          onClose={dismissMenu}
        />
      )}
      {menu?.kind === "edit" && editedTier && (
        <TierlistTierEditor
          key={editedTier.id}
          anchor={menu.anchor}
          tier={editedTier}
          onSave={(tier) => {
            updateTier(tier);
            dismissMenu();
          }}
          onAddBelow={() => {
            addTier(editedTier.id);
            dismissMenu();
          }}
          onRemove={() => {
            removeTier(editedTier.id);
            dismissMenu();
            setSelected(null);
          }}
          onClose={dismissMenu}
        />
      )}
    </div>
  );
}
