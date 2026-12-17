"use client";

// Loads report votes and rolls back optimistic changes on failure.

import { useState, useEffect } from "react";

function readVote(id) {
  try {
    const saved = window.localStorage.getItem(`reportVote:${id}`);
    return saved === "up" || saved === "down" ? saved : null;
  } catch {
    return null;
  }
}

function persistVote(id, vote) {
  try {
    const key = `reportVote:${id}`;
    if (vote) window.localStorage.setItem(key, vote);
    else window.localStorage.removeItem(key);
  } catch {
    // When storage is disabled the selection only lasts for this visit.
  }
}

export default function useReportVotes({ yearVoteId, quarterVoteId }) {
  const [votes, setVotes] = useState({});

  const loadVotes = async (id) => {
    if (!id) return;
    try {
      const res = await fetch(`/api/report-votes?id=${encodeURIComponent(id)}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = await res.json();
      setVotes((prevState) => ({
        ...prevState,
        [id]: {
          up: data?.up ?? 0,
          down: data?.down ?? 0,
          userVote: prevState[id]?.userVote ?? null,
        },
      }));
    } catch {
      // Vote counts are optional when the reporting service is unavailable.
    }
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    const ids = [yearVoteId, quarterVoteId].filter(Boolean);
    ids.forEach((id) => {
      const saved = readVote(id);
      if (saved) {
        setVotes((prevState) => ({
          ...prevState,
          [id]: { ...prevState[id], userVote: saved },
        }));
      }
      loadVotes(id);
    });
  }, [yearVoteId, quarterVoteId]);

  const handleVote = async (id, type) => {
    if (!id || !["up", "down"].includes(type)) return;
    const existing = votes[id]?.userVote;
    if (existing) return;
    setVotes((prevState) => ({
      ...prevState,
      [id]: {
        up: (prevState[id]?.up ?? 0) + (type === "up" ? 1 : 0),
        down: (prevState[id]?.down ?? 0) + (type === "down" ? 1 : 0),
        userVote: type,
      },
    }));
    persistVote(id, type);
    try {
      const res = await fetch("/api/report-votes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, type }),
      });
      if (!res.ok) throw new Error("vote failed");
    } catch {
      setVotes((prevState) => ({
        ...prevState,
        [id]: {
          up: (prevState[id]?.up ?? 0) - (type === "up" ? 1 : 0),
          down: (prevState[id]?.down ?? 0) - (type === "down" ? 1 : 0),
          userVote: null,
        },
      }));
      persistVote(id, null);
    }
  };

  return { votes, handleVote };
}
