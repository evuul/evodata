// Shares a throttled Yahoo client across stock and volume requests.

import YahooFinance from "yahoo-finance2";

const g = globalThis;
const MIN_YAHOO_GAP_MS = 1500;

if (!g.__yahooFinanceClient?.client) {
  const client = new YahooFinance({
    queue: { concurrency: 1 },
  });
  g.__yahooFinanceClient = {
    client,
    lastRequestAt: 0,
  };
}

export async function withYahooThrottle(fn) {
  const state = g.__yahooFinanceClient;
  const now = Date.now();
  const waitMs = Math.max(0, state.lastRequestAt + MIN_YAHOO_GAP_MS - now);
  if (waitMs) {
    await new Promise((resolve) => setTimeout(resolve, waitMs));
  }
  const result = await fn();
  state.lastRequestAt = Date.now();
  return result;
}

export default g.__yahooFinanceClient.client;
