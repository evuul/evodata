"use client";

// Short interest and trading activity share the same period controls.

import {
  Box,
  Typography,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Chip,
  IconButton,
  LinearProgress,
  useTheme,
} from "@mui/material";
import RefreshIcon from "@mui/icons-material/Refresh";
import useMediaQuery from "@/lib/useMuiMediaQuery";
import { useTranslate } from "@/context/LocaleContext";
import {
  VIEW_OPTIONS,
  formatPercent,
  formatNumber,
  formatMillion,
  fullLabel,
  useShortIntelligenceModel,
} from "./useShortIntelligenceModel";
import ShortInterestBlankingSection from "./ShortInterestBlankingSection";
import ShortInterestTradingSection from "./ShortInterestTradingSection";

const ShortTooltip = ({ active, payload }) => {
  const translate = useTranslate();
  if (!active || !payload?.length) return null;
  const datum = payload[0]?.payload ?? {};
  const change = datum.delta;
  return (
    <Box
      sx={{
        p: 1.5,
        background: "var(--inset, #252d39)",
        border: "1px solid rgba(96,165,250,0.25)",
        borderRadius: 1.5,
      }}
    >
      <Typography variant="caption" sx={{ color: "var(--sub, #cbd5e1)" }}>
        {fullLabel(datum.date)}
      </Typography>
      <Typography variant="body2" sx={{ color: "#f8fafc", mt: 0.5 }}>
        {translate(
          `${formatPercent(datum.percent, 2)} blankade aktier`,
          `${formatPercent(datum.percent, 2)} shorted shares`,
        )}
      </Typography>
      {change != null && (
        <Typography variant="body2" sx={{ color: change >= 0 ? "#f87171" : "#34d399" }}>
          {translate(
            `${change >= 0 ? "+" : ""}${change.toFixed(2)} pp mot föregående dag`,
            `${change >= 0 ? "+" : ""}${change.toFixed(2)} pp vs previous day`,
          )}
        </Typography>
      )}
    </Box>
  );
};

const TradingTooltip = ({ active, payload }) => {
  const translate = useTranslate();
  if (!active || !payload?.length) return null;
  const datum = payload[0]?.payload ?? {};
  return (
    <Box
      sx={{
        p: 1.5,
        background: "var(--inset, #252d39)",
        border: "1px solid rgba(96,165,250,0.25)",
        borderRadius: 1.5,
      }}
    >
      <Typography variant="caption" sx={{ color: "var(--sub, #cbd5e1)" }}>
        {fullLabel(datum.date)}
      </Typography>
      {Number.isFinite(datum.volumeM) && (
        <Typography variant="body2" sx={{ color: "#34d399", mt: 0.5 }}>
          {translate(
            `Volym: ${formatMillion(datum.volumeM, 1)} M aktier`,
            `Volume: ${formatMillion(datum.volumeM, 1)} M shares`,
          )}
        </Typography>
      )}
      {Number.isFinite(datum.shortSharePct) && (
        <Typography variant="body2" sx={{ color: "#facc15" }}>
          {translate(
            `Blankarnas andel: ${formatPercent(datum.shortSharePct)}`,
            `Short share of volume: ${formatPercent(datum.shortSharePct)}`,
          )}
        </Typography>
      )}
      {Number.isFinite(datum.shortChangeShares) && datum.shortChangeShares !== 0 && (
        <Typography variant="body2" sx={{ color: datum.shortChangeShares > 0 ? "#f87171" : "#34d399" }}>
          {translate(
            `Netto: ${datum.shortChangeShares > 0 ? "+" : "-"}${formatNumber(
              Math.abs(datum.shortChangeShares),
            )} aktier`,
            `Net: ${datum.shortChangeShares > 0 ? "+" : "-"}${formatNumber(Math.abs(datum.shortChangeShares))} shares`,
          )}
        </Typography>
      )}
    </Box>
  );
};

