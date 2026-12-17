"use client";

// Combines quarterly baselines and historical accuracy into a revenue forecast.

import { revenueForecastHistory } from "@/app/data/revenueForecastHistory";
import { useMemo, useCallback } from "react";
import {
  getQuarter,
  quarterToIndex,
  formatPeriodKey,
  periodKeyToParts,
  calculateQuarterProgress,
  calculateQuarterlyPlayers,
  PLAYER_ADJUSTMENT_FACTOR,
  QUARTERS,
  normalizeYmd,
  labelFromPeriod,
  formatMillion,
} from "./forecastPeriods";
import {
  getLatestReportedPeriod,
  resolveForecastPeriod,
  applyQuarterSnapshots,
  pickLiveRevenueBaseline,
  buildRobustGrowthProjection,
  buildQuarterlyModelCheckPeriods,
  buildForecastRange,
  buildForecastAccuracySummary,
} from "@/lib/liveShowForecast";
import useForecastPlayerHistory from "./useForecastPlayerHistory";
import useForecastCalibration from "./useForecastCalibration";
import { buildRevenueForecastOutcomes } from "@/lib/revenueForecastOutcome";

const DEFAULT_REVENUE_PER_PLAYER = 423.7 / 65769;

const TEMP_BASELINE_BOOST = 1.05; // tillfällig uppvikt per-spelare-koefficient (Q3)
const QUARTERLY_PLAYER_SNAPSHOTS = {
  "2025 Q4": {
    adjustedPlayers: 61941,
    rawPlayers: 56310,
    days: 92,
  },
  "2026 Q1": {
    rawPlayers: 61600,
    days: 86,
  },
  "2026 Q2": {
    rawPlayers: 60946,
    days: 89,
  },
  ...Object.fromEntries(revenueForecastHistory.map((snapshot) => [
    snapshot.period,
    { rawPlayers: snapshot.rawPlayers, days: snapshot.days },
  ])),
};
const BASELINE_WHITELIST = new Set(["2025 Q1", "2025 Q2", "2025 Q3"]); // historiska kvartal vi accepterar trots få datapunkter

