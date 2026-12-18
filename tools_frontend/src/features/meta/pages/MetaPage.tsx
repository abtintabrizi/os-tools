import {
  Awakening,
  type MetaCharacterStats,
  type MetaDataset,
  type MetaItemStats,
  type MetaRank,
  type MetaRole,
  type MetaStatsRequest,
  type MetaWindow,
  Striker,
} from "@os-tools/shared";
import {
  ArrowDown,
  ArrowUp,
  ChartNoAxesCombined,
  ChevronRight,
  Search,
  Shield,
  Swords,
  TriangleAlert,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { rpc } from "../../common/api";
import { HomeButton } from "../../common/components/NavButtons";
import { AWAKENING_ICONS, STRIKER_METADATA } from "../../common/constants/constants";

type SortKey = "character" | "winRate" | "pickRate" | "banRate" | "matches";
type ItemSortKey = "item" | "winRate" | "pickRate" | "avgPick" | "picks";
type SortState<Key extends string> = { key: Key; descending: boolean };
type PlayingRole = Exclude<MetaRole, "All">;
type SelectedStriker = { character: string; role: PlayingRole };
type MetaRow = MetaCharacterStats & { role: PlayingRole };

const RANKS: MetaRank[] = ["All", "Rookie", "Bronze", "Silver", "Gold", "Platinum", "Diamond", "Challenger+"];
const ROLES: MetaRole[] = ["All", "Forward", "Goalie"];
const WINDOWS: { value: MetaWindow; label: string }[] = [
  { value: "1d", label: "1D" },
  { value: "7d", label: "7D" },
  { value: "30d", label: "30D" },
  { value: "patch", label: "Patch" },
];
const PLAYING_ROLES: PlayingRole[] = ["Forward", "Goalie"];
const LOW_SAMPLE_MATCHES = 50;
const CONTROL_CLASS = "h-10 rounded-lg bg-tools-graphite border border-white/10 px-3 text-sm font-semibold text-white";

const COLUMNS: { key: SortKey; label: string }[] = [
  { key: "character", label: "Striker" },
  { key: "winRate", label: "Win rate" },
  { key: "pickRate", label: "Pick rate" },
  { key: "banRate", label: "Ban rate" },
  { key: "matches", label: "Matches" },
];

const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/gu, "");
const strikerName = (character: string) =>
  Object.values(Striker).find((striker) => normalize(striker) === normalize(character)) ?? character;
const strikerIcon = (character: string) => STRIKER_METADATA[strikerName(character) as Striker]?.icon;
const rate = (numerator: number, denominator: number) => (denominator ? (numerator / denominator) * 100 : null);
const percent = (value: number | null) => (value === null ? "—" : `${value.toFixed(1)}%`);
const number = (value: number) => value.toLocaleString();
const winColor = (winRate: number | null) =>
  winRate === null ? "text-white/40" : winRate >= 50 ? "text-tools-green-light" : "text-tools-red-light";

const DATASET_REFRESH_MS = 5 * 60 * 1000;
const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

function formatDateRange(start: string, end: string) {
  const first = dateFormatter.format(new Date(start));
  const last = dateFormatter.format(new Date(end));
  return start === end ? `${last} (UTC)` : `${first} – ${last} (UTC)`;
}

function RoleIcon({ role, selected = false }: { role: PlayingRole; selected?: boolean }) {
  const Icon = role === "Goalie" ? Shield : Swords;
  const color =
    role === "Goalie"
      ? selected
        ? "text-blue-950"
        : "text-tools-blue"
      : selected
        ? "text-red-950"
        : "text-tools-red-light";
  return (
    <span
      className={`inline-flex items-center justify-center transition-colors duration-200 motion-reduce:transition-none ${color}`}
      title={role}
      aria-label={role}
    >
      <Icon size={18} aria-hidden="true" />
      <span className="sr-only">{role}</span>
    </span>
  );
}

