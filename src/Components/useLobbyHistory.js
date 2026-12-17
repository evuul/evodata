"use client";

// Loads the selected lobby history and manages refresh intervals.

import { PersistentCache } from "@/lib/persistentCache";
import { useState, useCallback, useEffect } from "react";
import { normalizeDailySeries } from "@/lib/livePlayersControlPanel";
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
  const [overviewLoading, setOverviewLoading] = useState(false);
  const [overviewError, setOverviewError] = useState("");
  const [dailyTotals, setDailyTotals] = useState([]);
  const [slugAverages, setSlugAverages] = useState([]);
  const [slugDetails, setSlugDetails] = useState([]);
  const [slugDailyMap, setSlugDailyMap] = useState(new Map());
  const [trendDelta, setTrendDelta] = useState(null);
  const [todayPeak, setTodayPeak] = useState(null);
  const [yesterdayPeak, setYesterdayPeak] = useState(null);
  const [lobbyAth, setLobbyAth] = useState(null);

  const [overviewGeneratedAt, setOverviewGeneratedAt] = useState(null);

  const requiredOverviewDays = Math.max(
    DEFAULT_OVERVIEW_HISTORY_DAYS,
    trendDays,
    athDays,
    gameTrendDays,
    asiaTrackerDays
  );

  const applyOverviewPayload = useCallback((payload) => {
    setDailyTotals(payload.dailyTotals);
    setSlugAverages(payload.slugAverages);
    setSlugDetails(payload.slugDetails);
    const entries = Array.isArray(payload.slugDailyEntries) ? payload.slugDailyEntries : [];
    const map = new Map(entries.map(([slug, series]) => [slug, normalizeDailySeries(series)]));
    setSlugDailyMap(map);
    setTrendDelta(payload.trendDelta);
    setTodayPeak(payload.todayPeak);
    setYesterdayPeak(payload.yesterdayPeak);
    setLobbyAth(payload.lobbyAth);

    setOverviewGeneratedAt(payload.generatedAt);
  }, []);

  const fetchOverview = useCallback(async (range, options = {}) => {
    const force = Boolean(options?.force);
    const usesExtendedHistory = hasExtendedAccess && Number(range) > 180;
    const cacheKey = `days_${range}_${usesExtendedHistory ? "extended" : "standard"}${force ? "_force" : ""}`;
    const cached = force ? null : overviewCache.get(cacheKey);
    if (cached) {
      setOverviewError("");
      applyOverviewPayload(cached);
      return;
    }

    setOverviewLoading(true);
    setOverviewError("");
    try {
      const json = await fetchOverviewSharedWithOptions(range, {
        force,
        extendedAccess: usesExtendedHistory,
      });

      const payload = normalizeLiveOverviewPayload(json);
      if (!force) {
        overviewCache.set(cacheKey, payload, OVERVIEW_TTL);
      }

      applyOverviewPayload(payload);
    } catch (error) {
      setOverviewError(error instanceof Error ? error.message : String(error));
    } finally {
      setOverviewLoading(false);
      overviewCache.cleanup();
    }
  }, [applyOverviewPayload, hasExtendedAccess]);

  useEffect(() => {
    fetchOverview(requiredOverviewDays);
  }, [requiredOverviewDays, fetchOverview]);

  useEffect(() => {
    if (detailView !== "ath") return;
    if (!shouldRunAthForceRefresh()) return;
    const range = Math.max(trendDays, athDays, gameTrendDays, asiaTrackerDays);
    fetchOverview(range, { force: true }).then(() => {
      markAthForceRefreshNow();
    });
  }, [detailView, trendDays, athDays, gameTrendDays, asiaTrackerDays, fetchOverview]);


  return {
    overviewLoading, overviewError, dailyTotals, slugAverages, slugDetails,
    slugDailyMap, trendDelta, todayPeak, yesterdayPeak, lobbyAth, overviewGeneratedAt,
  };
}
