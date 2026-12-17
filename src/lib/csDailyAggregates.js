// Stores and rebuilds per-game daily aggregates from observations.

import { stockholmYMDFromTs, normalizeYmd } from "./csMeasurements.js";
import { getKv, DEBUG } from "./csConnection.js";
import { getDailySnapshot, setDailySnapshot } from "./csSnapshots.js";
import { deserializeDailyAggregates, serializeDailyAggregates } from "./dailyAggregatesSnapshot.js";

const DAILY_AGGREGATE_PIPELINE_BATCH_SIZE = 200;

function pastDates(days) {
  const out = [];
  const base = new Date();
  for (let i = 0; i < Math.max(1, days); i++) {
    const d = new Date(base.getTime());
    d.setDate(d.getDate() - i);
    const ymd = stockholmYMDFromTs(d.getTime());
    if (ymd && !out.includes(ymd)) out.push(normalizeYmd(ymd));
  }
  return out.reverse();
}

const dailyMem = new Map(); // key -> { sum, count, max, maxTs, latestValue, latestTs }
const DAILY_KEY = (slug, ymd) => `cs:daily:${slug}:${ymd}`;

function cloneDaily(entry) {
  if (!entry) return null;
  return {
    sum: entry.sum ?? 0,
    count: entry.count ?? 0,
    max: entry.max ?? null,
    maxTs: entry.maxTs ?? null,
    latestValue: entry.latestValue ?? null,
    latestTs: entry.latestTs ?? null,
  };
}

function parseDailyFromRaw(raw) {
  if (!raw || typeof raw !== "object") return null;
  const sum = Number(raw.sum);
  const count = Number(raw.count);
  const max = Number(raw.max);
  const maxTs = Number(raw.maxTs ?? raw.maxts);
  const latestValue = Number(raw.latestValue ?? raw.latest);
  const latestTs = Number(raw.latestTs ?? raw.latestts);
  return {
    sum: Number.isFinite(sum) ? sum : 0,
    count: Number.isFinite(count) ? count : 0,
    max: Number.isFinite(max) ? max : null,
    maxTs: Number.isFinite(maxTs) ? maxTs : null,
    latestValue: Number.isFinite(latestValue) ? latestValue : null,
    latestTs: Number.isFinite(latestTs) ? latestTs : null,
  };
}

async function ensureDailyEntry(slug, ymd) {
  const key = DAILY_KEY(slug, ymd);
  let entry = dailyMem.get(key);
  if (entry) return { key, entry };
  const kv = await getKv();
  if (kv) {
    try {
      const raw = await kv.hgetall(key);
      const parsed = parseDailyFromRaw(raw);
      if (parsed) entry = parsed;
    } catch (err) {
      if (DEBUG) console.warn(`[csStore] KV daily hgetall failed ${key}:`, err);
    }
  }
  if (!entry) {
    entry = { sum: 0, count: 0, max: null, maxTs: null, latestValue: null, latestTs: null };
  }
  dailyMem.set(key, entry);
  return { key, entry };
}

async function persistDailyEntry(key, entry, { incrementValue, timestamp }) {
  const kv = await getKv();
  if (!kv) return;
  try {
    const pipeline = kv.pipeline ? kv.pipeline() : null;
    if (pipeline) {
      pipeline.hincrby(key, "sum", incrementValue);
      pipeline.hincrby(key, "count", 1);
      pipeline.hset(key, {
        max: entry.max ?? incrementValue,
        maxTs: entry.maxTs ?? timestamp,
        latestValue: entry.latestValue ?? incrementValue,
        latestTs: entry.latestTs ?? timestamp,
      });
      await pipeline.exec();
    } else {
      await kv.hincrby(key, "sum", incrementValue);
      await kv.hincrby(key, "count", 1);
      await kv.hset(key, {
        max: entry.max ?? incrementValue,
        maxTs: entry.maxTs ?? timestamp,
        latestValue: entry.latestValue ?? incrementValue,
        latestTs: entry.latestTs ?? timestamp,
      });
    }
  } catch (err) {
    if (DEBUG) console.warn(`[csStore] KV daily persist failed ${key}:`, err);
  }
}

export async function updateDailyAggregate(slug, ts, value) {
  const ymdRaw = stockholmYMDFromTs(ts);
  const ymd = normalizeYmd(ymdRaw);
  if (!ymd) return;
  const { key, entry } = await ensureDailyEntry(slug, ymd);

  entry.sum = (entry.sum ?? 0) + value;
  entry.count = (entry.count ?? 0) + 1;
  if (entry.max == null || value > entry.max) {
    entry.max = value;
    entry.maxTs = ts;
  }
  entry.latestValue = value;
  entry.latestTs = ts;
  dailyMem.set(key, entry);

  await persistDailyEntry(
    key,
    entry,
    {
      incrementValue: value,
      timestamp: ts,
    }
  );
}

