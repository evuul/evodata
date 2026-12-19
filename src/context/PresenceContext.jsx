"use client";

// Send heartbeats only while the page is visible and share the owner's count with the header.
import { createContext, useContext, useEffect, useState } from "react";
import { useAuth } from "./AuthContext";

const PresenceContext = createContext(null);
export const usePresence = () => useContext(PresenceContext);

export function PresenceProvider({ children }) {
  const { initialized, isAuthenticated, user } = useAuth();
  const owner = user?.canViewPresence === true;
  const [totals, setTotals] = useState(undefined);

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
          const { count, authenticated, guests } = data;
          if (Number.isSafeInteger(authenticated) && authenticated > 0 &&
              Number.isSafeInteger(guests) && guests >= 0 && count === authenticated + guests) {
            next = { count, authenticated, guests };
          }
        }
      } catch {
        // Retry on the next interval without interrupting the dashboard.
      } finally {
        clearTimeout(timeout);
        if (pending === controller) {
          pending = null;
          setTotals(owner ? next : undefined);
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
  }, [initialized, isAuthenticated, owner]);

  return <PresenceContext.Provider value={owner ? totals : null}>{children}</PresenceContext.Provider>;
}
