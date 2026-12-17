// Restores fresh overview snapshots and publishes rebuilt daily and monthly history.

import {
  getOverviewSnapshot,
  setOverviewSnapshot,
  getMonthlyLobbyActivitySnapshot,
  setMonthlyLobbyActivitySnapshot,
  setDailySnapshot,
} from "./csSnapshots.js";
import { isPersistedOverviewFresh, OVERVIEW_TTL_MS, setOverviewCache } from "./lobbyOverviewCache.js";
import { composeLobbyOverviewSnapshots } from "./lobbyOverviewSnapshot.js";
import { correctOverview, makeEtag, STATIC_DAILY } from "./lobbyOverviewHistory.js";
import { withManualDailyOverrides } from "./lobbyOverviewBackfill.js";
import { mergeDailyLobbyHistory, mergeMonthlyLobbyActivitySnapshot } from "./monthlyLobbyActivity.js";
import { serializeDailyAggregates } from "./dailyAggregatesSnapshot.js";

export async function restoreOverview(context) {
  const { targetDays, overviewKey, todayYmd } = context;
  const [storedSnapshot, recentSnapshot] = await Promise.all([
    getOverviewSnapshot(targetDays),
    targetDays > 30 ? getOverviewSnapshot(30) : null,
  ]);
  if (!isPersistedOverviewFresh(storedSnapshot)) return null;
  const snapshotMeta =
    storedSnapshot.meta && typeof storedSnapshot.meta === "object"
      ? storedSnapshot.meta
      : {};
  const refreshIntervalMsRaw = Number(snapshotMeta.refreshIntervalMs);
  const refreshIntervalMs =
    Number.isFinite(refreshIntervalMsRaw) && refreshIntervalMsRaw > 0
      ? refreshIntervalMsRaw
      : OVERVIEW_TTL_MS;
  const staleAfterMs =
    typeof snapshotMeta.staleAfter === "string"
      ? Date.parse(snapshotMeta.staleAfter)
      : Number.NaN;
  const cachedAtMs =
    typeof snapshotMeta.cachedAt === "string"
      ? Date.parse(snapshotMeta.cachedAt)
      : Number.NaN;
  const cachedAtIso = Number.isFinite(cachedAtMs)
    ? new Date(cachedAtMs).toISOString()
    : Number.isFinite(staleAfterMs)
    ? new Date(staleAfterMs - refreshIntervalMs).toISOString()
    : new Date().toISOString();
  const staleAfterIso = Number.isFinite(staleAfterMs)
    ? new Date(staleAfterMs).toISOString()
    : new Date(Date.now() + refreshIntervalMs).toISOString();
  const composedSnapshotData = composeLobbyOverviewSnapshots(
    storedSnapshot.data,
    isPersistedOverviewFresh(recentSnapshot) ? recentSnapshot.data : null,
    targetDays
  );
  const data = correctOverview(withManualDailyOverrides(composedSnapshotData, todayYmd), context);
  const etag = makeEtag(data);
  const baseMeta = {
    refreshIntervalMs,
    cachedAt: cachedAtIso,
    staleAfter: staleAfterIso,
    persisted: true,
    source:
      typeof snapshotMeta.source === "string" && snapshotMeta.source.length
        ? snapshotMeta.source
        : "snapshot",
  };
  setOverviewCache(overviewKey, data, etag, baseMeta);
  return { data, etag, meta: { ...baseMeta, cached: true } };
}

export async function publishOverview({ targetDays, overviewKey }, basePayload, sources) {
  const { cachedDailySnapshot, snapshotDays, dailyAggregates, dataSource } = sources;
  const etag = makeEtag(basePayload);
  const now = Date.now();
  const cachedAtIso = new Date(now).toISOString();
  const staleAfterIso = new Date(now + OVERVIEW_TTL_MS).toISOString();
  const cacheMeta = {
    refreshIntervalMs: OVERVIEW_TTL_MS,
    cachedAt: cachedAtIso,
    staleAfter: staleAfterIso,
    persisted: false,
    source: dataSource,
  };

  setOverviewCache(overviewKey, basePayload, etag, cacheMeta);
  await setOverviewSnapshot(targetDays, {
    data: basePayload,
    etag,
    meta: { ...cacheMeta, persisted: true },
  });
  const previousMonthlySnapshot = await getMonthlyLobbyActivitySnapshot();
  const extendedOverviewSnapshot = previousMonthlySnapshot || targetDays >= 730
    ? null
    : await getOverviewSnapshot(730);
  const monthlyDailyRows = mergeDailyLobbyHistory(
    STATIC_DAILY,
    mergeDailyLobbyHistory(
      extendedOverviewSnapshot?.data?.rawDailyTotals ?? extendedOverviewSnapshot?.data?.dailyTotals,
      basePayload.rawDailyTotals ?? basePayload.dailyTotals
    )
  );
  await setMonthlyLobbyActivitySnapshot(
    mergeMonthlyLobbyActivitySnapshot(
      previousMonthlySnapshot,
      monthlyDailyRows,
      basePayload.generatedAt
    )
  );
  if (!cachedDailySnapshot) {
    await setDailySnapshot(snapshotDays, serializeDailyAggregates(dailyAggregates));
  }
  return { data: basePayload, etag, meta: { ...cacheMeta, cached: false } };
}
