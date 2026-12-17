// Displays weekly repurchases, estimates and mandate progress.

import { Box, Stack, Typography, CircularProgress, Divider, Button } from "@mui/material";
import { fmtNum, fmtPercent } from "./buybackDisplay";

export default function BuybackWeeklySummary({
  translate, loading, weekNow, weekNowPercentOfShares, avgDaily,
  setShowWeeklyEstimate, showWeeklyEstimate, weeklyBuybackEstimate, weekPrev,
  weekPrevPercentOfShares, stats,
}) {
  return (
    <Box
      sx={{
        mt: 2,
        background: 'rgba(15,23,42,0.55)',
        border: '1px solid rgba(148,163,184,0.18)',
        borderRadius: { xs: '14px', md: '16px' },
        mx: { xs: -3, sm: -3, md: -4 },
        px: { xs: 1, sm: 3, md: 4 },
        py: { xs: 2, md: 2.5 },
      }}
    >
      <Stack
        direction={{ xs: 'column', lg: 'row' }}
        spacing={{ xs: 1.4, lg: 3 }}
        alignItems="stretch"
        justifyContent="space-between"
        sx={{ width: '100%' }}
      >
        <Box
          sx={{
            flex: '1 1 0',
            minWidth: { xs: '100%', lg: 440 },
            background: 'rgba(15,23,42,0.45)',
            borderRadius: { xs: '14px', md: '16px' },
            border: '1px solid rgba(148,163,184,0.18)',
            p: { xs: 1.4, md: 2 },
          }}
        >
          <Typography
            variant="overline"
            sx={{
              color: 'rgba(148,163,184,0.85)',
              letterSpacing: 1.2,
              fontWeight: 600,
              display: 'block',
              textAlign: { xs: 'left', lg: 'center' },
            }}
          >
            {translate('Denna vecka', 'This week')}
          </Typography>
          {loading ? (
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: { xs: 'flex-start', lg: 'center' },
                gap: 1,
                minHeight: 90,
              }}
            >
              <CircularProgress size={18} sx={{ color: '#38bdf8' }} />
              <Typography variant="body2" sx={{ color: 'rgba(148,163,184,0.75)' }}>
                {translate('Hämtar…', 'Fetching…')}
              </Typography>
            </Box>
          ) : (
            <Stack spacing={0.35} sx={{ textAlign: { xs: 'left', lg: 'center' } }}>
              <Typography variant="h5" sx={{ fontWeight: 700 }}>
                {translate(`${fmtNum(weekNow.totalShares)} aktier`, `${fmtNum(weekNow.totalShares)} shares`)}
              </Typography>
              <Typography variant="body2" sx={{ color: 'rgba(148,163,184,0.75)' }}>
                {weekNow.periodStart && weekNow.periodEnd
                  ? `${weekNow.periodStart.toLocaleDateString('sv-SE')}–${weekNow.periodEnd.toLocaleDateString('sv-SE')}`
                  : '—'}
              </Typography>
              <Typography variant="caption" sx={{ color: 'rgba(148,163,184,0.85)' }}>
                {translate('Andel av aktiestocken', 'Share of outstanding stock')}
              </Typography>
              <Typography sx={{ fontWeight: 700 }}>{fmtPercent(weekNowPercentOfShares)}</Typography>
              <Divider sx={{ borderColor: 'rgba(148,163,184,0.12)', my: 1 }} />
              <Typography variant="caption" sx={{ color: 'rgba(148,163,184,0.85)' }}>
                {translate('Genomsnittlig daglig takt', 'Average daily pace')}
              </Typography>
              <Typography sx={{ fontWeight: 700 }}>
                {translate(
                  `${fmtNum(Math.round(avgDaily.averageDaily))} aktier/dag`,
                  `${fmtNum(Math.round(avgDaily.averageDaily))} shares/day`
                )}
              </Typography>
              <Button
                size="small"
                variant="outlined"
                onClick={() => setShowWeeklyEstimate((value) => !value)}
                sx={{
                  mt: 0.8,
                  alignSelf: { xs: 'flex-start', lg: 'center' },
                  borderRadius: '999px',
                  textTransform: 'none',
                  px: 1.5,
                  color: '#cbd5f5',
                  borderColor: 'rgba(148,163,184,0.28)',
                  backgroundColor: 'rgba(148,163,184,0.08)',
                  '&:hover': {
                    borderColor: 'rgba(96,165,250,0.42)',
                    backgroundColor: 'rgba(96,165,250,0.12)',
                  },
                }}
              >
                {translate(showWeeklyEstimate ? 'Dölj estimat' : 'Visa veckans estimat', showWeeklyEstimate ? 'Hide estimate' : 'Show weekly estimate')}
              </Button>
              {showWeeklyEstimate && (
                <Box
                  sx={{
                    mt: 1,
                    pt: 1,
                    borderTop: '1px solid rgba(148,163,184,0.12)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 0.3,
                  }}
                >
                  <Typography variant="caption" sx={{ color: 'rgba(148,163,184,0.85)' }}>
                    {translate('Prognos för denna rapportvecka', 'Forecast for this report week')}
                  </Typography>
                  <Typography sx={{ fontWeight: 800, color: '#f8fafc' }}>
                    {weeklyBuybackEstimate
                      ? translate(
                          `≈ ${fmtNum(Math.round(weeklyBuybackEstimate.estimatedShares))} aktier enligt prognosen`,
                          `≈ ${fmtNum(Math.round(weeklyBuybackEstimate.estimatedShares))} shares according to the forecast`
                        )
                      : translate('Ingen estimatdata', 'No estimate data')}
                  </Typography>
                  {weeklyBuybackEstimate && (
                    <Stack spacing={0.15}>
                      <Typography variant="caption" sx={{ color: 'rgba(148,163,184,0.85)' }}>
                        {weeklyBuybackEstimate.periodStart && weeklyBuybackEstimate.periodEnd
                          ? translate(
                              `${weeklyBuybackEstimate.periodStart.toLocaleDateString('sv-SE')}–${weeklyBuybackEstimate.periodEnd.toLocaleDateString('sv-SE')}`,
                              `${weeklyBuybackEstimate.periodStart.toLocaleDateString('sv-SE')}–${weeklyBuybackEstimate.periodEnd.toLocaleDateString('sv-SE')}`
                            )
                          : '—'}
                      </Typography>
                      <Typography variant="caption" sx={{ color: 'rgba(148,163,184,0.85)' }}>
                        {translate(
                          `Baserat på ${fmtNum(weeklyBuybackEstimate.tradingDays)} prognostiserade handelsdagar.`,
                          `Based on ${fmtNum(weeklyBuybackEstimate.tradingDays)} projected trading days.`
                        )}
                      </Typography>
                      <Typography variant="caption" sx={{ color: 'rgba(148,163,184,0.85)' }}>
                        {translate(
                          `Antaget snittutnyttjande av 25%-taket, baserat på senaste mätta dagar: ${fmtPercent(weeklyBuybackEstimate.utilizationRate * 100)}`,
                          `Assumed average utilization of the 25% cap, based on the latest measured days: ${fmtPercent(weeklyBuybackEstimate.utilizationRate * 100)}`
                        )}
                      </Typography>
                    </Stack>
                  )}
                </Box>
              )}
            </Stack>
          )}
        </Box>

        <Box
          sx={{
            flex: '1 1 0',
            minWidth: { xs: '100%', lg: 440 },
            background: 'rgba(15,23,42,0.45)',
            borderRadius: { xs: '14px', md: '16px' },
            border: '1px solid rgba(148,163,184,0.18)',
            p: { xs: 1.4, md: 2 },
          }}
        >
          <Typography
            variant="overline"
            sx={{
              color: 'rgba(148,163,184,0.85)',
              letterSpacing: 1.2,
              fontWeight: 600,
              display: 'block',
              textAlign: { xs: 'left', lg: 'center' },
            }}
          >
            {translate('Föregående vecka', 'Previous week')}
          </Typography>
          {loading ? (
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: { xs: 'flex-start', lg: 'center' },
                gap: 1,
                minHeight: 90,
              }}
            >
              <CircularProgress size={18} sx={{ color: '#34d399' }} />
              <Typography variant="body2" sx={{ color: 'rgba(148,163,184,0.75)' }}>
                {translate('Hämtar…', 'Fetching…')}
              </Typography>
            </Box>
          ) : (
            <Stack spacing={0.35} sx={{ textAlign: { xs: 'left', lg: 'center' } }}>
              <Typography variant="h5" sx={{ fontWeight: 700 }}>
                {translate(`${fmtNum(weekPrev.totalShares)} aktier`, `${fmtNum(weekPrev.totalShares)} shares`)}
              </Typography>
              <Typography variant="body2" sx={{ color: 'rgba(148,163,184,0.75)' }}>
                {weekPrev.periodStart && weekPrev.periodEnd
                  ? `${weekPrev.periodStart.toLocaleDateString('sv-SE')}–${weekPrev.periodEnd.toLocaleDateString('sv-SE')}`
                  : '—'}
              </Typography>
              <Typography variant="caption" sx={{ color: 'rgba(148,163,184,0.85)' }}>
                {translate('Andel av aktiestocken', 'Share of outstanding stock')}
              </Typography>
              <Typography sx={{ fontWeight: 700 }}>{fmtPercent(weekPrevPercentOfShares)}</Typography>
              <Divider sx={{ borderColor: 'rgba(148,163,184,0.12)', my: 1 }} />
              <Typography variant="caption" sx={{ color: 'rgba(148,163,184,0.85)' }}>
                {translate('Snittpris i programmet', 'Average program price')}
              </Typography>
              <Typography sx={{ fontWeight: 700 }}>{fmtNum(Math.round(stats.averagePrice))} SEK</Typography>
            </Stack>
          )}
        </Box>
      </Stack>
    </Box>
  );
}
