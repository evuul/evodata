"use client";

// Displays the live revenue forecast, player coverage and historical outcomes.

import { useTheme, Box, Typography, Stack, Chip, Divider } from "@mui/material";
import useMediaQuery from "@/lib/useMuiMediaQuery";
import { useTranslate } from "@/context/LocaleContext";
import useRevenueForecast from "./useRevenueForecast";
import { labelFromPeriod } from "./forecastPeriods";
import RevenueForecastSummary from "./RevenueForecastSummary";
import ForecastPlayerChart from "./ForecastPlayerChart";

const LiveShowIntelligence = ({ financialReports, averagePlayersData }) => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const translate = useTranslate();
  const {
    forecastPeriod, overviewError, overviewLoading, quarterProgress, qData,
    isCurrentForecastPeriod, playerCoverage, baseAveragePlayers, estimatedRevenue,
    overviewGeneratedLabel, trendTextColor, trendText, chartYAxisMax,
    combinedForecastEstimate, forecastRange, forecastAccuracy, latestForecastOutcome,
    accuracyTableRows,
  } = useRevenueForecast({ financialReports, averagePlayersData, translate });

  return (
    <Box
      sx={{
        background: "linear-gradient(135deg, #111827, #0f172a)",
        width: "100%",
        maxWidth: 1180,
        mx: "auto",
        borderRadius: { xs: "14px", md: "18px" },
        border: "1px solid rgba(148,163,184,0.18)",
        boxShadow: "0 20px 45px rgba(15, 23, 42, 0.45)",
        color: "#f8fafc",
        px: { xs: 1.25, sm: 3, md: 4 },
        py: { xs: 2.25, md: 4 },
        overflow: "visible",
        position: "relative",
      }}
    >
      {/* Header */}
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: { xs: 1.2, md: 2 },
          textAlign: "center",
        }}
      >
      <Box sx={{ maxWidth: 560 }}>
          <Typography
            variant="overline"
            sx={{ letterSpacing: 1, color: "rgba(148,163,184,0.75)" }}
          >
            {translate("Gameshow forecast", "Gameshow forecast")}
          </Typography>
          <Typography
            variant={isMobile ? "h5" : "h4"}
            sx={{ fontWeight: 700, color: "#f8fafc" }}
          >
            {translate("Spelshowarens omsättningsbrief", "Gameshow revenue brief")}
          </Typography>
          <Typography
            sx={{
              color: "rgba(226,232,240,0.65)",
              maxWidth: 460,
              mt: { xs: 0.6, md: 1 },
              mx: "auto",
              fontSize: { xs: "0.9rem", md: "1rem" },
              lineHeight: 1.45,
            }}
          >
            {translate(
              isCurrentForecastPeriod
                ? `Live-lobbyn översätts till en löpande prognos för ${labelFromPeriod(forecastPeriod)}.`
                : "Live-lobbyn översätts till en prognos för senaste stängda kvartal utan faktiskt utfall.",
              isCurrentForecastPeriod
                ? `Live lobby data is translated into a running forecast for ${labelFromPeriod(forecastPeriod)}.`
                : "Live lobby data is translated into a closed-quarter forecast awaiting actuals."
            )}
          </Typography>
        </Box>

        <Stack
          direction="row"
          gap={1}
          flexWrap="wrap"
          alignItems="center"
          justifyContent="center"
        >
          {overviewGeneratedLabel && (
            <Chip
              label={translate(`Lobby uppdaterad ${overviewGeneratedLabel}`, `Lobby updated ${overviewGeneratedLabel}`)}
              size="small"
              sx={{ backgroundColor: "rgba(59,130,246,0.15)", color: "#93c5fd", fontWeight: 500 }}
            />
          )}
          {overviewLoading && (
            <Chip
              label={translate("Synkar live-data …", "Syncing live data …")}
              size="small"
              sx={{ backgroundColor: "rgba(148,163,184,0.18)", color: "rgba(226,232,240,0.85)" }}
            />
          )}
          {overviewError && (
            <Chip
              label={translate(`Fel vid hämtning: ${overviewError}`, `Fetch error: ${overviewError}`)}
              size="small"
              sx={{ backgroundColor: "rgba(248,113,113,0.2)", color: "#fca5a5" }}
            />
          )}
        </Stack>
      </Box>

      {playerCoverage.incomplete && (
        <Box
          role="status"
          aria-live="polite"
          sx={{
            mt: { xs: 1.2, md: 2 },
            mx: "auto",
            px: { xs: 1.1, md: 1.6 },
            py: { xs: 0.8, md: 1 },
            borderRadius: "999px",
            border: "1px solid rgba(245,158,11,0.28)",
            background: "rgba(120,53,15,0.22)",
            color: "#fde68a",
            width: "100%",
            maxWidth: 820,
            textAlign: "center",
          }}
        >
          <Typography variant="body2" sx={{ fontWeight: 600, lineHeight: 1.4 }}>
            {translate(
              `Spelardata finns för ${playerCoverage.observedDays} av ${playerCoverage.expectedDays} avslutade dagar, så forecasten väger tyngre mot historiska snitt.`,
              `Player data is available for ${playerCoverage.observedDays} of ${playerCoverage.expectedDays} completed days, so the forecast leans more heavily on historical averages.`
            )}
          </Typography>
        </Box>
      )}

      <RevenueForecastSummary
        forecast={combinedForecastEstimate}
        liveForecast={estimatedRevenue}
        range={forecastRange}
        quarterProgress={quarterProgress}
        playerCoverage={playerCoverage}
        averagePlayers={baseAveragePlayers}
        forecastPeriodLabel={labelFromPeriod(forecastPeriod)}
        isCurrentForecastPeriod={isCurrentForecastPeriod}
        trendText={trendText}
        trendTextColor={trendTextColor}
        translate={translate}
      />

      <Box component="div">
          <Divider sx={{ borderColor: "rgba(148,163,184,0.2)", my: { xs: 2.2, md: 4 } }} />

          {/* Graf */}
          <ForecastPlayerChart
            translate={translate}
            forecastPeriod={forecastPeriod}
            qData={qData}
            isMobile={isMobile}
            chartYAxisMax={chartYAxisMax}
            latestForecastOutcome={latestForecastOutcome}
            forecastAccuracy={forecastAccuracy}
            accuracyTableRows={accuracyTableRows}
          />

      </Box>
    </Box>
  );
};

export default LiveShowIntelligence;
