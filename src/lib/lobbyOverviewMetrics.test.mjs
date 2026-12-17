// Verifies that both overview data sources use the same time and game boundaries.

import assert from "node:assert/strict";
import test from "node:test";
import { summarizeAggregates, summarizeSeries } from "./lobbyOverviewSources.js";
import { computeTodayPeak } from "./lobbyOverviewPeaks.js";
import { calculateOverviewMetrics } from "./lobbyOverviewMetrics.js";
import { FORECAST_GAME_IDS } from "../config/games.js";

const slug = [...FORECAST_GAME_IDS][0];
const day = "2026-03-01";
const start = Date.parse(day + "T01:00:00Z");
const end = start + 12 * 3600000;
const series = [{ ts: start, value: 100 }, { ts: end, value: 300 }];
const aggregates = new Map([[day, {
  sum: 400, count: 2, max: 300, maxTs: end, latestValue: 300, latestTs: end,
}]]);

test("aggregate and raw data give the same latest reading, high and sample mean", () => {
  const aggregate = summarizeAggregates(slug, aggregates, series, day, 7);
  const fallback = summarizeSeries(slug, [...series].reverse());
  assert.deepEqual(aggregate.summary, fallback.summary);
  assert.equal(aggregate.summary.average, 200);
  assert.equal(aggregate.summary.latest.value, 300);
  assert.deepEqual(aggregate.daily, []);
  assert.deepEqual(summarizeSeries(slug, []).summary, { average: null, latest: null, ath: null });
});

test("weighted averages replace complete days at twelve hours and preserve raw observations", () => {
  const today = "2026-03-02";
  const item = summarizeAggregates(slug, aggregates, series, today, 7);
  const calculate = ts => calculateOverviewMetrics({
    perSlugData: [item],
    seriesBySlug: new Map([[slug, [series[0], { ts, value: 300 }]]]),
    dailyAggregates: new Map([[slug, aggregates]]),
  }, today, 7).metrics;
  assert.equal(calculate(end - 1).dailyTotals[0].avgPlayers, 200);
  const metrics = calculate(end);
  assert.equal(metrics.dailyTotals[0].avgPlayers, 100);
  assert.deepEqual(metrics.dailyTotals, metrics.forecastDailyTotals);
  assert.equal(metrics.rawSlugDaily[slug][0].avg, 200);
  assert.equal(item.daily[0].avg, 200);
});

test("Stockholm midnight separates days and duplicate readings count once per game and minute", () => {
  const midnight = Date.parse("2026-02-28T23:00:00Z");
  const result = computeTodayPeak([
    { series: [{ ts: midnight - 1, value: 999 }, { ts: midnight, value: 4 }, { ts: midnight + 1, value: 6 }] },
    { series: [{ ts: midnight, value: 3 }, { ts: midnight + 60000, value: 7 }] },
  ], day);
  assert.equal(result.peak.value, 9);
  assert.deepEqual(result.buckets.map(row => row.value), [9, 7]);
  assert.deepEqual(computeTodayPeak([], day), { peak: null, buckets: [] });
});
