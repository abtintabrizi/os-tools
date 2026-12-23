import type { MetaRank } from "@os-tools/shared";
import { X } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useId, useRef, useState } from "react";

import type { PlayingRole } from "../constants";
import { strikerName } from "../formatters";
import { RoleIcon } from "./MetaBadges";
import { StrikerPortrait } from "./StrikerPortrait";

export function StrikerDialog({
  children,
  character,
  role,
  rank,
  period,
  onClose,
}: {
  children: React.ReactNode;
  character: string;
  role: PlayingRole;
  rank: MetaRank;
  period: string;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [closing, setClosing] = useState(false);
  const reduceMotion = useReducedMotion();

  function requestClose() {
    if (reduceMotion) {
      onClose();
    } else {
      setClosing(true);
    }
  }
  const titleId = useId();
  useEffect(() => {
    const element = dialog.current;
    if (!element) {
      return;
    }
    element.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      element.close();
      document.body.style.overflow = previous;
    };
  }, []);
  return (
    <motion.dialog
      ref={dialog}
      data-closing={closing}
      initial={reduceMotion ? false : { opacity: 0, scale: 0.98, y: 12 }}
      animate={closing ? { opacity: 0, scale: 0.98, y: 12 } : { opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: reduceMotion ? 0 : 0.2, ease: "easeOut" }}
      onAnimationComplete={() => {
        if (closing) {
          onClose();
        }
      }}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        requestClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          requestClose();
        }
      }}
      className="meta-striker-dialog fixed inset-0 m-auto w-[min(96vw,1440px)] max-w-none h-[92dvh] max-h-[94dvh] overflow-y-auto rounded-2xl border border-white/15 bg-tools-void text-white shadow-2xl backdrop:bg-black/75"
    >
      <div className="sticky top-0 z-20 flex items-center gap-4 border-b border-white/10 bg-tools-carbon px-5 py-4 sm:px-7">
        <StrikerPortrait character={character} className="size-16" />
        <div className="flex-1">
          <h2 id={titleId} className="text-2xl font-extrabold">
            {strikerName(character)}
          </h2>
          <div className="mt-1 flex items-center gap-2 text-sm text-white/55">
            <RoleIcon role={role} /> {role} · {rank === "All" ? "All ranks" : rank} · {period}
          </div>
        </div>
        <button
          type="button"
          autoFocus
          aria-label="Close striker details"
          onClick={requestClose}
          className="grid size-10 place-items-center rounded-lg border border-white/10 bg-tools-graphite text-white/65 transition-colors hover:bg-white/10 hover:text-white"
        >
          <X size={20} />
        </button>
      </div>
      <div className="space-y-5 p-4 sm:p-7">{children}</div>
    </motion.dialog>
  );
}