function LowSampleWarning({ matches, picks }: { matches: number; picks: number }) {
  const id = useId();
  const [position, setPosition] = useState<{ left: number; top: number; below: boolean } | null>(null);

  function show(element: HTMLElement) {
    const rect = element.getBoundingClientRect();
    const below = rect.top < 80;
    setPosition({
      left: Math.max(116, Math.min(globalThis.innerWidth - 116, rect.left + rect.width / 2)),
      top: below ? rect.bottom + 8 : rect.top - 8,
      below,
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
        className="inline-flex text-tools-gold"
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
        <TriangleAlert size={14} aria-hidden="true" />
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
              {number(matches)} matches ({number(picks)} picks), fewer than {LOW_SAMPLE_MATCHES}. Results may be
              unreliable.
            </p>
          </div>,
          document.body,
        )}
    </>
  );
}

function useMetaStats({ rank, role, window, character }: MetaStatsRequest, enabled = true) {
  const cache = useRef(new Map<string, { data: MetaDataset; fetchedAt: number }>());
  const pending = useRef(new Map<string, Promise<MetaDataset>>());
  const [result, setResult] = useState<{ key: string; data: MetaDataset } | null>(null);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const key = character ?? "";

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      setError(false);
      return;
    }

    let active = true;
    function fetchDataset() {
      setLoading(true);
      setError(false);
      let request = pending.current.get(key);
      if (!request) {
        request = rpc.meta.getDataset({ character });
        pending.current.set(key, request);
      }

      request.then(
        (data) => {
          pending.current.delete(key);
          cache.current.set(key, { data, fetchedAt: Date.now() });
          if (active) {
            setResult({ key, data });
            setLoading(false);
          }
        },
        () => {
          pending.current.delete(key);
          if (active) {
            setError(true);
            setLoading(false);
          }
        },
      );
    }

    const cached = cache.current.get(key);
    if (cached && Date.now() - cached.fetchedAt < DATASET_REFRESH_MS) {
      setResult({ key, data: cached.data });
      setLoading(false);
      setError(false);
    } else {
      fetchDataset();
    }
    const interval = globalThis.setInterval(() => {
      if (document.visibilityState === "visible") {
        fetchDataset();
      }
    }, DATASET_REFRESH_MS);

    return () => {
      active = false;
      globalThis.clearInterval(interval);
    };
  }, [character, key, enabled, retry]);

  const dataset = enabled ? (cache.current.get(key)?.data ?? (result?.key === key ? result.data : null)) : null;
  const stats =
    dataset?.find((entry) => entry.rank === rank && entry.role === role && entry.window === window)?.stats ?? null;

  function refresh() {
    const cached = cache.current.get(key);
    if (cached) {
      cached.fetchedAt = 0;
    }
    setRetry((value) => value + 1);
  }

  return { stats, dataset, loading, error, refresh };
}

function StrikerPortrait({ character, className = "" }: { character: string; className?: string }) {
  const icon = strikerIcon(character);

  return icon ? (
    <img className={`object-cover rounded-md bg-tools-graphite ${className}`} src={icon} alt="" />
  ) : (
    <span className={`grid place-items-center rounded-md bg-tools-graphite text-white/50 ${className}`}>?</span>
  );
}

function SortableHeader<Key extends string>({
  column,
  label,
  sort,
  onSort,
  alignLeft = false,
}: {
  column: Key;
  label: string;
  sort: SortState<Key>;
  onSort: (key: Key) => void;
  alignLeft?: boolean;
}) {
  const active = sort.key === column;

  return (
    <th
      scope="col"
      aria-sort={active ? (sort.descending ? "descending" : "ascending") : "none"}
      className={alignLeft ? "" : "text-center"}
    >
      <button
        className={`${alignLeft ? "inline-flex" : "inline-grid grid-cols-[13px_auto_13px]"} items-center gap-1 px-3 py-3 font-bold transition-colors hover:text-white ${active ? "text-tools-gold" : ""}`}
        onClick={() => onSort(column)}
      >
        {!alignLeft && <span aria-hidden="true" />}
        {label}
        <span className={active ? "" : "invisible"} aria-hidden="true">
          {active && !sort.descending ? <ArrowUp size={13} /> : <ArrowDown size={13} />}
        </span>
      </button>
    </th>
  );
}

