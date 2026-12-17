// Additional figures for the weekly pace card, including the unreported week's forecast.
import { Box, Stack } from "@mui/material";
import { fmtNum, fmtPercent } from "./buybackDisplay";

function period(week) {
  return week?.periodStart && week?.periodEnd
    ? [week.periodStart, week.periodEnd].map((date) => date.toLocaleDateString("sv-SE")).join(" – ")
    : "–";
}

export default function BuybackWeeklySummary({
  translate: t,
  weekNow,
  weekPrev,
  weekNowPercentOfShares,
  weekPrevPercentOfShares,
  estimate,
  averagePrice,
}) {
  return (
    <Box component="details" sx={{ mt: 1, fontSize: 13, color: "var(--sub)" }}>
      <Box component="summary" sx={{ cursor: "pointer", color: "var(--sky)", fontWeight: 700, py: 0.5 }}>
        {t("Veckodetaljer", "Weekly details")}
      </Box>
      <Stack spacing={0.5}>
        <strong>{period(weekNow)}</strong>
        <span>
          {fmtPercent(weekNowPercentOfShares)} {t("av aktiestocken", "of outstanding shares")}
        </span>
        <strong>
          {t("Föregående vecka", "Previous week")} · {period(weekPrev)}
        </strong>
        <span>
          {fmtNum(weekPrev.totalShares)} {t("aktier", "shares")} · {fmtPercent(weekPrevPercentOfShares)}
        </span>
        <span>{t("Snittpris i programmet", "Average program price")}</span>
        <strong>{Number.isFinite(averagePrice) ? fmtNum(Math.round(averagePrice)) + " SEK" : "–"}</strong>
        {estimate && (
          <>
            <strong>
              {t("Veckoprognos", "Weekly forecast")} · {period(estimate)}
            </strong>
            <span>
              ≈ {fmtNum(Math.round(estimate.estimatedShares))} {t("aktier", "shares")}
            </span>
            <span>
              {estimate.tradingDays} {t("handelsdagar", "trading days")} · {fmtPercent(estimate.utilizationRate * 100)}{" "}
              {t("av 25 %-taket", "of the 25% cap")}
            </span>
          </>
        )}
      </Stack>
    </Box>
  );
}
