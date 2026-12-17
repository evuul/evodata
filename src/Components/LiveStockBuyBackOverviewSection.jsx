'use client';

// Overview block for the live buyback dashboard.

import { Box, Chip, CircularProgress, LinearProgress, Stack, Typography } from "@mui/material";
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
} from "recharts";

export default function LiveStockBuyBackOverviewSection({
  isMobile,
  translate,
  buybackBudgetSek,
  cashUsagePercent,
  remainingCashSharePercent,
  buybackCash,
  totalSpent,
  remainingCash,
  sharesAffordable,
  currentSharePrice,
  est,
  FORECAST_CAPITAL_UPDATE_DATE,
  fmtNum,
  fmtPercent,
  fmtCurrency,
  fmtEuroMillions,
  loading,
  error,
  weeklyDetails,
  weekNow,
  weekDeltaShares,
  weekDeltaSharesPct,
  avgDaily,
  complianceSeries = [],
  complianceSummary,
  complianceLoading = false,
  complianceError = "",
}) {
  const formatPct = (value) => (Number.isFinite(value) ? `${value.toFixed(1)}%` : "–");
  const formatShares = (value) => (Number.isFinite(value) ? fmtNum(Math.round(value)) : "–");
  const latestCompliance = complianceSummary?.latest ?? null;
  const measuredComplianceRows = Array.isArray(complianceSeries)
    ? complianceSeries.filter(
        (row) => Number.isFinite(row?.actualShares) && Number.isFinite(row?.utilizationPct) && Number(row.actualShares) > 0
      )
    : [];
  const recentMeasuredComplianceRows = measuredComplianceRows.slice(-5);
  const recentAverageUtilizationPct =
    recentMeasuredComplianceRows.length > 0
      ? recentMeasuredComplianceRows.reduce((sum, row) => sum + Number(row.utilizationPct), 0) / recentMeasuredComplianceRows.length
      : null;
  const complianceXAxisInterval = Math.max(Math.ceil((complianceSeries?.length || 0) / (isMobile ? 5 : 10)) - 1, 0);
  const weekDeltaLabel =
    Number.isFinite(weekDeltaShares) && Number.isFinite(weekDeltaSharesPct)
      ? translate(
          `${weekDeltaShares > 0 ? "+" : ""}${fmtNum(weekDeltaShares)} aktier vs förra veckan (${formatPct(weekDeltaSharesPct)})`,
          `${weekDeltaShares > 0 ? "+" : ""}${fmtNum(weekDeltaShares)} shares vs last week (${formatPct(weekDeltaSharesPct)})`
        )
      : translate("Veckojämförelse saknas", "Week-over-week comparison unavailable");
  const avgDailyValue = Number.isFinite(avgDaily?.averageDaily) ? Math.round(avgDaily.averageDaily) : null;
  const avgDailyLabel =
    avgDailyValue != null
      ? translate(`Snitt ${fmtNum(avgDailyValue)} aktier per handelsdag`, `Average ${fmtNum(avgDailyValue)} shares per trading day`)
      : translate("Snitttakt saknas", "Average pace unavailable");
  const completionLabel =
    est?.estimatedCompletionDate
      ? translate(
          `Om snittet håller: klart omkring ${est.estimatedCompletionDate}.`,
          `If the pace holds: around ${est.estimatedCompletionDate}.`
        )
      : est && Number.isFinite(est.daysToCompletion)
        ? translate(
            `Om snittet håller: cirka ${fmtNum(est.daysToCompletion)} handelsdagar kvar.`,
            `If the pace holds: about ${fmtNum(est.daysToCompletion)} trading days left.`
          )
        : null;
  if (loading) return <CircularProgress size={22} aria-label={translate("Laddar återköp", "Loading buybacks")} />;
  if (error) return <Typography role="alert" sx={{ color: "#fecaca" }}>{error}</Typography>;
  return (
    <>
      {Number.isFinite(buybackBudgetSek) && (
        <Box
          sx={{
            mt: 2,
            background: "var(--inset, #252d39)",
            border: "1px solid rgba(148,163,184,0.22)",
            borderRadius: { xs: "14px", md: "16px" },
            mx: 0,
            px: { xs: 2, sm: 3, md: 4 },
            py: { xs: 2, md: 2.5 },
          }}
        >
          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={1}
            alignItems={{ xs: "flex-start", sm: "center" }}
            justifyContent="space-between"
            sx={{ mb: { xs: 1.5, md: 1.8 } }}
          >
            <Typography variant="overline" sx={{ color: "var(--sub, #cbd5e1)", letterSpacing: 1.2 }}>
              {translate("Nyckeltal för nya mandatet", "New mandate key metrics")}
            </Typography>
            <Typography variant="body2" sx={{ color: "var(--sub, #cbd5e1)" }}>
              {translate(
                `Det nya mandatet startade ${FORECAST_CAPITAL_UPDATE_DATE}.`,
                `The new mandate started on ${FORECAST_CAPITAL_UPDATE_DATE}.`
              )}
            </Typography>
          </Stack>

          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", md: "repeat(3, minmax(0, 1fr))" },
              gap: { xs: 1.2, md: 1.8 },
              alignItems: "stretch",
            }}
          >
            <Box
              sx={{
                background: "var(--inset, #252d39)",
                borderRadius: "14px",
                border: "1px solid rgba(56,189,248,0.28)",
                p: { xs: 1.6, md: 2 },
              }}
            >
              <Typography variant="subtitle2" sx={{ color: "var(--sub, #cbd5e1)", fontWeight: 700 }}>
                {translate("Använt mandat", "Mandate used")}
              </Typography>
              <Typography sx={{ fontWeight: 800, fontSize: { xs: "1.2rem", md: "1.35rem" }, color: "#f8fafc", mt: 0.4 }}>
                {fmtCurrency(totalSpent)}
              </Typography>
              <Typography variant="body2" sx={{ color: "var(--sub, #cbd5e1)", mt: 0.5 }}>
                {translate("Budget:", "Budget:")} {fmtEuroMillions(buybackCash)} (≈ {fmtCurrency(buybackBudgetSek)})
              </Typography>
              {Number.isFinite(cashUsagePercent) && (
                <LinearProgress
                  variant="determinate"
                  value={cashUsagePercent}
                  sx={{
                    mt: 1.4,
                    height: 6,
                    borderRadius: 999,
                    backgroundColor: "rgba(148,163,184,0.18)",
                    "& .MuiLinearProgress-bar": {
                      borderRadius: 999,
                      background: "linear-gradient(90deg, #38bdf8, #34d399)",
                    },
                  }}
                />
              )}
            </Box>

            <Box
              sx={{
                background: "var(--inset, #252d39)",
                borderRadius: "14px",
                border: "1px solid rgba(16,185,129,0.28)",
                p: { xs: 1.6, md: 2 },
              }}
            >
              <Typography variant="subtitle2" sx={{ color: "var(--sub, #cbd5e1)", fontWeight: 700 }}>
                {translate("Veckotakt", "Weekly pace")}
              </Typography>
              <Typography sx={{ fontWeight: 800, fontSize: { xs: "1.2rem", md: "1.35rem" }, color: "#f8fafc", mt: 0.4 }}>
                {translate(`${fmtNum(weekNow.totalShares)} aktier`, `${fmtNum(weekNow.totalShares)} shares`)}
              </Typography>
              <Typography variant="body2" sx={{ color: "var(--sub, #cbd5e1)", mt: 0.5 }}>
                {weekDeltaLabel}
              </Typography>
              <Typography variant="body2" sx={{ color: "var(--sub, #cbd5e1)", mt: 0.8, fontWeight: 600 }}>
                {avgDailyLabel}
              </Typography>
              {weeklyDetails}
            </Box>

            <Box
              sx={{
                background: "var(--inset, #252d39)",
                borderRadius: "14px",
                border: "1px solid rgba(245,158,11,0.28)",
                p: { xs: 1.6, md: 2 },
              }}
            >
              <Typography variant="subtitle2" sx={{ color: "var(--sub, #cbd5e1)", fontWeight: 700 }}>
                {translate("Kvar att köpa", "Remaining capacity")}
              </Typography>
              <Typography sx={{ fontWeight: 800, fontSize: { xs: "1.2rem", md: "1.35rem" }, color: "#f8fafc", mt: 0.4 }}>
                {Number.isFinite(sharesAffordable) && Number.isFinite(currentSharePrice)
                  ? translate(`≈ ${fmtNum(sharesAffordable)} aktier`, `≈ ${fmtNum(sharesAffordable)} shares`)
                  : translate("Ingen livekurs", "No live price")}
              </Typography>
              <Typography variant="body2" sx={{ color: "var(--sub, #cbd5e1)", mt: 0.5 }}>
                {Number.isFinite(remainingCash)
                  ? translate(
                      `${fmtCurrency(remainingCash)} kvar och ${est && Number.isFinite(est.daysToCompletion) ? `${fmtNum(est.daysToCompletion)} handelsdagar kvar` : "ingen färdig prognos"}.`,
                      `${fmtCurrency(remainingCash)} left and ${est && Number.isFinite(est.daysToCompletion) ? `${fmtNum(est.daysToCompletion)} trading days left` : "no final forecast"}.`
                    )
                  : translate("Behöver kassauppgift för prognos.", "Need cash information for forecast.")}
              </Typography>
              {completionLabel && (
                <Typography variant="body2" sx={{ color: "#cbd5f5", mt: 0.55, fontWeight: 600 }}>
                  {completionLabel}
                </Typography>
              )}
              {Number.isFinite(remainingCashSharePercent) && (
                <Typography variant="body2" sx={{ color: "#cbd5f5", mt: 0.8, fontWeight: 600 }}>
                  {translate(
                    `${fmtPercent(remainingCashSharePercent)} av aktiestocken`,
                    `${fmtPercent(remainingCashSharePercent)} of share base`
                  )}
                </Typography>
              )}
            </Box>
          </Box>
        </Box>
      )}

      {complianceLoading ? (
        <Box
          sx={{
            mt: 2,
            background: "var(--inset, #252d39)",
            border: "1px solid rgba(148,163,184,0.18)",
            borderRadius: { xs: "14px", md: "16px" },
            mx: 0,
            px: { xs: 1.3, sm: 3, md: 4 },
            py: { xs: 2, md: 2.5 },
          }}
        >
          <Stack direction="row" spacing={1} alignItems="center">
            <CircularProgress size={18} sx={{ color: "#38bdf8" }} />
            <Typography variant="body2" sx={{ color: "var(--sub, #cbd5e1)" }}>
              {translate("Laddar dagligt återköpsutrymme…", "Loading daily buyback capacity…")}
            </Typography>
          </Stack>
        </Box>
      ) : complianceError ? (
        <Box
          sx={{
            mt: 2,
            background: "var(--inset, #252d39)",
            border: "1px solid rgba(248,113,113,0.22)",
            borderRadius: { xs: "14px", md: "16px" },
            mx: 0,
            px: { xs: 1.3, sm: 3, md: 4 },
            py: { xs: 2, md: 2.5 },
          }}
        >
          <Typography variant="body2" sx={{ color: "#fecaca" }}>
            {translate(
              `Kunde inte hämta dagligt återköpsutrymme: ${complianceError}`,
              `Could not load daily buyback capacity: ${complianceError}`
            )}
          </Typography>
        </Box>
      ) : Array.isArray(complianceSeries) && complianceSeries.length > 0 && (
        <Box
          sx={{
            mt: 2,
            background: "var(--inset, #252d39)",
            border: "1px solid rgba(148,163,184,0.18)",
            borderRadius: { xs: "14px", md: "16px" },
            mx: 0,
            px: { xs: 1.3, sm: 3, md: 4 },
            py: { xs: 2, md: 2.5 },
          }}
        >
          <Stack
            direction={{ xs: "column", md: "row" }}
            spacing={1.3}
            alignItems={{ xs: "flex-start", md: "center" }}
            justifyContent="space-between"
            sx={{ mb: 1.5 }}
          >
            <Box>
              <Typography variant="overline" sx={{ color: "var(--sub, #cbd5e1)", letterSpacing: 1.2 }}>
                {translate("Dagligt återköpsutrymme", "Daily buyback capacity")}
              </Typography>
              <Typography variant="body2" sx={{ color: "var(--sub, #cbd5e1)", mt: 0.2 }}>
                {translate(
                  "Faktiska återköp jämfört med 25% av rullande snittvolym senaste 20 handelsdagarna (Yahoo Finance).",
                  "Actual repurchases compared with 25% of the rolling 20-trading-day average volume (Yahoo Finance)."
                )}
              </Typography>
            </Box>
            <Stack direction="row" spacing={0.8} flexWrap="wrap" useFlexGap>
              <Chip
                size="small"
                label={translate(
                  `Senast: ${formatPct(latestCompliance?.utilizationPct)}`,
                  `Latest: ${formatPct(latestCompliance?.utilizationPct)}`
                )}
                sx={{
                  backgroundColor: "rgba(56,189,248,0.12)",
                  color: "#bae6fd",
                  border: "1px solid rgba(56,189,248,0.3)",
                  borderRadius: "999px",
                }}
              />
              <Chip
                size="small"
                label={translate(
                  `Senaste snitt: ${formatPct(recentAverageUtilizationPct)}`,
                  `Recent avg: ${formatPct(recentAverageUtilizationPct)}`
                )}
                sx={{
                  backgroundColor: "rgba(16,185,129,0.12)",
                  color: "#bbf7d0",
                  border: "1px solid rgba(16,185,129,0.3)",
                  borderRadius: "999px",
                }}
              />
              <Chip
                size="small"
                label={translate(
                  `${fmtNum(complianceSummary?.nearLimitDays || 0)} dagar över 90%`,
                  `${fmtNum(complianceSummary?.nearLimitDays || 0)} days above 90%`
                )}
                sx={{
                  backgroundColor: "rgba(245,158,11,0.12)",
                  color: "#fde68a",
                  border: "1px solid rgba(245,158,11,0.3)",
                  borderRadius: "999px",
                }}
              />
            </Stack>
          </Stack>

          <Box sx={{ height: isMobile ? 285 : 330, width: "100%" }}>
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={complianceSeries}
                margin={{ top: 12, right: isMobile ? 4 : 16, left: isMobile ? 0 : 8, bottom: isMobile ? 4 : 8 }}
              >
                <CartesianGrid stroke="rgba(148,163,184,0.14)" strokeDasharray="4 4" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: isMobile ? 10 : 11, fill: "var(--sub, #cbd5e1)" }}
                  tickLine={false}
                  axisLine={{ stroke: "rgba(148,163,184,0.25)" }}
                  interval={complianceXAxisInterval}
                  minTickGap={isMobile ? 18 : 12}
                />
                <YAxis
                  tick={{ fontSize: isMobile ? 10 : 11, fill: "var(--sub, #cbd5e1)" }}
                  tickLine={false}
                  axisLine={{ stroke: "rgba(148,163,184,0.25)" }}
                  width={isMobile ? 42 : 64}
                  tickFormatter={(value) => {
                    if (!Number.isFinite(value)) return "–";
                    if (Math.abs(value) >= 1_000_000) return `${(value / 1_000_000).toLocaleString("sv-SE", { maximumFractionDigits: 1 })}M`;
                    if (Math.abs(value) >= 1_000) return `${(value / 1_000).toLocaleString("sv-SE", { maximumFractionDigits: 0 })}k`;
                    return Number(value).toLocaleString("sv-SE");
                  }}
                />
                <RechartsTooltip
                  cursor={{ fill: "var(--sub, #cbd5e1)" }}
                  contentStyle={{
                    background: "var(--inset, #252d39)",
                    border: "1px solid rgba(96,165,250,0.25)",
                    borderRadius: 12,
                    color: "#f8fafc",
                    boxShadow: "0 18px 40px rgba(2,6,23,0.35)",
                  }}
                  formatter={(value, name) => {
                    if (name === "actualShares") {
                      return [translate(`${formatShares(value)} aktier`, `${formatShares(value)} shares`), translate("Faktiskt", "Actual")];
                    }
                    if (name === "maxAllowedShares") {
                      return [translate(`${formatShares(value)} aktier`, `${formatShares(value)} shares`), translate("Max tillåtet", "Max allowed")];
                    }
                    return [value, name];
                  }}
                  labelFormatter={(_label, payload) => {
                    const row = payload?.[0]?.payload;
                    if (!row) return "";
                    if (row?.forecast) {
                      return translate(
                        `${row.date} · prognos · kapacitet ${formatShares(row.maxAllowedShares)} aktier`,
                        `${row.date} · forecast · capacity ${formatShares(row.maxAllowedShares)} shares`
                      );
                    }
                    return translate(
                      `${row.date} · utnyttjat ${formatPct(row.utilizationPct)} · kvar ${formatShares(row.remainingCapacity)} aktier`,
                      `${row.date} · used ${formatPct(row.utilizationPct)} · ${formatShares(row.remainingCapacity)} shares left`
                    );
                  }}
                />
                <Bar
                  dataKey="actualShares"
                  name="actualShares"
                  fill="#60a5fa"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={isMobile ? 18 : 26}
                />
                <Line
                  type="monotone"
                  dataKey="maxAllowedShares"
                  name="maxAllowedShares"
                  stroke="#a3e635"
                  strokeWidth={2.4}
                  dot={false}
                  connectNulls
                />
              </ComposedChart>
            </ResponsiveContainer>
          </Box>

          <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ mt: 1.2 }}>
            <Typography variant="caption" sx={{ color: "var(--sub, #cbd5e1)" }}>
              {translate("Blå stapel = faktiskt återköp.", "Blue bar = actual repurchase.")}
            </Typography>
            <Typography variant="caption" sx={{ color: "rgba(190,242,100,0.9)" }}>
              {translate("Grön linje = max enligt 25%-regeln.", "Green line = 25% rule maximum.")}
            </Typography>
            <Typography variant="caption" sx={{ color: "rgba(125,211,252,0.88)" }}>
              {translate(
                "Volymkälla: Yahoo Finance dagliga handelsvolymer. Linjen fortsätter framåt med samma 25%-regel.",
                "Volume source: Yahoo Finance daily trading volume. The line continues forward using the same 25% rule."
              )}
            </Typography>
          </Stack>
        </Box>
      )}

    </>
  );
}
