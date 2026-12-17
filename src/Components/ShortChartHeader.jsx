// Keeps the period buttons together when the chart heading wraps.
import { Chip, Stack, Typography } from "@mui/material";

export default function ShortChartHeader({ children, ranges, selected, onChange }) {
  return (
    <Stack direction="row" gap={1} flexWrap="wrap" alignItems="center">
      <Typography sx={{ fontSize: 13, color: "var(--sub)", mr: "auto" }}>{children}</Typography>
      <Stack direction="row" gap={1}>
        {ranges.map((days) => (
          <Chip
            key={days}
            label={`${days}D`}
            size="small"
            aria-pressed={selected === days}
            onClick={() => onChange(days)}
            sx={{
              bgcolor: selected === days ? "var(--sky)" : "var(--soft)",
              color: selected === days ? "var(--bg)" : "var(--sub)",
              fontWeight: 700,
              "&:hover, &:focus-visible": { bgcolor: selected === days ? "var(--sky)" : "var(--edge)" },
            }}
          />
        ))}
      </Stack>
    </Stack>
  );
}