const ShortInterest = () => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const translate = useTranslate();
  const {
    view,
    setView,
    blankingRange,
    setBlankingRange,
    blankingUpdatedAt,
    shortSnapshot,
    shortSnapshotLoading,
    tradingRanges,
    tradingRange,
    setTradingRange,
    tradingError,
    aggregateShare,
    blankingSeries,
    blankingSummary,
    blankingDomain,
    blankingAxisInterval,
    publicPositions,
    publicPositionsError,
    tradingSeries,
    tradingAxisInterval,
    latestTradingSummary,
    activeLoading,
    refreshBlanking,
  } = useShortIntelligenceModel({ isMobile, translate });

  return (
    <Box
      sx={{
        width: "100%",
        minWidth: 0,
        color: "var(--ink)",
        p: { xs: 1.25, sm: 2 },
        display: "grid",
        gap: 1.25,
      }}
    >
      <Stack direction="row" gap={0.75} flexWrap="wrap" alignItems="center">
        {blankingUpdatedAt && (
          <Chip
            label={translate(
              `Blankning uppdaterad ${new Date(blankingUpdatedAt).toLocaleTimeString("sv-SE", {
                hour: "2-digit",
                minute: "2-digit",
              })}`,
              `Short data updated ${new Date(blankingUpdatedAt).toLocaleTimeString("sv-SE", {
                hour: "2-digit",
                minute: "2-digit",
              })}`,
            )}
            size="small"
            sx={{
              backgroundColor: "rgba(59,130,246,0.15)",
              color: "#93c5fd",
              fontWeight: 500,
            }}
          />
        )}
        {shortSnapshot?.observedDate && (
          <Chip
            label={translate(
              `FI live ${shortSnapshot.observedDate}`,
              `FI live ${shortSnapshot.observedDate}`,
            )}
            size="small"
            sx={{
              backgroundColor: "rgba(45,212,191,0.15)",
              color: "#5eead4",
              fontWeight: 500,
            }}
          />
        )}
        {aggregateShare != null && (
          <Chip
            label={translate(
              `Blankares andel ${tradingRange}D · ${formatPercent(aggregateShare, 1)}`,
              `Short volume share ${tradingRange}D · ${formatPercent(aggregateShare, 1)}`,
            )}
            size="small"
            sx={{
              backgroundColor: "rgba(250,204,21,0.15)",
              color: "#facc15",
              fontWeight: 500,
            }}
          />
        )}
        <IconButton
          aria-label={translate("Uppdatera blankningsdata", "Refresh short data")}
          onClick={refreshBlanking}
          size="small"
          sx={{
            backgroundColor: "rgba(148,163,184,0.18)",
            color: "#f8fafc",
            "&:hover": { backgroundColor: "rgba(148,163,184,0.28)" },
          }}
        >
          <RefreshIcon fontSize="small" />
        </IconButton>
      </Stack>
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: "repeat(2,minmax(0,1fr))",
          gap: { xs: 1.2, md: 1.6 },
        }}
      >
        <Box
          sx={{
            background: "var(--inset)",
            border: "1px solid rgba(248,113,113,0.24)",
            borderRadius: "14px",
            p: 1.25,
            display: "flex",
            gap: { xs: 0.25, sm: 1.25 },
            alignItems: { sm: "center" },
            flexDirection: { xs: "column", sm: "row" },
            flexWrap: "wrap",
          }}
        >
          <Typography variant="caption" sx={{ color: "var(--sub, #cbd5e1)" }}>
            {translate("Förändring senaste dag", "Change since last day")}
          </Typography>
          <Typography variant="h6" sx={{ fontWeight: 800, mt: 0.4 }}>
            {blankingSummary?.deltaPP != null
              ? `${blankingSummary.deltaPP >= 0 ? "+" : ""}${blankingSummary.deltaPP.toFixed(2)} pp`
              : "–"}
          </Typography>
          <Typography variant="body2" sx={{ color: "var(--sub, #cbd5e1)", mt: 0.3 }}>
            {blankingSummary?.deltaShares != null
              ? translate(
                  `${formatNumber(Math.abs(blankingSummary.deltaShares))} aktier`,
                  `${formatNumber(Math.abs(blankingSummary.deltaShares))} shares`,
                )
              : "–"}
          </Typography>
        </Box>
        <Box
          sx={{
            background: "var(--inset)",
            border: "1px solid rgba(45,212,191,0.24)",
            borderRadius: "14px",
            p: 1.25,
            display: "flex",
            gap: { xs: 0.25, sm: 1.25 },
            alignItems: { sm: "center" },
            flexDirection: { xs: "column", sm: "row" },
            flexWrap: "wrap",
          }}
        >
          <Typography variant="caption" sx={{ color: "var(--sub, #cbd5e1)" }}>
            {translate("Senaste FI-blankning", "Latest FI short interest")}
          </Typography>
          <Typography variant="h6" sx={{ fontWeight: 800, mt: 0.4 }}>
            {blankingSummary?.latestPercent != null ? formatPercent(blankingSummary.latestPercent, 2) : "–"}
          </Typography>
          <Typography variant="body2" sx={{ color: "var(--sub, #cbd5e1)", mt: 0.3 }}>
            {blankingSummary?.latestDate
              ? fullLabel(blankingSummary.latestDate)
              : translate("Kräver shortdata", "Needs short data")}
          </Typography>
        </Box>
      </Box>

      <ToggleButtonGroup
        value={view}
        exclusive
        onChange={(_event, next) => next && setView(next)}
        sx={{
          mt: 0,
          backgroundColor: "rgba(148,163,184,0.12)",
          borderRadius: "999px",
          p: 0.5,
          flexWrap: "wrap",
          justifySelf: "start",
        }}
      >
        {VIEW_OPTIONS.map((option) => (
          <ToggleButton
            key={option.value}
            value={option.value}
            sx={{
              textTransform: "none",
              color: "var(--sub, #cbd5e1)",
              border: 0,
              borderRadius: "999px!important",
              px: { xs: 1, sm: 2 },
              fontSize: { xs: 12, sm: 14 },
              py: 0.75,
              "&.Mui-selected": {
                color: "#f8fafc",
                backgroundColor:
                  option.value === "blanking" ? "rgba(96,165,250,0.3)" : "rgba(250,204,21,0.28)",
              },
            }}
          >
            {translate(option.labelSv, option.labelEn)}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>

      <Box sx={{ position: "relative", mt: 0 }}>
        {activeLoading && (
          <LinearProgress
            sx={{
              position: "absolute",
              top: -12,
              left: 0,
              right: 0,
              borderRadius: 999,
              backgroundColor: "rgba(148,163,184,0.12)",
              "& .MuiLinearProgress-bar": {
                background: "linear-gradient(90deg, #38bdf8, #818cf8)",
              },
            }}
          />
        )}

        {view === "blanking" ? (
          <ShortInterestBlankingSection
            isMobile={isMobile}
            translate={translate}
            blankingRange={blankingRange}
            setBlankingRange={setBlankingRange}
            blankingSeries={blankingSeries}
            blankingAxisInterval={blankingAxisInterval}
            blankingDomain={blankingDomain}
            blankingSummary={blankingSummary}
            publicPositions={publicPositions}
            publicPositionsError={publicPositionsError}
            shortSnapshotLoading={shortSnapshotLoading}
            blankingTooltip={<ShortTooltip />}
          />
        ) : (
          <ShortInterestTradingSection
            isMobile={isMobile}
            translate={translate}
            tradingRanges={tradingRanges}
            tradingRange={tradingRange}
            setTradingRange={setTradingRange}
            tradingError={tradingError}
            tradingSeries={tradingSeries}
            tradingAxisInterval={tradingAxisInterval}
            latestTradingSummary={latestTradingSummary}
            aggregateShare={aggregateShare}
            tradingTooltip={<TradingTooltip />}
          />
        )}
      </Box>
    </Box>
  );
};

export default ShortInterest;
