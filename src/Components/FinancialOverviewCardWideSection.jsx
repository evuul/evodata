'use client';

// Full-width deep-dive view for the financial overview card.

import ChartBlock from "@/Components/ui/ChartBlock";
import FinancialToolbar from "./FinancialToolbar";
import { Box, Stack, Typography } from "@mui/material";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  Legend,
  ReferenceDot,
} from "recharts";
import FinancialOverviewCardRegulatedSection from "./FinancialOverviewCardRegulatedSection";
import CashPositionCard from "./CashPositionCard";

export default function FinancialOverviewCardWideSection({
  isMobile,
  translate,
  formatMillion,
  formatMetricValue,
  formatChangeValue,
  formatChangeColor,
  formatShare,
  metricConfigs,
  metricToggleOptions,
  viewToggleOptions,
  chartRangeOptions,
  wideMetric,
  setWideMetric,
  wideViewMode,
  setWideViewMode,
  wideRange,
  setWideRange,
  currentYearProfit,
  latestReport,
  isWideStandardMetric,
  wideSelectedSeries,
  wideChartDomain,
  wideChartTicks,
  wideXAxisTicks,
  formatWideXAxisTick,
  wideGeoSeries,
  wideGeoSnapshot,
  wideProductMixSeries,
  wideProductMixSnapshot,
  wideSummary,
  widePeak,
  wideTrendText,
  regulatedSeries,
  regulatedRelationshipStats,
  regulatedView,
  onChangeRegulatedView,
  regulatedPlotMode,
  onChangeRegulatedPlotMode,
  regulatedChartType,
  onChangeRegulatedChartType,
  regulatedComparison,
  onChangeRegulatedComparison,
  regulatedXAxisKey,
  regulatedXAxisTicks,
  financialReports,
}) {
  const wideGradientId = "wideGradient";

  const renderMetricChart = () => {
    if (wideMetric === "regulated") {
      return (
        <FinancialOverviewCardRegulatedSection
          embedded
          isMobile={isMobile}
          translate={translate}
          formatMillion={formatMillion}
          regulatedSeries={regulatedSeries}
          regulatedRelationshipStats={regulatedRelationshipStats}
          regulatedView={regulatedView}
          onChangeRegulatedView={onChangeRegulatedView}
          regulatedPlotMode={regulatedPlotMode}
          onChangeRegulatedPlotMode={onChangeRegulatedPlotMode}
          regulatedChartType={regulatedChartType}
          onChangeRegulatedChartType={onChangeRegulatedChartType}
          regulatedComparison={regulatedComparison}
          onChangeRegulatedComparison={onChangeRegulatedComparison}
          regulatedXAxisKey={regulatedXAxisKey}
          regulatedXAxisTicks={regulatedXAxisTicks}
        />
      );
    }

    if (wideMetric === "cash") {
      return <CashPositionCard embedded financialReports={financialReports} />;
    }

    if (isWideStandardMetric && wideSelectedSeries.length) {
      const config = metricConfigs[wideMetric];
      const latestPoint = wideSelectedSeries.at(-1);
      return (
        <Box sx={{ height: "100%", minHeight: 0, display: "flex", flexDirection: "column" }}>
          <Stack direction="row" justifyContent="space-between" alignItems="baseline" sx={{ px: 0.5, mb: 0.5 }}>
            <Typography sx={{ color: "var(--sub, #cbd5e1)", fontWeight: 650, fontSize: "0.9rem" }}>
              {config?.label}
            </Typography>
            <Typography sx={{ color: "var(--sub, #cbd5e1)", fontSize: "0.75rem", letterSpacing: 0.5 }}>
              {config?.unit === "€M" ? "MEUR" : config?.unit}
            </Typography>
          </Stack>
          <Box sx={{ flex: 1, minHeight: 0 }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={wideSelectedSeries} margin={{ top: 12, right: 26, left: 0, bottom: 4 }}>
                <defs>
                  <linearGradient id={wideGradientId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={wideMetric === "revenue" ? "var(--sky)" : config?.accent || "var(--sky)"} stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#0f172a" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="rgba(148,163,184,0.16)" strokeDasharray="4 4" />
                <XAxis
                  dataKey="xLabel"
                  ticks={wideXAxisTicks}
                  interval="preserveStartEnd"
                  tickFormatter={formatWideXAxisTick}
                  tick={{ fontSize: isMobile ? 10 : 12, fill: "var(--sub, #cbd5e1)" }}
                  tickLine={false}
                  tickMargin={10}
                  axisLine={{ stroke: "rgba(148,163,184,0.25)" }}
                />
                <YAxis
                  ticks={wideChartTicks}
                  tick={{ fontSize: isMobile ? 10 : 12, fill: "var(--sub, #cbd5e1)" }}
                  tickLine={false}
                  tickMargin={8}
                  width={isMobile ? 45 : 56}
                  axisLine={false}
                  domain={wideChartDomain}
                  tickFormatter={(value) => {
                    const numeric = Number(value);
                    if (!Number.isFinite(numeric)) return "";
                    if (wideMetric === "margin") return `${numeric.toFixed(0)}%`;
                    if (wideMetric === "revenue") return formatMillion(numeric, numeric >= 100 ? 0 : 1);
                    return numeric.toFixed(config?.decimals || 1);
                  }}
                />
                <RechartsTooltip
                  cursor={{ stroke: "rgba(148,163,184,0.38)", strokeDasharray: "4 4" }}
                  contentStyle={{
                    background: "var(--inset, #252d39)",
                    border: `1px solid ${config?.border || "rgba(96,165,250,0.25)"}`,
                    borderRadius: 12,
                    color: "#f8fafc",
                  }}
                  labelFormatter={(_label, payload) => payload?.[0]?.payload?.period || "–"}
                  formatter={(value) => [formatMetricValue(metricConfigs, wideMetric, Number(value)), config?.label]}
                />
                <Area
                  isAnimationActive={false}
                  type="linear"
                  dataKey={config?.valueKey}
                  stroke={wideMetric === "revenue" ? "var(--sky)" : config?.accent || "var(--sky)"}
                  strokeWidth={2.5}
                  fill={`url(#${wideGradientId})`}
                  fillOpacity={1}
                  dot={wideSelectedSeries.length <= 8 ? { r: 3 } : false}
                  activeDot={{ r: 5, strokeWidth: 2, fill: "#0f172a" }}
                />
                {latestPoint && Number.isFinite(latestPoint[config?.valueKey]) && (
                  <ReferenceDot
                    x={latestPoint.xLabel}
                    y={latestPoint[config.valueKey]}
                    r={4.5}
                    fill={wideMetric === "revenue" ? "var(--sky)" : config?.accent || "var(--sky)"}
                    stroke="#dbeafe"
                    strokeWidth={2}
                  />
                )}
              </AreaChart>
            </ResponsiveContainer>
          </Box>
        </Box>
      );
    }

    if (wideMetric === "geo" && wideGeoSeries.length) {
      return (
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={wideGeoSeries} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
            <CartesianGrid stroke="rgba(148,163,184,0.15)" strokeDasharray="4 4" />
            <XAxis
              dataKey="xLabel"
              tick={{ fontSize: isMobile ? 11 : 12, fill: "var(--sub, #cbd5e1)" }}
              tickLine={false}
              axisLine={{ stroke: "rgba(148,163,184,0.25)" }}
              minTickGap={isMobile ? 8 : 16}
            />
            <YAxis
              tick={{ fontSize: isMobile ? 11 : 12, fill: "var(--sub, #cbd5e1)" }}
              tickLine={false}
              axisLine={{ stroke: "rgba(148,163,184,0.25)" }}
              tickFormatter={(value) => formatMillion(value, value >= 100 ? 0 : 1)}
            />
            <RechartsTooltip
              contentStyle={{
                background: "var(--inset, #252d39)",
                border: "1px solid rgba(168,85,247,0.25)",
                borderRadius: 12,
                color: "#f8fafc",
              }}
              labelFormatter={(_label, payload) =>
                payload && payload[0] && payload[0].payload?.period ? payload[0].payload.period : "–"
              }
              formatter={(value, name) => [`${formatMillion(Number(value), Number(value) >= 100 ? 0 : 1)} €M`, name]}
            />
            <Legend verticalAlign="top" height={28} wrapperStyle={{ color: "var(--sub, #cbd5e1)" }} />
            <Area
              type="monotone"
              dataKey="europe"
              name={translate("Europa", "Europe")}
              stroke="#60a5fa"
              fill="#60a5fa44"
              strokeWidth={2}
              stackId="regions-wide"
              dot={false}
            />
            <Area
              type="monotone"
              dataKey="asia"
              name={translate("Asien", "Asia")}
              stroke="#fbbf24"
              fill="#fbbf2444"
              strokeWidth={2}
              stackId="regions-wide"
              dot={false}
            />
            <Area
              type="monotone"
              dataKey="northAmerica"
              name={translate("Nordamerika", "North America")}
              stroke="#34d399"
              fill="#34d39944"
              strokeWidth={2}
              stackId="regions-wide"
              dot={false}
            />
            <Area
              type="monotone"
              dataKey="latAm"
              name={translate("Latinamerika", "Latin America")}
              stroke="#f97316"
              fill="#f9731644"
              strokeWidth={2}
              stackId="regions-wide"
              dot={false}
            />
            <Area
              type="monotone"
              dataKey="other"
              name={translate("Övrigt", "Other")}
              stroke="#a855f7"
              fill="#a855f744"
              strokeWidth={2}
              stackId="regions-wide"
              dot={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      );
    }

    if (wideMetric === "productMix" && wideProductMixSeries.length) {
      return (
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={wideProductMixSeries} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
            <CartesianGrid stroke="rgba(148,163,184,0.15)" strokeDasharray="4 4" />
            <XAxis
              dataKey="xLabel"
              tick={{ fontSize: isMobile ? 11 : 12, fill: "var(--sub, #cbd5e1)" }}
              tickLine={false}
              axisLine={{ stroke: "rgba(148,163,184,0.25)" }}
              minTickGap={isMobile ? 8 : 16}
            />
            <YAxis
              tick={{ fontSize: isMobile ? 11 : 12, fill: "var(--sub, #cbd5e1)" }}
              tickLine={false}
              axisLine={{ stroke: "rgba(148,163,184,0.25)" }}
              tickFormatter={(value) => formatMillion(value, value >= 100 ? 0 : 1)}
            />
            <RechartsTooltip
              contentStyle={{
                background: "var(--inset, #252d39)",
                border: "1px solid rgba(56,189,248,0.25)",
                borderRadius: 12,
                color: "#f8fafc",
              }}
              labelFormatter={(_label, payload) =>
                payload && payload[0] && payload[0].payload?.period ? payload[0].payload.period : "–"
              }
              formatter={(value, name) => [`${formatMillion(Number(value), Number(value) >= 100 ? 0 : 1)} €M`, name]}
            />
            <Legend verticalAlign="top" height={28} wrapperStyle={{ color: "var(--sub, #cbd5e1)" }} />
            <Area
              type="monotone"
              dataKey="liveCasino"
              name={translate("Live Casino", "Live Casino")}
              stroke="#38bdf8"
              fill="#38bdf844"
              strokeWidth={2.2}
              stackId="products-wide"
              dot={false}
            />
            <Area
              type="monotone"
              dataKey="rng"
              name={translate("RNG", "RNG")}
              stroke="#f87171"
              fill="#f8717144"
              strokeWidth={2.2}
              stackId="products-wide"
              dot={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      );
    }

    return (
      <Box
        sx={{
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "var(--sub, #cbd5e1)",
        }}
      >
        <Typography>{translate("Ingen data att visualisera för valt läge.", "No data for selected view.")}</Typography>
      </Box>
    );
  };

  const embedded = wideMetric === "cash" || wideMetric === "regulated";
  const profit = Number.isFinite(currentYearProfit)
    ? [translate("Ack. vinst","YTD profit"), latestReport?.quarter, latestReport?.year, "·", formatMillion(currentYearProfit, 1), "MEUR"].filter(Boolean).join(" ")
    : null;
  return (
    <Box sx={{ width: "100%", minWidth: 0, px: {xs:1.25,sm:2}, pb:2 }}>
      <FinancialToolbar metrics={metricToggleOptions} metric={[wideMetric,setWideMetric]}
        ranges={chartRangeOptions} range={[wideRange,setWideRange]}
        modes={viewToggleOptions} mode={[wideViewMode,setWideViewMode]} profit={profit} />
      {embedded ? renderMetricChart() : (
        <ChartBlock label={translate("Finansiell utveckling", "Financial trends")}>
          <Box sx={{ height: { xs: 265, sm: "clamp(290px, 43vh, 500px)" } }}>
            {renderMetricChart()}
          </Box>
        </ChartBlock>
      )}

            {wideMetric === "geo" && wideGeoSnapshot?.regions?.length ? (
              <Box sx={{ mt: { xs: 1.5, md: 2 } }}>
                <Box
                  sx={{
                    display: "grid",
                    gridTemplateColumns: { xs: "1fr 1fr", md: "repeat(4, minmax(0, 1fr))" },
                    gap: { xs: 1, md: 1.5 },
                  }}
                >
                  {wideGeoSnapshot.regions.slice(0, 4).map((region) => (
                    <Box
                      key={`wide-geo-inline-${region.key}`}
                      sx={{
                        background: "rgba(59,130,246,0.08)",
                        borderRadius: "14px",
                        border: "1px solid rgba(96,165,250,0.25)",
                        p: {xs:1.1,sm:1.6},
                      }}
                    >
                      <Typography
                        sx={{
                          color: "var(--sub, #cbd5e1)",
                          fontSize: "0.75rem",
                          letterSpacing: 0.6,
                          textTransform: "uppercase",
                        }}
                      >
                        {region.label}
                      </Typography>
                      <Typography variant="h6" sx={{ fontWeight: 700 }}>
                        {`${formatMillion(region.value, region.value >= 100 ? 0 : 1)} €M`}
                      </Typography>
                      <Typography sx={{ color: "var(--sub, #cbd5e1)", fontSize: "0.8rem" }}>
                        {formatShare(region.share)}
                      </Typography>
                    </Box>
                  ))}
                </Box>
              </Box>
            ) : wideMetric === "productMix" && wideProductMixSnapshot ? (
              <Box sx={{ mt: { xs: 1.5, md: 2 } }}>
                <Box
                  sx={{
                    display: "grid",
                    gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
                    gap: { xs: 1, md: 1.5 },
                  }}
                >
                  <Box
                    sx={{
                      background: "rgba(56,189,248,0.12)",
                      borderRadius: "14px",
                      border: "1px solid rgba(56,189,248,0.25)",
                      p: {xs:1.1,sm:1.6},
                    }}
                  >
                    <Typography
                      sx={{
                        color: "var(--sub, #cbd5e1)",
                        fontSize: "0.75rem",
                        letterSpacing: 0.6,
                        textTransform: "uppercase",
                      }}
                    >
                      {translate("Live Casino", "Live Casino")}
                    </Typography>
                    <Typography variant="h6" sx={{ fontWeight: 700 }}>
                      {`${formatMillion(wideProductMixSnapshot.live, wideProductMixSnapshot.live >= 100 ? 0 : 1)} €M`}
                    </Typography>
                    <Typography sx={{ color: "var(--sub, #cbd5e1)", fontSize: "0.8rem" }}>
                      {formatShare(wideProductMixSnapshot.liveShare)}
                    </Typography>
                  </Box>
                  <Box
                    sx={{
                      background: "rgba(248,113,113,0.12)",
                      borderRadius: "14px",
                      border: "1px solid rgba(248,113,113,0.25)",
                      p: {xs:1.1,sm:1.6},
                    }}
                  >
                    <Typography
                      sx={{
                        color: "var(--sub, #cbd5e1)",
                        fontSize: "0.75rem",
                        letterSpacing: 0.6,
                        textTransform: "uppercase",
                      }}
                    >
                      {translate("RNG", "RNG")}
                    </Typography>
                    <Typography variant="h6" sx={{ fontWeight: 700 }}>
                      {`${formatMillion(wideProductMixSnapshot.rng, wideProductMixSnapshot.rng >= 100 ? 0 : 1)} €M`}
                    </Typography>
                    <Typography sx={{ color: "var(--sub, #cbd5e1)", fontSize: "0.8rem" }}>
                      {formatShare(wideProductMixSnapshot.rngShare)}
                    </Typography>
                  </Box>
                </Box>
              </Box>
            ) : isWideStandardMetric ? (
              <Box sx={{ mt: { xs: 1.5, md: 2 } }}>
                <Box
                  sx={{
                    display: "grid",
                    gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", md: "repeat(4, minmax(0, 1fr))" },
                    gap: { xs: 1, md: 1.5 },
                  }}
                >
                  <Box
                    sx={{
                      background: "var(--inset, #252d39)",
                      borderRadius: "14px",
                      border: "1px solid rgba(96,165,250,0.25)",
                      p: {xs:1.1,sm:1.6},
                    }}
                  >
                    <Typography sx={{ color: "var(--sub, #cbd5e1)", fontSize: "0.75rem", textTransform: "uppercase", letterSpacing: 0.6 }}>
                      {translate("Senaste", "Latest")}
                    </Typography>
                    <Typography variant="h6" sx={{ fontWeight: 700 }}>
                      {wideSummary.latest != null
                        ? formatMetricValue(metricConfigs, wideMetric, wideSummary.latest)
                        : "—"}
                    </Typography>
                    {wideSummary.latestLabel && (
                      <Typography sx={{ color: "var(--sub, #cbd5e1)", fontSize: "0.8rem" }}>
                        {wideSummary.latestLabel}
                      </Typography>
                    )}
                  </Box>
                  <Box
                    sx={{
                      background: "var(--inset, #252d39)",
                      borderRadius: "14px",
                      border: `1px solid ${formatChangeColor(wideSummary.qoq)}55`,
                      p: {xs:1.1,sm:1.6},
                    }}
                  >
                    <Typography sx={{ color: "var(--sub, #cbd5e1)", fontSize: "0.75rem", textTransform: "uppercase", letterSpacing: 0.6 }}>
                      {wideViewMode === "quarterly" && wideMetric !== "dividend"
                        ? "QoQ"
                        : translate("Förändring", "Change")}
                    </Typography>
                    <Typography
                      variant="h6"
                      sx={{ fontWeight: 700, color: formatChangeColor(wideSummary.qoq) }}
                    >
                      {wideSummary.qoq != null
                        ? formatChangeValue(metricConfigs, wideMetric, wideSummary.qoq, "", translate).replace(/\s$/, "")
                        : "—"}
                    </Typography>
                    {wideSummary.previousLabel && (
                      <Typography sx={{ color: "var(--sub, #cbd5e1)", fontSize: "0.8rem" }}>
                        {translate("Mot", "vs")}: {wideSummary.previousLabel}
                      </Typography>
                    )}
                  </Box>
                  <Box
                    sx={{
                      background: "var(--inset, #252d39)",
                      borderRadius: "14px",
                      border: `1px solid ${formatChangeColor(wideSummary.yoy)}55`,
                      p: {xs:1.1,sm:1.6},
                    }}
                  >
                    <Typography sx={{ color: "var(--sub, #cbd5e1)", fontSize: "0.75rem", textTransform: "uppercase", letterSpacing: 0.6 }}>
                      {wideViewMode === "quarterly" && wideMetric !== "dividend"
                        ? "YoY"
                        : metricConfigs[wideMetric]?.changeMode === "points"
                        ? translate("3 år", "3 years")
                        : translate("3 år CAGR", "3Y CAGR")}
                    </Typography>
                    <Typography
                      variant="h6"
                      sx={{ fontWeight: 700, color: formatChangeColor(wideSummary.yoy) }}
                    >
                      {wideSummary.yoy != null
                        ? formatChangeValue(metricConfigs, wideMetric, wideSummary.yoy, "", translate).replace(/\s$/, "")
                        : "—"}
                    </Typography>
                    {wideSummary.yoyLabel && (
                      <Typography sx={{ color: "var(--sub, #cbd5e1)", fontSize: "0.8rem" }}>
                        {translate("Mot", "vs")}: {wideSummary.yoyLabel}
                      </Typography>
                    )}
                  </Box>
                  <Box
                    sx={{
                      background: "var(--inset, #252d39)",
                      borderRadius: "14px",
                      border: "1px solid rgba(96,165,250,0.25)",
                      p: {xs:1.1,sm:1.6},
                    }}
                  >
                    <Typography sx={{ color: "var(--sub, #cbd5e1)", fontSize: "0.75rem", textTransform: "uppercase", letterSpacing: 0.6 }}>
                      {translate("Högsta", "High")}
                    </Typography>
                    <Typography variant="h6" sx={{ fontWeight: 700 }}>
                      {widePeak?.value != null
                        ? formatMetricValue(metricConfigs, wideMetric, widePeak.value)
                        : "—"}
                    </Typography>
                    <Typography sx={{ color: "var(--sub, #cbd5e1)", fontSize: "0.8rem" }}>
                      {widePeak?.period
                        ? `${widePeak.period}${
                            widePeak.distance != null
                              ? ` • ${formatChangeValue(metricConfigs, wideMetric, widePeak.distance, "", translate)} ${translate(
                                  "från toppen",
                                  "from high"
                                )}`
                              : ""
                          }`
                        : "—"}
                    </Typography>
                  </Box>
                </Box>
                <Typography sx={{ color: "var(--sub, #cbd5e1)", fontSize: "0.9rem", mt: { xs: 1, md: 1.5 } }}>
                  {wideTrendText}
                </Typography>
              </Box>
            ) : null}
    </Box>
  );
}
