import { type PlayerDistribution, PlayerRank } from "@os-tools/shared";
import { ChevronRight, Users } from "lucide-react";
import { Fragment, useState } from "react";

import { PLAYER_RANK_ICONS } from "../constants";
import { formatDateRange, number, percent, rate } from "../formatters";
import { usePlayerDistribution } from "../hooks/usePlayerDistribution";

const RANK_COLORS: Record<PlayerRank, string> = {
  [PlayerRank.Rookie]: "bg-stone-400",
  [PlayerRank.Bronze]: "bg-orange-700",
  [PlayerRank.Silver]: "bg-slate-300",
  [PlayerRank.Gold]: "bg-yellow-400",
  [PlayerRank.Platinum]: "bg-emerald-400",
  [PlayerRank.Diamond]: "bg-sky-400",
  [PlayerRank.Challenger]: "bg-purple-400",
  [PlayerRank.Omega]: "bg-pink-400",
  [PlayerRank.ProLeague]: "bg-tools-gold",
};

export default function MetaPlayersPage() {
  const { data, loading, error, refresh } = usePlayerDistribution();

  return (
    <section
      className="mx-auto max-w-5xl overflow-hidden rounded-xl border border-white/10 bg-tools-carbon"
      aria-busy={loading}
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 px-5 py-4">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-bold">
            <Users size={21} className="text-tools-gold" />
            Rank Distribution
          </h2>
          <p className="mt-1 text-sm text-white/55">Players seen in ranked matches in the last 7 days</p>
        </div>
        {data && (
          <div className="text-right">
            <p className="text-2xl font-bold tabular-nums">
              {number(data.ratedPlayers)} <span className="text-sm text-white/55">Rated Players</span>
            </p>
            <p className="text-xs text-white/50">{formatDateRange(data.asOf, data.asOf)}</p>
          </div>
        )}
      </div>
      {loading && !data && (
        <p className="p-10 text-center text-white/60" role="status">
          Loading player statistics…
        </p>
      )}
      {error && (
        <div className="p-5 text-center text-sm text-white/70" role="alert">
          Could not load player statistics.{" "}
          <button onClick={refresh} className="text-tools-gold underline">
            Try again
          </button>
        </div>
      )}
      {data && <PlayerRankTable distribution={data} />}
    </section>
  );
}

