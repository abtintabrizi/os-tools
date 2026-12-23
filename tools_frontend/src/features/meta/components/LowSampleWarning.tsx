import { TriangleAlert } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { createPortal } from "react-dom";

import { number } from "../formatters";

export function LowSampleWarning({ count, threshold, size = 14 }: { count: number; threshold: number; size?: number }) {
  const id = useId();
  const [position, setPosition] = useState<{
    left: number;
    top: number;
    below: boolean;
    container: HTMLElement;
  } | null>(null);

  function show(element: HTMLElement) {
    const rect = element.getBoundingClientRect();
    const below = rect.top < 80;
    setPosition({
      left: Math.max(116, Math.min(globalThis.innerWidth - 116, rect.left + rect.width / 2)),
      top: below ? rect.bottom + 8 : rect.top - 8,
      below,
      container: element.closest("dialog") ?? document.body,
    });
  }

  function hide() {
    setPosition(null);
  }

  useEffect(() => {
    if (!position) {
      return;
    }

    globalThis.addEventListener("scroll", hide, true);
    globalThis.addEventListener("resize", hide);
    return () => {
      globalThis.removeEventListener("scroll", hide, true);
      globalThis.removeEventListener("resize", hide);
    };
  }, [position]);

  return (
    <>
      <span
        tabIndex={0}
        aria-describedby={position ? id : undefined}
        aria-label="Low sample size"
        className="inline-flex items-center justify-center align-middle text-tools-gold"
        onMouseEnter={(event) => show(event.currentTarget)}
        onMouseLeave={hide}
        onFocus={(event) => show(event.currentTarget)}
        onBlur={hide}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            hide();
          }
        }}
      >
        <TriangleAlert size={size} aria-hidden="true" />
      </span>
      {position &&
        createPortal(
          <div
            id={id}
            role="tooltip"
            className={`pointer-events-none fixed z-50 w-56 -translate-x-1/2 rounded-lg border border-white/15 bg-tools-graphite px-3 py-2 text-left text-xs text-white/80 shadow-xl ${position.below ? "" : "-translate-y-full"}`}
            style={{ left: position.left, top: position.top }}
          >
            <p className="mb-1 font-bold text-tools-gold">Low sample size</p>
            <p>
              {number(count)} picks, fewer than {threshold}. Results may be unreliable.
            </p>
          </div>,
          position.container,
        )}
    </>
  );
}
