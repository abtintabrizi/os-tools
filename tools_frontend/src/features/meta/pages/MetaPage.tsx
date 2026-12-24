import type { MetaRank, MetaRole, MetaWindow } from "@os-tools/shared";
import { useMemo, useState } from "react";
import { Link, Outlet, useMatch } from "react-router-dom";

import { MetaFilters } from "../components/MetaFilters";
import { StrikerDetails } from "../components/StrikerDetails";
import {
  CUSTOM_TIERLIST_PATH,
  LOW_SAMPLE_STRIKER_PICKS,
  META_BASE_PATH,
  MetaTab,
  PLAYING_ROLES,
  WINDOWS,
} from "../constants";
import { formatDateRange, normalize, number, rate, strikerName } from "../formatters";
import { useMetaStats } from "../hooks/useMetaStats";
import { radarRanges, rolePerformance } from "../metaPerformance";
import { tierBaseline, tierScore } from "../metaTiers";
import type { MetaRow, MetaStrikerView, SelectedStriker, SortKey, SortState } from "../types";

export default function MetaPage() {
  const isTierlist = useMatch(`${META_BASE_PATH}/${MetaTab.Tierlist}`) !== null;
  const [rank, setRank] = useState<MetaRank>("Challenger+");
  const [role, setRole] = useState<MetaRole>("All");
  const [window, setWindow] = useState<MetaWindow>("patch");
  const [search, setSearch] = useState("");
  const [hideLowSamples, setHideLowSamples] = useState(true);
  const [sort, setSort] = useState<SortState<SortKey>>({ key: "winRate", descending: true });
  const [selected, setSelected] = useState<SelectedStriker | null>(null);
  const { stats, dataset, loading, error, refresh } = useMetaStats({ rank, role, window });
  const itemRole = role === "All" ? (selected?.role ?? "Forward") : role;
  const selectedCharacter = selected?.character;
  const {
    stats: items,
    dataset: itemDataset,
    error: itemsError,
    refresh: refreshItems,
  } = useMetaStats({ rank, role: itemRole, window, character: selectedCharacter }, selected !== null);

  const rows = useMemo(() => {
    if (!dataset) {
      return [];
    }
    const roles = role === "All" ? PLAYING_ROLES : [role];
    return roles.flatMap((playingRole) => {
      const entry = dataset.find(
        (entry) => entry.rank === rank && entry.window === window && entry.role === playingRole,
      );
      if (!entry) {
        return [];
      }
      const samples = entry.stats.characters.map((row) => ({
        ...row,
        role: playingRole,
        presence: rate(row.pickCount + row.bans, entry.stats.matches),
        winRate: rate(row.wins, row.picks),
        pickRate: rate(row.pickCount, entry.stats.matches),
        banRate: rate(row.bans, entry.stats.matches),
      }));
      const baseline = tierBaseline(samples);
      const performanceBaseline = rolePerformance(samples);
      const ranges = radarRanges(samples);
      return samples.map((sample) => ({
        ...sample,
        baseline,
        performanceBaseline,
        radarRanges: ranges,
        tier: tierScore(sample, baseline, "striker"),
      }));
    });
  }, [dataset, rank, role, window]);

  const sorted = rows
    .filter(
      (row) =>
        normalize(row.character).includes(normalize(search)) &&
        (!hideLowSamples || row.picks >= LOW_SAMPLE_STRIKER_PICKS),
    )
    .sort((a, b) => {
      if (sort.key === "character") {
        return strikerName(a.character).localeCompare(strikerName(b.character)) * (sort.descending ? -1 : 1);
      }
      const left = a[sort.key];
      const right = b[sort.key];
      if (left === null) {
        return right === null ? 0 : 1;
      }
      if (right === null) {
        return -1;
      }
      return (left - right) * (sort.descending ? -1 : 1) || b.picks - a.picks;
    });

  const selectedRow = rows.find((row) => row.character === selectedCharacter && row.role === itemRole);

  function openStriker(row: MetaRow) {
    setSelected({ character: row.character, role: row.role });
  }

  function toggleSort(key: SortKey) {
    setSort((previous) => ({ key, descending: previous.key === key ? !previous.descending : key !== "character" }));
  }

  const view: MetaStrikerView = {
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
    hiddenCount: rows.filter(
      (row) => row.picks < LOW_SAMPLE_STRIKER_PICKS && normalize(row.character).includes(normalize(search)),
    ).length,
  };

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[16rem_minmax(0,1fr)]">
      <div className="grid gap-3 xl:sticky xl:top-24">
        <MetaFilters
          rank={rank}
          setRank={setRank}
          role={role}
          setRole={setRole}
          window={window}
          setWindow={setWindow}
        />
        {isTierlist && (
          <Link
            to={CUSTOM_TIERLIST_PATH}
            state={{ role }}
            className="flex min-h-11 items-center justify-center rounded-xl border border-tools-gold/35 bg-tools-gold/10 px-4 text-sm font-bold text-tools-gold transition-colors hover:border-tools-gold/60 hover:bg-tools-gold/15"
          >
            Make your own
          </Link>
        )}

        {stats && (
          <div className="rounded-xl border border-white/10 bg-tools-carbon px-4 py-3">
            <p className="text-xl font-bold tabular-nums">
              {number(stats.matches)} <span className="text-sm text-white/55">Matches</span>
            </p>
            {stats.startDay && stats.endDay && (
              <p className="mt-1 text-xs text-white/50">{formatDateRange(stats.startDay, stats.endDay)}</p>
            )}
          </div>
        )}
      </div>

      <div className="min-w-0">
        {loading && !stats && (
          <div className="p-10 text-center text-white/60 rounded-xl bg-tools-carbon" role="status">
            Loading ranked statistics…
          </div>
        )}
        {error && !stats && (
          <div className="p-10 text-center rounded-xl bg-tools-carbon" role="alert">
            <p className="text-white/70">Could not load ranked statistics.</p>
            <button className="mt-4 rounded-md bg-tools-gold px-4 py-2 text-black font-bold" onClick={refresh}>
              Try again
            </button>
          </div>
        )}
        {stats && (
          <>
            <Outlet context={view} />
            {selected && (
              <StrikerDetails
                selected={selected}
                selectedRow={selectedRow}
                roleRows={rows.filter(
                  (row) =>
                    row.role === itemRole &&
                    row.winRate !== null &&
                    (!hideLowSamples || row.picks >= LOW_SAMPLE_STRIKER_PICKS),
                )}
                itemRole={itemRole}
                rank={rank}
                period={WINDOWS.find((option) => option.value === window)?.label ?? window}
                items={items}
                itemsError={itemsError}
                refreshItems={refreshItems}
                history={
                  itemDataset?.find(
                    (entry) => entry.rank === rank && entry.role === itemRole && entry.window === "patch",
                  )?.stats.history ?? []
                }
                onClose={() => setSelected(null)}
              />
            )}
          </>
        )}
      </div>
    </div>
  );
}
