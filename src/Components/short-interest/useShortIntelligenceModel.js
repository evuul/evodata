"use client";

// Data and derived state for the short intelligence dashboard.

import { useCallback, useMemo, useState } from "react";
import { useAsyncResource } from "@/hooks/useAsyncResource";
import { fetchShortHistory, fetchShortSnapshotDetails } from "@/lib/shortSnapshotClient";
import { fetchShortActivityShared } from "@/lib/marketDataClient";
import { totalSharesData } from "@/lib/registeredShares";
import { useStockPriceContext } from "@/context/StockPriceContext";

export const VIEW_OPTIONS = [
  { value: "blanking", labelSv: "Blankningstrend", labelEn: "Short interest trend" },
  { value: "trading", labelSv: "Handel & andelar", labelEn: "Trading & short share" },
];

export const BLANKING_RANGES = [7, 30, 90];
export const TRADING_RANGES_DESKTOP = [14, 30, 90];
export const TRADING_RANGES_MOBILE = [7, 14, 30];

export const LATEST_TOTAL_SHARES = totalSharesData?.[totalSharesData.length - 1]?.totalShares || null;

export const formatPercent = (value, digits = 2) =>
  Number.isFinite(value) ? `${value.toFixed(digits)}%` : "–";

export const formatNumber = (value) => (Number.isFinite(value) ? value.toLocaleString("sv-SE") : "–");

export const formatMillion = (value, digits = 1) =>
  Number.isFinite(value) ? value.toLocaleString("sv-SE", { maximumFractionDigits: digits }) : "–";

export const shortLabel = (dateStr) => {
  try {
    const date = new Date(`${dateStr}T00:00:00Z`);
    return date.toLocaleDateString("sv-SE", { month: "short", day: "numeric" });
  } catch {
    return dateStr;
  }
};

