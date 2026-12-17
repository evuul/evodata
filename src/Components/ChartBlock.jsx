// Keeps a chart, its controls and legend on one surface inside the dashboard.
import { Box } from "@mui/material";

export default function ChartBlock({ label, children, sx }) {
  return (
    <Box
      component="section"
      aria-label={label}
      sx={{
        minWidth: 0,
        background: "var(--inset, #252d39)",
        border: "1px solid var(--edge, rgba(148,163,184,0.18))",
        borderRadius: { xs: "12px", md: "16px" },
        p: { xs: 1.25, sm: 2, md: 2.5 },
        ...sx,
      }}
    >
      {children}
    </Box>
  );
}
