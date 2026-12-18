// Converts provider quotes into the dashboard metrics for the current trading session.
import { totalSharesData } from "./registeredShares.js";
import { calculateQuoteChangePercent, resolveQuotePreviousClose } from "./stockPriceChange.js";
import { applyMarketSessionBoundary } from "./stockMarketSession.js";

export function applySessionBoundaryToPayload(payload, now = new Date()) {
  if (!payload || typeof payload !== "object") return payload;
  const boundary = applyMarketSessionBoundary({
    changePercent: payload?.price?.regularMarketChangePercent?.raw,
    marketOpen: payload?.price?.regularMarketOpen,
    previousClose: payload?.price?.regularMarketPreviousClose,
    generatedAt: payload?.generatedAt,
    now,
  });
  return {
    ...payload,
    price: {
      ...payload.price,
      regularMarketChangePercent: { raw: boundary.changePercent },
      regularMarketOpen: boundary.marketOpen,
    },
    marketSessionPhase: boundary.phase,
  };
}

export function buildStockQuote({ currentPrice, marketOpen, previousClose, rows, source }, now) {
  const period1 = new Date(now.getFullYear(), 0, 1);
  const historicalData = rows.filter((row) => row.date >= period1 && row.date <= now);
  previousClose = resolveQuotePreviousClose({ previousClose, dailyRows: historicalData, quoteTime: now });
  const changePercent = calculateQuoteChangePercent({ currentPrice, previousClose });
  if (!historicalData.length) {
    throw new Error("Could not find start of year price");
  }

  const startOfYearPrice = historicalData[0]?.close;
  const ytdChangePercent =
    Number.isFinite(currentPrice) && Number.isFinite(startOfYearPrice) && startOfYearPrice !== 0
      ? ((currentPrice - startOfYearPrice) / startOfYearPrice) * 100
      : null;

  let gains = 0;
  let losses = 0;
  for (let i = 1; i < historicalData.length; i++) {
    const previousClose = historicalData[i - 1]?.close;
    const currentClose = historicalData[i]?.close;
    if (!Number.isFinite(previousClose) || !Number.isFinite(currentClose)) continue;
    const delta = currentClose - previousClose;
    if (delta > 0) gains += 1;
    else if (delta < 0) losses += 1;
  }

  const totalSharesOutstanding = getLatestTotalShares();
  const marketCap =
    Number.isFinite(currentPrice) && Number.isFinite(totalSharesOutstanding)
      ? currentPrice * totalSharesOutstanding
      : null;

  return applySessionBoundaryToPayload({
    price: {
      regularMarketPrice: {
        raw: Number.isFinite(currentPrice) ? currentPrice : null,
      },
      regularMarketChangePercent: {
        raw: Number.isFinite(changePercent) ? changePercent : null,
      },
      regularMarketOpen: Number.isFinite(marketOpen) ? marketOpen : null,
      regularMarketPreviousClose: Number.isFinite(previousClose) ? previousClose : null,
    },
    marketCap,
    ytdChangePercent,
    daysWithGains: gains,
    daysWithLosses: losses,
    generatedAt: now.toISOString(),
    ...(source ? { source } : null),
  }, now);
}

function getLatestTotalShares() {
  if (!Array.isArray(totalSharesData) || !totalSharesData.length) return null;
  const latest = totalSharesData[totalSharesData.length - 1]?.totalShares;
  return Number.isFinite(latest) ? latest : null;
}
