// Maps daily player readings to adjusted quarterly forecast periods.

export const PLAYER_ADJUSTMENT_FACTOR = 1.1;

const ADJUSTMENT_SCHEDULE = [
  { fromYmd: "2025-10-01", untilYmd: "2025-12-08", factor: 1.27 }, // innan alla 27 games var med
];

export const QUARTERS = ["Q1", "Q2", "Q3", "Q4"];
const MS_PER_DAY = 24 * 60 * 60 * 1000;
const TZ = "Europe/Stockholm";
const YMD_FORMATTER = new Intl.DateTimeFormat("sv-SE", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export const quarterToIndex = (year, quarter) => {
  const idx = QUARTERS.indexOf(quarter);
  if (idx === -1) throw new Error(`Unknown quarter ${quarter}`);
  return year * 4 + idx;
};
const indexToQuarter = (value) => {
  const qIndex = ((value % 4) + 4) % 4;
  const year = Math.floor(value / 4);
  return { year, quarter: QUARTERS[qIndex] };
};
export const formatPeriodKey = (value) => {
  const { year, quarter } = indexToQuarter(value);
  return `${year} ${quarter}`;
};
export const periodKeyToParts = (period) => {
  if (!period) return null;
  const [yearStr, quarter] = period.split(" ");
  const year = Number(yearStr);
  if (!Number.isFinite(year) || !QUARTERS.includes(quarter)) return null;
  return { year, quarter };
};
export const getQuarter = (date) => {
  const month = date.getMonth() + 1;
  if (month <= 3) return "Q1";
  if (month <= 6) return "Q2";
  if (month <= 9) return "Q3";
  return "Q4";
};
const getQuarterDates = (year, quarter) => {
  const monthIndex = { Q1: 0, Q2: 3, Q3: 6, Q4: 9 }[quarter];
  if (!Number.isFinite(monthIndex)) {
    return { start: new Date(year, 0, 1), end: new Date(year, 2, 31) };
  }
  const start = new Date(year, monthIndex, 1);
  const end = new Date(year, monthIndex + 3, 0);
  return { start, end };
};
export const normalizeYmd = (value) => {
  if (!value) return null;
  const parts = String(value).split(/[^\d]/).filter(Boolean);
  if (parts.length >= 3) {
    const [year, month, day] = parts;
    return `${year.padStart(4, "0")}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  }
  return String(value);
};
export const getStockholmTodayYmd = () => {
  try {
    return normalizeYmd(YMD_FORMATTER.format(new Date()));
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
};

const getAdjustmentFactorForYmd = (ymd) => {
  if (!ymd) return PLAYER_ADJUSTMENT_FACTOR;
  for (const { fromYmd, untilYmd, factor } of ADJUSTMENT_SCHEDULE) {
    if (fromYmd && ymd < fromYmd) continue;
    if (untilYmd && ymd > untilYmd) continue;
    return factor;
  }
  return PLAYER_ADJUSTMENT_FACTOR;
};
const getAdjustmentFactorForDate = (date) => {
  try {
    const ymd = normalizeYmd(YMD_FORMATTER.format(date));
    return getAdjustmentFactorForYmd(ymd);
  } catch {
    return PLAYER_ADJUSTMENT_FACTOR;
  }
};

export const mergePlayersData = (staticRows, dynamicRows) => {
  const map = new Map();
  if (Array.isArray(staticRows)) {
    staticRows.forEach((row) => {
      const date = row?.Datum || row?.date || null;
      const players = Number(row?.Players ?? row?.players);
      if (date && Number.isFinite(players)) map.set(date, Math.round(players));
    });
  }
  if (Array.isArray(dynamicRows)) {
    dynamicRows.forEach((row) => {
      const date = row?.Datum || row?.date || null;
      const players = Number(row?.Players ?? row?.avgPlayers ?? row?.players);
      if (date && Number.isFinite(players)) map.set(date, Math.round(players));
    });
  }
  return Array.from(map.entries())
    .map(([date, players]) => ({ Datum: date, Players: players }))
    .sort((a, b) => a.Datum.localeCompare(b.Datum));
};

export const calculateQuarterlyPlayers = (playersData) => {
  if (!playersData || !Array.isArray(playersData)) return {};
  const buckets = {};
  playersData.forEach((item) => {
    const rawDate = item?.Datum || item?.date;
    if (!rawDate) return;
    const date = new Date(rawDate);
    if (Number.isNaN(date.getTime())) return;
    const playersValue = Number(item?.Players ?? item?.players);
    if (!Number.isFinite(playersValue)) return;
    const factor = getAdjustmentFactorForDate(date);
    const key = `${date.getFullYear()} ${getQuarter(date)}`;
    (buckets[key] ??= []).push(playersValue);
    (buckets[`${key}::adj`] ??= []).push(playersValue * factor);
  });
  return Object.keys(buckets).reduce((acc, key) => {
    const values = buckets[key];
    const adjustedValues = buckets[key + "::adj"] || values;
    const avgPlayers =
      values.length > 0
        ? Math.round(values.reduce((s, v) => s + v, 0) / values.length)
        : 0;
    const adjustedAvgPlayers =
      adjustedValues.length > 0
        ? Math.round(adjustedValues.reduce((s, v) => s + v, 0) / adjustedValues.length)
        : avgPlayers;
    acc[key] = { avgPlayers, adjustedAvgPlayers, days: values.length };
    return acc;
  }, {});
};

export const calculateQuarterProgress = (currentDate, year, quarter) => {
  const { start, end } = getQuarterDates(year, quarter);
  const totalDays = Math.max(1, Math.floor((end - start) / MS_PER_DAY) + 1);
  let elapsed = 0;
  if (currentDate >= start) {
    const effectiveEnd = currentDate > end ? end : currentDate;
    elapsed = Math.floor((effectiveEnd - start) / MS_PER_DAY);
    if (effectiveEnd >= start) elapsed += 1;
  }
  elapsed = Math.min(Math.max(elapsed, 0), totalDays);
  const progressPercent = Math.min(Math.max(Math.round((elapsed / totalDays) * 100), 0), 100);
  return { elapsedDays: elapsed, totalDays, progressPercent };
};

export const labelFromPeriod = (period) => {
  const parts = periodKeyToParts(period);
  if (!parts) return period;
  return `${parts.quarter} ${parts.year}`;
};
export const formatMillion = (value) =>
  Number.isFinite(value)
    ? value.toLocaleString("sv-SE", { maximumFractionDigits: 1 })
    : "–";
