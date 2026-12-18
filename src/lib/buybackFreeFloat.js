// Stores Evolution's ownership snapshots and calculates share and vote breakdowns.

export const TREASURY_OWNER_ID = "evolution-treasury";

export const FREE_FLOAT_OWNER_ASSUMPTIONS = Object.freeze([
  Object.freeze({
    id: "dart",
    name: "Candle Lake Ltd (Kenneth Dart)",
    shares: 59_910_335,
    holdingDate: "2026-09-15",
    category: "Strategisk ägare",
    excludeFromStrategicFloat: true,
  }),
  Object.freeze({
    id: "osterbahr",
    name: "Österbahr Ventures AB",
    shares: 21_763_850,
    holdingDate: "2026-09-10",
    category: "Strategisk ägare",
    excludeFromStrategicFloat: true,
  }),
  Object.freeze({ id: "capital-group", name: "Capital Group", shares: 5_733_118, holdingDate: "2026-11-30", category: "Fond" }),
  Object.freeze({ id: "blackrock", name: "BlackRock", shares: 5_209_601, holdingDate: "2026-11-30", category: "Fond" }),
  Object.freeze({ id: "vanguard", name: "Vanguard", shares: 4_662_966, holdingDate: "2026-11-30", category: "Fond" }),
  Object.freeze({ id: "richard-livingstone", name: "Richard Livingstone", shares: 3_548_978, holdingDate: "2026-11-26", category: "Privat ägare" }),
  Object.freeze({ id: "henric-wiman", name: "Henric Wiman privat och genom bolag", shares: 1_937_231, holdingDate: "2026-11-26", category: "Privat ägare" }),
  Object.freeze({ id: "avanza-pension", name: "Avanza Pension", shares: 1_903_039, holdingDate: "2026-11-26", category: "Pension" }),
  Object.freeze({ id: "futur-pension", name: "Futur Pension", shares: 1_556_808, holdingDate: "2026-11-26", category: "Pension" }),
  Object.freeze({ id: "liontrust", name: "Liontrust", shares: 1_524_214, holdingDate: "2026-11-30", category: "Fond" }),
]);

export const FREE_FLOAT_SNAPSHOT_DATE = "2026-12-18";
export const FREE_FLOAT_PREVIOUS_SNAPSHOT_DATE = "2026-09-15";
export const FREE_FLOAT_PREVIOUS_TOTAL_SHARES = 199_226_613;

export const buildInsiderOwnershipTrend = (items, { person } = {}) => {
  const matchingItems = (Array.isArray(items) ? items : []).filter((item) => {
    const instrument = String(item?.instrumentName || "").toLowerCase();
    return (
      (!person || item?.person === person) &&
      item?.direction &&
      instrument.includes("evolution") &&
      !instrument.includes("warrant") &&
      !instrument.includes("option")
    );
  });
  const buyShares = matchingItems.reduce((sum, item) => sum + (item.direction === "buy" ? toPositiveNumber(item.volume) : 0), 0);
  const sellShares = matchingItems.reduce((sum, item) => sum + (item.direction === "sell" ? toPositiveNumber(item.volume) : 0), 0);
  const netShares = buyShares - sellShares;
  return {
    buyShares,
    sellShares,
    netShares,
    direction: netShares > 0 ? "up" : netShares < 0 ? "down" : "flat",
    transactionCount: matchingItems.length,
  };
};

const toNumber = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
};

const toPositiveNumber = (value) => {
  const number = toNumber(value);
  return number != null && number > 0 ? number : 0;
};

const percentage = (shares, base) => base > 0 ? (shares / base) * 100 : null;

export const buildShareholderRows = ({
  owners = FREE_FLOAT_OWNER_ASSUMPTIONS, totalShares, companyTreasuryShares = 0,
  previousOwners = [], previousTotalShares = totalShares,
} = {}) => {
  const total = toPositiveNumber(totalShares);
  const votingShares = Math.max(total - toPositiveNumber(companyTreasuryShares), 0);
  const previousTotal = toPositiveNumber(previousTotalShares) || total;
  const previousById = new Map((Array.isArray(previousOwners) ? previousOwners : []).map((owner) => [owner?.id, owner]));
  return (Array.isArray(owners) ? owners : []).map((owner) => {
    const shares = toPositiveNumber(owner?.shares);
    const previousShares = toNumber(previousById.get(owner?.id)?.shares);
    const changeShares = previousShares != null ? shares - previousShares : null;
    const changePctPoints = previousShares != null && total > 0 && previousTotal > 0
      ? Number(((shares / total - previousShares / previousTotal) * 100).toFixed(6))
      : null;
    return {
      ...owner,
      shares,
      ownershipPct: percentage(shares, total),
      votingPct: percentage(owner?.id === TREASURY_OWNER_ID ? 0 : shares, votingShares),
      previousShares,
      changeShares,
      changePctPoints,
    };
  }).sort((left, right) => right.shares - left.shares);
};

