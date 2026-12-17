// Caches and persists overview, daily, monthly and per-game snapshots.

import { getKv, DEBUG } from "./csConnection.js";
import { normalizeGameAthSnapshot, mergeGameAthSnapshot } from "./gameAthSnapshot.js";

const overviewMem = new Map(); // key -> { snapshot, exp }
const DEFAULT_OVERVIEW_MEM_TTL = 24 * 60 * 60 * 1000; // 24h fallback
const OVERVIEW_SNAPSHOT_VERSION = "v4";

const DAILY_SNAPSHOT_PREFIX = "cs:lobby:daily-snapshot:";
const DAILY_SNAPSHOT_TTL_MS = (() => {
  const raw = Number(process.env.CS_DAILY_SNAPSHOT_TTL_MS);
  if (Number.isFinite(raw) && raw > 0) return Math.min(raw, 24 * 60 * 60 * 1000);
  return 6 * 60 * 60 * 1000; // default 6h
})();
const dailySnapshotMem = new Map(); // key -> { data, exp }

const LATEST_PLAYERS_SNAPSHOT_KEY = "cs:lobby:latest-players-snapshot:v1";
const GAME_ATH_SNAPSHOT_KEY = "cs:lobby:game-ath-snapshot:v1";
const MONTHLY_LOBBY_ACTIVITY_KEY = "cs:lobby:monthly-activity:v1";
const LATEST_PLAYERS_SNAPSHOT_TTL_MS = (() => {
  const raw = Number(process.env.CS_LATEST_PLAYERS_SNAPSHOT_TTL_MS);
  if (Number.isFinite(raw) && raw > 0) return Math.min(raw, 48 * 60 * 60 * 1000);
  return 12 * 60 * 60 * 1000;
})();
const MATERIALIZED_SNAPSHOT_MEM_TTL_MS = 60 * 1000;
let latestPlayersSnapshotMem = { data: null, exp: 0 };
let gameAthSnapshotMem = { data: null, exp: 0 };
let monthlyLobbyActivityMem = { data: null, exp: 0 };

function overviewKey(days) {
  const n = Number(days);
  const suffix = Number.isFinite(n) ? Math.round(n) : String(days ?? "default");
  return `cs:overview:${OVERVIEW_SNAPSHOT_VERSION}:${suffix}`;
}

function getOverviewMem(key) {
  const entry = overviewMem.get(key);
  if (!entry) return null;
  const { exp, snapshot } = entry;
  if (Number.isFinite(exp) && exp <= Date.now()) {
    overviewMem.delete(key);
    return null;
  }
  return snapshot;
}

function setOverviewMem(key, snapshot) {
  const staleAfter =
    snapshot?.meta?.staleAfter && typeof snapshot.meta.staleAfter === "string"
      ? Date.parse(snapshot.meta.staleAfter)
      : Number.NaN;
  const exp = Number.isFinite(staleAfter) ? staleAfter : Date.now() + DEFAULT_OVERVIEW_MEM_TTL;
  overviewMem.set(key, { snapshot, exp });
}

function dailySnapshotKey(days) {
  const n = Number(days);
  const suffix = Number.isFinite(n) ? Math.round(n) : String(days ?? "default");
  return `${DAILY_SNAPSHOT_PREFIX}${suffix}`;
}

function getDailySnapshotMem(key) {
  const hit = dailySnapshotMem.get(key);
  if (!hit) return null;
  if (hit.exp > Date.now()) return hit.data;
  dailySnapshotMem.delete(key);
  return null;
}

function setDailySnapshotMem(key, data, ttlMs = DAILY_SNAPSHOT_TTL_MS) {
  const exp = Date.now() + Math.max(60 * 1000, ttlMs);
  dailySnapshotMem.set(key, { data, exp });
  return exp;
}

