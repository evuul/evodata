// Persists player samples and reads bounded time series.

import { getKv, DEBUG } from "./csConnection.js";
import { normalizePlayers } from "./csMeasurements.js";
import { updateDailyAggregate } from "./csDailyAggregates.js";

// ---- In-memory fallback ----
const mem = {
  store: new Map(), // key -> [JSON string entries]
  lpush(key, entry) {
    const arr = this.store.get(key) || [];
    arr.unshift(entry);
    this.store.set(key, arr);
  },
  lrange(key, start, stop) {
    const arr = this.store.get(key) || [];
    const end = stop === -1 ? arr.length : Math.min(stop + 1, arr.length);
    return arr.slice(start, end);
  },
  ltrim(key, start, stop) {
    const arr = this.store.get(key) || [];
    const end = stop === -1 ? arr.length : Math.min(stop + 1, arr.length);
    const trimmed = arr.slice(start, end);
    this.store.set(key, trimmed);
  },
};

const KEY = (slug) => `cs:${slug}:samples`;
export const LOBBY_TOTAL_SERIES_ID = "lobby-total:v1";
const MAX_SAMPLES = (() => {
  const raw = Number(process.env.CS_MAX_SAMPLES);
  if (Number.isFinite(raw) && raw >= 1000) return Math.min(Math.round(raw), 500000);
  return 5000;
})();
const LOBBY_TOTAL_MAX_SAMPLES = (() => {
  const raw = Number(process.env.CS_LOBBY_TOTAL_MAX_SAMPLES);
  if (Number.isFinite(raw) && raw >= 8_640) return Math.min(Math.round(raw), 100_000);
  return 52_560; // One year at one sample every ten minutes.
})();
const MAX_SAMPLES_PER_DAY_FOR_RECENT_READ = 12 * 24;

export function seriesReadLimit(days, maxSamples = MAX_SAMPLES) {
  const safeDays = Math.max(1, Number(days) || 1);
  const recentWindowLimit = Math.ceil(safeDays * MAX_SAMPLES_PER_DAY_FOR_RECENT_READ);
  return Math.min(Math.max(1, Math.floor(maxSamples)), Math.max(500, recentWindowLimit));
}

export function lobbyTotalReadLimit(days, maxSamples = LOBBY_TOTAL_MAX_SAMPLES) {
  const safeDays = Math.max(1, Number(days) || 1);
  const tenMinuteSamples = Math.ceil(safeDays * 24 * 6 * 1.25);
  return Math.min(Math.max(1, Math.floor(maxSamples)), Math.max(500, tenMinuteSamples));
}

export async function getAllSamples(slug, limit = MAX_SAMPLES) {
  const kv = await getKv();
  const raw = kv
    ? await kv.lrange(KEY(slug), 0, Math.max(0, Math.min(limit, MAX_SAMPLES) - 1))
    : mem.lrange(KEY(slug), 0, Math.max(0, Math.min(limit, MAX_SAMPLES) - 1));
  return parseSeriesRows(raw, Number.NEGATIVE_INFINITY);
}

function parseSeriesRows(raw, since = Number.NEGATIVE_INFINITY) {
  const parsed = [];
  for (const r of raw || []) {
    try {
      const o = typeof r === "string" ? JSON.parse(r) : r;
      const normalized = normalizePlayers(o?.value);
      if (o && Number.isFinite(o.ts) && normalized != null && o.ts >= since) {
        const universeKey = typeof o.universeKey === "string" && o.universeKey.length <= 80
          ? o.universeKey
          : null;
        const includedGames = Number.isInteger(Number(o.includedGames)) && Number(o.includedGames) > 0
          ? Number(o.includedGames)
          : null;
        parsed.push({
          ts: o.ts,
          value: normalized,
          ...(universeKey ? { universeKey } : {}),
          ...(includedGames ? { includedGames } : {}),
        });
      }
    } catch {
      // ignore bad rows
    }
  }
  parsed.sort((a, b) => a.ts - b.ts);
  return parsed;
}

