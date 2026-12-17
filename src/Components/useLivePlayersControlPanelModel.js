"use client";

// Coordinates live rankings, trend selections and access to history panels.

import { usePlayersLive } from "../context/PlayersLiveContext";
import { useLocale, useTranslate } from "@/context/LocaleContext";
import { useAuth } from "@/context/AuthContext";
import { useMemo, useState, useEffect } from "react";
import useLobbyHistory from "./useLobbyHistory";
import useMonthlyActivity from "./useMonthlyActivity";
import {
  formatDateTime,
  applyMovingAverage,
  computeTrendDiff,
  reconcileGamePeakWithLive,
  formatDateOnly,
  timeFormatter,
} from "@/lib/livePlayersControlPanel";
import { GAMES as GAME_CONFIG, COLORS as GAME_COLORS } from "@/config/games";
import useLivePlayerPeaks from "./useLivePlayerPeaks";
import { SLUG_TO_GAME } from "./liveGameIndex";
import useAsiaTracker from "./useAsiaTracker";

const STANDARD_TREND_DAY_OPTIONS = [30, 60, 90, 180];
const EXTENDED_TREND_DAY_OPTIONS = [...STANDARD_TREND_DAY_OPTIONS, 365, 730];
const MA_WINDOW_OPTIONS = [7, 14, 30];
const TOP_GROWTH_DAYS = 90;

const STANDARD_ATH_DAY_OPTIONS = [90, 180];
const EXTENDED_ATH_DAY_OPTIONS = [...STANDARD_ATH_DAY_OPTIONS, 365, 730];
const INITIAL_VISIBLE_LIVE = 10;
const INITIAL_VISIBLE_ATH = 10;

const SHOW_YESTERDAY_PEAK_CARD = false;

