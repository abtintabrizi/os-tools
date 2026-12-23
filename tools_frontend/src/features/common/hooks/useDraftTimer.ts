import { type CommonState, TIMER_SECONDS } from "@os-tools/shared";
import { useEffect, useRef, useState } from "react";

export function useDraftTimer(state: CommonState | null) {
  const [timeLeft, setTimeLeft] = useState<number>(TIMER_SECONDS);
  const [countdownLeft, setCountdownLeft] = useState(0);
  const clockOffsetRef = useRef(0);
  const stepStartedAtRef = useRef<number | null>(null);

  // stepStartedAtRef updated in render body so stale intervals immediately read new value
  stepStartedAtRef.current = state?.stepStartedAt ?? null;

  useEffect(() => {
    if (state?.serverTime) {
      clockOffsetRef.current = state.serverTime - Date.now() / 1000;
    }
  }, [state?.serverTime]);

  useEffect(() => {
    if (!state?.stepStartedAt || state.done || !state.readyBlue || !state.readyRed) {
      setTimeLeft(TIMER_SECONDS);

      return;
    }

    function tick() {
      const stepStartedAt = stepStartedAtRef.current;
      if (!stepStartedAt) {
        setTimeLeft(TIMER_SECONDS);

        return;
      }
      const now = Date.now() / 1000 + clockOffsetRef.current;
      if (now < stepStartedAt) {
        setTimeLeft(TIMER_SECONDS);

        return;
      }
      setTimeLeft(Math.max(0, Math.ceil(TIMER_SECONDS - (now - stepStartedAt))));
    }

    tick();
    const id = setInterval(tick, 250);

    return () => clearInterval(id);
  }, [state?.stepStartedAt, state?.done, state?.readyBlue, state?.readyRed]);

  useEffect(() => {
    if (!state?.stepStartedAt || !state.readyBlue || !state.readyRed) {
      return;
    }

    function tick() {
      const stepStartedAt = stepStartedAtRef.current;
      if (!stepStartedAt) {
        setCountdownLeft(0);

        return;
      }
      const now = Date.now() / 1000 + clockOffsetRef.current;
      setCountdownLeft(Math.max(0, Math.ceil(stepStartedAt - now)));
    }

    tick();
    const id = setInterval(tick, 100);

    return () => clearInterval(id);
  }, [state?.stepStartedAt, state?.readyBlue, state?.readyRed]);

  useEffect(() => {
    if (countdownLeft > 0) {
      document.title = `Starting in ${countdownLeft}...`;
    } else {
      document.title = "OS Tools";
    }

    return () => {
      document.title = "OS Tools";
    };
  }, [countdownLeft]);

  return { timeLeft, countdownLeft };
}
