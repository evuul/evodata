// Keeps a chart, its controls and legend on one surface inside the dashboard.
import { insetSurface } from "./surfaces";
import { Box } from "@mui/material";

export default function ChartBlock({ label, children, sx }) {
  return (
    <Box
      component="section"
      aria-label={label}
      sx={{
        minWidth: 0,
        ...insetSurface,
        borderRadius: { xs: "12px", md: insetSurface.borderRadius },
        p: { xs: 1.25, sm: 2, md: 2.5 },
        ...sx,
      }}
    >
      {children}
    </Box>
  );
}
