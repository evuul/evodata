// Guards period selection, report ordering and buyback labels used by the dashboard.

import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateQuarterlyPlayers, formatPeriodKey, mergePlayersData, periodKeyToParts, quarterToIndex,
} from "./forecastPeriods.js";
import { toSortedReports, toSortedQuarterEntries, toSortedYearEntries } from "./reportPresentation.js";
import { fmtPercent, toLabel } from "./buybackDisplay.js";

test("the quarter after Q4 is Q1 of the following year", () => {
  assert.equal(formatPeriodKey(quarterToIndex(2026, "Q4") + 1), "2027 Q1");
  assert.equal(periodKeyToParts("2026 Q5"), null);
  assert.throws(() => quarterToIndex(2026, "Q0"), /Unknown quarter/);
});

test("live observations replace static daily values without double counting forecast days", () => {
  const merged = mergePlayersData(
    [{ Datum: "2026-03-15", Players: 25 }, { Datum: "2026-03-14", Players: 100 }],
    [{ date: "2026-03-15", avgPlayers: 200 }, { date: "2026-03-16", avgPlayers: "invalid" }]
  );
  assert.deepEqual(merged.map(row => row.Players), [100, 200]);
  const quarter = calculateQuarterlyPlayers(merged)["2026 Q1"];
  assert.equal(quarter.days, 2);
  assert.equal(quarter.avgPlayers, 150);
});

test("report ordering handles year boundaries and ignores invalid quarters", () => {
  const rows = [{ year: 2026, quarter: "Q1" }, { year: 2025, quarter: "Q4" }, { year: 2024, quarter: "Q5" }];
  assert.deepEqual(toSortedReports(rows).map(row => row.year), [2025, 2026]);
  assert.equal(rows[0].year, 2026);
  assert.deepEqual(toSortedReports(null), []);
  assert.deepEqual(toSortedQuarterEntries({ "Q1-2026": {}, "Q4-2025": {} }).map(row => row.year), [2025, 2026]);
  assert.deepEqual(toSortedYearEntries({ invalid: {}, 2024: {} }).map(row => row.year), [2024]);
});

test("buyback axes preserve weekly and monthly labels and handle absent values", () => {
  assert.equal(toLabel("2026-V12"), "2026 v12");
  assert.equal(toLabel("2026-03-10"), "03-10");
  assert.equal(toLabel("2026-03"), "2026-03");
  assert.equal(fmtPercent(null), "–");
});
