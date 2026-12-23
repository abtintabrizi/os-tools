import { type Awakening, CURRENT_AWAKENING_POOL, type Gear, type MetaItemStats } from "@os-tools/shared";
import { useState } from "react";

import { AWAKENING_ICONS } from "../../common/constants/constants";
import { GEAR_BY_ROLE, GEAR_ICONS, LOW_SAMPLE_ITEM_PICKS, type PlayingRole } from "../constants";
import { normalize, number, percent, rate, winColor } from "../formatters";
import { tierBaseline, tierScore } from "../metaTiers";
import type { ItemSortKey, SortState } from "../types";
import { LowSampleWarning } from "./LowSampleWarning";
import { TierBadge } from "./MetaBadges";
import { SortableHeader } from "./SortableHeader";
import { TableFilters } from "./TableFilters";

export function ItemTable({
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
        <TableFilters
          searchLabel={type === "gear" ? "Search gear" : "Search awakenings"}
          search={search}
          setSearch={setSearch}
          hideLowSamples={hideLowSamples}
          setHideLowSamples={setHideLowSamples}
          hiddenCount={
            samples.filter(
              (item) => item.picks < LOW_SAMPLE_ITEM_PICKS && normalize(item.item).includes(normalize(search)),
            ).length
          }
        />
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
                            <LowSampleWarning count={item.picks} threshold={LOW_SAMPLE_ITEM_PICKS} />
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
