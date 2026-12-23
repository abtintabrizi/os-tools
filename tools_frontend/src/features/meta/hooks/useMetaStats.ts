import type { MetaDataset, MetaStatsRequest } from "@os-tools/shared";
import { useEffect, useRef, useState } from "react";

import { rpc } from "../../common/api";

const DATASET_REFRESH_MS = 5 * 60 * 1000;

export function useMetaStats({ rank, role, window, character }: MetaStatsRequest, enabled = true) {
  const cache = useRef(new Map<string, { data: MetaDataset; fetchedAt: number }>());
  const pending = useRef(new Map<string, Promise<MetaDataset>>());
  const [result, setResult] = useState<{ key: string; data: MetaDataset } | null>(null);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const key = character ?? "";

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      setError(false);
      return;
    }

    let active = true;
    function fetchDataset() {
      setLoading(true);
      setError(false);
      let request = pending.current.get(key);
      if (!request) {
        request = rpc.meta.getDataset({ character });
        pending.current.set(key, request);
      }

      request.then(
        (data) => {
          pending.current.delete(key);
          cache.current.set(key, { data, fetchedAt: Date.now() });
          if (active) {
            setResult({ key, data });
            setLoading(false);
          }
        },
        () => {
          pending.current.delete(key);
          if (active) {
            setError(true);
            setLoading(false);
          }
        },
      );
    }

    const cached = cache.current.get(key);
    if (cached && Date.now() - cached.fetchedAt < DATASET_REFRESH_MS) {
      setResult({ key, data: cached.data });
      setLoading(false);
      setError(false);
    } else {
      fetchDataset();
    }
    const interval = globalThis.setInterval(() => {
      if (document.visibilityState === "visible") {
        fetchDataset();
      }
    }, DATASET_REFRESH_MS);

    return () => {
      active = false;
      globalThis.clearInterval(interval);
    };
  }, [character, key, enabled, retry]);

  const dataset = enabled ? (cache.current.get(key)?.data ?? (result?.key === key ? result.data : null)) : null;
  const stats =
    dataset?.find((entry) => entry.rank === rank && entry.role === role && entry.window === window)?.stats ?? null;

  function refresh() {
    const cached = cache.current.get(key);
    if (cached) {
      cached.fetchedAt = 0;
    }
    setRetry((value) => value + 1);
  }

  return { stats, dataset, loading, error, refresh };
}
