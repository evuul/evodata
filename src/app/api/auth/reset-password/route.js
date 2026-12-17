// Consumes reset tokens and invalidates every older user session.

import { readBoundedJson } from "@/lib/requestBody";
import { NextResponse } from "next/server";
import { resetPassword } from "@/lib/accountPersistence";
import { isTrustedSessionRequest } from "@/lib/authSession";
import { checkAuthRateLimit, rateLimitResponseHeaders } from "@/lib/authRateLimit";
import { validatePassword } from "@/lib/passwordPolicy";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const revalidate = 0;

const json = (data, init = {}) =>
  NextResponse.json(data, {
    status: init.status ?? 200,
    headers: { "Cache-Control": "no-store", ...(init.headers || {}) },
  });

export async function POST(request) {
  if (!isTrustedSessionRequest(request)) {
    return json({ error: "Forbidden" }, { status: 403 });
  }
  const payload = await readBoundedJson(request);

  const email = String(payload?.email || "").trim().toLowerCase();
  const token = String(payload?.token || "").trim();
  const newPassword = String(payload?.newPassword || "");

  if (!email || !token || !validatePassword(newPassword).valid) {
    return json({ error: "Invalid request." }, { status: 400 });
  }

  const rateLimit = await checkAuthRateLimit({ request, scope: "resetPassword", account: email });
  if (!rateLimit.allowed) {
    return json(
      { error: "Too many reset attempts. Try again later." },
      { status: 429, headers: rateLimitResponseHeaders(rateLimit) }
    );
  }

  const valid = await resetPassword(email, token, newPassword);
  if (!valid) {
    return json({ error: "Invalid or expired token." }, { status: 400 });
  }

  return json({ message: "Password has been reset." });
}
