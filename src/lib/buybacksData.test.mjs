// Regression tests for the static buyback data snapshots.
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { combineBuybackSnapshots } from "./buybackSnapshots.js";

function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

function getRowsByDates(rows, dates) {
  return dates.map((date) => rows.find((row) => row.Datum === date));
}

test("new Evolution buyback block is present in both historical snapshots", () => {
  const current = readJson(new URL("../app/data/buybackData.json", import.meta.url));
  const historical = readJson(new URL("../app/data/oldBuybackData.json", import.meta.url));
  const dates = [
    "2026-05-19",
    "2026-05-20",
    "2026-05-21",
    "2026-05-22",
    "2026-05-25",
    "2026-05-26",
    "2026-05-27",
    "2026-05-28",
    "2026-05-29",
    "2026-06-01",
    "2026-06-02",
    "2026-06-03",
    "2026-06-04",
    "2026-06-05",
    "2026-06-08",
    "2026-06-09",
    "2026-06-10",
    "2026-06-11",
    "2026-06-12",
    "2026-06-15",
    "2026-06-16",
    "2026-06-17",
    "2026-06-18",
    "2026-06-22",
    "2026-06-23",
    "2026-06-24",
    "2026-06-25",
    "2026-06-26",
  ];

  const currentRows = getRowsByDates(current, dates);
  const historicalRows = getRowsByDates(historical, dates);

  for (const row of currentRows) assert.ok(row, "missing row in current snapshot");
  for (const row of historicalRows) assert.ok(row, "missing row in historical snapshot");

  assert.equal(
    currentRows.reduce((sum, row) => sum + row.Antal_aktier, 0),
    4730475,
  );
  assert.equal(
    historicalRows.reduce((sum, row) => sum + row.Antal_aktier, 0),
    4730475,
  );
  assert.deepEqual(
    currentRows.map((row) => row.Datum),
    dates,
  );
  assert.deepEqual(
    historicalRows.map((row) => row.Datum),
    dates,
  );
});

test("new Evolution buyback block average price is computed from the latest week only", () => {
  const current = readJson(new URL("../app/data/buybackData.json", import.meta.url));
  const weekRows = current.filter((row) => row.Datum >= "2026-06-01" && row.Datum <= "2026-06-05");
  const totalShares = weekRows.reduce((sum, row) => sum + row.Antal_aktier, 0);
  const totalValue = weekRows.reduce((sum, row) => sum + row.Transaktionsvärde, 0);
  const averagePrice = totalShares > 0 ? totalValue / totalShares : 0;

  assert.equal(totalShares, 838171);
  assert.ok(Math.abs(averagePrice - 704.6032310948481) < 0.000001);
});

test("combined buyback snapshots keep each trading day only once", () => {
  const current = readJson(new URL("../app/data/buybackData.json", import.meta.url));
  const historical = readJson(new URL("../app/data/oldBuybackData.json", import.meta.url));
  const combined = combineBuybackSnapshots(historical, current);
  const julyRows = combined.filter((row) => row.Datum >= "2026-06-29" && row.Datum <= "2026-07-03");

  assert.equal(julyRows.length, 5);
  assert.equal(julyRows.reduce((sum, row) => sum + row.Antal_aktier, 0), 1008937);
  assert.equal(combined.filter((row) => row.Datum === "2026-07-03").length, 1);
});

test("latest Evolution buyback week updates the cumulative program total", () => {
  const current = readJson(new URL("../app/data/buybackData.json", import.meta.url));
  const latestWeek = current.filter((row) => row.Datum >= "2026-07-20" && row.Datum <= "2026-07-24");
  const programRows = current.filter((row) => row.Datum >= "2026-05-19" && row.Datum <= "2026-07-24");

  assert.deepEqual(latestWeek.map((row) => row.Datum), [
    "2026-07-20",
    "2026-07-21",
    "2026-07-22",
    "2026-07-23",
    "2026-07-24",
  ]);
  assert.equal(latestWeek.reduce((sum, row) => sum + row.Antal_aktier, 0), 1023577);
  assert.equal(latestWeek.reduce((sum, row) => sum + row.Transaktionsvärde, 0), 711739958.8);
  assert.equal(programRows.reduce((sum, row) => sum + row.Antal_aktier, 0), 8760702);
});

test("reconciles daily trades and both program totals with the 14–18 December 2026 report", () => {
  const current = readJson(new URL("../app/data/buybackData.json", import.meta.url));
  const throughFriday = current.filter((row) => row.Datum <= "2026-12-18");
  const latestWeek = throughFriday.filter((row) => row.Datum >= "2026-12-14");
  const sharesSince = (start) => throughFriday
    .filter((row) => row.Datum >= start)
    .reduce((sum, row) => sum + row.Antal_aktier, 0);

  assert.deepEqual(latestWeek.map((row) => [row.Datum, row.Antal_aktier, row.Snittkurs, row.Transaktionsvärde]), [
    ["2026-12-14", 72_000, 884.5908, 63_690_537.60],
    ["2026-12-15", 89_982, 885.4166, 79_671_556.50],
    ["2026-12-16", 71_442, 893.9798, 63_867_704.87],
    ["2026-12-17", 70_000, 894.1937, 62_593_559.00],
    ["2026-12-18", 73_000, 899.9543, 65_696_663.90],
  ]);
  const totalOre = latestWeek.reduce((sum, row) => sum + Math.round(row.Transaktionsvärde * 100), 0);
  assert.equal(totalOre, 33_552_002_187);
  assert.equal(sharesSince("2026-12-14"), 376_424);
  assert.equal(sharesSince("2026-11-08"), 2_189_451);
  assert.equal(sharesSince("2026-05-19"), 21_601_648);
});