export async function getSeriesBulk(slugs, days = 30, options = {}) {
  const unique = Array.from(new Set(slugs.filter(Boolean)));
  if (!unique.length) return new Map();

  const since = Date.now() - Math.max(1, days) * 24 * 60 * 60 * 1000;
  const configuredLimit = Number(options?.maxSamplesPerSeries);
  const readLimit = Number.isFinite(configuredLimit) && configuredLimit > 0
    ? Math.min(seriesReadLimit(days), Math.max(1, Math.floor(configuredLimit)))
    : seriesReadLimit(days);
  const kv = await getKv();

  let rawLists = [];
  if (kv) {
    try {
      const pipeline = kv.pipeline();
      for (const slug of unique) {
        pipeline.lrange(KEY(slug), 0, readLimit - 1);
      }
      rawLists = await pipeline.exec();
    } catch (err) {
      if (DEBUG) console.warn("[csStore] KV pipeline failed, falling back to sequential", err);
      rawLists = [];
    }
  }

  if (!rawLists.length) {
    rawLists = unique.map((slug) =>
      kv ? kv.lrange(KEY(slug), 0, readLimit - 1) : mem.lrange(KEY(slug), 0, readLimit - 1)
    );
    if (kv) {
      rawLists = await Promise.all(
        rawLists.map(async (promise) => {
          try {
            return await promise;
          } catch {
            return [];
          }
        })
      );
    }
  }

  if (!kv) {
    rawLists = unique.map((slug) => mem.lrange(KEY(slug), 0, readLimit - 1));
  }

  const map = new Map();
  for (let i = 0; i < unique.length; i++) {
    const slug = unique[i];
    const raw = rawLists[i];
    const parsed = parseSeriesRows(raw, since);
    if (DEBUG) console.log(`[csStore] getSeriesBulk ${slug} days=${days} -> ${parsed.length} pts`);
    map.set(slug, parsed);
  }
  return map;
}

async function saveSampleWithRetention(
  slug,
  isoTs,
  players,
  { maxSamples = MAX_SAMPLES, updateDaily = true, metadata = null } = {}
) {
  const ts = Date.parse(isoTs);
  if (!Number.isFinite(ts)) throw new Error("Bad timestamp");
  const normalized = normalizePlayers(players);
  if (normalized == null) throw new Error("Bad value");

  const universeKey = typeof metadata?.universeKey === "string" && metadata.universeKey.length <= 80
    ? metadata.universeKey
    : null;
  const includedGames = Number.isInteger(Number(metadata?.includedGames)) && Number(metadata.includedGames) > 0
    ? Number(metadata.includedGames)
    : null;
  const entry = JSON.stringify({
    ts,
    value: normalized,
    ...(universeKey ? { universeKey } : {}),
    ...(includedGames ? { includedGames } : {}),
  });
  const key = KEY(slug);

  const kv = await getKv();
  if (kv) {
    await kv.lpush(key, entry);
    await kv.ltrim(key, 0, maxSamples - 1);
    if (DEBUG) console.log(`[csStore] KV save ${slug} ts=${ts} value=${normalized}`);
  } else {
    mem.lpush(key, entry);
    mem.ltrim(key, 0, maxSamples - 1);
    if (DEBUG) console.log(`[csStore] MEM save ${slug} ts=${ts} value=${normalized}`);
  }

  if (updateDaily) await updateDailyAggregate(slug, ts, normalized);
}

export async function saveSample(slug, isoTs, players) {
  return saveSampleWithRetention(slug, isoTs, players);
}

// Persists a lobby total and its game-universe signature independently of per-game history.
export async function saveLobbyTotalSample(isoTs, players, metadata = null) {
  return saveSampleWithRetention(LOBBY_TOTAL_SERIES_ID, isoTs, players, {
    maxSamples: LOBBY_TOTAL_MAX_SAMPLES,
    updateDaily: false,
    metadata,
  });
}

export async function getLobbyTotalSeries(days = 60) {
  const safeDays = Math.min(60, Math.max(1, Number(days) || 1));
  const since = Date.now() - safeDays * 24 * 60 * 60 * 1000;
  const readLimit = lobbyTotalReadLimit(safeDays);
  const kv = await getKv();
  const raw = kv
    ? await kv.lrange(KEY(LOBBY_TOTAL_SERIES_ID), 0, readLimit - 1)
    : mem.lrange(KEY(LOBBY_TOTAL_SERIES_ID), 0, readLimit - 1);
  return parseSeriesRows(raw, since);
}

export async function getLatestLobbyTotalSample() {
  const kv = await getKv();
  const raw = kv
    ? await kv.lrange(KEY(LOBBY_TOTAL_SERIES_ID), 0, 0)
    : mem.lrange(KEY(LOBBY_TOTAL_SERIES_ID), 0, 0);
  return parseSeriesRows(raw).at(-1) ?? null;
}

export async function getSeries(slug, days = 30) {
  const map = await getSeriesBulk([slug], days);
  return map.get(slug) ?? [];
}

export async function getLatestSample(slug) {
  const key = KEY(slug);
  const kv = await getKv();

  let rows;
  if (kv) {
    try {
      rows = await kv.lrange(key, 0, 50);
    } catch {
      rows = undefined;
    }
  } else {
    rows = mem.lrange(key, 0, 50);
  }

  if (!rows?.length) return null;

  for (const raw of rows) {
    try {
      const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
      const normalized = normalizePlayers(parsed?.value);
      if (parsed && Number.isFinite(parsed.ts) && normalized != null) {
        return { ts: parsed.ts, value: normalized };
      }
    } catch {
      // ignore JSON fel
    }
  }
  return null;
}
