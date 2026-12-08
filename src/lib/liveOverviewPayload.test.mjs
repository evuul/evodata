// Checks one normalized overview shape for cached and freshly fetched panel data.

import assert from "node:assert/strict";
import test from "node:test";
import { normalizeLiveOverviewPayload } from "./liveOverviewPayload.js";

test("normalizes totals, game summaries and daily series", () => {
  const result = normalizeLiveOverviewPayload({
    dailyTotals: [{ date: "2026-12-01", avgPlayers: 123 }],
    slugAverages: [{ slug: "game-a", avgPlayers: "45" }, { slug: "game-b", avgPlayers: "bad" }],
    slugDetails: [{ slug: "game-a", latest: { value: "49", at: "2026-12-01T10:00:00Z" }, ath: { value: "55" } }],
    slugDaily: { "game-a": [{ date: "2026-12-01", avg: 45.4 }] },
    generatedAt: "2026-12-01T11:00:00Z",
  });
  assert.deepEqual(result.dailyTotals, [{ date: "2026-12-01", avgPlayers: 123, estimated: false }]);
  assert.deepEqual(result.slugAverages, [{ slug: "game-a", avgPlayers: 45 }]);
  assert.deepEqual(result.slugDetails, [{
    slug: "game-a",
    latest: { value: 49, at: "2026-12-01T10:00:00Z" },
    ath: { value: 55, at: null },
  }]);
  assert.deepEqual(result.slugDailyEntries, [["game-a", [{ date: "2026-12-01", players: 45 }]]]);
  assert.deepEqual(result.rawDailyTotals, [{ date: "2026-12-01", avgPlayers: 123, estimated: false }]);
});

test("returns empty panel data for malformed optional fields", () => {
  const result = normalizeLiveOverviewPayload(null);
  assert.deepEqual(result.dailyTotals, []);
  assert.deepEqual(result.slugAverages, []);
  assert.deepEqual(result.slugDetails, []);
  assert.deepEqual(result.slugDailyEntries, []);
  assert.equal(result.todayPeak, null);
});
