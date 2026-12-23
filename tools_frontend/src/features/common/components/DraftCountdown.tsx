import { AnimatedNumber } from "./AnimatedNumber";

export function DraftCountdown({ countdownLeft }: { countdownLeft: number }) {
  return (
    <>
      <span className="font-mono text-lg tracking-widest uppercase text-white/40">Draft starting in</span>
      <AnimatedNumber value={countdownLeft} className="font-mono font-bold tabular-nums text-8xl text-tools-gold" />
    </>
  );
}
