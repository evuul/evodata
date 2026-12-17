// Shows annual commentary and year-on-year KPIs.

import { Box, Typography, Stack, Chip, Grid } from "@mui/material";
import { formatUnitValue, formatPercent } from "./reportPresentation";
import ReportVoteBar from "./ReportVoteBar";

export default function ReportAnnualSummary({
  summaryYear, translate, yearSummaryDate, yearSummary, yearKpisWithYoY, yearVoteId,
  votes, handleVote,
}) {
  return (
    <Box sx={{ mt: 3 }}>
      <Box sx={{ textAlign: "center" }}>
        <Typography variant="h4" sx={{ fontWeight: 800 }}>
          {summaryYear
            ? translate(
                `Summering av helåret ${summaryYear}`,
                `Full-year ${summaryYear} summary`
              )
            : translate("Kommentar", "Commentary")}
        </Typography>
      </Box>
      <Box
        sx={{
          mt: 1.5,
          background: "rgba(15,23,42,0.55)",
          borderRadius: "20px",
          border: "1px solid rgba(148,163,184,0.2)",
          p: { xs: 2, md: 3 },
          textAlign: "left",
        }}
      >
        <Stack spacing={0.6}>
          <Stack
            direction="row"
            spacing={1}
            alignItems="center"
            justifyContent="space-between"
          >
            <Typography variant="overline" sx={{ color: "rgba(148,163,184,0.7)", letterSpacing: 1.1 }}>
              {translate("Helårssummering", "Full-year summary")}
            </Typography>
            {yearSummaryDate ? (
              <Chip
                size="small"
                label={translate(`Publicerad ${yearSummaryDate}`, `Published ${yearSummaryDate}`)}
                sx={{
                  backgroundColor: "rgba(99,102,241,0.18)",
                  color: "#c7d2fe",
                  fontWeight: 600,
                }}
              />
            ) : null}
          </Stack>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ xs: "flex-start", sm: "center" }}>
            <Typography variant="h5" sx={{ fontWeight: 800 }}>
              {translate(
                `Summering av helåret ${summaryYear}: ${yearSummary.title}`,
                yearSummary.titleEn
                  ? yearSummary.titleEn
                  : `Full-year ${summaryYear} summary: ${yearSummary.title}`
              )}
            </Typography>
          </Stack>
        </Stack>

        {yearKpisWithYoY.length ? (
          <Grid container spacing={2} sx={{ mt: 1 }}>
            {yearKpisWithYoY.map((kpi, idx) => (
              <Grid item xs={12} sm={6} md={4} key={`year-kpi-${idx}`}>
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
                    {kpi.displayLabel ?? kpi.label}
                  </Typography>
                  <Typography variant="h6" sx={{ fontWeight: 700 }}>
                    {formatUnitValue(kpi.value, kpi.unit)}
                  </Typography>
                  {kpi?.yoy != null ? (
                    <Stack direction="row" spacing={1} sx={{ mt: 0.8, justifyContent: "center" }}>
                      <Chip
                        size="small"
                        label={
                          kpi.points
                            ? `${kpi.yoy.toFixed(1)} pp YoY`
                            : `${formatPercent(kpi.yoy, 1)} YoY`
                        }
                        sx={{
                          backgroundColor: kpi.yoy >= 0 ? "rgba(34,197,94,0.2)" : "rgba(248,113,113,0.2)",
                          color: kpi.yoy >= 0 ? "#bbf7d0" : "#fecaca",
                        }}
                      />
                    </Stack>
                  ) : null}
                </Box>
              </Grid>
            ))}
          </Grid>
        ) : null}

        <Stack spacing={1.6} sx={{ mt: 2 }}>
          {(yearSummary.sections ?? []).map((section, idx) => (
            <Box key={`year-${idx}`}>
              <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                {translate(section.heading, section.headingEn || section.heading)}
              </Typography>
              <Typography sx={{ color: "rgba(226,232,240,0.82)", mt: 0.6, lineHeight: 1.7 }}>
                {translate(section.body, section.bodyEn || section.body)}
              </Typography>
            </Box>
          ))}
        </Stack>
        {yearVoteId ? <ReportVoteBar votes={votes} handleVote={handleVote} id={yearVoteId} /> : null}
      </Box>
    </Box>
  );
}
