import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { type CustomTier, MAX_TIER_LABEL_LENGTH, type TierlistTierId } from "../customTierlist";
import { Tier } from "../metaTiers";

interface TierlistPopoverProps {
  anchor: HTMLButtonElement;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

function positionPopover(element: HTMLDivElement, anchor: HTMLButtonElement) {
  const bounds = anchor.getBoundingClientRect();
  const gap = 8;
  const width = element.offsetWidth;
  const height = element.offsetHeight;
  const left = Math.max(gap, Math.min(bounds.left + bounds.width / 2 - width / 2, window.innerWidth - width - gap));
  const below = bounds.bottom + gap;
  const above = bounds.top - gap - height;
  const top = Math.max(
    gap,
    Math.min(below + height <= window.innerHeight - gap ? below : above, window.innerHeight - height - gap),
  );
  element.style.left = `${left}px`;
  element.style.top = `${top}px`;
  element.style.visibility = "visible";
}

function TierlistPopover({ anchor, title, onClose, children }: TierlistPopoverProps) {
  const panel = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const element = panel.current;
    if (!element) {
      return;
    }
    positionPopover(element, anchor);
    element.querySelector<HTMLElement>("input, button:not(:disabled)")?.focus({ preventScroll: true });
  }, [anchor]);

  useEffect(() => {
    function handlePointerDown(event: PointerEvent) {
      if (event.target instanceof Node && !panel.current?.contains(event.target) && !anchor.contains(event.target)) {
        onClose();
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        anchor.focus({ preventScroll: true });
      }
    }

    function reposition() {
      const element = panel.current;
      if (!element) {
        return;
      }
      const bounds = anchor.getBoundingClientRect();
      if (bounds.bottom < 0 || bounds.top > window.innerHeight || bounds.right < 0 || bounds.left > window.innerWidth) {
        onClose();
        return;
      }
      positionPopover(element, anchor);
    }

    function handleScroll(event: Event) {
      if (!(event.target instanceof Node) || !panel.current?.contains(event.target)) {
        reposition();
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", handleScroll, true);
    window.addEventListener("resize", reposition);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", handleScroll, true);
      window.removeEventListener("resize", reposition);
    };
  }, [anchor, onClose]);

  return createPortal(
    <div
      ref={panel}
      role="dialog"
      aria-label={title}
      className="fixed invisible z-50 max-h-[calc(100dvh-16px)] w-75 max-w-[calc(100vw-16px)] overflow-y-auto rounded-xl border border-white/15 bg-tools-carbon p-3 shadow-2xl"
    >
      <h3 className="mb-3 text-sm font-bold text-white">{title}</h3>
      {children}
    </div>,
    document.body,
  );
}

export function TierlistQuickPlacement({
  anchor,
  title,
  tiers,
  currentTier,
  onPlace,
  onClose,
}: {
  anchor: HTMLButtonElement;
  title: string;
  tiers: CustomTier[];
  currentTier: TierlistTierId;
  onPlace: (tier: TierlistTierId) => void;
  onClose: () => void;
}) {
  return (
    <TierlistPopover anchor={anchor} title={title} onClose={onClose}>
      <div className="grid grid-cols-4 gap-2">
        {tiers.map((tier) => (
          <button
            key={tier.id}
            type="button"
            disabled={currentTier === tier.id}
            aria-pressed={currentTier === tier.id}
            title={tier.label}
            onClick={() => onPlace(tier.id)}
            style={{ backgroundColor: tier.backgroundColor, color: tier.textColor }}
            className={`min-h-10 min-w-0 wrap-break-word rounded-md border px-1 py-2 text-xs font-extrabold transition-[filter,border-color] disabled:cursor-default! enabled:hover:brightness-150 ${currentTier === tier.id ? "border-current" : "border-white/10"}`}
          >
            {tier.label}
          </button>
        ))}
      </div>
      <button
        type="button"
        disabled={currentTier === Tier.Unranked}
        onClick={() => onPlace(Tier.Unranked)}
        className="mt-2 w-full rounded-md border border-white/10 px-3 py-2 text-xs font-semibold text-white/65 transition-colors enabled:hover:bg-white/10 enabled:hover:text-white disabled:cursor-default! disabled:opacity-40"
      >
        Unranked
      </button>
    </TierlistPopover>
  );
}

export function TierlistTierEditor({
  anchor,
  tier,
  onSave,
  onRemove,
  onAddBelow,
  onClose,
}: {
  anchor: HTMLButtonElement;
  tier: CustomTier;
  onSave: (tier: CustomTier) => void;
  onRemove: () => void;
  onAddBelow: () => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(tier);
  return (
    <TierlistPopover anchor={anchor} title="Edit Tier" onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onSave({ ...draft, label: draft.label.trim() || tier.label });
        }}
        className="grid gap-3"
      >
        <label className="grid gap-1 text-xs font-semibold text-white/65">
          Name
          <input
            value={draft.label}
            maxLength={MAX_TIER_LABEL_LENGTH}
            onChange={(event) => setDraft((previous) => ({ ...previous, label: event.target.value }))}
            className="rounded-md border border-white/15 bg-tools-void px-3 py-2 text-sm text-white outline-none focus:border-tools-gold"
          />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="grid gap-1 text-xs font-semibold text-white/65">
            Background
            <input
              type="color"
              value={draft.backgroundColor}
              onChange={(event) => setDraft((previous) => ({ ...previous, backgroundColor: event.target.value }))}
              className="h-10 w-full cursor-pointer rounded-md border border-white/15 bg-tools-void p-1"
            />
          </label>
          <label className="grid gap-1 text-xs font-semibold text-white/65">
            Text color
            <input
              type="color"
              value={draft.textColor}
              onChange={(event) => setDraft((previous) => ({ ...previous, textColor: event.target.value }))}
              className="h-10 w-full cursor-pointer rounded-md border border-white/15 bg-tools-void p-1"
            />
          </label>
        </div>
        <div
          style={{ backgroundColor: draft.backgroundColor, color: draft.textColor }}
          className="rounded-md px-3 py-3 text-center font-extrabold wrap-break-word"
        >
          {draft.label || tier.label}
        </div>
        <button
          type="submit"
          className="rounded-md bg-tools-gold px-3 py-2 text-sm font-bold text-black transition-colors hover:brightness-110"
        >
          Save changes
        </button>
      </form>
      <div className="mt-3 flex gap-2 border-t border-white/10 pt-3">
        <button
          type="button"
          onClick={onAddBelow}
          className="flex-1 rounded-md border border-white/10 px-2 py-2 text-xs font-semibold text-white/75 transition-colors hover:bg-white/10"
        >
          Add below
        </button>
        <button
          type="button"
          onClick={onRemove}
          title="Return items to unranked and remove tier"
          className="flex-1 rounded-md border border-tools-red/30 px-2 py-2 text-xs font-semibold text-tools-red-light transition-colors hover:bg-tools-red/15"
        >
          Remove tier
        </button>
      </div>
    </TierlistPopover>
  );
}
