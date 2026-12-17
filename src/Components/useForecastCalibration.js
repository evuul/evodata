"use client";

// Calibrates revenue estimates against previously reported quarters.

import { useMemo } from "react";
import { resolvePlayersForEstimate, calculateMedianCalibrationFactor } from "@/lib/liveShowForecast";
import { PLAYER_ADJUSTMENT_FACTOR, labelFromPeriod } from "./forecastPeriods";
import { revenueForecastHistory } from "@/app/data/revenueForecastHistory";

export default function useForecastCalibration({
  quarterPlayersList, revenueData, quarterlyPlayers, forecastPeriod,
  baselineRevenuePerPlayer, baselineForPeriod, baselineComputed, baseAveragePlayers,
  lastYearSameQuarterPeriod,
}) {
  const modelCalibration = useMemo(() => {
    const entries = quarterPlayersList
      .map((period) => {
        const actual = Number.isFinite(revenueData[period]) ? revenueData[period] : null;
        if (!Number.isFinite(actual)) return null;

        const info = quarterlyPlayers[period] || { avgPlayers: 0, adjustedAvgPlayers: null };
        const { playersForEstimate } = resolvePlayersForEstimate(
          info,
          PLAYER_ADJUSTMENT_FACTOR
        );
        const baseline = period === forecastPeriod
          ? baselineRevenuePerPlayer
          : baselineForPeriod(period);
        const estimated = Number.isFinite(baseline)
          ? playersForEstimate * baseline
          : null;

        return { actual, estimated };
      })
      .filter(Boolean);

    return calculateMedianCalibrationFactor(entries);
  }, [
    baselineForPeriod,
    baselineRevenuePerPlayer,
    forecastPeriod,
    quarterPlayersList,
    quarterlyPlayers,
    revenueData,
  ]);
  const calibrationFactor = modelCalibration.factor;
  const forecastCalibrationFactor =
    baselineComputed?.source === "recent-average" ? 1 : calibrationFactor;

  const estimatedRevenue = baseAveragePlayers > 0 && Number.isFinite(baselineRevenuePerPlayer)
    ? Math.round(baseAveragePlayers * baselineRevenuePerPlayer * forecastCalibrationFactor * 10) / 10
    : null;

  const yoyReferenceRevenue = Number.isFinite(revenueData[lastYearSameQuarterPeriod])
    ? revenueData[lastYearSameQuarterPeriod]
    : null;

  const changeYoY = useMemo(() => {
    if (!Number.isFinite(estimatedRevenue) || yoyReferenceRevenue == null) {
      return { value: null, percent: null };
    }
    const value = estimatedRevenue - yoyReferenceRevenue;
    const percent = yoyReferenceRevenue !== 0 ? (value / yoyReferenceRevenue) * 100 : null;
    return { value, percent };
  }, [estimatedRevenue, yoyReferenceRevenue]);

  const tableRows = useMemo(() => {
    return quarterPlayersList
      .map((period) => {
        const info = quarterlyPlayers[period] || { avgPlayers: 0, adjustedAvgPlayers: null };
        const actualRevenue = Number.isFinite(revenueData[period]) ? revenueData[period] : null;
        const coverageDays = Number(info?.days);
        const { basePlayers, playersForEstimate } = resolvePlayersForEstimate(
          info,
          PLAYER_ADJUSTMENT_FACTOR
        );
        const baselineForRow = period === forecastPeriod
          ? baselineRevenuePerPlayer
          : baselineForPeriod(period);
        const rowCalibrationFactor = Number.isFinite(actualRevenue) ? 1 : forecastCalibrationFactor;
        const documented = revenueForecastHistory.find((snapshot) => snapshot.period === period);
        const est = documented?.live ?? (playersForEstimate > 0 && Number.isFinite(baselineForRow)
          ? Math.round(playersForEstimate * baselineForRow * rowCalibrationFactor * 10) / 10
          : null);
        const diff =
          Number.isFinite(actualRevenue) && Number.isFinite(est)
            ? actualRevenue - est
            : null;
        const errorPercent =
          Number.isFinite(actualRevenue) && actualRevenue > 0 && Number.isFinite(est)
            ? ((est - actualRevenue) / actualRevenue) * 100
            : null;

        return {
          period,
          label: labelFromPeriod(period),
          basePlayers,
          playersUsed: playersForEstimate,
          estimated: est,
          documented: Boolean(documented),
          actual: actualRevenue,
          diff,
          errorPercent,
          coverageDays: Number.isFinite(coverageDays) ? coverageDays : null,
          partialCoverage:
            Number.isFinite(actualRevenue) &&
            Number.isFinite(coverageDays) &&
            coverageDays < 80,
          highlight: period === forecastPeriod,
        };
      })
      .filter(
        (row) =>
          row.basePlayers > 0 ||
          Number.isFinite(row.actual) ||
          Number.isFinite(row.estimated)
      );
  }, [
    baselineForPeriod,
    baselineRevenuePerPlayer,
    forecastCalibrationFactor,
    forecastPeriod,
    quarterPlayersList,
    quarterlyPlayers,
    revenueData,
  ]);

  return { forecastCalibrationFactor, estimatedRevenue, changeYoY, tableRows };
}
