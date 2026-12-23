import type { MetaRank, MetaRole, MetaWindow } from "@os-tools/shared";
import { ChartNoAxesCombined } from "lucide-react";
import { useMemo, useState } from "react";

import { HomeButton } from "../../common/components/NavButtons";
import { MetaFilters } from "../components/MetaFilters";
import { StrikerDetails } from "../components/StrikerDetails";
import { StrikerTable } from "../components/StrikerTable";
import { LOW_SAMPLE_STRIKER_PICKS, PLAYING_ROLES, WINDOWS } from "../constants";
import { formatDateRange, normalize, number, rate, strikerName } from "../formatters";
import { useMetaStats } from "../hooks/useMetaStats";
import { tierBaseline, tierScore } from "../metaTiers";
import type { MetaRow, SelectedStriker, SortKey, SortState } from "../types";

export default function MetaPage() {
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
      return samples.map((sample) => ({ ...sample, baseline, tier: tierScore(sample, baseline, "striker") }));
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

  return (
    <main className="min-h-screen mx-auto max-w-[1600px] px-4 py-8 sm:px-8 lg:py-12">
      <HomeButton />
      <header className="mt-7 mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex gap-3 items-center">
            <ChartNoAxesCombined className="text-tools-gold" size={32} />
            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight">Meta</h1>
          </div>
          <p className="mt-2 text-white/55 text-sm">Global competitive data</p>
        </div>
        {stats && (
          <div className="text-right">
            <p className="text-2xl font-bold tabular-nums">
              {number(stats.matches)} <span className="text-sm text-white/55">matches</span>
            </p>
            {stats.startDay && stats.endDay && (
              <p className="text-xs text-white/50 mt-1">{formatDateRange(stats.startDay, stats.endDay)}</p>
            )}
          </div>
        )}
      </header>

      <div className="grid items-start gap-5 xl:grid-cols-[16rem_minmax(0,1fr)]">
        <MetaFilters
          rank={rank}
          setRank={setRank}
          role={role}
          setRole={setRole}
          window={window}
          setWindow={setWindow}
        />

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
              <StrikerTable
                sorted={sorted}
                selectedRow={selectedRow}
                sort={sort}
                toggleSort={toggleSort}
                openStriker={openStriker}
                loading={loading}
                error={error}
                refresh={refresh}
                search={search}
                setSearch={setSearch}
                hideLowSamples={hideLowSamples}
                setHideLowSamples={setHideLowSamples}
                hiddenCount={
                  rows.filter(
                    (row) =>
                      row.picks < LOW_SAMPLE_STRIKER_PICKS && normalize(row.character).includes(normalize(search)),
                  ).length
                }
              />
              {selected && (
                <StrikerDetails
                  selected={selected}
                  selectedRow={selectedRow}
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
    </main>
  );
}
