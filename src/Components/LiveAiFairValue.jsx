"use client";

// Presents the driver-based fair value model in the compact Evolution dashboard layout.

import MetricCard from "./ui/MetricCard";
import { insetSurface as panelSx } from "./ui/surfaces";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Box,
  Chip,
  Divider,
  LinearProgress,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
  useMediaQuery,
} from "@mui/material";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CurrencyExchangeIcon from "@mui/icons-material/CurrencyExchange";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import InsightsIcon from "@mui/icons-material/Insights";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import TuneIcon from "@mui/icons-material/Tune";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";
import { useTheme } from "@mui/material/styles";
import { useFxRateContext } from "@/context/FxRateContext";
import { useStockPriceContext } from "@/context/StockPriceContext";
import { useTranslate } from "@/context/LocaleContext";
import {
  CUSTOM_SCENARIO_LIMITS,
  computeFairValueInsights,
  normalizeCustomScenarioAssumptions,
  resolveFairValueReports,
} from "@/lib/fairValueUtils";
import { readStoredJson, removeStoredValue, writeStoredJson } from "@/lib/clientStorage";
import { useBuybackData } from "./useBuybackData";
import { fetchFinancialReportsShared } from "@/lib/marketDataClient";
import ValuationScenarioWorkshop from "./ValuationScenarioWorkshop";
import ValuationModelDetails from "./ValuationModelDetails";

