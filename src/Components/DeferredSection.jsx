"use client";

// Mounts heavy below-the-fold content shortly before it enters the viewport.

import { useCallback, useState } from "react";
import { Box } from "@mui/material";
import { shouldShowDeferredContent } from "@/lib/deferredLoading";

export default function DeferredSection({ children, minHeight = 240, rootMargin = "400px 0px" }) {
  const [visible, setVisible] = useState(false);
  const observe = useCallback((anchor) => {
    if (!anchor) return;
    if (typeof IntersectionObserver !== "function") {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!shouldShowDeferredContent({ observerSupported: true, isIntersecting: entry?.isIntersecting })) return;
        setVisible(true);
        observer.disconnect();
      },
      { rootMargin }
    );
    observer.observe(anchor);
    return () => observer.disconnect();
  }, [rootMargin]);

  if (visible) return children;

  return (
    <Box
      ref={observe}
      aria-hidden="true"
      sx={{
        minHeight,
        borderRadius: "16px",
        background: "rgba(15,23,42,0.18)",
      }}
    />
  );
}
