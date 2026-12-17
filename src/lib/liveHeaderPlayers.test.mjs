// Regression tests for shared live-player totals and maintenance metadata.

import assert from "node:assert/strict";
import test from "node:test";

import { buildLiveHeaderPlayerMetrics, buildMaintenanceWarningParts } from "./liveHeaderPlayers.js";

const playerGames = [
  { id: "a", label: "Game A" },
  { id: "b", label: "Game B" },
  { id: "c", label: "Game C" },
  { id: "d", label: "Game D" },
];

test("buildLiveHeaderPlayerMetrics ranks active games and excludes stuck from totals", () => {
  const metrics = buildLiveHeaderPlayerMetrics({
    playerGames,
    liveGames: {
      a: { players: 100, updated: "now" },
      b: { players: 300 },
      c: { players: 500, stuck: true, stuckDays: "2.4", stuckValue: "500" },
      d: { players: 0 },
    },
    gameColors: { b: "#111111" },
  });

  assert.deepEqual(
    metrics.top3.map((game) => game.id),
    ["b", "a", "d"],
  );
  assert.equal(metrics.top3[0].color, "#111111");
  assert.equal(metrics.totalPlayers, 400);
  assert.equal(metrics.playersValue, 400);
  assert.equal(metrics.stuckLiveGamesCount, 1);
  assert.equal(metrics.activeGamesCount, 3);
  assert.equal(metrics.trackedGamesCount, 4);
  assert.equal(metrics.staleGamesCount, 0);
  assert.deepEqual(metrics.zeroPlayerGames, [{ id: "d", label: "Game D", players: 0, stale: false, stuck: false }]);
});

test("buildLiveHeaderPlayerMetrics always displays the filtered live total", () => {
  const metrics = buildLiveHeaderPlayerMetrics({
    playerGames,
    liveGames: {
      a: { players: 100 },
      b: { players: 50 },
    },
  });

  assert.equal(metrics.totalPlayers, 150);
  assert.equal(metrics.playersValue, 150);
  assert.equal("simulatedTotalPlayers" in metrics, false);
});

test("buildLiveHeaderPlayerMetrics excludes stale games from ranking and totals", () => {
  const metrics = buildLiveHeaderPlayerMetrics({
    playerGames,
    liveGames: {
      a: { players: 100 },
      b: { players: 900, stale: true },
      c: { players: 300 },
      d: { players: null, stale: true },
    },
  });

  assert.deepEqual(
    metrics.top3.map((game) => game.id),
    ["c", "a", "b"],
  );
  assert.equal(metrics.totalPlayers, 400);
  assert.equal(metrics.activeGamesCount, 2);
  assert.equal(metrics.staleGamesCount, 2);
});

test("buildMaintenanceWarningParts formats the visible labels and overflow count", () => {
  assert.deepEqual(
    buildMaintenanceWarningParts(
      [
        { id: "a", label: "A" },
        { id: "b", label: "B" },
        { id: "c", label: "C" },
      ],
      2,
    ),
    {
      shown: "A, B",
      moreCount: 1,
    },
  );
  assert.equal(buildMaintenanceWarningParts([]), null);
});

test("missing lobby readings do not trigger a maintenance warning", () => {
  const metrics = buildLiveHeaderPlayerMetrics({ playerGames, liveGames: { a: { players: null }, b: { players: 0 } } });
  assert.deepEqual(
    metrics.zeroPlayerGames.map((game) => game.id),
    ["b"],
  );
});

test("the full ranking only includes configured games and separates unavailable counts from zero", () => {
  const metrics = buildLiveHeaderPlayerMetrics({
    playerGames,
    liveGames: {
      a: { players: 0 },
      b: { players: 981, stale: true },
      c: { players: 12 },
      d: { players: -1 },
      unknown: { players: 10000 },
    },
  });
  assert.deepEqual(
    metrics.rankedRows.map((row) => [row.id, row.players]),
    [
      ["c", 12],
      ["a", 0],
      ["b", null],
      ["d", null],
    ],
  );
  assert.deepEqual(metrics.top3, metrics.rankedRows.slice(0, 3));
  assert.equal(metrics.playersValue, 12);
});
