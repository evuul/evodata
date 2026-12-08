// Verifies ticket creation uses one atomic Redis write for the ticket and indexes.

import assert from "node:assert/strict";
import test from "node:test";
import { persistNewSupportTicket } from "./supportTicketPersistence.js";

const keys = {
  ticket: "support:ticket:test-id",
  globalIndex: "support:tickets",
  userIndex: "support:user:reader@example.com:tickets",
};
const ticket = { id: "test-id", email: "reader@example.com", message: "Hello" };

test("writes a ticket and both indexes with one atomic command", async () => {
  const calls = [];
  await persistNewSupportTicket(ticket, keys, async (...args) => {
    calls.push(args);
    return { result: 1 };
  });
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], "/");
  const [operation, script, keyCount, ...args] = JSON.parse(calls[0][1].body);
  assert.equal(operation, "EVAL");
  assert.equal(keyCount, "3");
  assert.match(script, /redis\.call\("SET", KEYS\[1\]/);
  assert.deepEqual(args.slice(0, 3), Object.values(keys));
  assert.equal(args[3], ticket.id);
  assert.deepEqual(JSON.parse(args[4]), ticket);
});

test("fails when Redis does not commit the ticket", async () => {
  await assert.rejects(
    persistNewSupportTicket(ticket, keys, async () => ({ result: 0 })),
    /Support ticket write failed/
  );
});
