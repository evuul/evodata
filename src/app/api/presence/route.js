// Accept anonymous heartbeats, but disclose the total only to the verified site owner.
import { NextResponse } from "next/server.js";
import { isTrustedSessionRequest, resolveRequestUser } from "../../../lib/authSession.js";
import { canViewPresence } from "../../../lib/adminAccess.js";
import { browserId, PRESENCE_SECONDS, recordPresence } from "../../../lib/presence.js";

const cookie = "evodata_presence";
const headers = { "Cache-Control": "private, no-store" };
const empty = (status) => new NextResponse(null, { status, headers });

export async function POST(request) {
  if (!isTrustedSessionRequest(request)) return empty(403);
  try {
    const wantsCount = request.nextUrl.searchParams.get("count") === "1";
    if (wantsCount && !canViewPresence((await resolveRequestUser(request))?.user)) return empty(403);

    const id = browserId(request.cookies.get(cookie)?.value);
    const count = await recordPresence(id);
    const response = wantsCount ? NextResponse.json({ count }, { headers }) : empty(204);
    response.cookies.set(cookie, id, {
      httpOnly: true,
      secure: request.nextUrl.protocol === "https:",
      sameSite: "strict",
      path: "/api/presence",
      maxAge: PRESENCE_SECONDS,
    });
    return response;
  } catch {
    return empty(503);
  }
}
