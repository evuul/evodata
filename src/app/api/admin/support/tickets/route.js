// Lists support tickets for authenticated administrators.

import { NextResponse } from "next/server";
import { getJson } from "@/lib/authStore";
import { getSupportTicketsIndexKey, listSupportTicketsByIds } from "@/lib/supportStore";
import { getRequestSessionToken as getToken, resolveUserFromToken } from "@/lib/authSession";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const revalidate = 0;

const json = (data, init = {}) =>
  NextResponse.json(data, {
    status: init.status ?? 200,
    headers: { "Cache-Control": "no-store" },
  });

export async function GET(request) {
  const token = getToken(request);
  const resolved = await resolveUserFromToken(token);
  if (!resolved) return json({ error: "Unauthorized" }, { status: 401 });
  if (!resolved.user.isAdmin) return json({ error: "Forbidden" }, { status: 403 });

  const ids = (await getJson(getSupportTicketsIndexKey(), { cache: false })) || [];
  const tickets = await listSupportTicketsByIds(ids, 80);

  const rows = tickets
    .sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")))
    .map((t) => ({
      id: t.id,
      subject: t.subject,
      status: t.status,
      createdAt: t.createdAt,
      updatedAt: t.updatedAt,
      email: t.email,
      firstName: t.firstName,
      lastName: t.lastName,
      hasReply: Boolean(t.adminReply?.message),
    }));

  return json({ ok: true, tickets: rows, total: rows.length });
}
