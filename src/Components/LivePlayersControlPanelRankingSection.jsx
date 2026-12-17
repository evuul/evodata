"use client";

// Ranking section for the live players control panel.

import GameLabel from "./GameLabel";
import React from "react";
import { Box, Chip, Stack, Typography } from "@mui/material";

export default function LivePlayersControlPanelRankingSection({
  rankingRows,
  overviewLoading,
  numberFormatter,
  translate,
}) {
  return (
    <Box
      sx={{
        background: "var(--inset, #252d39)",
        borderRadius: "16px",
        border: "1px solid rgba(148,163,184,0.18)",
        p: { xs: 2, md: 2.5 },
        display: "flex",
        flexDirection: "column",
        gap: 1.5,
      }}
    >
      <Stack
        direction={{ xs: "column", md: "row" }}
        justifyContent="space-between"
        alignItems={{ xs: "flex-start", md: "center" }}
        spacing={1.5}
      >
        <Typography variant="overline" sx={{ color: "var(--sub, #cbd5e1)", letterSpacing: 1.2, fontWeight: 600 }}>
          {translate("Ranking", "Ranking")}
        </Typography>
        <Typography variant="caption" sx={{ color: "var(--sub, #cbd5e1)" }}>
          {overviewLoading
            ? translate("Uppdaterar ranking…", "Updating ranking…")
            : translate(`${rankingRows.length} spel listade`, `${rankingRows.length} games listed`)}
        </Typography>
      </Stack>
      <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
        {rankingRows.map((row, index) => (
          <Stack
            key={row.slug}
            direction="row"
            alignItems="center"
            justifyContent="space-between"
            sx={{
              background: "var(--inset, #252d39)",
              borderRadius: "12px",
              border: `1px solid ${row.color}33`,
              p: { xs: 1.25, sm: "12px 16px" },
              gap: 1,
              minWidth: 0,
            }}
          >
            <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0 }}>
              <Box sx={{ width: 8, height: 8, borderRadius: "50%", backgroundColor: row.color, flexShrink: 0 }} />
              <Typography sx={{ color: "#f8fafc", fontWeight: 600, overflowWrap: "anywhere" }}>
                #{index + 1} <GameLabel id={row.slug}>{row.label}</GameLabel>
              </Typography>
            </Stack>
            {row.stuck ? (
              <Stack spacing={0.35} alignItems="flex-end">
                <Chip
                  size="small"
                  label={translate(
                    `Stuck ${Number.isFinite(row.stuckDays) ? `${row.stuckDays}d` : ""}`.trim(),
                    `Stuck ${Number.isFinite(row.stuckDays) ? `${row.stuckDays}d` : ""}`.trim()
                  )}
                  sx={{
                    backgroundColor: "rgba(120,53,15,0.28)",
                    color: "#fbbf24",
                    border: "1px solid rgba(251,191,36,0.4)",
                    borderRadius: "999px",
                    fontWeight: 700,
                  }}
                />
                <Typography variant="caption" sx={{ color: "rgba(251,191,36,0.8)" }}>
                  {translate("Siffran dold", "Value hidden")}
                </Typography>
              </Stack>
            ) : (
              <Typography sx={{ color: "var(--sub, #cbd5e1)", fontWeight: 600, flexShrink: 0 }}>
                {numberFormatter.format(row.avgPlayers)}
              </Typography>
            )}
          </Stack>
        ))}
        {rankingRows.length === 0 && (
          <Typography sx={{ color: "var(--sub, #cbd5e1)", textAlign: "center", py: 2 }}>
            {translate("Ingen rankingdata tillgänglig.", "No ranking data available.")}
          </Typography>
        )}
      </Box>
    </Box>
  );
}
