"use client";

// Coordinates market data and the selected share repurchase view.

import { useTheme } from "@mui/material/styles";
import useMediaQuery from "@/lib/useMuiMediaQuery";
import { useTranslate } from "@/context/LocaleContext";
import { useStockPriceContext } from "@/context/StockPriceContext";
import { useFxRateContext } from "@/context/FxRateContext";
import { useState, useCallback, useMemo } from "react";
import { useBuybackData } from "./useBuybackData";
import { BUYBACKS_ACTIVE } from "./buybackSettings";
import oldBuybackDataDefault from "../app/data/oldBuybackData.json";
import buybackDataDefault from "../app/data/buybackData.json";
import useBuybackMandate from "./useBuybackMandate";
import { combineBuybackSnapshots } from "@/lib/buybackSnapshots";
import {
  totalSharesData,
  buybackDataForGraphDaily as buildDaily,
  buybackDataForGraphWeekly as buildWeekly,
  buybackDataForGraphMonthly as buildMonthly,
  buybackDataForGraphYearly as buildYearly,
  calculateShareholderReturns,
  buildNiceYAxisConfig,
  formatBuybackAxisTick,
} from "./buybacks/utils";
import { toLabel, fmtEuroMillions, fmtNum, fmtPercent, fmtCurrency, fmtThousands } from "./buybackDisplay";
import useBuybackCompliance from "./useBuybackCompliance";
import useBuybackOwnership from "./useBuybackOwnership";
import { Box, Stack, Typography, Chip } from "@mui/material";
import CurrencyExchangeIcon from "@mui/icons-material/CurrencyExchange";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import BuybackNavigation from "./BuybackNavigation";
import LiveStockBuyBackOverviewSection from "./LiveStockBuyBackOverviewSection";
import BuybackWeeklySummary from "./BuybackWeeklySummary";
import OwnershipView from "./buybacks/OwnershipView";
import TotalSharesView from "./buybacks/TotalSharesView";
import SharePoolView from "./buybacks/SharePoolView";
import FreeFloatView from "./buybacks/FreeFloatView";
import { FREE_FLOAT_SNAPSHOT_DATE, FREE_FLOAT_PREVIOUS_SNAPSHOT_DATE } from "@/lib/buybackFreeFloat";
import HistoryView from "./buybacks/HistoryView";
import ReturnsView from "./buybacks/ReturnsView";

const FORECAST_CAPITAL_UPDATE_DATE = '2026-05-18';