function ItemTable({ items, picks, type }: { items: MetaItemStats[]; picks: number; type: "gear" | "awakening" }) {
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortState<ItemSortKey>>({ key: "picks", descending: true });
  const sorted = items
    .filter((item) => item.itemType === type && normalize(item.item).includes(normalize(search)))
    .map((item) => ({
      ...item,
      name: item.item.replace(/^(asset|name):/, ""),
      pickRate: rate(item.picks, picks),
      winRate: rate(item.wins, item.picks),
      avgPick: item.pickPositionSum === null || !item.picks ? null : item.pickPositionSum / item.picks,
    }))
    .sort((a, b) => {
      if (sort.key === "item") {
        return a.name.localeCompare(b.name) * (sort.descending ? -1 : 1);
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

  function toggleSort(key: ItemSortKey) {
    setSort((previous) => ({
      key,
      descending: previous.key === key ? !previous.descending : key !== "item" && key !== "avgPick",
    }));
  }

  return (
    <section className="overflow-hidden rounded-xl border border-white/10 bg-tools-carbon">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
        <h3 className="font-bold text-white">{type === "gear" ? "Gear" : "Awakenings"}</h3>
        <label className="flex h-9 items-center gap-2 rounded-lg border border-white/10 bg-tools-graphite px-3">
          <Search size={15} className="text-white/50" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={type === "gear" ? "Search gear" : "Search awakenings"}
            aria-label={type === "gear" ? "Search gear" : "Search awakenings"}
            className="w-32 bg-transparent text-sm text-white outline-none"
          />
        </label>
      </div>
      {sorted.length ? (
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left tabular-nums">
            <thead className="bg-tools-graphite text-white/60">
              <tr>
                <SortableHeader column="item" label="Item" sort={sort} onSort={toggleSort} alignLeft />
                <SortableHeader column="pickRate" label="Pick rate" sort={sort} onSort={toggleSort} />
                <SortableHeader column="winRate" label="Win rate" sort={sort} onSort={toggleSort} />
                {type === "awakening" && (
                  <SortableHeader column="avgPick" label="Avg. pick" sort={sort} onSort={toggleSort} />
                )}
                <SortableHeader column="picks" label="Picks" sort={sort} onSort={toggleSort} />
              </tr>
            </thead>
            <tbody>
              {sorted.map((item) => {
                const icon = AWAKENING_ICONS[item.item as Awakening];
                return (
                  <tr
                    key={item.item}
                    className="border-t border-white/5 transition-colors duration-200 hover:bg-white/5"
                  >
                    <td className="px-4 py-2">
                      <div className="flex items-center gap-2 font-semibold">
                        {icon && <img className="size-8 rounded" src={icon} alt="" />}
                        {item.name}
                      </div>
                    </td>
                    <td className="px-3 py-2 text-center">{percent(item.pickRate)}</td>
                    <td className={`px-3 py-2 text-center font-semibold ${winColor(item.winRate)}`}>
                      {percent(item.winRate)}
                    </td>
                    {type === "awakening" && (
                      <td className="px-3 py-2 text-center text-white/80">
                        {item.avgPick === null ? "—" : item.avgPick.toFixed(1)}
                      </td>
                    )}
                    <td className="px-4 py-2 text-center text-white/70">{number(item.picks)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="p-4 text-sm text-white/50">
          {search.trim() ? "No matching items." : "No recorded items for this selection."}
        </p>
      )}
    </section>
  );
}

export default function MetaPage() {
  const reduceMotion = useReducedMotion();
  const [rank, setRank] = useState<MetaRank>("Challenger+");
  const [role, setRole] = useState<MetaRole>("All");
  const [window, setWindow] = useState<MetaWindow>("patch");
  const [search, setSearch] = useState("");
  const [hideLowSamples, setHideLowSamples] = useState(false);
  const [sort, setSort] = useState<SortState<SortKey>>({ key: "winRate", descending: true });
  const [selected, setSelected] = useState<SelectedStriker | null>(null);
  const { stats, dataset, loading, error, refresh } = useMetaStats({ rank, role, window });
  const itemRole = role === "All" ? (selected?.role ?? "Forward") : role;
  const selectedCharacter = selected?.character;
  const {
    stats: items,
    loading: itemsLoading,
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
      return entry.stats.characters.map((row) => ({
        ...row,
        role: playingRole,
        matches: row.picks + row.bans,
        winRate: rate(row.wins, row.picks),
        pickRate: rate(row.pickCount, entry.stats.matches),
        banRate: rate(row.bans, entry.stats.matches),
      }));
    });
  }, [dataset, rank, role, window]);

  const sorted = rows
    .filter(
      (row) =>
        normalize(row.character).includes(normalize(search)) && (!hideLowSamples || row.matches >= LOW_SAMPLE_MATCHES),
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
    <main className="min-h-screen mx-auto max-w-350 px-4 py-8 sm:px-8 lg:py-12">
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

      <section className="rounded-xl bg-tools-carbon border border-white/10 p-4 flex flex-wrap items-end gap-4">
        <div>
          <span className="block text-xs font-bold text-white/50 mb-2">Role</span>
          <div className="isolate inline-flex h-10 rounded-lg border border-white/10 bg-tools-void p-1 gap-1">
            {ROLES.map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setRole(value)}
                disabled={role === value}
                aria-pressed={role === value}
                className={`relative flex items-center rounded-md px-3 text-sm font-semibold transition-colors duration-200 motion-reduce:transition-none disabled:cursor-default! disabled:opacity-100! ${role === value ? "text-black" : "text-white/70 enabled:hover:bg-white/10 enabled:hover:text-white"}`}
              >
                {role === value && (
                  <motion.span
                    layoutId="meta-role-selection"
                    className="pointer-events-none absolute inset-0 rounded-md"
                    initial={false}
                    animate={{
                      backgroundColor: value === "Forward" ? "#ef4444" : value === "Goalie" ? "#3b82f6" : "#f59e0b",
                    }}
                    transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 450, damping: 38 }}
                  />
                )}
                <span className="relative z-10 inline-flex items-center gap-1.5">
                  {value !== "All" && <RoleIcon role={value} selected={role === value} />}
                  {value === "All" ? "All roles" : value}
                </span>
              </button>
            ))}
          </div>
        </div>
        <label className="flex flex-col gap-2 text-xs font-bold text-white/50">
          Rank
          <select value={rank} onChange={(event) => setRank(event.target.value as MetaRank)} className={CONTROL_CLASS}>
            {RANKS.map((value) => (
              <option key={value} value={value}>
                {value === "All" ? "All ranks" : value}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-2 text-xs font-bold text-white/50">
          Period
          <select
            value={window}
            onChange={(event) => setWindow(event.target.value as MetaWindow)}
            className={CONTROL_CLASS}
          >
            {WINDOWS.map((value) => (
              <option key={value.value} value={value.value}>
                {value.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-2 text-xs font-bold text-white/50">
          Search
          <span className={`flex items-center gap-2 ${CONTROL_CLASS}`}>
            <Search size={17} className="text-white/50" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search strikers"
              aria-label="Search strikers"
              className="bg-transparent outline-none text-white text-sm w-40"
            />
          </span>
        </label>
        <label className="flex flex-col gap-2 text-xs font-bold text-white/50">
          Sample size
          <span className={`flex cursor-pointer items-center gap-2 ${CONTROL_CLASS}`}>
            <input
              type="checkbox"
              checked={hideLowSamples}
              onChange={(event) => setHideLowSamples(event.target.checked)}
              className="size-4 cursor-pointer accent-tools-gold"
            />
            Hide low samples
          </span>
        </label>
      </section>

      {loading && !stats && (
        <div className="mt-6 p-10 text-center text-white/60 rounded-xl bg-tools-carbon" role="status">
          Loading ranked statistics…
        </div>
      )}
      {error && !stats && (
        <div className="mt-6 p-10 text-center rounded-xl bg-tools-carbon" role="alert">
          <p className="text-white/70">Could not load ranked statistics.</p>
          <button className="mt-4 rounded-md bg-tools-gold px-4 py-2 text-black font-bold" onClick={refresh}>
            Try again
          </button>
        </div>
      )}
      {stats && (
        <>
          <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.95fr)]">
            <section
              aria-busy={loading}
              className={`rounded-xl border border-white/10 bg-tools-carbon overflow-hidden ${selected ? "" : "lg:col-span-2"}`}
            >
              <div className="flex items-center justify-between px-4 py-4 border-b border-white/10">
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
              {sorted.length === 0 ? (
                <p className="p-10 text-center text-white/60">No matches for this selection.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left tabular-nums whitespace-nowrap">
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
                          <td className="px-3 text-center">
                            <RoleIcon role={row.role} />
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
                          <td className={`px-3 py-2 text-center font-bold ${winColor(row.winRate)}`}>
                            {percent(row.winRate)}
                          </td>
                          <td className="px-3 py-2 text-center">{percent(row.pickRate)}</td>
                          <td className="px-3 py-2 text-center">{percent(row.banRate)}</td>
                          <td className="px-3 py-2 text-center text-white/70">
                            <span className="relative inline-block">
                              {row.matches < LOW_SAMPLE_MATCHES && (
                                <span className="absolute right-full top-1/2 mr-1.5 -translate-y-1/2">
                                  <LowSampleWarning matches={row.matches} picks={row.picks} />
                                </span>
                              )}
                              {number(row.matches)}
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
            {selected && (
              <aside className="min-w-0 space-y-4">
                <section className="flex items-center gap-3 rounded-xl border border-white/10 bg-tools-carbon p-4">
                  <StrikerPortrait character={selected.character} className="size-14" />
                  <div className="flex-1">
                    <h2 className="text-xl font-bold">{strikerName(selected.character)}</h2>
                    <p className="text-sm text-white/50">
                      {itemRole} ·{" "}
                      {number(
                        items?.characters.find((row) => row.character === selected.character)?.picks ??
                          selectedRow?.picks ??
                          0,
                      )}{" "}
                      picks
                    </p>
                  </div>
                  {itemsLoading && items && (
                    <span className="text-xs text-tools-gold" role="status">
                      Updating…
                    </span>
                  )}
                  {itemsError && items && (
                    <button className="text-xs text-tools-gold underline" onClick={refreshItems}>
                      Retry update
                    </button>
                  )}
                  <button onClick={() => setSelected(null)} className="text-sm text-white/50 hover:text-white">
                    Close
                  </button>
                </section>
                {itemsLoading && !items && (
                  <p className="p-6 text-white/60 bg-tools-carbon rounded-xl" role="status">
                    Loading loadouts…
                  </p>
                )}
                {itemsError && !items && (
                  <p className="p-6 text-white/60 bg-tools-carbon rounded-xl" role="alert">
                    Could not load item statistics.{" "}
                    <button className="text-tools-gold underline" onClick={refreshItems}>
                      Retry
                    </button>
                  </p>
                )}
                {items && (
                  <>
                    <ItemTable
                      items={items.items}
                      picks={items.characters.find((row) => row.character === selected.character)?.picks ?? 0}
                      type="gear"
                    />
                    <ItemTable
                      items={items.items}
                      picks={items.characters.find((row) => row.character === selected.character)?.picks ?? 0}
                      type="awakening"
                    />
                  </>
                )}
              </aside>
            )}
          </div>
        </>
      )}
    </main>
  );
}
