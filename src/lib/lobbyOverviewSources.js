// Reads recent samples once and falls back to full series when daily aggregates are missing.

import { SERIES_SLUGS, CRAZY_TIME_A_RESET_MS } from "../config/lobbySeries.js";
import { getOverviewSeriesCache, setOverviewSeriesCache } from "./lobbyOverviewCache.js";
import { getSeriesBulk } from "./csSeries.js";
import { dailyAverages } from "./csMeasurements.js";
import { getDailySnapshot } from "./csSnapshots.js";
import { getDailyAggregates } from "./csDailyAggregates.js";
import { deserializeDailyAggregates } from "./dailyAggregatesSnapshot.js";
import { applyRecoveryForDate, resolveRecoveryDate } from "./liveTrackerRecovery.js";

async function loadSeries(days) {
  const seriesBySlug = new Map();
  const missing = [];
  for (const slug of SERIES_SLUGS) {
    const cached = getOverviewSeriesCache(slug, days);
    if (cached) seriesBySlug.set(slug, cached);
    else missing.push(slug);
  }
  if (!missing.length) return seriesBySlug;

  const fetched = await getSeriesBulk(missing, days);
  for (const slug of missing) {
    const raw = fetched.get(slug);
    const rows = Array.isArray(raw) ? raw : [];
    const series = slug === "crazy-time:a"
      ? rows.filter(point => Number.isFinite(point?.ts) && point.ts >= CRAZY_TIME_A_RESET_MS)
      : rows;
    setOverviewSeriesCache(slug, days, series);
    seriesBySlug.set(slug, series);
  }
  return seriesBySlug;
}

function reading(value, timestamp) {
  if (!Number.isFinite(value)) return null;
  return { value: Math.round(value), at: Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : null };
}

function summarize(sum, count, latestValue, latestTs, athValue, athTs) {
  return {
    average: count > 0 ? Math.round((sum / count) * 100) / 100 : null,
    latest: reading(latestValue, latestTs),
    ath: reading(athValue, athTs),
  };
}

export function summarizeAggregates(slug, perDayMap, series, todayYmd, targetDays) {
  const dates = Array.from(perDayMap.keys()).sort((a, b) => a.localeCompare(b));
  const daily = [];
  let totalSum = 0;
  let totalCount = 0;
  let latestTs = null;
  let latestValue = null;
  let athValue = null;
  let athTs = null;

  for (const date of dates) {
    const entry = perDayMap.get(date);
    if (!entry) continue;
    const { sum = 0, count = 0, max = null, maxTs = null, latestValue: lv, latestTs: lts } = entry;
    totalSum += Number(sum) || 0;
    totalCount += Number(count) || 0;

    if (lv != null && Number.isFinite(lv) && Number.isFinite(lts) && (latestTs == null || lts > latestTs)) {
      latestTs = lts;
      latestValue = lv;
    }

    if (Number.isFinite(max) && (athValue == null || max > athValue)) {
      athValue = max;
      athTs = Number.isFinite(maxTs) ? maxTs : null;
    }

    if (Number.isFinite(sum) && Number.isFinite(count) && count > 0 && date < todayYmd) {
      const avg = Math.round((sum / count) * 100) / 100;
      daily.push({ date, avg });
    }
  }

  return {
    slug,
    series,
    daily: daily.slice(-targetDays),
    summary: summarize(totalSum, totalCount, latestValue, latestTs, athValue, athTs),
  };
}

export function summarizeSeries(slug, filtered) {
  const daily = dailyAverages(filtered) || [];
  let sum = 0;
  let count = 0;
  let latestTs = null;
  let latestValue = null;
  let athValue = null;
  let athTs = null;

  for (let i = 0; i < filtered.length; i++) {
    const entry = filtered[i];
    const value = Number(entry?.value);
    const ts = Number(entry?.ts);
    if (!Number.isFinite(value)) continue;
    sum += value;
    count += 1;
    if (Number.isFinite(ts)) {
      if (latestTs == null || ts > latestTs) {
        latestTs = ts;
        latestValue = value;
      }
      if (athValue == null || value > athValue) {
        athValue = value;
        athTs = ts;
      }
    } else if (athValue == null || value > athValue) {
      athValue = value;
      athTs = null;
    }
  }

  return {
    slug,
    series: filtered,
    daily,
    summary: summarize(sum, count, latestValue, latestTs, athValue, athTs),
  };
}

export async function loadOverviewSources({ effectiveHistoryDays, targetDays, recoveryEnabled, todayYmd }) {
  const aggregatesStart = Date.now();
  const snapshotDays = effectiveHistoryDays + 5;
  const cachedDailySnapshot = recoveryEnabled ? null : await getDailySnapshot(snapshotDays);
  const dailyAggregates = cachedDailySnapshot
    ? deserializeDailyAggregates(cachedDailySnapshot)
    : await getDailyAggregates(SERIES_SLUGS, snapshotDays);
  // Cover yesterday even during the first minutes of a new Stockholm day.
  const seriesBySlug = await loadSeries(3);
  const recoveryMeta = recoveryEnabled
    ? applyRecoveryForDate(dailyAggregates, resolveRecoveryDate(todayYmd, process.env))
    : null;
  let perSlugData = SERIES_SLUGS.map(slug => summarizeAggregates(
    slug, dailyAggregates.get(slug) ?? new Map(), seriesBySlug.get(slug), todayYmd, targetDays
  ));
  let dataSource = cachedDailySnapshot ? "daily-snapshot" : "aggregates";
  if (!perSlugData.some(item => item.daily.length || Number.isFinite(item.summary.average))) {
    const history = await loadSeries(snapshotDays);
    perSlugData = SERIES_SLUGS.map(slug => summarizeSeries(slug, history.get(slug)));
    dataSource = "series";
  }
  return {
    perSlugData, seriesBySlug, dailyAggregates, snapshotDays, recoveryMeta, dataSource,
    cachedDailySnapshot, fetchMs: Date.now() - aggregatesStart,
  };
}
