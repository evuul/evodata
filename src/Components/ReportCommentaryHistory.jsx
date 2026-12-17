// Renders published commentary from prior quarters.

import { Box, Typography, Stack, Chip } from "@mui/material";
import { formatPublishDate } from "./reportPresentation";

export default function ReportCommentaryHistory({
  translate, previousCommentaryEntries, selectLocalizedList, selectLocalizedValue,
}) {
  return (
    <Box sx={{ mt: 3 }}>
      <Typography variant="h5" sx={{ fontWeight: 800, mb: 1 }}>
        {translate("Tidigare rapportkommentarer", "Previous report commentary")}
      </Typography>
      <Stack spacing={2}>
        {previousCommentaryEntries.map((entry) => {
          const entryDate = formatPublishDate(entry.publishedAt);
          const entryPositives = selectLocalizedList(entry.positives ?? [], entry.positivesEn ?? []);
          const entryNegatives = selectLocalizedList(entry.negatives ?? [], entry.negativesEn ?? []);
          const entryOutlook = selectLocalizedValue(
            entry.outlook ?? "Skriv dina tankar framåt här (t.ex. tillväxt, marginal, guidance).",
            entry.outlookEn ?? "Write your forward-looking view here (growth, margins, guidance)."
          );
          const entryBuybacks = selectLocalizedValue(
            entry.buybacks ?? "Skriv dina tankar om återköp framåt här.",
            entry.buybacksEn ?? "Write your buyback outlook here."
          );

          return (
            <Box
              key={entry.key}
              sx={{
                background: "rgba(15,23,42,0.5)",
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
                    {translate("Kommentar", "Commentary")}
                  </Typography>
                  {entryDate ? (
                    <Chip
                      size="small"
                      label={translate(`Publicerad ${entryDate}`, `Published ${entryDate}`)}
                      sx={{
                        backgroundColor: "rgba(59,130,246,0.18)",
                        color: "#bfdbfe",
                        fontWeight: 600,
                      }}
                    />
                  ) : null}
                </Stack>
                <Typography variant="h5" sx={{ fontWeight: 800 }}>
                  {translate(
                    `Kommentar för ${entry.quarter} ${entry.year}`,
                    `Commentary for ${entry.quarter} ${entry.year}`
                  )}
                </Typography>
              </Stack>

              <Box
                sx={{
                  background: "rgba(15,23,42,0.45)",
                  borderRadius: "18px",
                  border: "1px solid rgba(148,163,184,0.2)",
                  p: { xs: 2, md: 2.8 },
                  textAlign: "left",
                  mt: 1.5,
                }}
              >
                <Stack spacing={2}>
                  <Box>
                    <Typography variant="subtitle1" sx={{ fontWeight: 700, color: "#bbf7d0" }}>
                      {translate("Positivt", "Positives")}
                    </Typography>
                    {entryPositives.length ? (
                      <Stack component="ul" spacing={0.8} sx={{ mt: 1, pl: 2, m: 0 }}>
                        {entryPositives.map((item, idx) => (
                          <Typography
                            component="li"
                            key={`entry-${entry.key}-pos-${idx}`}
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
                    {entryNegatives.length ? (
                      <Stack component="ul" spacing={0.8} sx={{ mt: 1, pl: 2, m: 0 }}>
                        {entryNegatives.map((item, idx) => (
                          <Typography
                            component="li"
                            key={`entry-${entry.key}-neg-${idx}`}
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
                      {entryOutlook}
                    </Typography>
                  </Box>

                  <Box>
                    <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                      {translate("Aktieåterköp framåt", "Buybacks outlook")}
                    </Typography>
                    <Typography sx={{ color: "rgba(226,232,240,0.8)", mt: 0.8, lineHeight: 1.7 }}>
                      {entryBuybacks}
                    </Typography>
                  </Box>
                </Stack>
              </Box>
            </Box>
          );
        })}
      </Stack>
    </Box>
  );
}
