import type { MetaRank } from "@os-tools/shared";

import type { PlayingRole } from "../constants";
import { strikerName } from "../formatters";
import { RoleIcon } from "./MetaBadges";
import { MetaDialog } from "./MetaDialog";
import { StrikerPortrait } from "./StrikerPortrait";

export interface StrikerContext {
  character: string;
  role: PlayingRole;
  rank: MetaRank;
  period: string;
}

export function StrikerDialog({
  children,
  character,
  role,
  rank,
  period,
  onClose,
  matchups = false,
}: StrikerContext & {
  children: React.ReactNode;
  onClose: () => void;
  matchups?: boolean;
}) {
  return (
    <MetaDialog
      title={strikerName(character)}
      portrait={<StrikerPortrait character={character} className="size-16" />}
      description={
        <>
          <RoleIcon role={role} /> {role} &middot; {rank === "All" ? "All ranks" : rank} &middot; {period}
        </>
      }
      className={
        matchups
          ? "max-h-[80dvh] w-[min(94vw,840px)] bg-tools-carbon"
          : "w-[min(96vw,1440px)] h-[92dvh] max-h-[94dvh] bg-tools-void"
      }
      closeLabel={matchups ? "Close matchups" : "Close striker details"}
      onClose={onClose}
    >
      {matchups ? children : <div className="space-y-5 p-4 sm:p-7">{children}</div>}
    </MetaDialog>
  );
}
