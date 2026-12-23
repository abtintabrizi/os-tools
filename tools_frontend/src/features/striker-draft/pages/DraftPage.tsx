import { DraftAction, Striker, STRIKER_SEQUENCE, Team } from "@os-tools/shared";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { DraftCountdown } from "../../common/components/DraftCountdown";
import { DraftHeader } from "../../common/components/DraftHeader";
import { DraftReadyTeams } from "../../common/components/DraftReadyTeams";
import { DraftReplayPanel } from "../../common/components/DraftReplayPanel";
import { DraftStatusBar } from "../../common/components/DraftStatusBar";
import { DraftTeamSidebar } from "../../common/components/DraftTeamSidebar";
import LoadingScreen from "../../common/components/LoadingScreen";
import { useDraftReplay } from "../../common/hooks/useDraftReplay";
import { useDraftTimer } from "../../common/hooks/useDraftTimer";
import ErrorScreen from "../../map-drafter/components/ErrorScreen";
import { DraftMatchPreview } from "../components/DraftMatchPreview";
import { SidebarCard } from "../components/SidebarCard";
import { StrikerSelectionGrid } from "../components/StrikerSelectionGrid";
import { StrikerSpectatorBar } from "../components/StrikerSpectatorBar";
import { useStrikerDraftContext } from "../context/StrikerDraftContext";
import type { IndexedStep } from "../types";

export default function DraftPage() {
  const {
    state: completedState,
    side,
    loading,
    error,
    handleAction,
    handlePending,
    handleReady,
  } = useStrikerDraftContext();
  const isReplay = new URLSearchParams(window.location.search).get("replay") === "1";
  const replay = useDraftReplay(completedState, isReplay);
  const { state } = replay;
  const { timeLeft, countdownLeft } = useDraftTimer(state);
  const [showNoBanModal, setShowNoBanModal] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (!params.get("room") || (!params.get("side") && params.get("replay") !== "1")) {
      navigate("/striker-draft", { replace: true });
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) {
    return <LoadingScreen message="Connecting to draft..." />;
  }
  if (!state) {
    return <ErrorScreen message={error ?? "Room not found. Check your link."} />;
  }

  const bothReady = state.readyBlue && state.readyRed;
  const { step, done, actions, blueName, redName, map, awakenings } = state;

  const currentSeqStep = !done && step < STRIKER_SEQUENCE.length ? STRIKER_SEQUENCE[step] : null;
  const currentTeam = currentSeqStep ? (currentSeqStep.team === Team.Blue ? blueName : redName) : null;
  const isMyTurn = currentSeqStep !== null && currentSeqStep.team === side;
  const isBanning = currentSeqStep?.action === DraftAction.Ban;

  const pending =
    isReplay && currentSeqStep
      ? currentSeqStep.team === Team.Blue
        ? state.pendingBlue
        : state.pendingRed
      : side === Team.Blue
        ? state.pendingBlue
        : side === Team.Red
          ? state.pendingRed
          : null;

  const bannedSet = new Set(actions.filter((a) => a.action === DraftAction.Ban).map((a) => a.striker));
  const pickedSet = new Set(actions.filter((a) => a.action === DraftAction.Pick).map((a) => a.striker));

  const blueSeqSteps: IndexedStep[] = STRIKER_SEQUENCE.map((s, i) => ({
    ...s,
    globalIdx: i,
  })).filter((s) => s.team === Team.Blue);
  const redSeqSteps: IndexedStep[] = STRIKER_SEQUENCE.map((s, i) => ({
    ...s,
    globalIdx: i,
  })).filter((s) => s.team === Team.Red);

  function handleStrikerClick(name: Striker) {
    if (!isMyTurn || bannedSet.has(name) || pickedSet.has(name)) {
      return;
    }
    handlePending(name);
  }

  async function handleConfirm() {
    const selected = Object.values(Striker).find((striker) => striker === pending);
    if (!selected) {
      return;
    }
    await handleAction(selected);
  }

  return (
    <div className="h-dvh flex flex-col overflow-hidden">
      {error && (
        <p role="alert" className="shrink-0 bg-tools-void px-6 py-2 text-tools-red">
          {error}
        </p>
      )}
      <DraftHeader state={state} side={side} sequence={STRIKER_SEQUENCE} isReplay={isReplay} />
      <DraftStatusBar
        bothReady={bothReady}
        countdownLeft={countdownLeft}
        hasActions={actions.length > 0}
        done={done}
        currentSeqStep={currentSeqStep}
        currentTeam={currentTeam}
        isMyTurn={isMyTurn}
      />

      {/* Main body */}
      <div className="flex flex-row flex-1 min-h-0 overflow-hidden">
        <DraftTeamSidebar team={Team.Blue} name={blueName}>
          {blueSeqSteps.map((s, i) => (
            <SidebarCard key={s.globalIdx} step={s} cardIndex={i} isBlue timeLeft={timeLeft} state={state} />
          ))}
        </DraftTeamSidebar>

        {/* Center */}
        <div className="flex flex-col flex-1 min-h-0 min-w-0 overflow-hidden">
          <div className="flex-1 p-5 flex flex-col min-h-0 overflow-y-auto">
            {!bothReady ? (
              /* Ready up */
              <div className="flex-1 flex flex-col items-center justify-center gap-6">
                <DraftMatchPreview map={map} awakenings={awakenings} />
                <DraftReadyTeams
                  blueName={blueName}
                  redName={redName}
                  readyBlue={state.readyBlue}
                  readyRed={state.readyRed}
                  side={side}
                  onReady={handleReady}
                />
              </div>
            ) : countdownLeft > 0 && actions.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center gap-6">
                <DraftMatchPreview map={map} awakenings={awakenings} />
                <DraftCountdown countdownLeft={countdownLeft} />
              </div>
            ) : (
              /* Drafting / Done */
              <div className="flex flex-col items-center gap-4">
                <DraftMatchPreview map={map} awakenings={awakenings} />
                <StrikerSelectionGrid
                  actions={actions}
                  bannedSet={bannedSet}
                  pickedSet={pickedSet}
                  pending={pending}
                  isMyTurn={isMyTurn}
                  isBanning={isBanning}
                  side={side}
                  blueName={blueName}
                  redName={redName}
                  onSelect={handleStrikerClick}
                />

                {isMyTurn && currentSeqStep && (
                  <StrikerDraftActions
                    isBanning={isBanning}
                    pending={pending}
                    onNoBan={() => setShowNoBanModal(true)}
                    onConfirm={handleConfirm}
                  />
                )}

                {showNoBanModal && (
                  <NoBanDialog
                    onCancel={() => setShowNoBanModal(false)}
                    onConfirm={async () => {
                      setShowNoBanModal(false);
                      await handleAction(null);
                    }}
                  />
                )}
              </div>
            )}
          </div>

          {side === Team.Spectator && (
            <>
              {isReplay && state.replayEvents?.length ? (
                <DraftReplayPanel
                  events={state.replayEvents}
                  actions={completedState?.actions ?? []}
                  playback={replay}
                />
              ) : null}
              <StrikerSpectatorBar timeLeft={timeLeft} countdownLeft={countdownLeft} state={state} />
            </>
          )}
        </div>

        <DraftTeamSidebar team={Team.Red} name={redName}>
          {redSeqSteps.map((s, i) => (
            <SidebarCard key={s.globalIdx} step={s} cardIndex={i} isBlue={false} timeLeft={timeLeft} state={state} />
          ))}
        </DraftTeamSidebar>
      </div>
    </div>
  );
}

