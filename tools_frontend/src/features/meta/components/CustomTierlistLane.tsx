import { Pencil } from "lucide-react";
import type { DragEvent } from "react";

import {
  type CustomTier,
  getTierlistEntry,
  TIERLIST_DRAG_TYPE,
  TIERLIST_POOL_LABELS,
  type TierlistEntry,
  type TierlistEntryId,
  TierlistEntryKind,
  type TierlistPlacement,
  type TierlistTierId,
} from "../customTierlist";
import { Tier, TIER_STYLES } from "../metaTiers";
import { RoleIcon } from "./MetaBadges";

interface CustomTierlistLaneProps {
  tier: TierlistTierId;
  definition?: CustomTier;
  pool?: TierlistEntryKind;
  onEdit?: (anchor: HTMLButtonElement) => void;
  entries: TierlistEntry[];
  selected: TierlistEntryId | null;
  onSelect: (id: TierlistEntryId, anchor: HTMLButtonElement) => void;
  openEntry: TierlistEntryId | null;
  onMove: (id: TierlistEntryId, placement: TierlistPlacement) => void;
  onDragStart: (id: TierlistEntryId, tier: TierlistTierId) => void;
  onDragEnd: (event: DragEvent<HTMLButtonElement>) => void;
  target: TierlistPlacement | null;
  onTargetChange: (target: TierlistPlacement | null) => void;
}

function setTileDragPreview(event: DragEvent<HTMLButtonElement>, entry: TierlistEntry) {
  const tile = event.currentTarget;
  const portrait = tile.querySelector("img");
  if (!portrait?.complete || !portrait.naturalWidth) {
    return;
  }

  const size = tile.offsetWidth;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) {
    return;
  }

  const crop = Math.min(portrait.naturalWidth, portrait.naturalHeight);
  context.beginPath();
  context.roundRect(0, 0, size, size, 8);
  context.clip();
  const styles = getComputedStyle(tile);
  if (entry.kind === TierlistEntryKind.Striker) {
    context.drawImage(
      portrait,
      (portrait.naturalWidth - crop) / 2,
      (portrait.naturalHeight - crop) / 2,
      crop,
      crop,
      0,
      0,
      size,
      size,
    );
  } else {
    context.fillStyle = styles.getPropertyValue("--color-tools-graphite").trim();
    context.fillRect(0, 0, size, size);
    const scale = (size - 8) / Math.max(portrait.naturalWidth, portrait.naturalHeight);
    const width = portrait.naturalWidth * scale;
    const height = portrait.naturalHeight * scale;
    context.drawImage(portrait, (size - width) / 2, (size - height) / 2, width, height);
  }

  const icon = tile.querySelector("svg");
  if (icon) {
    const badgeSize = 20;
    const badgePosition = size - badgeSize - 2;
    context.fillStyle = styles.getPropertyValue("--color-tools-void").trim();
    context.beginPath();
    context.roundRect(badgePosition, badgePosition, badgeSize, badgeSize, 4);
    context.fill();
    context.save();
    context.translate(badgePosition + 3, badgePosition + 3);
    context.scale(14 / 24, 14 / 24);
    context.strokeStyle = getComputedStyle(icon).color;
    context.lineWidth = 2;
    context.lineCap = "round";
    context.lineJoin = "round";
    for (const path of icon.querySelectorAll("path")) {
      context.stroke(new Path2D(path.getAttribute("d") ?? ""));
    }
    context.restore();
  }

  // Mount over the source tile so Firefox can capture the canvas at its rendered size.
  canvas.className = "pointer-events-none absolute inset-0 size-full";
  tile.appendChild(canvas);
  event.dataTransfer.setDragImage(canvas, size / 2, size / 2);
  window.setTimeout(() => canvas.remove(), 100);
}

