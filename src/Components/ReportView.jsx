"use client";

// Coordinates the current report, annual summary and earlier commentary.

import { useLocale, useTranslate } from "@/context/LocaleContext";
import { useMemo, useRef, useEffect } from "react";
import {
  toSortedReports,
  toSortedQuarterEntries,
  toSortedYearEntries,
  formatPublishDate,
  safeList,
} from "./reportPresentation";
import reportCommentary from "@/app/data/reportCommentary.json";
import yearSummaries from "@/app/data/yearSummaries.json";
import useReportIndicators from "./useReportIndicators";
import { buildSupportUrl } from "@/lib/supportLinks";
import useReportVotes from "./useReportVotes";
import { Box, Stack, Typography, Link, Chip, Divider } from "@mui/material";
import { isLocalReportSourceUrl } from "@/lib/reportUtils";
import ReportQuarterHighlights from "./ReportQuarterHighlights";
import ReportQuarterCommentary from "./ReportQuarterCommentary";
import ReportVoteBar from "./ReportVoteBar";
import ReportAnnualSummary from "./ReportAnnualSummary";
import ReportCommentaryHistory from "./ReportCommentaryHistory";

export default function ReportView({ financialReports }) {
  const { locale } = useLocale();
  const translate = useTranslate();
  const reports = useMemo(
    () => toSortedReports(financialReports?.financialReports),
    [financialReports]
  );
  const latest = reports.at(-1) ?? null;
  const prev = latest ? reports.find((r) => r.index === latest.index - 1) ?? null : null;
  const yoy = latest ? reports.find((r) => r.index === latest.index - 4) ?? null : null;
  const commentaryEntries = useMemo(() => toSortedQuarterEntries(reportCommentary), []);
  const yearSummaryEntries = useMemo(() => toSortedYearEntries(yearSummaries), []);
  const commentary = commentaryEntries.at(-1) ?? null;
  const yearSummary = yearSummaryEntries.at(-1) ?? null;

  const topEntryRef = useRef(null);

  const commentaryKey = commentary ? `${commentary.quarter}-${commentary.year}` : null;
  const summaryYear = yearSummary?.year != null ? String(yearSummary.year) : null;
  const commentaryDate = formatPublishDate(commentary?.publishedAt);
  const yearSummaryDate = formatPublishDate(yearSummary?.publishedAt);
  const yearKpis = yearSummary?.kpis ?? [];
  const { kpiCards, yearKpisWithYoY } = useReportIndicators({ latest, prev, yoy, translate, reports, summaryYear, yearKpis });

  const selectLocalizedValue = (svValue, enValue) => (locale === "en" ? enValue ?? svValue : svValue);
  const selectLocalizedList = (svValue, enValue) => {
    if (locale !== "en") return safeList(svValue);
    return safeList(enValue).length ? safeList(enValue) : safeList(svValue);
  };
  const previousCommentaryEntries = useMemo(
    () =>
      commentaryEntries
        .filter((entry) => entry.key !== commentaryKey)
        .sort((a, b) => b.index - a.index),
    [commentaryEntries, commentaryKey]
  );

  const opinion = {
    positives: selectLocalizedList(commentary?.positives ?? [], commentary?.positivesEn ?? []),
    negatives: selectLocalizedList(commentary?.negatives ?? [], commentary?.negativesEn ?? []),
    outlook: selectLocalizedValue(
      commentary?.outlook ?? "Skriv dina tankar framåt här (t.ex. tillväxt, marginal, guidance).",
      commentary?.outlookEn ?? "Write your forward-looking view here (growth, margins, guidance)."
    ),
    buybacks: selectLocalizedValue(
      commentary?.buybacks ?? "Skriv dina tankar om återköp framåt här.",
      commentary?.buybacksEn ?? "Write your buyback outlook here."
    ),
  };

  const supportMessage = {
    title: translate("Gillar du sidan?", "Enjoy the site?"),
    body: translate(
      "Jag driver sidan på min fritid vid sidan av studierna. Målet är att hålla all statistik och live-tracking gratis för alla. Vill du bidra till serverkostnaderna och bjuda på en kopp kaffe som tack? Det uppskattas enormt!",
      "I run the site in my spare time alongside my studies. The goal is to keep all statistics and live tracking free for everyone. Would you like to help cover server costs and buy a coffee as a thank you? It’s greatly appreciated!"
    ),
    cta: translate("☕ Bjud på en kaffe här", "☕ Buy me a coffee here"),
    href: buildSupportUrl("report_analysis"),
  };

  const yearVoteId = summaryYear ? `year-${summaryYear}` : null;
  const quarterVoteId = commentaryKey;

  const { votes, handleVote } = useReportVotes({ yearVoteId, quarterVoteId });

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("panel") !== "report") return;
    if (!topEntryRef.current) return;
    const handle = window.setTimeout(() => {
      topEntryRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
    return () => window.clearTimeout(handle);
  }, []);

  return (
    <Box
      sx={{
        background: "linear-gradient(135deg, #0f172a, #111c2f)",
        borderRadius: "20px",
        border: "1px solid rgba(148,163,184,0.18)",
        boxShadow: "0 20px 45px rgba(15,23,42,0.45)",
        p: { xs: 2, md: 3 },
        color: "#f8fafc",
      }}
    >
      <Stack spacing={{ xs: 2, md: 3 }} alignItems="center" textAlign="center">
        <Box>
          <Typography variant="overline" sx={{ color: "rgba(148,163,184,0.7)", letterSpacing: 1.2 }}>
            {translate("Rapportkommentar", "Report commentary")}
          </Typography>
        </Box>

        <Box sx={{ width: "100%", maxWidth: 1120 }}>
          <Stack spacing={3}>
            <Box sx={{ textAlign: "center" }} ref={topEntryRef}>
              <Typography variant="h4" sx={{ fontWeight: 800 }}>
                {latest
                  ? translate(
                      `Senaste rapportdata för ${latest.quarter} ${latest.year}`,
                      `Latest report data for ${latest.quarter} ${latest.year}`
                    )
                  : translate("Kommentar", "Commentary")}
              </Typography>
              {isLocalReportSourceUrl(latest?.sourceUrl) && (
                <Link href={latest.sourceUrl} target="_blank" rel="noopener noreferrer" sx={{ display: "inline-block", mt: 1, color: "#93c5fd" }}>
                  {translate("Läs rapporten (PDF)", "Read the report (PDF)")}
                </Link>
              )}
            </Box>

            <Box
              sx={{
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
                    {translate("Kommentar", "Commentary")}
                  </Typography>
                  {commentaryDate ? (
                    <Chip
                      size="small"
                      label={translate(`Publicerad ${commentaryDate}`, `Published ${commentaryDate}`)}
                      sx={{
                        backgroundColor: "rgba(59,130,246,0.18)",
                        color: "#bfdbfe",
                        fontWeight: 600,
                      }}
                    />
                  ) : null}
                </Stack>
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ xs: "flex-start", sm: "center" }}>
                  <Typography variant="h5" sx={{ fontWeight: 800 }}>
                    {commentary
                      ? translate(`Kommentar för ${commentary.quarter} ${commentary.year}`, `Commentary for ${commentary.quarter} ${commentary.year}`)
                      : translate("Kommentar", "Commentary")}
                  </Typography>
                </Stack>
              </Stack>

              <ReportQuarterHighlights kpiCards={kpiCards} />

              <Divider sx={{ borderColor: "rgba(148,163,184,0.2)", my: 2 }} />

              <ReportQuarterCommentary translate={translate} opinion={opinion} />

              {quarterVoteId ? <ReportVoteBar votes={votes} handleVote={handleVote} id={quarterVoteId} /> : null}

              {yearSummary ? (
                <ReportAnnualSummary
                  summaryYear={summaryYear}
                  translate={translate}
                  yearSummaryDate={yearSummaryDate}
                  yearSummary={yearSummary}
                  yearKpisWithYoY={yearKpisWithYoY}
                  yearVoteId={yearVoteId}
                  votes={votes}
                  handleVote={handleVote}
                />

              ) : null}

              {previousCommentaryEntries.length ? (
                <ReportCommentaryHistory
                  translate={translate}
                  previousCommentaryEntries={previousCommentaryEntries}
                  selectLocalizedList={selectLocalizedList}
                  selectLocalizedValue={selectLocalizedValue}
                />

              ) : null}

              <Box
                sx={{
                  mt: 2.5,
                  p: { xs: 2, md: 2.5 },
                  borderRadius: "16px",
                  border: "1px dashed rgba(148,163,184,0.25)",
                  background: "rgba(15,23,42,0.35)",
                  textAlign: "left",
                }}
              >
                <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                  {supportMessage.title}
                </Typography>
                <Typography sx={{ color: "rgba(226,232,240,0.8)", mt: 0.6, lineHeight: 1.6 }}>
                  {supportMessage.body}
                </Typography>
                <Box sx={{ mt: 1 }}>
                  <Typography
                    component="a"
                    href={supportMessage.href}
                    target="_blank"
                    rel="noreferrer"
                    sx={{
                      color: "#7dd3fc",
                      fontWeight: 700,
                      textDecoration: "none",
                      "&:hover": { textDecoration: "underline" },
                    }}
                  >
                    {supportMessage.cta}
                  </Typography>
                </Box>
              </Box>

            </Box>
          </Stack>
        </Box>
      </Stack>
    </Box>
  );
}
