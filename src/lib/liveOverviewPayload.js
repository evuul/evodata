// Normalizes the lobby overview API response for the live players panel.

import { normalizeLobbyTrendRows } from "./lobbyTrendEstimates.js";
import {
  normalizeDailySeries,
  normalizeLobbyAth,
  normalizeTodayPeak,
  normalizeTrendDelta,
} from "./livePlayersControlPanel.js";

const normalizeTotals = (rows, fallback) => Array.isArray(rows)
  ? rows.map((row) => ({ date: row?.date, avgPlayers: Number(row?.avgPlayers) }))
      .filter((row) => row.date && Number.isFinite(row.avgPlayers))
  : fallback;

const normalizePeak = (peak) => {
  const value = Number(peak?.value);
  return Number.isFinite(value) ? { value: Math.round(value), at: peak?.at ?? null } : null;
};

export function normalizeLiveOverviewPayload(json) {
  const dailyTotals = normalizeLobbyTrendRows(json);
  return {
    dailyTotals,
    adjustedDailyTotals: normalizeTotals(json?.adjustedDailyTotals, dailyTotals),
    rawDailyTotals: normalizeTotals(json?.rawDailyTotals, dailyTotals),
    slugAverages: Array.isArray(json?.slugAverages)
      ? json.slugAverages.map((item) => ({ slug: item?.slug, avgPlayers: Number(item?.avgPlayers) }))
          .filter((item) => typeof item.slug === "string" && Number.isFinite(item.avgPlayers))
      : [],
    slugDetails: Array.isArray(json?.slugDetails)
      ? json.slugDetails.filter((item) => typeof item?.slug === "string")
          .map((item) => ({ slug: item.slug, latest: normalizePeak(item.latest), ath: normalizePeak(item.ath) }))
      : [],
    slugDailyEntries: Object.entries(json?.slugDaily ?? {}).map(([slug, series]) => [slug, normalizeDailySeries(series)]),
    trendDelta: normalizeTrendDelta(json?.trendDelta),
    todayPeak: normalizeTodayPeak(json?.todayPeak),
    yesterdayPeak: normalizeTodayPeak(json?.yesterdayPeak),
    lobbyAth: normalizeLobbyAth(json?.ath),
    generatedAt: json?.generatedAt || null,
  };
}
