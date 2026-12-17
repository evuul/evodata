// Applies verified regular-lobby days consistently to trends, forecasts and aggregate consumers.

import { applyApprovedLobbyTrendEstimates } from "./lobbyTrendEstimates.js";
import { GAMES, FORECAST_GAME_IDS } from "../config/games.js";
import { REGULAR_LOBBY_DAILY_METHOD, regularLobbyCatalogForDate } from "./regularLobbyDaily.js";
import { composeLobbyOverviewSnapshots } from "./lobbyOverviewSnapshot.js";

export function isRegularLobbyDailyRecord(record, catalog = GAMES) {
  const ids = regularLobbyCatalogForDate(record?.date, catalog).map(game => game.id).sort();
  const validCoverage = Number.isInteger(record?.coverage?.slots) && Number.isInteger(record?.coverage?.expectedSlots)
    && [138, 144, 150].includes(record.coverage.expectedSlots)
    && record.coverage.slots >= 0 && record.coverage.slots <= record.coverage.expectedSlots
    && Array.isArray(record.coverage.missingHours);
  const validIdentity = record?.method === REGULAR_LOBBY_DAILY_METHOD
    && /^\d{4}-\d{2}-\d{2}$/.test(record.date) && Number.isFinite(Date.parse(record.computedAt))
    && JSON.stringify(record.gameIds) === JSON.stringify(ids);
  if (!validCoverage || !validIdentity) return false;
  const hasValidAverages = Object.keys(record.averages ?? {}).length === ids.length
    && ids.every(id => Number.isFinite(record.averages[id]) && record.averages[id] >= 0 && record.averages[id] <= 5_000_000);
  if (record.complete === true) {
    return hasValidAverages
      && record.coverage.slots >= Math.ceil(record.coverage.expectedSlots * 0.9)
      && record.coverage.missingHours.length === 0;
  }
  if (record.complete !== false || record.reason !== "insufficient-daily-coverage") return false;
  if (record.partial !== true) return record.averages == null && record.avgPlayers == null;
  return hasValidAverages
    && record.coverage.slots >= Math.ceil(record.coverage.expectedSlots * 0.5)
    && Number.isFinite(record.observedCoveragePct)
    && record.observedCoveragePct >= 50
    && record.observedCoveragePct < 100;
}

export function hasUsableRegularLobbyAverage(record) {
  return record?.complete === true || record?.partial === true;
}

export function applyRegularLobbyDailyToAggregates(aggregates, records, { catalog = GAMES } = {}) {
  const result = new Map([...aggregates].map(([id, dates]) => [id, new Map(dates)]));
  for (const record of records.filter(r => isRegularLobbyDailyRecord(r, catalog))) {
    if (!hasUsableRegularLobbyAverage(record)) {
      for (const dates of result.values()) dates.delete(record.date);
      continue;
    }
    for (const [id, dates] of result) {
      if (!record.gameIds.includes(id)) dates.delete(record.date);
    }
    for (const [id, average] of Object.entries(record.averages)) {
      const dates = result.get(id);
      if (!dates) continue;
      dates.set(record.date, {
        ...dates.get(record.date), sum: average * record.coverage.slots,
        count: record.coverage.slots, method: record.method,
      });
    }
  }
  return result;
}

export function applyRegularLobbyDailyToOverview(overview, records, {
  catalog = GAMES, days = 730, forecastIds = FORECAST_GAME_IDS,
} = {}) {
  if (!overview) return overview;
  const corrections = new Map();
  for (const record of records) {
    if (isRegularLobbyDailyRecord(record, catalog)) corrections.set(record.date, record);
  }
  if (!corrections.size) return applyApprovedLobbyTrendEstimates(overview, { days });

  const quality = { ...overview.dailyQuality };
  const partialDates = new Set(Array.isArray(overview.partialDates) ? overview.partialDates : []);
  const dailyTotals = [];
  const forecastDailyTotals = [];
  const slugDaily = {};
  let generatedAt = overview.generatedAt ?? null;
  for (const record of corrections.values()) {
    const observedCoveragePct = Number.isFinite(record.observedCoveragePct)
      ? record.observedCoveragePct
      : Math.round((record.coverage.slots / record.coverage.expectedSlots) * 10_000) / 100;
    quality[record.date] = {
      method: record.method,
      complete: record.complete,
      partial: record.partial === true,
      observedCoveragePct,
      games: record.gameIds.length,
      ...record.coverage,
    };
    partialDates.delete(record.date);
    if (record.partial === true) partialDates.add(record.date);
    if (record.computedAt && (!generatedAt || record.computedAt > generatedAt)) generatedAt = record.computedAt;
    if (!hasUsableRegularLobbyAverage(record)) continue;
    const provenance = record.partial === true ? { partial: true, observedCoveragePct } : {};
    let total = 0;
    let forecast = 0;
    for (const [id, avg] of Object.entries(record.averages)) {
      total += avg;
      if (forecastIds.has(id)) forecast += avg;
      (slugDaily[id] ??= []).push({ date: record.date, avg, ...provenance });
    }
    dailyTotals.push({ date: record.date, avgPlayers: Math.round(total * 100) / 100, ...provenance });
    forecastDailyTotals.push({ date: record.date, avgPlayers: Math.round(forecast * 100) / 100, ...provenance });
  }

  // Remove superseded rows before computing averages, including games not tracked on that date.
  const keep = row => !corrections.has(row.date);
  const filterGames = values => Object.fromEntries(
    Object.entries(values ?? {}).map(([id, rows]) => [id, rows.filter(keep)])
  );
  const base = {
    ...overview,
    dailyTotals: (overview.dailyTotals ?? []).filter(keep),
    rawDailyTotals: (overview.rawDailyTotals ?? overview.dailyTotals ?? []).filter(keep),
    adjustedDailyTotals: (overview.adjustedDailyTotals ?? overview.dailyTotals ?? []).filter(keep),
    forecastDailyTotals: (overview.forecastDailyTotals ?? []).filter(keep),
    slugDaily: filterGames(overview.slugDaily),
    rawSlugDaily: filterGames(overview.rawSlugDaily ?? overview.slugDaily),
  };
  const result = composeLobbyOverviewSnapshots(base, {
    dailyTotals, forecastDailyTotals, slugDaily, rawSlugDaily: slugDaily,
  }, days);
  return applyApprovedLobbyTrendEstimates({
    ...result, dailyQuality: quality, generatedAt,
    partialDates: [...partialDates].sort(),
    estimatedDates: result.estimatedDates.filter(date => !corrections.has(date)),
    averages: { ...result.averages, days7: result.dailyTotals.slice(-7), days30: result.dailyTotals.slice(-30) },
  }, { days });
}
