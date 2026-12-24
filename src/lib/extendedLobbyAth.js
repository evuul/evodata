// Keeps the Extended lobby record independent of the rolling sample list and regular lobby.

import { normalizePlayers, stockholmYMDFromTs } from "./csMeasurements.js";
import { buildExtendedLobbyPayload } from "./extendedLobby.js";
import { kvRestRequest } from "./kvClient.js";
import { isPlayerSampleFresh, LIVE_PLAYER_FRESHNESS_MS } from "./livePlayerSnapshot.js";
import { STORE_MAX_PEAK_SCRIPT } from "./lobbyPeakScript.js";
import { getUnibetPilotGameId } from "./unibetPilotFallback.js";

export const EXTENDED_LOBBY_ATH_KEY = "cs:extended-lobby:global-ath";
export const INITIAL_EXTENDED_LOBBY_ATH = Object.freeze({
  value: 159_917,
  date: "2026-12-22",
  at: "2026-12-22T16:50:29.446Z",
});

function observation(sample, payload, now) {
  if (sample?.status !== "ok" || sample.failedSources?.length ||
      !isPlayerSampleFresh(sample.collectedAt, { now, maxAgeMs: LIVE_PLAYER_FRESHNESS_MS })) return null;

  const { games, summary } = payload;
  if (summary.players <= INITIAL_EXTENDED_LOBBY_ATH.value || normalizePlayers(summary.players) == null ||
      games.length !== sample.games.length || sample.games.some(game => !Number.isSafeInteger(game.players)) ||
      new Set(games.map(game => getUnibetPilotGameId(game.id))).size !== games.length) return null;

  const ts = Date.parse(sample.collectedAt);
  return { value: summary.players, date: stockholmYMDFromTs(ts), at: new Date(ts).toISOString() };
}

function parseRecord(raw) {
  const record = typeof raw === "string" ? JSON.parse(raw) : raw;
  const value = normalizePlayers(record?.value);
  const ts = Date.parse(record?.at);
  if (value == null || value < INITIAL_EXTENDED_LOBBY_ATH.value || !Number.isFinite(ts)) return null;
  return { value, date: stockholmYMDFromTs(ts), at: new Date(ts).toISOString() };
}

async function storeMaximum(candidate) {
  const { result } = await kvRestRequest("/", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(["EVAL", STORE_MAX_PEAK_SCRIPT, "1", EXTENDED_LOBBY_ATH_KEY, JSON.stringify(candidate)]),
    signal: AbortSignal.timeout(3000),
  });
  return parseRecord(result);
}

// The collector initializes empty stores. Normal page views only read unless a new high is possible.
export async function resolveExtendedLobbyAth(sample, {
  stale = false,
  collecting = false,
  now = Date.now(),
  payload = buildExtendedLobbyPayload(sample),
} = {}) {
  const candidate = stale ? null : observation(sample, payload, now);
  if (candidate || collecting) return storeMaximum(candidate ?? INITIAL_EXTENDED_LOBBY_ATH);

  const { result } = await kvRestRequest("/get/" + encodeURIComponent(EXTENDED_LOBBY_ATH_KEY), {
    signal: AbortSignal.timeout(3000),
  });
  return parseRecord(result) ?? INITIAL_EXTENDED_LOBBY_ATH;
}
