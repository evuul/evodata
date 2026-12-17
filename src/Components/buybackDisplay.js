// Formats share counts, percentages, currencies and buyback periods.

export const fmtNum = (n) => (Number.isFinite(n) ? n.toLocaleString('sv-SE') : '–');
export const fmtThousands = (n, digits = 1) =>
  Number.isFinite(n) ? n.toLocaleString('sv-SE', { maximumFractionDigits: digits }) : '–';
export const fmtPercent = (value) => {
  if (!Number.isFinite(value)) return '–';
  const digits = value >= 0.1 ? 2 : 3;
  return `${value.toLocaleString('sv-SE', { minimumFractionDigits: digits, maximumFractionDigits: digits })}%`;
};

export const fmtCurrency = (value) =>
  Number.isFinite(value)
    ? value.toLocaleString('sv-SE', { style: 'currency', currency: 'SEK', maximumFractionDigits: value >= 1_000_000 ? 0 : 2 })
    : '–';

export const fmtEuroMillions = (value) =>
  Number.isFinite(value)
    ? `${(value / 1_000_000).toLocaleString('sv-SE', {
        maximumFractionDigits: value >= 1_000_000_000 ? 0 : 1,
      })} M€`
    : '–';

export const toLabel = (datum) => {
  if (!datum) return '';
  if (/^\d{4}-V\d{2}$/.test(datum)) return datum.replace('-V', ' v');
  if (/^\d{4}-\d{2}-\d{2}$/.test(datum)) return datum.slice(5);
  if (/^\d{4}-\d{2}$/.test(datum)) return datum;
  return String(datum);
};
