// Checks configured admin addresses and mailbox verification.

import assert from "node:assert/strict";
import test from "node:test";

import {
  PRIMARY_ADMIN_EMAIL,
  hasAdminAccess,
  getConfiguredAdminEmail,
  isConfiguredAdminEmail,
  isPrimaryAdminEmail,
} from "./adminAccess.js";

test("getConfiguredAdminEmail returns null when ADMIN_EMAIL is missing", () => {
  assert.equal(getConfiguredAdminEmail({}), null);
  assert.equal(getConfiguredAdminEmail({ ADMIN_EMAIL: "   " }), null);
});

test("the primary administrator remains recognized without environment configuration", () => {
  assert.equal(PRIMARY_ADMIN_EMAIL, "alexander.ek@live.se");
  assert.equal(isPrimaryAdminEmail(" Alexander.Ek@Live.se "), true);
  assert.equal(isConfiguredAdminEmail("alexander.ek@live.se", {}), true);
});

test("isConfiguredAdminEmail matches explicit ADMIN_EMAIL case-insensitively", () => {
  const env = { ADMIN_EMAIL: " Admin@Example.com " };

  assert.equal(isConfiguredAdminEmail("admin@example.com", env), true);
  assert.equal(isConfiguredAdminEmail("ADMIN@EXAMPLE.COM", env), true);
  assert.equal(isConfiguredAdminEmail("alexander.ek@live.se", env), true);
  assert.equal(isConfiguredAdminEmail("other@example.com", env), false);
});

test("granting admin access requires both a configured address and verified ownership", () => {
  const env = { ADMIN_EMAIL: "admin@example.com" };
  const user = { email: "admin@example.com", isAdmin: true };
  assert.equal(hasAdminAccess(user, env), false);
  assert.equal(hasAdminAccess({ ...user, emailVerifiedAt: "invalid" }, env), false);
  const verified = { ...user, emailVerifiedAt: "2026-01-01T00:00:00Z" };
  assert.equal(hasAdminAccess(verified, env), true);
  assert.equal(hasAdminAccess(verified, {}), false);
});
