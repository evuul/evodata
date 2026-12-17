// Deduplicates collected lobby snapshots by their source timestamp.

import { getKv, DEBUG } from "./csConnection.js";

const LOBBY_INGEST_CHECKPOINT_KEY = "cs:lobby:last-ingested-created-at";
let lobbyIngestCheckpointMemTs = 0;

function parseCheckpointTs(raw) {
  if (raw == null) return null;
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  if (typeof raw === "string") {
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  }
  if (typeof raw === "object") {
    const candidate = Number(raw.ts ?? raw.createdAtMs ?? raw.value);
    return Number.isFinite(candidate) ? candidate : null;
  }
  return null;
}

export async function shouldPersistLobbySnapshot(createdAtMs) {
  if (!Number.isFinite(createdAtMs) || createdAtMs <= 0) return false;

  if (Number.isFinite(lobbyIngestCheckpointMemTs) && lobbyIngestCheckpointMemTs >= createdAtMs) {
    return false;
  }

  const kv = await getKv();
  if (kv) {
    try {
      const raw = await kv.get(LOBBY_INGEST_CHECKPOINT_KEY);
      const kvTs = parseCheckpointTs(raw);
      if (Number.isFinite(kvTs)) {
        lobbyIngestCheckpointMemTs = Math.max(lobbyIngestCheckpointMemTs, kvTs);
      }
      if (Number.isFinite(kvTs) && kvTs >= createdAtMs) {
        return false;
      }
    } catch (err) {
      if (DEBUG) console.warn("[csStore] KV ingest checkpoint get failed:", err);
    }
  }

  lobbyIngestCheckpointMemTs = Math.max(lobbyIngestCheckpointMemTs, createdAtMs);

  if (kv) {
    try {
      await kv.set(
        LOBBY_INGEST_CHECKPOINT_KEY,
        JSON.stringify({
          ts: lobbyIngestCheckpointMemTs,
          updatedAt: new Date().toISOString(),
        })
      );
    } catch (err) {
      if (DEBUG) console.warn("[csStore] KV ingest checkpoint set failed:", err);
    }
  }

  return true;
}
