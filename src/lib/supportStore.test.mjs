// Checks ticket batching, missing records and cache bypass against the REST interface.

import test from "node:test";
import assert from "node:assert/strict";
import { listSupportTicketsByIds } from "./supportStore.js";
import { mgetJson } from "./authStore.js";

test("ticket lists use one fresh MGET per page and ignore missing or invalid records", async t => {
  process.env.KV_REST_API_URL = "https://kv.example";
  process.env.KV_REST_API_TOKEN = "test";
  const urls = [];
  t.mock.method(globalThis, "fetch", async url => {
    urls.push(url);
    return Response.json({ result: [JSON.stringify({ id: "one", version: urls.length }), null, "invalid"] });
  });
  assert.deepEqual(await listSupportTicketsByIds([]), []);
  await mgetJson(["support:ticket:one"]);
  const ids = ["one", "two", "three", "four"];
  assert.deepEqual(await listSupportTicketsByIds(ids, 3), [{ id: "one", version: 2 }]);
  assert.equal(urls.length, 2);
  assert.equal(decodeURIComponent(new URL(urls[1]).pathname), "/mget/support:ticket:one/support:ticket:two/support:ticket:three");
  assert.deepEqual(await mgetJson(["support:ticket:one"]), [{ id: "one", version: 1 }]);
  assert.equal(urls.length, 2);
  for (const limit of [50, 80]) {
    const before = urls.length;
    await listSupportTicketsByIds(Array.from({ length: 100 }, (_, i) => String(i)), limit);
    assert.equal(urls.length, before + 1);
    assert.equal(new URL(urls.at(-1)).pathname.split("/").length, limit + 2);
  }
});
