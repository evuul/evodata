// Authorizes lobby history requests and applies public or private HTTP cache rules.

import { resolveRequestUser } from "../../../../../lib/authSession.js";
import { hasExtendedDataAccess, normalizeHistoryDays } from "../../../../../lib/founderAccess.js";
import { getLobbyOverview } from "../../../../../lib/lobbyOverviewService.js";
import { logApiError, buildPublicErrorBody } from "../../../../../lib/apiErrors.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 60;

const RESPONSE_CACHE_CONTROL = "public, max-age=30, s-maxage=30, stale-while-revalidate=60";

export async function GET(req) {
  const start = Date.now();
  const { searchParams } = new URL(req.url);
  const extended = searchParams.get("access") === "extended";
  const headers = extended
    ? { "Cache-Control": "private, no-store", Vary: "Cookie, Authorization" }
    : { "Cache-Control": RESPONSE_CACHE_CONTROL };

  try {
    if (extended) {
      const resolved = await resolveRequestUser(req);
      if (!resolved || !hasExtendedDataAccess(resolved.user)) {
        return Response.json({ ok: false, error: "Extended data access required" }, { status: 403, headers });
      }
    }
    const days = normalizeHistoryDays(Number(searchParams.get("days")), { hasExtendedAccess: extended });
    const { data, etag, meta } = await getLobbyOverview(days);
    if (etag) headers.ETag = etag;
    if (etag && req.headers.get("if-none-match") === etag) {
      return new Response(null, { status: 304, headers });
    }
    const _meta = { ...meta, totalMs: Date.now() - start };
    return Response.json({ ...data, _meta }, { headers });
  } catch (error) {
    logApiError({ route: "casinoscores-lobby-overview", stage: "build-overview", error });
    return Response.json(
      buildPublicErrorBody({ message: "Kunde inte hämta lobbyöversikten just nu." }),
      { status: 500, headers: { ...headers, "Cache-Control": "no-store" } }
    );
  }
}
