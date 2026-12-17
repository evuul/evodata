// Combines the bundled history with measured lobby days and per-game records.

import averagePlayersData from "../app/data/averagePlayers.json" with { type: "json" };
import { mergeDailyLobbyHistory } from "./monthlyLobbyActivity.js";
import { recomputeTrendDelta } from "./lobbyOverviewBackfill.js";
import { stockholmYMDFromTs } from "./csMeasurements.js";
import { mergeGameAthIntoOverview } from "./gameAthOverview.js";
import { applyRegularLobbyDailyToOverview } from "./regularLobbyDailySnapshot.js";

export const STATIC_DAILY = (() => {
  // Gör parsing en gång per process
  if (!Array.isArray(averagePlayersData)) return [];
  return averagePlayersData
    .map((row) => {
      const date = row?.Datum || row?.date || null;
      const players = Number(row?.Players ?? row?.players);
      if (!date || !Number.isFinite(players)) return null;
      return { date, players };
    })
    .filter(Boolean)
    .sort((a, b) => a.date.localeCompare(b.date));
})();

export function withExtendedStaticHistory(basePayload, targetDays) {
  if (!basePayload || targetDays <= 365) return basePayload;

  const dailyTotals = mergeDailyLobbyHistory(STATIC_DAILY, basePayload.dailyTotals).slice(-targetDays);
  const rawDailyTotals = mergeDailyLobbyHistory(
    STATIC_DAILY,
    basePayload.rawDailyTotals ?? basePayload.dailyTotals
  ).slice(-targetDays);
  const adjustedDailyTotals = mergeDailyLobbyHistory(
    STATIC_DAILY,
    basePayload.adjustedDailyTotals ?? basePayload.dailyTotals
  ).slice(-targetDays);

  return {
    ...basePayload,
    dailyTotals,
    rawDailyTotals,
    adjustedDailyTotals,
    trendDelta: recomputeTrendDelta(dailyTotals),
    rawTrendDelta: recomputeTrendDelta(rawDailyTotals),
  };
}

export function makeEtag(obj) {
  const s = JSON.stringify(obj);
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = (h * 31 + s.charCodeAt(i)) >>> 0;
  }
  return `W/"${h.toString(16)}"`;
}

export function stockholmTodayYMD() {
  return stockholmYMDFromTs(Date.now()) ?? new Date().toISOString().slice(0, 10);
}

export function correctOverview(data, { targetDays, corrections, gameAthSnapshot }) {
  const merged = mergeGameAthIntoOverview(data, gameAthSnapshot);
  return applyRegularLobbyDailyToOverview(withExtendedStaticHistory(merged, targetDays), corrections, { days: targetDays });
}
