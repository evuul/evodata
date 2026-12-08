// Checks client cache expiry, cleanup, and unavailable browser storage.

import assert from "node:assert/strict";
import test from "node:test";
import { PersistentCache } from "./persistentCache.js";

function memoryStorage() {
  const values = new Map();
  return {
    get length() { return values.size; },
    key(index) { return [...values.keys()][index] ?? null; },
    getItem(key) { return values.get(key) ?? null; },
    setItem(key, value) { values.set(key, value); },
    removeItem(key) { values.delete(key); },
  };
}

test("expires cached values and only cleans its own prefix", () => {
  const storage = memoryStorage();
  let now = 100;
  const cache = new PersistentCache("overview_", { storage: () => storage, now: () => now });
  cache.set("days_30", { players: 5 }, 50);
  storage.setItem("other_key", "keep");
  assert.deepEqual(cache.get("days_30"), { players: 5 });
  now = 151;
  assert.equal(cache.get("days_30"), null);
  storage.setItem("overview_broken", "invalid-json");
  cache.cleanup();
  assert.equal(storage.getItem("overview_broken"), null);
  assert.equal(storage.getItem("other_key"), "keep");
});

test("handles unavailable storage without throwing", () => {
  const cache = new PersistentCache("overview_", { storage: () => { throw new Error("denied"); } });
  assert.equal(cache.get("key"), null);
  assert.doesNotThrow(() => cache.set("key", 1, 100));
  assert.doesNotThrow(() => cache.cleanup());
});
