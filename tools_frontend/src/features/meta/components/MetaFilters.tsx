import type { MetaRank, MetaRole, MetaWindow } from "@os-tools/shared";
import { motion, useReducedMotion } from "motion/react";

import { RANK_OPTIONS, ROLES, WINDOWS } from "../constants";
import { RoleIcon } from "./MetaBadges";

export function MetaFilters({
  rank,
  setRank,
  role,
  setRole,
  window,
  setWindow,
}: {
  rank: MetaRank;
  setRank: (rank: MetaRank) => void;
  role: MetaRole;
  setRole: (role: MetaRole) => void;
  window: MetaWindow;
  setWindow: (window: MetaWindow) => void;
}) {
  const reduceMotion = useReducedMotion();
  return (
    <aside
      aria-label="Meta filters"
      className="grid min-w-0 grid-cols-1 items-start gap-5 rounded-xl border border-white/10 bg-tools-carbon p-4 sm:grid-cols-2 lg:grid-cols-3 xl:sticky xl:top-6 xl:grid-cols-1"
    >
      <div>
        <span className="block text-xs font-bold text-white/50 mb-2">Role</span>
        <div className="isolate grid grid-cols-3 gap-1 rounded-lg border border-white/10 bg-tools-void p-1 xl:grid-cols-1">
          {ROLES.map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setRole(value)}
              disabled={role === value}
              aria-pressed={role === value}
              className={`relative flex min-h-9 items-center justify-center rounded-md px-1.5 text-xs font-semibold transition-colors duration-200 motion-reduce:transition-none disabled:cursor-default! disabled:opacity-100! xl:justify-start xl:px-3 xl:text-sm ${role === value ? "text-black" : "text-white/70 enabled:hover:bg-white/10 enabled:hover:text-white"}`}
            >
              {role === value && (
                <motion.span
                  layoutId="meta-role-selection"
                  className="pointer-events-none absolute inset-0 rounded-md"
                  initial={false}
                  animate={{
                    backgroundColor: value === "Forward" ? "#ef4444" : value === "Goalie" ? "#3b82f6" : "#f59e0b",
                  }}
                  transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 450, damping: 38 }}
                />
              )}
              <span className="relative z-10 inline-flex items-center gap-1.5">
                {value !== "All" && <RoleIcon role={value} selected={role === value} />}
                {value === "All" ? "All roles" : value}
              </span>
            </button>
          ))}
        </div>
      </div>
      <div>
        <span className="block text-xs font-bold text-white/50 mb-2">Rank</span>
        <div className="isolate grid grid-cols-3 items-center gap-1 rounded-lg border border-white/10 bg-tools-void p-1">
          {RANK_OPTIONS.map(({ rank: value, icons }) => (
            <button
              key={value}
              type="button"
              disabled={rank === value}
              aria-pressed={rank === value}
              aria-label={value === "All" ? "All ranks" : value}
              title={value === "All" ? "All ranks" : value}
              onClick={() => setRank(value)}
              className={`relative flex h-9 min-w-0 items-center justify-center rounded-md px-1 transition-colors duration-200 disabled:cursor-default! disabled:opacity-100! ${icons.length > 1 ? "col-span-2" : ""} ${rank === value ? "text-tools-gold" : "enabled:hover:bg-white/10"}`}
            >
              {rank === value && (
                <motion.span
                  layoutId="meta-rank-selection"
                  className="pointer-events-none absolute inset-0 rounded-md bg-tools-gold/20 ring-1 ring-tools-gold"
                  transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 450, damping: 38 }}
                />
              )}
              <span className="relative z-10 flex items-center">
                {icons.length ? (
                  icons.map((icon) => <img key={icon} src={icon} alt="" className="size-7 object-contain" />)
                ) : (
                  <span className="px-1 text-xs font-bold">All</span>
                )}
              </span>
            </button>
          ))}
        </div>
      </div>
      <div>
        <span className="block text-xs font-bold text-white/50 mb-2">Period</span>
        <div className="isolate grid grid-cols-4 gap-1 rounded-lg border border-white/10 bg-tools-void p-1">
          {WINDOWS.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              disabled={window === value}
              aria-pressed={window === value}
              onClick={() => setWindow(value)}
              className={`relative min-h-9 rounded-md px-1 text-xs font-semibold transition-colors duration-200 disabled:cursor-default! disabled:opacity-100! ${window === value ? "text-black" : "text-white/70 enabled:hover:bg-white/10 enabled:hover:text-white"}`}
            >
              {window === value && (
                <motion.span
                  layoutId="meta-period-selection"
                  className="pointer-events-none absolute inset-0 rounded-md bg-tools-gold"
                  transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 450, damping: 38 }}
                />
              )}
              <span className="relative z-10">{label}</span>
            </button>
          ))}
        </div>
      </div>
    </aside>
  );
}
