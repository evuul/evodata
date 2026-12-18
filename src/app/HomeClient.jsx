"use client";

// Loads page data only for the dashboard variant the visitor can see.

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { Box, Button, CircularProgress, Typography } from "@mui/material";
import { useAuth } from "@/context/AuthContext";
import { useTranslate } from "@/context/LocaleContext";
import { dashboardVariantForAuth, resolveHomeDashboardView, resolveHomeSessionView } from "@/lib/homeDashboardState";
import OnboardingGuide from "@/Components/OnboardingGuide";
import LiveLoggedOutPreview from "@/Components/LiveLoggedOutPreview";
import { readStoredString, writeStoredString } from "@/lib/clientStorage";

const LiveHeader = dynamic(() => import("@/Components/LiveHeader"), {
  ssr: false,
  loading: () => <LoadingState />,
});

const emptyDataState = {
  status: "idle",
  variant: null,
  error: null,
  value: null,
};

async function loadLiveHeaderData() {
  await import("@/Components/LiveHeader");
  return {};
}

function LoadingState() {
  const t = useTranslate();
  return (
    <Box
      component="div"
      role="status"
      data-theme="graphite"
      sx={{
        display: "grid",
        placeContent: "center",
        justifyItems: "center",
        minHeight: "100dvh",
        bgcolor: "var(--bg)",
        color: "var(--sub)",
        gap: 1.5,
      }}
    >
      <CircularProgress aria-hidden="true" size={28} sx={{ color: "var(--sky)" }} />
      <Typography variant="body2">{t("Laddar EvoTracker…", "Loading EvoTracker…")}</Typography>
    </Box>
  );
}

function ErrorState({ onRetry, session = false }) {
  const t = useTranslate();
  return (
    <main>
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          minHeight: "60vh",
          color: "rgba(248,113,113,0.9)",
          px: 2,
          textAlign: "center",
          gap: 1.5,
        }}
      >
        <Typography role="alert" variant="body2">
          {session
            ? t("Kunde inte kontrollera din inloggning.", "Could not check your session.")
            : t("Kunde inte ladda dashboarddata.", "Could not load the dashboard.")}
        </Typography>
        <Button variant="outlined" color="inherit" onClick={onRetry}>
          {t("Försök igen", "Try again")}
        </Button>
      </Box>
    </main>
  );
}

export default function HomeClient({ hasSessionCookie }) {
  const { isAuthenticated, initialized, restoreFailed, user } = useAuth();
  const view = resolveHomeSessionView({ initialized, isAuthenticated, restoreFailed, hasSessionCookie });
  if (view === "loading") return <LoadingState />;
  if (view === "error") return <ErrorState session onRetry={() => window.location.reload()} />;
  if (view === "public") return <main><LiveLoggedOutPreview /></main>;
  return <AuthenticatedHome key={user?.email} />;
}

function AuthenticatedHome() {
  const translate = useTranslate();
  const [dashboardData, setDashboardData] = useState(emptyDataState);
  const [retryKey, setRetryKey] = useState(0);
  const [onboardingOpen, setOnboardingOpen] = useState(() =>
    typeof window !== "undefined" && new URLSearchParams(window.location.search).get("onboarding") === "1" &&
    readStoredString("evotracker_onboarding_seen") !== "1"
  );

  useEffect(() => {
    if (!onboardingOpen) return;
    const params = new URLSearchParams(window.location.search);
    params.delete("onboarding");
    const nextUrl = `${window.location.pathname}${params.toString() ? `?${params}` : ""}${window.location.hash}`;
    window.history.replaceState(null, "", nextUrl);
  }, [onboardingOpen]);

  const closeOnboarding = () => {
    writeStoredString("evotracker_onboarding_seen", "1");
    setOnboardingOpen(false);
  };

  useEffect(() => {
    let cancelled = false;
    const variant = dashboardVariantForAuth(true);

    loadLiveHeaderData()
      .then((value) => {
        if (!cancelled) setDashboardData({ status: "success", variant, error: null, value });
      })
      .catch((error) => {
        if (!cancelled) setDashboardData({ status: "error", variant, error, value: null });
      });

    return () => {
      cancelled = true;
    };
  }, [retryKey]);

  const dashboardView = resolveHomeDashboardView({
    initialized: true,
    isAuthenticated: true,
    dashboardState: dashboardData,
  });

  if (dashboardView === "loading") {
    return <LoadingState />;
  }

  if (dashboardView === "error") {
    return <ErrorState onRetry={() => {
      setDashboardData(emptyDataState);
      setRetryKey((value) => value + 1);
    }} />;
  }

  return (
    <>
      <main>
        <LiveHeader {...dashboardData.value} />
      </main>
      <OnboardingGuide open={onboardingOpen} onClose={closeOnboarding} translate={translate} />
    </>
  );
}
