// Centralizes the primary administrator and optional environment-configured access.

export const PRIMARY_ADMIN_EMAIL = "alexander.ek@live.se";

const normalizeEmail = (value) => String(value || "").trim().toLowerCase();

export function getConfiguredAdminEmail(env = process.env) {
  const value = normalizeEmail(env.ADMIN_EMAIL);
  return value || null;
}

export function isPrimaryAdminEmail(email) {
  return normalizeEmail(email) === PRIMARY_ADMIN_EMAIL;
}

export function isConfiguredAdminEmail(email, env = process.env) {
  const adminEmail = getConfiguredAdminEmail(env);
  const normalizedEmail = normalizeEmail(email);
  return isPrimaryAdminEmail(normalizedEmail) || Boolean(adminEmail && normalizedEmail === adminEmail);
}

// A successful email reset proves ownership even for accounts created before verification.
export function hasAdminAccess(user, env = process.env) {
  return isConfiguredAdminEmail(user?.email, env)
    && typeof user.emailVerifiedAt === "string"
    && Number.isFinite(Date.parse(user.emailVerifiedAt));
}

// The original owner account predates the counter. Re-registering the address
// after launch must still require mailbox verification.
const PRESENCE_LAUNCH = Date.parse("2026-12-19T00:00:00Z");

export function canViewPresence(user) {
  if (!isPrimaryAdminEmail(user?.email)) return false;
  const originalOwner = typeof user.createdAt === "string" && Date.parse(user.createdAt) < PRESENCE_LAUNCH;
  return originalOwner || hasAdminAccess(user);
}
