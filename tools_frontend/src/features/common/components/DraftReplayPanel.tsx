import type { MapDraftAction, ReplayEvent, StrikerDraftAction } from "@os-tools/shared";

import type { useDraftReplay } from "../hooks/useDraftReplay";
import { ReplayControls } from "./ReplayControls";
import { ReplayTimeline } from "./ReplayTimeline";

export function DraftReplayPanel({
  events,
  actions,
  playback,
}: {
  events: ReplayEvent[];
  actions: (MapDraftAction | StrikerDraftAction)[];
  playback: ReturnType<typeof useDraftReplay>;
}) {
  return (
    <>
      <ReplayTimeline
        events={events}
        actions={actions}
        elapsedMs={playback.elapsedMs}
        durationMs={playback.durationMs}
      />
      <ReplayControls
        playing={playback.playing}
        onTogglePlaying={playback.togglePlaying}
        onRestart={playback.restart}
        onPreviousAction={playback.previousAction}
        onNextAction={playback.nextAction}
        hasPreviousAction={playback.hasPreviousAction}
        hasNextAction={playback.hasNextAction}
      />
    </>
  );
}
