// Exercises market cache timing and provider failures without a network or wall clock.
import test from "node:test";
import assert from "node:assert/strict";
import { createMarketDataLoader } from "./marketDataCache.js";

function fixture(load, kv, compatible) {
  let time = 0;
  const read = createMarketDataLoader({
    prefix: "test:", policy: () => ({ inProcessTtlMs: 60_000, sharedTtlMs: 120_000 }),
    now: () => time, getKv: async () => kv, load, compatible,
  });
  return { read, advance: (ms) => { time += ms; } };
}

test("deduplicates concurrent calls per symbol, including failed requests", async () => {
  const calls = [];
  const { read } = fixture(async (key) => {
    calls.push(key);
    if (key === "B") throw Error("internal provider details");
    return { data: { key } };
  });
  const [a, again, b, retry] = await Promise.all(["A", "A", "B", "B"].map(read));
  assert.deepEqual(calls, ["A", "B"]);
  assert.deepEqual(a, again);
  assert.deepEqual(b, retry);
  assert.equal(b.status, 502);
  assert.equal(b.headers["Cache-Control"], "no-store");
  assert.doesNotMatch(JSON.stringify(b), /internal/);
  assert.deepEqual(await read("A"), a);
  assert.equal(calls.length, 2);
});

test("serves stale while throttled or offline but never after the grace period", async () => {
  let calls = 0;
  const { read, advance } = fixture(async () => {
    if (++calls > 1) throw Error("unavailable");
    return { data: { price: 42 } };
  });
  await read("A");
  advance(60_000);
  assert.deepEqual(await read("A"), { data: { price: 42 }, stale: true });
  assert.equal(calls, 1);
  advance(60_000);
  assert.equal((await read("A")).stale, true);
  assert.equal(calls, 2);
  advance(540_000);
  assert.equal((await read("A")).status, 502);
});

test("rate limiting selects only fallback sources until the cooldown expires", async () => {
  const modes = [];
  const { read, advance } = fixture(async (_, fallbackOnly) => {
    modes.push(fallbackOnly);
    if (modes.length === 1) throw Error("provider 429");
    if (fallbackOnly) throw Error("offline");
    return { data: { price: 42 } };
  });
  const result = await read(30);
  assert.equal(result.status, 429);
  assert.equal(result.headers["Retry-After"], "120");
  advance(60_000);
  assert.equal((await read(30)).headers["Retry-After"], "540");
  advance(540_000);
  assert.equal((await read(30)).data.price, 42);
  assert.deepEqual(modes, [false, true, false]);
});

test("shared entries expire on time and a session change invalidates both tiers", async () => {
  let phase = "open";
  const values = new Map();
  const kv = {
    get: (key) => values.get(key),
    set(key, data, options) {
      assert.equal(options.ex, 3720);
      values.set(key, JSON.stringify(data));
    },
  };
  const load = async () => ({ data: { phase } });
  const matches = (data) => data.phase === phase;
  await fixture(load, kv, matches).read("A");
  assert.ok(values.has("test:A"));
  const { read, advance } = fixture(load, kv, matches);
  advance(119_999);
  assert.equal((await read("A")).data.phase, "open");
  phase = "closed";
  assert.equal((await read("A")).data.phase, "closed");
  advance(120_000);
  phase = "weekend";
  assert.equal((await read("A")).data.phase, "weekend");
});

test("expired shared data rescues a failed request and broken KV does not prevent fresh reads", async () => {
  const kv = { get: () => ({ data: { value: 1 }, exp: 0, staleExp: 100 }) };
  const offline = async () => { throw Error("down"); };
  const { read, advance } = fixture(offline, kv);
  assert.equal((await read(7)).stale, true);
  advance(100);
  assert.equal((await read(7)).status, 429);
  const broken = fixture(async () => ({ data: { value: 2 } }), { get: offline, set: offline });
  assert.equal((await broken.read(7)).data.value, 2);
  const empty = fixture(async () => ({ data: null }), { get: () => "invalid json" });
  assert.equal((await empty.read(7)).status, 503);
});
