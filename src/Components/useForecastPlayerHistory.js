"use client";

// Loads recent player observations and combines them with published history.

import { useMemo } from "react";
import { useAsyncResource } from "@/hooks/useAsyncResource";
import { getStockholmTodayYmd, getQuarter, mergePlayersData } from "./forecastPeriods";
import { fetchOverviewShared } from "@/lib/csOverviewClient";
import { buildAllowedPlayerPeriods } from "@/lib/liveShowForecast";

const REPORT_LOOKBACK_DAYS = 200; // fångar föregående kvartal (t.ex. full Q4 när vi är i Q1)

const loadOverview = () => fetchOverviewShared(REPORT_LOOKBACK_DAYS);

export default function useForecastPlayerHistory({
  currentPeriod, previousPeriod, twoBeforePeriod, forecastPeriod, averagePlayersData,
}) {
  const { data: overview, loading: overviewLoading, error } = useAsyncResource(loadOverview);
  const todayYmd = useMemo(() => getStockholmTodayYmd(), []);

  const mergedPlayersData = useMemo(() => {
    const dailyRows = [overview?.forecastDailyTotals, overview?.adjustedDailyTotals, overview?.dailyTotals]
      .find(rows => Array.isArray(rows) && rows.length) ?? [];
    const dynamicPlayers = dailyRows
      .filter(row => row?.date && row.date < todayYmd && !row.estimated &&
        Number.isFinite(row.avgPlayers) && row.avgPlayers >= 0)
      .map(row => ({ Datum: row.date, Players: row.avgPlayers }));
    const allowedQuarters = buildAllowedPlayerPeriods({
      currentPeriod,
      previousPeriod,
      twoBeforePeriod,
      forecastTargetPeriod: forecastPeriod,
    });
    const filteredDynamic = dynamicPlayers.filter((row) => {
      const rawDate = row?.Datum || row?.date;
      if (!rawDate) return false;
      const date = new Date(rawDate + "T12:00:00");
      if (Number.isNaN(date.getTime())) return false;
      const period = `${date.getFullYear()} ${getQuarter(date)}`;
      return allowedQuarters.has(period);
    });
    return mergePlayersData(averagePlayersData, filteredDynamic);
  }, [averagePlayersData, overview, todayYmd, currentPeriod, forecastPeriod, previousPeriod, twoBeforePeriod]);

  return {
    overview, overviewError: error?.message ?? "", overviewLoading,
    overviewGeneratedAt: overview?.generatedAt ?? null, todayYmd, mergedPlayersData,
  };
}
