// Builds the completed regular-lobby day from bounded persisted source reads.

import { readHourlyGameDay } from "./hourlyLobbyGameStore.js";
import { estimateClosedLobbyDay } from "./recoverLobbyDay.js";
import { stockholmParts } from "./hourlyLobbyPolicy.js";
import { GAMES } from "../config/games.js";
import { getSeriesBulk, getOverviewSnapshot } from "./csStore.js";
import { getUnibetPilotHistory } from "./unibetPilotStore.js";
import { buildRegularLobbyDaily, previousRegularLobbyDay } from "./regularLobbyDaily.js";
import { getRegularLobbyDailyHistory, saveRegularLobbyDailyHistory } from "./regularLobbyDailyStore.js";

export async function materializeRegularLobbyDay(date, {
  now = Date.now(), readHistory = getUnibetPilotHistory, readSeries = getSeriesBulk,
  readArchive = readHourlyGameDay, readDays = getRegularLobbyDailyHistory, saveDays = saveRegularLobbyDailyHistory,
} = {}) {
  const records = await readDays();
  const existing = records.find(record => record.date === date);
  if (existing?.complete || existing?.partial) return { ...existing, skipped: true };
  // Each request stays below the REST response size limit; two days cover yesterday after midnight.
  const [history, series] = await Promise.all([
    readHistory(288), readSeries(GAMES.map(game => game.id), 3),
  ]);
  const record = buildRegularLobbyDaily(history, series, date, { now });
  if (!record.complete && !record.partial) {
    // A failed archive read must never prevent saving the observed coverage.
    const estimate = existing?.estimate ?? await estimateClosedLobbyDay(
      record, records, readArchive, { today: stockholmParts(now).day }
    ).catch(() => null);
    if (estimate) record.estimate = estimate;
  }
  await saveDays([record]);
  return record;
}

export async function refreshRegularLobbyDaily({
  now = Date.now(), materializeDay = materializeRegularLobbyDay, readOverview = getOverviewSnapshot,
  publishOverview = async (aggregates, date) => {
    const { materializeLobbyOverviewSnapshots } = await import("./lobbyOverviewMaterializer.js");
    return materializeLobbyOverviewSnapshots(aggregates, date);
  },
} = {}) {
  const date = previousRegularLobbyDay(now);
  const record = await materializeDay(date, { now });
  if (!record.complete && !record.partial) {
    return { ok: false, date, reason: record.reason, coverage: record.coverage, estimated: Boolean(record.estimate) };
  }
  const overview = await readOverview(30);
  const current = overview?.data?.dailyQuality?.[date];
  const alreadyPublished = current?.method === record.method && (
    current.complete === true
    || (record.partial === true && current.partial === true && current.slots >= record.coverage?.slots)
  );
  if (!alreadyPublished) await publishOverview(new Map(), date);
  return { ok: true, date, partial: record.partial === true, coverage: record.coverage };
}
