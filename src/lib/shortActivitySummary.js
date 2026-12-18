// Helpers for the short activity summary and current short-interest resolution.

import { getTotalSharesForDate } from "./registeredShares.js";
import { EVO_LEI } from "./fiShortRegister.js";
import { resolveFiShortSnapshot } from "./fiShortSnapshot.js";

function parsePercent(value) {
  if (value == null || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export function buildDaysToCoverEstimate(shortHistory, tradingDates, totalVolume, latestTrading, currentShortContext = null) {
  const latestShort = Array.isArray(shortHistory) && shortHistory.length ? shortHistory[shortHistory.length - 1] : null;
  const currentShortInterestPercent = parsePercent(currentShortContext?.currentShortInterestPercent)
    ?? parsePercent(latestShort?.percent);
  const currentShortInterestDate = currentShortContext?.currentShortInterestDate ?? latestShort?.date ?? null;
  const currentShortInterestShares =
    currentShortInterestPercent != null && Number.isFinite(getTotalSharesForDate(currentShortInterestDate))
      ? Math.round((currentShortInterestPercent / 100) * getTotalSharesForDate(currentShortInterestDate))
      : null;
  const averageDailyVolumeShares =
    Number.isFinite(latestTrading?.volumeAverage20)
      ? latestTrading.volumeAverage20
      : tradingDates.length > 0 && Number.isFinite(totalVolume)
        ? Math.round(totalVolume / tradingDates.length)
        : null;
  const daysToCoverEstimate =
    currentShortInterestShares != null &&
    Number.isFinite(averageDailyVolumeShares) &&
    averageDailyVolumeShares > 0
      ? +(currentShortInterestShares / averageDailyVolumeShares).toFixed(2)
      : null;

  return {
    currentShortInterestDate,
    currentShortInterestPercent,
    currentShortInterestShares,
    averageDailyVolumeShares,
    daysToCoverEstimate,
  };
}

export async function resolveCurrentShortContext(shortHistory) {
  const latestHistoricalShort = Array.isArray(shortHistory) && shortHistory.length ? shortHistory[shortHistory.length - 1] : null;

  try {
    const liveSnapshot = await resolveFiShortSnapshot({ lei: EVO_LEI });
    const livePercent = parsePercent(liveSnapshot?.totalPercent);
    if (livePercent != null) {
      const currentDate = liveSnapshot?.observedDate ?? latestHistoricalShort?.date ?? null;
      const totalShares = currentDate ? getTotalSharesForDate(currentDate) : null;
      return {
        currentShortInterestDate: currentDate,
        currentShortInterestPercent: livePercent,
        currentShortInterestShares:
          livePercent != null && Number.isFinite(totalShares)
            ? Math.round((livePercent / 100) * totalShares)
            : null,
        currentShortInterestSource: "fi-live",
      };
    }
  } catch {
    // fall back to the historical series below
  }

  const historicalPercent = parsePercent(latestHistoricalShort?.percent);
  const historicalDate = latestHistoricalShort?.date ?? null;
  const historicalShares =
    historicalPercent != null && Number.isFinite(getTotalSharesForDate(historicalDate))
      ? Math.round((historicalPercent / 100) * getTotalSharesForDate(historicalDate))
      : null;

  return {
    currentShortInterestDate: historicalDate,
    currentShortInterestPercent: historicalPercent,
    currentShortInterestShares: historicalShares,
    currentShortInterestSource: historicalDate ? "history" : null,
  };
}
