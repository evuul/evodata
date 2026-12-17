// Exercises the real overview endpoint with in-memory player storage and simulated auth responses.

import assert from "node:assert/strict";
import test from "node:test";
import { GET } from "../app/api/casinoscores/lobby/overview/route.js";
import { getKv, saveSample, getOverviewSnapshot, setOverviewSnapshot } from "./csStore.js";
import { SERIES_SLUGS } from "../config/lobbySeries.js";
import { stockholmYMDFromTs } from "./csMeasurements.js";

const request = (query, headers) => GET(new Request("https://example.test/api/casinoscores/lobby/overview?" + query, { headers }));

// Do not connect to a developer's Redis instance when running this file in isolation.
for (const key of ["LOCAL_REDIS_URL", "KV_REST_API_URL", "KV_REST_API_TOKEN", "LIVE_TRACKER_FIX_YESTERDAY"]) {
  delete process.env[key];
}
process.env.NODE_ENV = "test";
assert.equal(await getKv(), undefined);

test("empty history falls back to series and supports conditional public requests", async () => {
  const first = await request("days=7");
  assert.equal(first.status, 200);
  assert.match(first.headers.get("cache-control"), /^public/);
  const data = await first.json();
  assert.equal(data._meta.source, "series");
  assert.deepEqual(data.dailyTotals, []);
  assert.equal(data._meta.cached, false);
  const next = await request("days=7");
  assert.equal((await next.json())._meta.cached, true);
  const etag = next.headers.get("etag");
  assert.ok(etag);
  const unchanged = await request("days=7", { "if-none-match": etag });
  assert.equal(unchanged.status, 304);
  assert.equal(await unchanged.text(), "");
});

test("stored readings produce daily history, game details and a persisted overview", async () => {
  const slug = SERIES_SLUGS[0];
  const date = stockholmYMDFromTs(Date.now() - 2 * 86400000);
  await saveSample(slug, date + "T08:00:00Z", 120);
  await saveSample(slug, date + "T09:00:00Z", 160);
  const response = await request("days=15");
  const data = await response.json();
  assert.equal(data._meta.source, "aggregates");
  assert.equal(data.slugDetails.find(row => row.slug === slug).latest.value, 160);
  assert.equal(data.slugDaily[slug].find(row => row.date === date).avg, 140);
  assert.deepEqual((await getOverviewSnapshot(15)).data.dailyTotals, data.dailyTotals);
});

test("a fresh persisted overview loads before rebuilding observations", async () => {
  await setOverviewSnapshot(18, {
    data: { ok: true, dailyTotals: [{ date: "2026-03-20", avgPlayers: 123 }] },
    meta: { staleAfter: new Date(Date.now() + 60000).toISOString() },
  });
  const result = await (await request("days=18")).json();
  assert.equal(result._meta.persisted, true);
  assert.equal(result._meta.source, "snapshot");
  assert.equal(result.dailyTotals.at(-1).avgPlayers, 123);
});

test("extended history checks permissions even on cache hits and never allows shared caching", async t => {
  const query = "days=7&access=extended";
  const denied = await request(query);
  assert.equal(denied.status, 403);
  assert.equal(denied.headers.get("cache-control"), "private, no-store");
  process.env.KV_REST_API_URL = "https://kv.example";
  process.env.KV_REST_API_TOKEN = "test";
  const user = { email: "premium@example.test", isSubscriber: true };
  const session = { email: user.email, expiresAt: new Date(Date.now() + 60000).toISOString() };
  t.mock.method(globalThis, "fetch", async url =>
    Response.json({ result: JSON.stringify(url.includes("/get/") ? session : user) }));
  const headers = { authorization: "Bearer mock-session" };
  const allowed = await request(query, headers);
  assert.equal(allowed.status, 200);
  assert.equal(allowed.headers.get("vary"), "Cookie, Authorization");
  const cached = await request(query, { ...headers, "if-none-match": allowed.headers.get("etag") });
  assert.equal(cached.status, 304);
  assert.equal(cached.headers.get("cache-control"), "private, no-store");
  user.isSubscriber = false;
  assert.equal((await request(query, headers)).status, 403);
});

test("storage errors are not cached or exposed in public API responses", async t => {
  process.env.NODE_ENV = "production";
  t.mock.method(console, "error", () => {});
  const response = await request("days=22");
  assert.equal(response.status, 500);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.doesNotMatch(await response.text(), /storage|Redis|stack/i);
});
