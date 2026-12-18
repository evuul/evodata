"use client";

// Scope results to the active loader and ignore late responses after a refresh or unmount.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

// Pass a stable loader (module function or useCallback). Disabling clears the visible result.
export function useAsyncResource(load, enabled = true, merge) {
  const request = useMemo(() => ({ load, enabled }), [load, enabled]);
  const generation = useRef(0);
  const [result, setResult] = useState(null);

  const run = useCallback(
    async (options) => {
      if (!request.enabled) return;
      const id = ++generation.current;
      try {
        const data = await request.load(options);
        if (id !== generation.current) return;
        setResult((previous) => ({
          request,
          data: merge ? merge(previous?.request === request ? previous.data : null, data) : data,
          error: null,
        }));
      } catch (error) {
        if (id !== generation.current) return;
        setResult((previous) => ({
          request,
          data: previous?.request === request ? previous.data : null,
          error: error instanceof Error ? error : new Error("Request failed"),
        }));
      }
    },
    [request, merge],
  );

  useEffect(() => {
    run();
    return () => {
      generation.current += 1;
    };
  }, [run]);

  const refresh = useCallback(
    ({ force = true, silent = false } = {}) => {
      if (!enabled) return;
      if (!silent) {
        setResult((previous) =>
          previous?.request === request ? { ...previous, loading: true, error: null } : previous,
        );
      }
      return run({ force });
    },
    [enabled, request, run],
  );

  const current = result?.request === request ? result : null;
  return {
    data: current?.data ?? null,
    error: current?.error ?? null,
    loading: enabled && (!current || Boolean(current.loading)),
    refresh,
  };
}
