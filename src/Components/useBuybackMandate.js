"use client";

// Calculates mandate spending, weekly changes and remaining purchasing capacity.

import { useMemo, useCallback } from "react";
import { CURRENT_BUYBACK_MANDATE_START_DATE } from "@/lib/buybackMandate";
import {
  getLastWeekBuybacks,
  getPreviousWeekBuybacks,
  calculateAverageDailyBuyback,
  calculateBuybackStats,
  calculateEstimatedCompletion,
  totalSharesData,
  getTotalSharesForDate,
} from "./buybacks/utils";

export default function useBuybackMandate({ curData, buybackCash, fxRate, stockPrice }) {
  const currentMandateData = useMemo(
    () =>
      (curData || []).filter((row) => {
        if (!row?.Datum) return false;
        return row.Datum >= CURRENT_BUYBACK_MANDATE_START_DATE && Number(row?.Antal_aktier) > 0;
      }),
    [curData]
  );

  const { weekNow, weekPrev } = useMemo(() => {
    const thisWeek = getLastWeekBuybacks(currentMandateData);
    const prevWeek = getPreviousWeekBuybacks(currentMandateData, thisWeek.periodStart);
    return { weekNow: thisWeek, weekPrev: prevWeek };
  }, [currentMandateData]);
  const weekDeltaShares = useMemo(() => weekNow.totalShares - weekPrev.totalShares, [weekNow.totalShares, weekPrev.totalShares]);
  const weekDeltaSharesPct = useMemo(() => {
    if (!Number.isFinite(weekPrev.totalShares) || weekPrev.totalShares <= 0) return null;
    return (weekDeltaShares / weekPrev.totalShares) * 100;
  }, [weekDeltaShares, weekPrev.totalShares]);

  const avgDaily = useMemo(() => calculateAverageDailyBuyback(currentMandateData), [currentMandateData]);
  const buybackBudgetSek = useMemo(() => {
    if (!Number.isFinite(buybackCash) || buybackCash <= 0) return null;
    const rate = Number(fxRate);
    if (!Number.isFinite(rate) || rate <= 0) return null;
    return buybackCash * rate;
  }, [buybackCash, fxRate]);
  const stats = useMemo(() => calculateBuybackStats(currentMandateData), [currentMandateData]);
  const totalSpent = useMemo(
    () => currentMandateData.reduce((sum, row) => sum + (row?.Transaktionsvärde || 0), 0),
    [currentMandateData]
  );
  const remainingCash = useMemo(
    () => (Number.isFinite(buybackBudgetSek) ? Math.max(buybackBudgetSek - totalSpent, 0) : null),
    [buybackBudgetSek, totalSpent]
  );
  const est = useMemo(
    () =>
      Number.isFinite(remainingCash) && remainingCash > 0
        ? calculateEstimatedCompletion(remainingCash, currentMandateData)
        : null,
    [remainingCash, currentMandateData]
  );
  const cashUsagePercent =
    Number.isFinite(buybackBudgetSek) && buybackBudgetSek > 0 ? Math.min((totalSpent / buybackBudgetSek) * 100, 100) : null;
  const currentSharePrice = useMemo(() => {
    const price = stockPrice?.price?.regularMarketPrice;
    const raw = Number(price?.raw ?? price);
    if (Number.isFinite(raw) && raw > 0) return raw;
    const close = stockPrice?.price?.previousClose;
    const closeRaw = Number(close?.raw ?? close);
    return Number.isFinite(closeRaw) && closeRaw > 0 ? closeRaw : null;
  }, [stockPrice]);
  const sharesAffordable = useMemo(() => {
    if (!Number.isFinite(remainingCash) || !Number.isFinite(currentSharePrice) || currentSharePrice <= 0) return null;
    return Math.floor(remainingCash / currentSharePrice);
  }, [remainingCash, currentSharePrice]);

  const latestTotalSharesCount = useMemo(
    () => totalSharesData[totalSharesData.length - 1]?.totalShares || null,
    []
  );
  const getShareBaseForDate = useCallback(
    (date) => {
      if (!(date instanceof Date) || Number.isNaN(date.getTime())) return latestTotalSharesCount;
      return getTotalSharesForDate(date.toISOString().slice(0, 10));
    },
    [latestTotalSharesCount]
  );
  const weekNowShareBase = useMemo(
    () => getShareBaseForDate(weekNow.periodStart),
    [getShareBaseForDate, weekNow.periodStart]
  );
  const weekPrevShareBase = useMemo(
    () => getShareBaseForDate(weekPrev.periodStart),
    [getShareBaseForDate, weekPrev.periodStart]
  );
  const weekNowPercentOfShares =
    Number.isFinite(weekNow.totalShares) && Number.isFinite(weekNowShareBase) && weekNowShareBase > 0
      ? (weekNow.totalShares / weekNowShareBase) * 100
      : null;
  const weekPrevPercentOfShares =
    Number.isFinite(weekPrev.totalShares) && Number.isFinite(weekPrevShareBase) && weekPrevShareBase > 0
      ? (weekPrev.totalShares / weekPrevShareBase) * 100
      : null;
  const remainingCashSharePercent =
    Number.isFinite(remainingCash) &&
    Number.isFinite(currentSharePrice) &&
    currentSharePrice > 0 &&
    Number.isFinite(latestTotalSharesCount) &&
    latestTotalSharesCount > 0
      ? (remainingCash / (latestTotalSharesCount * currentSharePrice)) * 100
      : null;

  return {
    currentMandateData, weekNow, weekPrev, weekDeltaShares, weekDeltaSharesPct,
    avgDaily, buybackBudgetSek, stats, totalSpent, remainingCash, est,
    cashUsagePercent, currentSharePrice, sharesAffordable, latestTotalSharesCount,
    weekNowPercentOfShares, weekPrevPercentOfShares, remainingCashSharePercent,
  };
}