const currency0 = new Intl.NumberFormat("sv-SE", {
  style: "currency",
  currency: "SEK",
  maximumFractionDigits: 0,
});
const currency2 = new Intl.NumberFormat("sv-SE", {
  style: "currency",
  currency: "SEK",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const number0 = new Intl.NumberFormat("sv-SE", { maximumFractionDigits: 0 });
const number1 = new Intl.NumberFormat("sv-SE", { maximumFractionDigits: 1 });
const number2 = new Intl.NumberFormat("sv-SE", { maximumFractionDigits: 2 });
const CUSTOM_SCENARIO_STORAGE_KEY = "evodata.valuation.custom-scenario.v3";

const SCENARIO_STYLE = {
  fair: { color: "#22c55e", Icon: InsightsIcon, sv: "Bas", en: "Base" },
  bull: { color: "#38bdf8", Icon: TrendingUpIcon, sv: "Bull", en: "Bull" },
  bear: { color: "#f87171", Icon: TrendingDownIcon, sv: "Bear", en: "Bear" },
  custom: { color: "#a78bfa", Icon: TuneIcon, sv: "Eget scenario", en: "Custom" },
};

const WARNING_LABELS = {
  invalid_reports: ["Ogiltiga rapportrader ignorerades", "Invalid report rows were ignored"],
  duplicate_periods: ["Dubbletter i kvartalsdata togs bort", "Duplicate quarters were removed"],
  non_consecutive_quarters: ["Kvartalsserien innehåller luckor", "The quarterly series contains gaps"],
  not_enough_reports: ["Minst åtta sammanhängande kvartal krävs", "Eight consecutive quarters are required"],
  invalid_fx: ["Giltig EUR/SEK-kurs saknas", "A valid EUR/SEK rate is missing"],
  missing_shares: [
    "Giltigt aktuellt aktieantal saknas",
    "A valid current outstanding share count is missing",
  ],
  missing_buyback_data: ["Genomförda återköp saknas", "Executed buybacks are missing"],
  buybacks_exceed_reported_cash: [
    "Återköp efter rapporten överstiger rapporterad kassa",
    "Post-report buybacks exceed reported cash",
  ],
  invalid_latest_report: [
    "Senaste rapporten är ofullständig; äldre kvartal ersätter den inte",
    "The latest report is incomplete; older quarters cannot replace it",
  ],
  missing_cash_flow_inputs: [
    "Verifierat kassaflödesunderlag saknas för senaste fyra kvartalen",
    "Verified cash-flow inputs are missing for the latest four quarters",
  ],
  missing_balance_inputs: [
    "Underlag för kassa och åtaganden saknas",
    "Cash and liability inputs are missing",
  ],
  unsupported_financial_debt: [
    "Modellen kräver separat skuldmodellering för räntebärande lån",
    "Interest-bearing loans require separate debt modelling",
  ],
  non_positive_cash_flow: [
    "Kassaflödet kan inte värderas med den här modellen",
    "Cash flow cannot be valued with this model",
  ],
  unpriced_buybacks: [
    "Återköp utan verifierat belopp finns; inget kassatillägg ges",
    "Buybacks with unverified spend exist; no cash bonus is included",
  ],
  cash_below_reserve: [
    "Rapportkassan minus kända återköp understiger modellens reserver; nyare operativt kassaflöde ingår inte",
    "Reported cash less known buybacks is below model reserves; newer operating cash flow is excluded",
  ],
  scenario_ordering: ["Scenarioordningen behöver granskas", "Scenario ordering needs review"],
};

const toPriceNumber = (value) => {
  const number = Number(value?.raw ?? value);
  return Number.isFinite(number) && number > 0 ? number : null;
};

const formatPercent = (value, digits = 1) =>
  Number.isFinite(value)
    ? `${value >= 0 ? "+" : ""}${value.toLocaleString("sv-SE", { maximumFractionDigits: digits })}%`
    : "–";

const formatTime = (value) => {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("sv-SE", { hour: "2-digit", minute: "2-digit" }).format(date);
};

const formatMillions = (value, suffix) =>
  Number.isFinite(value) ? `${number1.format(value / 1_000_000)} ${suffix}` : "–";
const formatSekBillions = (value, suffix = "md SEK") =>
  Number.isFinite(value) ? `${number1.format(value / 1_000_000_000)} ${suffix}` : "–";
const formatSek0 = (value) => (Number.isFinite(value) ? currency0.format(value) : "–");
const formatSek2 = (value) => (Number.isFinite(value) ? currency2.format(value) : "–");

function ScenarioCard({ scenario, selected, onSelect, translate }) {
  const style = SCENARIO_STYLE[scenario.id] ?? SCENARIO_STYLE.fair;
  const Icon = style.Icon;
  return (
    <Box
      component="button"
      type="button"
      onClick={() => onSelect(scenario.id)}
      aria-pressed={selected}
      sx={{
        ...panelSx,
        width: "100%",
        minHeight: 148,
        p: { xs: 1.8, sm: 2.2 },
        textAlign: "left",
        cursor: "pointer",
        color: "inherit",
        background: selected ? "var(--soft)" : "var(--inset, #252d39)",
        border: selected ? `1px solid ${style.color}66` : "1px solid rgba(148,163,184,0.18)",
        transition: "border-color 160ms ease, transform 160ms ease",
        "&:hover": { borderColor: `${style.color}88`, transform: "translateY(-1px)" },
      }}
    >
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Stack direction="row" spacing={0.7} alignItems="center">
          <Icon sx={{ color: style.color, fontSize: 18 }} />
          <Typography variant="subtitle2" sx={{ color: style.color, fontWeight: 750 }}>
            {translate(style.sv, style.en)}
          </Typography>
        </Stack>
        {selected && (
          <Chip
            size="small"
            label={translate("Vald", "Selected")}
            sx={{ height: 21, color: style.color, bgcolor: `${style.color}1c` }}
          />
        )}
      </Stack>
      <Typography variant="h5" sx={{ color: "#f8fafc", fontWeight: 850, mt: 1.1 }}>
        {formatSek0(scenario.impliedPriceSEK)}
      </Typography>
      <Typography
        variant="body2"
        sx={{ color: scenario.upsidePct >= 0 ? "#86efac" : "#fca5a5", fontWeight: 700, mt: 1.2 }}
      >
        {formatPercent(scenario.upsidePct)} {translate("mot kurs", "vs price")}
      </Typography>
      <Typography variant="caption" sx={{ color: "var(--sub, #cbd5e1)", display: "block", mt: 0.6 }}>
        {number2.format(scenario.pe)}x P/E · {number1.format(scenario.discountRate * 100)}%{" "}
        {translate("avkastningskrav", "cost of equity")}
      </Typography>
    </Box>
  );
}

function SensitivityTable({ sensitivity, translate }) {
  const title = translate("DCF-känslighet", "DCF sensitivity");
  return (
    <Box sx={{ ...panelSx, p: { xs: 1.25, sm: 2 }, minWidth: 0 }}>
      <Typography variant="subtitle1" sx={{ fontWeight: 750 }}>
        {title}
      </Typography>
      <Typography variant="caption" sx={{ color: "var(--sub)" }}>
        {translate(
          "Avkastningskrav i rader · terminal tillväxt i kolumner",
          "Cost of equity in rows · terminal growth in columns",
        )}
      </Typography>
      <Box
        component="table"
        aria-label={title}
        sx={{
          width: "100%",
          mt: 1,
          fontSize: { xs: 12, sm: 14 },
          textAlign: "center",
          "& th": { color: "var(--sub)", fontWeight: 500 },
          "& th, & td": { py: 1, borderRadius: "8px" },
          "& td": { fontWeight: 700 },
        }}
      >
        <thead>
          <tr>
            <th scope="col">SEK</th>
            {sensitivity.terminalGrowthRates.map((rate) => (
              <th scope="col" key={rate}>
                {number1.format(rate * 100)}%
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sensitivity.discountRates.map((rate, row) => (
            <tr key={rate}>
              <th scope="row">{number1.format(rate * 100)}%</th>
              {sensitivity.values[row].map((value, column) => (
                <Box
                  component="td"
                  key={sensitivity.terminalGrowthRates[column]}
                  sx={{ bgcolor: row === 1 && column === 1 ? "rgba(34,197,94,0.16)" : "transparent" }}
                >
                  {Number.isFinite(value) ? number0.format(value) : "–"}
                </Box>
              ))}
            </tr>
          ))}
        </tbody>
      </Box>
    </Box>
  );
}

function VerifiedBuybacksPanel({ buyback, translate }) {
  const executionStartDate = buyback?.executionStartDate ?? buyback?.mandateStartDate ?? "–";
  const snapshotDate = buyback?.cashSnapshotDate ?? buyback?.snapshotDate ?? "–";

  return (
    <Box
      component="section"
      aria-label={translate("Verifierade återköp", "Verified buybacks")}
      sx={{ ...panelSx, p: { xs: 1.25, sm: 2 }, minWidth: 0 }}
    >
      <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
        <Box>
          <Typography variant="subtitle1" sx={{ color: "#f8fafc", fontWeight: 750 }}>
            {translate("Verifierade återköp", "Verified buybacks")}
          </Typography>
          <Typography variant="caption" sx={{ color: "var(--sub, #cbd5e1)" }}>
            {translate(
              `Hela programmet sedan ${executionStartDate}`,
              `Full program since ${executionStartDate}`,
            )}
          </Typography>
        </Box>
        <Chip
          size="small"
          label={translate("Faktiskt utfall", "Observed")}
          sx={{ color: "#a7f3d0", bgcolor: "rgba(34,197,94,0.11)" }}
        />
      </Stack>

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
          "@container (min-width: 760px)": { gridTemplateColumns: "repeat(4, minmax(0, 1fr))" },
          "@container (max-width: 350px)": { gridTemplateColumns: "1fr" },
          gap: 1,
          mt: 1.2,
        }}
      >
        <MetricCard
          label={translate("Program: aktier", "Program: shares")}
          value={formatMillions(buyback?.executedSharesInMandate, "M")}
        />
        <MetricCard
          label={translate("Program: kassa", "Program: cash")}
          value={formatSekBillions(buyback?.executedSpendInMandateSek)}
        />
        <MetricCard
          label={translate("Aktier nu", "Shares now")}
          value={formatMillions(buyback?.currentShares, "M")}
        />
        <MetricCard
          label={translate("Kvarvarande mandat", "Remaining authorization")}
          value={formatSekBillions(buyback?.remainingMandateSek)}
        />
      </Box>

      <Box
        sx={{
          mt: 1.2,
          p: 1.3,
          borderRadius: "13px",
          border: "1px solid rgba(56,189,248,0.2)",
          bgcolor: "rgba(14,116,144,0.08)",
        }}
      >
        <Typography variant="caption" sx={{ color: "#bae6fd", fontWeight: 750 }}>
          {translate(
            `Värderingsjustering efter rapporten · sedan ${snapshotDate}`,
            `Valuation adjustment after the report · since ${snapshotDate}`,
          )}
        </Typography>
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", sm: "repeat(3, minmax(0, 1fr))" },
            gap: 1,
            mt: 0.8,
          }}
        >
          <Box>
            <Typography variant="caption" sx={{ color: "var(--sub, #cbd5e1)" }}>
              {translate("Aktier", "Shares")}
            </Typography>
            <Typography sx={{ color: "#e2e8f0", fontWeight: 750 }}>
              {formatMillions(buyback?.executedSharesAfterSnapshot, "M")}
            </Typography>
          </Box>
          <Box>
            <Typography variant="caption" sx={{ color: "var(--sub, #cbd5e1)" }}>
              {translate("Kassa", "Cash")}
            </Typography>
            <Typography sx={{ color: "#e2e8f0", fontWeight: 750 }}>
              {formatSekBillions(buyback?.executedSpendAfterCashSnapshotSek)}
            </Typography>
          </Box>
          <Box>
            <Typography variant="caption" sx={{ color: "var(--sub, #cbd5e1)" }}>
              {translate("Minskning sedan aktiesnapshot", "Reduction since share snapshot")}
            </Typography>
            <Typography sx={{ color: "#86efac", fontWeight: 750 }}>
              {formatPercent((buyback?.executedShareReduction ?? 0) * 100)}
            </Typography>
          </Box>
        </Box>
      </Box>

      <Typography variant="caption" sx={{ color: "var(--sub, #cbd5e1)", display: "block", mt: 1 }}>
        {translate(
          "Bolagets kassaflöde och vinst delas med aktuellt aktieantal. Kända återköp efter kassans rapportdatum dras från kassan. Outnyttjat mandat räknas inte in.",
          "Company cash flow and earnings are divided by current outstanding shares. Known buybacks after the cash report date reduce cash. Unused authorization is excluded.",
        )}
      </Typography>
    </Box>
  );
}

