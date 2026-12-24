import type { MetaHistoryPoint, MetaRank, MetaStats } from "@os-tools/shared";
import { motion, useReducedMotion } from "motion/react";

import type { PlayingRole } from "../constants";
import type { MetaRow, SelectedStriker } from "../types";
import { ItemTable } from "./ItemTable";
import { MetaHistoryChart, MetaRadar } from "./MetaCharts";
import { StrikerDialog } from "./StrikerDialog";
import { StrikerMatchups } from "./StrikerMatchups";

export function StrikerDetails({
  selected,
  selectedRow,
  itemRole,
  rank,
  period,
  items,
  itemsError,
  refreshItems,
  history,
  onClose,
}: {
  selected: SelectedStriker;
  selectedRow?: MetaRow;
  itemRole: PlayingRole;
  rank: MetaRank;
  period: string;
  items: MetaStats | null;
  itemsError: boolean;
  refreshItems: () => void;
  history: MetaHistoryPoint[];
  onClose: () => void;
}) {
  const reduceMotion = useReducedMotion();

  return (
    <StrikerDialog character={selected.character} role={itemRole} rank={rank} period={period} onClose={onClose}>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        {selectedRow && (
          <div className="min-w-0 space-y-4">
            <MetaHistoryChart loading={!items && !itemsError} history={history} />
            <MetaRadar row={selectedRow} />
            {items && (
              <StrikerMatchups
                rank={rank}
                period={period}
                character={selected.character}
                role={itemRole}
                matchups={items.matchups ?? []}
              />
            )}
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
  );
}
