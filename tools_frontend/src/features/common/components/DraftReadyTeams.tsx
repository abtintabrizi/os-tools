import { Team } from "@os-tools/shared";

export function DraftReadyTeams({
  blueName,
  redName,
  readyBlue,
  readyRed,
  side,
  onReady,
}: {
  blueName: string;
  redName: string;
  readyBlue: boolean;
  readyRed: boolean;
  side: Team | null;
  onReady: () => void;
}) {
  const blueBadgeClass = "bg-tools-blue-dim text-tools-blue";
  const redBadgeClass = "bg-tools-red-dim text-tools-red";

  return (
    <div className="flex gap-6">
      <div className="flex flex-col items-center gap-3 w-26">
        <span className={`font-mono text-xs font-bold tracking-widest uppercase py-1 px-2.5 rounded ${blueBadgeClass}`}>
          Blue
        </span>
        <span className="font-mono text-sm font-bold max-w-full truncate">{blueName}</span>
        {readyBlue ? (
          <span className="font-mono text-xs tracking-widest uppercase text-tools-green-light bg-tools-green/10 px-3 py-1.5 rounded border border-tools-green/20">
            Ready
          </span>
        ) : side === Team.Blue ? (
          <button
            onClick={onReady}
            className="font-mono text-xs tracking-widest uppercase px-4 py-1.5 rounded border border-tools-blue/40 text-tools-blue hover:border-tools-blue/70 hover:bg-tools-blue/10 transition"
          >
            Ready up
          </button>
        ) : (
          <span className="font-mono text-xs tracking-widest uppercase text-white/25 px-3 py-1.5">Not ready</span>
        )}
      </div>

      <div className="w-px bg-white/7 self-stretch" />

      <div className="flex flex-col items-center gap-3 w-26">
        <span className={`font-mono text-xs font-bold tracking-widest uppercase py-1 px-2.5 rounded ${redBadgeClass}`}>
          Red
        </span>
        <span className="font-mono text-sm font-bold max-w-full truncate">{redName}</span>
        {readyRed ? (
          <span className="font-mono text-xs tracking-widest uppercase text-tools-green-light bg-tools-green/10 px-3 py-1.5 rounded border border-tools-green/20">
            Ready
          </span>
        ) : side === Team.Red ? (
          <button
            onClick={onReady}
            className="font-mono text-xs tracking-widest uppercase px-4 py-1.5 rounded border border-tools-red/40 text-tools-red hover:border-tools-red/70 hover:bg-tools-red/10 transition"
          >
            Ready up
          </button>
        ) : (
          <span className="font-mono text-xs tracking-widest uppercase text-white/25 px-3 py-1.5">Not ready</span>
        )}
      </div>
    </div>
  );
}
