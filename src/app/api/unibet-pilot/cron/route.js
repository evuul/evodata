// Collects lobby observations, updates the Extended record and recovers missing primary readings.

import { requireCronAuth, resolveCronSecret } from "@/lib/cronAuth";
import { collectUnibetPilotSample } from "@/lib/unibetPilotCollector";
import { createUnibetPilotFailure } from "@/lib/unibetPilot";
import { appendUnibetPilotSample } from "@/lib/unibetPilotStore";
import {
  getLatestPlayersSnapshot,
  saveSample,
  setLatestPlayersSnapshot,
  updateGameAthSnapshot,
} from "@/lib/csStore";
import { PRIMARY_TRACKED_GAMES, UNIBET_TRACKED_GAMES } from "@/config/games";
import { buildLiveLobbyItems, fetchLiveLobbyCounts } from "@/lib/csLobbySource";
import { resolveExtendedLobbyAth } from "@/lib/extendedLobbyAth";
import { mergeExtendedLobbyPrimaryFallback } from "@/lib/extendedLobby";
import {
  buildRecoveredLatestPlayersSnapshot,
  persistRecoverySeriesItems,
  selectUnibetRecoverySeriesItems,
} from "@/lib/unibetRecoveryPersistence";
import { selectUnibetTrackedSeriesItems } from "@/lib/unibetTrackedGames";
import { saveHourlyLobbyObservation } from "@/lib/hourlyLobbyStore";
import { saveHourlyGameObservations, selectHourlyPrimaryCandidates, selectHourlyUnibetCandidates } from "@/lib/hourlyLobbyGameStore";
import { selectRegularLobbyReadings } from "@/lib/regularLobbyDaily";
import { continueKnownStuckMeta } from "@/lib/stuckGames";
import { refreshRegularLobbyDaily } from "@/lib/regularLobbyDailyMaterializer";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

const SECRET = resolveCronSecret(process.env.UNIBET_PILOT_CRON_SECRET, process.env.CRON_SECRET);
const PRIMARY_GAME_NAMES = new Map(PRIMARY_TRACKED_GAMES.map((game) => [game.id, game.label]));

const json = (data, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });

async function addPrimaryLobbyFallback(sample) {
  const regularLobbyReadings = selectRegularLobbyReadings([], sample);
  try {
    const [lobby, snapshot] = await Promise.all([
      fetchLiveLobbyCounts(),
      getLatestPlayersSnapshot().catch(() => null),
    ]);
    const previousById = new Map(
      (Array.isArray(snapshot?.items) ? snapshot.items : []).map((item) => [item?.id, item])
    );
    const primaryItems = buildLiveLobbyItems(lobby, PRIMARY_TRACKED_GAMES).flatMap((item) => {
      const name = PRIMARY_GAME_NAMES.get(item?.id);
      return name ? [{ ...item, name, stuck: Boolean(continueKnownStuckMeta(previousById.get(item.id), item)) }] : [];
    });
    const merged = mergeExtendedLobbyPrimaryFallback(sample, primaryItems);
    const readings = selectRegularLobbyReadings(primaryItems, sample, { now: Date.parse(sample.collectedAt) });
    // Keep native values for recovery history when only counts changed. ATH uses the full live merge.
    const history = merged.games.length === sample.games.length ? sample : {
      ...merged,
      gameCount: merged.games.length,
      totalPlayers: merged.games.reduce((total, game) => total + Number(game.players || 0), 0),
    };
    return { history: { ...history, regularLobbyReadings: readings }, extended: merged };
  } catch {
    // A healthy Unibet sample must still be stored when the independent primary source is unavailable.
    return { history: { ...sample, regularLobbyReadings }, extended: sample };
  }
}

async function persistRecoveredGames(sample) {
  const snapshot = await getLatestPlayersSnapshot().catch(() => null);
  const recoveryItems = selectUnibetRecoverySeriesItems(snapshot?.items, sample);
  if (!recoveryItems.length) {
    return {
      matchedGames: 0,
      seriesSavedGames: 0,
      seriesSavedGameIds: [],
      seriesFailedGames: 0,
      athUpdatedGames: 0,
    };
  }

  const seriesResult = await persistRecoverySeriesItems(recoveryItems, saveSample);
  let athUpdatedGames = 0;
  try {
    await updateGameAthSnapshot(recoveryItems, sample.collectedAt);
    athUpdatedGames = recoveryItems.length;
  } catch {
    // Series persistence must remain independent from optional ATH metadata.
  }

  return {
    matchedGames: recoveryItems.length,
    seriesSavedGames: seriesResult.savedGameIds.length,
    seriesSavedGameIds: seriesResult.savedGameIds,
    seriesFailedGames: seriesResult.failedGameIds.length,
    athUpdatedGames,
  };
}