function PlayerRankTable({ distribution }: { distribution: PlayerDistribution }) {
  const { ranks, ratedPlayers } = distribution;
  const [expanded, setExpanded] = useState<Set<PlayerRank>>(() => new Set());
  const maxCount = Math.max(1, ...ranks.map((rank) => rank.players));
  let cumulative = 0;

  function toggle(rank: PlayerRank) {
    setExpanded((previous) => {
      const next = new Set(previous);
      if (next.has(rank)) {
        next.delete(rank);
      } else {
        next.add(rank);
      }
      return next;
    });
  }

  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] table-fixed text-sm tabular-nums">
          <RankTableColumns />
          <thead className="bg-tools-graphite text-white/60">
            <tr>
              <th scope="col" className="px-5 py-3 text-left">
                Rank
              </th>
              <th scope="col" className="px-4 py-3 text-center">
                Players
              </th>
              <th scope="col" className="px-4 py-3 text-left">
                Distribution
              </th>
              <th scope="col" className="px-4 py-3 text-center">
                Percentile
              </th>
              <th scope="col" className="px-5 py-3 text-center">
                Top %
              </th>
            </tr>
          </thead>
          <tbody>
            {ranks.map(({ rank, players, subranks = [] }) => {
              const beforeRank = cumulative;
              cumulative += players;
              let beforeSubrank = beforeRank;
              const isExpanded = expanded.has(rank);

              return (
                <Fragment key={rank}>
                  <tr
                    onClick={subranks.length > 0 ? () => toggle(rank) : undefined}
                    className={`border-t border-white/5 transition-colors ${subranks.length > 0 ? "cursor-pointer hover:bg-white/5" : ""}`}
                  >
                    <th scope="row" className="px-5 py-3 text-left font-semibold">
                      {subranks.length > 0 ? (
                        <button
                          type="button"
                          aria-expanded={isExpanded}
                          onClick={(event) => {
                            event.stopPropagation();
                            toggle(rank);
                          }}
                          className="flex w-full items-center gap-3 whitespace-nowrap text-left"
                        >
                          <ChevronRight
                            size={16}
                            className={`shrink-0 text-white/50 transition-transform ${isExpanded ? "rotate-90" : ""}`}
                          />
                          <img src={PLAYER_RANK_ICONS[rank]} alt="" className="size-9 shrink-0 object-contain" />
                          <span>
                            {rank}
                            {rank === PlayerRank.Rookie && (
                              <span className="block text-xs font-normal text-tools-gold/80">
                                Data may be incomplete
                              </span>
                            )}
                          </span>
                        </button>
                      ) : (
                        <div className="flex items-center gap-3 whitespace-nowrap pl-7">
                          <img src={PLAYER_RANK_ICONS[rank]} alt="" className="size-9 shrink-0 object-contain" />
                          {rank}
                        </div>
                      )}
                    </th>
                    <RankMetrics
                      rank={rank}
                      players={players}
                      ratedPlayers={ratedPlayers}
                      before={beforeRank}
                      maxCount={maxCount}
                    />
                  </tr>
                  {subranks.length > 0 && (
                    <tr aria-hidden={!isExpanded}>
                      <td colSpan={5} className="p-0">
                        <div
                          className={`grid transition-[grid-template-rows] duration-300 ease-in-out motion-reduce:transition-none ${isExpanded ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
                        >
                          <div className="min-h-0 overflow-hidden">
                            <table className="w-full table-fixed text-sm tabular-nums" aria-label={`${rank} subranks`}>
                              <RankTableColumns />
                              <tbody>
                                {subranks.map(({ subrank, players: subrankPlayers }) => {
                                  const before = beforeSubrank;
                                  beforeSubrank += subrankPlayers;
                                  return (
                                    <tr
                                      key={subrank}
                                      className="border-t border-white/5 bg-tools-void/35 text-white/75 transition-colors hover:bg-white/5"
                                    >
                                      <th scope="row" className="px-5 py-2 text-left font-medium">
                                        <div className="flex items-center gap-3 whitespace-nowrap pl-10">
                                          <img
                                            src={`/ranks/Rank_${rank}_${subrank}.png`}
                                            alt=""
                                            className="size-7 shrink-0 object-contain"
                                          />
                                          {subrank} {rank}
                                        </div>
                                      </th>
                                      <RankMetrics
                                        rank={rank}
                                        players={subrankPlayers}
                                        ratedPlayers={ratedPlayers}
                                        before={before}
                                        maxCount={maxCount}
                                      />
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="border-t border-white/10 px-5 py-3 text-xs text-white/50">
        Percentile is the share of rated players at or below each rank. Top % is the share at or above the rank. Ranks
        use the latest known LP, with Pro League estimated at 3,000 LP and above.
      </p>
    </>
  );
}

function RankTableColumns() {
  return (
    <colgroup>
      <col className="w-[30%]" />
      <col className="w-[12%]" />
      <col className="w-[34%]" />
      <col className="w-[12%]" />
      <col className="w-[12%]" />
    </colgroup>
  );
}

function RankMetrics({
  rank,
  players,
  ratedPlayers,
  before,
  maxCount,
}: {
  rank: PlayerRank;
  players: number;
  ratedPlayers: number;
  before: number;
  maxCount: number;
}) {
  return (
    <>
      <td className="px-4 py-3 text-center">{number(players)}</td>
      <td className="px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="h-3 flex-1 overflow-hidden rounded-full bg-white/5" aria-hidden="true">
            <div
              className={`h-full rounded-full ${RANK_COLORS[rank]}`}
              style={{ width: `${(players / maxCount) * 100}%` }}
            />
          </div>
          <span className="w-12 shrink-0 text-right">{percent(rate(players, ratedPlayers))}</span>
        </div>
      </td>
      <td className="px-4 py-3 text-center font-semibold">{percent(rate(before + players, ratedPlayers))}</td>
      <td className="px-5 py-3 text-center text-white/65">{percent(rate(ratedPlayers - before, ratedPlayers))}</td>
    </>
  );
}
