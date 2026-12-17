// Validates player counts and groups samples by Stockholm calendar day.

export const MAX_REASONABLE_PLAYERS = 5_000_000;

export function normalizePlayers(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return null;
  if (num < 0 || num > MAX_REASONABLE_PLAYERS) return null;
  return Math.round(num);
}

export function normalizeYmd(str) {
  if (!str) return null;
  const parts = String(str)
    .split(/[^\d]/)
    .filter(Boolean);
  if (parts.length === 3) {
    const [y, m, d] = parts;
    return `${y.padStart(4, "0")}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  }
  return str;
}

const STOCKHOLM_TZ = "Europe/Stockholm";
const YMD_FORMATTER = new Intl.DateTimeFormat("sv-SE", {
  timeZone: STOCKHOLM_TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function stockholmYMDFromTs(ts) {
  try {
    const date = new Date(Number(ts));
    if (!Number.isFinite(date.getTime())) return null;
    return normalizeYmd(YMD_FORMATTER.format(date));
  } catch {
    return null;
  }
}

export function dailyAverages(points) {
  if (!Array.isArray(points) || points.length === 0) return [];

  // Group observations by Stockholm day before weighting their represented duration.
  const byDay = new Map();
  for (const p of points) {
    const ts = Number(p?.ts);
    const value = Number(p?.value);
    if (!Number.isFinite(ts) || !Number.isFinite(value)) continue;
    const key = stockholmYMDFromTs(ts);
    if (!key) continue;

    const bucket = byDay.get(key) || [];
    bucket.push({ ts, value });
    byDay.set(key, bucket);
  }

  const out = [];
  for (const [date, rows] of byDay) {
    rows.sort((a, b) => a.ts - b.ts);
    let weightedSum = 0;
    let coverageMs = 0;
    for (let index = 0; index < rows.length - 1; index += 1) {
      const durationMs = rows[index + 1].ts - rows[index].ts;
      if (!Number.isFinite(durationMs) || durationMs <= 0) continue;
      weightedSum += rows[index].value * durationMs;
      coverageMs += durationMs;
    }
    if (coverageMs <= 0) continue;
    out.push({
      date,
      avg: Math.round((weightedSum / coverageMs) * 100) / 100,
      coverageMs,
      samples: rows.length,
    });
  }
  out.sort((a, b) => a.date.localeCompare(b.date));
  return out;
}
