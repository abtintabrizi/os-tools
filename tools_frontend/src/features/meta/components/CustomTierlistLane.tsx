import { type DragEvent, useState } from "react";

import {
  getTierlistEntry,
  TIERLIST_DRAG_TYPE,
  type TierlistEntry,
  type TierlistEntryId,
  type TierlistPlacement,
} from "../customTierlist";
import { Tier, TIER_STYLES } from "../metaTiers";
import { RoleIcon } from "./MetaBadges";
import { StrikerPortrait } from "./StrikerPortrait";

interface CustomTierlistLaneProps {
  tier: Tier;
  entries: TierlistEntry[];
  selected: TierlistEntryId | null;
  onSelect: (id: TierlistEntryId) => void;
  onMove: (id: TierlistEntryId, placement: TierlistPlacement) => void;
}

function setTileDragPreview(event: DragEvent<HTMLButtonElement>) {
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

  const badgeSize = 20;
  const badgePosition = size - badgeSize - 2;
  const styles = getComputedStyle(tile);
  context.fillStyle = styles.getPropertyValue("--color-tools-void").trim();
  context.beginPath();
  context.roundRect(badgePosition, badgePosition, badgeSize, badgeSize, 4);
  context.fill();

  const icon = tile.querySelector("svg");
  if (icon) {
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

export function CustomTierlistLane({ tier, entries, selected, onSelect, onMove }: CustomTierlistLaneProps) {
  const [target, setTarget] = useState<TierlistPlacement | null>(null);
  const label = tier === Tier.Unranked ? "Unranked" : tier;

  function allowDrop(event: DragEvent, placement: TierlistPlacement) {
    if (!event.dataTransfer.types.includes(TIERLIST_DRAG_TYPE)) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = "move";
    setTarget((previous) =>
      previous && previous.anchor === placement.anchor && previous.after === placement.after ? previous : placement,
    );
  }

  function drop(event: DragEvent, placement: TierlistPlacement) {
    const entry = getTierlistEntry(event.dataTransfer.getData(TIERLIST_DRAG_TYPE));
    if (!entry) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    setTarget(null);
    onMove(entry.id, placement);
  }

  function position(event: DragEvent, anchor: TierlistEntryId): TierlistPlacement {
    const bounds = event.currentTarget.getBoundingClientRect();
    return { tier, anchor, after: event.clientX > bounds.left + bounds.width / 2 };
  }

  return (
    <div
      className={`flex min-h-24 ${target ? "bg-white/5" : ""}`}
      onDragOver={(event) => allowDrop(event, { tier })}
      onDrop={(event) => drop(event, { tier })}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setTarget(null);
        }
      }}
    >
      <button
        type="button"
        disabled={!selected}
        onClick={() => {
          if (selected) {
            onMove(selected, { tier });
          }
        }}
        aria-label={`Move selected striker to ${label}`}
        className={`grid w-20 shrink-0 place-items-center border-r border-white/10 font-extrabold sm:w-28 ${tier === Tier.Unranked ? "text-xs sm:text-sm" : "text-2xl sm:text-3xl"} ${TIER_STYLES[tier]} enabled:hover:brightness-150 disabled:cursor-default! disabled:opacity-100!`}
      >
        {label}
      </button>
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 p-3">
        {entries.length === 0 && (
          <span className="text-sm text-white/30">
            {tier === Tier.Unranked ? "All strikers ranked" : "Drop strikers here"}
          </span>
        )}
        {entries.map((entry, index) => (
          <button
            key={entry.id}
            type="button"
            draggable
            aria-pressed={selected === entry.id}
            aria-label={`${entry.character} ${entry.role}`}
            title={`${entry.character} · ${entry.role}`}
            onClick={() => onSelect(entry.id)}
            onDragStart={(event) => {
              event.dataTransfer.setData(TIERLIST_DRAG_TYPE, entry.id);
              event.dataTransfer.effectAllowed = "move";
              setTileDragPreview(event);
            }}
            onDragEnd={() => setTarget(null)}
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
            className={`relative aspect-square w-16 shrink-0 cursor-grab rounded-lg border transition-colors active:cursor-grabbing sm:w-18 ${selected === entry.id ? "border-tools-gold ring-2 ring-tools-gold" : "border-white/15 hover:border-white/50"}`}
          >
            <StrikerPortrait character={entry.character} className="size-full pointer-events-none" />
            <span className="pointer-events-none absolute right-0.5 bottom-0.5 grid size-5 place-items-center rounded bg-tools-void/90">
              <RoleIcon role={entry.role} size={14} />
            </span>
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
