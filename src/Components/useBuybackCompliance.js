"use client";

// Loads trading volumes and calculates compliance and projected repurchases.

import { useMemo } from "react";
import { useAsyncResource } from "@/hooks/useAsyncResource";
import { BUYBACKS_ACTIVE } from "./buybackSettings";
import { fetchShortActivityShared } from "@/lib/marketDataClient";
import {
  buildBuybackComplianceSeries,
  summarizeBuybackCompliance,
  buildBuybackComplianceForecast,
  buildBuybackWeeklyEstimate,
  trimLeadingPlaceholderComplianceRows,
} from "@/lib/buybackCompliance";
import { CURRENT_BUYBACK_MANDATE_START_DATE } from "@/lib/buybackMandate";

const emptyVolumes = new Map();

async function loadVolumes() {
  const json = await fetchShortActivityShared(365);
  if (json?.ok === false) throw new Error(json.error || json.message || "Kunde inte hämta handelsvolymer");
  const volumes = new Map();
  for (const item of Array.isArray(json?.items) ? json.items : []) {
    const volume = Number(item?.volumeShares);
    if (item?.date && Number.isFinite(volume) && volume > 0) volumes.set(item.date, volume);
  }
  return volumes;
}

export default function useBuybackCompliance({ combinedBuybacks }) {
  const { data, error, loading: complianceLoading } = useAsyncResource(loadVolumes, BUYBACKS_ACTIVE);
  const tradingVolumeByDate = data ?? emptyVolumes;
  const complianceError = error?.message ?? "";

  const complianceSeries = useMemo(
    () => buildBuybackComplianceSeries(combinedBuybacks, tradingVolumeByDate, { startDate: CURRENT_BUYBACK_MANDATE_START_DATE }),
    [combinedBuybacks, tradingVolumeByDate]
  );
  const complianceSummary = useMemo(() => summarizeBuybackCompliance(complianceSeries), [complianceSeries]);
  const complianceForecast = useMemo(() => buildBuybackComplianceForecast(tradingVolumeByDate, { horizonTradingDays: 5 }), [tradingVolumeByDate]);
  const weeklyBuybackEstimate = useMemo(
    () => buildBuybackWeeklyEstimate(complianceSeries, tradingVolumeByDate),
    [complianceSeries, tradingVolumeByDate]
  );
  const complianceSeriesWithForecast = useMemo(() => {
    if (!complianceForecast?.rows?.length) return complianceSeries;
    const forecastRows = complianceForecast.rows.map((row) => ({
      date: row.date,
      label: row.label,
      actualShares: null,
      dailyVolume: null,
      averageVolume20: row.averageVolume20,
      maxAllowedShares: row.maxAllowedShares,
      utilizationPct: null,
      remainingCapacity: row.maxAllowedShares,
      nearLimit: false,
      forecast: true,
    }));
    return trimLeadingPlaceholderComplianceRows([...complianceSeries, ...forecastRows]);
  }, [complianceForecast, complianceSeries]);

  return {
    complianceLoading, complianceError, complianceSummary, weeklyBuybackEstimate,
    complianceSeriesWithForecast,
  };
}
