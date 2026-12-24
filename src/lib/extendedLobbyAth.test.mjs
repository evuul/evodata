// Verifies Extended lobby records against the live merge and an isolated Redis namespace.

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { createClient } from "redis";
import { mergeExtendedLobbyPrimaryFallback } from "./extendedLobby.js";
import {
  EXTENDED_LOBBY_ATH_KEY,
  INITIAL_EXTENDED_LOBBY_ATH,
  resolveExtendedLobbyAth,
} from "./extendedLobbyAth.js";

const collectedAt = "2026-12-24T23:05:00.000Z";
const now = Date.parse(collectedAt);
const sample = players => ({
  status: "ok",
  collectedAt,
  games: [{ id: "crazy-time", name: "Crazy Time", players }],
});

function mockStore(t, run) {
  process.env.KV_REST_API_URL = "https://kv.example";
  process.env.KV_REST_API_TOKEN = "test";
  t.mock.method(globalThis, "fetch", async (url, init) => {
    const command = init.body ? JSON.parse(init.body) : ["GET", decodeURIComponent(new URL(url).pathname.slice(5))];
    const keyIndex = command[0] === "EVAL" ? 3 : 1;
    assert.equal(command[keyIndex], EXTENDED_LOBBY_ATH_KEY);
    assert.notEqual(command[keyIndex], "cs:lobby:global-ath");
    return Response.json({ result: await run(command, keyIndex) });
  });
}

test("empty storage starts at the December record and retains its exact measurement time", async t => {
  mockStore(t, ([operation]) => {
    assert.equal(operation, "GET");
    return null;
  });
  assert.deepEqual(await resolveExtendedLobbyAth(sample(159_917), { now }), {
    value: 159_917, date: "2026-12-22", at: "2026-12-22T16:50:29.446Z",
  });
});

test("stale, incomplete, duplicate, future and invalid samples cannot raise the record", async t => {
  mockStore(t, ([operation]) => {
    assert.equal(operation, "GET");
    return JSON.stringify(INITIAL_EXTENDED_LOBBY_ATH);
  });
  const high = sample(170_000);
  for (const invalid of [
    { ...high, status: "error" },
    { ...high, failedSources: [{}] },
    { ...high, collectedAt: "invalid" },
    { ...high, collectedAt: new Date(now + 1).toISOString() },
    { ...high, collectedAt: new Date(now - 21 * 60000).toISOString() },
    { ...high, games: [...high.games, ...high.games] },
    sample(5_000_001),
    sample(170_000.5),
  ]) {
    assert.deepEqual(await resolveExtendedLobbyAth(invalid, { now }), INITIAL_EXTENDED_LOBBY_ATH);
  }
  assert.deepEqual(await resolveExtendedLobbyAth(high, { stale: true, now }), INITIAL_EXTENDED_LOBBY_ATH);
});

test("fresh primary counts can lift the record without adding games, using Stockholm dates", async t => {
  mockStore(t, ([operation, , , , candidate]) => {
    assert.equal(operation, "EVAL");
    return candidate;
  });
  const merged = mergeExtendedLobbyPrimaryFallback(sample(145_000), [
    { id: "crazy-time", name: "Crazy Time", players: 162_000, fetchedAt: collectedAt },
  ], { now });
  assert.deepEqual(await resolveExtendedLobbyAth(merged, { now }), {
    value: 162_000, date: "2026-12-25", at: collectedAt,
  });
});

test("reapplying primary fallback does not count the same game under two names", () => {
  const primary = [{ id: "fan-tan-live", name: "Fan Tan", players: 321, fetchedAt: collectedAt }];
  const saved = mergeExtendedLobbyPrimaryFallback(sample(120_000), primary, { now });
  assert.deepEqual(mergeExtendedLobbyPrimaryFallback(saved, primary, { now }), saved);
});

test("an unavailable store does not return a fabricated high", async t => {
  mockStore(t, () => { throw new Error("offline"); });
  await assert.rejects(resolveExtendedLobbyAth(sample(180_000), { now }), /offline/);
});

const url = process.env.LOBBY_DAILY_TEST_REDIS_URL;
test("parallel cron and page writes keep a permanent maximum and the first matching timestamp", { skip: !url }, async t => {
  assert.ok(["localhost", "127.0.0.1"].includes(new URL(url).hostname));
  const client = createClient({ url });
  await client.connect();
  const key = randomUUID() + ":" + EXTENDED_LOBBY_ATH_KEY;
  t.after(async () => {
    await client.del(key);
    await client.quit();
  });
  mockStore(t, (command, keyIndex) => {
    command[keyIndex] = key;
    return client.sendCommand(command);
  });
  const collect = players => resolveExtendedLobbyAth(sample(players), { collecting: true, now });
  assert.deepEqual(await collect(130_000), INITIAL_EXTENDED_LOBBY_ATH);
  assert.equal(await client.ttl(key), -1);
  await Promise.all([collect(160_000), resolveExtendedLobbyAth(sample(165_000), { now }), collect(162_000)]);
  await collect(110_000);
  await resolveExtendedLobbyAth({ ...sample(165_000), collectedAt: new Date(now + 1000).toISOString() }, { now: now + 1000 });
  assert.deepEqual(await resolveExtendedLobbyAth(sample(12), { now }), {
    value: 165_000, at: collectedAt, date: "2026-12-25",
  });
  assert.equal(await client.ttl(key), -1);
});
