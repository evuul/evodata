"use client";

// Reconciles observed peaks with daily and all-time records.

import {
  getStockholmTodayYmd,
  reconcileTodayPeak,
  timeFormatter,
  dateFormatter,
  formatDateTime,
  formatDateOnly,
} from "@/lib/livePlayersControlPanel";
import { useMemo } from "react";

export default function useLivePlayerPeaks({
  lobbyStats, todayPeak, yesterdayPeak, lobbyAth, totalLiveDisplayValue, lastUpdated,
  translate,
}) {
  const rawTodayPeak = lobbyStats?.todayPeak ?? todayPeak;
  const mergedYesterdayPeak = lobbyStats?.yesterdayPeak ?? yesterdayPeak;
  const mergedLobbyAth = lobbyStats?.lobbyAth ?? lobbyAth;
  const stockholmTodayYmd = getStockholmTodayYmd();

  const stabilizedTodayPeak = useMemo(() => {
    const athValue = Number(mergedLobbyAth?.value);
    const todayValue = Number(rawTodayPeak?.value);
    const athDate = mergedLobbyAth?.date ?? (mergedLobbyAth?.at ? mergedLobbyAth.at.slice(0, 10) : null);
    const athIsToday = athDate && athDate === stockholmTodayYmd;
    const peakWithTodayAth =
      athIsToday && Number.isFinite(athValue) && (!Number.isFinite(todayValue) || athValue > todayValue)
        ? {
            value: athValue,
            at: mergedLobbyAth?.at ?? rawTodayPeak?.at ?? null,
            date: athDate ?? rawTodayPeak?.date ?? null,
          }
        : rawTodayPeak;

    return reconcileTodayPeak({
      storedPeak: peakWithTodayAth,
      liveTotal: totalLiveDisplayValue,
      liveUpdatedAt: lastUpdated,
      todayYmd: stockholmTodayYmd,
    });
  }, [rawTodayPeak, mergedLobbyAth, stockholmTodayYmd, totalLiveDisplayValue, lastUpdated]);

  const todayPeakTimeInfo = useMemo(() => {
    if (!stabilizedTodayPeak?.at) return null;
    try {
      const date = new Date(stabilizedTodayPeak.at);
      if (!Number.isFinite(date.getTime())) return null;
      return {
        time: timeFormatter.format(date),
        date: dateFormatter.format(date),
        full: formatDateTime(date),
      };
    } catch {
      return null;
    }
  }, [stabilizedTodayPeak]);

  const todayPeakDisplayValue = useMemo(() => {
    const peakValue = Number.isFinite(stabilizedTodayPeak?.value) ? stabilizedTodayPeak.value : null;
    if (peakValue == null) return null;
    return Math.round(peakValue);
  }, [stabilizedTodayPeak]);

  const todayPeakMetaText = useMemo(() => {
    if (!stabilizedTodayPeak) return translate("Ingen peak registrerad", "No peak recorded");
    return todayPeakTimeInfo?.full
      ? translate(`Peak ${todayPeakTimeInfo.full}`, `Peak ${todayPeakTimeInfo.full}`)
      : translate("Ingen tidsstämpel registrerad", "No timestamp available");
  }, [stabilizedTodayPeak, todayPeakTimeInfo, translate]);

  const baseLobbyAth = useMemo(() => {
    const candidates = [];
    if (Number.isFinite(mergedLobbyAth?.value)) {
      candidates.push({ value: mergedLobbyAth.value, date: mergedLobbyAth?.date ?? null, type: "historical" });
    }
    if (Number.isFinite(stabilizedTodayPeak?.value)) {
      candidates.push({
        value: stabilizedTodayPeak.value,
        date: stabilizedTodayPeak?.at ?? stabilizedTodayPeak?.date ?? null,
        type: "today",
      });
    }
    if (!candidates.length) return null;
    return candidates.reduce((max, curr) => {
      if (!max || curr.value > max.value) return curr;
      return max;
    }, null);
  }, [mergedLobbyAth, stabilizedTodayPeak]);

  const lobbyAthDisplay = useMemo(() => {
    if (!baseLobbyAth) return null;
    const isToday = baseLobbyAth.type === "today";
    const date = baseLobbyAth.date ?? null;
    const dateLabel = isToday ? todayPeakTimeInfo?.full || "Idag" : date ? formatDateOnly(date) : null;
    return {
      value: Math.round(baseLobbyAth.value),
      date,
      dateLabel,
      isToday,
    };
  }, [baseLobbyAth, todayPeakTimeInfo]);

  const yesterdayPeakDisplayValue = useMemo(() => {
    if (!Number.isFinite(mergedYesterdayPeak?.value)) return null;
    return Math.round(mergedYesterdayPeak.value);
  }, [mergedYesterdayPeak]);

  const yesterdayPeakMetaText = useMemo(() => {
    if (!mergedYesterdayPeak) return translate("Ingen peak registrerad", "No peak recorded");
    if (mergedYesterdayPeak.at) {
      const formatted = formatDateTime(mergedYesterdayPeak.at);
      return formatted
        ? translate(`Peak ${formatted}`, `Peak ${formatted}`)
        : translate("Ingen tidsstämpel registrerad", "No timestamp available");
    }
    if (mergedYesterdayPeak.date) {
      const formattedDate = formatDateOnly(mergedYesterdayPeak.date);
      return formattedDate
        ? translate(`Uppnåddes ${formattedDate}`, `Reached ${formattedDate}`)
        : translate("Ingen tidsstämpel registrerad", "No timestamp available");
    }
    return translate("Ingen tidsstämpel registrerad", "No timestamp available");
  }, [mergedYesterdayPeak, translate]);


  return {
    todayPeakDisplayValue, todayPeakMetaText, lobbyAthDisplay,
    yesterdayPeakDisplayValue, yesterdayPeakMetaText,
  };
}
