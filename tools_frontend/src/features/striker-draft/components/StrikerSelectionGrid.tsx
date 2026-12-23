import { DraftAction, Striker, type StrikerDraftAction, Team } from "@os-tools/shared";

import { STRIKER_METADATA } from "../../common/constants/constants";

export function StrikerSelectionGrid({
  actions,
  bannedSet,
  pickedSet,
  pending,
  isMyTurn,
  isBanning,
  side,
  blueName,
  redName,
  onSelect,
}: {
  actions: StrikerDraftAction[];
  bannedSet: ReadonlySet<Striker | null>;
  pickedSet: ReadonlySet<Striker | null>;
  pending: string | null;
  isMyTurn: boolean;
  isBanning: boolean;
  side: Team | null;
  blueName: string;
  redName: string;
  onSelect: (striker: Striker) => void;
}) {
  return (
    <div className="grid grid-cols-6 gap-2 w-full max-w-xl">
      {Object.values(Striker)
        .sort((a, b) => {
          return a.localeCompare(b);
        })
        .map((name) => {
          const striker = STRIKER_METADATA[name];
          const isBanned = bannedSet.has(name);
          const isPicked = pickedSet.has(name);
          const isAvailable = !isBanned && !isPicked;
          const isSelected = pending === name;
          const clickable = isAvailable && isMyTurn;
          const pickAction = isPicked ? actions.find((a) => a.striker === name && a.action === DraftAction.Pick) : null;

          const cardClass = [
            "relative rounded-lg overflow-hidden border-2 transition-all duration-200 aspect-square",
            clickable
              ? isSelected
                ? isBanning
                  ? "cursor-pointer border-tools-red scale-[1.05]"
                  : "cursor-pointer border-tools-green scale-[1.05]"
                : isBanning
                  ? "cursor-pointer border-tools-red/30 hover:border-tools-red/60 hover:scale-[1.03] animate-[pulseBorderRed_2s_infinite]"
                  : "cursor-pointer border-tools-green/30 hover:border-tools-green/60 hover:scale-[1.03] animate-[pulseBorderGreen_2s_infinite]"
              : isBanned
                ? "!cursor-default opacity-25 border-tools-red/10 grayscale"
                : isPicked
                  ? pickAction?.team === Team.Blue
                    ? "!cursor-default border-tools-blue/70"
                    : "!cursor-default border-tools-red/70"
                  : side === Team.Spectator
                    ? "!cursor-default border-white/7"
                    : "!cursor-default border-white/7 opacity-60",
          ].join(" ");

          return (
            <button key={name} className={cardClass} onClick={() => onSelect(name)} disabled={!clickable}>
              <img src={striker.icon} alt={name} className="absolute inset-0 w-full h-full object-cover" />
              <div className="absolute inset-0 bg-linear-to-t from-black/70 to-transparent" />
              {isPicked && pickAction && (
                <div className="absolute top-1 right-1">
                  <span
                    className={`font-mono text-xs font-bold tracking-widest uppercase px-1.5 py-0.5 rounded ${
                      pickAction.team === Team.Blue ? "bg-tools-blue/70 text-white" : "bg-tools-red/70 text-white"
                    }`}
                  >
                    {pickAction.team === Team.Blue ? blueName : redName}
                  </span>
                </div>
              )}
              <div className="absolute bottom-0 left-0 right-0 px-1 pb-1">
                <span
                  className={`text-xs font-semibold leading-tight block text-center ${isBanned ? "line-through text-white/40" : "text-white"}`}
                >
                  {name}
                </span>
              </div>
            </button>
          );
        })}
    </div>
  );
}
