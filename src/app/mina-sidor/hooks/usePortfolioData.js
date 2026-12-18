// Loads portfolio data and derives holdings, dividend, buyback and live-player metrics.

import { isSubscriberActive } from "@/lib/subscriberAccess";
import { useState, useMemo, useEffect } from "react";
import { readStoredString } from "@/lib/clientStorage";
import dividendData from "@/app/data/dividendData.json";
import buybackDataStatic from "@/app/data/buybackData.json";
import amountOfShares from "@/app/data/amountOfShares.json";
import { computeTraderPnl } from "@/Components/MinaSidor/pnl";
import { dividendsFromLots, dividendsFromTransactions, resolveDividendMode, resolveDividendTotal } from "@/lib/portfolioDividends";
import {
    computeFullBuybackMandateSummary,
    computePersonalCurrentProgramSummary,
} from "@/lib/buybackOwnership";
import { buildLiveHeaderPlayerMetrics } from "@/lib/liveHeaderPlayers";
import { buildPortfolioSessionState } from "@/lib/portfolioSession";

const historicalDividends = Array.isArray(dividendData?.historicalDividends) ? dividendData.historicalDividends : [];

const NO_DIVIDEND_PROPOSAL = {
    date: "2026-03-18",
    announcementDate: "2026-03-18",
    dividendPerShare: 0,
    status: "no_dividend_proposed",
};