export default function LiveAiFairValue({ reports = [], buybackData = [], sharesData = [] }) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const translate = useTranslate();
  const [liveReports, setLiveReports] = useState(reports);
  const [scenarioId, setScenarioId] = useState("fair");
  const [customScenario, setCustomScenario] = useState(null);
  const [customScenarioLoaded, setCustomScenarioLoaded] = useState(false);
  const { data: buybackMeta } = useBuybackData();
  const {
    rate: fxRate,
    loading: fxLoading,
    meta: fxMeta,
    lastUpdated: fxUpdated,
    error: fxError,
  } = useFxRateContext();
  const {
    stockPrice,
    loading: priceLoading,
    lastUpdated: priceUpdated,
    error: priceError,
  } = useStockPriceContext();

  const fx = Number(fxRate);
  const currentPriceSEK = useMemo(() => {
    const regular = toPriceNumber(stockPrice?.price?.regularMarketPrice);
    return (
      regular ??
      toPriceNumber(stockPrice?.price?.regularMarketPreviousClose ?? stockPrice?.price?.previousClose)
    );
  }, [stockPrice]);
  const effectiveReports = resolveFairValueReports(liveReports, reports);
  const effectiveBuybacks =
    Array.isArray(buybackMeta?.combined) && buybackMeta.combined.length ? buybackMeta.combined : buybackData;
  const fairValue = useMemo(
    () =>
      computeFairValueInsights({
        reports: effectiveReports,
        buybackData: effectiveBuybacks,
        sharesData,
        fxRate: fx,
        currentPriceSEK,
        customScenario,
      }),
    [currentPriceSEK, customScenario, effectiveBuybacks, effectiveReports, fx, sharesData],
  );

  useEffect(() => {
    if (!fairValue.scenarios.some((scenario) => scenario.id === scenarioId))
      setScenarioId(fairValue.scenarios[0]?.id ?? "fair");
  }, [fairValue.scenarios, scenarioId]);
  const handleScenarioChange = useCallback((_, value) => {
    if (value) setScenarioId(value);
  }, []);
  const activeScenario =
    fairValue.scenarios.find((scenario) => scenario.id === scenarioId) ?? fairValue.scenarios[0] ?? null;
  const activeStyle = SCENARIO_STYLE[activeScenario?.id] ?? SCENARIO_STYLE.fair;
  const buyback = fairValue.buybackInfo;
  const dataUnavailable = fairValue.scenarios.length === 0;

  useEffect(() => {
    setCustomScenario(readStoredJson(CUSTOM_SCENARIO_STORAGE_KEY, null));
    setCustomScenarioLoaded(true);
  }, []);

  useEffect(() => {
    if (!customScenarioLoaded || customScenario == null || !fairValue.customScenarioAssumptions) return;
    const normalized = fairValue.customScenarioAssumptions;
    if (JSON.stringify(normalized) !== JSON.stringify(customScenario)) {
      setCustomScenario(normalized);
      return;
    }
    const persistenceTimer = window.setTimeout(() => {
      writeStoredJson(CUSTOM_SCENARIO_STORAGE_KEY, normalized);
    }, 250);
    return () => window.clearTimeout(persistenceTimer);
  }, [customScenario, customScenarioLoaded, fairValue.customScenarioAssumptions]);

  const handleCustomAssumptionChange = useCallback(
    (key, value) => {
      const next = normalizeCustomScenarioAssumptions(
        { ...fairValue.customScenarioAssumptions, [key]: value },
        fairValue.customScenarioDefaults,
      );
      setCustomScenario(next);
      setScenarioId("custom");
    },
    [fairValue.customScenarioAssumptions, fairValue.customScenarioDefaults],
  );

  const handleCustomScenarioReset = useCallback(() => {
    removeStoredValue(CUSTOM_SCENARIO_STORAGE_KEY);
    setCustomScenario(null);
    setScenarioId("custom");
  }, []);

  useEffect(() => {
    let active = true;
    fetchFinancialReportsShared()
      .then((data) => {
        if (active && Array.isArray(data?.financialReports) && data.financialReports.length)
          setLiveReports(data.financialReports);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const rangeLabel = Number.isFinite(fairValue.valuationRange.low)
    ? `${formatSek0(fairValue.valuationRange.low)}–${formatSek0(fairValue.valuationRange.high)}`
    : "–";
  const selectedValueLabel = formatSek0(activeScenario?.impliedPriceSEK);
  const fxPair = fxMeta?.base && fxMeta?.quote ? `${fxMeta.base}/${fxMeta.quote}` : "EUR/SEK";
  const warnings = fairValue.dataQuality?.warnings ?? [];
  const scenarioOptions = fairValue.scenarios.map((scenario) => ({
    ...scenario,
    style: SCENARIO_STYLE[scenario.id] ?? SCENARIO_STYLE.fair,
  }));

  return (
    <Box sx={{ p: { xs: 1.25, sm: 2, md: 2.5 } }}>
      <Stack spacing={2} sx={{ maxWidth: 1240, mx: "auto" }}>
        <Stack spacing={1.1} alignItems="center" textAlign="center">
          <Stack direction="row" spacing={1} alignItems="center" justifyContent="center" flexWrap="wrap">
            <Typography variant={isMobile ? "h5" : "h4"} sx={{ color: "#f8fafc", fontWeight: 800 }}>
              {translate("Fair value-modell", "Fair value model")}
            </Typography>
            <Chip
              size="small"
              icon={<InsightsIcon sx={{ color: "#bae6fd !important" }} />}
              label={translate("Modell v3 · FCFE", "Model v3 · FCFE")}
              sx={{
                color: "#bae6fd",
                bgcolor: "rgba(56,189,248,0.12)",
                border: "1px solid rgba(56,189,248,0.3)",
              }}
            />
            {fairValue.latestLabel && (
              <Chip
                size="small"
                label={translate(`Rapport ${fairValue.latestLabel}`, `Report ${fairValue.latestLabel}`)}
                sx={{ color: "#cbd5e1", bgcolor: "var(--edge, #444)" }}
              />
            )}
          </Stack>
          <Typography variant="body2" sx={{ color: "var(--sub, #cbd5e1)", maxWidth: 680 }}>
            {translate(
              "Bolagsbaserade kassaflöden och vinster värderas per aktuell utestående aktie. Avkastningskravet avser eget kapital i EUR.",
              "Company-level cash flows and earnings are valued per current outstanding share. The discount rate is the required EUR equity return.",
            )}
          </Typography>
          <Stack direction="row" spacing={0.8} flexWrap="wrap" justifyContent="center">
            <Chip
              size="small"
              icon={<CurrencyExchangeIcon sx={{ color: "#c4b5fd !important" }} />}
              label={`${fxPair} ${Number.isFinite(fx) ? number2.format(fx) : "–"}`}
              sx={{ color: "#ddd6fe", bgcolor: "rgba(139,92,246,0.12)" }}
            />
            <Chip
              size="small"
              icon={<AccessTimeIcon sx={{ color: "#bfdbfe !important" }} />}
              label={translate(
                `Kurs ${formatTime(priceUpdated) ?? "–"}`,
                `Price ${formatTime(priceUpdated) ?? "–"}`,
              )}
              sx={{ color: "#bfdbfe", bgcolor: "rgba(59,130,246,0.11)" }}
            />
            <Chip
              size="small"
              label={
                fairValue.dataQuality?.status === "good"
                  ? translate("Datakvalitet: god", "Data quality: good")
                  : translate("Datakvalitet: kontrollera", "Data quality: review")
              }
              color={fairValue.dataQuality?.status === "good" ? "success" : "warning"}
              variant="outlined"
            />
          </Stack>
        </Stack>

        {dataUnavailable ? (
          <Box sx={{ ...panelSx, p: 3 }}>
            <Stack direction="row" spacing={1} alignItems="center">
              <WarningAmberRoundedIcon sx={{ color: "#fbbf24" }} />
              <Typography sx={{ color: "#e2e8f0" }}>
                {translate(
                  "Modellen kan inte beräknas. Kontrollera EUR/SEK, aktieantal och rapporternas kassaflödesunderlag.",
                  "The model cannot be calculated. Check EUR/SEK, share count and reported cash-flow inputs.",
                )}
              </Typography>
            </Stack>
          </Box>
        ) : (
          <>
            <ToggleButtonGroup
              value={scenarioId}
              exclusive
              onChange={handleScenarioChange}
              size="small"
              sx={{
                alignSelf: "center",
                display: "flex",
                flexWrap: "wrap",
                justifyContent: "center",
                gap: 1,
                "& .MuiToggleButtonGroup-grouped": { border: "1px solid rgba(148,163,184,0.24) !important" },
              }}
            >
              {scenarioOptions.map((scenario) => (
                <ToggleButton
                  key={scenario.id}
                  value={scenario.id}
                  sx={{
                    borderRadius: "999px !important",
                    color: "var(--sub, #cbd5e1)",
                    bgcolor: "var(--inset, #252d39)",
                    textTransform: "none",
                    px: { xs: 1.8, sm: 3 },
                    "&.Mui-selected": {
                      color: scenario.style.color,
                      bgcolor: `${scenario.style.color}1f`,
                      borderColor: `${scenario.style.color}66 !important`,
                    },
                  }}
                >
                  {translate(scenario.style.sv, scenario.style.en)}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>

            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: { xs: "1fr", md: "repeat(3, minmax(0, 1fr))" },
                gap: 2,
                width: "100%",
              }}
            >
              <Box>
                <MetricCard
                  label={translate("Aktuell kurs", "Current price")}
                  value={formatSek2(currentPriceSEK)}
                  helper={translate(
                    `Uppdaterad ${formatTime(priceUpdated) ?? "–"}`,
                    `Updated ${formatTime(priceUpdated) ?? "–"}`,
                  )}
                />
              </Box>
              <Box>
                <Box
                  sx={{
                    ...panelSx,
                    p: 2.2,
                    height: "100%",
                    textAlign: "center",
                    background: "var(--soft)",
                    borderColor: `${activeStyle.color}55`,
                  }}
                >
                  <Stack direction="row" spacing={0.7} justifyContent="center" alignItems="center">
                    <activeStyle.Icon sx={{ color: activeStyle.color }} />
                    <Typography variant="subtitle2" sx={{ color: activeStyle.color, fontWeight: 750 }}>
                      {translate(activeStyle.sv, activeStyle.en)} · Fair value
                    </Typography>
                  </Stack>
                  <Typography variant="h3" sx={{ color: "#f8fafc", fontWeight: 850, mt: 0.55 }}>
                    {formatSek0(activeScenario?.impliedPriceSEK)}
                  </Typography>
                  <Typography
                    sx={{ color: activeScenario?.upsidePct >= 0 ? "#86efac" : "#fca5a5", fontWeight: 750 }}
                  >
                    {formatPercent(activeScenario?.upsidePct)} {translate("mot kurs", "vs price")}
                  </Typography>
                  <Typography variant="caption" sx={{ color: "#cbd5e1", display: "block", mt: 0.55 }}>
                    {translate(`Scenariointervall ${rangeLabel}`, `Scenario range ${rangeLabel}`)}
                  </Typography>
                  <Typography sx={{ color: "#cbd5e1", fontSize: 12 }}>
                    {translate(
                      "Bear–Bas–Bull är scenarier, inte ett statistiskt konfidensintervall.",
                      "Bear–Base–Bull are scenarios, not a statistical confidence interval.",
                    )}
                  </Typography>
                </Box>
              </Box>
              <Box>
                <MetricCard
                  label={translate("Antaganden", "Assumptions")}
                  value={translate(
                    `${formatPercent(activeScenario?.growth * 100)} tillväxt`,
                    `${formatPercent(activeScenario?.growth * 100)} growth`,
                  )}
                  helper={translate(
                    `${number1.format(activeScenario?.margin)}% marginal · ${number2.format(activeScenario?.pe)}x P/E · ${number1.format(activeScenario?.discountRate * 100)}% ${translate("avkastningskrav", "cost of equity")}`,
                    `${number1.format(activeScenario?.margin)}% margin · ${number2.format(activeScenario?.pe)}x P/E · ${number1.format(activeScenario?.discountRate * 100)}% ${translate("avkastningskrav", "cost of equity")}`,
                  )}
                />
              </Box>
            </Box>

            {scenarioId === "custom" && fairValue.customScenarioAssumptions && (
              <ValuationScenarioWorkshop
                assumptions={fairValue.customScenarioAssumptions}
                limits={CUSTOM_SCENARIO_LIMITS}
                forecast={activeScenario?.forecast}
                onChange={handleCustomAssumptionChange}
                onReset={handleCustomScenarioReset}
                translate={translate}
              />
            )}

            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: {
                  xs: "1fr",
                  sm: "repeat(2, minmax(0, 1fr))",
                  md: "repeat(4, minmax(0, 1fr))",
                },
                gap: 1.5,
                width: "100%",
              }}
            >
              {scenarioOptions.map((scenario) => (
                <ScenarioCard
                  key={scenario.id}
                  scenario={scenario}
                  selected={scenario.id === scenarioId}
                  onSelect={setScenarioId}
                  translate={translate}
                />
              ))}
            </Box>

            <Box
              sx={{ ...panelSx, p: { xs: 1.7, sm: 2.2 }, width: "100%", background: "var(--inset, #252d39)" }}
            >
              <Stack
                direction={{ xs: "column", sm: "row" }}
                spacing={1.5}
                justifyContent="space-between"
                alignItems={{ xs: "flex-start", sm: "center" }}
              >
                <Box>
                  <Typography variant="subtitle1" sx={{ color: "#f8fafc", fontWeight: 750 }}>
                    {translate("Värderingsbrygga", "Valuation bridge")}
                  </Typography>
                  <Typography variant="caption" sx={{ color: "var(--sub, #cbd5e1)" }}>
                    {translate(
                      "Två metoder, ett tydligt sammanvägt värde",
                      "Two methods, one transparent blended value",
                    )}
                  </Typography>
                </Box>
                <Typography variant="h6" sx={{ color: activeStyle.color, fontWeight: 800 }}>
                  {selectedValueLabel}
                </Typography>
              </Stack>
              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns: { xs: "1fr", sm: "repeat(3, minmax(0, 1fr))" },
                  gap: 1.5,
                  mt: 1.2,
                }}
              >
                <MetricCard
                  testId="dcf-value"
                  label="FCFE-DCF"
                  value={formatSek0(activeScenario?.dcfValueSEK)}
                  helper={`${number1.format(activeScenario?.discountRate * 100)}% ${translate("avkastningskrav", "cost of equity")} · ${number1.format(activeScenario?.terminalGrowth * 100)}% terminal`}
                  color="#a7f3d0"
                />
                <MetricCard
                  label="Forward P/E"
                  value={formatSek0(activeScenario?.peValueSEK)}
                  helper={`${number2.format(activeScenario?.pe)}x · EPS ${formatSek2(activeScenario?.fwdEpsSEK)} + ${translate("överskottskassa", "excess cash")}`}
                  color="#bae6fd"
                />
                <MetricCard
                  label={translate("Sammanvägt", "Blended")}
                  value={formatSek0(activeScenario?.impliedPriceSEK)}
                  helper={translate("55% DCF · 45% P/E", "55% DCF · 45% P/E")}
                  color={activeStyle.color}
                />
              </Box>
            </Box>

            <VerifiedBuybacksPanel buyback={buyback} translate={translate} />
            <Box
              sx={{
                display: "grid",
                gap: 1.5,
                "@container (min-width: 800px)": { gridTemplateColumns: "repeat(2, minmax(0, 1fr))" },
              }}
            >
              <SensitivityTable sensitivity={activeScenario.sensitivity} translate={translate} />
              <Box sx={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 1.2 }}>
                <MetricCard label="TTM EPS" value={formatSek2(fairValue.annualEpsTTMSEK)} />
                <MetricCard
                  label={translate("Normaliserad EPS", "Normalized EPS")}
                  value={formatSek2(fairValue.annualEpsNormSEK)}
                  helper={translate(
                    "Justerad TTM-vinst / dagens aktier",
                    "Adjusted TTM earnings / current shares",
                  )}
                />
                <MetricCard
                  label={translate("FCFE/aktie", "FCFE/share")}
                  value={formatSek2(fairValue.ownerEarningsPerShareSEK)}
                  helper={translate(
                    "TTM efter capex, leasing och justeringar",
                    "TTM after capex, leases and adjustments",
                  )}
                />
                <MetricCard
                  label={translate("Bas: omsättning", "Base: revenue")}
                  value={formatPercent(fairValue.revenueGrowth * 100)}
                  helper="65% TTM · 35% senaste kvartal"
                />
              </Box>
            </Box>
            <ValuationModelDetails model={fairValue} scenario={activeScenario} translate={translate} />
          </>
        )}

        {warnings.length > 0 && (
          <Box
            sx={{ ...panelSx, p: 1.7, borderColor: "rgba(245,158,11,0.3)", bgcolor: "rgba(120,53,15,0.12)" }}
          >
            <Stack direction="row" spacing={1} alignItems="flex-start">
              <WarningAmberRoundedIcon sx={{ color: "#fbbf24", fontSize: 19 }} />
              <Box>
                <Typography variant="subtitle2" sx={{ color: "#fde68a" }}>
                  {translate("Datakontroll", "Data review")}
                </Typography>
                {warnings.map((warning) => {
                  const label = WARNING_LABELS[warning] ?? [warning, warning];
                  return (
                    <Typography
                      key={warning}
                      variant="caption"
                      sx={{ display: "block", color: "rgba(254,243,199,0.78)" }}
                    >
                      • {translate(label[0], label[1])}
                    </Typography>
                  );
                })}
              </Box>
            </Stack>
          </Box>
        )}

        <Divider sx={{ borderColor: "rgba(148,163,184,0.16)" }} />
        <Stack
          direction={{ xs: "column", md: "row" }}
          spacing={1}
          justifyContent="space-between"
          alignItems={{ xs: "flex-start", md: "center" }}
        >
          <Stack direction="row" spacing={0.7} alignItems="flex-start">
            <InfoOutlinedIcon sx={{ color: "#93c5fd", fontSize: 18, mt: 0.1 }} />
            <Typography variant="caption" sx={{ color: "var(--sub, #cbd5e1)" }}>
              {translate(
                "FCFE diskonteras med aktieägarnas avkastningskrav i EUR. Både DCF och P/E inkluderar samma tillgängliga överskottskassa. Viktningen är fortsatt 55/45 och är inte historiskt kalibrerad.",
                "FCFE is discounted at the required EUR equity return. DCF and P/E both include the same available excess cash. The 55/45 weighting is unchanged and has not been historically calibrated.",
              )}
            </Typography>
          </Stack>
          <Typography variant="caption" sx={{ color: "rgba(100,116,139,0.8)", whiteSpace: { md: "nowrap" } }}>
            {translate(
              `Kurs ${priceError ? "fel" : "OK"} · FX ${fxError ? "fel" : "OK"} · återköp ${buybackMeta?.updatedAt ? formatTime(buybackMeta.updatedAt) : "fallback"} · FX ${formatTime(fxUpdated) ?? "–"}`,
              `Price ${priceError ? "error" : "OK"} · FX ${fxError ? "error" : "OK"} · buybacks ${buybackMeta?.updatedAt ? formatTime(buybackMeta.updatedAt) : "fallback"} · FX ${formatTime(fxUpdated) ?? "–"}`,
            )}
          </Typography>
        </Stack>
        {(fxLoading || priceLoading) && (
          <LinearProgress
            sx={{
              height: 4,
              borderRadius: 999,
              bgcolor: "var(--inset, #252d39)",
              "& .MuiLinearProgress-bar": { bgcolor: "#38bdf8", borderRadius: 999 },
            }}
          />
        )}
      </Stack>
    </Box>
  );
}
