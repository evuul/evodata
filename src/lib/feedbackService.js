// Validates feedback and prepares safe messages for configured delivery channels.

export const MAX_FEEDBACK_MESSAGE_LENGTH = 5000;

export function normalizeFeedback(input) {
  const message = typeof input?.message === "string" ? input.message.trim() : "";
  const category = typeof input?.category === "string" ? input.category.trim() : "";
  const email = typeof input?.email === "string" ? input.email.trim() : "";
  if (message.length < 5 || message.length > MAX_FEEDBACK_MESSAGE_LENGTH) return null;
  if (category.length > 40 || email.length > 120 || /[\r\n]/.test(category + email)) return null;
  if (email && !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email)) return null;
  return { category: category || "Förslag", message, email };
}

export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]);
}

export function buildFeedbackEmail(feedback) {
  const sender = feedback.email || "(ej angiven)";
  return {
    subject: `Feedback: ${feedback.category}`,
    text: `${feedback.message}\n\nFrån: ${sender}`,
    html: `<div style="font-family:system-ui,sans-serif;line-height:1.5"><h2>Ny feedback (${escapeHtml(feedback.category)})</h2><p style="white-space:pre-wrap">${escapeHtml(feedback.message)}</p><p><strong>Från:</strong> ${escapeHtml(sender)}</p></div>`,
  };
}

export async function deliverFeedback(feedback, { env = process.env, fetchImpl = fetch } = {}) {
  const channels = [];
  if (env.FEEDBACK_SLACK_WEBHOOK) {
    channels.push({
      name: "slack",
      url: env.FEEDBACK_SLACK_WEBHOOK,
      init: {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: `Ny feedback (${feedback.category})\n${feedback.message}${feedback.email ? `\nFrån: ${feedback.email}` : ""}` }),
      },
    });
  }
  if (env.RESEND_API_KEY && env.FEEDBACK_EMAIL_TO) {
    channels.push({
      name: "email",
      url: "https://api.resend.com/emails",
      init: {
        method: "POST",
        headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: env.FEEDBACK_EMAIL_FROM || "Evolution Tracker <noreply@evotracker.org>",
          to: [env.FEEDBACK_EMAIL_TO],
          ...buildFeedbackEmail(feedback),
        }),
      },
    });
  }
  if (!channels.length) return { delivered: false, configured: false, failedChannels: [] };

  const results = await Promise.all(channels.map(async ({ name, url, init }) => {
    try {
      const response = await fetchImpl(url, { ...init, signal: AbortSignal.timeout(10_000) });
      return { name, ok: response.ok };
    } catch {
      return { name, ok: false };
    }
  }));
  return {
    delivered: results.some((result) => result.ok),
    configured: true,
    failedChannels: results.filter((result) => !result.ok).map((result) => result.name),
  };
}
