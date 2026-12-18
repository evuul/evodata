// Keeps the administrator support inbox and the selected ticket in sync.

import { useCallback, useState } from "react";
import { inboxResourceClient } from "@/lib/inboxResourceClient";

export function useAdminSupport({ token, authFetchJson, translate, identity }) {
  const [adminSupportLoading, setAdminSupportLoading] = useState(false);
  const [adminSupportError, setAdminSupportError] = useState("");
  const [adminSupportRows, setAdminSupportRows] = useState([]);
  const [adminSupportSelected, setAdminSupportSelected] = useState(null);
  const [adminSupportReply, setAdminSupportReply] = useState("");
  const [adminSupportDialogOpen, setAdminSupportDialogOpen] = useState(false);
  const [adminSupportReplyLoading, setAdminSupportReplyLoading] = useState(false);

  const loadAdminSupport = useCallback(async ({ force = false } = {}) => {
    if (!token || !identity) return;
    try {
      setAdminSupportLoading(true);
      setAdminSupportError("");
      const payload = await inboxResourceClient.loadSupport({
        identity,
        token,
        isAdmin: true,
        force,
      });
      setAdminSupportRows(Array.isArray(payload?.tickets) ? payload.tickets : []);
    } catch {
      setAdminSupportError(translate("Kunde inte ladda support.", "Could not load support."));
    } finally {
      setAdminSupportLoading(false);
    }
  }, [identity, token, translate]);

  const createDemoSupportTicket = async (mode) => {
    if (!token) return;
    try {
      setAdminSupportLoading(true);
      setAdminSupportError("");
      await authFetchJson("/api/admin/support/seed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode }),
      });
      inboxResourceClient.invalidateSupport({ identity, isAdmin: true });
      await loadAdminSupport({ force: true });
    } catch {
      setAdminSupportError(translate("Kunde inte skapa demo-ticket.", "Could not create demo ticket."));
    } finally {
      setAdminSupportLoading(false);
    }
  };

  const openAdminSupportTicket = async (id) => {
    if (!token || !id) return;
    try {
      setAdminSupportReply("");
      setAdminSupportSelected(null);
      setAdminSupportDialogOpen(true);
      setAdminSupportReplyLoading(true);
      const data = await authFetchJson(`/api/admin/support/tickets/${id}`, {
        cache: "no-store",
      });
      setAdminSupportSelected(data?.ticket || null);
      setAdminSupportReply(String(data?.ticket?.adminReply?.message || ""));
    } catch {
      setAdminSupportError(translate("Kunde inte ladda ticket.", "Could not load ticket."));
    } finally {
      setAdminSupportReplyLoading(false);
    }
  };

  const saveAdminSupportReply = async () => {
    if (!token || !adminSupportSelected?.id) return;
    const msg = String(adminSupportReply || "").trim();
    if (msg.length < 3) {
      setAdminSupportError(translate("Skriv ett svar.", "Write a reply."));
      return;
    }
    try {
      setAdminSupportReplyLoading(true);
      setAdminSupportError("");
      const data = await authFetchJson(`/api/admin/support/tickets/${adminSupportSelected.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reply", message: msg }),
      });
      setAdminSupportSelected(data?.ticket || null);
      inboxResourceClient.invalidateSupport({ identity, isAdmin: true });
      await loadAdminSupport({ force: true });
    } catch {
      setAdminSupportError(translate("Kunde inte spara svar.", "Could not save reply."));
    } finally {
      setAdminSupportReplyLoading(false);
    }
  };

  const closeAdminSupportTicket = async () => {
    if (!token || !adminSupportSelected?.id) return;
    try {
      setAdminSupportReplyLoading(true);
      setAdminSupportError("");
      const data = await authFetchJson(`/api/admin/support/tickets/${adminSupportSelected.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "close" }),
      });
      setAdminSupportSelected(data?.ticket || null);
      inboxResourceClient.invalidateSupport({ identity, isAdmin: true });
      await loadAdminSupport({ force: true });
    } catch {
      setAdminSupportError(translate("Kunde inte stänga ticket.", "Could not close ticket."));
    } finally {
      setAdminSupportReplyLoading(false);
    }
  };

  return {
    adminSupportLoading, adminSupportError, adminSupportRows, adminSupportSelected,
    adminSupportReply, setAdminSupportReply, adminSupportDialogOpen, setAdminSupportDialogOpen,
    adminSupportReplyLoading, loadAdminSupport, createDemoSupportTicket, openAdminSupportTicket,
    saveAdminSupportReply, closeAdminSupportTicket,
  };
}
