import { CURRENT_AWAKENING_POOL } from "@os-tools/shared";
import classNames from "classnames";
import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

import { DraftLobbyContent } from "../../common/components/DraftLobbyContent";
import LoadingScreen from "../../common/components/LoadingScreen";
import { AWAKENING_ICONS } from "../../common/constants/constants";
import { useStrikerDraftContext } from "../context/StrikerDraftContext";

export default function LobbyPage() {
  const { lobbyState, state, loading, handleSidePick } = useStrikerDraftContext();
  const navigate = useNavigate();

  const room = state?.roomId === lobbyState?.roomId ? state : (lobbyState ?? state);

  useEffect(() => {
    if (!loading && !room) {
      navigate("/striker-draft", { replace: true });
    }
  }, [loading, room, navigate]);

  if (loading || !room) {
    return <LoadingScreen message="Connecting to draft..." />;
  }

  const { roomId, blueName, redName, bannedStarts, map, awakenings, awakeningMode, done } = room;
  const isRandom = awakeningMode === "random";

  return (
    <div className="min-h-screen py-6 flex justify-center items-center">
      <div className="grid grid-cols-3 gap-5 p-5">
        {isRandom && bannedStarts && bannedStarts.length > 0 && (
          <div className="self-start flex flex-col gap-4 bg-tools-carbon border border-white/7 rounded-2xl p-6 justify-center items-center">
            <div className="text-sm font-mono tracking-widest uppercase w-full">Starting Awakenings — Banned</div>
            <div className="grid grid-cols-6 gap-1">
              {CURRENT_AWAKENING_POOL.map((a) => {
                const icon = AWAKENING_ICONS[a];
                const isBanned = bannedStarts.includes(a);
                return (
                  <div
                    key={a}
                    className={classNames(
                      "flex flex-col bg-tools-graphite items-center gap-1 p-2 rounded-lg border border-white/7",
                      { "opacity-30 grayscale": isBanned },
                    )}
                  >
                    <img src={icon} alt={a} className="w-12 h-12 object-contain shrink-0" />
                    <span className="text-xs text-center leading-tight line-clamp-2">{a}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="w-full max-w-160 flex flex-col justify-center gap-3 col-start-2">
          <DraftLobbyContent
            roomId={roomId}
            blueName={blueName}
            redName={redName}
            done={done}
            hasReplayEvents={Boolean(room.replayEvents?.length)}
            draftPath="/striker-draft/draft"
            onSidePick={handleSidePick}
          >
            <div className="flex flex-col gap-0.5">
              <p className="font-mono text-xs tracking-wider uppercase">
                // Room {roomId} · Striker Draft · Share links below
              </p>
              <p className="font-mono text-xs tracking-wider uppercase text-white/50">
                // {map} · {isRandom ? "Random Awakenings" : awakenings.join(" / ")}
              </p>
            </div>
          </DraftLobbyContent>
        </div>
      </div>
    </div>
  );
}
