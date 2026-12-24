import type { ReactNode } from "react";

import type { MetaStrikerView } from "../types";
import { TableFilters } from "./TableFilters";

export function StrikerViewHeader({
  title,
  view,
  help,
  children,
}: {
  title: string;
  view: MetaStrikerView;
  help?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="inline-flex items-center gap-1">
          <h2 className="text-lg font-bold">{title}</h2>
          {help}
        </div>
        <span className="flex items-center gap-2 text-xs text-white/50" role="status">
          {view.loading && <span className="text-tools-gold">Updating…</span>}
          {view.error && (
            <button className="text-tools-gold underline" onClick={view.refresh}>
              Retry update
            </button>
          )}
        </span>
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        {children}
        <TableFilters
          searchLabel="Search strikers"
          search={view.search}
          setSearch={view.setSearch}
          hideLowSamples={view.hideLowSamples}
          setHideLowSamples={view.setHideLowSamples}
          hiddenCount={view.hiddenCount}
        />
      </div>
    </div>
  );
}