export function usePortfolioData({
    user,
    stockPrice,
    playersLive,
    playerGames,
    playersLastUpdated,
    fxRate,
    loadBuybacks = true,
}) {
    const [session] = useState(() => buildPortfolioSessionState(user));
    const [profile, setProfile] = useState(session.profile);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [profileIdentity, setProfileIdentity] = useState(session.identity);
    const isAdminUser = Boolean(user?.isAdmin);
    const isSubscriber = isSubscriberActive(user);
    const isFounder = Boolean(user?.isFounder);
    const founderSince = typeof user?.founderSince === "string" ? user.founderSince : null;
    const [founderPublic, setFounderPublic] = useState(session.founderPublic);
    const [lobbyAthEmailEnabled, setLobbyAthEmailEnabled] = useState(session.notifications.lobbyAthEmail);
    const [gameAthEmailEnabled, setGameAthEmailEnabled] = useState(session.notifications.gameAthEmail);
    const [dailyAvgEmailEnabled, setDailyAvgEmailEnabled] = useState(session.notifications.dailyAvgEmail);

    const readPreference = (key) => user?.email ? readStoredString(`${key}:${user.email}`) : "";
    const [dividendsReceived, setDividendsReceived] = useState(() => readPreference("evodata.holdings.dividends"));
    const [storedMode] = useState(() => readPreference("evodata.holdings.dividendMode"));
    const [chosenMode, setDividendInputMode] = useState(null);
    const dividendInputMode = chosenMode ?? resolveDividendMode(storedMode, dividendsReceived, profile.transactions);
    const [isTraderMode, setIsTraderMode] = useState(() => readPreference("evodata.ui.traderMode") === "1");
    const [buybackData, setBuybackData] = useState(
        Array.isArray(buybackDataStatic) ? buybackDataStatic : []
    );

    useEffect(() => {
        if (!loadBuybacks) return undefined;
        let cancelled = false;
        const fetchBuybacks = async () => {
            try {
                const res = await fetch("/api/buybacks/data", { cache: "no-store" });
                if (!res.ok) return;
                const json = await res.json();
                if (cancelled) return;
                const currentRows = Array.isArray(json?.current) ? json.current : [];
                setBuybackData(currentRows);
            } catch {
                // Keep static fallback data
            }
        };
        fetchBuybacks();
        return () => {
            cancelled = true;
        };
    }, [loadBuybacks]);

    // -- Calculations --

    const currentPrice = useMemo(() => {
        const live = stockPrice?.price?.regularMarketPrice;
        const liveRaw = Number(live?.raw ?? live);
        if (Number.isFinite(liveRaw) && liveRaw > 0) return liveRaw;
        return 0;
    }, [stockPrice]);

    const previousClose = useMemo(() => {
        const raw = stockPrice?.price?.regularMarketPreviousClose ?? stockPrice?.price?.previousClose;
        const value = Number(raw?.raw ?? raw);
        return Number.isFinite(value) && value > 0 ? value : null;
    }, [stockPrice]);

    const declaredUpcomingDividend = useMemo(() => {
        const planned = Array.isArray(dividendData?.plannedDividends)
            ? dividendData.plannedDividends
            : [];
        if (!planned.length) return null;

        const today = new Date();
        const todayMs = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate(), 23, 59, 59, 999);

        const toDayEndMs = (value) => {
            if (!value) return null;
            const d = new Date(value);
            if (Number.isNaN(d.getTime())) return null;
            return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 23, 59, 59, 999);
        };

        const activeDeclared = planned
            .map((item) => {
                const dps = Number(item?.dividendPerShare);
                if (!(Number.isFinite(dps) && dps > 0)) return null;
                const exMs = toDayEndMs(item?.exDate || item?.date);
                const payMs = toDayEndMs(item?.paymentDate || item?.payDate || item?.payoutDate);
                const anchorMs = exMs ?? payMs ?? Number.MAX_SAFE_INTEGER;
                const isActiveUntilPayment =
                    Number.isFinite(payMs) ? payMs >= todayMs : Number.isFinite(exMs) ? exMs >= todayMs : false;
                return {
                    ...item,
                    dividendPerShare: dps,
                    __anchorMs: anchorMs,
                    __isActiveUntilPayment: isActiveUntilPayment,
                };
            })
            .filter((item) => item && item.__isActiveUntilPayment)
            .sort((a, b) => (a.__anchorMs || 0) - (b.__anchorMs || 0));

        return activeDeclared[0] ?? null;
    }, []);
    const upcomingDividend = useMemo(
        () => declaredUpcomingDividend ?? NO_DIVIDEND_PROPOSAL,
        [declaredUpcomingDividend]
    );

    const lastDividend = useMemo(() => {
        return [...historicalDividends]
            .filter((row) => row?.date)
            .sort((a, b) => new Date(a.date) - new Date(b.date))
            .slice(-1)[0] ?? null;
    }, []);

    const totalValue = profile.shares * currentPrice;
    const totalCost = profile.shares * profile.avgCost;
    const gain = totalValue - totalCost;
    const gainPercent = totalCost > 0 ? (gain / totalCost) * 100 : null;
    const upcomingDividendPerShare = upcomingDividend?.dividendPerShare ?? null;
    const referenceDividendPerShare =
        upcomingDividend?.dividendPerShare ?? lastDividend?.dividendPerShare ?? null;
    const expectedDividendCash =
        Number.isFinite(upcomingDividendPerShare) ? profile.shares * upcomingDividendPerShare : null;
    const dividendYield =
        currentPrice > 0 && Number.isFinite(referenceDividendPerShare)
            ? (referenceDividendPerShare / currentPrice) * 100
            : null;

    const todaysChangePercent = useMemo(() => {
        const direct = Number(
            stockPrice?.price?.regularMarketChangePercent?.raw ??
                stockPrice?.price?.regularMarketChangePercent ??
                stockPrice?.regularMarketChangePercent ??
                null
        );
        if (Number.isFinite(direct)) return direct;
        if (Number.isFinite(currentPrice) && currentPrice > 0 && Number.isFinite(previousClose) && previousClose > 0) {
            return ((currentPrice - previousClose) / previousClose) * 100;
        }
        return null;
    }, [currentPrice, previousClose, stockPrice]);

    const todaysChangePerShare = useMemo(() => {
        if (!Number.isFinite(currentPrice) || currentPrice <= 0) return null;
        if (!Number.isFinite(todaysChangePercent)) return null;
        const p = todaysChangePercent / 100;
        if (p <= -0.999999) return null;
        const prevClose = currentPrice / (1 + p);
        const change = currentPrice - prevClose;
        return Number.isFinite(change) ? change : null;
    }, [currentPrice, todaysChangePercent]);

    const todaysHoldingChangeSek = useMemo(() => {
        if (!(profile.shares > 0)) return null;
        if (!Number.isFinite(todaysChangePerShare)) return null;
        return profile.shares * todaysChangePerShare;
    }, [profile.shares, todaysChangePerShare]);

    const estimatedDividendsFromDate = useMemo(
        () => dividendsFromLots(profile, historicalDividends),
        [profile]
    );
    const transactions = profile?.transactions;
    const estimatedDividendsFromTransactionsMeta = useMemo(
        () => dividendsFromTransactions(transactions, historicalDividends),
        [transactions]
    );
    const estimatedDividendsFromTransactions = estimatedDividendsFromTransactionsMeta?.total ?? null;
    const dividendsReceivedSafe = resolveDividendTotal({
        mode: dividendInputMode,
        manual: dividendsReceived,
        imported: profile?.importedDividendTotal,
        transactions: estimatedDividendsFromTransactions,
        purchases: estimatedDividendsFromDate,
    });

    const totalReturnWithDividends = totalValue + dividendsReceivedSafe - totalCost;
    const totalReturnPctWithDividends =
        totalCost > 0 ? (totalReturnWithDividends / totalCost) * 100 : null;

    const traderPnl = useMemo(() => {
        if (!isTraderMode) return null;
        return computeTraderPnl({
            transactions: profile?.transactions,
            currentPrice,
            dividendsReceived: dividendsReceivedSafe,
        });
    }, [currentPrice, dividendsReceivedSafe, isTraderMode, profile?.transactions]);

    const breakEvenWithDividends =
        profile.shares > 0 ? (totalCost - dividendsReceivedSafe) / profile.shares : null;
    const breakEvenPaidBack =
        breakEvenWithDividends != null && Number.isFinite(breakEvenWithDividends) && breakEvenWithDividends <= 0;
    const breakEvenDisplay =
        breakEvenWithDividends != null && Number.isFinite(breakEvenWithDividends)
            ? Math.max(breakEvenWithDividends, 0)
            : null;

    const buybackSummary = useMemo(() => {
        const personalSummary = computePersonalCurrentProgramSummary({
            profileShares: profile.shares,
            lots: profile.lots,
            acquisitionDate: profile.acquisitionDate,
            buybackData,
            sharesData: amountOfShares,
        });
        if (!personalSummary) return null;

        const dividendIncome =
            Number.isFinite(dividendsReceivedSafe) && dividendsReceivedSafe > 0
                ? dividendsReceivedSafe
                : 0;
        const dividendIncomePct = totalValue > 0 ? (dividendIncome / totalValue) * 100 : null;

        return {
            ...personalSummary,
            dividendIncome,
            dividendIncomePct,
            dividendCountedExDates: estimatedDividendsFromTransactionsMeta?.counted ?? null,
            dividendExDateFrom: estimatedDividendsFromTransactionsMeta?.firstIncludedExDate ?? null,
            dividendExDateTo: estimatedDividendsFromTransactionsMeta?.lastIncludedExDate ?? null,
            latestSharesDate: amountOfShares?.[amountOfShares.length - 1]?.date,
        };
    }, [
        buybackData,
        dividendsReceivedSafe,
        estimatedDividendsFromTransactionsMeta,
        profile.acquisitionDate,
        profile.lots,
        profile.shares,
        totalValue,
    ]);

    const buybackMandateSummary = useMemo(() => {
        return computeFullBuybackMandateSummary({
            profileShares: profile.shares,
            currentPriceSEK: currentPrice,
            fxRate,
            sharesData: amountOfShares,
            buybackData,
            personalActualSummary: buybackSummary,
            dividendsReceived: dividendsReceivedSafe,
            totalValue,
        });
    }, [buybackData, buybackSummary, currentPrice, dividendsReceivedSafe, fxRate, profile.shares, totalValue]);

    const greetingName = useMemo(() => {
        const first = String(user?.firstName || profileIdentity.firstName || "").trim();
        if (first) return first;
        const email = String(user?.email || profileIdentity.email || "").trim();
        if (!email) return "";
        if (email.toLowerCase() === "alexander.ek@live.se") return "Alexander";
        const localPart = email.split("@")[0] || "";
        const maybeFirst = localPart.split(/[._-]/)[0] || localPart;
        return maybeFirst ? maybeFirst.charAt(0).toUpperCase() + maybeFirst.slice(1) : "";
    }, [profileIdentity.email, profileIdentity.firstName, user?.email, user?.firstName]);

    const effectiveIsAdmin = isAdminUser;

    const livePlayerMetrics = useMemo(
        () => buildLiveHeaderPlayerMetrics({ playerGames, liveGames: playersLive }),
        [playerGames, playersLive]
    );
    const totalLivePlayers = livePlayerMetrics.totalPlayers;
    const livePlayersMeta = {
        updatedAt: playersLastUpdated ?? null,
        activeGamesCount: livePlayerMetrics.activeGamesCount,
        trackedGamesCount: livePlayerMetrics.trackedGamesCount,
        excludedGamesCount: livePlayerMetrics.stuckLiveGamesCount,
    };

    return {
        profile, setProfile,
        loading, setLoading,
        error, setError,
        profileIdentity, setProfileIdentity,
        isAdminUser,
        isSubscriber,
        isFounder,
        founderSince,
        founderPublic, setFounderPublic,
        effectiveIsAdmin,
        lobbyAthEmailEnabled, setLobbyAthEmailEnabled,
        gameAthEmailEnabled, setGameAthEmailEnabled,
        dailyAvgEmailEnabled, setDailyAvgEmailEnabled,

        dividendsReceived, setDividendsReceived,
        dividendInputMode, setDividendInputMode,
        isTraderMode, setIsTraderMode,
        buybackData,

        // Calculated
        currentPrice,
        upcomingDividend,
        lastDividend,
        totalValue,
        totalCost,
        gain,
        gainPercent,
        expectedDividendCash,
        dividendYield,
        todaysChangePercent,
        todaysChangePerShare,
        todaysHoldingChangeSek,
        estimatedDividendsFromDate,
        estimatedDividendsFromTransactions,
        estimatedDividendsFromTransactionsMeta,
        dividendsReceivedSafe,
        totalReturnWithDividends,
        totalReturnPctWithDividends,
        traderPnl,
        breakEvenDisplay,
        breakEvenPaidBack,
        buybackSummary,
        buybackMandateSummary,
        greetingName,
        totalLivePlayers,
        livePlayersMeta,
    };
}
