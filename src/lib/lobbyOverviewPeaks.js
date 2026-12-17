// Combines minute peaks, historical averages and persisted lobby records.

import { stockholmYMDFromTs } from "./csMeasurements.js";
import { STATIC_DAILY } from "./lobbyOverviewHistory.js";
import { getDailyLobbyPeak, getGlobalLobbyAth, setGlobalLobbyAth } from "./csPeaks.js";

const BUCKET_MS = 60 * 1000; // 1 min

function bucketTs(ts) {
  return Math.floor(ts / BUCKET_MS) * BUCKET_MS;
}

function computeAthFromDailyRows(staticDaily, dynamicDaily) {
  let athValue = null;
  let athDate = null;

  for (const row of staticDaily) {
    const v = row.players;
    if (!Number.isFinite(v)) continue;
    if (athValue === null || v > athValue) {
      athValue = v;
      athDate = row.date;
    }
  }
  for (const row of dynamicDaily) {
    const v = Number(row?.avgPlayers);
    if (!Number.isFinite(v)) continue;
    if (athValue === null || v > athValue) {
      athValue = v;
      athDate = row.date || null;
    }
  }
  return athValue != null ? { value: Math.round(athValue), date: athDate } : null;
}

function mergeAthWithTodayPeak(currentAth, todayPeak, todayYmd) {
  const todayValue = Number(todayPeak?.value);
  if (!Number.isFinite(todayValue)) return currentAth;
  const shouldReplace =
    !currentAth || !Number.isFinite(currentAth.value) || todayValue > Number(currentAth.value);
  if (!shouldReplace) return currentAth;
  return {
    value: Math.round(todayValue),
    date: todayYmd || currentAth?.date || null,
    at: todayPeak?.at ?? null,
  };
}

function pickBetterAth(a, b) {
  const aVal = Number(a?.value);
  const bVal = Number(b?.value);
  if (!Number.isFinite(aVal)) return Number.isFinite(bVal) ? b : null;
  if (!Number.isFinite(bVal)) return a;
  return aVal >= bVal ? a : b;
}

function pickDailyPeakPreference(primary, fallback, defaultDate) {
  const primaryValue = Number(primary?.value);
  const fallbackValue = Number(fallback?.value);
  if (Number.isFinite(primaryValue) && (!Number.isFinite(fallbackValue) || primaryValue >= fallbackValue)) {
    return {
      value: Math.round(primaryValue),
      at: primary?.at ?? null,
      date: primary?.date ?? defaultDate ?? null,
    };
  }
  if (Number.isFinite(fallbackValue)) {
    return {
      value: Math.round(fallbackValue),
      at: fallback?.at ?? null,
      date: fallback?.date ?? defaultDate ?? null,
    };
  }
  return null;
}

export function computeTodayPeak(perSlugSeries, today) {
  const bucketMap = new Map(); // bucketTs -> sum av per-slug-peak

  for (const { series } of perSlugSeries) {
    // track peak per bucket för denna slug
    const localPeak = new Map(); // bucket -> peak
    for (let i = 0; i < (series?.length ?? 0); i++) {
      const p = series[i];
      const ts = Number(p?.ts);
      const value = Number(p?.value);
      if (!Number.isFinite(ts) || !Number.isFinite(value)) continue;
      const bucket = bucketTs(ts);
      const ymd = stockholmYMDFromTs(bucket);
      if (!ymd || ymd !== today) continue;
      const prev = localPeak.get(bucket);
      if (!Number.isFinite(prev) || value > prev) localPeak.set(bucket, value);
    }
    // addera detta slags peak in i totalen
    for (const [b, v] of localPeak.entries()) {
      bucketMap.set(b, (bucketMap.get(b) ?? 0) + v);
    }
  }

  if (!bucketMap.size) return { peak: null, buckets: [] };

  const buckets = Array.from(bucketMap.entries())
    .map(([ts, value]) => ({ ts, value: Math.round(value) }))
    .sort((a, b) => a.ts - b.ts);

  let peak = buckets[0];
  for (let i = 1; i < buckets.length; i++) {
    if (buckets[i].value > peak.value) peak = buckets[i];
  }
  return {
    peak: peak ? { value: peak.value, at: new Date(peak.ts).toISOString() } : null,
    buckets: buckets.map((row) => ({
      at: new Date(row.ts).toISOString(),
      value: row.value,
    })),
  };
}

export async function resolveOverviewPeaks(perSlugData, dailyTotals, todayYmd) {
  const ath = computeAthFromDailyRows(STATIC_DAILY, dailyTotals);
  const { peak, buckets } = computeTodayPeak(perSlugData, todayYmd);
  const [storedTodayPeak, storedAth] = await Promise.all([getDailyLobbyPeak(todayYmd), getGlobalLobbyAth()]);
  const todayPeak = pickDailyPeakPreference(storedTodayPeak, peak, todayYmd);
  const athWithToday = mergeAthWithTodayPeak(ath, todayPeak, todayYmd);
  let finalAth = pickBetterAth(athWithToday, storedAth);
  if (!finalAth) finalAth = athWithToday ?? storedAth ?? null;
  if (finalAth && (!storedAth || finalAth.value > storedAth.value)) {
    await setGlobalLobbyAth({
      value: finalAth.value,
      date: finalAth.date ?? storedAth?.date ?? todayYmd ?? null,
      at: finalAth.at ?? storedAth?.at ?? todayPeak?.at ?? null,
    });
  }
  return { todayPeak, buckets, ath: finalAth ?? ath };
}
