// Displays one formatted value with an optional label and explanation.
import { Box, Typography } from "@mui/material";
import { insetSurface } from "./surfaces";

export default function MetricCard({ label, value, helper, color = "var(--ink)", sx = {}, testId }) {
  return (
    <Box sx={{ ...insetSurface, p: { xs: 1.25, sm: 2 }, height: "100%", ...sx }}>
      <Typography variant="caption" sx={{ color: "var(--sub, #cbd5e1)" }}>
        {label}
      </Typography>
      <Typography
        data-testid={testId}
        variant="h6"
        sx={{
          color,
          fontWeight: 800,
          mt: 0.35,
          fontSize: { xs: 16, sm: 20 },
          fontVariantNumeric: "tabular-nums",
        }}
      >
        {value}
      </Typography>
      {helper && (
        <Typography variant="caption" sx={{ color: "var(--sub, #cbd5e1)", display: "block", mt: 0.45 }}>
          {helper}
        </Typography>
      )}
    </Box>
  );
}
