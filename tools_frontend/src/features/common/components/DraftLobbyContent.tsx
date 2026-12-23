import { type Team as Side, Team } from "@os-tools/shared";
import { type ReactNode, useState } from "react";

import LobbyLink from "./LobbyLink";
import LobbyReplayLink from "./LobbyReplayLink";
import { BackButton, HomeButton } from "./NavButtons";

export function DraftLobbyContent({
  roomId,
  blueName,
  redName,
  done,
  hasReplayEvents,
  draftPath,
  onSidePick,
  children,
}: {
  roomId: string;
  blueName: string;
  redName: string;
  done: boolean;
  hasReplayEvents: boolean;
  draftPath: string;
  onSidePick: (side: Side) => void;
  children: ReactNode;
}) {
  const [copied, setCopied] = useState(false);

  function buildUrl(side: Side): string {
    const url = new URL(window.location.origin + draftPath);
    url.searchParams.set("room", roomId);
    url.searchParams.set("side", side);
    return url.toString();
  }

  async function copyAll() {
    const text = `${blueName} - ${blueUrl}\n${redName} - ${redUrl}\nSPECTATOR - ${spectatorUrl}\nREPLAY${!done ? " (unavailable until draft complete)" : ""} - ${replayUrl}`;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const blueUrl = buildUrl(Team.Blue);
  const redUrl = buildUrl(Team.Red);
  const spectatorUrl = buildUrl(Team.Spectator);
  const replayLink = new URL(spectatorUrl);
  replayLink.searchParams.delete("side");
  replayLink.searchParams.set("replay", "1");
  const replayUrl = replayLink.toString();
  const replayAvailable = Boolean(done && hasReplayEvents);

  const baseBtn = "px-2.5 py-2.5 rounded-lg font-head text-sm font-bold transition-all duration-150";

  return (
    <>
      <div className="flex gap-3">
        <BackButton />
        <HomeButton />
      </div>
      <h2 className="text-6xl font-extrabold leading-tight tracking-tight">
        Room <span className="text-tools-gold">Ready</span>
      </h2>

      <div className="flex items-center justify-between">
        {children}
        <button
          className={`${baseBtn} border border-tools-gold/40 text-tools-gold bg-tools-gold/6 hover:bg-tools-gold/14`}
          onClick={copyAll}
        >
          {copied ? "Copied!" : "Copy all links"}
        </button>
      </div>

      <div className="flex flex-col gap-3 bg-tools-carbon border border-white/7 rounded-2xl p-6">
        <LobbyLink
          title={`${blueName} — Blue side`}
          url={blueUrl}
          copyLabel="Copy blue link"
          actionLabel="Enter as blue team"
          tone="blue"
          onEnter={() => onSidePick(Team.Blue)}
        />

        <div className="h-px bg-tools-gold my-3" />

        <LobbyLink
          title={`${redName} — Red side`}
          url={redUrl}
          copyLabel="Copy red link"
          actionLabel="Enter as red team"
          tone="red"
          onEnter={() => onSidePick(Team.Red)}
        />

        <div className="h-px bg-tools-gold my-3" />

        <LobbyLink
          title={"Spectator"}
          url={spectatorUrl}
          copyLabel="Copy spectator link"
          actionLabel="Enter as spectator"
          tone="neutral"
          onEnter={() => onSidePick(Team.Spectator)}
        />
        <LobbyReplayLink url={replayUrl} available={replayAvailable} completed={done} />
      </div>
    </>
  );
}
