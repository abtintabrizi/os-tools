import { X } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { type ReactNode, useEffect, useId, useRef, useState } from "react";

export function MetaDialog({
  title,
  description,
  portrait,
  className,
  onClose,
  closeLabel,
  children,
}: {
  title: string;
  description: ReactNode;
  portrait?: ReactNode;
  className: string;
  onClose: () => void;
  closeLabel: string;
  children: ReactNode;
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
      className={`meta-dialog fixed inset-0 m-auto max-w-none overflow-y-auto overscroll-contain rounded-2xl border border-white/15 text-white shadow-2xl backdrop:bg-black/75 ${className}`}
    >
      <div className="sticky top-0 z-20 flex items-center gap-4 border-b border-white/10 bg-tools-carbon px-5 py-4 sm:px-7">
        {portrait}
        <div className="flex-1">
          <h2 id={titleId} className="text-xl font-extrabold sm:text-2xl">
            {title}
          </h2>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-white/55">{description}</div>
        </div>
        <button
          type="button"
          autoFocus
          aria-label={closeLabel}
          onClick={requestClose}
          className="grid size-10 place-items-center rounded-lg border border-white/10 bg-tools-graphite text-white/65 transition-colors hover:bg-white/10 hover:text-white"
        >
          <X size={20} />
        </button>
      </div>
      {children}
    </motion.dialog>
  );
}
