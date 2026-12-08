// Checks support ticket size limits and malformed input.

import assert from "node:assert/strict";
import test from "node:test";
import { normalizeSupportTicketInput } from "./supportTicketValidation.js";

test("accepts and trims bounded support tickets", () => {
  assert.deepEqual(normalizeSupportTicketInput({ subject: "  Help  ", message: "  Please help  " }), {
    subject: "Help", message: "Please help",
  });
});

test("rejects missing, non-string and oversized support ticket text", () => {
  for (const input of [
    null,
    { subject: {}, message: "Please help" },
    { subject: "Help", message: ["Please help"] },
    { subject: "x".repeat(121), message: "Please help" },
    { subject: "Help", message: "x".repeat(5001) },
  ]) assert.equal(normalizeSupportTicketInput(input), null);
});
