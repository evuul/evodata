// Provides shared JSON storage, password hashing and session version checks.

import crypto from "crypto";
import { kvRestRequest, resolveKvRestConfig } from "./kvClient.js";

const READ_CACHE_TTL_MS = (() => {
  const raw = Number(process.env.AUTHSTORE_READ_CACHE_TTL_MS);
  return Number.isFinite(raw) && raw > 0 ? raw : 15_000;
})();
const readCache = new Map();

export const resolveAuthStoreConfig = resolveKvRestConfig;

const upstashRequest = async (path, init = {}) => {
  return kvRestRequest(path, init, {
    errorCodePrefix: "AUTHSTORE_UPSTASH",
    missingCode: "AUTHSTORE_MISSING_UPSTASH_ENV",
    serviceName: "Upstash",
  });
};

const encodeValue = (value) => encodeURIComponent(value);

const cacheReadGet = (key) => {
  const hit = readCache.get(key);
  if (!hit) return undefined;
  if (hit.exp <= Date.now()) {
    readCache.delete(key);
    return undefined;
  }
  return hit.value;
};

const cacheReadSet = (key, value) => {
  readCache.set(key, {
    value,
    exp: Date.now() + READ_CACHE_TTL_MS,
  });
};

export const invalidateReadCache = (key) => {
  readCache.delete(key);
};

export const hashPassword = (password) => {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
};

export const verifyPassword = (password, hash) => {
  try {
    if (!hash || typeof hash !== "string") return false;
    const [salt, stored] = hash.split(":");
    if (!salt || !stored) return false;
    const derived = Buffer.from(crypto.scryptSync(password, salt, 64));
    const expected = Buffer.from(stored, "hex");
    return expected.length === derived.length && crypto.timingSafeEqual(expected, derived);
  } catch {
    return false;
  }
};

const DUMMY_PASSWORD_HASH = (() => {
  const salt = "00000000000000000000000000000000";
  return `${salt}:${crypto.scryptSync("invalid-auth-password", salt, 64).toString("hex")}`;
})();

export const verifyPasswordOrDummy = (password, passwordHash) =>
  verifyPassword(password, passwordHash || DUMMY_PASSWORD_HASH);

export const normalizeAuthVersion = (value) => {
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : 0;
};

export const getNextAuthVersion = (user) => normalizeAuthVersion(user?.authVersion) + 1;

export const sessionMatchesUserAuthVersion = (session, user) =>
  (session?.accountId ?? null) === (user?.accountId ?? null) &&
  normalizeAuthVersion(session?.authVersion) === normalizeAuthVersion(user?.authVersion);

export const getUserKey = (email) => `user:${email.toLowerCase()}`;
export const getSessionKey = (token) => `session:${token}`;
export const getPasswordResetKey = (tokenId) => `pwdreset:${tokenId}`;
export const getUserIndexKey = () => "admin:user:index";

export const getJson = async (key, options = {}) => {
  const useCache = options.cache !== false;
  if (useCache) {
    const cached = cacheReadGet(key);
    if (cached !== undefined) return cached;
  }
  const data = await upstashRequest(`/get/${encodeURIComponent(key)}`);
  if (!data?.result) {
    if (useCache) cacheReadSet(key, null);
    return null;
  }
  try {
    const parsed = typeof data.result === "string" ? JSON.parse(data.result) : data.result;
    if (useCache) cacheReadSet(key, parsed);
    return parsed;
  } catch {
    if (useCache) cacheReadSet(key, null);
    return null;
  }
};

export const mgetJson = async (keys = [], { cache = true } = {}) => {
  const list = Array.isArray(keys)
    ? keys.map((value) => String(value || "").trim()).filter(Boolean)
    : [];
  if (!list.length) return [];

  const results = new Array(list.length).fill(null);
  const missing = [];

  list.forEach((key, index) => {
    const cached = cache ? cacheReadGet(key) : undefined;
    if (cached !== undefined) {
      results[index] = cached;
      return;
    }
    missing.push({ key, index });
  });

  if (!missing.length) return results;

  const CHUNK_SIZE = 100;
  for (let i = 0; i < missing.length; i += CHUNK_SIZE) {
    const chunk = missing.slice(i, i + CHUNK_SIZE);
    const path = `/mget/${chunk.map((entry) => encodeURIComponent(entry.key)).join("/")}`;
    const data = await upstashRequest(path);
    const rawResults = Array.isArray(data?.result) ? data.result : [];

    chunk.forEach((entry, offset) => {
      const raw = rawResults[offset];
      if (!raw) {
        results[entry.index] = null;
        if (cache) cacheReadSet(entry.key, null);
        return;
      }
      try {
        const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
        results[entry.index] = parsed;
        if (cache) cacheReadSet(entry.key, parsed);
      } catch {
        results[entry.index] = null;
        if (cache) cacheReadSet(entry.key, null);
      }
    });
  }

  return results;
};

export const setJson = async (key, value, ttlSeconds) => {
  const payload = JSON.stringify(value);
  const ttlParam =
    Number.isFinite(ttlSeconds) && ttlSeconds > 0 ? `?EX=${ttlSeconds}` : "";
  await upstashRequest(`/set/${encodeURIComponent(key)}/${encodeValue(payload)}${ttlParam}`, {
    method: "POST",
  });
  cacheReadSet(key, value);
};

// Update the bounded directory without losing simultaneous registrations on other instances.
const UPDATE_USER_INDEX = `
local raw = redis.call("GET", KEYS[1])
local index = raw and cjson.decode(raw) or {}
local emails = {}
local found = false
for _, email in ipairs(index.emails or {}) do
  if email == ARGV[1] then found = true
  else emails[#emails + 1] = email end
end
local add = ARGV[2] == "add"
if found == add then return 0 end
if add then emails[#emails + 1] = ARGV[1] end
while #emails > 5000 do table.remove(emails, 1) end
local encoded = #emails == 0 and "[]" or cjson.encode(emails)
redis.call("SET", KEYS[1], '{"emails":' .. encoded .. ',"updatedAt":' .. cjson.encode(ARGV[3]) .. '}')
return 1`;

async function updateUserIndex(email, action) {
  const normalized = String(email || "").trim().toLowerCase();
  if (!normalized) return;
  const key = getUserIndexKey();
  const response = await upstashRequest("/", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(["EVAL", UPDATE_USER_INDEX, "1", key, normalized, action, new Date().toISOString()]),
  });
  if (![0, 1].includes(response?.result)) throw new Error("User directory update failed");
  invalidateReadCache(key);
}

export const addUserToIndex = email => updateUserIndex(email, "add");
export const removeUserFromIndex = email => updateUserIndex(email, "remove");

export const deleteKey = async (key) => {
  await upstashRequest(`/del/${encodeURIComponent(key)}`, {
    method: "POST",
  });
  invalidateReadCache(key);
};