export async function getOverviewSnapshot(days) {
  const key = overviewKey(days);
  const fromMem = getOverviewMem(key);
  if (fromMem) return fromMem;

  const kv = await getKv();
  if (!kv) return null;
  try {
    const raw = await kv.get(key);
    if (!raw) return null;
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (parsed && typeof parsed === "object") {
      setOverviewMem(key, parsed);
      if (DEBUG) console.log(`[csStore] KV overview hit ${key}`);
      return parsed;
    }
  } catch (err) {
    if (DEBUG) console.warn(`[csStore] KV overview get failed ${key}:`, err);
  }
  return null;
}

export async function setOverviewSnapshot(days, snapshot) {
  const key = overviewKey(days);
  setOverviewMem(key, snapshot);

  const kv = await getKv();
  if (!kv) return;
  try {
    await kv.set(key, JSON.stringify(snapshot));
    if (DEBUG) console.log(`[csStore] KV overview set ${key}`);
  } catch (err) {
    if (DEBUG) console.warn(`[csStore] KV overview set failed ${key}:`, err);
  }
}

export async function getMonthlyLobbyActivitySnapshot() {
  if (monthlyLobbyActivityMem.data && monthlyLobbyActivityMem.exp > Date.now()) {
    return monthlyLobbyActivityMem.data;
  }

  const kv = await getKv();
  if (!kv) return monthlyLobbyActivityMem.data;
  try {
    const raw = await kv.get(MONTHLY_LOBBY_ACTIVITY_KEY);
    if (!raw) return null;
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (!parsed || typeof parsed !== "object") return null;
    monthlyLobbyActivityMem = {
      data: parsed,
      exp: Date.now() + MATERIALIZED_SNAPSHOT_MEM_TTL_MS,
    };
    return parsed;
  } catch (err) {
    if (DEBUG) console.warn("[csStore] Monthly lobby activity get failed:", err);
    return monthlyLobbyActivityMem.data;
  }
}

export async function setMonthlyLobbyActivitySnapshot(snapshot) {
  if (!snapshot || typeof snapshot !== "object") return;
  monthlyLobbyActivityMem = {
    data: snapshot,
    exp: Date.now() + MATERIALIZED_SNAPSHOT_MEM_TTL_MS,
  };

  const kv = await getKv();
  if (!kv) return;
  try {
    await kv.set(MONTHLY_LOBBY_ACTIVITY_KEY, JSON.stringify(snapshot));
  } catch (err) {
    if (DEBUG) console.warn("[csStore] Monthly lobby activity set failed:", err);
  }
}

export async function getDailySnapshot(days) {
  const key = dailySnapshotKey(days);
  const memHit = getDailySnapshotMem(key);
  if (memHit) return memHit;

  const kv = await getKv();
  if (!kv) return null;
  try {
    const raw = await kv.get(key);
    if (!raw) return null;
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (!parsed || typeof parsed !== "object") return null;
    const exp = Number(parsed.expiresAt);
    if (Number.isFinite(exp) && exp < Date.now()) return null;
    const data = parsed.data ?? parsed.snapshot ?? null;
    if (!data) return null;
    dailySnapshotMem.set(key, { data, exp: Number.isFinite(exp) ? exp : Date.now() + DAILY_SNAPSHOT_TTL_MS });
    return data;
  } catch (err) {
    if (DEBUG) console.warn(`[csStore] KV daily snapshot get failed ${key}:`, err);
    return null;
  }
}

export async function setDailySnapshot(days, data, ttlMs = DAILY_SNAPSHOT_TTL_MS) {
  const key = dailySnapshotKey(days);
  const exp = setDailySnapshotMem(key, data, ttlMs);
  const kv = await getKv();
  if (!kv) return;
  try {
    await kv.set(
      key,
      JSON.stringify({
        expiresAt: exp,
        data,
      })
    );
    if (DEBUG) console.log(`[csStore] KV daily snapshot set ${key}`);
  } catch (err) {
    if (DEBUG) console.warn(`[csStore] KV daily snapshot set failed ${key}:`, err);
  }
}

