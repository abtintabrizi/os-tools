import { DraftAction, type GameMap, type MapDraftAction } from "@os-tools/shared";

import { MAP_METADATA } from "../../common/constants/constants";
import type { MapStatus } from "../types";

export function MapSelectionGrid({
  maps,
  actions,
  mapStatuses,
  isMyTurn,
  isBanning,
  pending,
  onSelect,
}: {
  maps: GameMap[];
  actions: MapDraftAction[];
  mapStatuses: Record<string, MapStatus>;
  isMyTurn: boolean;
  isBanning: boolean;
  pending: string | null;
  onSelect: (map: GameMap) => void;
}) {
  return (
    <div className="grid w-full min-w-0 grid-cols-4 gap-3 mb-3">
      {maps.map((map) => {
        const status = mapStatuses[map];
        const isDecider = status === "decider";
        const clickable = status === "available" && isMyTurn;
        const isPick = status.startsWith("picked-");
        const gameNum = isPick ? status.replace("picked-g", "") : null;
        const image = MAP_METADATA[map]?.blurredImage;
        const pickAction = isPick ? actions.find((a) => a.map === map && a.action === DraftAction.Pick) : null;
        const pickTeam = pickAction?.team ?? null;
        const banTeam =
          status === "banned"
            ? (actions.find((a) => a.map === map && a.action === DraftAction.Ban)?.team ?? null)
            : null;

        const isSelected = pending === map;

        const cardClass = [
          "relative min-w-0 rounded-lg overflow-hidden border-2 transition-all duration-200 aspect-video",
          clickable
            ? isSelected
              ? isBanning
                ? "cursor-pointer border-tools-red scale-[1.03]"
                : "cursor-pointer border-tools-green scale-[1.03]"
              : isBanning
                ? "cursor-pointer border-tools-red/40 animate-[pulseBorderRed_2s_infinite] hover:border-tools-red/70 hover:scale-[1.03]"
                : "cursor-pointer border-tools-green/40 animate-[pulseBorderGreen_2s_infinite] hover:border-tools-green/70 hover:scale-[1.03]"
            : status === "banned"
              ? "!cursor-default opacity-40 border-tools-red/20 grayscale"
              : isPick
                ? "!cursor-default border-tools-green/30"
                : isDecider
                  ? "!cursor-default border-tools-gold/50"
                  : "!cursor-default border-white/7",
        ].join(" ");

        return (
          <button key={map} className={cardClass} onClick={() => onSelect(map)} disabled={!clickable}>
            {image && <img src={image} alt={map} className="w-full h-full object-cover" />}
            <div className="absolute inset-0 bg-linear-to-t from-black/70 to-transparent" />
            {isPick && pickTeam && (
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="font-mono text-sm font-bold tracking-widest uppercase bg-tools-green/20 text-tools-green-light px-2.5 py-1 rounded">
                  {pickTeam} · G{gameNum}
                </span>
              </div>
            )}
            {status === "banned" && banTeam && (
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="font-mono text-sm font-bold tracking-widest uppercase bg-tools-red/20 text-tools-red-light px-2.5 py-1 rounded">
                  {banTeam} · Banned
                </span>
              </div>
            )}
            {isDecider && (
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="font-mono text-sm font-bold tracking-widest uppercase bg-tools-gold/20 text-tools-gold px-2.5 py-1 rounded">
                  Decider · G3
                </span>
              </div>
            )}
            <div className="absolute bottom-0 left-0 right-0 p-2">
              <span className="font-semibold leading-tight line-through text-tools-red-light">
                {status === "banned" ? map : ""}
              </span>
              {status !== "banned" && <span className="font-semibold leading-tight">{map}</span>}
            </div>
          </button>
        );
      })}
    </div>
  );
}
