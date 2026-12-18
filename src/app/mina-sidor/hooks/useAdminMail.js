// Manages mail previews, campaigns and explicit administrator actions.

import { useState } from "react";

export function useAdminMail({ token, authFetchJson, translate }) {
  const [mailTestLoading, setMailTestLoading] = useState(false);
  const [lobbyAthTestLoading, setLobbyAthTestLoading] = useState(false);
  const [mailTestMessage, setMailTestMessage] = useState("");
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewTitle, setPreviewTitle] = useState("");
  const [previewHtml, setPreviewHtml] = useState("");
  const [hourlyCampaignLoading, setHourlyCampaignLoading] = useState(false);
  const [hourlyCampaignPreview, setHourlyCampaignPreview] = useState(null);

  const handleAdminMailTest = async (profileIdentity, email) => {
    if (!token) return;
    const toEmail = profileIdentity?.email || email;
    if (!toEmail) {
      setMailTestMessage(translate("E-postadress saknas.", "Email address missing."));
      return;
    }
    try {
      setMailTestLoading(true);
      setMailTestMessage("");
      const payload = await authFetchJson("/api/admin/mail-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          toEmail,
          subject: "EvoTracker admin mail test",
        }),
      });
      setMailTestMessage(
        translate(
          `Testmail skickat till ${payload?.toEmail || "din adress"}.`,
          `Test email sent to ${payload?.toEmail || "your address"}.`
        )
      );
    } catch {
      setMailTestMessage(translate("Kunde inte skicka testmail.", "Could not send test email."));
    } finally {
      setMailTestLoading(false);
    }
  };

  const handleAdminMailPreview = async (type) => {
    if (!token) return;
    try {
      setPreviewLoading(true);
      setMailTestMessage("");
      const payload = await authFetchJson(`/api/admin/mail-preview?type=${encodeURIComponent(type)}`, {
        method: "GET",
      });
      setPreviewTitle(payload?.subject || (type === "reset" ? "Reset preview" : "Welcome preview"));
      setPreviewHtml(payload?.html || "");
      setPreviewOpen(true);
    } catch {
      setMailTestMessage(translate("Kunde inte hämta preview.", "Could not load preview."));
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleAdminAthPreview = async () => {
    if (!token) return;
    try {
      setPreviewLoading(true);
      setMailTestMessage("");
      const payload = await authFetchJson("/api/admin/ath-preview", {
        method: "GET",
        cache: "no-store",
      });
      const liveEvents = Array.isArray(payload?.events) ? payload.events : [];
      const recipients = Array.isArray(payload?.recipients) ? payload.recipients : [];
      setMailTestMessage(
        translate(
          `ATH preview (live): ${liveEvents.length} event • ${recipients.length} mottagare.`,
          `ATH preview (live): ${liveEvents.length} event • ${recipients.length} recipients.`
        )
      );
      setPreviewTitle(payload?.subject || "ATH preview");
      setPreviewHtml(payload?.html || "");
      setPreviewOpen(true);
    } catch {
      setMailTestMessage(translate("Kunde inte hämta ATH-preview.", "Could not load ATH preview."));
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleAdminLobbyAthTest = async () => {
    if (!token) return;
    try {
      setLobbyAthTestLoading(true);
      setMailTestMessage("");
      const payload = await authFetchJson("/api/admin/lobby-ath-test", {
        method: "POST",
      });
      setMailTestMessage(
        translate(
          `Testmail för lobby-ATH skickat till ${payload?.toEmail || "din adminadress"}.`,
          `Lobby ATH test email sent to ${payload?.toEmail || "your admin address"}.`
        )
      );
    } catch (error) {
      const message = String(error?.message || "");
      if (message === "Mailer not configured") {
        setMailTestMessage(
          translate(
            "Mailtjänsten är inte konfigurerad. Lägg till RESEND_API_KEY i miljövariablerna.",
            "The mail service is not configured. Add RESEND_API_KEY to the environment variables."
          )
        );
      } else if (message === "Forbidden") {
        setMailTestMessage(
          translate(
            "Adminadressen matchar inte serverns ADMIN_EMAIL.",
            "The administrator address does not match the server's ADMIN_EMAIL."
          )
        );
      } else if (message === "Unauthorized") {
        setMailTestMessage(
          translate(
            "Din session har gått ut. Logga in igen och försök på nytt.",
            "Your session has expired. Sign in again and retry."
          )
        );
      } else {
        setMailTestMessage(
          translate(
            "Mailleverantören avvisade testutskicket. Kontrollera Resend-konfigurationen.",
            "The email provider rejected the test email. Check the Resend configuration."
          )
        );
      }
    } finally {
      setLobbyAthTestLoading(false);
    }
  };

  const handleAdminDailyAvgPreview = async () => {
    if (!token) return;
    try {
      setPreviewLoading(true);
      setMailTestMessage("");
      const payload = await authFetchJson("/api/admin/daily-avg-preview", {
        method: "GET",
        cache: "no-store",
      });
      setPreviewTitle(payload?.subject || "Daily AVG preview");
      setPreviewHtml(payload?.html || "");
      setPreviewOpen(true);
    } catch {
      setMailTestMessage(translate("Kunde inte hämta daily avg-preview.", "Could not load daily avg preview."));
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleHourlyCampaignPreview = async () => {
    if (!token) return;
    try {
      setHourlyCampaignLoading(true);
      setMailTestMessage("");
      const payload = await authFetchJson("/api/admin/campaigns/hourly-baseline", {
        method: "GET",
        cache: "no-store",
      });
      setHourlyCampaignPreview(payload);
      setPreviewTitle(payload?.subject || "Hourly Baseline launch email");
      setPreviewHtml(payload?.html || "");
      setPreviewOpen(true);
      setMailTestMessage(
        translate(
          `Hourly Baseline: ${Number(payload?.eligibleRecipients) || 0} berättigade mottagare, ${Number(payload?.remainingRecipients) || 0} återstår.`,
          `Hourly Baseline: ${Number(payload?.eligibleRecipients) || 0} eligible recipients, ${Number(payload?.remainingRecipients) || 0} remaining.`
        )
      );
    } catch {
      setHourlyCampaignPreview(null);
      setMailTestMessage(translate("Kunde inte hämta kampanj-preview.", "Could not load the campaign preview."));
    } finally {
      setHourlyCampaignLoading(false);
    }
  };

  const handleHourlyCampaignSend = async () => {
    const recipientCount = Number(hourlyCampaignPreview?.remainingRecipients) || 0;
    if (!token || recipientCount <= 0) return;
    const confirmed = typeof window === "undefined" || window.confirm(
      translate(
        `Skicka Hourly Baseline-mejlet till ${recipientCount} Premium- och Founder-medlemmar? Detta går inte att ångra.`,
        `Send the Hourly Baseline email to ${recipientCount} Premium and Founder members? This cannot be undone.`
      )
    );
    if (!confirmed) return;

    try {
      setHourlyCampaignLoading(true);
      setMailTestMessage("");
      const payload = await authFetchJson("/api/admin/campaigns/hourly-baseline", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ send: true }),
      });
      setHourlyCampaignPreview((current) => ({
        ...current,
        status: payload?.status || "completed",
        remainingRecipients: 0,
        completedAt: payload?.completedAt || null,
      }));
      setMailTestMessage(
        translate(
          `Hourly Baseline skickat till ${Number(payload?.sent) || 0} mottagare.`,
          `Hourly Baseline sent to ${Number(payload?.sent) || 0} recipients.`
        )
      );
    } catch (error) {
      setMailTestMessage(
        String(error?.message || "").includes("already completed")
          ? translate("Kampanjen har redan skickats.", "The campaign has already been sent.")
          : translate("Kunde inte slutföra kampanjen. Förhandsgranska igen och försök på nytt.", "Could not complete the campaign. Preview it again and retry.")
      );
    } finally {
      setHourlyCampaignLoading(false);
    }
  };

  const handleAdminAthSendNow = async () => {
    if (!token) return;
    try {
      setMailTestLoading(true);
      setMailTestMessage("");
      const payload = await authFetchJson("/api/admin/ath-send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dryRun: false }),
      });
      const sent = Number(payload?.result?.sent || 0);
      const events = Array.isArray(payload?.result?.events) ? payload.result.events : [];
      const attempted = Array.isArray(payload?.result?.recipients) ? payload.result.recipients.length : 0;
      const errors = Array.isArray(payload?.result?.errors) ? payload.result.errors : [];
      const failed = errors.length;
      if (sent > 0) {
        setMailTestMessage(
          translate(
            `ATH skickat: ${sent}/${attempted || sent} mottagare • ${events.length} event • fel: ${failed}.`,
            `ATH sent: ${sent}/${attempted || sent} recipients • ${events.length} events • failed: ${failed}.`
          )
        );
        if (failed > 0) {
          const firstError = String(errors[0]?.error || "").trim();
          if (firstError) {
            setMailTestMessage((prev) => `${prev} ${translate(`Första fel: ${firstError}`, `First error: ${firstError}`)}`);
          }
        }
      } else {
        const reason = payload?.result?.reason || "";
        setMailTestMessage(
          translate(
            `Inget skickades${reason ? `: ${reason}` : "."}`,
            `Nothing was sent${reason ? `: ${reason}` : "."}`
          )
        );
      }
    } catch {
      setMailTestMessage(translate("Kunde inte skicka ATH.", "Could not send ATH."));
    } finally {
      setMailTestLoading(false);
    }
  };

  const handleAdminDailyAvgSendNow = async () => {
    if (!token) return;
    try {
      setMailTestLoading(true);
      setMailTestMessage("");
      const payload = await authFetchJson("/api/admin/daily-avg-send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ force: true }),
      });
      const sent = Number(payload?.result?.sent || 0);
      const targetYmd = payload?.result?.targetYmd || "";
      if (sent > 0) {
        setMailTestMessage(
          translate(
            `Daily AVG utskickat till ${sent} mottagare${targetYmd ? ` (${targetYmd})` : ""}.`,
            `Daily AVG sent to ${sent} recipients${targetYmd ? ` (${targetYmd})` : ""}.`
          )
        );
      } else {
        const reason = payload?.result?.reason || "";
        setMailTestMessage(
          translate(
            `Inget skickades${reason ? `: ${reason}` : "."}`,
            `Nothing was sent${reason ? `: ${reason}` : "."}`
          )
        );
      }
    } catch {
      setMailTestMessage(translate("Kunde inte skicka daily AVG.", "Could not send daily AVG."));
    } finally {
      setMailTestLoading(false);
    }
  };

  return {
    mailTestLoading, lobbyAthTestLoading, mailTestMessage,
    hourlyCampaignLoading, hourlyCampaignPreview,
    previewLoading, previewOpen, setPreviewOpen, previewTitle, previewHtml,
    handleAdminMailTest,
    handleAdminMailPreview,
    handleAdminAthPreview,
    handleAdminLobbyAthTest,
    handleAdminAthSendNow,
    handleAdminDailyAvgPreview,
    handleAdminDailyAvgSendNow,
    handleHourlyCampaignPreview,
    handleHourlyCampaignSend
  };
}
