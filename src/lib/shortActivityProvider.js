// Selects the volume feed independently of the short-interest calculations.
import yahooFinance, { withYahooThrottle } from "./yahooFinanceClient.js";
import { dailyVolumes } from "./shortActivity.js";
import { isRateLimited } from "./marketDataCache.js";

async function fetchYahooChartVolume(symbol, range = "1y") {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
    symbol
  )}?range=${range}&interval=1d`;
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`Yahoo chart request failed: ${response.status}`);
  }
  const data = await response.json();
  const result = data?.chart?.result?.[0];
  const timestamps = Array.isArray(result?.timestamp) ? result.timestamp : [];
  const volumes = Array.isArray(result?.indicators?.quote?.[0]?.volume)
    ? result.indicators.quote[0].volume
    : [];
  if (!timestamps.length || !volumes.length) {
    throw new Error("Yahoo chart returned no volume data");
  }
  const volumeByDate = new Map();
  for (let i = 0; i < timestamps.length; i++) {
    const ts = timestamps[i];
    const vol = volumes[i];
    const date = new Date(ts * 1000);
    if (!Number.isFinite(vol) || Number.isNaN(date.getTime())) continue;
    const key = date.toISOString().slice(0, 10);
    volumeByDate.set(key, Number(vol));
  }
  return volumeByDate;
}

async function fetchHistorical(symbol, days) {
  const period1 = new Date();
  period1.setDate(period1.getDate() - (days + 10));
  return withYahooThrottle(() => yahooFinance.historical(symbol, {
    period1, period2: new Date(), interval: "1d",
  }));
}

export async function loadVolumes(symbol, days, fallbackOnly, historical = fetchHistorical, chart = fetchYahooChartVolume) {
  let rateLimited = false;
  if (!fallbackOnly) {
    try {
      const volumeByDate = dailyVolumes(await historical(symbol, days));
      return { volumeByDate, source: "yahoo-finance2", rateLimited };
    } catch (error) {
      rateLimited = isRateLimited(error);
    }
  }
  return { volumeByDate: await chart(symbol), source: "yahoo-chart", rateLimited };
}
