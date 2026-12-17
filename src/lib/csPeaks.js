// Maintains daily and all-time lobby highs with atomic maximum writes.

import { normalizePlayers, normalizeYmd, stockholmYMDFromTs } from "./csMeasurements.js";
import { getKv, DEBUG } from "./csConnection.js";

const DEFAULT_LOBBY_ATH = (() => {
  const valueFromEnv = normalizePlayers(process.env.CS_DEFAULT_LOBBY_ATH_VALUE);
  if (valueFromEnv != null) {
    return {
      value: valueFromEnv,
      date: process.env.CS_DEFAULT_LOBBY_ATH_DATE || "2025-11-07",
      at: process.env.CS_DEFAULT_LOBBY_ATH_AT || null,
      updatedAt: new Date().toISOString(),
    };
  }
  return null;
})();

const GLOBAL_ATH_KEY = "cs:lobby:global-ath";
let globalAthCache = null;

const DAILY_PEAK_PREFIX = "cs:lobby:today-peak:";
const dailyPeakMem = new Map(); // key (ymd) -> entry

// Redis keeps the maximum inside one command so concurrent serverless requests cannot regress a peak.
const STORE_MAX_PEAK_SCRIPT = `
local candidate = cjson.decode(ARGV[1])
local existing = redis.call("GET", KEYS[1])

if existing then
  local ok, current = pcall(cjson.decode, existing)
  if ok and current and tonumber(current.value) and tonumber(current.value) >= tonumber(candidate.value) then
    return existing
  end
end

local serialized = cjson.encode(candidate)
redis.call("SET", KEYS[1], serialized)
return serialized
`;

function normalizeAthEntry(entry) {
  if (!entry || typeof entry !== "object") return null;
  const value = normalizePlayers(entry.value);
  if (value === null) return null;
  return {
    value,
    date: entry.date ?? null,
    at: entry.at ?? null,
    updatedAt: entry.updatedAt ?? null,
  };
}

export function selectHigherLobbyPeak(current, candidate) {
  const currentValue = normalizePlayers(current?.value);
  const candidateValue = normalizePlayers(candidate?.value);
  if (candidateValue == null) return current ?? null;
  if (currentValue != null && currentValue >= candidateValue) return current;
  return candidate;
}

async function storeMaximumPeak(key, entry, normalize) {
  const kv = await getKv();
  if (!kv) return { hasKv: false, entry: null };

  try {
    if (typeof kv.createScript !== "function") {
      throw new Error("KV-adaptern saknar atomärt scriptstöd");
    }
    const script = kv.createScript(STORE_MAX_PEAK_SCRIPT);
    const raw = await script.eval([key], [JSON.stringify(entry)]);
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    return { hasKv: true, entry: normalize(parsed) };
  } catch (err) {
    if (DEBUG) console.warn(`[csStore] KV atomic peak write failed for ${key}:`, err);
    return { hasKv: true, entry: null };
  }
}

export async function getGlobalLobbyAth() {
  if (globalAthCache) return globalAthCache;
  const kv = await getKv();
  if (!kv) {
    if (!globalAthCache && DEFAULT_LOBBY_ATH) globalAthCache = DEFAULT_LOBBY_ATH;
    return globalAthCache;
  }
  try {
    const raw = await kv.get(GLOBAL_ATH_KEY);
    if (!raw) return null;
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    const normalized = normalizeAthEntry(parsed);
    if (normalized) {
      globalAthCache = normalized;
      return normalized;
    }
  } catch (err) {
    if (DEBUG) console.warn(`[csStore] KV get global ATH failed:`, err);
  }
  if (!globalAthCache && DEFAULT_LOBBY_ATH) {
    globalAthCache = DEFAULT_LOBBY_ATH;
  }
  return globalAthCache;
}

export async function setGlobalLobbyAth(entry) {
  const normalized = normalizeAthEntry(entry);
  if (!normalized) return null;
  normalized.updatedAt = new Date().toISOString();
  const stored = await storeMaximumPeak(GLOBAL_ATH_KEY, normalized, normalizeAthEntry);
  const selected = stored.entry ?? selectHigherLobbyPeak(globalAthCache, normalized);
  globalAthCache = selected;
  return selected;
}

function dailyPeakKey(ymd) {
  return `${DAILY_PEAK_PREFIX}${ymd}`;
}

function normalizeDailyPeakEntry(entry, fallbackYmd) {
  if (!entry || typeof entry !== "object") return null;
  const value = normalizePlayers(entry.value);
  if (value == null) return null;
  const normalizedDate = normalizeYmd(entry.date) || normalizeYmd(fallbackYmd) || null;
  return {
    value,
    date: normalizedDate,
    at: typeof entry.at === "string" ? entry.at : null,
    updatedAt: typeof entry.updatedAt === "string" ? entry.updatedAt : null,
  };
}

async function loadDailyPeakFromKv(ymd) {
  const kv = await getKv();
  if (!kv) return null;
  try {
    const raw = await kv.get(dailyPeakKey(ymd));
    if (!raw) return null;
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    const normalized = normalizeDailyPeakEntry(parsed, ymd);
    if (normalized) {
      dailyPeakMem.set(ymd, normalized);
      return normalized;
    }
  } catch (err) {
    if (DEBUG) console.warn(`[csStore] KV get daily peak failed ${ymd}:`, err);
  }
  return null;
}

export async function getDailyLobbyPeak(ymd) {
  const normalizedYmd = normalizeYmd(ymd);
  if (!normalizedYmd) return null;
  const cached = dailyPeakMem.get(normalizedYmd);
  if (cached) return cached;
  return (await loadDailyPeakFromKv(normalizedYmd)) ?? null;
}

export async function maybeUpdateDailyLobbyPeak(totalPlayers, measuredAt) {
  const normalizedValue = normalizePlayers(totalPlayers);
  if (normalizedValue == null) return null;
  const ts = typeof measuredAt === "number" ? measuredAt : Date.parse(measuredAt);
  if (!Number.isFinite(ts)) return null;
  const ymd = normalizeYmd(stockholmYMDFromTs(ts));
  if (!ymd) return null;

  const candidate = {
    value: normalizedValue,
    date: ymd,
    at: new Date(ts).toISOString(),
    updatedAt: new Date().toISOString(),
  };
  const stored = await storeMaximumPeak(
    dailyPeakKey(ymd),
    candidate,
    (value) => normalizeDailyPeakEntry(value, ymd)
  );
  const selected = stored.entry ?? selectHigherLobbyPeak(dailyPeakMem.get(ymd), candidate);
  dailyPeakMem.set(ymd, selected);
  return selected;
}
