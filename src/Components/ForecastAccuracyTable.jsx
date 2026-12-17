// Compares estimated and reported revenue on mobile and desktop.

import {
  Box,
  Typography,
  Stack,
  Chip,
  Grid,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
} from "@mui/material";
import ForecastAccuracySummary from "./ForecastAccuracySummary";
import { formatMillion } from "./forecastPeriods";

const formatErrorPercent = (value) =>
  Number.isFinite(value)
    ? `${value > 0 ? "+" : value < 0 ? "−" : ""}${Math.abs(value).toFixed(1)}%`
    : "–";
const getAccuracyColor = (withinRange) => {
  if (withinRange === true) return "#6ee7b7";
  if (withinRange === false) return "#fca5a5";
  return "rgba(226,232,240,0.85)";
};

export default function ForecastAccuracyTable({ translate, forecastAccuracy, isMobile, accuracyTableRows }) {
  return (
    <Box>
      <Typography variant="h6" sx={{ fontWeight: 700, mb: 1.5 }}>
        {translate("Historisk modellkontroll", "Historical model check")}
      </Typography>
      <Typography sx={{ color: "rgba(148,163,184,0.75)", fontSize: "0.85rem", mb: 2 }}>
        {translate(
          "Jämförelse mot faktisk Live-omsättning. Märkta estimat är dokumenterade; övriga rader är omräknad modellkontroll. Δ = utfall − estimat.",
          "Comparison against actual Live revenue. Marked estimates are documented; other rows are recalculated model checks. Δ = actual − estimate.",
        )}
      </Typography>
      <ForecastAccuracySummary summary={forecastAccuracy} translate={translate} />
      {isMobile ? (
        <Stack spacing={1.2}>
          {accuracyTableRows.length === 0 && (
            <Box sx={{ color: "rgba(148,163,184,0.75)", py: 1.5 }}>
              {translate("Ingen kvartalsdata tillgänglig ännu.", "No quarterly data available yet.")}
            </Box>
          )}
          {accuracyTableRows.map((row) => (
            <Box
              key={row.period}
              sx={{
                borderRadius: "14px",
                border: "1px solid rgba(148,163,184,0.16)",
                background: row.highlight ? "rgba(37,99,235,0.12)" : "rgba(15,23,42,0.45)",
                p: { xs: 1.2, md: 1.6 },
              }}
            >
              <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
                <Stack direction="row" spacing={0.8} alignItems="center">
                  <Typography sx={{ color: "#f8fafc", fontWeight: 700 }}>{row.label}</Typography>
                  {row.documented && <Chip size="small" label={translate("Dokumenterat", "Documented")} sx={{ color: "#bfdbfe", bgcolor: "rgba(59,130,246,0.18)" }} />}
                  {row.partialCoverage && (
                    <Chip
                      size="small"
                      label={translate(
                        `${row.coverageDays} dagar`,
                        `${row.coverageDays} days`
                      )}
                      sx={{
                        height: 20,
                        color: "#fde68a",
                        bgcolor: "rgba(245,158,11,0.12)",
                        fontSize: "0.68rem",
                      }}
                    />
                  )}
                </Stack>
                <Typography sx={{ color: "rgba(226,232,240,0.75)", fontSize: "0.85rem" }}>
                  {row.playersUsed.toLocaleString("sv-SE")} {translate("spelare", "players")}
                </Typography>
              </Stack>
              <Grid container spacing={1}>
                <Grid item xs={3}>
                  <Typography sx={{ color: "rgba(148,163,184,0.75)", fontSize: "0.75rem" }}>
                    {translate("Est.", "Est.")}
                  </Typography>
                  <Typography sx={{ color: "#93c5fd", fontWeight: 700 }}>
                    {formatMillion(row.estimated)}
                  </Typography>
                </Grid>
                <Grid item xs={3}>
                  <Typography sx={{ color: "rgba(148,163,184,0.75)", fontSize: "0.75rem" }}>
                    {translate("Faktisk", "Actual")}
                  </Typography>
                  <Typography sx={{ color: "rgba(226,232,240,0.9)", fontWeight: 700 }}>
                    {formatMillion(row.actual)}
                  </Typography>
                </Grid>
                <Grid item xs={3}>
                  <Typography sx={{ color: "rgba(148,163,184,0.75)", fontSize: "0.75rem" }}>Δ</Typography>
                  <Typography sx={{ color: "rgba(226,232,240,0.85)", fontWeight: 700 }}>
                    {Number.isFinite(row.diff)
                      ? `${row.diff >= 0 ? "+" : "-"}${formatMillion(Math.abs(row.diff))}`
                      : "–"}
                  </Typography>
                </Grid>
                <Grid item xs={3}>
                  <Typography sx={{ color: "rgba(148,163,184,0.75)", fontSize: "0.75rem" }}>
                    {translate("Fel", "Error")}
                  </Typography>
                  <Typography
                    sx={{
                      color: getAccuracyColor(row.withinRange),
                      fontWeight: 700,
                    }}
                  >
                    {formatErrorPercent(row.errorPercent)}
                  </Typography>
                </Grid>
              </Grid>
            </Box>
          ))}
        </Stack>
      ) : (
        <Table size="small" sx={{ minWidth: 360 }}>
          <TableHead>
            <TableRow sx={{ "& th": { color: "rgba(148,163,184,0.75)", fontWeight: 600 } }}>
              <TableCell>{translate("Period", "Period")}</TableCell>
              <TableCell align="right">{translate("Spelare", "Players")}</TableCell>
              <TableCell align="right">{translate("Est.", "Est.")}</TableCell>
              <TableCell align="right">{translate("Faktisk", "Actual")}</TableCell>
              <TableCell align="right">Δ</TableCell>
              <TableCell align="right">{translate("Fel", "Error")}</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {accuracyTableRows.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} sx={{ color: "rgba(148,163,184,0.75)", py: 3 }}>
                  {translate("Ingen kvartalsdata tillgänglig ännu.", "No quarterly data available yet.")}
                </TableCell>
              </TableRow>
            )}
            {accuracyTableRows.map((row) => (
              <TableRow
                key={row.period}
                sx={{
                  backgroundColor: row.highlight ? "rgba(37,99,235,0.12)" : "transparent",
                  "&:last-of-type td": { borderBottom: 0 },
                }}
              >
                <TableCell sx={{ color: "#f8fafc" }}>
                  <Stack direction="row" spacing={0.8} alignItems="center">
                    <span>{row.label}</span>
                    {row.documented && <Chip size="small" label={translate("Dokumenterat", "Documented")} sx={{ color: "#bfdbfe", bgcolor: "rgba(59,130,246,0.18)" }} />}
                    {row.partialCoverage && (
                      <Chip
                        size="small"
                        label={translate(
                          `${row.coverageDays} dagar`,
                          `${row.coverageDays} days`
                        )}
                        sx={{
                          height: 20,
                          color: "#fde68a",
                          bgcolor: "rgba(245,158,11,0.12)",
                          fontSize: "0.68rem",
                        }}
                      />
                    )}
                  </Stack>
                </TableCell>
                <TableCell align="right" sx={{ color: "rgba(226,232,240,0.85)" }}>
                  {row.playersUsed.toLocaleString("sv-SE")}
                </TableCell>
                <TableCell align="right" sx={{ color: "#93c5fd" }}>
                  {formatMillion(row.estimated)}
                </TableCell>
                <TableCell align="right" sx={{ color: "rgba(226,232,240,0.85)" }}>
                  {formatMillion(row.actual)}
                </TableCell>
                <TableCell align="right" sx={{ color: "rgba(226,232,240,0.85)" }}>
                  {Number.isFinite(row.diff)
                    ? `${row.diff >= 0 ? "+" : "-"}${formatMillion(Math.abs(row.diff))}`
                    : "–"}
                </TableCell>
                <TableCell
                  align="right"
                  sx={{
                    color: getAccuracyColor(row.withinRange),
                    fontWeight: 700,
                  }}
                >
                  {formatErrorPercent(row.errorPercent)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Box>
  );
}
