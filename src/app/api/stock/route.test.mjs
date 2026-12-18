// Exercises the stock HTTP handler with isolated provider responses and no external network.
import test from "node:test";
import assert from "node:assert/strict";
import yahoo from "../../../lib/yahooFinanceClient.js";
import { GET } from "./route.js";

// Only this isolated test process is affected. Avoid shared caches even when run with a local .env.
for (const name of ["KV_REST_API_URL", "UPSTASH_REST_URL", "UPSTASH_REDIS_REST_URL", "KV_URL"]) {
  delete process.env[name];
}

const request = (symbol, headers) => new Request("https://example.test/api/stock?symbol=" + symbol, { headers });

test("stock requests share a provider call and return a conditional response for an unchanged quote", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2026-06-09T12:00:00Z") });
  const primary = t.mock.method(yahoo, "quote", async () => {
    throw new Error("Provider unavailable");
  });
  const network = t.mock.method(globalThis, "fetch", async (input) => {
    if (new URL(input).hostname !== "stooq.com") throw new Error("Unexpected request");
    return new Response(`Date,Open,High,Low,Close,Volume\n2026-06-08,100,110,99,105,15000`);
  });
  const [a, b] = await Promise.all([GET(request("evo.st")), GET(request("EVO.ST"))]);
  assert.equal(primary.mock.callCount(), 1);
  assert.equal(network.mock.callCount(), 1);
  assert.equal(a.status, 200);
  const quote = await a.json();
  assert.equal(quote.source, "stooq");
  assert.equal(quote.price.regularMarketPrice.raw, 105);
  assert.deepEqual(await b.json(), quote);
  const etag = a.headers.get("etag");
  assert.ok(etag);
  const unchanged = await GET(request("EVO.ST", { "if-none-match": etag }));
  assert.equal(unchanged.status, 304);
  assert.equal(await unchanged.text(), "");
  assert.equal(unchanged.headers.get("etag"), etag);
  assert.equal(network.mock.callCount(), 1);
});

test("stock error responses do not leak upstream details", async (t) => {
  const fail = async () => { throw new Error("internal details"); };
  t.mock.method(yahoo, "quote", fail);
  t.mock.method(globalThis, "fetch", fail);
  const response = await GET(request("ERR.ST"));
  assert.equal(response.status, 502);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), { error: "Market data unavailable" });
});