async function persistTrackedExtendedGames(sample) {
  const trackedItems = selectUnibetTrackedSeriesItems(UNIBET_TRACKED_GAMES, sample);
  if (!trackedItems.length) {
    return {
      matchedGames: 0,
      seriesSavedGames: 0,
      seriesSavedGameIds: [],
      seriesFailedGames: 0,
      athUpdatedGames: 0,
    };
  }

  const seriesResult = await persistRecoverySeriesItems(trackedItems, saveSample);
  let athUpdatedGames = 0;
  try {
    await updateGameAthSnapshot(trackedItems, sample.collectedAt);
    athUpdatedGames = trackedItems.length;
  } catch {
    // Series persistence must remain independent from optional ATH metadata.
  }

  return {
    matchedGames: trackedItems.length,
    seriesSavedGames: seriesResult.savedGameIds.length,
    seriesSavedGameIds: seriesResult.savedGameIds,
    seriesFailedGames: seriesResult.failedGameIds.length,
    athUpdatedGames,
  };
}

async function materializeRecoveredGames(sample) {
  const current = await getLatestPlayersSnapshot().catch(() => null);
  const recovered = buildRecoveredLatestPlayersSnapshot(current, sample);
  if (!recovered.snapshot || !recovered.applied.length) {
    return { updatedGames: 0, updatedGameIds: [] };
  }

  await setLatestPlayersSnapshot(recovered.snapshot);
  let hourly;
  try {
    hourly = recovered.snapshot.hourlyQualityVerified === true
      ? await saveHourlyLobbyObservation(recovered.snapshot.items)
      : { saved: false, reason: "insufficient-quality-history" };
  } catch {
    hourly = { saved: false, reason: "storage-unavailable" };
  }
  return {
    hourly,
    updatedGames: recovered.applied.length,
    updatedGameIds: recovered.applied.map((item) => item.id),
  };
}

export async function POST(request) {
  const auth = requireCronAuth(request, SECRET, "UNIBET_PILOT_CRON_SECRET is not configured");
  if (!auth.ok) return json({ ok: false, error: auth.error }, auth.status);

  const startedAt = Date.now();
  try {
    const nativeSample = await collectUnibetPilotSample();
    let hourlyCandidates;
    try {
      // Capture native source readings before primary fallback can assign them a new collection time.
      hourlyCandidates = await saveHourlyGameObservations(selectHourlyUnibetCandidates(nativeSample), { source: "unibet" });
    } catch {
      hourlyCandidates = { savedGames: 0, reason: "storage-unavailable" };
    }
    const { history: sample, extended } = await addPrimaryLobbyFallback(nativeSample);
    const extendedAth = await resolveExtendedLobbyAth(extended, { collecting: true }).catch(() => null);
    let hourlyPrimaryCandidates;
    let hourlyBase;
    try {
      const primaryReadings = selectHourlyPrimaryCandidates(sample.regularLobbyReadings);
      hourlyPrimaryCandidates = await saveHourlyGameObservations(primaryReadings, { source: "primary" });
      hourlyBase = await saveHourlyLobbyObservation(sample.regularLobbyReadings);
    } catch {
      hourlyPrimaryCandidates = { savedGames: 0, reason: "storage-unavailable" };
      hourlyBase = { saved: false, reason: "storage-unavailable" };
    }
    sample.durationMs = Date.now() - startedAt;
    const persisted = await persistRecoveredGames(sample);
    const tracked = await persistTrackedExtendedGames(sample);
    sample.seriesSavedGameIds = [...persisted.seriesSavedGameIds, ...tracked.seriesSavedGameIds];
    const materialized = await materializeRecoveredGames(sample);
    await appendUnibetPilotSample(sample);
    let daily;
    try {
      daily = await refreshRegularLobbyDaily();
    } catch {
      // Keep the native readings available so the next collection can retry publication.
      daily = { ok: false, reason: "daily-materialization-unavailable" };
    }
    return json({
      ok: true,
      pilot: true,
      isolated: true,
      sample: {
        collectedAt: sample.collectedAt,
        durationMs: sample.durationMs,
        gameCount: sample.gameCount,
        totalPlayers: sample.totalPlayers,
        extendedAth,
        recovered: persisted,
        tracked,
        materialized,
        hourlyCandidates,
        hourlyPrimaryCandidates,
        hourlyBase,
        daily,
      },
    });
  } catch (error) {
    const failure = createUnibetPilotFailure(error);
    failure.durationMs = Date.now() - startedAt;
    try {
      await appendUnibetPilotSample(failure);
    } catch {
      // Preserve the collector error if pilot storage is also unavailable.
    }
    return json({ ok: false, pilot: true, isolated: true, error: failure.error }, 502);
  }
}

export async function GET() {
  return json({ ok: false, error: "Method not allowed" }, 405);
}