export function CustomTierlistLane({
  tier,
  definition,
  pool,
  onEdit,
  entries,
  selected,
  onSelect,
  openEntry,
  onMove,
  onDragStart,
  onDragEnd,
  target,
  onTargetChange,
}: CustomTierlistLaneProps) {
  const label = pool ? TIERLIST_POOL_LABELS[pool] : (definition?.label ?? tier);
  const canPlaceSelected = selected !== null && (!pool || getTierlistEntry(selected)?.kind === pool);

  function allowDrop(event: DragEvent, placement: TierlistPlacement) {
    if (
      !event.dataTransfer.types.includes(TIERLIST_DRAG_TYPE) ||
      (pool && !event.dataTransfer.types.includes(`${TIERLIST_DRAG_TYPE}-${pool}`))
    ) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = "move";
    onTargetChange(placement);
  }

  function drop(event: DragEvent, placement: TierlistPlacement) {
    const entry = getTierlistEntry(event.dataTransfer.getData(TIERLIST_DRAG_TYPE));
    if (!entry || (pool && entry.kind !== pool)) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    onTargetChange(null);
    onMove(entry.id, placement);
  }

  function position(event: DragEvent, anchor: TierlistEntryId): TierlistPlacement {
    const bounds = event.currentTarget.getBoundingClientRect();
    return { tier, anchor, after: event.clientX > bounds.left + bounds.width / 2 };
  }

  return (
    <div
      data-tierlist-tier={tier}
      className={`flex ${pool ? "min-h-28" : "min-h-24"} ${target ? "bg-white/5" : ""}`}
      onDragOver={(event) => allowDrop(event, { tier })}
      onDrop={(event) => drop(event, { tier })}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          onTargetChange(null);
        }
      }}
    >
      <TierlistLaneLabel
        tier={tier}
        label={label}
        definition={definition}
        canPlace={canPlaceSelected}
        onPlace={() => {
          if (selected) {
            onMove(selected, { tier });
          }
        }}
        onEdit={onEdit}
      />
      <div className="grid min-w-0 flex-1 grid-cols-[repeat(auto-fill,minmax(4rem,1fr))] content-center gap-2 p-3 sm:grid-cols-[repeat(auto-fill,minmax(4.5rem,1fr))]">
        {entries.length === 0 && (
          <span className="col-span-full text-sm text-white/30">
            {tier === Tier.Unranked ? "All items ranked" : "Drop items here"}
          </span>
        )}
        {entries.map((entry, index) => (
          <button
            key={entry.id}
            type="button"
            draggable
            aria-pressed={selected === entry.id}
            aria-haspopup="dialog"
            aria-expanded={openEntry === entry.id}
            aria-label={entry.kind === TierlistEntryKind.Striker ? `${entry.name} ${entry.role}` : entry.name}
            title={entry.kind === TierlistEntryKind.Striker ? `${entry.name} · ${entry.role}` : entry.name}
            onClick={(event) => onSelect(entry.id, event.currentTarget)}
            onDragStart={(event) => {
              event.dataTransfer.setData(TIERLIST_DRAG_TYPE, entry.id);
              event.dataTransfer.setData(`${TIERLIST_DRAG_TYPE}-${entry.kind}`, entry.id);
              event.dataTransfer.effectAllowed = "move";
              onDragStart(entry.id, tier);
              setTileDragPreview(event, entry);
            }}
            onDragEnd={onDragEnd}
            onDragOver={(event) => allowDrop(event, position(event, entry.id))}
            onDrop={(event) => drop(event, position(event, entry.id))}
            onKeyDown={(event) => {
              if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") {
                return;
              }
              const after = event.key === "ArrowRight";
              const neighbor = entries[index + (after ? 1 : -1)];
              if (neighbor) {
                event.preventDefault();
                onMove(entry.id, { tier, anchor: neighbor.id, after });
              }
            }}
            className={`relative aspect-square w-full min-w-0 cursor-grab rounded-lg border transition-colors active:cursor-grabbing ${selected === entry.id ? "border-tools-gold ring-2 ring-tools-gold" : "border-white/15 hover:border-white/50"}`}
          >
            <img
              src={entry.icon}
              alt=""
              draggable={false}
              className={`pointer-events-none size-full rounded-md bg-tools-graphite ${entry.kind === TierlistEntryKind.Striker ? "object-cover" : "object-contain p-1"}`}
            />
            {entry.kind === TierlistEntryKind.Striker && (
              <span className="pointer-events-none absolute right-0.5 bottom-0.5 grid size-5 place-items-center rounded bg-tools-void/90">
                <RoleIcon role={entry.role} size={14} />
              </span>
            )}
            {target?.anchor === entry.id && (
              <span
                className={`pointer-events-none absolute inset-y-0 w-0.5 rounded bg-tools-gold ${target.after ? "-right-1.5" : "-left-1.5"}`}
              />
            )}
          </button>
        ))}
      </div>
    </div>
  );
}

function TierlistLaneLabel({
  tier,
  label,
  definition,
  canPlace,
  onPlace,
  onEdit,
}: {
  tier: TierlistTierId;
  label: string;
  definition?: CustomTier;
  canPlace: boolean;
  onPlace: () => void;
  onEdit?: (anchor: HTMLButtonElement) => void;
}) {
  const unranked = tier === Tier.Unranked;
  return (
    <div
      className={`relative flex shrink-0 items-center justify-center border-r border-white/10 ${unranked ? `w-10 sm:w-12 ${TIER_STYLES[Tier.Unranked]}` : "w-24 sm:w-32"}`}
      style={definition ? { backgroundColor: definition.backgroundColor, color: definition.textColor } : undefined}
    >
      <button
        type="button"
        disabled={!canPlace}
        onClick={onPlace}
        aria-label={`Move selected item to ${label}`}
        className={`flex size-full items-center justify-center break-words px-2 font-extrabold enabled:hover:brightness-150 disabled:cursor-default! disabled:opacity-100! ${label.length > 3 || unranked ? "text-xs sm:text-sm" : "text-2xl sm:text-3xl"}`}
      >
        <span className={unranked ? "rotate-180 whitespace-nowrap [writing-mode:vertical-rl]" : "min-w-0"}>
          {label}
        </span>
      </button>
      {onEdit && (
        <button
          type="button"
          onClick={(event) => onEdit(event.currentTarget)}
          aria-label={`Edit tier ${label}`}
          title="Edit tier"
          className="absolute top-1.5 right-1.5 rounded p-1 text-current opacity-55 transition-opacity hover:bg-white/10 hover:opacity-100"
        >
          <Pencil size={13} />
        </button>
      )}
    </div>
  );
}
