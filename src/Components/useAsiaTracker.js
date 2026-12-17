"use client";

// Prepares regional aggregates, game series and the regional leaderboard.

import { useState, useMemo, useEffect } from "react";
import { applyMovingAverage, computeTrendDiff } from "@/lib/livePlayersControlPanel";
import { SLUG_TO_GAME } from "./liveGameIndex";
import { COLORS as GAME_COLORS } from "@/config/games";

const ASIA_GAME_KEYS = [
  "bac-bo",
  "lightning-bac-bo",
  "lightning-baccarat",
  "super-sic-bo",
  "fan-tan-live",
  "super-andar-bahar",
  "speed-baccarat-a",
  "lightning-dice",
];
const ASIA_GAME_KEY_SET = new Set(ASIA_GAME_KEYS);

export default function useAsiaTracker({
  gameTrendOptions, slugDailyMap, asiaTrackerDays, liveGamesList, totalLivePlayers,
  rankingRows,
}) {
  const [asiaTrackerSlug, setAsiaTrackerSlug] = useState(null);

  const [asiaViewMode, setAsiaViewMode] = useState("trend");
  const [asiaTrendMaOn, setAsiaTrendMaOn] = useState(false);

  const [asiaTrendMaWindowDays, setAsiaTrendMaWindowDays] = useState(30);

  const asiaTrendOptions = useMemo(
    () => gameTrendOptions.filter((opt) => ASIA_GAME_KEY_SET.has(opt.slug)),
    [gameTrendOptions]
  );

  const asiaCombinedSeries = useMemo(() => {
    if (!slugDailyMap.size) return [];
    const totals = new Map();
    let hasData = false;
    ASIA_GAME_KEYS.forEach((slug) => {
      const series = slugDailyMap.get(slug);
      if (!Array.isArray(series) || !series.length) return;
      series.forEach((row) => {
        const date = row?.date;
        const players = Number(row?.players);
        if (!date || !Number.isFinite(players)) return;
        hasData = true;
        totals.set(date, (totals.get(date) ?? 0) + players);
      });
    });
    if (!hasData) return [];
    return Array.from(totals.entries())
      .map(([date, players]) => ({ date, players: Math.round(players) }))
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [slugDailyMap]);

  const asiaTrendChartData = useMemo(() => {
    if (!asiaCombinedSeries.length) return [];
    const sliceCount = Math.min(asiaCombinedSeries.length, Math.max(asiaTrackerDays, 1));
    return asiaCombinedSeries.slice(-sliceCount);
  }, [asiaCombinedSeries, asiaTrackerDays]);

  const asiaTrendChartDataForView = useMemo(
    () => (asiaTrendMaOn ? applyMovingAverage(asiaTrendChartData, asiaTrendMaWindowDays) : asiaTrendChartData),
    [asiaTrendChartData, asiaTrendMaWindowDays, asiaTrendMaOn]
  );

  const asiaTrendSummary = useMemo(() => computeTrendDiff(asiaTrendChartDataForView), [asiaTrendChartDataForView]);

  useEffect(() => {
    if (!asiaTrendOptions.length) {
      setAsiaTrackerSlug((prev) => (prev !== null ? null : prev));
      return;
    }
    setAsiaTrackerSlug((prev) => {
      if (prev && asiaTrendOptions.some((opt) => opt.slug === prev)) return prev;
      return asiaTrendOptions[0].slug;
    });
  }, [asiaTrendOptions]);

  useEffect(() => {
    if (asiaViewMode === "trend" && !asiaCombinedSeries.length && asiaTrendOptions.length > 0) {
      setAsiaViewMode("games");
    }
  }, [asiaViewMode, asiaCombinedSeries.length, asiaTrendOptions.length]);

  const selectedAsiaOption = useMemo(
    () => asiaTrendOptions.find((opt) => opt.slug === asiaTrackerSlug) || null,
    [asiaTrendOptions, asiaTrackerSlug]
  );

  const asiaTrackerSeries = useMemo(() => {
    if (!asiaTrackerSlug || !slugDailyMap.size) return [];
    const series = slugDailyMap.get(asiaTrackerSlug) ?? [];
    const sliceCount = Math.min(series.length, Math.max(asiaTrackerDays, 1));
    return series.slice(-sliceCount);
  }, [slugDailyMap, asiaTrackerSlug, asiaTrackerDays]);

  const asiaTrackerChartData = useMemo(
    () => (asiaTrendMaOn ? applyMovingAverage(asiaTrackerSeries, asiaTrendMaWindowDays) : asiaTrackerSeries),
    [asiaTrackerSeries, asiaTrendMaWindowDays, asiaTrendMaOn]
  );

  const asiaTrackerSummary = useMemo(() => {
    const primary = computeTrendDiff(asiaTrackerChartData);
    if (primary) return primary;
    if (!asiaTrackerSlug) return null;
    const fullSeries = slugDailyMap.get(asiaTrackerSlug) ?? [];
    const baseSeries = asiaTrendMaOn ? applyMovingAverage(fullSeries, asiaTrendMaWindowDays) : fullSeries;
    return computeTrendDiff(baseSeries);
  }, [asiaTrackerChartData, asiaTrackerSlug, slugDailyMap, asiaTrendMaWindowDays, asiaTrendMaOn]);

  const asiaLiveRows = useMemo(() => liveGamesList.filter((row) => ASIA_GAME_KEY_SET.has(row.id)), [liveGamesList]);

  const asiaLiveTotal = useMemo(() => {
    let hasValue = false;
    const sum = asiaLiveRows.reduce((acc, row) => {
      if (Number.isFinite(row.players)) {
        hasValue = true;
        return acc + row.players;
      }
      return acc;
    }, 0);
    return hasValue ? sum : null;
  }, [asiaLiveRows]);

  const asiaLiveShare = useMemo(() => {
    if (!Number.isFinite(totalLivePlayers) || !Number.isFinite(asiaLiveTotal)) return null;
    if (!totalLivePlayers || totalLivePlayers <= 0) return null;
    return asiaLiveTotal / totalLivePlayers;
  }, [asiaLiveTotal, totalLivePlayers]);

  const asiaRankingRows = useMemo(
    () => rankingRows.filter((row) => ASIA_GAME_KEY_SET.has(row.slug)),
    [rankingRows]
  );

  const asiaTableRows = useMemo(() => {
    const rows = [];
    const liveMap = new Map(asiaLiveRows.map((row) => [row.id, row]));
    const rankingMap = new Map(asiaRankingRows.map((row) => [row.slug, row]));
    ASIA_GAME_KEYS.forEach((key) => {
      const game = SLUG_TO_GAME.get(key);
      if (!game) return;
      const live = liveMap.get(game.id);
      const ranking = rankingMap.get(key);
      rows.push({
        slug: key,
        label: game.label || key,
        color: GAME_COLORS?.[game.id] || "#38bdf8",
        livePlayers: Number.isFinite(live?.players) ? live.players : null,
        avgPlayers: Number.isFinite(ranking?.avgPlayers) ? ranking.avgPlayers : null,
      });
    });
    rows.sort((a, b) => {
      const aLive = a.livePlayers ?? -Infinity;
      const bLive = b.livePlayers ?? -Infinity;
      if (aLive !== bLive) return bLive - aLive;
      const aAvg = a.avgPlayers ?? -Infinity;
      const bAvg = b.avgPlayers ?? -Infinity;
      return bAvg - aAvg;
    });
    return rows;
  }, [asiaLiveRows, asiaRankingRows]);

  return {
    asiaTrackerSlug, setAsiaTrackerSlug, asiaViewMode, setAsiaViewMode, asiaTrendMaOn,
    setAsiaTrendMaOn, asiaTrendMaWindowDays, setAsiaTrendMaWindowDays,
    asiaTrendOptions, asiaTrendChartDataForView, asiaTrendSummary, selectedAsiaOption,
    asiaTrackerChartData, asiaTrackerSummary, asiaLiveTotal, asiaLiveShare,
    asiaTableRows,
  };
}
