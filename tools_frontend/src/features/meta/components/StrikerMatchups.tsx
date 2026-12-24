import type { MetaMatchup } from "@os-tools/shared";
import { Expand } from "lucide-react";
import { useState } from "react";

import { number, percent, rate, strikerName, winColor } from "../formatters";
import type { SortState } from "../types";
import { LowSampleWarning } from "./LowSampleWarning";
import { RoleIcon } from "./MetaBadges";
import { SortableHeader } from "./SortableHeader";
import { type StrikerContext, StrikerDialog } from "./StrikerDialog";
import { StrikerPortrait } from "./StrikerPortrait";
import { LowSampleFilter } from "./TableFilters";

const MIN_MATCHUP_GAMES = 25;

function byWinRate(a: MetaMatchup, b: MetaMatchup) {
  return b.wins / b.games - a.wins / a.games || b.games - a.games || a.opponent.localeCompare(b.opponent);
}

function MatchupGroup({ title, entries }: { title: string; entries: MetaMatchup[] }) {
  return (
    <div className="min-w-0">
      <h4 className="mb-2 text-xs font-semibold text-white/65">{title}</h4>
      <ul className="divide-y divide-white/5 rounded-lg border border-white/5 bg-white/[0.035]">
        {entries.map(({ opponent, role, wins, games }) => {
          const winRate = rate(wins, games);
          return (
            <li key={`${opponent}-${role}`} className="flex items-center gap-2.5 p-2.5 text-xs">
              <StrikerPortrait character={opponent} className="size-10 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold">{strikerName(opponent)}</p>
                <div className="mt-1 flex items-center gap-1 text-[11px] text-white/55">
                  <RoleIcon role={role} size={13} /> {role}
                </div>
              </div>
              <div className="shrink-0 text-right tabular-nums">
                <p className="text-sm font-bold" style={{ color: winColor(winRate) }}>
                  {percent(winRate)} WR
                </p>
                <p className="mt-0.5 text-[11px] text-white/50">{number(games)} games</p>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function StrikerMatchups({ matchups, ...context }: StrikerContext & { matchups: MetaMatchup[] }) {
  const [expanded, setExpanded] = useState(false);
  const sorted = [...matchups].sort(byWinRate);
  const qualified = sorted.filter(({ games }) => games >= MIN_MATCHUP_GAMES);
  const best = qualified.slice(0, Math.min(3, Math.ceil(qualified.length / 2)));
  const worst = qualified
    .slice(best.length)
    .sort((a, b) => byWinRate(b, a))
    .slice(0, 3);

  return (
    <section className="rounded-xl border border-white/10 bg-tools-carbon p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-bold">Matchups</h3>
        {sorted.length > 0 && (
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() => setExpanded(true)}
            className="flex items-center gap-1.5 rounded-md border border-white/10 px-2 py-1 text-xs font-semibold text-tools-gold hover:bg-white/5"
          >
            <Expand size={13} /> All Matchups
          </button>
        )}
      </div>
      {best.length ? (
        <div className="mt-4 grid grid-cols-[repeat(auto-fit,minmax(min(100%,220px),1fr))] gap-3">
          <MatchupGroup title="Best Against" entries={best} />
          {worst.length > 0 && <MatchupGroup title="Worst Against" entries={worst} />}
        </div>
      ) : (
        <p className="mt-3 text-sm text-white/50">
          {sorted.length ? `No matchups with at least ${MIN_MATCHUP_GAMES} games.` : "No recorded matchups."}
        </p>
      )}
      {expanded && (
        <MatchupDialog context={context} sorted={sorted} qualified={qualified} onClose={() => setExpanded(false)} />
      )}
    </section>
  );
}

const MATCHUP_COLUMNS = [
  { key: "opponent", label: "Striker" },
  { key: "winRate", label: "Win Rate" },
  { key: "wins", label: "Wins" },
  { key: "losses", label: "Losses" },
  { key: "games", label: "Games" },
] as const;

type MatchupColumn = (typeof MATCHUP_COLUMNS)[number]["key"];

function MatchupDialog({
  context,
  sorted,
  qualified,
  onClose,
}: {
  context: StrikerContext;
  sorted: MetaMatchup[];
  qualified: MetaMatchup[];
  onClose: () => void;
}) {
  const [hideLowSamples, setHideLowSamples] = useState(true);
  const [sort, setSort] = useState<SortState<MatchupColumn>>({ key: "winRate", descending: true });
  const visible = [...(hideLowSamples ? qualified : sorted)].sort((a, b) => {
    const direction = sort.descending ? -1 : 1;
    switch (sort.key) {
      case "opponent": {
        return direction * strikerName(a.opponent).localeCompare(strikerName(b.opponent));
      }
      case "winRate": {
        return -direction * byWinRate(a, b);
      }
      case "losses": {
        return direction * (a.games - a.wins - (b.games - b.wins));
      }
      default: {
        return direction * (a[sort.key] - b[sort.key]);
      }
    }
  });

  function toggleSort(key: MatchupColumn) {
    setSort((previous) => ({ key, descending: previous.key === key ? !previous.descending : key !== "opponent" }));
  }

  const hiddenCount = sorted.length - visible.length;

  return (
    <StrikerDialog {...context} onClose={onClose} matchups>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-7">
        <h3 className="text-lg font-bold">Matchups</h3>
        <LowSampleFilter
          hideLowSamples={hideLowSamples}
          setHideLowSamples={setHideLowSamples}
          hiddenCount={hiddenCount}
        />
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[740px] text-sm text-left tabular-nums whitespace-nowrap">
          <thead className="bg-tools-graphite text-white/65">
            <tr>
              <th scope="col" className="p-3 text-center">
                #
              </th>
              <th scope="col" className="px-3 py-3 text-center">
                Role
              </th>
              {MATCHUP_COLUMNS.map(({ key, label }) => (
                <SortableHeader
                  key={key}
                  column={key}
                  label={label}
                  sort={sort}
                  onSort={toggleSort}
                  alignLeft={key === "opponent"}
                />
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 && (
              <tr>
                <td colSpan={MATCHUP_COLUMNS.length + 2} className="p-6 text-center text-white/55">
                  No matchups with at least {MIN_MATCHUP_GAMES} games.
                </td>
              </tr>
            )}
            {visible.map(({ opponent, role, wins, games }, index) => {
              const winRate = rate(wins, games);
              return (
                <tr
                  key={`${opponent}-${role}`}
                  className="border-t border-white/5 transition-colors duration-200 hover:bg-white/5"
                >
                  <td className="p-3 text-center text-white/45">{index + 1}</td>
                  <td className="px-3 align-middle">
                    <div className="flex items-center justify-center">
                      <RoleIcon role={role} />
                    </div>
                  </td>
                  <th scope="row" className="px-3 py-2">
                    <div className="flex items-center gap-3 text-left font-bold">
                      <StrikerPortrait character={opponent} className="size-10" />
                      {strikerName(opponent)}
                    </div>
                  </th>
                  <td className="px-3 py-2 text-center font-bold" style={{ color: winColor(winRate) }}>
                    {percent(winRate)}
                  </td>
                  <td className="px-3 py-2 text-center">{number(wins)}</td>
                  <td className="px-3 py-2 text-center">{number(games - wins)}</td>
                  <td className="px-3 py-2 text-center align-middle text-white/70">
                    <span className="relative inline-flex items-center">
                      {games < MIN_MATCHUP_GAMES && (
                        <span className="absolute right-full top-1/2 mr-1.5 flex -translate-y-1/2 items-center">
                          <LowSampleWarning unit="games" threshold={MIN_MATCHUP_GAMES} />
                        </span>
                      )}
                      {number(games)}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </StrikerDialog>
  );
}
