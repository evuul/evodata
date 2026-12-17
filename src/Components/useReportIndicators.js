"use client";

// Derives quarterly and annual indicators from ordered reports.

import { useMemo } from "react";
import { formatMillion } from "./reportPresentation";

export default function useReportIndicators({ latest, prev, yoy, translate, reports, summaryYear, yearKpis }) {
  const kpiCards = useMemo(() => {
    const revenue = latest?.operatingRevenues ?? null;
    const margin = latest?.adjustedOperatingMargin ?? null;
    const eps = latest?.adjustedEarningsPerShare ?? null;
    const profit = latest?.adjustedProfitForPeriod ?? null;
    const cash = latest?.cashAndCashEquivalents ?? latest?.cashEnd ?? null;
    const prevCash = prev?.cashAndCashEquivalents ?? prev?.cashEnd ?? null;

    const qoqRevenue = prev?.operatingRevenues != null && revenue != null
      ? ((revenue - prev.operatingRevenues) / prev.operatingRevenues) * 100
      : null;
    const yoyRevenue = yoy?.operatingRevenues != null && revenue != null
      ? ((revenue - yoy.operatingRevenues) / yoy.operatingRevenues) * 100
      : null;

    const qoqMargin = prev?.adjustedOperatingMargin != null && margin != null
      ? margin - prev.adjustedOperatingMargin
      : null;
    const yoyMargin = yoy?.adjustedOperatingMargin != null && margin != null
      ? margin - yoy.adjustedOperatingMargin
      : null;

    const qoqEps = prev?.adjustedEarningsPerShare != null && eps != null
      ? ((eps - prev.adjustedEarningsPerShare) / prev.adjustedEarningsPerShare) * 100
      : null;
    const yoyEps = yoy?.adjustedEarningsPerShare != null && eps != null
      ? ((eps - yoy.adjustedEarningsPerShare) / yoy.adjustedEarningsPerShare) * 100
      : null;
    const qoqCash = prevCash != null && cash != null
      ? ((cash - prevCash) / prevCash) * 100
      : null;

    return [
      {
        label: translate("Nettoomsättning", "Net revenue"),
        value: revenue != null ? `${formatMillion(revenue, 1)} €M` : "–",
        qoq: qoqRevenue,
        yoy: yoyRevenue,
      },
      {
        label: translate("Rörelsemarginal", "Operating margin"),
        value: margin != null ? `${margin.toFixed(1)}%` : "–",
        qoq: qoqMargin,
        yoy: yoyMargin,
        points: true,
      },
      {
        label: translate("EPS", "EPS"),
        value: eps != null ? `${eps.toFixed(2)} €` : "–",
        qoq: qoqEps,
        yoy: yoyEps,
      },
      {
        label: translate("Vinst (justerad)", "Adjusted profit"),
        value: profit != null ? `${formatMillion(profit, 1)} €M` : "–",
        qoq: null,
        yoy: null,
      },
      {
        label: translate("Likvida medel", "Cash"),
        value: cash != null ? `${formatMillion(cash, 1)} €M` : "–",
        qoq: qoqCash,
        yoy: null,
      },
    ];
  }, [latest, prev, yoy, translate]);

  const annualAggregates = useMemo(() => {
    const map = new Map();
    reports.forEach((report) => {
      const year = report?.year;
      if (!Number.isFinite(year)) return;
      if (!map.has(year)) {
        map.set(year, {
          revenue: 0,
          ebitda: 0,
          profit: 0,
          eps: 0,
        });
      }
      const entry = map.get(year);
      if (Number.isFinite(report.operatingRevenues)) entry.revenue += report.operatingRevenues;
      if (Number.isFinite(report.adjustedEBITDA)) entry.ebitda += report.adjustedEBITDA;
      if (Number.isFinite(report.adjustedProfitForPeriod)) entry.profit += report.adjustedProfitForPeriod;
      if (Number.isFinite(report.adjustedEarningsPerShare)) entry.eps += report.adjustedEarningsPerShare;
    });
    Array.from(map.values()).forEach((entry) => {
      entry.ebitdaMargin =
        Number.isFinite(entry.revenue) && entry.revenue > 0
          ? (entry.ebitda / entry.revenue) * 100
          : null;
    });
    return map;
  }, [reports]);

  const yearKpisWithYoY = useMemo(() => {
    const yearNumber = summaryYear ? Number(summaryYear) : null;
    if (!yearNumber) return yearKpis;
    const current = annualAggregates.get(yearNumber);
    const previous = annualAggregates.get(yearNumber - 1);
    return yearKpis.map((kpi) => {
      const displayLabel = translate(kpi.label, kpi.labelEn || kpi.label);
      if (!kpi?.dataKey || !current || !previous) {
        return { ...kpi, displayLabel };
      }
      const currentValue = current[kpi.dataKey];
      const previousValue = previous[kpi.dataKey];
      if (!Number.isFinite(currentValue) || !Number.isFinite(previousValue)) {
        return { ...kpi, displayLabel };
      }
      const yoy = kpi.points
        ? currentValue - previousValue
        : ((currentValue - previousValue) / previousValue) * 100;
      return {
        ...kpi,
        displayLabel,
        yoy,
      };
    });
  }, [annualAggregates, summaryYear, yearKpis, translate]);

  return { kpiCards, yearKpisWithYoY };
}
