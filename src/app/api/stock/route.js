// Serves cached stock quotes, session changes, and year-to-date market metrics.

import { createMarketDataLoader } from "../../../lib/marketDataCache.js";
import { getStockholmMarketSessionPhase, isMarketSessionCacheCompatible } from "../../../lib/stockMarketSession.js";
import { applySessionBoundaryToPayload, buildStockQuote } from "../../../lib/stockQuote.js";
import { loadStockQuote } from "../../../lib/stockQuoteProvider.js";

export const revalidate = 60;
export const dynamic = "force-dynamic";

const OPEN_CACHE_TTL_MS = 60 * 1000; // 1 min under öppet
const CLOSED_CACHE_TTL_MS = 10 * 60 * 1000; // 10 min när stängt
const OPEN_SHARED_CACHE_TTL_MS = 2 * 60 * 1000; // delad cache (KV) 2 min under öppet
const CLOSED_SHARED_CACHE_TTL_MS = 15 * 60 * 1000; // delad cache (KV) 15 min när stängt

function getCachePolicy() {
  const open = getStockholmMarketSessionPhase() === "open";
  const sMaxAge = open ? 60 : 600;
  const swr = open ? 120 : 3600;
  return {
    cacheControl: `public, max-age=${sMaxAge}, s-maxage=${sMaxAge}, stale-while-revalidate=${swr}`,
    inProcessTtlMs: open ? OPEN_CACHE_TTL_MS : CLOSED_CACHE_TTL_MS,
    sharedTtlMs: open ? OPEN_SHARED_CACHE_TTL_MS : CLOSED_SHARED_CACHE_TTL_MS,
  };
}

function makeEtag(obj) {
  const s = JSON.stringify(obj);
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = (h * 31 + s.charCodeAt(i)) >>> 0;
  }
  return `W/"${h.toString(16)}"`;
}

function respondFromCache(hit, request) {
  const data = applySessionBoundaryToPayload(hit.data);
  const etag = makeEtag(data);
  const inm = request.headers.get("if-none-match");
  if (inm && inm === etag && !hit.stale) {
    return new Response(null, {
      status: 304,
      headers: {
        ETag: etag,
        "Cache-Control": getCachePolicy().cacheControl,
      },
    });
  }
  const headers = {
    ETag: etag,
    "Cache-Control": hit.stale ? "no-store" : getCachePolicy().cacheControl,
    ...(hit.stale ? { Warning: '110 - "Serving stale stock data"' } : null),
  };
  return Response.json(hit.stale ? { ...data, stale: true } : data, {
    status: 200,
    headers,
  });
}

const readStock = createMarketDataLoader({
  prefix: "stock:quote:v6:",
  policy: getCachePolicy,
  compatible: isMarketSessionCacheCompatible,
  async load(symbol, fallbackOnly) {
    const now = new Date();
    const { quote, rateLimited } = await loadStockQuote(symbol, now, fallbackOnly);
    return { data: buildStockQuote(quote, now), rateLimited };
  },
});

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const symbolRaw = searchParams.get("symbol") || "";
  const symbol = symbolRaw.trim().toUpperCase();

  if (!symbol) {
    return Response.json({ error: "Stock symbol required" }, { status: 400 });
  }

  const result = await readStock(symbol);
  if (result.error) {
    return Response.json({ error: result.error }, { status: result.status, headers: result.headers });
  }
  return respondFromCache(result, request);
}