export async function getDailyAggregates(slugs, days = 30) {
  const unique = Array.from(new Set(slugs.filter(Boolean)));
  const result = new Map();
  for (const slug of unique) {
    result.set(slug, new Map());
  }
  if (!unique.length) {
    return result;
  }

  const dateList = pastDates(days + 1);
  const kv = await getKv();
  const requests = [];
  const pipelines = [];
  const supportsPipeline = typeof kv?.pipeline === "function";
  let pipeline = null;

  for (const slug of unique) {
    const dateMap = result.get(slug);
    for (const date of dateList) {
      const key = DAILY_KEY(slug, date);
      const memEntry = dailyMem.get(key);
      if (memEntry) {
        dateMap.set(date, cloneDaily(memEntry));
      } else if (supportsPipeline) {
        if (requests.length % DAILY_AGGREGATE_PIPELINE_BATCH_SIZE === 0) {
          pipeline = kv.pipeline();
          pipelines.push(pipeline);
        }
        requests.push({ slug, date });
        pipeline.hgetall(key);
      } else if (kv) {
        requests.push({ slug, date, direct: true });
      }
    }
  }

  if (pipelines.length) {
    try {
      const rawResults = (await Promise.all(pipelines.map((batch) => batch.exec()))).flat();
      for (let i = 0; i < requests.length; i++) {
        const { slug, date } = requests[i];
        const raw = rawResults?.[i];
        const parsed = parseDailyFromRaw(raw);
        if (parsed) {
          result.get(slug).set(date, parsed);
        }
      }
    } catch (err) {
      if (DEBUG) console.warn("[csStore] KV pipeline hgetall failed", err);
    }
  } else if (kv) {
    for (const req of requests) {
      const { slug, date } = req;
      try {
        const raw = await kv.hgetall(DAILY_KEY(slug, date));
        const parsed = parseDailyFromRaw(raw);
        if (parsed) result.get(slug).set(date, parsed);
      } catch (err) {
        if (DEBUG) console.warn("[csStore] KV hgetall failed", slug, date, err);
      }
    }
  }

  return result;
}

export async function getCachedDailyAggregates(slugs, days = 30, { force = false, ttlMs } = {}) {
  const { getRegularLobbyDailyHistory } = await import("./regularLobbyDailyStore.js");
  const { applyRegularLobbyDailyToAggregates } = await import("./regularLobbyDailySnapshot.js");
  const corrections = await getRegularLobbyDailyHistory();
  if (!force) {
    const cached = await getDailySnapshot(days);
    if (cached) return applyRegularLobbyDailyToAggregates(deserializeDailyAggregates(cached), corrections);
  }

  const aggregates = await getDailyAggregates(slugs, days);
  await setDailySnapshot(days, serializeDailyAggregates(aggregates), ttlMs);
  return applyRegularLobbyDailyToAggregates(aggregates, corrections);
}

function clearDailyCacheForSlug(slug) {
  const prefix = `cs:daily:${slug}:`;
  for (const key of dailyMem.keys()) {
    if (key.startsWith(prefix)) dailyMem.delete(key);
  }
}

export async function rebuildDailyAggregates(slug, samples) {
  if (!Array.isArray(samples) || !samples.length) {
    return;
  }
  const sorted = [...samples]
    .map((sample) => ({
      ts: Number(sample?.ts ?? sample?.timestamp),
      value: Number(sample?.value ?? sample?.players),
    }))
    .filter((sample) => Number.isFinite(sample.ts) && Number.isFinite(sample.value) && sample.value > 0)
    .sort((a, b) => a.ts - b.ts);

  if (!sorted.length) return;

  const byDay = new Map();
  for (const { ts, value } of sorted) {
    const ymd = normalizeYmd(stockholmYMDFromTs(ts));
    if (!ymd) continue;
    const entry = byDay.get(ymd) ?? {
      sum: 0,
      count: 0,
      max: null,
      maxTs: null,
      latestValue: null,
      latestTs: null,
    };
    entry.sum += value;
    entry.count += 1;
    if (entry.max == null || value > entry.max) {
      entry.max = value;
      entry.maxTs = ts;
    }
    entry.latestValue = value;
    entry.latestTs = ts;
    byDay.set(ymd, entry);
  }

  clearDailyCacheForSlug(slug);

  const kv = await getKv();
  const pipeline = kv?.pipeline ? kv.pipeline() : null;

  for (const [ymd, entry] of byDay) {
    const key = DAILY_KEY(slug, ymd);
    dailyMem.set(key, { ...entry });
    if (kv) {
      if (pipeline) {
        pipeline.del(key);
        pipeline.hset(key, {
          sum: String(entry.sum ?? 0),
          count: String(entry.count ?? 0),
          max: entry.max != null ? String(entry.max) : "",
          maxTs: entry.maxTs != null ? String(entry.maxTs) : "",
          latestValue: entry.latestValue != null ? String(entry.latestValue) : "",
          latestTs: entry.latestTs != null ? String(entry.latestTs) : "",
        });
      } else {
        await kv.del(key);
        await kv.hset(key, {
          sum: String(entry.sum ?? 0),
          count: String(entry.count ?? 0),
          max: entry.max != null ? String(entry.max) : "",
          maxTs: entry.maxTs != null ? String(entry.maxTs) : "",
          latestValue: entry.latestValue != null ? String(entry.latestValue) : "",
          latestTs: entry.latestTs != null ? String(entry.latestTs) : "",
        });
      }
    }
  }

  if (pipeline) {
    try {
      await pipeline.exec();
    } catch (err) {
      if (DEBUG) console.warn(`[csStore] KV pipeline rebuild failed ${slug}:`, err);
    }
  }
}