export default function useRevenueForecast({ financialReports, averagePlayersData, translate }) {
  const currentDate = useMemo(() => new Date(), []);
  const currentYear = currentDate.getFullYear();
  const currentQuarter = getQuarter(currentDate);
  const currentIndex = quarterToIndex(currentYear, currentQuarter);
  const currentPeriod = formatPeriodKey(currentIndex);
  const previousPeriod = formatPeriodKey(currentIndex - 1);
  const twoBeforePeriod = formatPeriodKey(currentIndex - 2);
  const financialReportList = useMemo(
    () => Array.isArray(financialReports?.financialReports) ? financialReports.financialReports : [],
    [financialReports]
  );
  const latestReportedPeriod = useMemo(
    () => getLatestReportedPeriod(financialReportList),
    [financialReportList]
  );
  const forecastPeriod = useMemo(
    () => resolveForecastPeriod({ currentPeriod, latestReportedPeriod }),
    [currentPeriod, latestReportedPeriod]
  );
  const forecastParts = periodKeyToParts(forecastPeriod) || { year: currentYear, quarter: currentQuarter };
  const forecastIndex = quarterToIndex(forecastParts.year, forecastParts.quarter);
  const forecastPreviousPeriod = formatPeriodKey(forecastIndex - 1);
  const forecastTwoBeforePeriod = formatPeriodKey(forecastIndex - 2);
  const lastYearSameQuarterPeriod = formatPeriodKey(
    quarterToIndex(forecastParts.year - 1, forecastParts.quarter)
  );

  const {
    overviewError, overviewLoading, overviewGeneratedAt, todayYmd, mergedPlayersData,
  } = useForecastPlayerHistory({
    currentPeriod, previousPeriod, twoBeforePeriod, forecastPeriod, averagePlayersData,
  });

  const quarterProgress = useMemo(
    () => calculateQuarterProgress(currentDate, forecastParts.year, forecastParts.quarter),
    [currentDate, forecastParts.year, forecastParts.quarter]
  );

  const quarterlyPlayers = useMemo(
    () => applyQuarterSnapshots(
      calculateQuarterlyPlayers(mergedPlayersData),
      QUARTERLY_PLAYER_SNAPSHOTS,
      PLAYER_ADJUSTMENT_FACTOR
    ),
    [mergedPlayersData]
  );

  const revenueData = useMemo(() => {
    if (
      !financialReportList.length
    ) {
      return {};
    }
    return financialReportList.reduce((acc, report) => {
      const key = `${report.year} ${report.quarter}`;
      acc[key] = Number(report.liveCasino) || null;
      return acc;
    }, {});
  }, [financialReportList]);

  const totalRevenueData = useMemo(() => {
    if (
      !financialReportList.length
    ) {
      return {};
    }
    return financialReportList.reduce((acc, report) => {
      const key = `${report.year} ${report.quarter}`;
      const live = Number(report.liveCasino);
      const rng = Number(report.rng);
      const total =
        Number.isFinite(live) && Number.isFinite(rng) ? live + rng : Number.isFinite(live) ? live : null;
      acc[key] = total;
      return acc;
    }, {});
  }, [financialReportList]);

  const baselineCandidates = useMemo(() => {
    const list = Object.entries(quarterlyPlayers)
      .map(([period, info]) => {
        const parts = periodKeyToParts(period);
        const revenue = revenueData[period];
        const isWhitelisted = BASELINE_WHITELIST.has(period);
        const playersForBaseline = info?.avgPlayers;
        if (
          !parts ||
          !Number.isFinite(revenue) ||
          !Number.isFinite(playersForBaseline) ||
          playersForBaseline <= 0 ||
          (!isWhitelisted && (!Number.isFinite(info?.days) || info.days < 80))
        ) {
          return null;
        }
        const baseRevenuePerPlayer = revenue / playersForBaseline;
        const revenuePerPlayer =
          period === "2025 Q3" ? baseRevenuePerPlayer * TEMP_BASELINE_BOOST : baseRevenuePerPlayer;
        return {
          period,
          index: quarterToIndex(parts.year, parts.quarter),
          revenuePerPlayer,
        };
      })
      .filter(Boolean)
      .sort((a, b) => b.index - a.index);
    return { list };
  }, [quarterlyPlayers, revenueData]);

  const pickBaseline = useCallback(
    (targetPeriod) =>
      pickLiveRevenueBaseline(
        baselineCandidates.list,
        targetPeriod,
        DEFAULT_REVENUE_PER_PLAYER
      ),
    [baselineCandidates]
  );

  const baselineComputed = useMemo(() => {
    const chosen = pickBaseline(forecastPeriod);
    return { ...chosen, isManual: false };
  }, [forecastPeriod, pickBaseline]);

  const baselineRevenuePerPlayer = baselineComputed?.revenuePerPlayer ?? DEFAULT_REVENUE_PER_PLAYER;
  const baselineReferencePeriod = baselineComputed?.period ?? null;
  const baselineForPeriod = useCallback(
    (period) => {
      const chosen = pickBaseline(period);
      return chosen?.revenuePerPlayer ?? DEFAULT_REVENUE_PER_PLAYER;
    },
    [pickBaseline]
  );

  const rngForecast = useMemo(() => {
    const ordered = [...financialReportList]
      .filter((report) => Number.isFinite(report?.rng))
      .sort(
        (a, b) =>
          a.year - b.year ||
          QUARTERS.indexOf(a.quarter) - QUARTERS.indexOf(b.quarter)
      );
    if (!ordered.length) return null;

    const projection = buildRobustGrowthProjection(
      ordered.map((report) => report.rng),
      {
        lookback: 4,
        fallbackGrowth: 1.5,
        minGrowth: 0,
        maxGrowth: 4,
      }
    );
    if (!projection) return null;

    const last = ordered[ordered.length - 1];
    const nextPeriod = formatPeriodKey(quarterToIndex(last.year, last.quarter) + 1);

    return {
      last,
      nextPeriod,
      baselineGrowth: projection.baselineGrowth,
      projectedGrowth: projection.projectedGrowth,
      projectedRng: Math.round(projection.projectedValue * 10) / 10,
    };
  }, [financialReportList]);

  const quarterPlayersList = useMemo(() => {
    const basePeriods = [
      forecastPeriod,
      forecastPreviousPeriod,
      forecastTwoBeforePeriod,
      currentPeriod,
      baselineReferencePeriod,
      ...Object.keys(QUARTERLY_PLAYER_SNAPSHOTS),
    ];
    return buildQuarterlyModelCheckPeriods({
      basePeriods,
      historicalYear: forecastParts.year - 1,
    });
  }, [
    baselineReferencePeriod,
    currentPeriod,
    forecastPeriod,
    forecastParts.year,
    forecastPreviousPeriod,
    forecastTwoBeforePeriod,
  ]);

  const qData = useMemo(() => {
    if (!forecastPeriod) return [];
    return mergedPlayersData
      .filter((item) => {
        const date = new Date(item.Datum);
        if (Number.isNaN(date.getTime())) return false;
        return date.getFullYear() === forecastParts.year && getQuarter(date) === forecastParts.quarter;
      })
      .sort((a, b) => new Date(a.Datum) - new Date(b.Datum))
      .map((item) => {
        const rawPlayers = Number(item.Players) || 0;
        return {
          date: item.Datum,
          players: rawPlayers,
          rawPlayers,
        };
      });
  }, [mergedPlayersData, forecastPeriod, forecastParts.year, forecastParts.quarter]);

  const isCurrentForecastPeriod = forecastPeriod === currentPeriod;

  const liveAveragePlayersRaw = useMemo(() => {
    if (!qData.length) return null;
    const trimmed = (() => {
      const last = qData[qData.length - 1];
      const lastYmd = normalizeYmd(last?.date);
      if (lastYmd && lastYmd === todayYmd) return qData.slice(0, -1);
      return qData;
    })();
    if (!trimmed.length) return null;
    const sum = trimmed.reduce((acc, item) => acc + (Number(item.rawPlayers) || 0), 0);
    return Math.round(sum / trimmed.length);
  }, [qData, todayYmd]);

  const playerCoverage = useMemo(() => {
    const expectedDays = isCurrentForecastPeriod
      ? Math.max(quarterProgress.elapsedDays - 1, 0)
      : quarterProgress.totalDays;
    const latestYmd = normalizeYmd(qData.at(-1)?.date);
    const observedDays =
      latestYmd === todayYmd ? Math.max(qData.length - 1, 0) : qData.length;
    const ratio = expectedDays > 0 ? observedDays / expectedDays : 1;

    return {
      observedDays,
      expectedDays,
      incomplete: expectedDays > 0 && ratio < 0.95,
    };
  }, [
    isCurrentForecastPeriod,
    qData,
    quarterProgress.elapsedDays,
    quarterProgress.totalDays,
    todayYmd,
  ]);

  const forecastQuarterPlayersRaw = quarterlyPlayers[forecastPeriod]?.avgPlayers ?? null;

  const baseAveragePlayers = liveAveragePlayersRaw ?? forecastQuarterPlayersRaw ?? 0;

  const { forecastCalibrationFactor, estimatedRevenue, changeYoY, tableRows } = useForecastCalibration({
    quarterPlayersList, revenueData, quarterlyPlayers, forecastPeriod,
    baselineRevenuePerPlayer, baselineForPeriod, baselineComputed, baseAveragePlayers,
    lastYearSameQuarterPeriod,
  });

  const overviewGeneratedLabel = useMemo(() => {
    if (!overviewGeneratedAt) return null;
    try {
      const date = new Date(overviewGeneratedAt);
      return date.toLocaleString("sv-SE", { hour: "2-digit", minute: "2-digit" });
    } catch {
      return null;
    }
  }, [overviewGeneratedAt]);

  const trendTextColor =
    changeYoY.percent == null
      ? "rgba(226,232,240,0.7)"
      : changeYoY.percent >= 0
      ? "#34d399"
      : "#f87171";

  const trendText = useMemo(() => {
    if (!Number.isFinite(estimatedRevenue)) {
      return translate("Forecasten väntar på mer data.", "The forecast is waiting for more data.");
    }
    const refLabel = labelFromPeriod(lastYearSameQuarterPeriod);
    if (changeYoY.percent == null) {
      return translate(
        `Run-rate ligger runt ${formatMillion(estimatedRevenue)} €M mot ${refLabel}.`,
        `Run-rate is around ${formatMillion(estimatedRevenue)} €M versus ${refLabel}.`
      );
    }

    const descriptorSv = changeYoY.percent >= 0 ? "över" : "under";
    const descriptorEn = changeYoY.percent >= 0 ? "above" : "below";
    const amountSign = changeYoY.value < 0 ? "–" : "";
    const percentSign = changeYoY.percent < 0 ? "–" : "";
    const amountStr = `${amountSign}${formatMillion(Math.abs(changeYoY.value))} €M`;
    const percentStr = `${percentSign}${Math.abs(changeYoY.percent).toFixed(1)}%`;

    return translate(
      `Run-rate ligger ${descriptorSv} ${refLabel} med ${amountStr} (${percentStr}).`,
      `Run-rate is ${descriptorEn} ${refLabel} by ${amountStr} (${percentStr}).`
    );
  }, [estimatedRevenue, changeYoY, lastYearSameQuarterPeriod, translate]);

  const chartYAxisMax = useMemo(() => {
    if (!qData.length) return undefined;
    const max = Math.max(...qData.map((item) => item.players));
    return Math.ceil(max * 1.15);
  }, [qData]);

  const combinedForecastEstimate = useMemo(() => {
    if (!rngForecast || rngForecast.nextPeriod !== forecastPeriod) return null;
    const targetPlayers =
      quarterlyPlayers[forecastPeriod]?.avgPlayers ??
      baseAveragePlayers;
    const targetBaseline = baselineForPeriod(forecastPeriod);
    const liveValue =
      Number.isFinite(targetPlayers) && targetPlayers > 0 && Number.isFinite(targetBaseline)
        ? Math.round(targetPlayers * targetBaseline * forecastCalibrationFactor * 10) / 10
        : null;
    const rngValue = Number.isFinite(rngForecast.projectedRng) ? rngForecast.projectedRng : null;
    if (liveValue == null || rngValue == null) return null;
    const targetParts = periodKeyToParts(forecastPeriod);
    const priorPeriod =
      targetParts != null
        ? formatPeriodKey(quarterToIndex(targetParts.year - 1, targetParts.quarter))
        : null;
    const priorTotal = priorPeriod ? totalRevenueData[priorPeriod] : null;
    const total = Math.round((liveValue + rngValue) * 10) / 10;
    const delta = Number.isFinite(priorTotal) ? total - priorTotal : null;
    const deltaPct = Number.isFinite(priorTotal) && priorTotal !== 0 ? (delta / priorTotal) * 100 : null;
    return {
      period: labelFromPeriod(forecastPeriod),
      total,
      live: liveValue,
      rng: rngValue,
      rngGrowth: rngForecast.projectedGrowth,
      priorPeriodLabel: priorPeriod ? labelFromPeriod(priorPeriod) : null,
      priorTotal,
      delta,
      deltaPct,
    };
  }, [
    baseAveragePlayers,
    baselineForPeriod,
    forecastCalibrationFactor,
    forecastPeriod,
    quarterlyPlayers,
    rngForecast,
    totalRevenueData,
  ]);
  const forecastRange = useMemo(
    () =>
      buildForecastRange(
        combinedForecastEstimate?.total ?? estimatedRevenue,
        tableRows,
      ),
    [combinedForecastEstimate?.total, estimatedRevenue, tableRows],
  );
  const forecastAccuracy = useMemo(
    () => buildForecastAccuracySummary(tableRows, {
      tolerancePercent: forecastRange?.uncertaintyPercent,
    }),
    [forecastRange?.uncertaintyPercent, tableRows],
  );
  const latestForecastOutcome = useMemo(
    () => buildRevenueForecastOutcomes(revenueForecastHistory, financialReportList).at(-1),
    [financialReportList],
  );
  const accuracyTableRows = useMemo(
    () => tableRows.map((row) => ({
      ...row,
      withinRange:
        Number.isFinite(row.errorPercent) &&
        Number.isFinite(forecastRange?.uncertaintyPercent)
          ? Math.abs(row.errorPercent) <= forecastRange.uncertaintyPercent
          : null,
    })),
    [forecastRange?.uncertaintyPercent, tableRows],
  );

  return {
    forecastPeriod, overviewError, overviewLoading, quarterProgress, qData,
    isCurrentForecastPeriod, playerCoverage, baseAveragePlayers, estimatedRevenue,
    overviewGeneratedLabel, trendTextColor, trendText, chartYAxisMax,
    combinedForecastEstimate, forecastRange, forecastAccuracy, latestForecastOutcome,
    accuracyTableRows,
  };
}
