// Shows daily player totals with compact axis labels and full dates on hover.

import ChartBlock from "./ui/ChartBlock";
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

function dateLabel(locale, options) {
  const formatter = new Intl.DateTimeFormat(locale, { timeZone: "UTC", day: "numeric", ...options });
  return (value) => {
    const timestamp = Date.parse(value);
    return Number.isFinite(timestamp) ? formatter.format(timestamp).replace(/\.$/, "") : value;
  };
}

export default function ForecastPlayerChart({ translate, forecastPeriod, qData, isMobile, chartYAxisMax }) {
  const locale = translate("sv-SE", "en-GB");
  const shortDate = dateLabel(locale, { month: "short" });
  const fullDate = dateLabel(locale, { month: "long", year: "numeric" });
  const players = new Intl.NumberFormat(locale);
  const title = translate("Live-spelare över tid", "Live players over time");
  return (
    <ChartBlock
      label={title}
      sx={{ p: { xs: 1, md: 2 }, display: "flex", flexDirection: "column", gap: 1.5 }}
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
          {title} · {labelFromPeriod(forecastPeriod)}
        </Typography>
        <Typography sx={{ color: "var(--sub, #cbd5e1)", fontSize: "0.85rem" }}>
          {qData.length > 0
            ? translate(`${qData.length} uppdateringar`, `${qData.length} updates`)
            : translate("Inväntar live-data", "Waiting for live data")}
        </Typography>
      </Box>

      <Box sx={{ height: isMobile ? 255 : 360 }}>
        {qData.length ? (
          <ResponsiveContainer>
            <AreaChart data={qData} margin={{ top: 10, right: 24, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="playersGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--sky)" stopOpacity={0.5} />
                  <stop offset="100%" stopColor="#0f172a" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="rgba(148,163,184,0.15)" strokeDasharray="4 4" />
              <XAxis
                dataKey="date"
                tickFormatter={shortDate}
                interval="preserveStartEnd"
                minTickGap={isMobile ? 28 : 56}
                tickMargin={10}
                height={36}
                tick={{ fontSize: isMobile ? 11 : 12, fill: "var(--sub, #cbd5e1)" }}
                tickLine={false}
                axisLine={{ stroke: "rgba(148,163,184,0.25)" }}
              />
              <YAxis
                tickFormatter={players.format}
                tick={{ fontSize: isMobile ? 11 : 12, fill: "var(--sub, #cbd5e1)" }}
                tickLine={false}
                axisLine={{ stroke: "rgba(148,163,184,0.25)" }}
                domain={[0, Math.ceil(chartYAxisMax / 10000) * 10000]}
                width={isMobile ? 49 : 62}
              />
              <RechartsTooltip
                labelFormatter={fullDate}
                contentStyle={{
                  background: "var(--inset, #252d39)",
                  border: "1px solid rgba(96,165,250,0.25)",
                  borderRadius: 12,
                  color: "#f8fafc",
                }}
                formatter={(value, _name, { payload }) => {
                  const base = players.format(value);
                  return [
                    translate(`${base} spelare`, `${base} players`),
                    payload.estimated
                      ? translate("Uppskattat dygn", "Estimated day")
                      : payload.partial
                        ? translate("Partiellt dygn", "Partial day")
                        : translate("Live-snitt", "Live average"),
                  ];
                }}
                labelStyle={{ color: "var(--sub, #cbd5e1)" }}
              />
              <Area
                dataKey="players"
                type="monotone"
                stroke="var(--sky)"
                strokeWidth={2.5}
                fill="url(#playersGradient)"
                fillOpacity={1}
                isAnimationActive={false}
                dot={({ cx, cy, payload }) =>
                  payload.estimated || payload.partial ? (
                    <circle
                      key={payload.date}
                      cx={cx}
                      cy={cy}
                      r={3.5}
                      fill={payload.estimated ? "var(--gold)" : "var(--sky)"}
                    />
                  ) : (
                    <g key={payload.date} />
                  )
                }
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
              color: "var(--sub, #cbd5e1)",
            }}
          >
            <Typography>
              {translate("Ingen live-data att visa ännu.", "No live data to display yet.")}
            </Typography>
          </Box>
        )}
      </Box>
    </ChartBlock>
  );
}
