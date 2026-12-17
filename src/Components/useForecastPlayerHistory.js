"use client";

// Loads recent player observations and combines them with published history.

import { useState, useMemo, useEffect } from "react";
import { getStockholmTodayYmd, getQuarter, mergePlayersData } from "./forecastPeriods";
import { fetchOverviewShared } from "@/lib/csOverviewClient";
import { buildAllowedPlayerPeriods } from "@/lib/liveShowForecast";

const REPORT_LOOKBACK_DAYS = 200; // fångar föregående kvartal (t.ex. full Q4 när vi är i Q1)

export default function useForecastPlayerHistory({
  currentPeriod, previousPeriod, twoBeforePeriod, forecastPeriod, averagePlayersData,
}) {
  const [dynamicPlayers, setDynamicPlayers] = useState([]);
  const [overviewError, setOverviewError] = useState("");
  const [overviewLoading, setOverviewLoading] = useState(false);
  const [overviewGeneratedAt, setOverviewGeneratedAt] = useState(null);
  const todayYmd = useMemo(() => getStockholmTodayYmd(), []);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        setOverviewLoading(true);
        setOverviewError("");
        const json = await fetchOverviewShared(REPORT_LOOKBACK_DAYS);

        const dailyRows =
          Array.isArray(json?.forecastDailyTotals) && json.forecastDailyTotals.length
            ? json.forecastDailyTotals
            : Array.isArray(json?.adjustedDailyTotals) && json.adjustedDailyTotals.length
            ? json.adjustedDailyTotals
            : Array.isArray(json?.dailyTotals) && json.dailyTotals.length
              ? json.dailyTotals
              : [];

        const rows = dailyRows
          .map((row) => ({
            Datum: row?.date,
            Players: Number(row?.avgPlayers),
          }))
          .filter((row) => row?.Datum && Number.isFinite(row?.Players));

        if (!cancelled) {
          setDynamicPlayers(rows);
          setOverviewGeneratedAt(json?.generatedAt || null);
        }
      } catch (error) {
        if (!cancelled) setOverviewError(error instanceof Error ? error.message : String(error));
      } finally {
        if (!cancelled) setOverviewLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const mergedPlayersData = useMemo(() => {
    const allowedQuarters = buildAllowedPlayerPeriods({
      currentPeriod,
      previousPeriod,
      twoBeforePeriod,
      forecastTargetPeriod: forecastPeriod,
    });
    const filteredDynamic = (dynamicPlayers || []).filter((row) => {
      const rawDate = row?.Datum || row?.date;
      if (!rawDate) return false;
      const date = new Date(rawDate);
      if (Number.isNaN(date.getTime())) return false;
      const period = `${date.getFullYear()} ${getQuarter(date)}`;
      return allowedQuarters.has(period);
    });
    return mergePlayersData(averagePlayersData, filteredDynamic);
  }, [averagePlayersData, dynamicPlayers, currentPeriod, forecastPeriod, previousPeriod, twoBeforePeriod]);

  return {
    overviewError, overviewLoading, overviewGeneratedAt, todayYmd, mergedPlayersData,
  };
}
