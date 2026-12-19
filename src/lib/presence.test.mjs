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
  assert.equal(canViewPresence(null), false);
  assert.equal(canViewPresence({ email: PRIMARY_ADMIN_EMAIL, isAdmin: true }), false);
  assert.equal(canViewPresence({ ...owner, email: "other@example.com", isAdmin: true, canViewPresence: true }), false);
});

test("presence reuses random browser IDs and ignores arbitrary cookie contents", async () => {
  const id = browserId();
  assert.equal(browserId(id), id);
  assert.notEqual(browserId(), id);
  assert.notEqual(browserId("fake"), "fake");
  await assert.rejects(recordPresence(id, null), /unavailable/);
});

const url = process.env.PRESENCE_TEST_REDIS_URL;
test("parallel tabs count once, stale visitors drop out and the last record expires", { skip: !url }, async (t) => {
  const client = createClient({ url });
  await client.connect();
  const key = "presence:browsers:v1";
  t.after(async () => {
    await client.del(key);
    await client.quit();
  });
  const redis = createLocalRedisAdapter(client);
  const id = browserId();
  await client.del(key);
  assert.deepEqual(await Promise.all([recordPresence(id, redis), recordPresence(id, redis)]), [1, 1]);
  const second = browserId();
  assert.equal(await recordPresence(second, redis), 2);
  await client.zAdd(key, { score: 1, value: second });
  assert.equal(await recordPresence(id, redis), 1);
  const ttl = await client.ttl(key);
  assert.ok(ttl > 0 && ttl <= PRESENCE_SECONDS);
});
