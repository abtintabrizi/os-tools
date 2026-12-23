import { DraftAction, type GameMap, SEQUENCE_MAPPING, Team } from "@os-tools/shared";
import { type ComponentProps, useEffect } from "react";
import { useNavigate } from "react-router-dom";

import { AnimatedNumber } from "../../common/components/AnimatedNumber";
import { DraftCountdown } from "../../common/components/DraftCountdown";
import { DraftHeader } from "../../common/components/DraftHeader";
import { DraftReadyTeams } from "../../common/components/DraftReadyTeams";
import { DraftReplayPanel } from "../../common/components/DraftReplayPanel";
import { DraftStatusBar } from "../../common/components/DraftStatusBar";
import { DraftTeamSidebar } from "../../common/components/DraftTeamSidebar";
import LoadingScreen from "../../common/components/LoadingScreen";
import { useDraftReplay } from "../../common/hooks/useDraftReplay";
import { useDraftTimer } from "../../common/hooks/useDraftTimer";
import DonePanel from "../components/DonePanel";
import ErrorScreen from "../components/ErrorScreen";
import { MapSelectionGrid } from "../components/MapSelectionGrid";
import { MapSidebarCard } from "../components/MapSidebarCard";
import { SpectatorBar } from "../components/SpectatorBar";
import { useMapDraftContext } from "../context/MapDraftContext";
import { deriveMapStatuses } from "../utils";

export default function DraftPage() {
  const {
    state: completedState,
    side,
    loading,
    error,
    handleAction,
    handlePending,
    handleReady,
  } = useMapDraftContext();
  const isReplay = new URLSearchParams(window.location.search).get("replay") === "1";
  const replay = useDraftReplay(completedState, isReplay);
  const { state } = replay;
  const { timeLeft, countdownLeft } = useDraftTimer(state);
  const navigate = useNavigate();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (!params.get("room") || (!params.get("side") && params.get("replay") !== "1")) {
      navigate("/map-draft", { replace: true });
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) {
    return <LoadingScreen message="Connecting to draft..." />;
  }
  if (!state) {
    return <ErrorScreen message={error ?? "Room not found. Check your link."} />;
  }

  const bothReady = state.readyBlue && state.readyRed;
  const { step, done, maps, actions, blueName, redName } = state;
  const sequence = SEQUENCE_MAPPING[state.bestOf];
  const currentSeqStep = !done && step < sequence.length ? sequence[step] : null;
  const currentTeam = currentSeqStep ? (currentSeqStep.team === Team.Blue ? blueName : redName) : null;
  const isMyTurn = currentSeqStep !== null && currentSeqStep.team === side;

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

  const mapStatuses = deriveMapStatuses(state, sequence);

  const blueSeqSteps = sequence.map((s, globalIdx) => ({ ...s, globalIdx })).filter((s) => s.team === Team.Blue);
  const redSeqSteps = sequence.map((s, globalIdx) => ({ ...s, globalIdx })).filter((s) => s.team === Team.Red);

  function handleMapClick(map: GameMap) {
    if (!isMyTurn || mapStatuses[map] !== "available") {
      return;
    }
    handlePending(map);
  }

  async function handleConfirm() {
    const selected = state?.maps.find((map) => map === pending);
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
      <DraftHeader state={state} side={side} sequence={sequence} isReplay={isReplay} />
      <DraftStatusBar
        bothReady={bothReady}
        countdownLeft={countdownLeft}
        hasActions={actions.length > 0}
        done={done}
        currentSeqStep={currentSeqStep}
        currentTeam={currentTeam}
        isMyTurn={isMyTurn}
        threeColumns
      />

      {/* Main body */}
      <div className="flex flex-row flex-1 min-h-0 overflow-hidden">
        <DraftTeamSidebar team={Team.Blue} name={blueName} scrollable>
          {blueSeqSteps.map((s, i) => (
            <MapSidebarCard key={s.globalIdx} step={s} cardIndex={i} isBlue timeLeft={timeLeft} state={state} />
          ))}
        </DraftTeamSidebar>

        {/* Center */}
        <div className="flex flex-col flex-1 min-h-0 min-w-0 overflow-hidden">
          <div className="p-5 flex-1 min-h-0 min-w-0 overflow-x-hidden overflow-y-auto flex flex-col">
            {!bothReady ? (
              <div className="flex flex-col items-center justify-center h-full gap-8">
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
              <div className="flex flex-col items-center justify-center h-full gap-4">
                <DraftCountdown countdownLeft={countdownLeft} />
              </div>
            ) : done ? (
              <DonePanel />
            ) : (
              <MapDraftSelection
                maps={maps}
                actions={actions}
                mapStatuses={mapStatuses}
                isMyTurn={isMyTurn}
                isBanning={currentSeqStep?.action === DraftAction.Ban}
                pending={pending}
                timeLeft={timeLeft}
                onSelect={handleMapClick}
                onConfirm={handleConfirm}
              />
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
              <SpectatorBar timeLeft={timeLeft} countdownLeft={countdownLeft} state={state} />
            </>
          )}
        </div>

        <DraftTeamSidebar team={Team.Red} name={redName} scrollable>
          {redSeqSteps.map((s, i) => (
            <MapSidebarCard key={s.globalIdx} step={s} cardIndex={i} isBlue={false} timeLeft={timeLeft} state={state} />
          ))}
        </DraftTeamSidebar>
      </div>
    </div>
  );
}

function MapDraftSelection({
  maps,
  actions,
  mapStatuses,
  isMyTurn,
  isBanning,
  pending,
  timeLeft,
  onSelect,
  onConfirm,
}: ComponentProps<typeof MapSelectionGrid> & { timeLeft: number; onConfirm: () => void }) {
  return (
    <div className="flex w-full min-w-0 flex-col justify-center items-center">
      <AnimatedNumber
        value={timeLeft}
        className={`font-mono font-bold tabular-nums mb-4 text-6xl transition-colors ${
          timeLeft <= 5 ? "text-tools-red" : timeLeft <= 10 ? "text-amber-400" : "text-white/30"
        }`}
      />
      <MapSelectionGrid
        maps={maps}
        actions={actions}
        mapStatuses={mapStatuses}
        isMyTurn={isMyTurn}
        isBanning={isBanning}
        pending={pending}
        onSelect={onSelect}
      />
      {isMyTurn && (
        <button
          className={`py-3 px-3 border rounded-lg font-head font-semibold transition-all duration-150 w-1/3 disabled:opacity-30 disabled:cursor-default! ${
            isBanning
              ? "bg-tools-red/10 border-tools-red/30 text-tools-red-light hover:bg-tools-red/20 hover:border-tools-red/50"
              : "bg-tools-green/10 border-tools-green/30 text-tools-green-light hover:bg-tools-green/20 hover:border-tools-green/50"
          }`}
          disabled={!pending}
          onClick={onConfirm}
        >
          {isBanning ? "Ban" : "Pick"}
          {pending ? ` ${pending}` : ""}
        </button>
      )}
    </div>
  );
}
