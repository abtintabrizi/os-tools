import { useState } from "react";
import { useOutletContext } from "react-router-dom";

import { LowSampleWarning } from "../components/LowSampleWarning";
import { RoleIcon } from "../components/MetaBadges";
import { StrikerPortrait } from "../components/StrikerPortrait";
import { StrikerTierHelp } from "../components/StrikerTierHelp";
import { StrikerViewHeader } from "../components/StrikerViewHeader";
import { LOW_SAMPLE_STRIKER_PICKS } from "../constants";
import { number, percent, strikerName, winColor } from "../formatters";
import { Tier, TIER_STYLES, tierLabel } from "../metaTiers";
import type { MetaRow, MetaStrikerView } from "../types";

export default function MetaTierlistPage() {
  const view = useOutletContext<MetaStrikerView>();
  const [detailed, setDetailed] = useState(false);
  const rows = [...view.sorted].sort(
    (a, b) => (b.winRate ?? -Infinity) - (a.winRate ?? -Infinity) || b.picks - a.picks,
  );
  const tiers = Object.values(Tier).filter((tier) => tier !== Tier.Unranked || rows.some((row) => row.tier === null));

  return (
    <section
      aria-busy={view.loading}
      className="min-w-0 overflow-hidden rounded-xl border border-white/10 bg-tools-carbon"
    >
      <StrikerViewHeader title="Striker tierlist" view={view} help={<StrikerTierHelp />}>
        <label className="flex min-h-9 cursor-pointer items-center gap-2 rounded-lg border border-white/10 bg-tools-graphite px-3 py-2 text-xs font-semibold">
          <input
            type="checkbox"
            checked={detailed}
            onChange={(event) => setDetailed(event.target.checked)}
            className="size-4 shrink-0 cursor-pointer accent-tools-gold"
          />
          Detailed view
        </label>
      </StrikerViewHeader>
      {rows.length === 0 ? (
        <p className="p-10 text-center text-white/60">No matches for this selection.</p>
      ) : (
        <div className="divide-y divide-white/10">
          {tiers.map((tier) => {
            const strikers = rows.filter((row) => tierLabel(row.tier) === tier);

            return (
              <div key={tier} className={`flex min-w-0 ${detailed ? "min-h-24" : "min-h-18"}`}>
                <div
                  className={`grid w-14 shrink-0 place-items-center border-r border-white/10 text-xl font-extrabold sm:w-20 ${detailed ? "sm:text-3xl" : "sm:text-2xl"} ${TIER_STYLES[tier]}`}
                >
                  {tier}
                </div>
                <div className={`flex min-w-0 flex-1 flex-wrap items-center gap-2 ${detailed ? "p-3" : "p-1.5"}`}>
                  {strikers.length === 0 && <span className="px-3 text-sm text-white/35">—</span>}
                  {strikers.map((row) => (
                    <TierlistStriker
                      key={`${row.character}-${row.role}`}
                      row={row}
                      detailed={detailed}
                      onSelect={() => view.openStriker(row)}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

function TierlistStriker({ row, detailed, onSelect }: { row: MetaRow; detailed: boolean; onSelect: () => void }) {
  return (
    <div
      className={`relative shrink-0 rounded-lg border border-white/10 bg-tools-graphite transition-colors hover:border-tools-gold/50 ${detailed ? "w-26" : "w-15"}`}
    >
      <button
        type="button"
        className={`flex w-full flex-col items-center text-center ${detailed ? "gap-1.5 p-2" : "p-px"}`}
        onClick={onSelect}
        aria-label={`View ${strikerName(row.character)} ${row.role} statistics`}
        title={`${strikerName(row.character)} · ${row.role}`}
      >
        <div className="relative">
          <StrikerPortrait character={row.character} className="size-14" />
          <span
            className={`absolute grid size-5 place-items-center rounded border border-white/15 bg-tools-void ${detailed ? "-bottom-1 -right-1" : "bottom-0 right-0"}`}
          >
            <RoleIcon role={row.role} size={14} />
          </span>
        </div>
        {detailed && (
          <>
            <span className="max-w-full truncate text-xs font-bold">{strikerName(row.character)}</span>
            <span className="text-xs font-bold tabular-nums" style={{ color: winColor(row.winRate) }}>
              {percent(row.winRate)}
            </span>
            <span className="text-[10px] text-white/50 tabular-nums">{number(row.picks)} picks</span>
          </>
        )}
      </button>
      {row.picks < LOW_SAMPLE_STRIKER_PICKS && (
        <div
          className={`absolute grid size-5 place-items-center rounded border border-tools-gold/35 bg-tools-void ${detailed ? "right-1 top-1" : "left-0.5 top-0.5"}`}
        >
          <LowSampleWarning count={row.picks} threshold={LOW_SAMPLE_STRIKER_PICKS} size={12} />
        </div>
      )}
    </div>
  );
}