export default function LiveStockBuyBackInfo({ buybackCash = 0, dividendData }) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const translate = useTranslate();
  const { marketCap, loading: loadingPrice, stockPrice } = useStockPriceContext();
  const { rate: fxRate, meta: fxMeta, lastUpdated: fxUpdated } = useFxRateContext();

  const [subView, setSubView] = useState('overview');
  const [viewMode, setViewMode] = useState('weekly');
  const [showWeeklyEstimate, setShowWeeklyEstimate] = useState(false);

  const {
    data: buybackResponse,
    error: buybackError,
    loading: buybackLoading,
    refresh: refreshBuybacks,
  } = useBuybackData({ enabled: BUYBACKS_ACTIVE });
  const oldData = Array.isArray(buybackResponse?.old) ? buybackResponse.old : oldBuybackDataDefault;
  const curData = Array.isArray(buybackResponse?.current) ? buybackResponse.current : buybackDataDefault;
  const lastFetchedAt = buybackResponse?.updatedAt || null;
  const loading = buybackLoading && !buybackResponse;
  const error = buybackError ? buybackError.message : '';
  const fetchData = useCallback(() => refreshBuybacks().catch(() => {}), [refreshBuybacks]);

  const {
    currentMandateData, weekNow, weekPrev, weekDeltaShares, weekDeltaSharesPct,
    avgDaily, buybackBudgetSek, stats, totalSpent, remainingCash, est,
    cashUsagePercent, currentSharePrice, sharesAffordable, latestTotalSharesCount,
    weekNowPercentOfShares, weekPrevPercentOfShares, remainingCashSharePercent,
  } = useBuybackMandate({ curData, buybackCash, fxRate, stockPrice });

  const fxPairLabel = useMemo(() => {
    const base = fxMeta?.base;
    const quote = fxMeta?.quote;
    if (base && quote) return `${base}/${quote}`;
    return 'EUR/SEK';
  }, [fxMeta]);
  const fxRateDisplay = Number.isFinite(fxRate)
    ? fxRate.toLocaleString('sv-SE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : '–';
  const fxUpdatedLabel =
    fxUpdated instanceof Date && Number.isFinite(fxUpdated.getTime())
      ? fxUpdated.toLocaleTimeString('sv-SE', { hour: '2-digit', minute: '2-digit' })
      : null;

  const combinedBuybacks = useMemo(
    () => combineBuybackSnapshots(oldData, curData),
    [oldData, curData]
  );

  const historicalTotals = useMemo(() => {
    const positive = combinedBuybacks.filter((row) => Number(row?.Antal_aktier) > 0);
    if (!positive.length) return null;
    const shares = positive.reduce((sum, row) => sum + (Number(row?.Antal_aktier) || 0), 0);
    const value = positive.reduce((sum, row) => sum + (Number(row?.Transaktionsvärde) || 0), 0);
    if (!Number.isFinite(shares) || shares <= 0 || !Number.isFinite(value) || value <= 0) return null;
    return {
      shares,
      value,
      averagePrice: value / shares,
    };
  }, [combinedBuybacks]);
  const buybackSinceStartSummary = useMemo(() => {
    const positive = combinedBuybacks.filter((row) => Number(row?.Antal_aktier) > 0);
    if (!positive.length) return null;

    const totalSharesRepurchased = positive.reduce(
      (sum, row) => sum + (Number(row?.Antal_aktier) || 0),
      0
    );
    if (!Number.isFinite(totalSharesRepurchased) || totalSharesRepurchased <= 0) return null;

    const startDateRaw = positive[0]?.Datum;
    const startDate = startDateRaw ? new Date(startDateRaw) : null;
    const startYear = Number.isFinite(startDate?.getTime?.()) ? String(startDate.getFullYear()) : null;
    const startBase =
      totalSharesData.find((entry) => String(entry?.date) === startYear)?.totalShares ??
      totalSharesData[0]?.totalShares ??
      null;
    const repurchasedPct =
      Number.isFinite(startBase) && startBase > 0
        ? (totalSharesRepurchased / startBase) * 100
        : null;

    return {
      startDate: startDateRaw || null,
      totalSharesRepurchased,
      repurchasedPct,
    };
  }, [combinedBuybacks]);

  const historicalPnL = useMemo(() => {
    if (!historicalTotals) return null;
    const { shares, averagePrice, value } = historicalTotals;
    if (!Number.isFinite(currentSharePrice) || currentSharePrice <= 0) return null;
    const diffPerShare = currentSharePrice - averagePrice;
    const absolute = diffPerShare * shares;
    const percent = (diffPerShare / averagePrice) * 100;
    return { absolute, percent, shares, averagePrice, invested: value };
  }, [historicalTotals, currentSharePrice]);

  const chartData = useMemo(() => {
    let base = [];
    if (viewMode === 'daily') base = buildDaily(currentMandateData);
    else if (viewMode === 'weekly') base = buildWeekly(currentMandateData);
    else if (viewMode === 'monthly') base = buildMonthly(currentMandateData);
    else base = buildYearly(currentMandateData);
    return base
      .map((row) => ({ x: toLabel(row.Datum), sharesK: (row.Antal_aktier || 0) / 1_000 }))
      .filter((r) => Number.isFinite(r.sharesK));
  }, [viewMode, currentMandateData]);
  const {
    complianceLoading, complianceError, complianceSummary, weeklyBuybackEstimate,
    complianceSeriesWithForecast,
  } = useBuybackCompliance({ combinedBuybacks });

  const overviewXAxisInterval = useMemo(() => {
    const len = chartData.length;
    if (!len) return 0;
    const targetTicks = isMobile ? 6 : viewMode === 'daily' ? 14 : 18;
    return Math.max(Math.ceil(len / targetTicks) - 1, 0);
  }, [chartData.length, isMobile, viewMode]);
  const overviewXAxisTickFormatter = useMemo(() => {
    if (viewMode !== 'daily') return undefined;
    return (value) => {
      if (typeof value !== 'string') return value;
      if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return isMobile ? value.slice(5) : value.slice(2);
      return value;
    };
  }, [isMobile, viewMode]);

  // ---- Subview derived data ----
  const {
    treasuryShares, evolutionOwnershipData, cancelledShares, ownershipPercentageData,
    latestEvolutionShares, latestEvolutionSnapshotDate, latestOwnershipPercentage,
    shareholderOverview, totalBuybackShares, latestVerifiedBuyback,
    latestVerifiedBuybackDate,
  } = useBuybackOwnership({ combinedBuybacks, latestTotalSharesCount, currentMandateData });

  const returns = useMemo(() => calculateShareholderReturns(dividendData || {}, combinedBuybacks), [dividendData, combinedBuybacks]);
  const chartReturns = useMemo(
    () => returns.combinedData.map((d) => ({ year: d.year, dividends: d.dividends / 1_000_000, buybacks: d.buybacks / 1_000_000 })),
    [returns]
  );
  const directYieldPercentage = useMemo(() => (marketCap > 0 ? (returns.latestYearReturns / marketCap) * 100 : 0), [returns.latestYearReturns, marketCap]);

  const historyChartData = useMemo(() => {
    if (viewMode === 'daily') return buildDaily(combinedBuybacks);
    if (viewMode === 'weekly') return buildWeekly(combinedBuybacks);
    if (viewMode === 'monthly') return buildMonthly(combinedBuybacks);
    return buildYearly(combinedBuybacks);
  }, [combinedBuybacks, viewMode]);

  const [chartTypeHistory, setChartTypeHistory] = useState('line');
  const [chartTypeOwnership, setChartTypeOwnership] = useState('line');
  const [chartTypeTotalShares, setChartTypeTotalShares] = useState('line');
  const [sortConfig, setSortConfig] = useState({ key: 'Datum', direction: 'desc' });

  const getYDomain = (data, key) => {
    return buildNiceYAxisConfig(data, key, viewMode).domain;
  };
  const getYTickValues = (data, key, mode) => {
    return buildNiceYAxisConfig(data, key, mode).ticks;
  };
  const formatYAxisTick = formatBuybackAxisTick;
  const sortedHistoryData = useMemo(() => {
    const arr = Array.isArray(combinedBuybacks) ? [...combinedBuybacks] : [];
    const { key, direction } = sortConfig;
    arr.sort((a, b) => {
      const dir = direction === 'asc' ? 1 : -1;
      if (key === 'Datum') return dir * (new Date(a.Datum) - new Date(b.Datum));
      return dir * (Number(a[key] || 0) - Number(b[key] || 0));
    });
    return arr;
  }, [combinedBuybacks, sortConfig]);
  const onSort = (key) => setSortConfig((prev) => ({ key, direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc' }));

  const lastUpdatedLabel = useMemo(() => {
    if (!lastFetchedAt) return null;
    try {
      const d = new Date(lastFetchedAt);
      return d.toLocaleString('sv-SE', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
    } catch {
      return null;
    }
  }, [lastFetchedAt]);

  return (
    <Box
      sx={{
        background: 'linear-gradient(135deg, #0f172a, #1f2937)',
        borderRadius: 0,
        border: '1px solid rgba(148,163,184,0.18)',
        boxShadow: '0 20px 45px rgba(15, 23, 42, 0.45)',
        color: '#f8fafc',
        padding: { xs: 3, md: 4 },
        width: '100%',
      }}
    >
      <Stack direction={isMobile ? 'column' : 'row'} spacing={isMobile ? 2 : 3} alignItems="center" justifyContent="center">
        <Box sx={{ textAlign: 'center', width: '100%' }}>
          <Typography variant="overline" sx={{ letterSpacing: 1, color: 'rgba(148,163,184,0.65)' }}>
            {translate('Live Buybacks', 'Live Buybacks')}
          </Typography>
          <Typography variant={isMobile ? 'h5' : 'h4'} sx={{ fontWeight: 700 }}>
            {translate('Återköp – fart & takt', 'Buybacks – pace & run rate')}
          </Typography>
          <Typography sx={{ color: 'rgba(226,232,240,0.7)', mt: 1, maxWidth: 560, mx: 'auto' }}>
            {translate(
              'Nytt återköpsmandat på 2000 M€ och EST-fördelningen visas här. Jämför senaste veckans återköp, följ takten och se tidslinjen.',
              'The new 2000 M€ buyback mandate and the EST allocation are shown here. Compare the latest week, track pace, and view the timeline.'
            )}
          </Typography>
        </Box>
      </Stack>

      {(Number.isFinite(fxRate) || fxUpdatedLabel) && (
        <Stack
          direction="row"
          spacing={1.2}
          flexWrap="wrap"
          alignItems="center"
          justifyContent="center"
          sx={{ mt: 1 }}
        >
          {Number.isFinite(buybackCash) && buybackCash > 0 && (
            <Chip
              size="small"
              label={translate(`Nytt mandat: ${fmtEuroMillions(buybackCash)}`, `New mandate: ${fmtEuroMillions(buybackCash)}`)}
              sx={{
                backgroundColor: 'rgba(56,189,248,0.12)',
                color: '#bae6fd',
                borderRadius: '10px',
                border: '1px solid rgba(56,189,248,0.3)',
              }}
            />
          )}
          {Number.isFinite(fxRate) && (
            <Chip
              size="small"
              icon={<CurrencyExchangeIcon sx={{ color: '#c4b5fd !important' }} />}
              label={`${fxPairLabel} ${fxRateDisplay}`}
              sx={{
                backgroundColor: 'rgba(196,181,253,0.12)',
                color: '#ddd6fe',
                borderRadius: '10px',
                border: '1px solid rgba(196,181,253,0.35)',
              }}
            />
          )}
          {fxUpdatedLabel && (
            <Chip
              size="small"
              icon={<AccessTimeIcon sx={{ color: '#bfdbfe !important' }} />}
              label={translate(`FX uppd: ${fxUpdatedLabel}`, `FX updated: ${fxUpdatedLabel}`)}
              sx={{
                backgroundColor: 'rgba(96,165,250,0.12)',
                color: '#bfdbfe',
                borderRadius: '10px',
                border: '1px solid rgba(96,165,250,0.35)',
              }}
            />
          )}
        </Stack>
      )}

      {/* Subview menu row */}
      <BuybackNavigation
        isMobile={isMobile}
        subView={subView}
        setSubView={setSubView}
        translate={translate}
      />

      {subView === 'overview' && (
        <LiveStockBuyBackOverviewSection
          isMobile={isMobile}
          translate={translate}
          fxRate={fxRate}
          fxUpdatedLabel={fxUpdatedLabel}
          fxPairLabel={fxPairLabel}
          fxRateDisplay={fxRateDisplay}
          buybackBudgetSek={buybackBudgetSek}
          cashUsagePercent={cashUsagePercent}
          remainingCashSharePercent={remainingCashSharePercent}
          buybackCash={buybackCash}
          totalSpent={totalSpent}
          remainingCash={remainingCash}
          sharesAffordable={sharesAffordable}
          currentSharePrice={currentSharePrice}
          est={est}
          FORECAST_CAPITAL_UPDATE_DATE={FORECAST_CAPITAL_UPDATE_DATE}
          fmtNum={fmtNum}
          fmtPercent={fmtPercent}
          fmtCurrency={fmtCurrency}
          fmtEuroMillions={fmtEuroMillions}
          loading={loading}
          error={error}
          chartData={chartData}
          overviewXAxisInterval={overviewXAxisInterval}
          overviewXAxisTickFormatter={overviewXAxisTickFormatter}
          viewMode={viewMode}
          fmtThousands={fmtThousands}
          weekNow={weekNow}
          weekPrev={weekPrev}
          weekDeltaShares={weekDeltaShares}
          weekDeltaSharesPct={weekDeltaSharesPct}
          avgDaily={avgDaily}
          complianceSeries={complianceSeriesWithForecast}
          complianceSummary={complianceSummary}
          complianceLoading={complianceLoading}
          complianceError={complianceError}
        />
      )}

      {subView === 'overview' && (
        <BuybackWeeklySummary
          translate={translate}
          loading={loading}
          weekNow={weekNow}
          weekNowPercentOfShares={weekNowPercentOfShares}
          avgDaily={avgDaily}
          setShowWeeklyEstimate={setShowWeeklyEstimate}
          showWeeklyEstimate={showWeeklyEstimate}
          weeklyBuybackEstimate={weeklyBuybackEstimate}
          weekPrev={weekPrev}
          weekPrevPercentOfShares={weekPrevPercentOfShares}
          stats={stats}
        />

      )}

      {subView === 'ownership' && (
        <Box sx={{ mt: 2, mx: { xs: -3, sm: -3, md: 0 } }}>
          <OwnershipView
            isMobile={isMobile}
            evolutionOwnershipData={evolutionOwnershipData}
            ownershipPercentageData={ownershipPercentageData}
            latestEvolutionShares={latestEvolutionShares}
            latestOwnershipPercentage={latestOwnershipPercentage}
            chartTypeOwnership={chartTypeOwnership}
            onChangeChartTypeOwnership={(_e, v) => v && setChartTypeOwnership(v)}
            yDomain={getYDomain(evolutionOwnershipData, 'shares')}
            yTicks={getYTickValues(evolutionOwnershipData, 'shares', 'yearly')}
            formatYAxisTick={formatYAxisTick}
          />
        </Box>
      )}

      {subView === 'total' && (
        <Box sx={{ mt: 2, mx: { xs: -3, sm: -3, md: 0 } }}>
          <TotalSharesView
            isMobile={isMobile}
            totalSharesData={totalSharesData}
            latestTotalShares={totalSharesData.slice(-1)[0]?.totalShares || 0}
            latestEvolutionShares={latestEvolutionShares}
            buybackSinceStartSummary={buybackSinceStartSummary}
            cancelledShares={cancelledShares}
            chartTypeTotalShares={chartTypeTotalShares}
            onChangeChartTypeTotalShares={(_e, v) => v && setChartTypeTotalShares(v)}
            yDomain={getYDomain(totalSharesData, 'totalShares')}
            yTicks={getYTickValues(totalSharesData, 'totalShares', 'yearly')}
          formatYAxisTick={formatYAxisTick}
          />
        </Box>
      )}

      {subView === 'pool' && (
        <Box sx={{ mt: 2, mx: { xs: -3, sm: -3, md: 0 } }}>
          <SharePoolView
            totalShares={latestTotalSharesCount}
            verifiedTreasuryShares={treasuryShares}
            latestWeekShares={weeklyBuybackEstimate?.estimatedShares || weekNow.totalShares}
            latestWeekTradingDays={weeklyBuybackEstimate?.tradingDays || weekNow.entries.length}
            latestWeekEnd={latestVerifiedBuybackDate || weekNow.periodEnd}
            displayWeekEnd={weeklyBuybackEstimate?.periodEnd || weekNow.periodEnd}
            isForecast={Boolean(weeklyBuybackEstimate)}
            reportedEarly={latestVerifiedBuyback?.reportedEarly === true}
            verifiedSharesThisWeek={latestVerifiedBuyback?.reportedEarly === true ? weekNow.totalShares : 0}
          />
        </Box>
      )}

      {subView === 'freeFloat' && (
        <Box sx={{ mt: 2, mx: { xs: -3, sm: -3, md: 0 } }}>
          <FreeFloatView
            shareholderOverview={shareholderOverview}
            snapshotDate={FREE_FLOAT_SNAPSHOT_DATE}
            treasurySnapshotDate={latestEvolutionSnapshotDate || undefined}
            previousSnapshotDate={FREE_FLOAT_PREVIOUS_SNAPSHOT_DATE}
            currentMandateShares={stats.sharesBought}
            totalBuybackShares={totalBuybackShares}
          />
        </Box>
      )}

      {subView === 'history' && (
        <Box sx={{ mt: 2, mx: { xs: -3, sm: -3, md: 0 } }}>
          <HistoryView
            isMobile={isMobile}
            viewMode={viewMode}
            onChangeViewMode={(_e, v) => v && setViewMode(v)}
            chartTypeHistory={chartTypeHistory}
            onChangeChartTypeHistory={(_e, v) => v && setChartTypeHistory(v)}
            historyChartData={historyChartData}
            yDomain={getYDomain(historyChartData, 'Antal_aktier')}
            yTicks={getYTickValues(historyChartData, 'Antal_aktier', viewMode)}
            formatYAxisTick={formatYAxisTick}
            sortedData={sortedHistoryData}
            sortConfig={sortConfig}
            onSort={onSort}
            historicalPnL={historicalPnL}
            currentSharePrice={currentSharePrice}
            historicalTotals={historicalTotals}
            cancelledShares={cancelledShares}
          />
        </Box>
      )}

      {subView === 'returns' && (
        <Box sx={{ mt: 2, mx: { xs: -3, sm: -3, md: 0 } }}>
          <ReturnsView
            isMobile={isMobile}
            chartData={chartReturns}
            totalReturns={returns.total}
            totalDividends={returns.totalDividends}
            totalBuybacks={returns.totalBuybacks}
            loadingPrice={loadingPrice}
            directYieldPercentage={directYieldPercentage}
            marketCap={marketCap}
            latestYear={returns.latestYear}
          />
        </Box>
      )}

      <Stack direction={isMobile ? 'column' : 'row'} spacing={{ xs: 1.5, md: 2 }} justifyContent="space-between" sx={{ mt: 2 }}>
        <Typography variant="caption" sx={{ color: 'rgba(148,163,184,0.6)' }}>
          {lastUpdatedLabel
            ? translate(`Senast uppdaterad ${lastUpdatedLabel}`, `Last updated ${lastUpdatedLabel}`)
            : '—'}
        </Typography>
        <Chip
          label={translate('Uppdatera', 'Refresh')}
          size="small"
          onClick={fetchData}
          sx={{ backgroundColor: 'rgba(148,163,184,0.12)', color: '#cbd5f5', borderRadius: '999px', alignSelf: isMobile ? 'flex-start' : 'center' }}
        />
      </Stack>
    </Box>
  );
}
