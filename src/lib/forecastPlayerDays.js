// Merge closed days for the target quarter without changing historical calibration data.
export function forecastPlayerDays(measured, overview, { year, quarter, today }) {
  const month = (Number(quarter.slice(1)) - 1) * 3;
  const start = new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 10);
  const end = new Date(Date.UTC(year, month + 3, 1)).toISOString().slice(0, 10);
  const until = today < end ? today : end;
  const expectedDays = Math.max(0, (Date.parse(until) - Date.parse(start)) / 86400000);
  const days = new Map();
  const valid = (date, players) => typeof date === "string" && date >= start && date < until &&
    /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(players) && players >= 0 &&
    Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0, 10) === date;

  for (const { Datum: date, Players: players } of measured) {
    if (!valid(date, players)) continue;
    const partial = overview?.dailyQuality?.[date]?.partial === true || overview?.partialDates?.includes(date);
    days.set(date, { date, players, partial: Boolean(partial) });
  }
  for (const row of Array.isArray(overview?.forecastEstimates) ? overview.forecastEstimates : []) {
    if (!row) continue;
    const { date, avgPlayers } = row;
    if (row.estimated !== true || !valid(date, avgPlayers) || days.has(date)) continue;
    if (overview.dailyQuality?.[date]?.estimateMethod !== "per-game-weekday-slots") continue;
    days.set(date, { date, players: Math.round(avgPlayers), estimated: true });
  }
  const rows = [...days.values()].sort((a, b) => a.date.localeCompare(b.date));
  const estimatedDays = rows.filter(row => row.estimated).length;
  const partialDays = rows.filter(row => row.partial).length;
  const average = rows.length ? Math.round(rows.reduce((sum, row) => sum + row.players, 0) / rows.length) : null;
  return {
    rows, average,
    coverage: {
      expectedDays, availableDays: rows.length, estimatedDays, partialDays,
      completeDays: rows.length - estimatedDays - partialDays,
      incomplete: rows.length < expectedDays,
    },
  };
}
