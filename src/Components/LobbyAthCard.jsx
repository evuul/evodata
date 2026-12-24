"use client";

// Displays the all-time high for either lobby using the same dashboard layout.

import { Box, CircularProgress, Stack, Typography } from "@mui/material";
import { overviewCardSx } from "@/lib/liveDashboardPresentation";

export default function LobbyAthCard({ record, loading = false, formatValue, translate }) {
  return (
    <Box
      sx={{ ...overviewCardSx("rgba(96,165,250,0.42)"), width: "100%" }}
    >
      <Typography
        variant="overline"
        sx={{ color: "rgba(191,219,254,0.95)", letterSpacing: 1.2, fontWeight: 600, textAlign: "center" }}
      >
        {translate("Lobbyns ATH", "Lobby ATH")}
      </Typography>
      {loading ? (
        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 1 }}>
          <CircularProgress size={18} sx={{ color: "#93c5fd" }} />
          <Typography variant="body2" sx={{ color: "rgba(191,219,254,0.85)" }}>
            {translate("Hämtar historik…", "Fetching history…")}
          </Typography>
        </Box>
      ) : record ? (
        <>
          <Stack direction="row" spacing={0.9} justifyContent="center" alignItems="center">
            <Box sx={{ width: 10, height: 10, borderRadius: "50%", backgroundColor: "#93c5fd" }} />
            <Typography variant="h4" sx={{ fontWeight: 700 }}>
              {formatValue(record.value)}
            </Typography>
          </Stack>
          <Typography variant="body2" sx={{ color: "var(--sub, #cbd5e1)", textAlign: "center" }}>
            {record.isToday
              ? record.dateLabel
                ? translate(`Ny topp idag (${record.dateLabel})`, `New high today (${record.dateLabel})`)
                : translate("Ny topp idag", "New high today")
              : record.dateLabel
              ? translate(`Uppnåddes ${record.dateLabel}`, `Reached ${record.dateLabel}`)
              : translate("Datum okänt", "Date unknown")}
          </Typography>
        </>
      ) : (
        <Typography variant="body2" sx={{ color: "var(--sub, #cbd5e1)", textAlign: "center" }}>
          {translate("Ingen ATH-data kunde beräknas.", "No ATH data could be calculated.")}
        </Typography>
      )}
    </Box>
  );
}
