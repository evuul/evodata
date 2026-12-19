// Keep a rolling count of visible browsers without storing account or page data.
import { randomUUID } from "node:crypto";
import { getKv } from "./csConnection.js";

export const PRESENCE_SECONDS = 75;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export function browserId(value) {
  return uuid.test(value) ? value : randomUUID();
}

// Prune and count atomically even when heartbeats hit different server instances.
const heartbeat = `
local now = tonumber(redis.call("TIME")[1])
redis.call("ZREMRANGEBYSCORE", KEYS[1], "-inf", now - tonumber(ARGV[2]))
redis.call("ZADD", KEYS[1], now, ARGV[1])
redis.call("EXPIRE", KEYS[1], ARGV[2])
return redis.call("ZCARD", KEYS[1])
`;

export async function recordPresence(id, redis = getKv()) {
  const client = await redis;
  if (!client) throw new Error("Presence unavailable");
  return client.createScript(heartbeat).eval(["presence:browsers:v1"], [id, String(PRESENCE_SECONDS)]);
}
