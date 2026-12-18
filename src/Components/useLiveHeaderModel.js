"use client";

// State, derived labels and refresh logic for the live header dashboard.

import { isSubscriberActive } from "@/lib/subscriberAccess";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useStockPriceContext } from "../context/StockPriceContext";
import { useFxRateContext } from "../context/FxRateContext";
import { usePlayersLive } from "../context/PlayersLiveContext";
import { useAuth } from "../context/AuthContext";
import { useLocale, useTranslate } from "@/context/LocaleContext";
import { useDonationNudge } from "./useDonationNudge";
import { useLiveHeaderNavigation } from "./useLiveHeaderNavigation";
import { useLiveHeaderRemoteData } from "./useLiveHeaderRemoteData";
import { useLiveHeaderShortInterest } from "./useLiveHeaderShortInterest";
import { COLORS as GAME_COLORS } from "@/config/games";
import { buildLiveHeaderPlayerMetrics, buildMaintenanceWarningParts } from "@/lib/liveHeaderPlayers";
import { getStockholmTodayYmd } from "@/lib/livePlayersControlPanel";
import { buildNextCalendarChip } from "@/lib/financialCalendar";
import { buildSupportUrl } from "@/lib/supportLinks";
import financialCalendarEvents from "@/app/data/financialCalendar";
import { formatLobbyAthLabel } from "@/lib/liveHeader";

