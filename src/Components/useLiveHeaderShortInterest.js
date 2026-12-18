"use client";

// Current short-interest value and refresh cadence for the live header.

import { useCallback, useEffect } from "react";
import { useAsyncResource } from "@/hooks/useAsyncResource";
import { fetchLatestShortPercent } from "@/lib/shortSnapshotClient";
import { subscribeLiveDataSource } from "@/lib/liveDataCoordinator";

const REFRESH_INTERVAL_MS = 30 * 60 * 1000;

async function loadShortPercent(options) {
  const latest = await fetchLatestShortPercent(options);
  if (!latest) throw new Error("Missing short interest");
  return latest.percent;
}

export function useLiveHeaderShortInterest() {
  const { data: shortPercent, loading: loadingShort, refresh } = useAsyncResource(loadShortPercent);
  const refreshShortInterest = useCallback((force = false) => refresh({ force: force === true }), [refresh]);

  useEffect(() => {
    const handleFocus = () => refreshShortInterest();
    window.addEventListener("focus", handleFocus);
    window.addEventListener("visibilitychange", handleFocus);
    const unsubscribe = subscribeLiveDataSource(
      "short-interest",
      () => refreshShortInterest(true),
      REFRESH_INTERVAL_MS
    );
    return () => {
      window.removeEventListener("focus", handleFocus);
      window.removeEventListener("visibilitychange", handleFocus);
      unsubscribe();
    };
  }, [refreshShortInterest]);

  return {
    shortPercent,
    loadingShort,
    refreshShortInterest,
  };
}
