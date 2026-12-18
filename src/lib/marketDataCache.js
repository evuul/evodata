// Shares fresh quotes, coalesces concurrent requests and limits fallback data to a fixed lifetime.
import { getKvClient } from "./kvClient.js";

const MINUTE = 60_000;
const MIN_INTERVAL = 2 * MINUTE;
const RATE_LIMIT_INTERVAL = 10 * MINUTE;
const LOCAL_GRACE = 10 * MINUTE;
const SHARED_GRACE = 60 * MINUTE;

export function isRateLimited(error) {
  return error?.status === 429 || /too many requests|\b429\b/i.test(String(error?.message ?? error));
}

function failure(status, retryMs = 0) {
  const headers = { "Cache-Control": "no-store" };
  if (status === 429) headers["Retry-After"] = String(Math.ceil(retryMs / 1000));
  const error = status === 429 ? "Market data temporarily rate limited" : "Market data unavailable";
  return { error, status, headers };
}

async function readShared(kv, key) {
  try {
    const raw = await kv?.get(key);
    const entry = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (entry?.data && Number.isFinite(entry.exp) && Number.isFinite(entry.staleExp) && entry.staleExp >= entry.exp) return entry;
  } catch {
    // A cache outage must not prevent a provider request.
  }
  return null;
}

async function writeShared(kv, key, data, now, ttl) {
  if (!kv) return;
  const exp = now + ttl;
  try {
    await kv.set(key, { data, exp, staleExp: exp + SHARED_GRACE }, {
      ex: Math.ceil((ttl + SHARED_GRACE) / 1000),
    });
  } catch {
    // The local entry remains available.
  }
}

export function createMarketDataLoader({
  prefix, policy, load, compatible = () => true, getKv = getKvClient, now = Date.now,
}) {
  const local = new Map();
  const cooldown = new Map();
  const pending = new Map();

  function remember(key, data, maxExpiry = Infinity) {
    const exp = Math.min(now() + policy().inProcessTtlMs, maxExpiry);
    local.set(key, { data, exp, staleExp: exp + LOCAL_GRACE });
  }

  async function refresh(key, previous) {
    let kv;
    try {
      kv = await getKv();
    } catch {
      // Continue with process-local storage when KV is unavailable.
    }
    const shared = await readShared(kv, prefix + key);
    if (shared?.exp > now() && compatible(shared.data)) {
      remember(key, shared.data, shared.exp);
      return { data: shared.data };
    }

    const until = cooldown.get(key) ?? 0;
    const fallbackOnly = until > now();
    const stale = () => [previous, shared].find((entry) => entry?.staleExp > now());
    const cached = stale();
    if (fallbackOnly && cached) return { data: cached.data, stale: true };

    try {
      const { data, rateLimited } = await load(key, fallbackOnly);
      if (!fallbackOnly) cooldown.set(key, now() + (rateLimited ? RATE_LIMIT_INTERVAL : MIN_INTERVAL));
      if (!data) return failure(503);
      remember(key, data);
      await writeShared(kv, prefix + key, data, now(), policy().sharedTtlMs);
      return { data };
    } catch (error) {
      const limited = isRateLimited(error);
      if (!fallbackOnly) cooldown.set(key, now() + (limited ? RATE_LIMIT_INTERVAL : MIN_INTERVAL));
      const hit = stale();
      if (hit) return { data: hit.data, stale: true };
      if (fallbackOnly) return failure(429, Math.max(until - now(), MIN_INTERVAL));
      return limited ? failure(429, MIN_INTERVAL) : failure(502);
    }
  }

  return async function read(key) {
    if (pending.has(key)) return pending.get(key);
    const previous = local.get(key);
    if (previous?.exp > now() && compatible(previous.data)) return { data: previous.data };
    for (const [id, entry] of local) if (entry.staleExp <= now()) local.delete(id);
    for (const [id, until] of cooldown) if (until <= now()) cooldown.delete(id);
    const request = refresh(key, previous).finally(() => pending.delete(key));
    pending.set(key, request);
    return request;
  };
}
