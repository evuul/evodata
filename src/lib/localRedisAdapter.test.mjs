// Checks that the local Redis adapter preserves command arguments and pipeline results.

import assert from "node:assert/strict";
import test from "node:test";
import { createLocalRedisAdapter } from "./localRedisAdapter.js";

test("maps expiring writes and scripts to the local client", async () => {
  const calls = [];
  const adapter = createLocalRedisAdapter({
    set: async (...args) => { calls.push(["set", ...args]); return "OK"; },
    eval: async (...args) => { calls.push(["eval", ...args]); return 3; },
  });
  assert.equal(await adapter.set("key", "value", { ex: 1.4 }), "OK");
  assert.equal(await adapter.createScript("return 3").eval(["key"], ["arg"]), 3);
  assert.deepEqual(calls, [
    ["set", "key", "value", { EX: 1 }],
    ["eval", "return 3", { keys: ["key"], arguments: ["arg"] }],
  ]);
});

test("queues pipeline commands in order", async () => {
  const calls = [];
  const multi = Object.fromEntries(["lRange", "hGetAll", "hIncrBy", "hSet", "del", "exec"].map((name) => [
    name, async (...args) => { calls.push([name, ...args]); return name === "exec" ? [1] : undefined; },
  ]));
  const adapter = createLocalRedisAdapter({ multi: () => multi });
  const pipeline = adapter.pipeline();
  pipeline.lrange("list", 0, 2).hset("hash", { a: 1 }).del("old");
  assert.deepEqual(await pipeline.exec(), [1]);
  assert.deepEqual(calls, [
    ["lRange", "list", 0, 2],
    ["hSet", "hash", { a: 1 }],
    ["del", "old"],
    ["exec"],
  ]);
});
