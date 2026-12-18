// Verifies that alternate market feeds retain the same metrics and daily fields.
import test from "node:test";
import assert from "node:assert/strict";
import { buildShortActivity, normalizeShortHistory, dailyVolumes } from "./shortActivity.js";
import { loadVolumes } from "./shortActivityProvider.js";
import { loadStockQuote } from "./stockQuoteProvider.js";
import { buildStockQuote } from "./stockQuote.js";

const rows = [
  { date: "2026-06-05", volume: 100_000 },
  { date: "2026-06-08", volume: 200_000 },
  { date: "2026-06-09", volume: 300_000 },
];
const shortHistory = normalizeShortHistory([
  { d: "2026-06-09", p: 4.1 }, { date: "2026-06-05", percent: 4 },
  { date: "2026-06-06", percent: 1 }, null, { date: "invalid" },
]);
const currentShortContext = { currentShortInterestSource: "history" };
const offline = async () => { throw Error("429"); };

test("short activity is identical on primary, fallback and cooldown paths", async () => {
  const chart = async () => dailyVolumes(rows);
  const primary = await loadVolumes("EVO.ST", 30, false, async () => rows, chart);
  const fallback = await loadVolumes("EVO.ST", 30, false, offline, chart);
  let primaryCalls = 0;
  const cooldown = await loadVolumes("EVO.ST", 30, true, () => { primaryCalls++; }, chart);
  assert.equal(primaryCalls, 0);
  assert.equal(primary.source, "yahoo-finance2");
  assert.equal(fallback.source, "yahoo-chart");
  assert.equal(fallback.rateLimited, true);
  const results = [primary, fallback, cooldown].map((feed) =>
    buildShortActivity({ ...feed, symbol: "EVO.ST", days: 30, shortHistory, currentShortContext }));
  const { items, latest } = results[0];
  assert.equal(shortHistory.length, 2);
  assert.equal(items[1].daysToCover, null);
  assert.equal(latest.volumeWindowShares, 500_000);
  assert.equal(latest.volumeAverage20, 200_000);
  assert.equal(latest.daysToCover, +(latest.shortShares / 200_000).toFixed(2));
  assert.equal(latest.shortChangeShares, latest.shortShares - items[0].shortShares);
  for (const result of results.slice(1)) {
    assert.deepEqual(result.items, items);
    assert.deepEqual(result.latest, latest);
    assert.equal(result.aggregateShare, results[0].aggregateShare);
    assert.equal(result.daysToCoverEstimate, results[0].daysToCoverEstimate);
  }
});

test("empty or zero volumes do not produce invalid estimates", () => {
  const options = { days: 7, shortHistory, currentShortContext };
  assert.equal(buildShortActivity({ ...options, volumeByDate: new Map() }), null);
  const volumeByDate = dailyVolumes([{ date: "2026-06-09", volume: 0 }]);
  const result = buildShortActivity({ ...options, volumeByDate });
  assert.equal(result.latest.daysToCover, null);
  assert.equal(result.aggregateShare, null);
});

test("stock fallback uses the same session and YTD calculation and skips throttled feeds", async () => {
  const now = new Date("2026-06-09T12:00:00Z");
  const quote = {
    currentPrice: 110, previousClose: 100, marketOpen: 105,
    rows: rows.map(({ date }, i) => ({ date: new Date(date), close: 100 + i * 5 })),
  };
  const ok = async () => quote;
  const feeds = { primary: ok, stooq: offline, chart: ok };
  const direct = await loadStockQuote("EVO.ST", now, false, feeds);
  const fallback = await loadStockQuote("EVO.ST", now, false, { ...feeds, primary: offline });
  assert.equal(fallback.quote.source, "yahoo-chart");
  assert.equal(fallback.rateLimited, true);
  const stock = buildStockQuote(direct.quote, now);
  assert.equal(stock.daysWithGains, 2);
  assert.equal(stock.ytdChangePercent, 10);
  assert.deepEqual(buildStockQuote(fallback.quote, now), { ...stock, source: "yahoo-chart" });
  const alternate = await loadStockQuote("EVO.ST", now, true, { stooq: ok });
  assert.equal(alternate.quote, quote);
  await assert.rejects(loadStockQuote("EVO.ST", now, true, { stooq: offline, chart: offline }));
});
