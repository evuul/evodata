// Applies controlled historical lobby corrections and recalculates trend metadata.

const MANUAL_DAILY_TOTAL_OVERRIDES = Object.freeze({
  "2026-02-11": 61972,
});
const ENABLE_MANUAL_DAILY_OVERRIDES = process.env.CS_ENABLE_MANUAL_DAILY_OVERRIDES === "1";
export function applyDailyTotalOverrides(rows) {
  if (!Array.isArray(rows) || !rows.length) return [];
  if (!ENABLE_MANUAL_DAILY_OVERRIDES) return rows;
  return rows.map((row) => {
    const date = String(row?.date || "");
    const override = Number(MANUAL_DAILY_TOTAL_OVERRIDES[date]);
    if (!Number.isFinite(override) || override <= 0) return row;
    return { ...row, avgPlayers: override };
  });
}

export function recomputeTrendDelta(dailyTotals) {
  if (!Array.isArray(dailyTotals) || dailyTotals.length < 2) return null;
  const first = dailyTotals[0];
  const last = dailyTotals[dailyTotals.length - 1];
  const startValue = Number(first?.avgPlayers);
  const endValue = Number(last?.avgPlayers);
  if (!Number.isFinite(startValue) || !Number.isFinite(endValue)) return null;
  return {
    start: { date: first.date, value: startValue },
    end: { date: last.date, value: endValue },
    absolute: Math.round((endValue - startValue) * 100) / 100,
    percent: startValue !== 0
      ? Math.round(((endValue - startValue) / startValue) * 10000) / 100
      : null,
  };
}

export function withManualDailyOverrides(basePayload) {
  if (!basePayload || !ENABLE_MANUAL_DAILY_OVERRIDES) return basePayload;
  const dailyTotals = applyDailyTotalOverrides(basePayload.dailyTotals);
  return {
    ...basePayload,
    dailyTotals,
    averages: { ...basePayload.averages, days7: dailyTotals.slice(-7), days30: dailyTotals.slice(-30) },
    trendDelta: recomputeTrendDelta(dailyTotals),
  };
}
