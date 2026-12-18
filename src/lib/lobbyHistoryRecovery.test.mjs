// Verify the audited archive and ensure estimates cannot change measured series.
import assert from "node:assert/strict";
import test from "node:test";
import { recoverLobbyTrends } from "./lobbyHistoryRecovery.js";
import { recoverLobbyDay, estimateClosedLobbyDay } from "./recoverLobbyDay.js";
import { recoveredLobbyDays } from "../app/data/recoveredLobbyDays.js";
import { regularLobbyCatalogForDate } from "./regularLobbyDaily.js";
import { normalizeDailySeries } from "./livePlayersControlPanel.js";

const today = "2026-12-17";
const day = "2026-12-16";
const target = { complete: false, expectedSlots: 144, games: 39 };
const sourceDates = ["2026-12-02", "2026-12-09"];
const quality = {
  [day]: target,
  ...Object.fromEntries(sourceDates.map((date) => [date, { complete: true, expectedSlots: 144 }])),
};
const samples = (date, players, count = 144) =>
  Array.from({ length: count }, (_, i) => [
    "demo",
    Date.parse(date + "T00:00:00+01:00") + 600000 * i,
    players,
    "primary",
    true,
  ]);
const archive = {
  [day]: samples(day, 60, 24),
  [sourceDates[0]]: samples(sourceDates[0], 10),
  [sourceDates[1]]: samples(sourceDates[1], 50),
};
const options = { catalog: [{ id: "demo" }], today };

test("actual slots win, simultaneous sources count once, unverified readings cannot lift the estimate", () => {
  const points = [
    ...archive[day],
    ...samples(day, 90, 24).map((row) => [...row.slice(0, 3), "unibet", true]),
    ...samples(day, 900, 144).map((row) => [...row.slice(0, 4), false]),
    ...samples(day, 1200, 144).map((row) => ["other", ...row.slice(1)]),
  ];
  const result = recoverLobbyDay(day, { ...archive, [day]: points }, quality, options);
  assert.deepEqual(result.rows, { demo: { avg: 40, slots: 24, imputed: 120 } });
});

test("zero observations are distinct from missing data and clocks without comparable days fail closed", () => {
  const result = recoverLobbyDay(day, { ...archive, [day]: samples(day, 0, 16) }, quality, options);
  assert.equal(result.rows.demo.avg, 0);
  assert.throws(() => recoverLobbyDay(day, { [day]: [] }, quality, options), /Missing/);
  assert.throws(() => recoverLobbyDay(day, { [day]: archive[day] }, quality, options), /Insufficient/);
  assert.throws(() => recoverLobbyDay(day, archive, quality, { ...options, today: day }), /closed/);
  assert.throws(() => recoverLobbyDay(day, archive, { [day]: { ...target, expectedSlots: 150 } }, options), /closed/);
});

test("published aggregate rows match their original game catalog and observed coverage", () => {
  for (const { date, rows } of recoveredLobbyDays) {
    assert.deepEqual(
      Object.keys(rows).sort(),
      regularLobbyCatalogForDate(date)
        .map((g) => g.id)
        .sort(),
    );
    for (const { avg, slots, imputed } of Object.values(rows)) {
      assert.ok(Number.isFinite(avg) && avg >= 0 && slots > 0 && slots + imputed <= 144);
    }
  }
});

test("only the display series is extended, with stable provenance and no duplicate points", () => {
  const original = {
    dailyQuality: quality,
    dailyTotals: [],
    slugDaily: {},
    rawDailyTotals: [],
    rawSlugDaily: {},
    forecastDailyTotals: [],
  };
  const result = recoverLobbyTrends(original, 7, today);
  assert.deepEqual(result.dailyTotals, [{ date: day, estimated: true, avgPlayers: 76098.8 }]);
  assert.equal(result.dailyQuality[day].complete, false);
  assert.equal(result.dailyQuality[day].estimateMethod, "per-game-weekday-slots");
  assert.equal(result.slugDaily["funky-time"][0].avg, 0);
  assert.equal(normalizeDailySeries(result.slugDaily["funky-time"])[0].estimated, true);
  assert.equal(result.slugDaily["game-night"][0].estimated, false);
  for (const field of ["rawDailyTotals", "rawSlugDaily", "forecastDailyTotals"])
    assert.equal(result[field], original[field]);
  assert.deepEqual(original.dailyTotals, []);
  assert.deepEqual(recoverLobbyTrends(result, 7, today), result);
  for (const row of [
    { date: day, avgPlayers: 70 },
    { date: day, avgPlayers: 60, partial: true },
  ]) {
    const input = { ...original, dailyTotals: [row] };
    assert.equal(recoverLobbyTrends(input, 7, today), input);
  }
  assert.equal(recoverLobbyTrends(original, 7, "2027-01-01"), original);
});

test("older gaps require the same games on both surrounding weekdays and never chain estimates", () => {
  const dates = ["2026-04-18", "2026-05-02"];
  const input = {
    dailyTotals: dates.map((date) => ({ date, avgPlayers: 240 })),
    slugDaily: Object.fromEntries(
      regularLobbyCatalogForDate(dates[0])
        .slice(0, 24)
        .map(({ id }) => [id, dates.map((date) => ({ date, avg: 10 }))]),
    ),
  };
  const result = recoverLobbyTrends(input, 365, today);
  assert.deepEqual(result.dailyTotals[1], { date: "2026-04-25", avgPlayers: 240, estimated: true });
  assert.deepEqual(result.dailyQuality["2026-04-25"].sourceDates, dates);
  const sparse = { ...input, estimatedDates: [dates[0]] };
  assert.equal(recoverLobbyTrends(sparse, 365, today), sparse);
});

test("the daily job uses earlier complete weekdays only and skips short or partial days", async () => {
  const record = { date: day, complete: false, coverage: { expectedSlots: 144 } };
  const history = [...sourceDates, "2026-12-23", "2026-11-11", "2026-12-12"].map(date =>
    ({ date, complete: true, coverage: { expectedSlots: 144 } }));
  const reads = [];
  const read = async date => { reads.push(date); return archive[date]; };
  const result = await estimateClosedLobbyDay(record, history, read, options);
  assert.deepEqual(reads, [day, ...sourceDates.toReversed()]);
  assert.deepEqual(result.rows.demo, { avg: 35, slots: 24, imputed: 120 });
  for (const extra of [{ partial: true }, { complete: true }, { coverage: { expectedSlots: 138 } }, { date: today }]) {
    assert.equal(await estimateClosedLobbyDay({ ...record, ...extra }, history, assert.fail, options), null);
  }
  assert.equal(await estimateClosedLobbyDay(record, history, async () => [], options), null);
});

test("automatic estimates fill gaps without touching raw history or accepting an incomplete catalog", () => {
  const date = "2026-12-11";
  const rows = Object.fromEntries(regularLobbyCatalogForDate(date).map(game => [game.id, { avg: 10, slots: 140, imputed: 0 }]));
  const input = { dailyQuality: { [date]: target }, dailyTotals: [], slugDaily: {}, forecastDailyTotals: [] };
  const records = [{ date, estimate: { date, rows, sourceDates } }];
  const output = recoverLobbyTrends(input, 30, today, records);
  assert.equal(output.forecastEstimates[0].avgPlayers, 390);
  assert.equal(output.dailyTotals[0].avgPlayers, 390);
  assert.deepEqual(output.forecastDailyTotals, []);
  delete rows["game-night"];
  assert.equal(recoverLobbyTrends(input, 30, today, records), input);
});
