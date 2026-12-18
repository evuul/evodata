"use client";

// Loads monthly comparisons only when an eligible account opens that view.

import { useAsyncResource } from "@/hooks/useAsyncResource";
import { fetchMonthlyLobbyActivity } from "@/lib/monthlyLobbyClient";

export default function useMonthlyActivity({ hasExtendedAccess, detailView }) {
  const { data, error, loading } = useAsyncResource(
    fetchMonthlyLobbyActivity, hasExtendedAccess && detailView === "monthly"
  );
  return {
    monthlyLoading: loading,
    monthlyError: error?.message ?? "",
    monthlyComparisonData: Array.isArray(data?.activity) ? data.activity : [],
    monthlyComparisonYears: Array.isArray(data?.years) ? data.years : [],
    monthlyGeneratedAt: data?.generatedAt || null,
  };
}