export function useLiveHeaderModel() {
  const {
    stockPrice,
    marketCap,
    loading: loadingPrice,
    ytdChangePercent,
    daysWithGains,
    daysWithLosses,
    lastUpdated: stockLastUpdated,
  } = useStockPriceContext();
  const { rate: fxRate } = useFxRateContext();
  const {
    data: liveGames,
    loading: loadingPlayers,
    GAMES: playerGames,
    lastUpdated: playersLastUpdated,
    lobbyStats,
  } = usePlayersLive();
  const { isAuthenticated, user, token, logout } = useAuth();
  const isAdminView = Boolean(user?.isAdmin);
  const subscriberActive = isSubscriberActive(user);
  const accountBadge = useMemo(() => {
    if (isAdminView) {
      return { kind: "admin", label: "ADMIN", description: "Admin access" };
    }
    if (user?.isFounder) {
      return { kind: "founder", label: "FOUNDER", description: "Founder" };
    }
    if (subscriberActive) {
      return { kind: "premium", label: "PREMIUM", description: "Premium" };
    }
    return null;
  }, [isAdminView, user?.isFounder, subscriberActive]);
  const router = useRouter();
  const { locale, setLocale } = useLocale();
  const translate = useTranslate();

  const [cashView, setCashView] = useState("cash");
  const [userMenuAnchor, setUserMenuAnchor] = useState(null);
  const { shortPercent, loadingShort } = useLiveHeaderShortInterest();
  const { showDonationNudge, handleDismissDonationNudge } = useDonationNudge();
  const { activePanel, panelGroups, panelOptions, handlePanelChange } = useLiveHeaderNavigation({ translate });

  const fmtCap = useCallback(
    (value) => {
      if (!Number.isFinite(value)) return translate("Saknas", "N/A");
      const billions = value / 1_000_000_000;
      return `${billions.toLocaleString("sv-SE", {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      })} ${translate("mdkr", "bn SEK")}`;
    },
    [translate],
  );

  const timeFormatter = useMemo(() => new Intl.DateTimeFormat("sv-SE", { hour: "2-digit", minute: "2-digit" }), []);

  const formatTime = useCallback(
    (value) => {
      if (!value) return null;
      const date = new Date(value);
      if (!Number.isFinite(date.getTime())) return null;
      return timeFormatter.format(date);
    },
    [timeFormatter],
  );

  const fxRateNumber = useMemo(() => {
    const parsed = Number(fxRate);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  }, [fxRate]);
  const stockPriceValue = stockPrice?.price?.regularMarketPrice?.raw;
  const { buybackSummary } = useLiveHeaderRemoteData({ fxRateNumber, stockPriceValue });
  const lobbyAth = lobbyStats?.lobbyAth ?? null;

  const lobbyAthLabel = useMemo(() => formatLobbyAthLabel(lobbyAth, translate), [lobbyAth, translate]);

  const playerMetrics = useMemo(
    () =>
      buildLiveHeaderPlayerMetrics({
        playerGames,
        liveGames,
        gameColors: GAME_COLORS,
      }),
    [playerGames, liveGames],
  );
  const { rankedRows, top3, playersValue, zeroPlayerGames, stuckLiveGamesCount } = playerMetrics;

  const stockChangeValue = stockPrice?.price?.regularMarketChangePercent?.raw;
  const stockMarketSessionPhase = stockPrice?.marketSessionPhase ?? null;
  const marketIsOpen = stockMarketSessionPhase === "open";
  const priceDisplay = Number.isFinite(stockPriceValue)
    ? `${stockPriceValue.toLocaleString("sv-SE", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })} SEK`
    : translate("Saknas", "N/A");
  const percent = (value) => value.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + "%";
  const signedPercent = (value) => (value >= 0 ? "+" : "") + percent(value);
  const changeDisplay =
    stockMarketSessionPhase === "pre-open"
      ? translate("0,00% inför öppning", "0.00% before open")
      : Number.isFinite(stockChangeValue)
        ? signedPercent(stockChangeValue) + translate(" idag", " today")
        : translate("Saknar föregående stängningskurs", "Previous close unavailable");
  const changeColor = Number.isFinite(stockChangeValue)
    ? stockChangeValue > 0
      ? "var(--sea)"
      : stockChangeValue < 0
        ? "#ffb5af"
        : "var(--sub)"
    : "var(--sub)";

  const ytdLabel = Number.isFinite(ytdChangePercent) ? "YTD " + signedPercent(ytdChangePercent) : null;
  const gainsLossLabel =
    Number.isFinite(daysWithGains) && Number.isFinite(daysWithLosses)
      ? translate(`${daysWithGains} upp · ${daysWithLosses} ned`, `${daysWithGains} up · ${daysWithLosses} down`)
      : null;
  const donationNudgeText = useMemo(
    () =>
      translate(
        "Serverkostnaden ökar när fler hittar hit. Jag är student och varje kaffe täcker databas + drift.",
        "Traffic keeps growing and hosting costs climb. I build this as a student—each coffee keeps the DB and hosting alive.",
      ),
    [translate],
  );
  const donationNudgeClickLabel = useMemo(
    () => translate("Tryck på stötta-badgen →", "Tap the support badge →"),
    [translate],
  );

  const playersUpdatedLabel = playersLastUpdated ? formatTime(playersLastUpdated) : null;
  const hourlyComparisonMeta = useMemo(() => {
    if (!isAdminView) return null;
    const cmp = lobbyStats?.hourlyComparison;
    if (!cmp) return null;
    const baseline = cmp?.baselineAvg;
    const samples = cmp?.samples;
    const hour = String(cmp?.hour || "").trim();
    const currentLive = Number(cmp?.currentTotal);
    const delta =
      Number.isFinite(currentLive) && Number.isFinite(baseline) && baseline > 0
        ? ((currentLive - baseline) / baseline) * 100
        : Number(cmp?.deltaPct);
    if (
      !Number.isFinite(delta) ||
      !Number.isFinite(baseline) ||
      baseline <= 0 ||
      !Number.isFinite(samples) ||
      samples <= 0 ||
      !hour
    ) {
      return null;
    }
    const sign = delta > 0 ? "+" : "";
    const text = translate(
      `${hour}:00 · ${cmp.comparableGames} spel · ${cmp.requestedDays}d snitt: ${sign}${delta.toFixed(1)}% (bas ${Math.round(baseline).toLocaleString("sv-SE")})`,
      `${hour}:00 · ${cmp.comparableGames} games · ${cmp.requestedDays}d avg: ${sign}${delta.toFixed(1)}% (base ${Math.round(baseline).toLocaleString("sv-SE")})`,
    );
    const color = delta > 0 ? "#86efac" : delta < 0 ? "#fca5a5" : "rgba(148,163,184,0.72)";
    return { text, color };
  }, [isAdminView, lobbyStats?.hourlyComparison, translate]);
  const stockUpdatedLabel = stockLastUpdated ? formatTime(stockLastUpdated) : null;

  const shortLabel =
    translate("Blankning", "Short interest") +
    " " +
    (loadingShort ? "…" : Number.isFinite(shortPercent) ? percent(shortPercent) : "–");
  const marketStatus = !stockMarketSessionPhase
    ? null
    : marketIsOpen
      ? translate("Marknaden öppen", "Market open")
      : translate("Marknaden stängd", "Market closed");

  const maintenanceWarningLabel = useMemo(() => {
    const parts = buildMaintenanceWarningParts(zeroPlayerGames);
    if (!parts) return null;
    const { shown, moreCount } = parts;
    const suffix = moreCount > 0 ? ` +${moreCount}` : "";
    return translate(
      `Möjligt underhåll (0 spelare): ${shown}${suffix}`,
      `Possible maintenance (0 players): ${shown}${suffix}`,
    );
  }, [zeroPlayerGames, translate]);

  const today = getStockholmTodayYmd();
  const nextCalendarEventChip = useMemo(() => {
    const chip = buildNextCalendarChip(financialCalendarEvents, today);
    if (!chip) return null;
    return {
      label: translate(chip.labelSv, chip.labelEn),
      mobileLabel: translate(chip.mobileLabelSv, chip.mobileLabelEn),
      title: translate(chip.titleSv, chip.titleEn),
    };
  }, [translate, today]);

  const handleLogout = useCallback(() => {
    logout();
    router.replace("/");
  }, [logout, router]);

  const userNameLabel = useMemo(() => {
    const first = String(user?.firstName || "").trim();
    if (first) return first;
    const email = String(user?.email || "").trim();
    if (!email) return null;
    const localPart = email.split("@")[0] || "";
    const maybeFirst = localPart.split(/[._-]/)[0] || localPart;
    if (!maybeFirst) return null;
    return maybeFirst.charAt(0).toUpperCase() + maybeFirst.slice(1);
  }, [user?.email, user?.firstName]);
  useEffect(() => {
    if (!isAuthenticated || !token) return;
    let cancelled = false;
    const HEARTBEAT_INTERVAL_MS = 30 * 60 * 1000;
    const sendHeartbeat = async () => {
      if (cancelled || typeof window === "undefined") return;
      if (document.visibilityState !== "visible") return;
      try {
        await fetch("/api/admin/activity/heartbeat", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            path: window.location.pathname,
            panel: activePanel,
            locale,
          }),
        });
      } catch {
        // silent
      }
    };

    sendHeartbeat();
    const id = setInterval(sendHeartbeat, HEARTBEAT_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [activePanel, isAuthenticated, locale, token]);

  return {
    marketCap,
    loadingPrice,
    loadingPlayers,
    locale,
    setLocale,
    translate,
    cashView,
    setCashView,
    fmtCap,
    showDonationNudge,
    handleDismissDonationNudge,
    userMenuAnchor,
    setUserMenuAnchor,
    playersValue,
    priceDisplay,
    changeDisplay,
    changeColor,
    ytdLabel,
    gainsLossLabel,
    donationNudgeText,
    donationNudgeClickLabel,
    playersUpdatedLabel,
    hourlyComparisonMeta,
    stockUpdatedLabel,
    shortLabel,
    nextCalendarEventChip,
    today,
    lobbyAthLabel,
    marketStatus,
    maintenanceWarningLabel,
    activePanel,
    panelOptions,
    panelGroups,
    handlePanelChange,
    handleLogout,
    userNameLabel,
    accountBadge,
    rankedRows,
    top3,
    supportUrl: buildSupportUrl("header"),
    donationNudgeUrl: buildSupportUrl("header_nudge"),
    stuckLiveGamesCount,
    buybackSummary,
  };
}
