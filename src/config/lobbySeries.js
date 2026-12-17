// Defines the lobby history universe and the reset boundary for Crazy Time A.

import { GAMES } from "./games.js";

export const SERIES_SLUGS = Array.from(new Set(GAMES.map((game) => game.id)));

export const CRAZY_TIME_A_RESET_ISO = "2025-01-09T00:00:00Z";
const CRAZY_TIME_A_RESET_PARSED = Date.parse(CRAZY_TIME_A_RESET_ISO);
export const CRAZY_TIME_A_RESET_MS = Number.isFinite(CRAZY_TIME_A_RESET_PARSED)
  ? CRAZY_TIME_A_RESET_PARSED
  : Date.UTC(2025, 0, 9, 0, 0, 0);
