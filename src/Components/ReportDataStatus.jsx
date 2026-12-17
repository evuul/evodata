"use client";

// Reuses source and quality labels for report charts and report-based models.

import { Box, Link } from "@mui/material";
import { useLocale, useTranslate } from "@/context/LocaleContext";
import { buildReportDataStatus } from "@/lib/reportDataStatus";
import DataStatusLine from "./DataStatusLine";

export default function ReportDataStatus({ data, model = false }) {
  const { locale } = useLocale();
  const translate = useTranslate();
  const status = buildReportDataStatus(data, { model });
  if (!status) return null;
  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        flexWrap: "wrap",
        gap: 1,
        px: { xs: 1.5, sm: 2 },
        py: 1,
        "& [role=note]": { pt: 0, mt: 0 },
      }}
    >
      <DataStatusLine status={status} locale={locale} translate={translate} />
      <Link
        href="https://www.evolution.com/investors/financial-publications/reports"
        target="_blank"
        rel="noopener noreferrer"
        sx={{ color: "var(--sky, #82c1ff)", fontSize: 12, display: "inline-flex", py: 0.25 }}
      >
        {translate("Källa: Evolutions rapporter", "Source: Evolution reports")}
      </Link>
    </Box>
  );
}
