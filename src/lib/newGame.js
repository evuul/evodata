// Count the launch day as day one, independent of the visitor's time zone.
import { GAMES } from "../config/games.js";

const launches = new Map(
  GAMES.filter((game) => game.dailyTrackingFrom).map((game) => [game.id, game.dailyTrackingFrom]),
);

export function isNewGame(id, today) {
  const start = launches.get(id);
  if (!start) return false;
  const age = (Date.parse(today) - Date.parse(start)) / 86400000;
  return age >= 0 && age < 30;
}
