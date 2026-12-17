// Offline only. Read verified candidate exports and emit aggregate game values for review.
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { recoverLobbyDay } from "../src/lib/recoverLobbyDay.js";

const [, , directory, ...dates] = process.argv;
if (!directory || !dates.length) throw new Error("Provide an archive folder and dates to reconstruct");
const read = async (file) => JSON.parse(await readFile(join(directory, file), "utf8"));
const { dailyQuality } = await read("live.json");
const archive = {};
for (const file of (await readdir(directory)).sort()) {
  if (/^\d{4}-\d{2}-\d{2}\.json$/.test(file)) archive[file.slice(0, 10)] = (await read(file)).points;
}
const days = dates.map((date) => recoverLobbyDay(date, archive, dailyQuality));
console.log("// Reviewed per-game averages from the candidate archive. See docs/regular-lobby-history.md.");
console.log("export const recoveredLobbyDays = [");
for (const { date, sourceDates, rows } of days) {
  console.log(`  { date: "${date}", sourceDates: ${JSON.stringify(sourceDates)}, rows: {`);
  for (const [id, row] of Object.entries(rows)) console.log(`    "${id}": ${JSON.stringify(row)},`);
  console.log("  } },");
}
console.log("];");
