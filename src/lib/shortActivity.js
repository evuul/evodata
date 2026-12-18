// Builds the same trading history for daily quotes and chart fallback volumes.
import { getTotalSharesForDate } from "./registeredShares.js";
import { buildDaysToCoverEstimate } from "./shortActivitySummary.js";

function toDateString(value) {
  if (value == null) return null;
  try {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return null;
    return date.toISOString().slice(0, 10);
  } catch {
    return null;
  }
}

function calcRollingAverage(values, windowSize) {
  return values.map((entry, idx) => {
    const start = Math.max(0, idx - windowSize + 1);
    const slice = values.slice(start, idx + 1);
    const nums = slice
      .map((v) => v ?? null)
      .filter((v) => Number.isFinite(v));
    if (!nums.length) return null;
    return nums.reduce((sum, v) => sum + v, 0) / nums.length;
  });
}

function isWeekend(dateStr) {
  try {
    const d = new Date(`${dateStr}T00:00:00Z`);
    const day = d.getUTCDay();
    return day === 0 || day === 6;
  } catch {
    return false;
  }
}

function enumerateBusinessDatesExclusive(startDateStr, endDateStr) {
  if (!startDateStr) return [endDateStr];
  const dates = [];
  try {
    const start = new Date(`${startDateStr}T00:00:00Z`);
    const end = new Date(`${endDateStr}T00:00:00Z`);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return [endDateStr];

    const cursor = new Date(start);
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    while (cursor <= end) {
      const iso = cursor.toISOString().slice(0, 10);
      if (!isWeekend(iso)) {
        dates.push(iso);
      }
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
    if (!dates.length) dates.push(endDateStr);
  } catch {
    return [endDateStr];
  }
  return dates;
}

export function normalizeShortHistory(rows) {
  if (!Array.isArray(rows)) return [];
  return rows
    .map((item) => ({
      date: toDateString(item?.date ?? item?.d),
      percent: Number(item?.percent ?? item?.p ?? NaN),
    }))
    .filter(({ date, percent }) => date && Number.isFinite(percent) && !isWeekend(date))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function dailyVolumes(rows) {
  const volumes = new Map();
  for (const row of rows ?? []) {
    const date = toDateString(row?.date);
    const volume = Number(row?.volume ?? row?.adjVolume ?? 0);
    if (date && Number.isFinite(volume)) volumes.set(date, volume);
  }
  return volumes;
}

function buildTradingDays(shortHistory, tradingDates, volumeByDate) {
  const shortPercentMap = new Map(shortHistory.map((entry) => [entry.date, entry.percent]));
  const sortedShortDates = shortHistory.map((entry) => entry.date).sort((a, b) => a.localeCompare(b));
  const firstTradingDate = tradingDates[0];
  let prevActualDate = null;
  let prevActualShortShares = null;
  for (const date of sortedShortDates) {
    if (date < firstTradingDate) {
      const totalShares = getTotalSharesForDate(date);
      const percent = shortPercentMap.get(date);
      if (Number.isFinite(percent) && totalShares != null) {
        prevActualDate = date;
        prevActualShortShares = Math.round((percent / 100) * totalShares);
      }
    } else {
      break;
    }
  }

  const items = [];
  for (const date of tradingDates) {
    const totalShares = getTotalSharesForDate(date);
    const percentRaw = shortPercentMap.get(date);
    const hasShortData = Number.isFinite(percentRaw);
    const displayPercent = hasShortData ? +percentRaw.toFixed(2) : 0;
    const volumeShares = volumeByDate.get(date) ?? null;
    const shortShares =
      hasShortData && totalShares != null
        ? Math.round((percentRaw / 100) * totalShares)
        : null;

    let shortChangeShares = null;
    let shortShareOfVolumePercent = null;
    let volumeWindowShares = Number.isFinite(volumeShares) ? volumeShares : null;

    if (hasShortData && prevActualShortShares != null && shortShares != null && prevActualDate) {
      shortChangeShares = shortShares - prevActualShortShares;
      const spanDates = enumerateBusinessDatesExclusive(prevActualDate, date);
      let spanVolumeTotal = 0;
      for (const dateStr of spanDates) {
        const vol = volumeByDate.get(dateStr);
        if (Number.isFinite(vol)) spanVolumeTotal += vol;
      }
      if (spanVolumeTotal <= 0 && Number.isFinite(volumeShares)) {
        spanVolumeTotal = volumeShares;
      }
      if (spanVolumeTotal > 0) {
        volumeWindowShares = spanVolumeTotal;
        shortShareOfVolumePercent = Math.abs(shortChangeShares) / spanVolumeTotal * 100;
      }
      prevActualShortShares = shortShares;
      prevActualDate = date;
    } else if (hasShortData && shortShares != null) {
      prevActualShortShares = shortShares;
      prevActualDate = date;
    } else {
      shortChangeShares = null;
      shortShareOfVolumePercent = null;
    }

    items.push({
      date,
      volumeShares: Number.isFinite(volumeShares) ? volumeShares : null,
      volumeWindowShares,
      shortPercent: displayPercent,
      shortShares,
      shortChangeShares,
      shortShareOfVolumePercent:
        shortShareOfVolumePercent != null ? +shortShareOfVolumePercent.toFixed(2) : null,
      totalShares,
    });
  }
  return items;
}

function enrichDays(items) {
  const volumes = items.map((item) => item.volumeShares);
  const percentOfVolume = items.map((item) => item.shortShareOfVolumePercent);

  const volumeAvg5 = calcRollingAverage(volumes, 5);
  const volumeAvg20 = calcRollingAverage(volumes, 20);
  const shortShareOfVolumeAvg5 = calcRollingAverage(percentOfVolume, 5);

  return items.map((item, idx) => {
    const volumeAverage5 = volumeAvg5[idx] != null ? Math.round(volumeAvg5[idx]) : null;
    const volumeAverage20 = volumeAvg20[idx] != null ? Math.round(volumeAvg20[idx]) : null;
    const baseVolume = volumeAverage20 ?? volumeAverage5 ?? item.volumeShares;
    const daysToCover =
      Number.isFinite(item.shortShares) && Number.isFinite(baseVolume) && baseVolume > 0
        ? +(item.shortShares / baseVolume).toFixed(2)
        : null;
    return {
      ...item,
      volumeAverage5,
      volumeAverage20,
      shortShareOfVolumeAverage5:
        shortShareOfVolumeAvg5[idx] != null ? +shortShareOfVolumeAvg5[idx].toFixed(2) : null,
      daysToCover,
    };
  });
}

export function buildShortActivity({ shortHistory, volumeByDate, days, currentShortContext, source, symbol }) {
  const tradingDates = [...volumeByDate.keys()].sort().slice(-days);
  if (!tradingDates.length) return null;
  const items = buildTradingDays(shortHistory, tradingDates, volumeByDate);
  const enriched = enrichDays(items);
  const volumeWindows = items.map(
    (item) => item.volumeWindowShares ?? item.volumeShares
  );
  const shortVolumeShares = items.map((item) =>
    item.shortChangeShares != null ? Math.abs(item.shortChangeShares) : null
  );
  const totalVolume = volumeWindows.filter((v) => Number.isFinite(v)).reduce((sum, v) => sum + v, 0);
  const totalShortFlow = shortVolumeShares.filter((v) => Number.isFinite(v)).reduce((sum, v) => sum + v, 0);
  const aggregateShare = totalVolume > 0 ? +(totalShortFlow / totalVolume * 100).toFixed(2) : null;

  const latest = enriched[enriched.length - 1] ?? null;
  const daysToCover = buildDaysToCoverEstimate(
    shortHistory,
    tradingDates,
    totalVolume,
    latest,
    currentShortContext
  );

  return {
    ok: true,
    symbol,
    days,
    items: enriched,
    latest,
    aggregateShare,
    ...daysToCover,
    currentShortInterestSource: currentShortContext.currentShortInterestSource,
    updatedAt: new Date().toISOString(),
    source,
  };
}
