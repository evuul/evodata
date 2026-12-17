// Formats report values and orders quarterly and annual entries.

const QUARTERS = ["Q1", "Q2", "Q3", "Q4"];
const quarterToIndex = (year, quarter) => {
  const idx = QUARTERS.indexOf(quarter);
  return idx === -1 ? null : year * 4 + idx;
};
export const safeList = (value) => (Array.isArray(value) ? value : []);

export const formatMillion = (value, fractionDigits = 1) =>
  Number.isFinite(value)
    ? value.toLocaleString("sv-SE", { maximumFractionDigits: fractionDigits })
    : "–";

export const formatPercent = (value, fractionDigits = 1) =>
  Number.isFinite(value)
    ? `${value >= 0 ? "+" : ""}${value.toFixed(fractionDigits)}%`
    : "–";

export const formatUnitValue = (value, unit) => {
  if (!Number.isFinite(value)) return "–";
  if (unit === "%") return `${value.toFixed(1)}%`;
  if (unit === "EUR") return `${value.toFixed(2)} EUR`;
  if (unit === "MEUR") return `${formatMillion(value, 1)} MEUR`;
  return `${value}`;
};

export const formatPublishDate = (value, locale = "sv-SE") => {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString(locale, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
};

export const toSortedReports = (reports) =>
  safeList(reports)
    .map((report) => {
      const index = quarterToIndex(report.year, report.quarter);
      return index == null ? null : { ...report, index };
    })
    .filter(Boolean)
    .sort((a, b) => a.index - b.index);

export const toSortedQuarterEntries = (records) =>
  Object.entries(records ?? {})
    .map(([key, value]) => {
      const [quarter, yearText] = key.split("-");
      const year = Number(yearText);
      const index = quarterToIndex(year, quarter);
      if (index == null) return null;
      return { key, quarter, year, index, ...value };
    })
    .filter(Boolean)
    .sort((a, b) => a.index - b.index);

export const toSortedYearEntries = (records) =>
  Object.entries(records ?? {})
    .map(([key, value]) => {
      const year = Number(key);
      if (!Number.isFinite(year)) return null;
      return { key, year, ...value };
    })
    .filter(Boolean)
    .sort((a, b) => a.year - b.year);
