// Provides a resilient EUR/SEK rate while preserving the latest valid observation.

'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef } from "react";
import { useAsyncResource } from "@/hooks/useAsyncResource";
import { readStoredJson, writeStoredJson } from "@/lib/clientStorage";
import { fetchFxRateShared, shouldPersistFxPayload } from "@/lib/quoteFxClient";
import { subscribeLiveDataSource } from "@/lib/liveDataCoordinator";

const DEFAULT_META = { base: "EUR", quote: "SEK", source: "fallback" };
const STORAGE_KEY = "evodata:fx:eursek";

const FxRateContext = createContext({
  rate: 11.02,
  loading: true,
  error: null,
  lastUpdated: null,
  refresh: () => {},
  meta: DEFAULT_META,
  dataStatus: "idle",
});

function readCachedRate(refreshInterval) {
  const cached = readStoredJson(STORAGE_KEY, null);
  const rate = Number(cached?.rate);
  const timestamp = Number(cached?.timestamp);
  if (!Number.isFinite(rate) || rate <= 0 || !Number.isFinite(timestamp)) return null;
  if (refreshInterval > 0 && Date.now() - timestamp >= refreshInterval) return null;
  return { rate, timestamp, meta: cached.meta ?? DEFAULT_META, status: "cache" };
}
export const FxRateProvider = ({
  children,
  fallbackRate = 11.02,
  refreshInterval = 60 * 60 * 1000, // varje timme
  enabled = true,
} = {}) => {
  const lastGoodRate = useRef(null);
  const loadRate = useCallback(async ({ force = false } = {}) => {
    const cached = !force && readCachedRate(refreshInterval);
    if (cached) {
      lastGoodRate.current = cached;
      return cached;
    }

    const result = await fetchFxRateShared({ force });
    if (result.status === "fallback" && lastGoodRate.current) {
      return { ...lastGoodRate.current, status: "stale", warning: true };
    }
    const payload = result.data;
    const parsed = Date.parse(payload.updatedAt);
    const observation = {
      rate: payload.rate,
      timestamp: Number.isFinite(parsed) ? parsed : result.updatedAt || Date.now(),
      meta: {
        base: payload.base ?? DEFAULT_META.base,
        quote: payload.quote ?? DEFAULT_META.quote,
        source: payload.source ?? "unknown",
        freshness: result.status,
      },
    };
    if (shouldPersistFxPayload(observation)) {
      lastGoodRate.current = observation;
      writeStoredJson(STORAGE_KEY, observation);
    }
    return { ...observation, status: result.status, warning: Boolean(result.error) };
  }, [refreshInterval]);

  const { data, error, loading, refresh } = useAsyncResource(loadRate, enabled);
  useEffect(() => {
    if (!enabled) return;
    return subscribeLiveDataSource("fx:eursek", () => refresh({ silent: true }), refreshInterval);
  }, [enabled, refresh, refreshInterval]);

  const value = useMemo(() => ({
    rate: data?.rate ?? fallbackRate,
    loading,
    error: error ? "Kunde inte hämta växelkurs" : data?.warning ? "Visar senast giltiga växelkurs" : null,
    lastUpdated: data ? new Date(data.timestamp) : null,
    refresh: () => refresh(),
    meta: data?.meta ?? DEFAULT_META,
    dataStatus: error ? (data ? "stale" : "fallback") : data?.status ?? "idle",
  }), [data, error, fallbackRate, loading, refresh]);

  return <FxRateContext.Provider value={value}>{children}</FxRateContext.Provider>;
};

export const useFxRateContext = () => useContext(FxRateContext);
