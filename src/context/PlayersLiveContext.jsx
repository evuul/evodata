"use client";

// Provides shared live player counts and lobby statistics to authenticated dashboard views.

import { hasPremiumAccess } from "@/lib/subscriberAccess";
import React, { createContext, useContext, useEffect, useMemo, useRef, useState, useCallback } from "react";
import { GAMES as GAME_CONFIG } from "@/config/games";
import { useHourlyLobbyComparison } from "@/hooks/useHourlyLobbyComparison";
import { useAuth } from "@/context/AuthContext";
import {
  fetchAllPlayersShared,
  fetchLatestPlayersShared,
  fetchLobbyStatsShared,
} from "@/lib/casinoScoresClient";
import { fetchHourlyLobbyBaseline, shouldReuseHourlyRequest } from "@/lib/hourlyLobbyClient";
import { subscribeLiveDataSource } from "@/lib/liveDataCoordinator";
import { mergePlayerCounts } from "@/lib/livePlayerSnapshot";
import { useAsyncResource } from "@/hooks/useAsyncResource";
import { HOURLY_BASELINE_DAYS } from "@/lib/hourlyLobbyPolicy";

export const GAMES = GAME_CONFIG;

// 🔁 Gemensam cooldown / intervall
export const PLAYERS_POLL_INTERVAL_MS = 20 * 60 * 1000; // 20 minuter
const MIN_COOLDOWN_MS = PLAYERS_POLL_INTERVAL_MS;

const PlayersLiveContext = createContext(undefined);
const emptyPlayers = {};
const emptyStats = { todayPeak: null, yesterdayPeak: null, lobbyAth: null, updatedAt: null };

async function loadPlayers(options) {
  try {
    const json = await fetchAllPlayersShared(options);
    if (!json?.ok) throw new Error("Live player data is unavailable");
    return json;
  } catch (error) {
    if (options) throw error;
    const cached = await fetchLatestPlayersShared();
    if (!cached?.ok || !Array.isArray(cached.items)) throw error;
    return { ...cached, cached: true };
  }
}

function mergeSnapshot(previous, snapshot) {
  const timestamp = Date.parse(snapshot.fetchedAt ?? snapshot.updatedAt);
  return {
    data: mergePlayerCounts(GAMES, previous?.data, snapshot.items),
    lastUpdated: Number.isFinite(timestamp) ? new Date(timestamp) : previous?.lastUpdated ?? null,
    cached: snapshot.cached,
  };
}

async function loadStats({ force = true } = {}) {
  const json = await fetchLobbyStatsShared({ force });
  if (!json?.ok) throw new Error("Lobby statistics unavailable");
  return {
    todayPeak: json.todayPeak ?? null,
    yesterdayPeak: json.yesterdayPeak ?? null,
    lobbyAth: json.lobbyAth ?? null,
    updatedAt: json.updatedAt ?? null,
  };
}

