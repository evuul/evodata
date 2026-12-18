"use client";

// Displays the live revenue forecast, player coverage and historical outcomes.

import { useTheme, Box, Stack, Chip } from "@mui/material";
import useMediaQuery from "@/lib/useMuiMediaQuery";
import { useTranslate } from "@/context/LocaleContext";
import useRevenueForecast from "./useRevenueForecast";
import { labelFromPeriod } from "./forecastPeriods";
import RevenueForecastSummary from "./RevenueForecastSummary";
import ForecastAccuracyTable from "./ForecastAccuracyTable";
import RevenueForecastOutcome from "./RevenueForecastOutcome";
import ForecastPlayerChart from "./ForecastPlayerChart";

const LiveShowIntelligence = ({ financialReports, averagePlayersData }) => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const translate = useTranslate();
  const {
    forecastPeriod,
    overviewError,
    overviewLoading,
    quarterProgress,
    qData,
    isCurrentForecastPeriod,
    playerCoverage,
    baseAveragePlayers,
    estimatedRevenue,
    overviewGeneratedLabel,
    trendTextColor,
    trendText,
    chartYAxisMax,
    combinedForecastEstimate,
    forecastRange,
    forecastAccuracy,
    latestForecastOutcome,
    accuracyTableRows,
  } = useRevenueForecast({ financialReports, averagePlayersData, translate });

  return (
    <Box sx={{ width: "100%", minWidth: 0, px: { xs: 1.25, sm: 2 }, pb: 2 }}>
      <Stack direction="row" gap={1} alignItems="center" flexWrap="wrap">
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
            sx={{ backgroundColor: "rgba(148,163,184,0.18)", color: "var(--sub, #cbd5e1)" }}
          />
        )}
        {overviewError && (
          <Chip
            label={translate(`Fel vid hämtning: ${overviewError}`, `Fetch error: ${overviewError}`)}
            size="small"
            sx={{ backgroundColor: "rgba(248,113,113,0.2)", color: "#fca5a5" }}
          />
        )}
        {playerCoverage.incomplete && (
          <Box role="status" aria-live="polite" sx={{ color: "var(--gold)", fontSize: 13, flex: "1 1 270px" }}>
            {translate(
              `Underlag för ${playerCoverage.availableDays} av ${playerCoverage.expectedDays} avslutade dagar. Dagar utan underlag ingår inte i snittet.`,
              `Data for ${playerCoverage.availableDays} of ${playerCoverage.expectedDays} completed days. Days without data are excluded from the average.`,
            )}
          </Box>
        )}
      </Stack>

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
      >
        <ForecastPlayerChart
          translate={translate}
          forecastPeriod={forecastPeriod}
          qData={qData}
          isMobile={isMobile}
          chartYAxisMax={chartYAxisMax}
        />
      </RevenueForecastSummary>
      <RevenueForecastOutcome outcome={latestForecastOutcome} translate={translate} />
      <ForecastAccuracyTable
        translate={translate}
        forecastAccuracy={forecastAccuracy}
        isMobile={isMobile}
        accuracyTableRows={accuracyTableRows}
      />
    </Box>
  );
};

export default LiveShowIntelligence;
