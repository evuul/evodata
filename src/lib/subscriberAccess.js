// Resolves time-limited subscriber access while preserving legacy permanent subscribers.

export function isSubscriberActive(user, now = Date.now()) {
  if (!user?.isSubscriber) return false;

  const rawExpiry = user.subscriberUntil;
  if (rawExpiry == null || String(rawExpiry).trim() === "") return true;

  const expiry = Date.parse(String(rawExpiry));
  return Number.isFinite(expiry) && expiry > now;
}

// Client views use the verified Founder flag from the session. The API resolves it from the private registry.
export function hasPremiumAccess(user, now = Date.now()) {
  return user?.isAdmin === true || user?.isFounder === true || isSubscriberActive(user, now);
}

export const canViewExtendedLobby = hasPremiumAccess;