export function PlayersLiveProvider({ children, enabled = true }) {
  const { token, user } = useAuth();
  const hasHourlyAccess = hasPremiumAccess(user);
  const hourlyAccessKey = enabled && hasHourlyAccess ? String(user?.email || "").trim().toLowerCase() : null;
  const { data: snapshot, loading, error: playerError, refresh: refreshPlayers } =
    useAsyncResource(loadPlayers, enabled, mergeSnapshot);
  const { data: stats, refresh: refreshStats } = useAsyncResource(loadStats, enabled);
  const data = snapshot?.data ?? emptyPlayers;
  const lastUpdated = snapshot?.lastUpdated ?? null;
  const error = playerError || snapshot?.cached ? "Live player data is unavailable" : "";
  const lobbyStats = stats ?? emptyStats;
  const [hourlyRequest, setHourlyRequest] = useState(null);
  const [hourlyLoading, setHourlyLoading] = useState(false);
  const [hourlyError, setHourlyError] = useState("");
  const lastFetchRef = useRef(0);
  const lastHourlyStatsFetchRef = useRef({ accessKey: null, at: 0 });
  const activeHourlyAccessKeyRef = useRef(null);

  const fetchHourlyStats = useCallback(async (force = false) => {
    if (!enabled || !hourlyAccessKey) return null;
    const now = Date.now();
    const previous = lastHourlyStatsFetchRef.current;
    if (!force && shouldReuseHourlyRequest(previous, hourlyAccessKey, now)) {
      return null;
    }

    const requestState = { accessKey: hourlyAccessKey, at: now };
    lastHourlyStatsFetchRef.current = requestState;
    setHourlyRequest((current) => current?.key === hourlyAccessKey ? current : { key: hourlyAccessKey, baseline: null });
    setHourlyLoading(true);
    setHourlyError("");
    try {
      const json = await fetchHourlyLobbyBaseline(token);
      if (activeHourlyAccessKeyRef.current !== hourlyAccessKey || lastHourlyStatsFetchRef.current !== requestState) return null;
      setHourlyRequest({ key: hourlyAccessKey, baseline: json?.baseline ?? null });
      return json;
    } catch (error) {
      if (activeHourlyAccessKeyRef.current !== hourlyAccessKey || lastHourlyStatsFetchRef.current !== requestState) return null;
      requestState.failed = true;
      setHourlyError(error instanceof Error ? error.message : String(error));
      return null;
    } finally {
      if (activeHourlyAccessKeyRef.current === hourlyAccessKey
          && lastHourlyStatsFetchRef.current === requestState) {
        setHourlyLoading(false);
      }
    }
  }, [enabled, hourlyAccessKey, token]);

  useEffect(() => {
    if (activeHourlyAccessKeyRef.current === hourlyAccessKey) return;
    activeHourlyAccessKeyRef.current = hourlyAccessKey;
    lastHourlyStatsFetchRef.current = { accessKey: null, at: 0 };
  }, [hourlyAccessKey]);

  const fetchAll = useCallback(async (force = false) => {
    if (!enabled) return;
    const now = Date.now();
    if (!force && document.visibilityState !== "visible") return;
    if (!force && !error && now - lastFetchRef.current < MIN_COOLDOWN_MS) return;
    lastFetchRef.current = now;
    await Promise.all([refreshPlayers({ force }), refreshStats({ force })]);
  }, [enabled, error, refreshPlayers, refreshStats]);

  useEffect(() => {
    if (!enabled) return;
    lastFetchRef.current = Date.now();
    const refresh = () => fetchAll(false);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    const unsubscribe = subscribeLiveDataSource("players", refresh, PLAYERS_POLL_INTERVAL_MS);
    return () => {
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
      unsubscribe();
    };
  }, [enabled, fetchAll]);

  const hourlyReady = Boolean(enabled && hourlyAccessKey && hourlyRequest?.key === hourlyAccessKey);
  const hourlyBaseline = hourlyReady ? hourlyRequest.baseline : null;
  const hourlyView = useHourlyLobbyComparison({
    baseline: hourlyBaseline,
    liveGames: data,
    enabled: hourlyReady,
    refreshBaseline: fetchHourlyStats,
  });
  const hourlyComparison = useMemo(() => {
    const row = hourlyView.rows.find((candidate) => candidate.isCurrentHour && candidate.delta != null);
    return row ? {
      ...row,
      baselineAvg: row.baseline,
      requestedDays: HOURLY_BASELINE_DAYS,
      comparableGames: hourlyView.coverage.expectedGames,
    } : null;
  }, [hourlyView]);

  const value = useMemo(
    () => ({
      data,
      loading,
      error,
      lastUpdated,
      refresh: (force = false) => fetchAll(force),
      GAMES,
      lobbyStats: { ...lobbyStats, hourlyBaseline, hourlyComparison },
      hourlyView,
      hourlyLoading: hourlyReady && hourlyLoading,
      hourlyError: hourlyReady ? hourlyError : "",
      refreshHourlyStats: fetchHourlyStats,
    }),
    [data, loading, error, lastUpdated, fetchAll, lobbyStats, hourlyBaseline, hourlyComparison, hourlyView, hourlyReady, hourlyLoading, hourlyError, fetchHourlyStats]
  );

  return <PlayersLiveContext.Provider value={value}>{children}</PlayersLiveContext.Provider>;
}

export function usePlayersLive() {
  const ctx = useContext(PlayersLiveContext);
  if (!ctx) throw new Error("usePlayersLive must be used within PlayersLiveProvider");
  return ctx;
}
