// Overlay reviewed gaps on the chart response only. Forecasts, exports and raw observations stay measured.
import { recoveredLobbyDays } from "../app/data/recoveredLobbyDays.js";
import { regularLobbyCatalogForDate } from "./regularLobbyDaily.js";
import { composeLobbyOverviewSnapshots } from "./lobbyOverviewSnapshot.js";

// These gaps predate the retained ten-minute archive. Only use games tracked on both reference days.
const weekdayGaps = new Map([
  ["2026-02-21", 24],
  ["2026-02-22", 24],
  ["2026-02-23", 24],
  ["2026-02-24", 24],
  ["2026-04-25", 24],
  ["2026-04-26", 24],
  ["2026-09-05", 37],
]);

function comparableGames(overview, date, sources) {
  if (sources?.length !== 2) return null;
  const rows = {};
  for (const { id } of regularLobbyCatalogForDate(date)) {
    const values = sources.map((source) => {
      const row = overview.slugDaily?.[id]?.find((point) => point.date === source);
      return row && !row.estimated && !row.partial ? row.avg : null;
    });
    if (values.every((value) => Number.isFinite(value) && value >= 0)) {
      rows[id] = { avg: Math.round((values[0] + values[1]) * 50) / 100 };
    }
  }
  return rows;
}

function weekdaySources(date, totals, overview) {
  const sources = [-7, 7].map((offset) => new Date(Date.parse(date) + offset * 86400000).toISOString().slice(0, 10));
  const usable = sources.every((source) => {
    const row = totals.get(source);
    return (
      row &&
      !row.estimated &&
      !row.partial &&
      !overview.estimatedDates?.includes(source) &&
      !overview.partialDates?.includes(source) &&
      overview.dailyQuality?.[source]?.complete !== false
    );
  });
  return usable ? sources : null;
}

export function recoverLobbyTrends(overview, days, today) {
  const quality = { ...overview.dailyQuality };
  const totals = new Map(overview.dailyTotals?.map((row) => [row.date, row]));
  const dailyTotals = [];
  const slugDaily = {};
  const start = Date.parse(today) - days * 86400000;
  for (const date of new Set([...Object.keys(quality), ...weekdayGaps.keys()])) {
    const info = quality[date] ?? { complete: false };
    if (date >= today || Date.parse(date) < start || info?.complete !== false || info.partial) continue;
    if (
      !weekdayGaps.has(date) &&
      info.estimateMethod !== "adjacent-day-average" &&
      !recoveredLobbyDays.some((day) => day.date === date)
    )
      continue;
    const existing = totals.get(date);
    if (existing && !(existing.estimated || overview.estimatedDates?.includes(date))) continue;
    const archive = recoveredLobbyDays.find((day) => day.date === date);
    const weekly = weekdayGaps.has(date);
    const sourceDates = weekly ? weekdaySources(date, totals, overview) : info.sourceDates;
    const rows = archive?.rows ?? comparableGames(overview, date, sourceDates);
    if (!rows) continue;
    if (!existing) {
      const entries = Object.values(rows);
      if (entries.length !== (weekdayGaps.get(date) ?? info.games) || (archive && info.expectedSlots !== 144)) continue;
      const avgPlayers = Math.round(entries.reduce((sum, row) => sum + row.avg, 0) * 100) / 100;
      dailyTotals.push({ date, avgPlayers, estimated: true });
      quality[date] = {
        ...info,
        estimated: true,
        estimateMethod: weekly ? "same-weekday-average" : "per-game-weekday-slots",
        sourceDates: archive?.sourceDates ?? sourceDates,
      };
    }
    for (const [id, row] of Object.entries(rows)) {
      if (overview.slugDaily?.[id]?.some((point) => point.date === date)) continue;
      const estimated = !archive || row.slots < 130 || row.imputed > 0;
      (slugDaily[id] ??= []).push({ date, ...row, estimated });
    }
  }
  if (!dailyTotals.length && !Object.keys(slugDaily).length) return overview;
  const merged = composeLobbyOverviewSnapshots(
    overview,
    {
      dailyTotals,
      slugDaily,
      rawDailyTotals: [],
      rawSlugDaily: {},
      estimatedDates: dailyTotals.map((row) => row.date),
    },
    days,
  );
  return {
    ...overview,
    dailyTotals: merged.dailyTotals,
    dailyQuality: quality,
    estimatedDates: merged.estimatedDates,
    trendDelta: merged.trendDelta,
    slugDaily: merged.slugDaily,
    slugAverages: merged.slugAverages,
    averages: { ...overview.averages, days7: merged.dailyTotals.slice(-7), days30: merged.dailyTotals.slice(-30) },
  };
}
