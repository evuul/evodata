// The badge spans thirty Stockholm calendar dates, including the first day.
import assert from "node:assert/strict";
import test from "node:test";
import { isNewGame } from "./newGame.js";

test("Game Night gets a New badge for exactly 30 days across New Year", () => {
  assert.equal(isNewGame("game-night", "2026-12-09"), false);
  assert.equal(isNewGame("game-night", "2026-12-10"), true);
  assert.equal(isNewGame("game-night", "2027-01-08"), true);
  assert.equal(isNewGame("game-night", "2027-01-09"), false);
  assert.equal(isNewGame("crazy-time", "2026-12-17"), false);
});
