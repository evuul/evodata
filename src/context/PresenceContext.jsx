"use client";

// Send heartbeats only while the page is visible and share the owner's count with the header.
import { createContext, useContext, useEffect, useState } from "react";
import { useAuth } from "./AuthContext";

const PresenceContext = createContext(null);
export const usePresence = () => useContext(PresenceContext);

export function PresenceProvider({ children }) {
  const { initialized, user } = useAuth();
  const owner = user?.canViewPresence === true;
  const [count, setCount] = useState(null);

  useEffect(() => {
    if (!initialized) return;
    let timer;
    let pending;
    async function refresh() {
      if (document.hidden || pending) return;
      const controller = new AbortController();
      pending = controller;
      const timeout = setTimeout(() => controller.abort(), 10000);
      let next = null;
      try {
        const response = await fetch(owner ? "/api/presence?count=1" : "/api/presence", {
          method: "POST",
          cache: "no-store",
          signal: controller.signal,
        });
        if (owner && response.ok) {
          const data = await response.json();
          if (Number.isSafeInteger(data.count) && data.count > 0) next = data.count;
        }
      } catch {
        // Retry on the next interval without interrupting the dashboard.
      } finally {
        clearTimeout(timeout);
        if (pending === controller) {
          pending = null;
          if (owner) setCount(next);
        }
      }
    }
    function stop() {
      clearInterval(timer);
      pending?.abort();
      pending = null;
    }
    function sync() {
      stop();
      if (document.hidden) return;
      refresh();
      timer = setInterval(refresh, 30000);
    }
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", sync);
    };
  }, [initialized, owner]);

  return <PresenceContext.Provider value={owner ? count : null}>{children}</PresenceContext.Provider>;
}
