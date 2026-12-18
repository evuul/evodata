// Selects the memory, persisted or freshly calculated lobby overview for a history range.

import { recoverLobbyTrends } from "./lobbyHistoryRecovery.js";
import { refreshOverviewEntry, OVERVIEW_TTL_MS, getOverviewCache } from "./lobbyOverviewCache.js";
import { correctOverview, makeEtag, stockholmTodayYMD } from "./lobbyOverviewHistory.js";
import { withManualDailyOverrides } from "./lobbyOverviewBackfill.js";
import { loadOverviewSources } from "./lobbyOverviewSources.js";
import { calculateOverviewMetrics } from "./lobbyOverviewMetrics.js";
import { resolveOverviewPeaks } from "./lobbyOverviewPeaks.js";
import { publishOverview, restoreOverview } from "./lobbyOverviewPersistence.js";
import { getGameAthSnapshot } from "./csSnapshots.js";
import { getRegularLobbyDailyHistory } from "./regularLobbyDailyStore.js";
import { limitHistoryReadDays } from "./historyRange.js";
import { shouldUseLiveTrackerRecovery } from "./liveTrackerRecovery.js";

function readMemoryOverview(cachedEntry, context) {
  const { todayYmd: today, gameAthSnapshot, corrections } = context;
  const data = refreshOverviewEntry(
    cachedEntry,
    { today, corrections, gameAthSnapshot },
    base => correctOverview(withManualDailyOverrides(base, today), context),
    makeEtag
  );
  const cachedAtMs =
    typeof cachedEntry.ts === "number" && Number.isFinite(cachedEntry.ts)
      ? cachedEntry.ts
      : cachedEntry.exp - OVERVIEW_TTL_MS;
  const storedMeta =
    cachedEntry.meta && typeof cachedEntry.meta === "object" ? cachedEntry.meta : {};
  const meta = {
    cached: true,
    refreshIntervalMs: Number.isFinite(storedMeta.refreshIntervalMs)
      ? storedMeta.refreshIntervalMs
      : OVERVIEW_TTL_MS,
    cachedAt:
      typeof storedMeta.cachedAt === "string"
        ? storedMeta.cachedAt
        : new Date(cachedAtMs).toISOString(),
    staleAfter:
      typeof storedMeta.staleAfter === "string"
        ? storedMeta.staleAfter
        : new Date(cachedEntry.exp).toISOString(),
    persisted: Boolean(storedMeta.persisted),
    source:
      typeof storedMeta.source === "string" && storedMeta.source.length
        ? storedMeta.source
        : "cache",
  };
  return { data, etag: cachedEntry.etag, meta };
}

async function rebuildOverview(context) {
  const sources = await loadOverviewSources(context);
  const start = Date.now();
  const { perSlugData, metrics } = calculateOverviewMetrics(sources, context.todayYmd, context.targetDays);
  const { ath, todayPeak, buckets } = await resolveOverviewPeaks(perSlugData, metrics.dailyTotals, context.todayYmd);
  const payload = correctOverview({
    ...metrics, ath, todayPeak, samples: { todayBuckets: buckets },
    generatedAt: new Date().toISOString(), recovery: sources.recoveryMeta,
  }, context);
  const aggMs = Date.now() - start;
  const result = await publishOverview(context, payload, sources);
  return { ...result, meta: { ...result.meta, fetchMs: sources.fetchMs, aggMs } };
}

async function loadOverview(targetDays, todayYmd, gameAthSnapshot, corrections) {
  const context = {
    todayYmd, targetDays, gameAthSnapshot, corrections,
    effectiveHistoryDays: limitHistoryReadDays(targetDays, todayYmd),
    overviewKey: "overview:" + targetDays,
    recoveryEnabled: shouldUseLiveTrackerRecovery(process.env),
  };
  if (!context.recoveryEnabled) {
    const entry = getOverviewCache(context.overviewKey);
    if (entry) return readMemoryOverview(entry, context);
    const restored = await restoreOverview(context);
    if (restored) return restored;
  }
  return rebuildOverview(context);
}

export async function getLobbyOverview(targetDays) {
  const today = stockholmTodayYMD();
  const [gameAthSnapshot, records] = await Promise.all([
    getGameAthSnapshot().catch(() => null), getRegularLobbyDailyHistory(),
  ]);
  const result = await loadOverview(targetDays, today, gameAthSnapshot, records);
  const data = recoverLobbyTrends(result.data, targetDays, today, records);
  return data === result.data ? result : { ...result, data, etag: makeEtag(data) };
}
