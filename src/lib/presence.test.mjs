// Verify access, temporary browser identifiers and rolling counts against isolated Redis.
import assert from "node:assert/strict";
import test from "node:test";
import { createClient } from "redis";
import { canViewPresence, PRIMARY_ADMIN_EMAIL } from "./adminAccess.js";
import { buildSessionUser } from "./authSession.js";
import { createLocalRedisAdapter } from "./localRedisAdapter.js";
import { browserId, PRESENCE_SECONDS, recordPresence } from "./presence.js";

test("only the verified primary admin gets the presence capability", () => {
  const owner = { email: PRIMARY_ADMIN_EMAIL, emailVerifiedAt: "2026-01-01T00:00:00Z" };
  assert.equal(canViewPresence(owner), true);
  assert.equal(buildSessionUser(owner).canViewPresence, true);
  assert.equal(buildSessionUser(owner).presenceVerificationRequired, false);
  assert.equal(buildSessionUser({ email: PRIMARY_ADMIN_EMAIL }).presenceVerificationRequired, true);
  assert.equal(buildSessionUser({ email: "other@example.com" }).presenceVerificationRequired, false);
  assert.equal(canViewPresence(null), false);
  assert.equal(canViewPresence({ email: PRIMARY_ADMIN_EMAIL, isAdmin: true }), false);
  assert.equal(canViewPresence({ ...owner, email: "other@example.com", isAdmin: true, canViewPresence: true }), false);
});

test("presence reuses random browser IDs and ignores arbitrary cookie contents", async () => {
  const id = browserId();
  assert.equal(browserId(id), id);
  assert.notEqual(browserId(), id);
  assert.notEqual(browserId("fake"), "fake");
  await assert.rejects(recordPresence(id, false, null), /unavailable/);
});

const url = process.env.PRESENCE_TEST_REDIS_URL;
test("parallel tabs count once, stale visitors drop out and the last record expires", { skip: !url }, async (t) => {
  const client = createClient({ url });
  await client.connect();
  const keys = ["{presence}:authenticated", "{presence}:guests"];
  t.after(async () => {
    await client.del(keys);
    await client.quit();
  });
  const redis = createLocalRedisAdapter(client);
  const id = browserId();
  await client.del(keys);
  const guest = { count: 1, guests: 1, authenticated: 0 };
  const both = { count: 2, guests: 1, authenticated: 1 };
  const ping = signedIn => recordPresence(id, signedIn, redis);
  assert.deepEqual(await Promise.all([ping(false), ping(false)]), [guest, guest]);
  assert.deepEqual(await ping(true), { count: 1, guests: 0, authenticated: 1 });
  const second = browserId();
  assert.deepEqual(await recordPresence(second, false, redis), both);
  assert.deepEqual(await ping(false), { count: 2, guests: 2, authenticated: 0 });
  assert.deepEqual(await ping(true), both);
  await client.zAdd(keys[1], { score: 1, value: second });
  assert.deepEqual(await ping(false), guest);
  const ttl = await client.ttl(keys[1]);
  assert.ok(ttl > 0 && ttl <= PRESENCE_SECONDS);
});