export const fullLabel = (dateStr) => {
  try {
    const date = new Date(`${dateStr}T00:00:00Z`);
    return date.toLocaleDateString("sv-SE", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return dateStr;
  }
};

export const buildTradingSeries = (items) =>
  items.map((item) => ({
    date: item.date,
    xLabel: shortLabel(item.date),
    volumeShares: item.volumeShares,
    volumeM: Number.isFinite(item.volumeShares) ? item.volumeShares / 1_000_000 : null,
    volumeAverage5M: Number.isFinite(item.volumeAverage5) ? item.volumeAverage5 / 1_000_000 : null,
    shortSharePct: item.shortShareOfVolumePercent,
    shortShareAvg5: item.shortShareOfVolumeAverage5,
    shortChangeShares: item.shortChangeShares,
  }));

export const computeBlankingSummary = (series, stockPrice, liveSnapshot = null) => {
  if (!series.length && !Number.isFinite(liveSnapshot?.totalPercent)) {
    return {
      latestPercent: null,
      latestDate: null,
      deltaPP: null,
      deltaShares: null,
      totalShares: null,
      totalValue: null,
      valueDelta: null,
    };
  }

  const latestHistory = series.length ? series[series.length - 1] : null;
  const previous = series.length > 1 ? series[series.length - 2] : null;
  const livePercent = Number.isFinite(liveSnapshot?.totalPercent) ? Number(liveSnapshot.totalPercent) : null;
  const latestPercent =
    livePercent ?? (Number.isFinite(Number(latestHistory?.percent)) ? Number(latestHistory.percent) : null);
  const latestDate = liveSnapshot?.observedDate ?? latestHistory?.date ?? null;
  const sameDate =
    Boolean(liveSnapshot?.observedDate) &&
    Boolean(latestHistory?.date) &&
    liveSnapshot.observedDate === latestHistory.date;
  const historyDelta =
    previous && latestHistory
      ? Number((Number(latestHistory.percent) - Number(previous.percent)).toFixed(2))
      : null;
  const liveDelta =
    Number.isFinite(livePercent) && Number.isFinite(latestHistory?.percent)
      ? Number((livePercent - Number(latestHistory.percent)).toFixed(2))
      : null;
  const deltaPP = sameDate ? historyDelta : (liveDelta ?? historyDelta);

  const totalShares =
    Number.isFinite(latestPercent) && LATEST_TOTAL_SHARES
      ? Math.round((latestPercent / 100) * LATEST_TOTAL_SHARES)
      : null;
  const deltaShares =
    deltaPP != null && LATEST_TOTAL_SHARES ? Math.round((deltaPP / 100) * LATEST_TOTAL_SHARES) : null;

  const price = stockPrice?.price?.regularMarketPrice?.raw;
  const totalValue = totalShares != null && Number.isFinite(price) ? totalShares * price : null;
  const valueDelta = deltaShares != null && Number.isFinite(price) ? deltaShares * price : null;

  return {
    latestPercent,
    latestDate,
    deltaPP,
    deltaShares,
    totalShares,
    totalValue,
    valueDelta,
  };
};

const buildBlankingSeries = (items, limit) => {
  const safeLimit = Math.max(limit, 1);
  return items.slice(-safeLimit).map((item) => ({
    ...item,
    xLabel: shortLabel(item.date),
  }));
};

const mergeLiveSnapshotIntoHistory = (history, liveSnapshot) => {
  const items = Array.isArray(history) ? history.slice() : [];
  const date = typeof liveSnapshot?.observedDate === "string" ? liveSnapshot.observedDate : null;
  const percent = Number(liveSnapshot?.totalPercent);
  if (!date || !Number.isFinite(percent)) return items;

  const updated = { date, percent: +percent.toFixed(2) };
  const idx = items.findIndex((item) => item?.date === date);
  if (idx >= 0) {
    items[idx] = updated;
  } else {
    items.push(updated);
  }

  return items.sort((a, b) => String(a.date).localeCompare(String(b.date)));
};

const buildBlankingDomain = (series) => {
  if (!series.length) return [0, 1];
  const values = series.map((item) => item.percent).filter(Number.isFinite);
  if (!values.length) return [0, 1];
  let min = Math.min(...values);
  let max = Math.max(...values);
  const range = max - min;
  const padding = range > 0 ? range * 0.1 : 0.3;
  min = Math.max(0, min - padding);
  max = max + padding;
  if (min === max) {
    min = Math.max(0, min - 0.5);
    max = max + 0.5;
  }
  return [Math.floor(min * 10) / 10, Math.ceil(max * 10) / 10];
};

const buildLatestTradingSummary = (latestTrading, meta = null) => {
  if (!latestTrading && !meta) return null;
  return {
    date: latestTrading?.date ? fullLabel(latestTrading.date) : null,
    volumeM: Number.isFinite(latestTrading?.volumeShares) ? latestTrading.volumeShares / 1_000_000 : null,
    shortPercent: Number.isFinite(latestTrading?.shortShareOfVolumePercent)
      ? formatPercent(latestTrading.shortShareOfVolumePercent)
      : null,
    netChange: Number.isFinite(latestTrading?.shortChangeShares)
      ? `${latestTrading.shortChangeShares > 0 ? "+" : latestTrading.shortChangeShares < 0 ? "-" : ""}${formatNumber(
          Math.abs(latestTrading.shortChangeShares),
        )}`
      : "–",
    daysToCover: Number.isFinite(meta?.daysToCoverEstimate)
      ? meta.daysToCoverEstimate
      : Number.isFinite(latestTrading?.daysToCoverEstimate)
        ? latestTrading.daysToCoverEstimate
        : Number.isFinite(latestTrading?.daysToCover)
          ? latestTrading.daysToCover
          : null,
    currentShortInterestPercent: Number.isFinite(meta?.currentShortInterestPercent)
      ? formatPercent(meta.currentShortInterestPercent)
      : null,
    currentShortInterestShares: Number.isFinite(meta?.currentShortInterestShares)
      ? meta.currentShortInterestShares
      : null,
    currentShortInterestDate: meta?.currentShortInterestDate
      ? fullLabel(meta.currentShortInterestDate)
      : null,
    averageDailyVolumeShares: Number.isFinite(meta?.averageDailyVolumeShares)
      ? meta.averageDailyVolumeShares
      : null,
  };
};

const emptyRows = [];

async function loadHistory(options) {
  const history = await fetchShortHistory(options);
  const rows = history.items.map((item, idx, arr) => {
    const prev = idx > 0 ? arr[idx - 1] : null;
    const prevPercent = prev != null ? prev.percent : null;
    const delta =
      prevPercent != null && Number.isFinite(prevPercent) && Number.isFinite(item.percent)
        ? Number(item.percent - prevPercent).toFixed(2)
        : null;
    return {
      date: item.date,
      percent: item.percent,
      delta: delta != null ? Number(delta) : null,
    };
  });
  return { rows, updatedAt: history.updatedAt };
}

async function loadTrading(days) {
  const json = await fetchShortActivityShared(days);
  if (json?.ok === false) throw new Error(json.error || "Trading activity is unavailable");
  return {
    items: Array.isArray(json?.items) ? json.items : [],
    latest: json?.latest ?? null,
    aggregateShare: Number.isFinite(json?.aggregateShare) ? json.aggregateShare : null,
    meta: {
      daysToCoverEstimate: Number.isFinite(json?.daysToCoverEstimate) ? json.daysToCoverEstimate : null,
      currentShortInterestPercent: Number.isFinite(json?.currentShortInterestPercent)
        ? json.currentShortInterestPercent
        : null,
      currentShortInterestShares: Number.isFinite(json?.currentShortInterestShares)
        ? json.currentShortInterestShares
        : null,
      currentShortInterestDate: json?.currentShortInterestDate ?? null,
      averageDailyVolumeShares: Number.isFinite(json?.averageDailyVolumeShares)
        ? json.averageDailyVolumeShares
        : null,
    },
  };
}
export function useShortIntelligenceModel({ isMobile, translate }) {
  const { stockPrice } = useStockPriceContext();
  const [view, setView] = useState("blanking");
  const [blankingRange, setBlankingRange] = useState(30);
  const history = useAsyncResource(loadHistory);
  const snapshot = useAsyncResource(fetchShortSnapshotDetails);
  const blankingLoading = history.loading;
  const blankingData = history.data?.rows ?? emptyRows;
  const blankingUpdatedAt = history.data?.updatedAt ?? null;
  const shortSnapshotLoading = snapshot.loading;
  const shortSnapshot = snapshot.data?.snapshot ?? null;
  const publicPositions = snapshot.data?.publicPositions ?? emptyRows;
  const publicPositionsError = snapshot.error
    ? translate("Kunde inte hämta publika blankare", "Could not fetch public short positions")
    : (snapshot.data?.publicPositionsError ?? "");
  const refreshBlanking = () => Promise.all([history.refresh(), snapshot.refresh()]);

  const tradingRanges = isMobile ? TRADING_RANGES_MOBILE : TRADING_RANGES_DESKTOP;
  const [selectedRange, setTradingRange] = useState(30);
  const tradingRange = tradingRanges.includes(selectedRange) ? selectedRange : tradingRanges.at(-1);
  const loadRange = useCallback(() => loadTrading(tradingRange), [tradingRange]);
  const { data: trading, loading: tradingLoading, error } = useAsyncResource(loadRange);
  const tradingItems = trading?.items ?? emptyRows;
  const latestTrading = trading?.latest ?? null;
  const latestTradingMeta = trading?.meta ?? null;
  const aggregateShare = trading?.aggregateShare ?? null;
  const tradingError = error ? translate("Kunde inte hämta handelsdata", "Could not fetch trading data") : "";

  const blankingSeries = useMemo(
    () => buildBlankingSeries(mergeLiveSnapshotIntoHistory(blankingData, shortSnapshot), blankingRange),
    [blankingData, shortSnapshot, blankingRange],
  );

  const blankingSummary = useMemo(
    () => computeBlankingSummary(blankingSeries, stockPrice, shortSnapshot),
    [blankingSeries, stockPrice, shortSnapshot],
  );

  const blankingDomain = useMemo(() => buildBlankingDomain(blankingSeries), [blankingSeries]);

  const blankingAxisInterval = useMemo(() => {
    const length = blankingSeries.length;
    if (!length) return 0;
    const divisor = isMobile ? 6 : 10;
    return Math.max(Math.floor(length / divisor) - 1, 0);
  }, [blankingSeries, isMobile]);

  const tradingSeries = useMemo(() => buildTradingSeries(tradingItems), [tradingItems]);

  const tradingAxisInterval = useMemo(() => {
    const length = tradingSeries.length;
    if (!length) return 0;
    const divisor = isMobile ? 6 : 12;
    return Math.max(Math.floor(length / divisor) - 1, 0);
  }, [tradingSeries, isMobile]);

  const latestTradingSummary = useMemo(
    () => buildLatestTradingSummary(latestTrading, latestTradingMeta),
    [latestTrading, latestTradingMeta],
  );

  const activeLoading = view === "blanking" ? blankingLoading || shortSnapshotLoading : tradingLoading;

  return {
    view,
    setView,
    blankingRange,
    setBlankingRange,
    blankingLoading,
    blankingData,
    blankingUpdatedAt,
    shortSnapshot,
    shortSnapshotLoading,
    publicPositions,
    publicPositionsError,
    tradingRanges,
    tradingRange,
    setTradingRange,
    tradingLoading,
    tradingError,
    tradingItems,
    aggregateShare,
    latestTrading,
    latestTradingMeta,
    blankingSeries,
    blankingSummary,
    blankingDomain,
    blankingAxisInterval,
    tradingSeries,
    tradingAxisInterval,
    latestTradingSummary,
    activeLoading,
    refreshBlanking,
  };
}
