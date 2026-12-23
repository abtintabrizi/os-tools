import type { PlayerDistribution } from "@os-tools/shared";
import { useEffect, useState } from "react";

import { rpc } from "../../common/api";

const DISTRIBUTION_REFRESH_MS = 5 * 60 * 1000;
let cachedDistribution: { data: PlayerDistribution; fetchedAt: number } | null = null;
let pendingDistribution: Promise<PlayerDistribution> | null = null;

function fetchDistribution() {
  if (pendingDistribution) {
    return pendingDistribution;
  }

  pendingDistribution = rpc.meta
    .getPlayerDistribution()
    .then((data) => {
      cachedDistribution = { data, fetchedAt: Date.now() };
      return data;
    })
    .finally(() => {
      pendingDistribution = null;
    });

  return pendingDistribution;
}

export function usePlayerDistribution() {
  const [data, setData] = useState<PlayerDistribution | null>(cachedDistribution?.data ?? null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (cachedDistribution && Date.now() - cachedDistribution.fetchedAt < DISTRIBUTION_REFRESH_MS) {
      setData(cachedDistribution.data);
      setLoading(false);
      setError(false);
      return;
    }

    let active = true;
    setLoading(true);
    setError(false);

    fetchDistribution().then(
      (distribution) => {
        if (active) {
          setData(distribution);
          setLoading(false);
        }
      },
      () => {
        if (active) {
          setError(true);
          setLoading(false);
        }
      },
    );

    return () => {
      active = false;
    };
  }, [retry]);

  function refresh() {
    if (cachedDistribution) {
      cachedDistribution.fetchedAt = 0;
    }
    setRetry((value) => value + 1);
  }

  return { data, error, loading, refresh };
}
