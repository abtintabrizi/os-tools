import type { MetaRole } from "@os-tools/shared";
import { motion, useReducedMotion } from "motion/react";
import { useId } from "react";

import { ROLES } from "../constants";
import { RoleIcon } from "./MetaBadges";

export function RoleSelector({
  role,
  setRole,
  verticalOnDesktop = false,
}: {
  role: MetaRole;
  setRole: (role: MetaRole) => void;
  verticalOnDesktop?: boolean;
}) {
  const reduceMotion = useReducedMotion();
  const layoutId = useId();

  return (
    <div
      className={`isolate grid grid-cols-3 gap-1 rounded-lg border border-white/10 bg-tools-void p-1 ${verticalOnDesktop ? "xl:grid-cols-1" : ""}`}
    >
      {ROLES.map((value) => (
        <button
          key={value}
          type="button"
          onClick={() => setRole(value)}
          disabled={role === value}
          aria-pressed={role === value}
          className={`relative flex min-h-9 items-center justify-center rounded-md px-1.5 text-xs font-semibold transition-colors duration-200 motion-reduce:transition-none disabled:cursor-default! disabled:opacity-100! ${verticalOnDesktop ? "xl:justify-start xl:px-3 xl:text-sm" : "px-3 sm:text-sm"} ${role === value ? "text-black" : "text-white/70 enabled:hover:bg-white/10 enabled:hover:text-white"}`}
        >
          {role === value && (
            <motion.span
              layoutId={layoutId}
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
  );
}
