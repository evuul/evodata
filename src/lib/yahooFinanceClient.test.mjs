// Verifies the shared Yahoo client exposes the stock and history methods.

import assert from "node:assert/strict";
import test from "node:test";
import yahooFinance, { withYahooThrottle } from "./yahooFinanceClient.js";

test("shares an initialized Yahoo client without making a network request", async () => {
  assert.equal(typeof yahooFinance.quote, "function");
  assert.equal(typeof yahooFinance.historical, "function");
  assert.equal(await withYahooThrottle(() => Promise.resolve("ready")), "ready");
});
