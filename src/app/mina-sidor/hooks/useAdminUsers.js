// Loads administrator user lists and manages private message drafts.

import { useCallback, useState } from "react";

export function useAdminUsers({ token, authFetchJson, translate }) {
  const [adminUsersLoading, setAdminUsersLoading] = useState(false);
  const [adminUsersError, setAdminUsersError] = useState("");
  const [adminUsersRows, setAdminUsersRows] = useState([]);
  const [adminUsersTotal, setAdminUsersTotal] = useState(0);
  const [adminPmDialogOpen, setAdminPmDialogOpen] = useState(false);
  const [adminPmRecipient, setAdminPmRecipient] = useState(null);
  const [adminPmToEmail, setAdminPmToEmail] = useState("");
  const [adminPmSubject, setAdminPmSubject] = useState("");
  const [adminPmMessage, setAdminPmMessage] = useState("");
  const [adminPmSending, setAdminPmSending] = useState(false);
  const [adminPmStatus, setAdminPmStatus] = useState("");

  const loadAdminUsers = useCallback(async () => {
    if (!token) return;
    try {
      setAdminUsersLoading(true);
      setAdminUsersError("");
      const payload = await authFetchJson("/api/admin/users", {
        method: "GET",
        cache: "no-store",
      });
      setAdminUsersRows(Array.isArray(payload?.users) ? payload.users : []);
      setAdminUsersTotal(Number(payload?.totalUsers) || 0);
    } catch {
      setAdminUsersRows([]);
      setAdminUsersTotal(0);
      setAdminUsersError(translate("Kunde inte läsa användare.", "Could not load users."));
    } finally {
      setAdminUsersLoading(false);
    }
  }, [authFetchJson, token, translate]);

  const applyAdminDonationTemplate = useCallback(() => {
    setAdminPmSubject(translate("Tack för din donation till EvoTracker", "Thank you for your donation to EvoTracker"));
    setAdminPmMessage(
      translate(
        "Hej!\n\nStort tack för din donation via Buy Me a Coffee. Ditt stöd hjälper mig att fortsätta förbättra EvoTracker med bättre data, nya funktioner och stabilare drift.\n\nOm du har idéer eller feedback får du gärna svara på detta meddelande.\n\nTack igen!\n\n/Alex",
        "Hi,\n\nThank you for your donation via Buy Me a Coffee. Your support helps me keep improving EvoTracker with better data, new features, and more reliable uptime.\n\nIf you have ideas or feedback, feel free to reply to this message.\n\nThanks again!\n\n/Alex"
      )
    );
  }, [translate]);

  const openAdminPmDialog = (row) => {
    const nextRecipient = row || null;
    const nextEmail = String(nextRecipient?.email || "").trim().toLowerCase();
    setAdminPmRecipient(nextRecipient);
    setAdminPmToEmail(nextEmail);
    applyAdminDonationTemplate();
    setAdminPmStatus("");
    setAdminPmDialogOpen(true);
  };

  const sendAdminPm = async () => {
    if (!token) return;
    const toEmail = String(adminPmToEmail || adminPmRecipient?.email || "").trim().toLowerCase();
    const subject = String(adminPmSubject || "").trim();
    const message = String(adminPmMessage || "").trim();
    if (!toEmail || !toEmail.includes("@")) {
      setAdminPmStatus(translate("Ange en giltig e-post.", "Enter a valid email."));
      return;
    }
    if (subject.length < 2 || message.length < 3) {
      setAdminPmStatus(translate("Skriv ämne och meddelande.", "Add subject and message."));
      return;
    }
    try {
      setAdminPmSending(true);
      setAdminPmStatus("");
      await authFetchJson("/api/admin/users/message", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          toEmail,
          subject,
          message,
        }),
      });
      setAdminPmStatus(
        translate(
          "Meddelande skickat.",
          "Message sent."
        )
      );
      await loadAdminUsers();
    } catch {
      setAdminPmStatus(translate("Kunde inte skicka meddelande.", "Could not send message."));
    } finally {
      setAdminPmSending(false);
    }
  };

  return {
    adminUsersLoading, adminUsersError, adminUsersRows, adminUsersTotal, loadAdminUsers,
    adminPmDialogOpen, setAdminPmDialogOpen,
    adminPmRecipient,
    adminPmToEmail, setAdminPmToEmail,
    adminPmSubject, setAdminPmSubject,
    adminPmMessage, setAdminPmMessage,
    adminPmSending,
    adminPmStatus,
    openAdminPmDialog, sendAdminPm, applyAdminDonationTemplate,
  };
}