export const calculateIndicativeFreeFloat = ({
  totalShares,
  companyTreasuryShares = 0,
  excludedOwners = FREE_FLOAT_OWNER_ASSUMPTIONS,
} = {}) => {
  const total = toPositiveNumber(totalShares);
  const treasury = Math.min(toPositiveNumber(companyTreasuryShares), total);
  const owners = Array.isArray(excludedOwners) ? excludedOwners : [];
  const strategicOwners = owners.filter((owner) => owner?.excludeFromStrategicFloat === true);
  const excludedOwnerShares = strategicOwners.reduce((sum, owner) => sum + toPositiveNumber(owner?.shares), 0);
  const freeFloatShares = Math.max(total - treasury - excludedOwnerShares, 0);

  return {
    totalShares: total,
    companyTreasuryShares: treasury,
    excludedOwnerShares,
    excludedOwners: strategicOwners,
    freeFloatShares,
    freeFloatPct: total > 0 ? (freeFloatShares / total) * 100 : null,
    excludedOwnerPct: total > 0 ? (excludedOwnerShares / total) * 100 : null,
  };
};

export const calculateShareholderOverview = ({
  totalShares,
  companyTreasuryShares = 0,
  owners = FREE_FLOAT_OWNER_ASSUMPTIONS,
  previousOwners = [],
  previousTotalShares,
} = {}) => {
  const total = toPositiveNumber(totalShares);
  const treasury = Math.min(toPositiveNumber(companyTreasuryShares), total);
  const rows = buildShareholderRows({ owners, totalShares: total, companyTreasuryShares: treasury, previousOwners, previousTotalShares });
  const namedShares = rows
    .filter((owner) => owner.id !== TREASURY_OWNER_ID && !owner.includedInOtherShares)
    .reduce((sum, owner) => sum + owner.shares, 0);
  const votingShares = total - treasury;
  const otherShares = Math.max(votingShares - namedShares, 0);
  return {
    rows,
    otherShares,
    otherOwnershipPct: percentage(otherShares, total),
    otherVotingPct: percentage(otherShares, votingShares),
    freeFloat: calculateIndicativeFreeFloat({ totalShares: total, companyTreasuryShares: treasury, excludedOwners: rows }),
  };
};

// Share counts from the previous owner list, used to calculate changes.
export const FREE_FLOAT_PREVIOUS_OWNERS = Object.freeze([
  Object.freeze({ id: "dart", shares: 59_910_335 }),
  Object.freeze({ id: "osterbahr", shares: 21_763_850 }),
  Object.freeze({ id: "capital-group", shares: 6_751_664 }),
  Object.freeze({ id: "blackrock", shares: 6_177_575 }),
  Object.freeze({ id: "vanguard", shares: 5_483_100 }),
  Object.freeze({ id: "richard-livingstone", shares: 3_548_978 }),
  Object.freeze({ id: "avanza-pension", shares: 1_896_986 }),
  Object.freeze({ id: "futur-pension", shares: 1_640_825 }),
  Object.freeze({ id: "avanza-fonder", shares: 1_662_505 }),
  Object.freeze({ id: "henric-wiman", shares: 1_698_776 }),
]);

export const FREE_FLOAT_SOURCE_URL =
  "https://www.evolution.com/investors/share-information/shareholder-structure";

export const calculateBuybackPctOfFreeFloat = (shares, freeFloatShares) => {
  const buybackShares = Number(shares);
  const freeFloat = Number(freeFloatShares);
  if (!Number.isFinite(buybackShares) || buybackShares < 0 || !Number.isFinite(freeFloat) || freeFloat <= 0) return null;
  return (buybackShares / freeFloat) * 100;
};
