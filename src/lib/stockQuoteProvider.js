// Fetches daily quotes in provider priority order, skipping the primary feed during cooldown.
import yahooFinance, { withYahooThrottle } from "./yahooFinanceClient.js";
import { calculateQuoteChangeFromDailyHistory } from "./stockPriceChange.js";
import { normalizeYahooSessionQuote } from "./stockYahooSession.js";
import { isRateLimited } from "./marketDataCache.js";

function toPositiveNumber(value) {
  if (value == null || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

async function fetchStooqDaily(symbol) {
  const stooqSymbol = symbol.toLowerCase();
  const url = `https://stooq.com/q/d/l/?s=${encodeURIComponent(stooqSymbol)}&i=d`;
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`Stooq request failed: ${response.status}`);
  }
  const text = await response.text();
  const lines = text.trim().split(/\r?\n/);
  if (lines.length < 2) {
    throw new Error("Stooq returned no data");
  }
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const parts = lines[i].split(",");
    if (parts.length < 6) continue;
    const date = new Date(parts[0]);
    const open = Number(parts[1]);
    const close = Number(parts[4]);
    if (!date || Number.isNaN(date.getTime()) || !Number.isFinite(close)) continue;
    rows.push({ date, open: Number.isFinite(open) ? open : null, close });
  }
  if (!rows.length) {
    throw new Error("Stooq returned empty price series");
  }
  rows.sort((a, b) => a.date - b.date);
  return rows;
}

async function fetchYahooChartDaily(symbol) {
  const encodedSymbol = encodeURIComponent(symbol);
  const historyUrl = `https://query1.finance.yahoo.com/v8/finance/chart/${encodedSymbol}?range=1y&interval=1d`;
  const sessionUrl = `https://query1.finance.yahoo.com/v8/finance/chart/${encodedSymbol}?range=1d&interval=1d`;
  const [historyResponse, sessionResponse] = await Promise.all([
    fetch(historyUrl, { cache: "no-store" }),
    fetch(sessionUrl, { cache: "no-store" }),
  ]);
  if (!historyResponse.ok || !sessionResponse.ok) {
    const status = !sessionResponse.ok ? sessionResponse.status : historyResponse.status;
    throw new Error(`Yahoo chart request failed: ${status}`);
  }
  const [data, sessionData] = await Promise.all([
    historyResponse.json(),
    sessionResponse.json(),
  ]);
  const result = data?.chart?.result?.[0];
  const sessionQuote = normalizeYahooSessionQuote(sessionData);
  const timestamps = Array.isArray(result?.timestamp) ? result.timestamp : [];
  const closes = Array.isArray(result?.indicators?.quote?.[0]?.close)
    ? result.indicators.quote[0].close
    : [];
  const opens = Array.isArray(result?.indicators?.quote?.[0]?.open)
    ? result.indicators.quote[0].open
    : [];
  if (!timestamps.length || !closes.length) {
    throw new Error("Yahoo chart returned no data");
  }
  const rows = [];
  for (let i = 0; i < timestamps.length; i++) {
    const ts = timestamps[i];
    const close = closes[i];
    const date = new Date(ts * 1000);
    if (!Number.isFinite(close) || Number.isNaN(date.getTime())) continue;
    rows.push({ date, open: toPositiveNumber(opens[i]), close: Number(close) });
  }
  if (!rows.length) {
    throw new Error("Yahoo chart returned empty price series");
  }
  rows.sort((a, b) => a.date - b.date);
  const latest = rows[rows.length - 1];
  const currentPrice = sessionQuote.currentPrice ?? (
    Number.isFinite(result?.meta?.regularMarketPrice)
      ? Number(result.meta.regularMarketPrice)
      : latest?.close ?? null
  );
  const marketOpen = sessionQuote.marketOpen ?? toPositiveNumber(latest?.open);
  const historicalChange = calculateQuoteChangeFromDailyHistory({
    currentPrice,
    dailyRows: rows,
    quoteTime: sessionQuote.quoteTime ?? new Date(),
  });
  const previousClose = sessionQuote.previousClose ?? historicalChange.previousClose;
  return { rows, currentPrice, marketOpen, previousClose };
}

async function fetchPrimary(symbol, now) {
  const period1 = new Date(now.getFullYear(), 0, 1);
  const quote = await withYahooThrottle(() => yahooFinance.quote(symbol));
  if (!quote) {
    throw new Error(`No data found for symbol ${symbol}`);
  }
  const historicalRaw = await withYahooThrottle(() =>
    yahooFinance.historical(symbol, {
      period1,
      period2: now,
      interval: "1d",
    })
  );
  if (!Array.isArray(historicalRaw) || historicalRaw.length === 0) {
    throw new Error(`No historical data found for symbol ${symbol}`);
  }
  const rows = historicalRaw
    .map((row) => {
      const date = row?.date ? new Date(row.date) : null;
      const close = Number(row?.close ?? row?.adjClose);
      if (!date || Number.isNaN(date.getTime()) || !Number.isFinite(close)) return null;
      return { date, open: toPositiveNumber(row?.open), close };
    })
    .filter((row) => row && row.date >= period1 && row.date <= now)
    .sort((a, b) => a.date - b.date);
  return {
    rows,
    currentPrice: Number(quote.regularMarketPrice),
    marketOpen: toPositiveNumber(quote.regularMarketOpen),
    previousClose: toPositiveNumber(quote.regularMarketPreviousClose),
  };
}

async function fetchStooqQuote(symbol) {
  const rows = await fetchStooqDaily(symbol);
  return {
    rows,
    currentPrice: rows.at(-1)?.close ?? null,
    marketOpen: toPositiveNumber(rows.at(-1)?.open),
    previousClose: rows.at(-2)?.close ?? null,
    source: "stooq",
  };
}

const providers = { primary: fetchPrimary, stooq: fetchStooqQuote, chart: fetchYahooChartDaily };

export async function loadStockQuote(symbol, now, fallbackOnly, feeds = providers) {
  let rateLimited = false;
  if (!fallbackOnly) {
    try {
      return { quote: await feeds.primary(symbol, now), rateLimited };
    } catch (error) {
      rateLimited = isRateLimited(error);
    }
  }
  try {
    return { quote: await feeds.stooq(symbol), rateLimited };
  } catch {
    const quote = await feeds.chart(symbol);
    return { quote: { ...quote, source: "yahoo-chart" }, rateLimited };
  }
}
