"use client";

// Loads monthly comparisons only when an eligible account opens that view.

import { useState, useEffect } from "react";
import { fetchMonthlyLobbyActivity } from "@/lib/monthlyLobbyClient";

export default function useMonthlyActivity({ hasExtendedAccess, detailView }) {
  const [monthlyLoading, setMonthlyLoading] = useState(false);
  const [monthlyError, setMonthlyError] = useState("");
  const [monthlyComparisonData, setMonthlyComparisonData] = useState([]);
  const [monthlyComparisonYears, setMonthlyComparisonYears] = useState([]);
  const [monthlyGeneratedAt, setMonthlyGeneratedAt] = useState(null);

  useEffect(() => {
    if (!hasExtendedAccess) {
      setMonthlyComparisonData([]);
      setMonthlyComparisonYears([]);
      setMonthlyGeneratedAt(null);
      return undefined;
    }
    if (detailView !== "monthly") return undefined;

    let cancelled = false;
    setMonthlyLoading(true);
    setMonthlyError("");
    fetchMonthlyLobbyActivity()
      .then((payload) => {
        if (cancelled) return;
        setMonthlyComparisonData(Array.isArray(payload?.activity) ? payload.activity : []);
        setMonthlyComparisonYears(Array.isArray(payload?.years) ? payload.years : []);
        setMonthlyGeneratedAt(payload?.generatedAt || null);
      })
      .catch((error) => {
        if (cancelled) return;
        setMonthlyError(error instanceof Error ? error.message : String(error));
        setMonthlyComparisonData([]);
        setMonthlyComparisonYears([]);
        setMonthlyGeneratedAt(null);
      })
      .finally(() => {
        if (!cancelled) setMonthlyLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [detailView, hasExtendedAccess]);

  return {
    monthlyLoading, monthlyError, monthlyComparisonData, monthlyComparisonYears,
    monthlyGeneratedAt,
  };
}