function NoBanDialog({ onCancel, onConfirm }: { onCancel: () => void; onConfirm: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="bg-tools-carbon border border-white/10 rounded-xl p-6 flex flex-col gap-4 w-80">
        <p className="font-mono text-sm text-white/80 text-center leading-relaxed">
          Are you sure you want to pass your ban?
        </p>
        <div className="flex gap-3">
          <button
            className="flex-1 py-2 border border-white/10 rounded-lg font-mono text-xs tracking-widest uppercase text-white/40 hover:border-white/20 hover:text-white/60 transition"
            onClick={onCancel}
          >
            Cancel
          </button>
          <button
            className="flex-1 py-2 border border-tools-red/30 rounded-lg font-mono text-xs tracking-widest uppercase text-tools-red-light bg-tools-red/10 enabled:hover:bg-tools-red/20 enabled:hover:border-tools-red/50 transition"
            onClick={onConfirm}
          >
            Confirm
          </button>
        </div>
      </div>
    </div>
  );
}

function StrikerDraftActions({
  isBanning,
  pending,
  onNoBan,
  onConfirm,
}: {
  isBanning: boolean;
  pending: string | null;
  onNoBan: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="flex gap-3">
      {isBanning && (
        <button
          className="py-3 px-6 border rounded-lg font-head font-semibold transition-all duration-150 bg-transparent border-white/15 text-white/40 hover:border-white/30 hover:text-white/60"
          onClick={onNoBan}
        >
          No Ban
        </button>
      )}
      <button
        className={`py-3 px-6 border rounded-lg font-head font-semibold transition-all duration-150 min-w-52 disabled:opacity-50 disabled:cursor-default! ${
          isBanning
            ? "bg-tools-red/10 border-tools-red/30 text-tools-red-light enabled:hover:bg-tools-red/20 enabled:hover:border-tools-red/50"
            : "bg-tools-green/10 border-tools-green/30 text-tools-green-light enabled:hover:bg-tools-green/20 enabled:hover:border-tools-green/50"
        }`}
        disabled={!pending}
        onClick={onConfirm}
      >
        {isBanning ? "Ban" : "Pick"}
        {pending ? ` ${pending}` : ""}
      </button>
    </div>
  );
}
