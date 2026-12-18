"use client";

// Blankning-vy för short intelligence-dashboarden.

import ChartRangeHeader from "@/Components/ui/ChartRangeHeader";
import ChartBlock from "@/Components/ui/ChartBlock";
import {
  Box,
  Chip,
  Typography,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
} from "@mui/material";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
} from "recharts";
import { BLANKING_RANGES, formatNumber, formatMillion, fullLabel } from "./useShortIntelligenceModel";

export default function ShortInterestBlankingSection({
  isMobile,
  translate,
  blankingRange,
  setBlankingRange,
  blankingSeries,
  blankingAxisInterval,
  blankingDomain,
  blankingSummary,
  publicPositions,
  publicPositionsError,
  shortSnapshotLoading,
  blankingTooltip,
}) {
  return (
    <Box sx={{ display: "grid", minWidth: 0, gridTemplateColumns: "minmax(0,1fr)", gap: 1.25 }}>
      <ChartBlock
        label={translate("Blankningshistorik", "Short interest history")}
        sx={{ display: "grid", gap: 1, gridTemplateColumns: "minmax(0, 1fr)" }}
      >
        <ChartRangeHeader ranges={BLANKING_RANGES} selected={blankingRange} onChange={setBlankingRange}>
          {translate(
            "FI:s offentliga positioner rapporteras med fördröjning.",
            "Public FI positions are reported with a delay.",
          )}
        </ChartRangeHeader>

        <Box sx={{ height: isMobile ? 270 : "clamp(300px, 42vh, 500px)" }}>
          {blankingSeries.length ? (
            <Box
              sx={{
                width: "100%",
                height: "100%",
              }}
            >
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={blankingSeries} margin={{ top: 10, right: 16, left: 0, bottom: 8 }}>
                  <defs>
                    <linearGradient id="blankingGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--sky)" stopOpacity={0.6} />
                      <stop offset="95%" stopColor="var(--sky)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="rgba(148,163,184,0.15)" strokeDasharray="4 4" />
                  <XAxis
                    dataKey="xLabel"
                    tick={{
                      fontSize: isMobile ? 10 : 12,
                      fill: "var(--sub, #cbd5e1)",
                    }}
                    tickLine={false}
                    axisLine={{ stroke: "rgba(148,163,184,0.25)" }}
                    interval={isMobile ? "preserveStartEnd" : blankingAxisInterval}
                    minTickGap={isMobile ? 14 : 16}
                    height={isMobile ? 34 : 30}
                  />
                  <YAxis
                    tick={{
                      fontSize: isMobile ? 10 : 12,
                      fill: "var(--sub, #cbd5e1)",
                    }}
                    tickLine={false}
                    axisLine={{ stroke: "rgba(148,163,184,0.25)" }}
                    domain={blankingDomain}
                    width={isMobile ? 45 : 56}
                    tickFormatter={(value) =>
                      value.toLocaleString(undefined, { maximumFractionDigits: 2 }) + "%"
                    }
                  />
                  <RechartsTooltip content={blankingTooltip} />
                  <Area
                    type="linear"
                    isAnimationActive={false}
                    dataKey="percent"
                    stroke="var(--sky)"
                    strokeWidth={2.5}
                    fill="url(#blankingGradient)"
                    fillOpacity={1}
                    dot={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </Box>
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
                {translate("Ingen blankningshistorik att visa.", "No short history to display.")}
              </Typography>
            </Box>
          )}
        </Box>
      </ChartBlock>

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: "repeat(2,minmax(0,1fr))",
          gap: 1,
          "& > div": {
            background: "var(--inset)",
            border: "1px solid var(--edge)",
            borderRadius: "12px",
            p: 1.25,
          },
          "& span": { color: "var(--sub)", display: "block", fontSize: 13 },
        }}
      >
        <Box>
          <span>{translate("Uppskattat antal aktier", "Estimated shares")}</span>
          <strong>
            {blankingSummary.totalShares != null ? formatNumber(blankingSummary.totalShares) : "–"}
          </strong>
          <span>{blankingSummary.latestDate && fullLabel(blankingSummary.latestDate)}</span>
        </Box>
        <Box>
          <span>{translate("Beräknad exponering", "Estimated exposure")}</span>
          <strong>
            {blankingSummary.totalValue != null
              ? `${formatMillion(blankingSummary.totalValue / 1_000_000, 1)} MSEK`
              : "–"}
          </strong>
          {blankingSummary.valueDelta != null && (
            <span>
              {blankingSummary.valueDelta >= 0 ? "+" : ""}
              {formatMillion(blankingSummary.valueDelta / 1_000_000, 1)} MSEK {translate("senast", "latest")}
            </span>
          )}
        </Box>
      </Box>

      <Box
        sx={{
          mt: { xs: 1, md: 0.5 },
          borderTop: "1px solid rgba(148,163,184,0.14)",
          pt: { xs: 2, md: 2.5 },
        }}
      >
        <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between" flexWrap="wrap">
          <Box>
            <Typography variant="overline" sx={{ color: "var(--sub, #cbd5e1)", letterSpacing: 1.2 }}>
              {translate("Aktuella positioner", "Current positions")}
            </Typography>
            <Typography sx={{ color: "var(--sub, #cbd5e1)", lineHeight: 1.5, mt: 0.35 }}>
              {translate(
                "Publika blankare över 0,5% från FI:s register.",
                "Public shorts above 0.5% from FI's register.",
              )}
            </Typography>
          </Box>
          {publicPositions.length > 0 && (
            <Chip
              size="small"
              label={translate(
                `${publicPositions.length} publika positioner`,
                `${publicPositions.length} public positions`,
              )}
              sx={{
                backgroundColor: "rgba(96,165,250,0.16)",
                color: "#bfdbfe",
                fontWeight: 500,
              }}
            />
          )}
        </Stack>

        <Box
          sx={{
            mt: 1.5,
            border: "1px solid rgba(148,163,184,0.14)",
            borderRadius: "14px",
            overflow: "hidden",
            background: "var(--inset, #252d39)",
          }}
        >
          {publicPositionsError ? (
            <Box sx={{ p: 2.5, color: "#fca5a5" }}>
              <Typography>{publicPositionsError}</Typography>
            </Box>
          ) : shortSnapshotLoading && !publicPositions.length ? (
            <Box sx={{ p: 2.5, color: "var(--sub, #cbd5e1)" }}>
              <Typography>
                {translate("Hämtar publika positioner...", "Loading public positions...")}
              </Typography>
            </Box>
          ) : publicPositions.length ? (
            <TableContainer sx={{ maxHeight: 420 }}>
              <Table
                stickyHeader
                size="small"
                aria-label={translate("Aktuella positioner", "Current positions")}
              >
                <TableHead>
                  <TableRow>
                    <TableCell
                      sx={{ backgroundColor: "rgba(148,163,184,0.16)", fontWeight: 700, color: "#f8fafc" }}
                    >
                      {translate("Positionsinnehavare", "Holder")}
                    </TableCell>
                    <TableCell
                      sx={{ backgroundColor: "rgba(148,163,184,0.16)", fontWeight: 700, color: "#f8fafc" }}
                    >
                      ISIN
                    </TableCell>
                    <TableCell
                      align="right"
                      sx={{ backgroundColor: "rgba(148,163,184,0.16)", fontWeight: 700, color: "#f8fafc" }}
                    >
                      {translate("Position i procent (%)", "Position in percent (%)")}
                    </TableCell>
                    <TableCell
                      sx={{ backgroundColor: "rgba(148,163,184,0.16)", fontWeight: 700, color: "#f8fafc" }}
                    >
                      {translate("Positionsdatum", "Position date")}
                    </TableCell>
                    <TableCell
                      align="right"
                      sx={{ backgroundColor: "rgba(148,163,184,0.16)", fontWeight: 700, color: "#f8fafc" }}
                    >
                      {translate("Föregående Position (%)", "Previous position (%)")}
                    </TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {publicPositions.map((position) => (
                    <TableRow key={`${position.holder}-${position.positionsDate}-${position.isin}`}>
                      <TableCell sx={{ color: "#f8fafc", fontWeight: 600 }}>{position.holder}</TableCell>
                      <TableCell sx={{ color: "#f8fafc" }}>{position.isin}</TableCell>
                      <TableCell align="right" sx={{ color: "#f8fafc" }}>
                        {position.positionPercentRaw || "–"}
                      </TableCell>
                      <TableCell sx={{ color: "#f8fafc" }}>{position.positionsDate || "–"}</TableCell>
                      <TableCell align="right" sx={{ color: "#f8fafc" }}>
                        {position.previousPositionPercentRaw || "–"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          ) : (
            <Box sx={{ p: 2.5, color: "var(--sub, #cbd5e1)" }}>
              <Typography>
                {translate(
                  "Inga publika blankare över 0,5% just nu.",
                  "No public shorts above 0.5% right now.",
                )}
              </Typography>
            </Box>
          )}
        </Box>
      </Box>
    </Box>
  );
}
