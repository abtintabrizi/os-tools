import { Search } from "lucide-react";

interface LowSampleFilterProps {
  hideLowSamples: boolean;
  setHideLowSamples: (hide: boolean) => void;
  hiddenCount: number;
}

export function LowSampleFilter({ hideLowSamples, setHideLowSamples, hiddenCount }: LowSampleFilterProps) {
  return (
    <label className="flex min-h-9 max-w-full cursor-pointer items-center gap-2 rounded-lg border border-white/10 bg-tools-graphite px-3 py-2 text-xs font-semibold">
      <input
        type="checkbox"
        checked={hideLowSamples}
        onChange={(event) => setHideLowSamples(event.target.checked)}
        className="size-4 shrink-0 cursor-pointer accent-tools-gold"
      />
      <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
        <span>Hide low samples</span>
        {hideLowSamples && <span className="text-white/50 tabular-nums">({hiddenCount} hidden)</span>}
      </span>
    </label>
  );
}

export function TableFilters({
  searchLabel,
  search,
  setSearch,
  hideLowSamples,
  setHideLowSamples,
  hiddenCount,
}: LowSampleFilterProps & {
  searchLabel: string;
  search: string;
  setSearch: (search: string) => void;
}) {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <label className="flex h-9 min-w-0 max-w-full items-center gap-2 rounded-lg border border-white/10 bg-tools-graphite px-3">
        <Search size={15} className="shrink-0 text-white/50" />
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={searchLabel}
          aria-label={searchLabel}
          className="w-32 min-w-0 bg-transparent text-sm text-white outline-none"
        />
      </label>
      <LowSampleFilter
        hideLowSamples={hideLowSamples}
        setHideLowSamples={setHideLowSamples}
        hiddenCount={hiddenCount}
      />
    </div>
  );
}
