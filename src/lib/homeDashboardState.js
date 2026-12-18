// Resolves the home dashboard view without treating initialization gaps as errors.

export const dashboardVariantForAuth = (isAuthenticated) =>
  isAuthenticated ? "authenticated" : "public";

// A cookie only affects pending and failed checks. Access still requires a verified session.
export function resolveHomeSessionView({ initialized, isAuthenticated, hasSessionCookie, restoreFailed }) {
  if (!initialized) return hasSessionCookie ? "loading" : "public";
  if (isAuthenticated) return "authenticated";
  return hasSessionCookie && restoreFailed ? "error" : "public";
}

export function resolveHomeDashboardView({ initialized, isAuthenticated, dashboardState, hasSessionCookie, restoreFailed } = {}) {
  const session = resolveHomeSessionView({ initialized, isAuthenticated, hasSessionCookie, restoreFailed });
  if (session !== "authenticated") return session;

  const expectedVariant = dashboardVariantForAuth(isAuthenticated);
  if (dashboardState?.variant !== expectedVariant) return "loading";
  if (dashboardState?.status === "error") return "error";
  if (dashboardState?.status !== "success") return "loading";
  if (dashboardState?.value == null) return "error";
  return expectedVariant;
}
