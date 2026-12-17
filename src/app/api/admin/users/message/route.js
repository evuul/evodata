// Sends protected administrator messages to registered users.

import { NextResponse } from "next/server";
import { saveAccountFields, readAccount } from "@/lib/accountPersistence";
import { getRequestSessionToken as getToken, resolveUserFromToken } from "@/lib/authSession";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const revalidate = 0;

const json = (data, init = {}) =>
  NextResponse.json(data, {
    status: init.status ?? 200,
    headers: { "Cache-Control": "no-store", ...(init.headers || {}) },
  });

const normalizeMessages = (user) => {
  const list = Array.isArray(user?.privateMessages) ? user.privateMessages : [];
  return list.filter((item) => item && typeof item === "object");
};

export async function POST(request) {
  const token = getToken(request);
  const resolved = await resolveUserFromToken(token);
  if (!resolved) return json({ error: "Unauthorized" }, { status: 401 });

  const actorEmail = String(resolved.user?.email || resolved.email || "").trim().toLowerCase();
  if (!resolved.user.isAdmin) return json({ error: "Forbidden" }, { status: 403 });

  let payload = null;
  try {
    payload = await request.json();
  } catch {
    payload = null;
  }

  const toEmail = String(payload?.toEmail || "").trim().toLowerCase();
  const subject = String(payload?.subject || "").trim();
  const message = String(payload?.message || "").trim();
  if (!toEmail || !toEmail.includes("@")) {
    return json({ error: "Invalid recipient email." }, { status: 400 });
  }
  if (subject.length < 2 || subject.length > 120) {
    return json({ error: "Subject must be 2-120 characters." }, { status: 400 });
  }
  if (message.length < 3 || message.length > 2000) {
    return json({ error: "Message must be 3-2000 characters." }, { status: 400 });
  }

  const account = await readAccount(toEmail);
  const recipient = account?.user;
  if (!recipient?.email) {
    return json({ error: "Recipient not found." }, { status: 404 });
  }

  const now = new Date().toISOString();
  const senderName = [resolved.user?.firstName, resolved.user?.lastName]
    .filter(Boolean)
    .join(" ")
    .trim();

  const nextMessage = {
    id: `pm_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    subject,
    message,
    fromEmail: actorEmail,
    fromName: senderName || "Admin",
    createdAt: now,
    readAt: null,
  };

  const existing = normalizeMessages(recipient);
  recipient.privateMessages = [nextMessage, ...existing].slice(0, 50);
  recipient.updatedAt = now;
  if (!await saveAccountFields(account, ["privateMessages"])) return json({ error: "Account changed. Retry." }, { status: 409 });

  return json({
    ok: true,
    mode: "private-message",
    recipient: recipient.email,
    messageId: nextMessage.id,
    createdAt: nextMessage.createdAt,
  });
}
