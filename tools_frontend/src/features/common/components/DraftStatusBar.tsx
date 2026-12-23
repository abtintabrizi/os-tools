import { DraftAction, type SequenceStep, Team } from "@os-tools/shared";

export function DraftStatusBar({
  bothReady,
  countdownLeft,
  hasActions,
  done,
  currentSeqStep,
  currentTeam,
  isMyTurn,
  threeColumns = false,
}: {
  bothReady: boolean;
  countdownLeft: number;
  hasActions: boolean;
  done: boolean;
  currentSeqStep: SequenceStep | null;
  currentTeam: string | null;
  isMyTurn: boolean;
  threeColumns?: boolean;
}) {
  const blueBadgeClass = "bg-tools-blue-dim text-tools-blue";
  const redBadgeClass = "bg-tools-red-dim text-tools-red";

  return (
    <div
      className={`py-3 px-6 bg-tools-carbon border-b border-white/7 items-center h-13 shrink-0 ${threeColumns ? "grid grid-cols-3" : "flex justify-center"}`}
    >
      {threeColumns && <div />}
      <div className={`flex items-center gap-3 ${threeColumns ? "justify-center" : ""}`}>
        {!bothReady ? (
          <span className="font-mono text-sm tracking-widest">Waiting for both teams to ready up</span>
        ) : countdownLeft > 0 && !hasActions ? (
          <span className="font-mono text-sm tracking-widest">
            Starting in <strong className="text-tools-gold">{countdownLeft}</strong>
          </span>
        ) : done ? (
          <>
            <span className="font-mono text-sm tracking-widest">Draft complete</span>
            <span className="font-mono text-sm tracking-widest py-0.75 px-2.5 rounded uppercase bg-tools-gold/10 text-tools-gold">
              Done
            </span>
          </>
        ) : currentSeqStep ? (
          <>
            <span
              className={`font-mono text-xs font-bold tracking-widest uppercase py-1 px-2.5 rounded ${currentSeqStep.team === Team.Blue ? blueBadgeClass : redBadgeClass}`}
            >
              {currentSeqStep.team === Team.Blue ? "Blue" : "Red"}
            </span>
            <span className="font-mono text-sm tracking-widest">
              <strong>{currentTeam}</strong>
              {isMyTurn ? " — Your turn to" : " is choosing their"}
            </span>
            <span
              className={`font-mono text-xs tracking-widest py-0.75 px-2.5 rounded uppercase ${
                currentSeqStep.action === DraftAction.Ban
                  ? "bg-tools-red/12 text-tools-red-light"
                  : "bg-tools-green/10 text-tools-green-light"
              }`}
            >
              {currentSeqStep.action.toUpperCase()}
            </span>
          </>
        ) : null}
      </div>
      {threeColumns && <div />}
    </div>
  );
}
