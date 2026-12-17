// Connects to local Redis or the configured KV service.

import { createLocalRedisAdapter } from "./localRedisAdapter.js";

export const DEBUG = process.env.DEBUG_CS === "1";

let connection;

// Share the pending connection as well as the client across simultaneous cold reads.
export function getKv() {
  connection ??= connect().catch(error => {
    connection = undefined;
    throw error;
  });
  return connection;
}

async function connect() {
  const localRedisUrl = String(process.env.LOCAL_REDIS_URL || "").trim();
  if (localRedisUrl) {
    try {
      const redisMod = await import("redis");
      const client = redisMod.createClient({
        url: localRedisUrl,
        socket: { connectTimeout: 1500, reconnectStrategy: () => false },
      });
      // Connection errors are handled by connect(); an absent local service must allow REST fallback.
      client.on("error", () => {});
      await client.connect();
      if (DEBUG) console.log("[csStore] Using LOCAL_REDIS_URL adapter");
      return createLocalRedisAdapter(client);
    } catch {
      if (DEBUG) console.warn("[csStore] Local Redis unavailable; trying configured KV REST storage");
    }
  }
  if (process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN) {
    const mod = await import("@vercel/kv");
    return mod.kv;
  }
  return undefined;
}
