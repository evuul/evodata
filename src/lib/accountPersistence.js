// Commits account changes against the exact Redis record read by the request.

import { randomUUID, createHash, timingSafeEqual } from "node:crypto";
import {
  getUserKey, getSessionKey, getPasswordResetKey, normalizeAuthVersion,
  getNextAuthVersion, hashPassword, invalidateReadCache,
} from "./authStore.js";
import { kvRestRequest } from "./kvClient.js";

const SESSION_SECONDS = 30 * 24 * 3600;
const RESET_SECONDS = 30 * 60;
const digest = value => createHash("sha256").update(value).digest("hex");

async function command(...args) {
  const response = await kvRestRequest("/", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(args),
  });
  if (response?.error || !Object.hasOwn(response ?? {}, "result")) throw new Error("Account storage failed");
  return response.result;
}

export async function readAccount(email) {
  const raw = await command("GET", getUserKey(email));
  if (raw === null) return null;
  const user = JSON.parse(raw);
  if (user?.email?.toLowerCase() !== email.toLowerCase()) throw new Error("Account identity mismatch");
  return { user, raw };
}

// Preserve JSON arrays and numeric precision by comparing the original bytes in Lua.
const UPDATE = `
if redis.call("GET", KEYS[1]) ~= ARGV[1] then return 0 end
if #KEYS == 2 and redis.call("GET", KEYS[2]) ~= ARGV[3] then return 0 end
if ARGV[2] == "" then
  redis.call("DEL", KEYS[1])
else
  redis.call("SET", KEYS[1], ARGV[2])
end
if #KEYS == 2 then redis.call("DEL", KEYS[2]) end
return 1`;

async function commit(account, next, reset) {
  const key = getUserKey(account.user.email);
  const keys = reset ? [key, reset.key] : [key];
  const result = await command("EVAL", UPDATE, String(keys.length), ...keys,
    account.raw, next ? JSON.stringify(next) : "", reset?.raw ?? "");
  invalidateReadCache(key);
  return result === 1;
}

const editable = new Set(["firstName", "lastName", "profile", "notifications", "founderPublic", "privateMessages"]);

export function saveAccountFields(account, fields) {
  const next = JSON.parse(account.raw);
  for (const field of fields) {
    if (!editable.has(field)) throw new Error("Unsupported account field");
    next[field] = account.user[field];
  }
  next.updatedAt = account.user.updatedAt;
  return commit(account, next);
}

export const deleteAccount = account => commit(account, null);

export function changePassword(account, password) {
  const user = JSON.parse(account.raw);
  const updated = { ...user, passwordHash: hashPassword(password),
    authVersion: getNextAuthVersion(user), updatedAt: new Date().toISOString() };
  return writeSession(updated, account.raw, true);
}

const START_SESSION = `
if ARGV[1] == "" then
  if not redis.call("SET", KEYS[1], ARGV[2], "NX") then return 0 end
elseif redis.call("GET", KEYS[1]) ~= ARGV[1] then
  return 0
elseif ARGV[2] ~= "" then
  redis.call("SET", KEYS[1], ARGV[2])
end
redis.call("SET", KEYS[2], ARGV[3], "EX", ARGV[4])
return 1`;

// Registration creates both records together. Login binds the session to the checked password.
export function registerAccount(user) {
  return writeSession({ ...user, accountId: randomUUID() }, "", true);
}

export function startSession(account) {
  if (!account?.raw) throw new Error("Missing account snapshot");
  return writeSession(account.user, account.raw, false);
}

async function writeSession(user, raw, writeAccount) {
  const token = randomUUID();
  const session = {
    email: user.email,
    accountId: user.accountId ?? null,
    authVersion: normalizeAuthVersion(user.authVersion),
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + SESSION_SECONDS * 1000).toISOString(),
  };
  const key = getUserKey(user.email);
  const result = await command("EVAL", START_SESSION, "2", key, getSessionKey(token),
    raw, writeAccount ? JSON.stringify(user) : "", JSON.stringify(session), String(SESSION_SECONDS));
  invalidateReadCache(key);
  return result === 1 ? { token, session } : null;
}

export async function createPasswordResetToken(user) {
  const id = randomUUID();
  const secret = randomUUID();
  const record = {
    email: user.email, tokenHash: digest(secret), passwordDigest: digest(user.passwordHash),
    expiresAt: Date.now() + RESET_SECONDS * 1000,
  };
  const result = await command("SET", getPasswordResetKey(id), JSON.stringify(record), "EX", String(RESET_SECONDS));
  if (result !== "OK") throw new Error("Could not save password reset");
  return { token: id + "." + secret };
}

export async function resetPassword(email, token, password) {
  if (!/^[a-f0-9-]{36}\.[a-f0-9-]{36}$/.test(token)) return false;
  const [id, secret] = token.split(".");
  const key = getPasswordResetKey(id);
  const raw = await command("GET", key);
  if (!raw) return false;
  const record = JSON.parse(raw);
  if (record.email !== email || !(record.expiresAt > Date.now()) ||
      !/^[a-f0-9]{64}$/.test(record.tokenHash) ||
      !timingSafeEqual(Buffer.from(record.tokenHash), Buffer.from(digest(secret)))) return false;
  const account = await readAccount(email);
  if (!account || record.passwordDigest !== digest(account.user.passwordHash)) return false;
  const now = new Date().toISOString();
  return commit(account, {
    ...account.user, passwordHash: hashPassword(password), authVersion: getNextAuthVersion(account.user),
    emailVerifiedAt: now, updatedAt: now,
  }, { key, raw });
}
