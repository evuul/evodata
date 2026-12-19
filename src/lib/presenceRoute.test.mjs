// Exercise the real presence endpoint with simulated session and KV responses.
import assert from "node:assert/strict";
import test from "node:test";
import { NextRequest } from "next/server.js";
import { POST } from "../app/api/presence/route.js";
import { PRIMARY_ADMIN_EMAIL } from "./adminAccess.js";

delete process.env.LOCAL_REDIS_URL;
process.env.KV_REST_API_URL = "https://kv.example.test";
process.env.KV_REST_API_TOKEN = "test";
process.env.ADMIN_EMAIL = "second@example.test";

const request = (query = "") => POST(new NextRequest("https://example.test/api/presence" + query, {
  method: "POST",
  headers: { origin: "https://example.test", cookie: "evodata_session=test" },
}));

test("the public response is empty and only the owner can read the total", async t => {
  const groups = [];
  const user = { email: process.env.ADMIN_EMAIL, emailVerifiedAt: "2025-01-01T00:00:00Z" };
  t.mock.method(globalThis, "fetch", async (url, init) => {
    const session = { email: user.email, expiresAt: new Date(Date.now() + 60000).toISOString() };
    if (String(url).includes("/get/")) return Response.json({ result: JSON.stringify(session) });
    const commands = JSON.parse(init.body);
    if (commands[0] === "GET") return Response.json({ result: JSON.stringify(user) });
    const script = Array.isArray(commands[0]) ? commands[0] : commands;
    groups.push(script.at(-1));
    return Response.json(Array.isArray(commands[0]) ? [{ result: [9, 14] }] : { result: [9, 14] });
  });
  const guest = await POST(new NextRequest("https://example.test/api/presence?authenticated=true", {
    method: "POST",
    headers: { origin: "https://example.test" },
  }));
  assert.deepEqual(groups, ["2"]);
  assert.equal(guest.status, 204);
  assert.equal(await guest.text(), "");
  const cookie = guest.cookies.get("evodata_presence");
  assert.ok(cookie.httpOnly && cookie.secure);
  assert.equal(cookie.path, "/api/presence");
  assert.equal(cookie.maxAge, 75);

  assert.equal((await request("?count=1")).status, 403);
  user.email = PRIMARY_ADMIN_EMAIL;
  const owner = await request("?count=1");
  assert.equal(owner.status, 200);
  assert.deepEqual(groups, ["2", "1"]);
  assert.equal(owner.headers.get("cache-control"), "private, no-store");
  assert.deepEqual(await owner.json(), { count: 23, authenticated: 9, guests: 14 });
  user.emailVerifiedAt = null;
  user.createdAt = "2026-05-01T12:00:00Z";
  assert.deepEqual(await (await request("?count=1")).json(), { count: 23, authenticated: 9, guests: 14 });
  user.createdAt = "2026-12-20T12:00:00Z";
  assert.equal((await request("?count=1")).status, 403);
});

test("session storage failures never disclose visitor data", async t => {
  t.mock.method(globalThis, "fetch", async () => { throw new Error("offline"); });
  const response = await request("?count=1");
  assert.equal(response.status, 503);
  assert.equal(await response.text(), "");
});
