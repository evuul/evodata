// Summarizes the latest quarter and its key performance indicators.

import { Grid, Box, Typography, Stack, Chip } from "@mui/material";
import { formatPercent } from "./reportPresentation";

export default function ReportQuarterHighlights({ kpiCards }) {
  return (
    <Grid container spacing={2} sx={{ mt: 0.5 }}>
      {kpiCards.map((card) => (
        <Grid item xs={12} sm={6} md={3} key={card.label}>
          <Box
            sx={{
              background: "rgba(15,23,42,0.45)",
              borderRadius: "16px",
              border: "1px solid rgba(148,163,184,0.2)",
              p: 2,
              height: "100%",
              textAlign: "center",
            }}
          >
            <Typography sx={{ color: "rgba(148,163,184,0.75)", fontSize: "0.85rem" }}>
              {card.label}
            </Typography>
            <Typography variant="h6" sx={{ fontWeight: 700 }}>
              {card.value}
            </Typography>
            {(card.qoq != null || card.yoy != null) && (
              <Stack direction="row" spacing={1} sx={{ mt: 0.8, justifyContent: "center" }}>
                {card.qoq != null && (
                  <Chip
                    size="small"
                    label={card.points ? `${card.qoq.toFixed(1)} pp QoQ` : `${formatPercent(card.qoq, 1)} QoQ`}
                    sx={{
                      backgroundColor: card.qoq >= 0 ? "rgba(34,197,94,0.2)" : "rgba(248,113,113,0.2)",
                      color: card.qoq >= 0 ? "#bbf7d0" : "#fecaca",
                    }}
                  />
                )}
                {card.yoy != null && (
                  <Chip
                    size="small"
                    label={card.points ? `${card.yoy.toFixed(1)} pp YoY` : `${formatPercent(card.yoy, 1)} YoY`}
                    sx={{
                      backgroundColor: card.yoy >= 0 ? "rgba(34,197,94,0.2)" : "rgba(248,113,113,0.2)",
                      color: card.yoy >= 0 ? "#bbf7d0" : "#fecaca",
                    }}
                  />
                )}
              </Stack>
            )}
          </Box>
        </Grid>
      ))}
    </Grid>
  );
}
