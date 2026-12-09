// Verifies how configured Unibet games enter the live lobby and the series store.

import assert from "node:assert/strict";
import test from "node:test";
import { UNIBET_TRACKED_GAMES } from "../config/games.js";
import { regularLobbyCatalogForDate, selectRegularLobbyReadings } from "./regularLobbyDaily.js";
import { collectUnibetPilotSample } from "./unibetPilotCollector.js";
import { selectUnibetTrackedSeriesItems } from "./unibetTrackedGames.js";

const trackedGames = [
  { id: "no-commission-baccarat", unibetId: "no-commission-baccarat" },
  { id: "dragon-tiger", unibetId: "dragon-tiger" },
];

test("selects configured Unibet replacement games with the sample timestamp", () => {
  const result = selectUnibetTrackedSeriesItems(trackedGames, {
    status: "ok",
    collectedAt: "2026-08-05T12:00:00.000Z",
    games: [
      { id: "no-commission-baccarat", players: 757 },
      { id: "dragon-tiger", players: 667 },
      { id: "untracked-game", players: 4_000 },
    ],
  });

  assert.deepEqual(result, [
    { id: "no-commission-baccarat", players: 757, fetchedAt: "2026-08-05T12:00:00.000Z" },
    { id: "dragon-tiger", players: 667, fetchedAt: "2026-08-05T12:00:00.000Z" },
  ]);
});

test("fails closed when the Unibet sample is incomplete", () => {
  assert.deepEqual(selectUnibetTrackedSeriesItems(trackedGames, { status: "error" }), []);
});

test("tracks Game Night from Unibet without changing daily coverage before its first full day", async () => {
  const sample = await collectUnibetPilotSample({
    apiUrl: "https://example.test/gameshows",
    fetchImpl: async () => Response.json({
      gameList: [{
        gameId: "gamenight_TABLE-gamenight0000001@evolution",
        liveCasino: { gameName: "Game Night", gameType: "gamenight", players: 2_200 },
      }],
    }),
  });
  const reading = { id: "game-night", players: 2_200, fetchedAt: sample.collectedAt };
  assert.deepEqual(selectUnibetTrackedSeriesItems(UNIBET_TRACKED_GAMES, sample), [reading]);
  assert.deepEqual(
    selectRegularLobbyReadings([], sample, { now: Date.parse(sample.collectedAt) }),
    [{ ...reading, source: "unibet" }],
  );
  assert.ok(!regularLobbyCatalogForDate("2026-12-09").some((game) => game.id === "game-night"));
  assert.ok(regularLobbyCatalogForDate("2026-12-10").some((game) => game.id === "game-night"));
});
