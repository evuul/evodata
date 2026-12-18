// Estimates dividends from purchase lots or the shares held before each ex-date.
import { isBuyEligibleForDividend, resolveDividendExDate } from "./dividendEligibility.js";

export function dividendsFromLots({ lots, shares, acquisitionDate }, historical) {
  if (!Array.isArray(historical) || !historical.length) return null;
  const hasLots = Array.isArray(lots) && lots.length > 0;
  if (!hasLots && (typeof acquisitionDate !== "string" || !acquisitionDate.trim() || !(shares > 0))) return null;
  const purchases = hasLots ? lots : [{ date: acquisitionDate, shares }];
  return purchases.reduce((sum, lot) => {
    const quantity = Number(lot?.shares);
    if (!Number.isFinite(quantity) || quantity <= 0 || !lot?.date) return sum;
    const perShare = historical.reduce((amount, row) => {
      const dividend = Number(row?.dividendPerShare);
      if (!(dividend > 0) || !Number.isFinite(dividend)) return amount;
      return isBuyEligibleForDividend(lot.date, row) ? amount + dividend : amount;
    }, 0);
    return sum + perShare * quantity;
  }, 0);
}

export function dividendsFromTransactions(txs, historical) {
  if (!Array.isArray(historical) || !historical.length || !Array.isArray(txs) || !txs.length) return null;
  const normalizedTxs = txs
    .map((tx) => ({
      type: tx?.type === "buy" || tx?.type === "sell" ? tx.type : null,
      date: typeof tx?.date === "string" ? tx.date.slice(0, 10) : null,
      shares: Math.abs(Math.round(Number(tx?.shares))),
    }))
    .filter(
      (tx) =>
        (tx.type === "buy" || tx.type === "sell") &&
        /^\d{4}-\d{2}-\d{2}$/.test(String(tx.date || "")) &&
        Number.isFinite(tx.shares) &&
        tx.shares > 0
    )
    .sort((a, b) => {
      const c = a.date.localeCompare(b.date);
      if (c !== 0) return c;
      if (a.type !== b.type) return a.type === "buy" ? -1 : 1;
      return 0;
    });

  if (!normalizedTxs.length) return null;

  const dividends = historical
    .map((row) => ({
      exDate: resolveDividendExDate(row),
      dividendPerShare: Number(row?.dividendPerShare),
    }))
    .filter(
      (row) =>
        /^\d{4}-\d{2}-\d{2}$/.test(String(row.exDate || "")) &&
        Number.isFinite(row.dividendPerShare) &&
        row.dividendPerShare > 0
    )
    .sort((a, b) => a.exDate.localeCompare(b.exDate));

  if (!dividends.length) return null;

  let txIndex = 0;
  let holdings = 0;
  let total = 0;
  let counted = 0;
  let firstIncludedExDate = null;
  let lastIncludedExDate = null;

  for (const div of dividends) {
    while (txIndex < normalizedTxs.length && normalizedTxs[txIndex].date < div.exDate) {
      const tx = normalizedTxs[txIndex];
      if (tx.type === "buy") holdings += tx.shares;
      else holdings = Math.max(0, holdings - tx.shares);
      txIndex += 1;
    }
    if (holdings > 0) {
      total += holdings * div.dividendPerShare;
      counted += 1;
      if (!firstIncludedExDate) firstIncludedExDate = div.exDate;
      lastIncludedExDate = div.exDate;
    }
  }

  return {
    total,
    counted,
    firstIncludedExDate,
    lastIncludedExDate,
  };
}

export function resolveDividendTotal({ mode, manual, imported, transactions, purchases }) {
  if (mode === "manual" && manual !== "" && manual != null && Number.isFinite(Number(manual))) {
    return Number(manual);
  }
  if (imported != null && imported !== "" && Number.isFinite(Number(imported)) && Number(imported) >= 0) {
    return Number(imported);
  }
  return transactions ?? purchases ?? 0;
}

// An explicit zero is a valid manual amount. Imported trades otherwise use their dates.
export function resolveDividendMode(storedMode, amount, transactions) {
  if (storedMode === "acquisition") return "acquisition";
  const hasManualAmount = String(amount ?? "").trim() !== "" && Number.isFinite(Number(amount));
  if (storedMode === "manual" && hasManualAmount) return "manual";
  return Array.isArray(transactions) && transactions.length ? "acquisition" : "manual";
}
