// Accepts bounded public feedback and reports whether a delivery channel accepted it.

import { NextResponse } from "next/server";
import { checkIpRateLimit, rateLimitResponseHeaders } from "@/lib/authRateLimit";
import { deliverFeedback, normalizeFeedback } from "@/lib/feedbackService";
import { readBoundedJson } from "@/lib/requestBody";

export const runtime = "nodejs";

export async function POST(request) {
  try {
    const limit = await checkIpRateLimit({ request, scope: "feedback", limit: 8, windowSeconds: 60 });
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "För många förfrågningar, försök igen snart." },
        { status: 429, headers: rateLimitResponseHeaders(limit) }
      );
    }

    const input = await readBoundedJson(request);
    const feedback = normalizeFeedback(input);
    if (!feedback) return NextResponse.json({ error: "Ogiltigt meddelande." }, { status: 400 });

    const result = await deliverFeedback(feedback);
    if (result.failedChannels.length) {
      console.warn("[feedback] delivery failed", { channels: result.failedChannels });
    }
    if (!result.delivered) {
      return NextResponse.json(
        { error: "Kunde inte skicka feedback just nu." },
        { status: result.configured ? 502 : 503 }
      );
    }
    return NextResponse.json({ ok: true });
  } catch {
    console.error("[feedback] request failed");
    return NextResponse.json({ error: "Kunde inte skicka feedback just nu." }, { status: 500 });
  }
}