export default function useLivePlayersControlPanelModel() {
  const {
    data: liveGames,
    loading: loadingLive,
    GAMES: contextGames,
    lastUpdated,
    lobbyStats,
    hourlyLoading,
    hourlyError,
    hourlyView,
    refreshHourlyStats,
  } = usePlayersLive();
  const { locale } = useLocale();
  const { user } = useAuth();
  const hasExtendedAccess = Boolean(
    user?.isAdmin || user?.isFounder || user?.isSubscriber
  );
  const trendDayOptions = EXTENDED_TREND_DAY_OPTIONS;
  const athDayOptions = EXTENDED_ATH_DAY_OPTIONS;
  const translate = useTranslate();

  const numberFormatter = useMemo(
    () =>
      new Intl.NumberFormat(locale === "en" ? "en-US" : "sv-SE", {
        maximumFractionDigits: 0,
      }),
    [locale]
  );
  const percentFormatter = useMemo(
    () =>
      new Intl.NumberFormat(locale === "en" ? "en-US" : "sv-SE", {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      }),
    [locale]
  );

  const [detailView, setDetailView] = useState("trend");
  const [trendDays, setTrendDays] = useState(STANDARD_TREND_DAY_OPTIONS[0]);
  const [athDays, setAthDays] = useState(STANDARD_ATH_DAY_OPTIONS[1]);

  const [gameTrendSlug, setGameTrendSlug] = useState(null);
  const [gameTrendDays, setGameTrendDays] = useState(STANDARD_TREND_DAY_OPTIONS[0]);

  const [asiaTrackerDays, setAsiaTrackerDays] = useState(STANDARD_TREND_DAY_OPTIONS[0]);

  const [showAllLive, setShowAllLive] = useState(false);
  const [showAllAth, setShowAllAth] = useState(false);
  const [trendMaOn, setTrendMaOn] = useState(false);
  const [gameTrendMaOn, setGameTrendMaOn] = useState(true);
  const [trendMaWindowDays, setTrendMaWindowDays] = useState(30);
  const [gameTrendMaWindowDays, setGameTrendMaWindowDays] = useState(30);

  const {
    overviewLoading, overviewError, dailyTotals, slugAverages, slugDetails,
    slugDailyMap, trendDelta, todayPeak, yesterdayPeak, lobbyAth, overviewGeneratedAt,
  } = useLobbyHistory({
    trendDays, athDays, gameTrendDays, asiaTrackerDays, hasExtendedAccess, detailView,
  });

  const {
    monthlyLoading, monthlyError, monthlyComparisonData, monthlyComparisonYears,
    monthlyGeneratedAt,
  } = useMonthlyActivity({ hasExtendedAccess, detailView });

  useEffect(() => {
    if (detailView !== "hourly") return;
    if (!hasExtendedAccess) {
      setDetailView("trend");
      return;
    }
    refreshHourlyStats();
  }, [detailView, hasExtendedAccess, refreshHourlyStats]);

  useEffect(() => {
    if (!slugDailyMap.size) {
      setGameTrendSlug((prev) => (prev !== null ? null : prev));
      return;
    }
    setGameTrendSlug((prev) => {
      if (prev && slugDailyMap.has(prev)) return prev;
      const first = slugDailyMap.keys().next();
      return first.done ? prev : first.value;
    });
  }, [slugDailyMap]);

  const playersUpdatedText = useMemo(() => {
    if (!lastUpdated) return translate("Uppdatering saknas", "No update available");
    const dateStr = formatDateTime(lastUpdated);
    return dateStr
      ? translate(`Senast ${dateStr}`, `Last updated ${dateStr}`)
      : translate("Uppdatering saknas", "No update available");
  }, [lastUpdated, translate]);

  const liveGamesList = useMemo(() => {
    const sourceGames = contextGames ?? GAME_CONFIG ?? [];
    const rows = sourceGames.map((g) => {
      const entry = liveGames?.[g.id] || {};
      const rawPlayers = typeof entry.players === "number" ? entry.players : null;
      const stuck = Boolean(entry.stuck);
      const players = stuck ? null : rawPlayers;
      return {
        id: g.id,
        label: g.label,
        players,
        updated: entry.updated || null,
        stuck,
        stuckDays: Number.isFinite(Number(entry.stuckDays)) ? Math.round(Number(entry.stuckDays)) : null,
        stuckSince: entry.stuckSince ?? null,
        stuckLatestAt: entry.stuckLatestAt ?? null,
        stuckValue: Number.isFinite(Number(entry.stuckValue)) ? Math.round(Number(entry.stuckValue)) : null,
        stuckRunLength: Number.isFinite(Number(entry.stuckRunLength))
          ? Math.round(Number(entry.stuckRunLength))
          : null,
        color: GAME_COLORS?.[g.id] || "#38bdf8",
      };
    });
    rows.sort((a, b) => {
      const av = a.players;
      const bv = b.players;
      if (av == null && bv == null) return 0;
      if (av == null) return 1;
      if (bv == null) return -1;
      return bv - av;
    });
    return rows;
  }, [contextGames, liveGames]);

  const visibleLiveGames = useMemo(() => {
    if (showAllLive) return liveGamesList;
    return liveGamesList.slice(0, INITIAL_VISIBLE_LIVE);
  }, [liveGamesList, showAllLive]);

  const totalLivePlayers = useMemo(() => {
    const total = liveGamesList.reduce((sum, row) => {
      if (Number.isFinite(row.players)) return sum + row.players;
      return sum;
    }, 0);
    return total > 0 ? total : null;
  }, [liveGamesList]);

  const totalLiveDisplayValue = useMemo(() => {
    if (!Number.isFinite(totalLivePlayers)) return null;
    return Math.round(totalLivePlayers);
  }, [totalLivePlayers]);

  const {
    todayPeakDisplayValue, todayPeakMetaText, lobbyAthDisplay,
    yesterdayPeakDisplayValue, yesterdayPeakMetaText,
  } = useLivePlayerPeaks({
    lobbyStats, todayPeak, yesterdayPeak, lobbyAth, totalLiveDisplayValue, lastUpdated,
    translate,
  });

  const hourlyByHourRows = hourlyView.rows;
  const hourlyCoverage = hourlyView.coverage;
  const hourlyUpdatedLabel = formatDateTime(hourlyCoverage.liveUpdatedAt);

  const trendChartData = useMemo(() => {
    if (!dailyTotals.length) return [];
    const sliceCount = Math.min(dailyTotals.length, Math.max(trendDays, 1));
    return dailyTotals
      .slice(-sliceCount)
      .map((row) => ({
        date: row.date,
        estimated: row.estimated === true,
        partial: row.partial === true,
        observedCoveragePct: Number.isFinite(row.observedCoveragePct) ? row.observedCoveragePct : null,
        players: Number.isFinite(row.avgPlayers) ? Math.round(row.avgPlayers) : null,
      }))
      .filter((row) => row.players != null);
  }, [dailyTotals, trendDays]);

  const trendSeriesForView = useMemo(
    () => (trendMaOn ? applyMovingAverage(trendChartData, trendMaWindowDays) : trendChartData),
    [trendChartData, trendMaOn, trendMaWindowDays]
  );

  const trendSummaryForView = useMemo(
    () => computeTrendDiff(trendSeriesForView) ?? trendDelta,
    [trendSeriesForView, trendDelta]
  );
  const trendUpdatedLabel = useMemo(() => formatDateTime(overviewGeneratedAt), [overviewGeneratedAt]);
  const monthlyUpdatedLabel = useMemo(() => formatDateTime(monthlyGeneratedAt), [monthlyGeneratedAt]);

  const rankingRows = useMemo(
    () =>
      slugAverages
        .map((item) => {
          const game = SLUG_TO_GAME.get(item.slug);
          const liveEntry = liveGames?.[game?.id] || {};
          return {
            slug: item.slug,
            label: game?.label || item.slug,
            avgPlayers: item.avgPlayers,
            color: GAME_COLORS?.[game?.id] || "#38bdf8",
            stuck: Boolean(liveEntry.stuck),
            stuckDays: Number.isFinite(Number(liveEntry.stuckDays)) ? Math.round(Number(liveEntry.stuckDays)) : null,
          };
        })
        .sort((a, b) => Number(a.stuck) - Number(b.stuck) || b.avgPlayers - a.avgPlayers),
    [slugAverages, liveGames]
  );

  const athRows = useMemo(
    () =>
      slugDetails
        .map((detail) => {
          const game = SLUG_TO_GAME.get(detail.slug);
          const liveEntry = game ? liveGames?.[game.id] : null;
          const peaks = reconcileGamePeakWithLive({
            storedAth: detail.ath,
            storedLatest: detail.latest,
            liveValue: liveEntry?.stuck ? null : liveEntry?.players,
            liveUpdatedAt: liveEntry?.updated,
          });
          return {
            slug: detail.slug,
            label: game?.label || detail.slug,
            color: GAME_COLORS?.[game?.id] || "#f8fafc",
            ath: peaks.ath,
            latest: peaks.latest,
          };
        })
        .filter((item) => item.ath != null || item.latest != null)
        .sort((a, b) => (b.ath?.value ?? -Infinity) - (a.ath?.value ?? -Infinity)),
    [slugDetails, liveGames]
  );

  const topGrowthUseMa = trendMaOn || gameTrendMaOn;

  const topGrowthGame = useMemo(() => {
    if (!slugDailyMap.size) return null;
    const candidates = [];
    slugDailyMap.forEach((series, slug) => {
      if (!Array.isArray(series) || series.length < 2) return;
      const baseSeries = topGrowthUseMa ? applyMovingAverage(series, TOP_GROWTH_DAYS) : series;
      const slice = baseSeries.slice(-TOP_GROWTH_DAYS);
      if (slice.length < 2) return;
      const trend = computeTrendDiff(slice);
      if (!trend || !Number.isFinite(trend.percent)) return;
      const game = SLUG_TO_GAME.get(slug);
      const color = GAME_COLORS?.[game?.id] || "#34d399";
      candidates.push({
        slug,
        label: game?.label || slug,
        percent: trend.percent,
        start: trend.start,
        end: trend.end,
        color,
      });
    });
    if (!candidates.length) return null;
    const positive = candidates.filter((item) => item.percent > 0);
    const pool = positive.length ? positive : candidates;
    pool.sort((a, b) => b.percent - a.percent);
    return { ...pool[0], hasPositive: positive.length > 0 };
  }, [slugDailyMap, topGrowthUseMa]);

  const topGrowthDisplay = useMemo(() => {
    if (!topGrowthGame) return null;
    const percentText = Number.isFinite(topGrowthGame.percent)
      ? `${topGrowthGame.percent > 0 ? "+" : ""}${percentFormatter.format(topGrowthGame.percent)}%`
      : "—";
    const startDateText = formatDateOnly(topGrowthGame.start?.date);
    const endDateText = formatDateOnly(topGrowthGame.end?.date);
    const rangeText = startDateText && endDateText ? `${startDateText} → ${endDateText}` : null;
    return { ...topGrowthGame, percentText, rangeText };
  }, [topGrowthGame, percentFormatter]);

  const gameTrendOptions = useMemo(() => {
    if (!slugDailyMap.size) return [];
    return Array.from(slugDailyMap.entries())
      .map(([slug, series]) => {
        const game = SLUG_TO_GAME.get(slug);
        const label = game?.label || slug;
        const color = GAME_COLORS?.[game?.id] || "#38bdf8";
        const latest = series.length ? series[series.length - 1].players : null;
        const average =
          series.length > 0
            ? Math.round(series.reduce((sum, row) => sum + (row.players ?? 0), 0) / series.length)
            : null;
        return { slug, label, color, latest, average };
      })
      .sort((a, b) => a.label.localeCompare(b.label, "sv"));
  }, [slugDailyMap]);

  const selectedGameOption = useMemo(
    () => gameTrendOptions.find((opt) => opt.slug === gameTrendSlug) || null,
    [gameTrendOptions, gameTrendSlug]
  );

  const {
    asiaTrackerSlug, setAsiaTrackerSlug, asiaViewMode, setAsiaViewMode, asiaTrendMaOn,
    setAsiaTrendMaOn, asiaTrendMaWindowDays, setAsiaTrendMaWindowDays,
    asiaTrendOptions, asiaTrendChartDataForView, asiaTrendSummary, selectedAsiaOption,
    asiaTrackerChartData, asiaTrackerSummary, asiaLiveTotal, asiaLiveShare,
    asiaTableRows,
  } = useAsiaTracker({
    gameTrendOptions, slugDailyMap, asiaTrackerDays, liveGamesList, totalLivePlayers,
    rankingRows,
  });

  const gameTrendSeries = useMemo(() => {
    if (!gameTrendSlug || !slugDailyMap.size) return [];
    const series = slugDailyMap.get(gameTrendSlug) ?? [];
    const sliceCount = Math.min(series.length, Math.max(gameTrendDays, 1));
    return series.slice(-sliceCount);
  }, [slugDailyMap, gameTrendSlug, gameTrendDays]);

  const gameTrendChartData = useMemo(
    () => (gameTrendMaOn ? applyMovingAverage(gameTrendSeries, gameTrendMaWindowDays) : gameTrendSeries),
    [gameTrendSeries, gameTrendMaOn, gameTrendMaWindowDays]
  );

  const gameTrendSummary = useMemo(() => {
    const primary = computeTrendDiff(gameTrendChartData);
    if (primary) return primary;
    if (!gameTrendSlug) return null;
    const fullSeries = slugDailyMap.get(gameTrendSlug) ?? [];
    return computeTrendDiff(fullSeries);
  }, [gameTrendChartData, gameTrendSlug, slugDailyMap]);

  const stuckLiveGamesCount = useMemo(
    () => liveGamesList.reduce((count, row) => count + (row.stuck ? 1 : 0), 0),
    [liveGamesList]
  );

  return {
    translate,
    hasExtendedAccess,
    numberFormatter,
    percentFormatter,
    timeFormatter,
    detailView,
    setDetailView,
    trendDays,
    setTrendDays,
    athDays,
    setAthDays,
    overviewLoading,
    overviewError,
    loadingLive,
    liveGamesList,
    visibleLiveGames,
    showAllLive,
    setShowAllLive,
    showAllAth,
    setShowAllAth,
    trendMaOn,
    setTrendMaOn,
    gameTrendMaOn,
    setGameTrendMaOn,
    trendMaWindowDays,
    setTrendMaWindowDays,
    gameTrendMaWindowDays,
    setGameTrendMaWindowDays,
    asiaTrendMaWindowDays,
    setAsiaTrendMaWindowDays,
    trendSummaryForView,
    trendUpdatedLabel,
    trendChartData: trendSeriesForView,
    monthlyComparisonData,
    monthlyComparisonYears,
    monthlyLoading,
    monthlyError,
    monthlyUpdatedLabel,
    athRows,
    rankingRows,
    topGrowthUseMa,
    topGrowthDisplay,
    topGrowthDays: TOP_GROWTH_DAYS,
    hourlyByHourRows,
    hourlyCoverage,
    hourlyUpdatedLabel,
    hourlyLoading,
    hourlyError,
    playersUpdatedText,
    totalLiveDisplayValue,
    todayPeakDisplayValue,
    todayPeakMetaText,
    yesterdayPeakDisplayValue,
    yesterdayPeakMetaText,
    lobbyAthDisplay,
    showYesterdayPeakCard: SHOW_YESTERDAY_PEAK_CARD,
    TREND_DAY_OPTIONS: trendDayOptions,
    MA_WINDOW_OPTIONS,
    ATH_DAY_OPTIONS: athDayOptions,
    INITIAL_VISIBLE_ATH,
    gameTrendOptions,
    gameTrendSlug,
    setGameTrendSlug,
    gameTrendDays,
    setGameTrendDays,
    gameTrendMaOn,
    selectedGameOption,
    gameTrendChartData,
    gameTrendSummary,
    asiaTrackerSlug,
    setAsiaTrackerSlug,
    asiaTrackerDays,
    setAsiaTrackerDays,
    asiaViewMode,
    setAsiaViewMode,
    asiaTrendMaOn,
    setAsiaTrendMaOn,
    selectedAsiaOption,
    asiaTrendOptions,
    asiaTrendChartDataForView,
    asiaTrendSummary,
    asiaTrackerChartData,
    asiaTrackerSummary,
    asiaLiveTotal,
    asiaLiveShare,
    asiaTableRows,
    stuckLiveGamesCount,
    formatDateTime,
  };
}
