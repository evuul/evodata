// Verify the forecast includes only defensible estimates and keeps closed days equally weighted.
import test from "node:test";
import assert from "node:assert/strict";
import { forecastPlayerDays } from "./forecastPlayerDays.js";
import { recoverLobbyTrends } from "./lobbyHistoryRecovery.js";

const target = { year: 2026, quarter: "Q4", today: "2026-12-18" };
const measured = [{ Datum: "2026-12-14", Players: 75000 }];

test("all five archived Q4 gaps contribute once and preserve actual readings", () => {
  const dates = ["2026-11-20", "2026-12-04", "2026-12-15", "2026-12-16", "2026-12-17"];
  const dailyQuality = Object.fromEntries(dates.map(date => [
    date, { complete: false, games: date < "2026-12-10" ? 38 : 39, expectedSlots: 144 },
  ]));
  dailyQuality["2026-12-14"] = { partial: true };
  const data = recoverLobbyTrends({ dailyTotals: [], dailyQuality, slugDaily: {} }, 90, target.today);
  const { rows, coverage, average } = forecastPlayerDays(measured, data, target);
  assert.deepEqual(rows.map(row => row.players), [79063, 70124, 75000, 78057, 76099, 76982]);
  assert.equal(average, Math.round((79063 + 70124 + 75000 + 78057 + 76099 + 76982) / 6));
  assert.equal(coverage.estimatedDays, 5);
  assert.equal(coverage.partialDays, 1);
  assert.equal(coverage.expectedDays, 78);
  const corrected = forecastPlayerDays([...measured, { Datum: dates[4], Players: 81000 }], data, target);
  assert.equal(corrected.rows.at(-1).players, 81000);
  assert.equal(corrected.coverage.estimatedDays, 4);
  assert.equal(corrected.coverage.completeDays, 1);
});

test("ignore today, future dates, other quarters, invalid values and unsupported estimates", () => {
  const dailyQuality = { "2026-12-16": { estimateMethod: "adjacent-day-average" } };
  const data = { dailyQuality, forecastEstimates: [{ date: "2026-12-16", estimated: true, avgPlayers: 123 }] };
  const rows = ["2026-12-18", "2026-12-19", "2026-09-30", "2026-11-31"].map(Datum => ({ Datum, Players: 100 }));
  const result = forecastPlayerDays([...rows, { Datum: "2026-12-11", Players: null }], data, target);
  assert.equal(result.average, null);
  assert.equal(result.coverage.availableDays, 0);
  assert.equal(result.coverage.incomplete, true);
  assert.equal(forecastPlayerDays([], null, { ...target, quarter: "Q1", year: 2024 }).coverage.expectedDays, 91);
});
