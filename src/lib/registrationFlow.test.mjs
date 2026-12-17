// Regression tests for account registration persistence flow.
import assert from "node:assert/strict";
import test from "node:test";
import { runRegistrationAfterCommit } from "./registrationFlow.js";

test("runRegistrationAfterCommit reports optional task failures without throwing", async () => {
  const result = await runRegistrationAfterCommit({
    email: "new@example.com",
    indexUser: async () => {
      throw new Error("index failed");
    },
    sendWelcome: async () => {},
  });

  assert.equal(result.indexed, false);
  assert.equal(result.welcomeSent, true);
  assert.equal(result.failures.length, 1);
  assert.equal(result.failures[0].index, 0);
});
