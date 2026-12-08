// Stores support tickets and exposes their bounded indexes.

import { randomUUID } from "node:crypto";
import { getJson, setJson } from "@/lib/authStore";
import { persistNewSupportTicket } from "./supportTicketPersistence.js";

const normEmail = (email) => String(email || "").trim().toLowerCase();

export const getSupportTicketKey = (id) => `support:ticket:${id}`;
export const getSupportTicketsIndexKey = () => "support:tickets";
export const getSupportUserTicketsKey = (email) => `support:user:${normEmail(email)}:tickets`;

export const createSupportTicket = async ({
  email,
  firstName = "",
  lastName = "",
  subject,
  message,
  createdBy = "user",
  createdByEmail = "",
  createdByName = "",
}) => {
  const id = randomUUID();
  const now = new Date().toISOString();
  const safeCreatedBy = String(createdBy || "").toLowerCase() === "admin" ? "admin" : "user";
  const ticket = {
    id,
    email: normEmail(email),
    firstName: String(firstName || "").trim(),
    lastName: String(lastName || "").trim(),
    subject: String(subject || "").trim(),
    message: String(message || "").trim(),
    createdBy: safeCreatedBy,
    createdByEmail: normEmail(createdByEmail),
    createdByName: String(createdByName || "").trim(),
    status: "open", // open | answered | closed
    adminReply: null, // { message, repliedAt, repliedBy }
    createdAt: now,
    updatedAt: now,
  };

  await persistNewSupportTicket(ticket, {
    ticket: getSupportTicketKey(id),
    globalIndex: getSupportTicketsIndexKey(),
    userIndex: getSupportUserTicketsKey(ticket.email),
  });

  return ticket;
};

export const getSupportTicket = async (id) => {
  if (!id) return null;
  return await getJson(getSupportTicketKey(id), { cache: false });
};

export const updateSupportTicket = async (id, patch) => {
  const existing = await getSupportTicket(id);
  if (!existing) return null;
  const next = { ...existing, ...patch, updatedAt: new Date().toISOString() };
  await setJson(getSupportTicketKey(id), next);
  return next;
};

export const listSupportTicketsByIds = async (ids, limit = 50) => {
  const list = Array.isArray(ids) ? ids.slice(0, limit) : [];
  const tickets = await Promise.all(list.map((id) => getSupportTicket(id)));
  return tickets.filter(Boolean);
};
