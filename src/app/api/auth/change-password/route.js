// Changes the current user's password through a validated session.

import { changePassword } from "@/lib/accountPersistence";
import { readBoundedJson } from "@/lib/requestBody";
import { NextResponse } from "next/server";
import {
  deleteKey,
  getSessionKey,
  verifyPassword,
} from "@/lib/authStore";
import {
  getRequestSessionToken as getToken,
  resolveUserFromToken,
  setSessionCookie,
} from "@/lib/authSession";
import { checkAuthRateLimit, rateLimitResponseHeaders } from "@/lib/authRateLimit";
import { validatePassword } from "@/lib/passwordPolicy";
import { logAuthError } from "@/lib/authDebug";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const revalidate = 0;

const json = (data, init = {}) =>
  NextResponse.json(data, {
    status: init.status ?? 200,
    headers: { "Cache-Control": "no-store", ...(init.headers || {}) },
  });

export async function POST(request) {
  let stage = "authenticate";
  try {
    const token = getToken(request);
    const resolved = await resolveUserFromToken(token);
    if (!resolved) return json({ error: "Unauthorized" }, { status: 401 });

    const rateLimit = await checkAuthRateLimit({
      request,
      scope: "changePassword",
      account: resolved.email,
    });
    if (!rateLimit.allowed) {
      return json(
        { error: "Too many password-change attempts. Try again later." },
        { status: 429, headers: rateLimitResponseHeaders(rateLimit) }
      );
    }

    const payload = await readBoundedJson(request);

    const currentPassword = String(payload?.currentPassword || "");
    const newPassword = String(payload?.newPassword || "");

    if (!currentPassword || !validatePassword(newPassword).valid) {
      return json({ error: "Invalid request." }, { status: 400 });
    }

    const user = resolved.user;
    if (!verifyPassword(currentPassword, user.passwordHash)) {
      return json({ error: "Current password is incorrect." }, { status: 400 });
    }
    if (verifyPassword(newPassword, user.passwordHash)) {
      return json({ error: "The new password must be different." }, { status: 400 });
    }

    stage = "update-password";
    const created = await changePassword(resolved, newPassword);
    if (!created) return json({ error: "Account changed. Retry." }, { status: 409 });
    const { token: nextToken, session } = created;
    await deleteKey(getSessionKey(token)).catch(() => {});
    return setSessionCookie(
      json({ ok: true, message: "Password updated.", accessExpiresAt: session.expiresAt }),
      nextToken,
      session.expiresAt
    );
  } catch (error) {
    logAuthError({ route: "change-password", stage, error });
    return json({ error: "Could not update password. Please try again." }, { status: 500 });
  }
}
