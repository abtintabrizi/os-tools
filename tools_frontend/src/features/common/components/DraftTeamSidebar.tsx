import { Team } from "@os-tools/shared";
import type { ReactNode } from "react";

export function DraftTeamSidebar({
  team,
  name,
  scrollable = false,
  children,
}: {
  team: Team.Blue | Team.Red;
  name: string;
  scrollable?: boolean;
  children: ReactNode;
}) {
  const isBlue = team === Team.Blue;
  const badgeClass = isBlue ? "bg-tools-blue-dim text-tools-blue" : "bg-tools-red-dim text-tools-red";

  return (
    <div
      className={`p-4 ${isBlue ? "border-r" : "border-l"} border-white/7 flex flex-col gap-2.5 w-1/6 shrink-0 ${scrollable ? "overflow-y-auto" : ""}`}
    >
      <div
        className={`text-lg font-mono tracking-widest uppercase mb-1.5 font-bold text-center border rounded-lg ${badgeClass}`}
      >
        {name}
      </div>
      {children}
    </div>
  );
}
