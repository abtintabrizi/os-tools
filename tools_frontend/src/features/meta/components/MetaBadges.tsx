import { Shield, Swords } from "lucide-react";

import type { PlayingRole } from "../constants";
import { TIER_STYLES, tierLabel } from "../metaTiers";

export function TierBadge({ score }: { score: number | null }) {
  const tier = tierLabel(score);
  const color = TIER_STYLES[tier];

  return (
    <span className={`inline-flex min-w-10 justify-center rounded-md px-2 py-1 font-bold tabular-nums ${color}`}>
      {tier}
    </span>
  );
}

export function RoleIcon({
  role,
  selected = false,
  size = 18,
}: {
  role: PlayingRole;
  selected?: boolean;
  size?: number;
}) {
  const Icon = role === "Goalie" ? Shield : Swords;
  const color =
    role === "Goalie"
      ? selected
        ? "text-blue-950"
        : "text-tools-blue"
      : selected
        ? "text-red-950"
        : "text-tools-red-light";
  return (
    <span
      className={`inline-flex items-center justify-center transition-colors duration-200 motion-reduce:transition-none ${color}`}
      title={role}
      aria-label={role}
    >
      <Icon size={size} aria-hidden="true" />
      <span className="sr-only">{role}</span>
    </span>
  );
}
