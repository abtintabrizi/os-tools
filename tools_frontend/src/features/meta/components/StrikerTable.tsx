import { ChevronRight } from "lucide-react";

import { LOW_SAMPLE_STRIKER_PICKS } from "../constants";
import { number, percent, strikerName, winColor } from "../formatters";
import type { MetaRow, SortKey, SortState } from "../types";
import { LowSampleWarning } from "./LowSampleWarning";
import { RoleIcon, TierBadge } from "./MetaBadges";
import { SortableHeader } from "./SortableHeader";
import { StrikerPortrait } from "./StrikerPortrait";
import { TableFilters } from "./TableFilters";

const COLUMNS: { key: SortKey; label: string }[] = [
  { key: "character", label: "Striker" },
  { key: "tier", label: "Tier" },
  { key: "winRate", label: "Win rate" },
  { key: "pickRate", label: "Pick rate" },
  { key: "banRate", label: "Ban rate" },
  { key: "presence", label: "Presence" },
  { key: "picks", label: "Picks" },
];

export function StrikerTable({
  sorted,
  selectedRow,
  sort,
  toggleSort,
  openStriker,
  loading,
  error,
  refresh,
  search,
  setSearch,
  hideLowSamples,
  setHideLowSamples,
  hiddenCount,
}: {
  sorted: MetaRow[];
  selectedRow?: MetaRow;
  sort: SortState<SortKey>;
  toggleSort: (key: SortKey) => void;
  openStriker: (row: MetaRow) => void;
  loading: boolean;
  error: boolean;
  refresh: () => void;
  search: string;
  setSearch: (search: string) => void;
  hideLowSamples: boolean;
  setHideLowSamples: (hide: boolean) => void;
  hiddenCount: number;
}) {
  return (
    <section aria-busy={loading} className="min-w-0 rounded-xl border border-white/10 bg-tools-carbon overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-white/10">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-lg font-bold">Striker statistics</h2>
          <span className="text-xs text-white/50 flex items-center gap-2" role="status">
            {loading && <span className="text-tools-gold">Updating…</span>}
            {error && (
              <button className="text-tools-gold underline" onClick={refresh}>
                Retry update
              </button>
            )}
          </span>
        </div>
        <TableFilters
          searchLabel="Search strikers"
          search={search}
          setSearch={setSearch}
          hideLowSamples={hideLowSamples}
          setHideLowSamples={setHideLowSamples}
          hiddenCount={hiddenCount}
        />
      </div>
      {sorted.length === 0 ? (
        <p className="p-10 text-center text-white/60">No matches for this selection.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-sm text-left tabular-nums whitespace-nowrap">
            <thead className="bg-tools-graphite text-white/65">
              <tr>
                <th scope="col" className="p-3 text-center">
                  #
                </th>
                <th scope="col" className="px-3 py-3 text-center">
                  Role
                </th>
                {COLUMNS.map(({ key, label }) => (
                  <SortableHeader
                    key={key}
                    column={key}
                    label={label}
                    sort={sort}
                    onSort={toggleSort}
                    alignLeft={key === "character"}
                  />
                ))}
                <th scope="col">
                  <span className="sr-only">Details</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((row, index) => (
                <tr
                  key={`${row.character}-${row.role}`}
                  onClick={() => openStriker(row)}
                  className={`cursor-pointer border-t border-white/5 transition-colors duration-200 ${selectedRow === row ? "bg-tools-gold/10" : "hover:bg-white/5"}`}
                >
                  <td className="p-3 text-center text-white/45">{index + 1}</td>
                  <td className="px-3 align-middle">
                    <div className="flex items-center justify-center">
                      <RoleIcon role={row.role} />
                    </div>
                  </td>
                  <td className="px-3 py-2">
                    <button
                      aria-pressed={selectedRow === row}
                      aria-label={`View ${strikerName(row.character)} ${row.role} loadouts`}
                      className="flex items-center gap-3 text-left font-bold"
                    >
                      <StrikerPortrait character={row.character} className="size-10" />
                      {strikerName(row.character)}
                    </button>
                  </td>
                  <td className="px-3 py-2 text-center">
                    <TierBadge score={row.tier} />
                  </td>
                  <td className="px-3 py-2 text-center font-bold" style={{ color: winColor(row.winRate) }}>
                    {percent(row.winRate)}
                  </td>
                  <td className="px-3 py-2 text-center">{percent(row.pickRate)}</td>
                  <td className="px-3 py-2 text-center">{percent(row.banRate)}</td>
                  <td className="px-3 py-2 text-center">{percent(row.presence)}</td>
                  <td className="px-3 py-2 text-center align-middle text-white/70">
                    <span className="relative inline-flex items-center">
                      {row.picks < LOW_SAMPLE_STRIKER_PICKS && (
                        <span className="absolute right-full top-1/2 mr-1.5 flex -translate-y-1/2 items-center">
                          <LowSampleWarning count={row.picks} threshold={LOW_SAMPLE_STRIKER_PICKS} />
                        </span>
                      )}
                      {number(row.picks)}
                    </span>
                  </td>
                  <td className="pr-3">
                    <button
                      type="button"
                      aria-label={`View ${strikerName(row.character)} ${row.role} loadouts`}
                      aria-pressed={selectedRow === row}
                      onClick={(event) => {
                        event.stopPropagation();
                        openStriker(row);
                      }}
                      className="grid size-7 place-items-center rounded-full border border-white/20 bg-white/5 text-white/75 transition-colors hover:border-tools-gold/50 hover:bg-white/10 hover:text-white"
                    >
                      <ChevronRight size={16} aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
