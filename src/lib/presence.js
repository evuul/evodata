// Keep a rolling count of visible browsers without storing account or page data.
import { randomUUID } from "node:crypto";
import { getKv } from "./csConnection.js";

export const PRESENCE_SECONDS = 75;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export function browserId(value) {
  return uuid.test(value) ? value : randomUUID();
}

// The shared hash tag keeps both sets on one Redis shard. A browser can change
// group on login or logout, so remove it from the other set in the same operation.
const heartbeat = `
local now = tonumber(redis.call("TIME")[1])
for _, key in ipairs(KEYS) do
  redis.call("ZREMRANGEBYSCORE", key, "-inf", now - tonumber(ARGV[2]))
end
local group = tonumber(ARGV[3])
redis.call("ZREM", KEYS[3 - group], ARGV[1])
redis.call("ZADD", KEYS[group], now, ARGV[1])
redis.call("EXPIRE", KEYS[group], ARGV[2])
return {redis.call("ZCARD", KEYS[1]), redis.call("ZCARD", KEYS[2])}
`;

export async function recordPresence(id, signedIn, redis = getKv()) {
  const client = await redis;
  if (!client) throw new Error("Presence unavailable");
  const [authenticated, guests] = await client.createScript(heartbeat).eval(
    ["{presence}:authenticated", "{presence}:guests"],
    [id, String(PRESENCE_SECONDS), signedIn ? "1" : "2"],
  );
  return { count: authenticated + guests, authenticated, guests };
}
