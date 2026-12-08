// Checks feedback validation, safe email rendering, and delivery outcomes.

import assert from "node:assert/strict";
import test from "node:test";
import { buildFeedbackEmail, deliverFeedback, normalizeFeedback } from "./feedbackService.js";

test("bounds feedback fields and rejects invalid addresses", () => {
  assert.deepEqual(normalizeFeedback({ message: "  Hello there  ", category: "", email: "" }), {
    message: "Hello there", category: "Förslag", email: "",
  });
  assert.equal(normalizeFeedback({ message: "hello", category: "x".repeat(41) }), null);
  assert.equal(normalizeFeedback({ message: "hello", email: "wrong" }), null);
  assert.equal(normalizeFeedback({ message: "x".repeat(5001) }), null);
  assert.equal(normalizeFeedback({ message: "hello", category: "Hello\nBcc: other@example.com" }), null);
});

test("escapes every user-controlled HTML field", () => {
  const email = buildFeedbackEmail({
    category: "<b>News</b>",
    message: '<img src=x onerror="alert(1)"> & text',
    email: "<script>alert(1)</script>",
  });
  assert.equal(email.html.includes("<img"), false);
  assert.equal(email.html.includes("<script"), false);
  assert.equal(email.html.includes("<b>News"), false);
  assert.match(email.html, /&lt;img/);
  assert.match(email.html, /&quot;alert/);
  assert.match(email.html, /&amp; text/);
});

test("reports provider rejection and accepts success from either channel", async () => {
  const feedback = normalizeFeedback({ message: "A useful message" });
  const env = {
    FEEDBACK_SLACK_WEBHOOK: "https://example.test/slack",
    RESEND_API_KEY: "test-key",
    FEEDBACK_EMAIL_TO: "team@example.test",
  };
  const requests = [];
  const result = await deliverFeedback(feedback, {
    env,
    fetchImpl: async (url, init) => {
      requests.push({ url, init });
      return { ok: url.includes("slack") };
    },
  });
  assert.deepEqual(result, { delivered: true, configured: true, failedChannels: ["email"] });
  assert.equal(requests.length, 2);
  assert.equal(JSON.stringify(requests).includes("203.0.113"), false);

  assert.deepEqual(await deliverFeedback(feedback, {
    env: { FEEDBACK_SLACK_WEBHOOK: env.FEEDBACK_SLACK_WEBHOOK },
    fetchImpl: async () => ({ ok: false }),
  }), { delivered: false, configured: true, failedChannels: ["slack"] });
  assert.deepEqual(await deliverFeedback(feedback, { env: {} }), {
    delivered: false, configured: false, failedChannels: [],
  });
});