export async function getLatestPlayersSnapshot() {
  if (latestPlayersSnapshotMem.data && latestPlayersSnapshotMem.exp > Date.now()) {
    return latestPlayersSnapshotMem.data;
  }
  const kv = await getKv();
  if (!kv) return null;
  try {
    const raw = await kv.get(LATEST_PLAYERS_SNAPSHOT_KEY);
    if (!raw) return null;
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    const exp = Number(parsed?.expiresAt);
    if (Number.isFinite(exp) && exp <= Date.now()) return null;
    const data = parsed?.data ?? null;
    if (!data || typeof data !== "object") return null;
    latestPlayersSnapshotMem = {
      data,
      exp: Math.min(
        Number.isFinite(exp) ? exp : Date.now() + LATEST_PLAYERS_SNAPSHOT_TTL_MS,
        Date.now() + MATERIALIZED_SNAPSHOT_MEM_TTL_MS
      ),
    };
    return data;
  } catch (err) {
    if (DEBUG) console.warn("[csStore] latest players snapshot get failed:", err);
    return null;
  }
}

export async function setLatestPlayersSnapshot(data, ttlMs = LATEST_PLAYERS_SNAPSHOT_TTL_MS) {
  if (!data || typeof data !== "object") return;
  const ttl = Math.max(60 * 1000, Number(ttlMs) || LATEST_PLAYERS_SNAPSHOT_TTL_MS);
  const exp = Date.now() + ttl;
  latestPlayersSnapshotMem = {
    data,
    exp: Date.now() + Math.min(ttl, MATERIALIZED_SNAPSHOT_MEM_TTL_MS),
  };
  const kv = await getKv();
  if (!kv) return;
  try {
    await kv.set(
      LATEST_PLAYERS_SNAPSHOT_KEY,
      JSON.stringify({
        expiresAt: exp,
        data,
      }),
      {
        ex: Math.ceil(ttl / 1000),
      }
    );
  } catch (err) {
    if (DEBUG) console.warn("[csStore] latest players snapshot set failed:", err);
  }
}

export async function getGameAthSnapshot() {
  if (gameAthSnapshotMem.data && gameAthSnapshotMem.exp > Date.now()) {
    return gameAthSnapshotMem.data;
  }
  const kv = await getKv();
  if (!kv) return null;
  try {
    const raw = await kv.get(GAME_ATH_SNAPSHOT_KEY);
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    const normalized = normalizeGameAthSnapshot(parsed);
    if (normalized) {
      gameAthSnapshotMem = {
        data: normalized,
        exp: Date.now() + MATERIALIZED_SNAPSHOT_MEM_TTL_MS,
      };
    }
    return normalized;
  } catch (err) {
    if (DEBUG) console.warn("[csStore] game ATH snapshot get failed:", err);
    return null;
  }
}

export async function setGameAthSnapshot(snapshot) {
  const normalized = normalizeGameAthSnapshot(snapshot);
  if (!normalized) return null;
  gameAthSnapshotMem = {
    data: normalized,
    exp: Date.now() + MATERIALIZED_SNAPSHOT_MEM_TTL_MS,
  };
  const kv = await getKv();
  if (!kv) return normalized;
  try {
    await kv.set(GAME_ATH_SNAPSHOT_KEY, JSON.stringify(normalized));
  } catch (err) {
    if (DEBUG) console.warn("[csStore] game ATH snapshot set failed:", err);
  }
  return normalized;
}

export async function updateGameAthSnapshot(items, updatedAt = new Date().toISOString()) {
  const current = await getGameAthSnapshot();
  // A missing snapshot must be seeded first, but a live-observed seed remains safe to extend.
  if (!current) return null;
  const merged = mergeGameAthSnapshot(current, items, updatedAt);
  if (!merged.changed) return merged.snapshot;
  return setGameAthSnapshot(merged.snapshot);
}
