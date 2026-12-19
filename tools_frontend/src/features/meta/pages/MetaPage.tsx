import {
  type Awakening,
  CURRENT_AWAKENING_POOL,
  type Gear,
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
  X,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { rpc } from "../../common/api";
import { HomeButton } from "../../common/components/NavButtons";
import { AWAKENING_ICONS, STRIKER_METADATA } from "../../common/constants/constants";
import { MetaHistoryChart, MetaRadar } from "../components/MetaCharts";
import { GEAR_BY_ROLE, GEAR_ICONS, type PlayingRole, RANK_OPTIONS } from "../constants";
import { type TierBaseline, tierBaseline, tierLabel, tierScore } from "../metaTiers";

type SortKey = "character" | "tier" | "winRate" | "pickRate" | "banRate" | "matches";
type ItemSortKey = "item" | "tier" | "winRate" | "pickRate" | "picks";
type SortState<Key extends string> = { key: Key; descending: boolean };
type SelectedStriker = { character: string; role: PlayingRole };
type MetaRow = MetaCharacterStats & {
  role: PlayingRole;
  matches: number;
  winRate: number | null;
  pickRate: number | null;
  banRate: number | null;
  tier: number | null;
  baseline: TierBaseline;
};

const ROLES: MetaRole[] = ["All", "Forward", "Goalie"];
const WINDOWS: { value: MetaWindow; label: string }[] = [
  { value: "1d", label: "1D" },
  { value: "7d", label: "7D" },
  { value: "30d", label: "30D" },
  { value: "patch", label: "Patch" },
];
const PLAYING_ROLES: PlayingRole[] = ["Forward", "Goalie"];
const LOW_SAMPLE_MATCHES = 50;
const LOW_SAMPLE_ITEM_PICKS = 10;
const CONTROL_CLASS = "h-10 rounded-lg bg-tools-graphite border border-white/10 px-3 text-sm font-semibold text-white";

const COLUMNS: { key: SortKey; label: string }[] = [
  { key: "character", label: "Striker" },
  { key: "tier", label: "Tier" },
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
function winColor(winRate: number | null) {
  if (winRate === null) {
    return "rgb(255 255 255 / 40%)";
  }
  if (winRate > 55) {
    return "var(--color-tools-gold)";
  }
  const color = winRate < 50 ? "var(--color-tools-red-light)" : "var(--color-tools-green-light)";
  const weight = Math.min(100, Math.abs(winRate - 50) * 20);
  return `color-mix(in srgb, ${color} ${weight}%, white)`;
}

function TierBadge({ score }: { score: number | null }) {
  const tier = tierLabel(score);
  const color =
    tier === "S+" || tier === "S"
      ? "text-tools-gold bg-tools-gold/10"
      : tier === "A"
        ? "text-tools-green-light bg-tools-green/10"
        : tier === "B"
          ? "text-tools-blue bg-tools-blue/10"
          : tier === "C"
            ? "text-white/75 bg-white/5"
            : tier === "—"
              ? "text-white/40"
              : "text-tools-red-light bg-tools-red/10";

  return (
    <span className={`inline-flex min-w-10 justify-center rounded-md px-2 py-1 font-bold tabular-nums ${color}`}>
      {tier}
    </span>
  );
}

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

function LowSampleWarning({
  count,
  threshold,
  unit,
  picks,
}: {
  count: number;
  threshold: number;
  unit: "matches" | "picks";
  picks?: number;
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
              {number(count)} {unit}
              {picks !== undefined ? ` (${number(picks)} picks)` : ""}, fewer than {threshold}. Results may be
              unreliable.
            </p>
          </div>,
          position.container,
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

function StrikerDialog({
  children,
  character,
  role,
  rank,
  period,
  onClose,
}: {
  children: React.ReactNode;
  character: string;
  role: PlayingRole;
  rank: MetaRank;
  period: string;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [closing, setClosing] = useState(false);
  const reduceMotion = useReducedMotion();

  function requestClose() {
    if (reduceMotion) {
      onClose();
    } else {
      setClosing(true);
    }
  }
  const titleId = useId();
  useEffect(() => {
    const element = dialog.current;
    if (!element) {
      return;
    }
    element.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      element.close();
      document.body.style.overflow = previous;
    };
  }, []);
  return (
    <motion.dialog
      ref={dialog}
      data-closing={closing}
      initial={reduceMotion ? false : { opacity: 0, scale: 0.98, y: 12 }}
      animate={closing ? { opacity: 0, scale: 0.98, y: 12 } : { opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: reduceMotion ? 0 : 0.2, ease: "easeOut" }}
      onAnimationComplete={() => {
        if (closing) {
          onClose();
        }
      }}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        requestClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          requestClose();
        }
      }}
      className="meta-striker-dialog fixed inset-0 m-auto w-[min(96vw,1440px)] max-w-none h-[92dvh] max-h-[94dvh] overflow-y-auto rounded-2xl border border-white/15 bg-tools-void text-white shadow-2xl backdrop:bg-black/75"
    >
      <div className="sticky top-0 z-20 flex items-center gap-4 border-b border-white/10 bg-tools-carbon px-5 py-4 sm:px-7">
        <StrikerPortrait character={character} className="size-16" />
        <div className="flex-1">
          <h2 id={titleId} className="text-2xl font-extrabold">
            {strikerName(character)}
          </h2>
          <div className="mt-1 flex items-center gap-2 text-sm text-white/55">
            <RoleIcon role={role} /> {role} · {rank === "All" ? "All ranks" : rank} · {period}
          </div>
        </div>
        <button
          type="button"
          autoFocus
          aria-label="Close striker details"
          onClick={requestClose}
          className="grid size-10 place-items-center rounded-lg border border-white/10 bg-tools-graphite text-white/65 transition-colors hover:bg-white/10 hover:text-white"
        >
          <X size={20} />
        </button>
      </div>
      <div className="space-y-5 p-4 sm:p-7">{children}</div>
    </motion.dialog>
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

function ItemTable({
  items,
  picks,
  wins,
  type,
  role,
}: {
  items: MetaItemStats[];
  picks: number;
  wins: number;
  type: "gear" | "awakening";
  role: PlayingRole;
}) {
  const [search, setSearch] = useState("");
  const [hideLowSamples, setHideLowSamples] = useState(true);
  const [sort, setSort] = useState<SortState<ItemSortKey>>({ key: "pickRate", descending: true });
  const observed = items.filter((item) => item.itemType === type);
  const options = type === "gear" ? GEAR_BY_ROLE[role] : CURRENT_AWAKENING_POOL;
  const samples = options
    .map(
      (name) =>
        observed.find((item) => item.item === name) ?? {
          item: name,
          itemType: type,
          picks: 0,
          wins: 0,
          pickPositionSum: null,
        },
    )
    .map((item) => ({
      ...item,
      name: item.item.replace(/^(asset|name):/, ""),
      pickRate: rate(item.picks, picks),
      winRate: rate(item.wins, item.picks),
    }));
  const baseline = { ...tierBaseline(samples), winRate: rate(wins, picks) ?? 50 };
  const sorted = samples
    .filter(
      (item) =>
        normalize(item.item).includes(normalize(search)) && (!hideLowSamples || item.picks >= LOW_SAMPLE_ITEM_PICKS),
    )
    .map((item) => ({ ...item, tier: tierScore(item, baseline, "item") }))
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
      descending: previous.key === key ? !previous.descending : key !== "item",
    }));
  }

  return (
    <section className="overflow-hidden rounded-xl border border-white/10 bg-tools-carbon">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
        <h3 className="font-bold text-white">{type === "gear" ? "Gear" : "Awakenings"}</h3>
        <div className="flex flex-wrap items-center gap-2">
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
          <label className="flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-white/10 bg-tools-graphite px-3 text-xs font-semibold">
            <input
              type="checkbox"
              checked={hideLowSamples}
              onChange={(event) => setHideLowSamples(event.target.checked)}
              className="size-4 accent-tools-gold cursor-pointer"
            />
            Hide low samples{" "}
            {hideLowSamples && (
              <span className="text-white/50 tabular-nums">
                (
                {
                  samples.filter(
                    (item) => item.picks < LOW_SAMPLE_ITEM_PICKS && normalize(item.item).includes(normalize(search)),
                  ).length
                }{" "}
                hidden)
              </span>
            )}
          </label>
        </div>
      </div>
      {sorted.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] table-fixed text-sm text-left tabular-nums">
            <colgroup>
              <col className="w-[36%]" />
              <col className="w-[12%]" />
              <col className="w-[18%]" />
              <col className="w-[18%]" />
              <col className="w-[16%]" />
            </colgroup>
            <thead className="bg-tools-graphite text-white/60">
              <tr>
                <SortableHeader column="item" label="Item" sort={sort} onSort={toggleSort} alignLeft />
                <SortableHeader column="tier" label="Tier" sort={sort} onSort={toggleSort} />
                <SortableHeader column="winRate" label="Win rate" sort={sort} onSort={toggleSort} />
                <SortableHeader column="pickRate" label="Pick rate" sort={sort} onSort={toggleSort} />
                <SortableHeader column="picks" label="Picks" sort={sort} onSort={toggleSort} />
              </tr>
            </thead>
            <tbody>
              {sorted.map((item) => {
                const icon = type === "gear" ? GEAR_ICONS[item.item as Gear] : AWAKENING_ICONS[item.item as Awakening];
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
                    <td className="px-2 py-2 text-center">
                      <TierBadge score={item.tier} />
                    </td>
                    <td className="px-3 py-2 text-center font-semibold" style={{ color: winColor(item.winRate) }}>
                      {percent(item.winRate)}
                    </td>
                    <td className="px-3 py-2 text-center">{percent(item.pickRate)}</td>
                    <td className="px-4 py-2 text-center align-middle text-white/70">
                      <span className="relative inline-flex items-center">
                        {item.picks < LOW_SAMPLE_ITEM_PICKS && (
                          <span className="absolute right-full top-1/2 mr-1.5 flex -translate-y-1/2 items-center">
                            <LowSampleWarning count={item.picks} threshold={LOW_SAMPLE_ITEM_PICKS} unit="picks" />
                          </span>
                        )}
                        {number(item.picks)}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="p-4 text-sm text-white/50">
          {search.trim() || hideLowSamples
            ? "No items match the current filters."
            : "No recorded items for this selection."}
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
        matches: row.picks + row.bans,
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
        <div>
          <span className="block text-xs font-bold text-white/50 mb-2">Rank</span>
          <div className="isolate flex flex-wrap items-center gap-1 rounded-lg border border-white/10 bg-tools-void p-1">
            {RANK_OPTIONS.map(({ rank: value, icons }) => (
              <button
                key={value}
                type="button"
                disabled={rank === value}
                aria-pressed={rank === value}
                aria-label={value === "All" ? "All ranks" : value}
                title={value === "All" ? "All ranks" : value}
                onClick={() => setRank(value)}
                className={`relative flex h-8 min-w-9 items-center justify-center rounded-md px-1 transition-colors duration-200 disabled:cursor-default! disabled:opacity-100! ${rank === value ? "text-tools-gold" : "enabled:hover:bg-white/10"}`}
              >
                {rank === value && (
                  <motion.span
                    layoutId="meta-rank-selection"
                    className="pointer-events-none absolute inset-0 rounded-md bg-tools-gold/20 ring-1 ring-tools-gold"
                    transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 450, damping: 38 }}
                  />
                )}
                <span className="relative z-10 flex items-center">
                  {icons.length ? (
                    icons.map((icon) => <img key={icon} src={icon} alt="" className="size-7 object-contain" />)
                  ) : (
                    <span className="px-1 text-xs font-bold">All</span>
                  )}
                </span>
              </button>
            ))}
          </div>
        </div>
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
            Hide low samples{" "}
            {hideLowSamples && (
              <span className="text-white/50 tabular-nums">
                (
                {
                  rows.filter(
                    (row) => row.matches < LOW_SAMPLE_MATCHES && normalize(row.character).includes(normalize(search)),
                  ).length
                }{" "}
                hidden)
              </span>
            )}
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
              className="rounded-xl border border-white/10 bg-tools-carbon overflow-hidden lg:col-span-2"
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
                          <td className="px-3 py-2 text-center align-middle text-white/70">
                            <span className="relative inline-flex items-center">
                              {row.matches < LOW_SAMPLE_MATCHES && (
                                <span className="absolute right-full top-1/2 mr-1.5 flex -translate-y-1/2 items-center">
                                  <LowSampleWarning
                                    count={row.matches}
                                    threshold={LOW_SAMPLE_MATCHES}
                                    unit="matches"
                                    picks={row.picks}
                                  />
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
              <StrikerDialog
                character={selected.character}
                role={itemRole}
                rank={rank}
                period={WINDOWS.find((option) => option.value === window)?.label ?? window}
                onClose={() => setSelected(null)}
              >
                <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
                  {selectedRow && (
                    <div className="min-w-0 space-y-4">
                      <MetaRadar values={selectedRow} baseline={selectedRow.baseline} />
                      <MetaHistoryChart
                        loading={!items && !itemsError}
                        history={
                          itemDataset?.find(
                            (entry) => entry.rank === rank && entry.role === itemRole && entry.window === "patch",
                          )?.stats.history ?? []
                        }
                      />
                    </div>
                  )}
                  <div className="min-w-0 space-y-5">
                    {!items && !itemsError && (
                      <div className="grid gap-5" role="status" aria-label="Loading loadouts">
                        {["Gear", "Awakenings"].map((label) => (
                          <section key={label} className="rounded-xl border border-white/10 bg-tools-carbon p-4">
                            <h3 className="font-bold mb-4">{label}</h3>
                            <div className="space-y-3 animate-pulse motion-reduce:animate-none">
                              {Array.from({ length: 5 }, (_, i) => (
                                <div key={i} className="h-11 rounded-md bg-white/5" />
                              ))}
                            </div>
                          </section>
                        ))}
                      </div>
                    )}
                    {itemsError && (
                      <button className="text-tools-gold underline" onClick={refreshItems}>
                        Retry loadouts
                      </button>
                    )}
                    {items && (
                      <motion.div
                        initial={reduceMotion ? false : { opacity: 0, y: 5 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.2 }}
                        className="grid gap-5 items-start"
                      >
                        {(["gear", "awakening"] as const).map((type) => (
                          <ItemTable
                            key={`${selected.character}-${itemRole}-${type}`}
                            items={items.items}
                            picks={selectedRow?.picks ?? 0}
                            wins={selectedRow?.wins ?? 0}
                            role={itemRole}
                            type={type}
                          />
                        ))}
                      </motion.div>
                    )}
                  </div>
                </div>
              </StrikerDialog>
            )}
          </div>
        </>
      )}
    </main>
  );
}
