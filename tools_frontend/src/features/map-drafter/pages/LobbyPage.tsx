import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

import { DraftLobbyContent } from "../../common/components/DraftLobbyContent";
import LoadingScreen from "../../common/components/LoadingScreen";
import { SEQUENCE_LABELS } from "../constants";
import { useMapDraftContext } from "../context/MapDraftContext";

export default function LobbyPage() {
  const { lobbyState, state, loading, handleSidePick } = useMapDraftContext();
  const navigate = useNavigate();

  const room = state?.roomId === lobbyState?.roomId ? state : (lobbyState ?? state);

  useEffect(() => {
    if (!loading && !room) {
      navigate("/map-draft", { replace: true });
    }
  }, [loading, room, navigate]);

  if (loading || !room) {
    return <LoadingScreen message="Connecting to draft..." />;
  }

  const { roomId, bestOf, blueName, redName, done } = room;

  return (
    <div className="min-h-screen py-6 flex items-center justify-center">
      <div className="flex flex-col gap-3 w-full max-w-160">
        <DraftLobbyContent
          roomId={roomId}
          blueName={blueName}
          redName={redName}
          done={done}
          hasReplayEvents={Boolean(room.replayEvents?.length)}
          draftPath="/map-draft/draft"
          onSidePick={handleSidePick}
        >
          <p className="font-mono text-xs tracking-wider uppercase">
            // Room {roomId} · Map Draft · {SEQUENCE_LABELS[bestOf]} · Share links below
          </p>
        </DraftLobbyContent>
      </div>
    </div>
  );
}
