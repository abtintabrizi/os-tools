import { type CommonState, type SequenceStep, Team } from "@os-tools/shared";

import { BackButton, HomeButton } from "./NavButtons";
import { StepTracker } from "./StepTracker";

export function DraftHeader({
  state,
  side,
  sequence,
  isReplay,
}: {
  state: CommonState;
  side: Team;
  sequence: readonly SequenceStep[];
  isReplay: boolean;
}) {
  const { blueName, redName, step, done } = state;
  const blueBadgeClass = "bg-tools-blue-dim text-tools-blue";
  const redBadgeClass = "bg-tools-red-dim text-tools-red";

  function watchReplay() {
    const url = new URL(window.location.href);
    url.searchParams.delete("side");
    url.searchParams.set("replay", "1");
    window.location.assign(url.toString());
  }

  function sideLabel() {
    if (side === Team.Blue) {
      return blueName;
    }
    if (side === Team.Red) {
      return redName;
    }

    return "Spectating";
  }

  return (
    <header className="grid grid-cols-3 px-6 border-b border-white/7 bg-tools-void/70 h-16 items-center shrink-0">
      <div className="flex items-center gap-3">
        <BackButton />
        <HomeButton />
        <div className="w-px h-4 bg-white/15" />
        {side !== Team.Spectator && (
          <span
            className={`font-mono text-xs font-bold tracking-widest uppercase py-1 px-2.5 rounded ${side === Team.Blue ? blueBadgeClass : redBadgeClass}`}
          >
            {side === Team.Blue ? "Blue" : "Red"}
          </span>
        )}
        <span className="text-sm font-bold">{sideLabel()}</span>
      </div>

      <div className="flex items-center justify-center">
        <StepTracker step={step} sequence={sequence} done={done} />
      </div>

      <div className="flex justify-end items-center gap-3">
        {done && !isReplay && state.replayEvents?.length ? (
          <button
            type="button"
            onClick={watchReplay}
            className="font-mono text-xs tracking-widest uppercase px-3 py-1.5 rounded border border-tools-gold/40 text-tools-gold bg-tools-gold/6 hover:bg-tools-gold/14 transition"
          >
            Watch Replay
          </button>
        ) : null}
        <span className="text-sm tracking-wider font-bold">
          {blueName} vs {redName}
        </span>
      </div>
    </header>
  );
}
