// Check dashboard calculations and gaps in time series.
import test from "node:test";
import assert from "node:assert/strict";
import { buybackMetrics, dailyWindow } from "./dashboardOverview.js";

test("buyback cost is weighted by shares and mandate usage uses the same currency", () => {
  const input = { sharesRepurchased: 20, usedSek: 13000, usedEur: 1200, mandateEur: 3000 };
  assert.deepEqual(buybackMetrics(input), { shares: 20, average: 650, percent: 40 });
  assert.equal(buybackMetrics({ ...input, usedEur: null }).percent, null);
  assert.equal(buybackMetrics({ ...input, mandateEur: 0 }).percent, null);
});
test("distinguishes no purchases from unavailable data", () => {
  const empty = { sharesRepurchased: 0, usedSek: 0, usedEur: 0, mandateEur: 3000 };
  assert.deepEqual(buybackMetrics(empty), { shares: 0, average: null, percent: 0 });
  for (const input of [undefined, { ...empty, fallback: true, syncError: "offline" }]) {
    assert.deepEqual(buybackMetrics(input), { shares: null, average: null, percent: null });
  }
});
test("date range includes today and retains gaps, quality and zero values across year boundaries", () => {
  const yesterday = { date: "2026-12-31", avgPlayers: 0, partial: true };
  const today = { date: "2027-01-01", avgPlayers: 23, estimated: true };
  assert.deepEqual(dailyWindow([today, yesterday, { date: "2026-12-29", avgPlayers: 123 }], 3, today.date), [
    { date: "2026-12-30", avgPlayers: null },
    yesterday,
    today,
  ]);
});

test("an open day without a reading does not displace a completed day or mask yesterday's gap", () => {
  const prior = { date: "2026-12-30", avgPlayers: 250 };
  const last = { date: "2026-12-31", avgPlayers: 350 };
  assert.deepEqual(dailyWindow([prior, last], 2, "2027-01-01"), [prior, last]);
  assert.deepEqual(dailyWindow([prior], 2, "2027-01-01"), [prior, { date: last.date, avgPlayers: null }]);
});
