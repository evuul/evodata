// Rebuild a closed Stockholm day per game from the verified ten-minute candidate archive.
import { regularLobbyCatalogForDate, REGULAR_LOBBY_SLOT_MS } from "./regularLobbyDaily.js";
import { stockholmParts, validHourlyPlayers } from "./hourlyLobbyPolicy.js";

function slotReadings(date, points, games) {
  const values = new Map(games.map(({ id }) => [id, new Map()]));
  for (const [id, ts, players, source, verified] of points) {
    if (
      !values.has(id) ||
      verified !== true ||
      !["primary", "unibet"].includes(source) ||
      !Number.isSafeInteger(ts) ||
      validHourlyPlayers(players) == null
    )
      continue;
    const { day, hour } = stockholmParts(ts);
    if (day !== date) continue;
    const slot = Number(hour) * 6 + (Math.floor(ts / REGULAR_LOBBY_SLOT_MS) % 6);
    const game = values.get(id);
    game.set(slot, Math.max(game.get(slot) ?? 0, Number(players)));
  }
  return values;
}

const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;
function median(values) {
  values.sort((a, b) => a - b);
  const mid = Math.floor(values.length / 2);
  return values.length % 2 ? values[mid] : (values[mid - 1] + values[mid]) / 2;
}

export function recoverLobbyDay(date, archive, quality, { catalog, today = stockholmParts().day } = {}) {
  const target = quality[date];
  if (!target || target.complete !== false || target.partial || target.expectedSlots !== 144 || date >= today) {
    throw new Error("Expected an incomplete, closed 24-hour day");
  }
  const games = regularLobbyCatalogForDate(date, catalog);
  const observed = slotReadings(date, archive[date], games);
  const distance = (day) => Math.abs(Date.parse(day) - Date.parse(date)) / 86400000;
  const sourceDates = Object.keys(archive)
    .filter(
      (day) =>
        day < today &&
        quality[day]?.complete === true &&
        !quality[day].estimated &&
        quality[day].expectedSlots === 144 &&
        distance(day) <= 28 &&
        distance(day) % 7 === 0,
    )
    .sort((a, b) => distance(a) - distance(b) || a.localeCompare(b))
    .slice(0, 3);
  const references = sourceDates.map((day) => slotReadings(day, archive[day], regularLobbyCatalogForDate(day, games)));
  const rows = {};
  for (const { id } of games) {
    const slots = observed.get(id);
    if (!slots.size) throw new Error("Missing observations for " + id);
    const values = [...slots.values()];
    // Never reintroduce historical players when every reading for the day was explicitly zero.
    const allZero = values.every((value) => value === 0);
    if (!allZero && slots.size < 130) {
      for (let i = 0; i < 144; i++) {
        if (slots.has(i)) continue;
        const matching = references.map((day) => day.get(id)?.get(i)).filter(Number.isFinite);
        if (matching.length >= 2) values.push(median(matching));
      }
      if (values.length < 130) throw new Error("Insufficient comparable readings for " + id);
    }
    rows[id] = { avg: Math.round(mean(values) * 100) / 100, slots: slots.size, imputed: values.length - slots.size };
  }
  return { date, sourceDates, rows };
}

// Only earlier complete weekdays may supply missing slots for an automatic estimate.
export async function estimateClosedLobbyDay(record, history, readDay, { today = stockholmParts().day, catalog } = {}) {
  const { date, coverage } = record;
  if (record.complete || record.partial || coverage?.expectedSlots !== 144 || date >= today) return null;
  const references = history.filter((day) => {
    const age = (Date.parse(date) - Date.parse(day.date)) / 86400000;
    return day.complete === true && day.coverage?.expectedSlots === 144 && age > 0 && age <= 28 && age % 7 === 0;
  }).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);

  const quality = Object.fromEntries([record, ...references].map((day) => [
    day.date, { complete: day.complete, expectedSlots: day.coverage.expectedSlots },
  ]));
  const points = await readDay(date);
  if (!points.length) return null;
  const archive = { [date]: points };
  for (const reference of references) archive[reference.date] = await readDay(reference.date);
  return recoverLobbyDay(date, archive, quality, { catalog, today });
}
