// Displays voting controls for a quarterly or annual report.

import { Box, Stack, Chip } from "@mui/material";

export default function ReportVoteBar({ id, votes, handleVote }) {
  const data = votes[id] ?? { up: 0, down: 0, userVote: null };
  const voted = Boolean(data.userVote);
  return (
    <Box
      sx={{
        mt: 2.5,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 1.2,
      }}
    >
      <Stack direction="row" spacing={1}>
        <Chip
          label={`👍 ${data.up ?? 0}`}
          onClick={() => handleVote(id, "up")}
          clickable={!voted}
          sx={{
            cursor: voted ? "default" : "pointer",
            backgroundColor: data.userVote === "up" ? "rgba(34,197,94,0.25)" : "rgba(148,163,184,0.12)",
            color: data.userVote === "up" ? "#bbf7d0" : "#e2e8f0",
            fontWeight: 600,
          }}
        />
        <Chip
          label={`👎 ${data.down ?? 0}`}
          onClick={() => handleVote(id, "down")}
          clickable={!voted}
          sx={{
            cursor: voted ? "default" : "pointer",
            backgroundColor: data.userVote === "down" ? "rgba(248,113,113,0.25)" : "rgba(148,163,184,0.12)",
            color: data.userVote === "down" ? "#fecaca" : "#e2e8f0",
            fontWeight: 600,
          }}
        />
      </Stack>
    </Box>
  );
}
