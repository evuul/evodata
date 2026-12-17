// Updates or deletes the current authenticated user account.

import { saveAccountFields, deleteAccount } from "@/lib/accountPersistence";
import { NextResponse } from "next/server";
import {
  deleteKey,
  getSessionKey,
  removeUserFromIndex,
  verifyPassword,
} from "@/lib/authStore";
import {
  clearSessionCookie,
  getRequestSessionToken as getToken,
  resolveUserFromToken,
} from "@/lib/authSession";
import { normalizePortfolioProfile } from "@/lib/portfolioProfile";
import { findFounderAccess } from "@/lib/founderAccess";
import { isSubscriberActive } from "@/lib/subscriberAccess";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const revalidate = 0;

const json = (data, init = {}) =>
  NextResponse.json(data, {
    status: init.status ?? 200,
    headers: { "Cache-Control": "no-store", ...(init.headers || {}) },
  });

export async function PUT(request) {
  const token = getToken(request);
  const resolved = await resolveUserFromToken(token);
  if (!resolved) return json({ error: "Unauthorized" }, { status: 401 });

  let payload = null;
  try {
    payload = await request.json();
  } catch {
    payload = null;
  }

  const firstName = String(payload?.firstName || "").trim();
  const lastName = String(payload?.lastName || "").trim();
  if (!firstName || !lastName) {
    return json({ error: "Ogiltigt namn." }, { status: 400 });
  }
  if (firstName.length > 80 || lastName.length > 80) {
    return json({ error: "Namnet är för långt." }, { status: 400 });
  }

  const user = resolved.user;
  user.firstName = firstName;
  user.lastName = lastName;
  user.updatedAt = new Date().toISOString();
  if (!await saveAccountFields(resolved, ["firstName", "lastName"])) return json({ error: "Account changed. Retry." }, { status: 409 });

  const founderAccess = findFounderAccess(user.email);

  return json({
    ok: true,
    user: {
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      isSubscriber: isSubscriberActive(user),
      isAdmin: Boolean(user.isAdmin),
      isFounder: Boolean(founderAccess),
      founderSince: founderAccess?.recognizedAt ?? null,
      profile: normalizePortfolioProfile(user.profile ?? { shares: 0, avgCost: 0 }),
    },
  });
}

export async function DELETE(request) {
  const token = getToken(request);
  const resolved = await resolveUserFromToken(token);
  if (!resolved) return json({ error: "Unauthorized" }, { status: 401 });

  let payload = null;
  try {
    payload = await request.json();
  } catch {
    payload = null;
  }

  const currentPassword = String(payload?.currentPassword || "");
  const confirmation = String(payload?.confirmation || "").trim();
  const expectedConfirmation = String(resolved.user.email || "").toLowerCase();
  if (!currentPassword || !confirmation) {
    return json({ error: "Missing confirmation." }, { status: 400 });
  }
  if (confirmation.toLowerCase() !== expectedConfirmation) {
    return json({ error: "Fel bekräftelse." }, { status: 400 });
  }
  if (!verifyPassword(currentPassword, resolved.user.passwordHash)) {
    return json({ error: "Fel lösenord." }, { status: 400 });
  }

  const userEmail = String(resolved.user.email || "").toLowerCase();
  if (!await deleteAccount(resolved)) return json({ error: "Account changed. Retry." }, { status: 409 });
  await deleteKey(getSessionKey(token));
  await removeUserFromIndex(userEmail);

  return clearSessionCookie(json({ ok: true }));
}
