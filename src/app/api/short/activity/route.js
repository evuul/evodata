// Serves trading and short-interest history using the registered share count for each date.

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { loadShortHistory } from "@/lib/shortHistoryStore";
import { resolveCurrentShortContext } from "@/lib/shortActivitySummary";
import { buildShortActivity, normalizeShortHistory } from "@/lib/shortActivity";
import { loadVolumes } from "@/lib/shortActivityProvider";
import { createMarketDataLoader } from "@/lib/marketDataCache";

const CACHE_CONTROL = "public, s-maxage=300, stale-while-revalidate=900";

const DEFAULT_DAYS = 45;
const MAX_DAYS = 365;
const SYMBOL = "EVO.ST";

function clampDays(value) {
  const n = Number.parseInt(value, 10);
  if (!Number.isFinite(n)) return DEFAULT_DAYS;
  return Math.max(7, Math.min(MAX_DAYS, n));
}

const readActivity = createMarketDataLoader({
  prefix: "short:activity:v3:",
  policy: () => ({ inProcessTtlMs: 120_000, sharedTtlMs: 600_000 }),
  async load(days, fallbackOnly) {
    const shortHistory = normalizeShortHistory(await loadShortHistory());
    const { volumeByDate, source, rateLimited } = await loadVolumes(SYMBOL, days, fallbackOnly);
    if (!volumeByDate.size) return { data: null, rateLimited };
    const currentShortContext = await resolveCurrentShortContext(shortHistory);
    const data = buildShortActivity({ shortHistory, volumeByDate, days, currentShortContext, source, symbol: SYMBOL });
    return { data, rateLimited };
  },
});

export async function GET(request) {
  const days = clampDays(new URL(request.url).searchParams.get("days"));
  const result = await readActivity(days);
  if (result.error) {
    const error = result.status === 503 ? "Ingen handelsdata tillgänglig" : result.error;
    return NextResponse.json({ ok: false, error }, { status: result.status, headers: result.headers });
  }
  return NextResponse.json(result.stale ? { ...result.data, stale: true } : result.data, {
    headers: { "Cache-Control": result.stale ? "no-store" : CACHE_CONTROL },
  });
}
