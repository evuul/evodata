// Keep missing prices, exchange rates and incomplete observations distinct from zero.
export function buybackMetrics(summary) {
  const { usedSek, usedEur, mandateEur, sharesRepurchased, fallback, syncError } = summary ?? {};
  const shares =
    Number.isFinite(sharesRepurchased) && sharesRepurchased >= 0 && !(fallback && syncError && !sharesRepurchased)
      ? sharesRepurchased
      : null;
  const average = shares > 0 && Number.isFinite(usedSek) && usedSek > 0 ? usedSek / shares : null;
  const percent =
    shares !== null && Number.isFinite(usedEur) && usedEur >= 0 && Number.isFinite(mandateEur) && mandateEur > 0
      ? (100 * usedEur) / mandateEur
      : null;
  return { shares, average, percent };
}

export function dailyWindow(rows, days, today) {
  const byDate = new Map(rows.map((row) => [row.date, row]));
  // The daily feed usually ends at yesterday. Never slide past a missing closed day.
  const includesToday = Number.isFinite(byDate.get(today)?.avgPlayers);
  const start = Date.parse(today) - (days - Number(includesToday)) * 86400000;
  return Array.from({ length: days }, (_, index) => {
    const date = new Date(start + index * 86400000).toISOString().slice(0, 10);
    return byDate.get(date) ?? { date, avgPlayers: null };
  });
}
