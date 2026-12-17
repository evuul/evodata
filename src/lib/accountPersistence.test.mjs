// Exercises the production Lua scripts with concurrent requests against an isolated local Redis namespace.

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { createClient } from "redis";
import {
  changePassword, createPasswordResetToken, deleteAccount, readAccount, registerAccount,
  resetPassword, saveAccountFields, startSession,
} from "./accountPersistence.js";
import {
  addUserToIndex, getUserIndexKey, hashPassword, removeUserFromIndex, verifyPassword,
} from "./authStore.js";
import {
  createSupportTicket, getSupportTicketsIndexKey, getSupportUserTicketsKey,
  listSupportTicketsByIds, updateSupportTicket,
} from "./supportStore.js";
import { resolveUserFromToken } from "./authSession.js";

const url = process.env.AUTH_TEST_REDIS_URL;

async function localStore(t) {
  assert.ok(["localhost", "127.0.0.1"].includes(new URL(url).hostname));
  const client = createClient({ url });
  await client.connect();
  const prefix = randomUUID() + ":";
  const keys = new Set();
  t.after(async () => {
    if (keys.size) await client.del([...keys]);
    await client.quit();
  });
  process.env.KV_REST_API_URL = "https://kv.example";
  process.env.KV_REST_API_TOKEN = "test";
  t.mock.method(globalThis, "fetch", async (input, init) => {
    const args = init.body ? JSON.parse(init.body) : new URL(input).pathname.slice(1).split("/").map(decodeURIComponent);
    const script = args[0] === "EVAL";
    const start = script ? 3 : 1;
    const count = script ? Number(args[2]) : 1;
    for (let i = start; i < start + count; i++) {
      args[i] = prefix + args[i];
      keys.add(args[i]);
    }
    return Response.json({ result: await client.sendCommand(args) });
  });
  return key => client.get(prefix + key);
}

test("registration, session rotation and recovery reject stale or duplicate writes", { skip: !url }, async t => {
  const get = await localStore(t);
  const email = "admin@example.com";
  process.env.ADMIN_EMAIL = email;
  const user = { email, passwordHash: hashPassword(randomUUID()), isAdmin: true, profile: { lots: [] } };
  const registrations = await Promise.all(Array.from({ length: 8 }, () => registerAccount(user)));
  assert.equal(registrations.filter(Boolean).length, 1);
  const { token } = registrations.find(Boolean);
  const stale = await resolveUserFromToken(token);
  assert.equal(stale.user.isAdmin, false);
  assert.throws(() => saveAccountFields(stale, ["emailVerifiedAt"]), /Unsupported/);
  const reset = await createPasswordResetToken(stale.user);
  const rotated = await changePassword(stale, randomUUID());
  assert.equal(await resolveUserFromToken(token), null);
  assert.equal(await startSession(stale), null);
  assert.equal(await deleteAccount(stale), false);
  stale.user.notifications = { enabled: true };
  assert.equal(await saveAccountFields(stale, ["notifications"]), false);
  assert.equal(await resetPassword(email, reset.token, randomUUID()), false);
  const current = await resolveUserFromToken(rotated.token);
  assert.equal(current.user.authVersion, 1);
  assert.equal(current.user.isAdmin, false);
  assert.equal(current.user.notifications, undefined);
  const link = await createPasswordResetToken(current.user);
  const password = randomUUID();
  assert.equal(await resetPassword(email, "bad", password), false);
  assert.equal(await resetPassword(email, link.token.split(".")[0] + "." + randomUUID(), password), false);
  assert.equal(await resetPassword("other@example.com", link.token, password), false);
  const results = await Promise.all([1, 2, 3].map(() => resetPassword(email, link.token, password)));
  assert.equal(results.filter(Boolean).length, 1);
  assert.equal(await resetPassword(email, link.token, password), false);
  assert.equal(await resolveUserFromToken(rotated.token), null);
  const verified = await readAccount(email);
  assert.equal(verified.user.authVersion, 2);
  assert.equal(verifyPassword(password, verified.user.passwordHash), true);
  const login = await startSession(verified);
  const resolved = await resolveUserFromToken(login.token);
  assert.equal(resolved.user.isAdmin, true);
  resolved.user.firstName = "Test";
  resolved.user.passwordHash = "ignored";
  assert.equal(await saveAccountFields(resolved, ["firstName"]), true);
  const saved = await readAccount(email);
  assert.equal(saved.user.firstName, "Test");
  assert.deepEqual(saved.user.profile.lots, []);
  assert.equal(saved.user.passwordHash, verified.user.passwordHash);
  const secondSession = await startSession(saved);
  assert.equal(await deleteAccount(saved), true);
  await registerAccount({ ...user, authVersion: saved.user.authVersion });
  assert.equal(await resolveUserFromToken(secondSession.token), null);
  assert.equal(await resolveUserFromToken(login.token), null);

  await Promise.all([email, email, "other@example.com"].map(addUserToIndex));
  assert.deepEqual(JSON.parse(await get(getUserIndexKey())).emails.sort(), [email, "other@example.com"]);
  await Promise.all([email, "other@example.com"].map(removeUserFromIndex));
  assert.deepEqual(JSON.parse(await get(getUserIndexKey())).emails, []);
});

test("storage errors never produce a session", async t => {
  process.env.KV_REST_API_URL = "https://kv.example";
  process.env.KV_REST_API_TOKEN = "test";
  t.mock.method(globalThis, "fetch", async () => Response.json({ error: "failed" }));
  await assert.rejects(registerAccount({ email: "test@example.com" }), /Account storage failed/);
});

test("a reply moves an older ticket into both limited lists", { skip: !url }, async t => {
  const get = await localStore(t);
  const email = "customer@example.com";
  const first = await createSupportTicket({ email, subject: "First", message: "A" });
  const second = await createSupportTicket({ email, subject: "Second", message: "B" });
  await updateSupportTicket(first.id, { status: "answered" });
  for (const key of [getSupportTicketsIndexKey(), getSupportUserTicketsKey(email)]) {
    const ids = JSON.parse(await get(key));
    assert.deepEqual(ids, [first.id, second.id]);
    const [ticket] = await listSupportTicketsByIds(ids, 1);
    assert.equal(ticket.status, "answered");
  }
});
