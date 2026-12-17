"use client";

// Loads trading volumes and calculates compliance and projected repurchases.

import { useState, useCallback, useEffect, useMemo } from "react";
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

export default function useBuybackCompliance({ combinedBuybacks }) {
  const [complianceLoading, setComplianceLoading] = useState(false);
  const [complianceError, setComplianceError] = useState('');
  const [tradingVolumeByDate, setTradingVolumeByDate] = useState(new Map());

  const fetchCompliance = useCallback(async () => {
    if (!BUYBACKS_ACTIVE) return;
    setComplianceLoading(true);
    setComplianceError('');
    try {
      const json = await fetchShortActivityShared(365);
      const items = Array.isArray(json?.items) ? json.items : [];
      const volumeMap = new Map();
      for (const item of items) {
        const date = item?.date;
        const volume = Number(item?.volumeShares);
        if (!date || !Number.isFinite(volume) || volume <= 0) continue;
        volumeMap.set(date, volume);
      }
      setTradingVolumeByDate(volumeMap);
      if (json?.ok === false) {
        setComplianceError(json?.error || json?.message || 'Kunde inte hämta handelsvolymer');
      }
    } catch (e) {
      setComplianceError(e instanceof Error ? e.message : String(e));
    } finally {
      setComplianceLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCompliance();
  }, [fetchCompliance]);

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
