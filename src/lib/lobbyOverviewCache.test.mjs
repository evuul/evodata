// Verifies lobby overview cache storage without coupling tests to route orchestration.

import assert from "node:assert/strict";
import test from "node:test";

import {
  OVERVIEW_TTL_MS,
  getOverviewCache,
  refreshOverviewEntry,
  getOverviewSeriesCache,
  isPersistedOverviewFresh,
  setOverviewCache,
  setOverviewSeriesCache,
} from "./lobbyOverviewCache.js";

test("stores overview payloads with metadata and a bounded expiration", () => {
  const key = `test-overview-${Date.now()}`;
  setOverviewCache(key, { ok: true }, "etag", { source: "test" });
  const cached = getOverviewCache(key);

  assert.deepEqual(cached.data, { ok: true });
  assert.equal(cached.etag, "etag");
  assert.equal(cached.meta.source, "test");
  assert.ok(cached.exp > Date.now());
  assert.ok(OVERVIEW_TTL_MS > 0);
});

test("keeps per-range series entries separate", () => {
  const slug = `test-series-${Date.now()}`;
  setOverviewSeriesCache(slug, 7, [{ value: 7 }]);
  setOverviewSeriesCache(slug, 30, [{ value: 30 }]);

  assert.deepEqual(getOverviewSeriesCache(slug, 7), [{ value: 7 }]);
  assert.deepEqual(getOverviewSeriesCache(slug, 30), [{ value: 30 }]);
});

test("rejects expired or undated persisted snapshots", () => {
  const now = Date.parse("2026-12-08T12:00:00.000Z");
  const snapshot = (staleAfter) => ({ data: { ok: true }, meta: { staleAfter } });
  assert.equal(isPersistedOverviewFresh(snapshot("2026-12-08T12:00:01.000Z"), now), true);
  assert.equal(isPersistedOverviewFresh(snapshot("2026-12-08T12:00:00.000Z"), now), false);
  assert.equal(isPersistedOverviewFresh(snapshot("invalid"), now), false);
  assert.equal(isPersistedOverviewFresh({ data: { ok: true } }, now), false);
  assert.equal(isPersistedOverviewFresh(null, now), false);
});

test("reuses corrected history until the day or a source snapshot changes", () => {
  const entry = { data: { version: 0 } };
  const inputs = { today: "2026-12-01", corrections: [], gameAthSnapshot: null };
  const update = () => refreshOverviewEntry(entry, inputs, data => ({ version: data.version + 1 }), data => String(data.version));
  assert.equal(update().version, 1);
  assert.equal(update().version, 1);
  inputs.corrections = [];
  assert.equal(update().version, 2);
  inputs.today = "2026-12-02";
  assert.equal(update().version, 3);
  inputs.gameAthSnapshot = {};
  assert.equal(update().version, 4);
  assert.equal(entry.etag, "4");
});
