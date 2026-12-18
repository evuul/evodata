"use client";

// Loads page data only for the dashboard variant the visitor can see.

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { Box, Button, CircularProgress, Typography } from "@mui/material";
import { useAuth } from "@/context/AuthContext";
import { useTranslate } from "@/context/LocaleContext";
import { dashboardVariantForAuth, resolveHomeDashboardView } from "@/lib/homeDashboardState";
import OnboardingGuide from "@/Components/OnboardingGuide";
import LiveLoggedOutPreview from "@/Components/LiveLoggedOutPreview";
import { readStoredString, writeStoredString } from "@/lib/clientStorage";

const LiveHeader = dynamic(() => import("@/Components/LiveHeader"), {
  ssr: false,
  loading: () => <LoadingState label="Laddar kontrollcenter ..." />,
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

function LoadingState({ label = "Laddar dashboards ..." }) {
  return (
    <main>
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          minHeight: "60vh",
          color: "rgba(255,255,255,0.7)",
          gap: 1.5,
        }}
      >
        <CircularProgress size={28} sx={{ color: "#82c1ff" }} />
        <Typography variant="body2">{label}</Typography>
      </Box>
    </main>
  );
}

function ErrorState({ onRetry }) {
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
        <Typography variant="body2">Kunde inte ladda dashboarddata. Försök igen om en stund.</Typography>
        <Button variant="outlined" color="inherit" onClick={onRetry}>
          Försök igen
        </Button>
      </Box>
    </main>
  );
}

export default function HomeClient() {
  const { isAuthenticated, initialized, user } = useAuth();
  if (!initialized || !isAuthenticated) return <main><LiveLoggedOutPreview /></main>;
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
