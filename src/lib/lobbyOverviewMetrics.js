// Calculates observed, estimated and adjusted daily series for the dashboard and forecast.

import { computeTrailingStuckMeta, buildStuckAdjustedDailyTotals } from "./stuckGames.js";
import { dailyAverages } from "./csMeasurements.js";
import { applyDailyTotalOverrides, recomputeTrendDelta } from "./lobbyOverviewBackfill.js";
import { estimatePartialDayAverages } from "./partialDayEstimate.js";
import { FORECAST_GAME_IDS } from "../config/games.js";

const MIN_TIME_WEIGHTED_COVERAGE_MS = 12 * 60 * 60 * 1000;

export function buildDailyTotals(perSlugSeries, today) {
  const totals = new Map(); // date -> sum

  for (const { daily } of perSlugSeries) {
    for (let i = 0; i < daily.length; i++) {
      const date = daily[i].date;
      const avg = Number(daily[i].avg);
      if (!date || !Number.isFinite(avg)) continue;
      if (date >= today) continue; // hoppa över pågående dag
      totals.set(date, (totals.get(date) ?? 0) + avg);
    }
  }

  return Array.from(totals.entries())
    .map(([date, sum]) => ({
      date,
      avgPlayers: Math.round(sum * 100) / 100,
    }))
    .sort((a, b) => a.date.localeCompare(b.date));
}


function applyTimeWeightedDailyAverages(perSlugData, weightedDailyBySlug, todayYmd) {
  return perSlugData.map((item) => {
    const weightedRows = weightedDailyBySlug.get(item.slug) ?? [];
    if (!weightedRows.length) return item;

    const dailyByDate = new Map((item.daily ?? []).map((row) => [row.date, row]));
    for (const row of weightedRows) {
      if (row.date >= todayYmd || Number(row.coverageMs) < MIN_TIME_WEIGHTED_COVERAGE_MS) continue;
      dailyByDate.set(row.date, { date: row.date, avg: row.avg });
    }

    return {
      ...item,
      daily: Array.from(dailyByDate.values()).sort((left, right) => left.date.localeCompare(right.date)),
    };
  });
}

function adjustGameAverages(perSlugData, adjustments) {
  const bySlug = new Map(adjustments.map(item => [item.slug, item]));
  return perSlugData.map(item => {
    const adjustedItem = bySlug.get(item.slug) ?? item;
    const adjustedAverage =
      Array.isArray(adjustedItem.daily) && adjustedItem.daily.length
        ? Math.round(
            (adjustedItem.daily.reduce((sum, row) => sum + (Number(row?.avg) || 0), 0) /
              adjustedItem.daily.length) *
              100
          ) / 100
        : item.summary?.average ?? null;
    return {
      ...item,
      daily: adjustedItem.daily,
      summary: {
        ...(item.summary || {}),
        average: adjustedAverage,
      },
    };
  });
}

export function calculateOverviewMetrics({ perSlugData, seriesBySlug, dailyAggregates }, todayYmd, targetDays) {
  const rawSlugDaily = Object.fromEntries(perSlugData.map(({ slug, daily }) => [slug, daily]));
  const stuckBySlug = new Map();
  const weightedDailyBySlug = new Map();
  for (const { slug } of perSlugData) {
    const series = seriesBySlug.get(slug) ?? [];
    stuckBySlug.set(slug, computeTrailingStuckMeta(series, { minRun: 8 }));
    weightedDailyBySlug.set(slug, dailyAverages(series));
  }
  perSlugData = applyTimeWeightedDailyAverages(perSlugData, weightedDailyBySlug, todayYmd);
  const observedDailyTotals = applyDailyTotalOverrides(buildDailyTotals(perSlugData, todayYmd)).slice(-targetDays);
  const partialDayEstimate = estimatePartialDayAverages({
    perSlugData,
    dailyAggregates,
    weightedDailyBySlug,
  });
  perSlugData = partialDayEstimate.perSlugData;
  let dailyTotals = applyDailyTotalOverrides(buildDailyTotals(perSlugData, todayYmd)).slice(-targetDays);
  const stuckAdjusted = buildStuckAdjustedDailyTotals(perSlugData, stuckBySlug, {
    lookbackDays: 14,
  });
  perSlugData = adjustGameAverages(perSlugData, stuckAdjusted.adjustedPerSlugData);
  dailyTotals = applyDailyTotalOverrides(
    stuckAdjusted.adjustedDailyTotals.length ? stuckAdjusted.adjustedDailyTotals : dailyTotals
  );
  // Use the same game coverage for the revenue model and lobby trend.
  const forecastDailyTotals = buildDailyTotals(
    perSlugData.filter((item) => FORECAST_GAME_IDS.has(item.slug)),
    todayYmd
  ).slice(-targetDays);
  const days7 = dailyTotals.slice(-7);
  const days30 = dailyTotals.slice(-30);
  const slugAverages = perSlugData.map(({ slug, summary }) => ({
    slug,
    avgPlayers: summary.average,
  }));
  const slugDetails = perSlugData.map(({ slug, summary }) => ({
    slug,
    latest: summary.latest,
    ath: summary.ath,
  }));
  const slugDaily = Object.fromEntries(perSlugData.map(({ slug, daily }) => [slug, daily]));
  const rawDailyTotals = observedDailyTotals;

  const trendDelta = recomputeTrendDelta(dailyTotals);
  const rawTrendDelta = recomputeTrendDelta(rawDailyTotals);
  const metrics = {
    ok: true,
    dailyTotals,
    forecastDailyTotals,
    rawDailyTotals,
    adjustedDailyTotals: stuckAdjusted.adjustedDailyTotals?.length ? stuckAdjusted.adjustedDailyTotals : dailyTotals,
    averages: { days7, days30 },
    slugAverages,
    slugDetails,
    slugDaily,
    rawSlugDaily,
    trendDelta,
    rawTrendDelta,
    stuckAdjustment: stuckAdjusted.stuckAdjustment ?? [],
    estimatedDates: partialDayEstimate.estimatedDates,
  };
  return { perSlugData, metrics };
}
