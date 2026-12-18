// Resolves registered shares on historical dates, including intra-year cancellations.
import { shareCapitalChanges } from "../app/data/shareCapital.js";

// Registrerade aktier per år, inklusive genomförda indragningar.
export const totalSharesData = [
  { date: "2019", totalShares: 181622725 },
  { date: "2020", totalShares: 212327008 },
  { date: "2021", totalShares: 215111115 },
  { date: "2022", totalShares: 215111115 },
  { date: "2023", totalShares: 215604777 },
  { date: "2024", totalShares: 211833204 },
  { date: "2025", totalShares: 204462162 },
  { date: "2026", totalShares: shareCapitalChanges.at(-1).totalShares },
];

export const getTotalSharesForDate = (dateStr) => {
  const date = String(dateStr ?? "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(`${date}T00:00:00Z`))) {
    return totalSharesData.at(-1)?.totalShares ?? null;
  }
  const change = shareCapitalChanges.find((entry) => date < entry.date && date.slice(0, 4) === entry.date.slice(0, 4));
  if (change) return change.previousTotalShares;
  const latestChange = shareCapitalChanges.filter((entry) => entry.date <= date).at(-1);
  if (latestChange) return latestChange.totalShares;
  return totalSharesData.filter((entry) => entry.date <= date.slice(0, 4)).at(-1)?.totalShares
    ?? totalSharesData.at(-1)?.totalShares ?? null;
};
