// Displays management commentary and observations for the quarter.

import { Box, Stack, Typography } from "@mui/material";

export default function ReportQuarterCommentary({ translate, opinion }) {
  return (
    <Box
      sx={{
        background: "rgba(15,23,42,0.45)",
        borderRadius: "18px",
        border: "1px solid rgba(148,163,184,0.2)",
        p: { xs: 2, md: 2.8 },
        textAlign: "left",
      }}
    >
      <Stack spacing={2}>
        <Box>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, color: "#bbf7d0" }}>
            {translate("Positivt", "Positives")}
          </Typography>
          {opinion.positives.length ? (
            <Stack component="ul" spacing={0.8} sx={{ mt: 1, pl: 2, m: 0 }}>
              {opinion.positives.map((item, idx) => (
                <Typography
                  component="li"
                  key={`pos-${idx}`}
                  sx={{ color: "rgba(226,232,240,0.86)", lineHeight: 1.6 }}
                >
                  {item}
                </Typography>
              ))}
            </Stack>
          ) : (
            <Typography sx={{ color: "rgba(226,232,240,0.65)", mt: 1 }}>
              {translate("Ingen text angiven.", "No text provided.")}
            </Typography>
          )}
        </Box>

        <Box>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, color: "#fecaca" }}>
            {translate("Negativt", "Negatives")}
          </Typography>
          {opinion.negatives.length ? (
            <Stack component="ul" spacing={0.8} sx={{ mt: 1, pl: 2, m: 0 }}>
              {opinion.negatives.map((item, idx) => (
                <Typography
                  component="li"
                  key={`neg-${idx}`}
                  sx={{ color: "rgba(226,232,240,0.86)", lineHeight: 1.6 }}
                >
                  {item}
                </Typography>
              ))}
            </Stack>
          ) : (
            <Typography sx={{ color: "rgba(226,232,240,0.65)", mt: 1 }}>
              {translate("Ingen text angiven.", "No text provided.")}
            </Typography>
          )}
        </Box>

        <Box>
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
            {translate("Tankar framåt", "Outlook")}
          </Typography>
          <Typography sx={{ color: "rgba(226,232,240,0.8)", mt: 0.8, lineHeight: 1.7 }}>
            {opinion.outlook}
          </Typography>
        </Box>

        <Box>
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
            {translate("Aktieåterköp framåt", "Buybacks outlook")}
          </Typography>
          <Typography sx={{ color: "rgba(226,232,240,0.8)", mt: 0.8, lineHeight: 1.7 }}>
            {opinion.buybacks}
          </Typography>
        </Box>
      </Stack>
    </Box>
  );
}
