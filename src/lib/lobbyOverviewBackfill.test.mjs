// Verifies deterministic lobby gap handling and recalculated trend metadata.

import assert from "node:assert/strict";
import test from "node:test";

import {
  recomputeTrendDelta,
  withManualDailyOverrides,
} from "./lobbyOverviewBackfill.js";

test("recomputes lobby trend from the first and last daily total", () => {
  assert.deepEqual(
    recomputeTrendDelta([
      { date: "2026-01-01", avgPlayers: 100 },
      { date: "2026-01-02", avgPlayers: 125 },
    ]),
    {
      start: { date: "2026-01-01", value: 100 },
      end: { date: "2026-01-02", value: 125 },
      absolute: 25,
      percent: 25,
    }
  );
});

test("manual corrections never fabricate unmarked data from a single nearby game", () => {
  const overview = {
    dailyTotals: [{ date: "2026-02-20", avgPlayers: 100 }, { date: "2026-02-25", avgPlayers: 110 }],
    slugDaily: { game: [{ date: "2026-02-20", avg: 100 }, { date: "2026-02-25", avg: 110 }] },
  };
  assert.deepEqual(withManualDailyOverrides(overview).dailyTotals, overview.dailyTotals);
});
