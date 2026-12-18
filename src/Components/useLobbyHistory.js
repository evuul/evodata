"use client";

// Loads the selected lobby history and manages refresh intervals.

import { PersistentCache } from "@/lib/persistentCache";
import { useMemo, useCallback } from "react";
import { useAsyncResource } from "@/hooks/useAsyncResource";
import { fetchOverviewSharedWithOptions } from "@/lib/csOverviewClient";
import { normalizeLiveOverviewPayload } from "@/lib/liveOverviewPayload";

const ATH_FORCE_REFRESH_STORAGE_KEY = "ath_force_refresh_last_at";
const ATH_FORCE_REFRESH_MS = 3 * 60 * 60 * 1000;

const DEFAULT_OVERVIEW_HISTORY_DAYS = 180;

const overviewCache = new PersistentCache("overview_");
const OVERVIEW_TTL = 2 * 60 * 1000;

const shouldRunAthForceRefresh = () => {
  if (typeof window === "undefined") return false;
  try {
    const raw = Number(window.localStorage.getItem(ATH_FORCE_REFRESH_STORAGE_KEY));
    if (!Number.isFinite(raw) || raw <= 0) return true;
    return Date.now() - raw >= ATH_FORCE_REFRESH_MS;
  } catch {
    return true;
  }
};

const markAthForceRefreshNow = () => {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(ATH_FORCE_REFRESH_STORAGE_KEY, String(Date.now()));
  } catch {
    // ignore quota/access issues
  }
};

export default function useLobbyHistory({
  trendDays, athDays, gameTrendDays, asiaTrackerDays, hasExtendedAccess, detailView,
}) {
  const requiredOverviewDays = Math.max(
    DEFAULT_OVERVIEW_HISTORY_DAYS,
    trendDays,
    athDays,
    gameTrendDays,
    asiaTrackerDays
  );

  const athView = detailView === "ath";
  const loadOverview = useCallback(async () => {
    const force = athView && shouldRunAthForceRefresh();
    const range = requiredOverviewDays;
    const extendedAccess = hasExtendedAccess && range > 180;
    const cacheKey = `days_${range}_${extendedAccess ? "extended" : "standard"}`;
    const cached = force ? null : overviewCache.get(cacheKey);
    if (cached) return cached;

    const json = await fetchOverviewSharedWithOptions(range, { force, extendedAccess });
    const payload = normalizeLiveOverviewPayload(json);
    overviewCache.set(cacheKey, payload, OVERVIEW_TTL);
    overviewCache.cleanup();
    if (force) markAthForceRefreshNow();
    return payload;
  }, [athView, hasExtendedAccess, requiredOverviewDays]);

  const { data, loading: overviewLoading, error } = useAsyncResource(loadOverview);
  const overviewError = error?.message ?? "";
  const {
    dailyTotals = [], slugAverages = [], slugDetails = [], trendDelta = null,
    todayPeak = null, yesterdayPeak = null, lobbyAth = null, generatedAt: overviewGeneratedAt = null,
  } = data ?? {};
  const slugDailyMap = useMemo(() => new Map(data?.slugDailyEntries ?? []), [data]);
  return {
    overviewLoading, overviewError, dailyTotals, slugAverages, slugDetails,
    slugDailyMap, trendDelta, todayPeak, yesterdayPeak, lobbyAth, overviewGeneratedAt,
  };
}
