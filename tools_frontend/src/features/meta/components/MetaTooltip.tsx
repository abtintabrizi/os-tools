import { type ReactNode, useEffect, useId, useState } from "react";
import { createPortal } from "react-dom";

export function MetaTooltip({
  label,
  icon,
  children,
  preferBelow = false,
  accent = false,
}: {
  label: string;
  icon: ReactNode;
  children: ReactNode;
  preferBelow?: boolean;
  accent?: boolean;
}) {
  const id = useId();
  const [position, setPosition] = useState<{
    left: number;
    top: number;
    below: boolean;
    container: HTMLElement;
  } | null>(null);

  function show(element: HTMLElement) {
    const rect = element.getBoundingClientRect();
    const below = preferBelow || rect.top < 80;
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
        aria-label={label}
        className={`inline-flex items-center justify-center align-middle ${accent ? "text-tools-gold" : ""}`}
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
        {icon}
      </span>
      {position &&
        createPortal(
          <div
            id={id}
            role="tooltip"
            className={`pointer-events-none fixed z-50 w-56 -translate-x-1/2 rounded-lg border border-white/15 bg-tools-graphite px-3 py-2 text-left text-xs whitespace-normal text-white/80 shadow-xl ${position.below ? "" : "-translate-y-full"}`}
            style={{ left: position.left, top: position.top }}
          >
            <p className="mb-1 font-bold text-tools-gold">{label}</p>
            <p>{children}</p>
          </div>,
          position.container,
        )}
    </>
  );
}
