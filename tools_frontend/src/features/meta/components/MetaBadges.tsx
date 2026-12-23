import { Shield, Swords } from "lucide-react";

import type { PlayingRole } from "../constants";
import { tierLabel } from "../metaTiers";

export function TierBadge({ score }: { score: number | null }) {
  const tier = tierLabel(score);
  const color =
    tier === "S+" || tier === "S"
      ? "text-tools-gold bg-tools-gold/10"
      : tier === "A"
        ? "text-tools-green-light bg-tools-green/10"
        : tier === "B"
          ? "text-tools-blue bg-tools-blue/10"
          : tier === "C"
            ? "text-white/75 bg-white/5"
            : tier === "—"
              ? "text-white/40"
              : "text-tools-red-light bg-tools-red/10";

  return (
    <span className={`inline-flex min-w-10 justify-center rounded-md px-2 py-1 font-bold tabular-nums ${color}`}>
      {tier}
    </span>
  );
}

export function RoleIcon({ role, selected = false }: { role: PlayingRole; selected?: boolean }) {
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
      <Icon size={18} aria-hidden="true" />
      <span className="sr-only">{role}</span>
    </span>
  );
}
