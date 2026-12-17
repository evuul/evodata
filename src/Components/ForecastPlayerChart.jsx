// Plots quarterly player totals and the forecast accuracy breakdown.

import { Box, Typography } from "@mui/material";
import { labelFromPeriod } from "./forecastPeriods";
import {
  ResponsiveContainer,
  AreaChart,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  Area,
} from "recharts";
import RevenueForecastOutcome from "./RevenueForecastOutcome";
import ForecastAccuracyTable from "./ForecastAccuracyTable";

export default function ForecastPlayerChart({
  translate, forecastPeriod, qData, isMobile, chartYAxisMax, latestForecastOutcome,
  forecastAccuracy, accuracyTableRows,
}) {
  return (
    <Box
      sx={{
        background: "rgba(15,23,42,0.55)",
        borderRadius: "16px",
        border: "1px solid rgba(148,163,184,0.18)",
        p: { xs: 1.25, md: 3 },
        mt: { xs: 2, md: 4 },
        display: "flex",
        flexDirection: "column",
        gap: { xs: 1.5, md: 3 },
      }}
    >
      <Box
        sx={{
          display: "flex",
          alignItems: "baseline",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 1.5,
        }}
      >
        <Typography variant="h6" sx={{ fontWeight: 700, fontSize: { xs: "1.05rem", md: "1.25rem" } }}>
          {translate("Live-spelare över tid", "Live players over time")} · {labelFromPeriod(forecastPeriod)}
        </Typography>
        <Typography sx={{ color: "rgba(148,163,184,0.75)", fontSize: "0.85rem" }}>
          {qData.length > 0
            ? translate(`${qData.length} uppdateringar`, `${qData.length} updates`)
            : translate("Inväntar live-data", "Waiting for live data")}
        </Typography>
      </Box>

      <Box sx={{ height: isMobile ? 220 : 320 }}>
        {qData.length ? (
          <ResponsiveContainer>
            <AreaChart data={qData} margin={{ top: 10, right: 16, left: -10, bottom: 0 }}>
              <defs>
                <linearGradient id="playersGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#3182ce" stopOpacity={0.5} />
                  <stop offset="100%" stopColor="#0f172a" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="rgba(148,163,184,0.15)" strokeDasharray="4 4" />
              <XAxis
                dataKey="date"
                tick={{ fontSize: isMobile ? 11 : 12, fill: "rgba(148,163,184,0.75)" }}
                tickLine={false}
                axisLine={{ stroke: "rgba(148,163,184,0.25)" }}
              />
              <YAxis
                tick={{ fontSize: isMobile ? 11 : 12, fill: "rgba(148,163,184,0.75)" }}
                tickLine={false}
                axisLine={{ stroke: "rgba(148,163,184,0.25)" }}
                domain={[0, chartYAxisMax]}
                width={isMobile ? 40 : 48}
              />
              <RechartsTooltip
                contentStyle={{
                  background: "rgba(15,23,42,0.9)",
                  border: "1px solid rgba(96,165,250,0.25)",
                  borderRadius: 12,
                  color: "#f8fafc",
                }}
                formatter={(value, _name, { payload }) => {
                  const base = Number(value).toLocaleString("sv-SE");
                  return [
                    translate(`${base} spelare`, `${base} players`),
                    translate("Live-snitt", "Live average"),
                  ];
                }}
                labelStyle={{ color: "rgba(226,232,240,0.75)" }}
              />
              <Area
                dataKey="players"
                type="monotone"
                stroke="#60a5fa"
                strokeWidth={2.5}
                fill="url(#playersGradient)"
                fillOpacity={1}
                animationDuration={900}
                isAnimationActive
                dot={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <Box
            sx={{
              height: "100%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "rgba(148,163,184,0.65)",
            }}
          >
            <Typography>{translate("Ingen live-data att visa ännu.", "No live data to display yet.")}</Typography>
          </Box>
        )}
      </Box>

      <RevenueForecastOutcome outcome={latestForecastOutcome} translate={translate} />

      {/* Tabell */}
      <ForecastAccuracyTable
        translate={translate}
        forecastAccuracy={forecastAccuracy}
        isMobile={isMobile}
        accuracyTableRows={accuracyTableRows}
      />

    </Box>
  );
}
