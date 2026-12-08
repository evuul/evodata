// Checks bounded JSON parsing for valid, malformed, and oversized requests.

import assert from "node:assert/strict";
import test from "node:test";
import { readBoundedJson } from "./requestBody.js";

test("parses a JSON request within the byte limit", async () => {
  const request = new Request("https://example.test/feedback", {
    method: "POST",
    body: JSON.stringify({ message: "Hello" }),
  });
  assert.deepEqual(await readBoundedJson(request, 100), { message: "Hello" });
});

test("rejects malformed or oversized JSON before accepting fields", async () => {
  const malformed = new Request("https://example.test/feedback", { method: "POST", body: "{" });
  assert.equal(await readBoundedJson(malformed, 100), null);

  const declared = new Request("https://example.test/feedback", {
    method: "POST", headers: { "content-length": "1000" }, body: "{}",
  });
  assert.equal(await readBoundedJson(declared, 100), null);

  const streamed = new Request("https://example.test/feedback", {
    method: "POST", body: "x".repeat(101),
  });
  assert.equal(await readBoundedJson(streamed, 100), null);
});
