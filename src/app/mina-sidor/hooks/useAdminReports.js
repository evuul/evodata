// Loads dashboard diagnostics, user activity and cost reports.

import { useCallback, useState } from "react";

export function useAdminReports({ token, authFetchJson, translate }) {
  const [adminOverviewLoading, setAdminOverviewLoading] = useState(false);
  const [adminOverviewError, setAdminOverviewError] = useState("");
  const [adminOverview, setAdminOverview] = useState(null);

  const [adminActivityLoading, setAdminActivityLoading] = useState(false);
  const [adminActivityError, setAdminActivityError] = useState("");
  const [adminActivityRows, setAdminActivityRows] = useState([]);
  const [adminActivityGeoSummary, setAdminActivityGeoSummary] = useState(null);

  const [adminCostLoading, setAdminCostLoading] = useState(false);
  const [adminCostError, setAdminCostError] = useState("");
  const [adminCostData, setAdminCostData] = useState(null);

  const loadAdminActivity = useCallback(async () => {
    if (!token) return;
    try {
      setAdminActivityLoading(true);
      setAdminActivityError("");
      const payload = await authFetchJson("/api/admin/activity", {
        method: "GET",
        cache: "no-store",
      });
      setAdminActivityRows(Array.isArray(payload?.users) ? payload.users : []);
      setAdminActivityGeoSummary(payload?.geoSummary || null);
    } catch {
      setAdminActivityRows([]);
      setAdminActivityGeoSummary(null);
      setAdminActivityError(translate("Kunde inte läsa aktivitet.", "Could not load activity."));
    } finally {
      setAdminActivityLoading(false);
    }
  }, [authFetchJson, token, translate]);

  const loadAdminCost = useCallback(async () => {
    if (!token) return;
    try {
      setAdminCostLoading(true);
      setAdminCostError("");
      const payload = await authFetchJson("/api/admin/cost?hours=72", {
        method: "GET",
        cache: "no-store",
      });
      setAdminCostData(payload || null);
    } catch {
      setAdminCostData(null);
      setAdminCostError(translate("Kunde inte läsa kostnadsdata.", "Could not load cost data."));
    } finally {
      setAdminCostLoading(false);
    }
  }, [authFetchJson, token, translate]);

  const loadAdminOverview = useCallback(async () => {
    if (!token) return;
    try {
      setAdminOverviewLoading(true);
      setAdminOverviewError("");
      const payload = await authFetchJson("/api/admin/overview?hours=72", { cache: "no-store" });
      setAdminOverview(payload || null);
    } catch {
      setAdminOverview(null);
      setAdminOverviewError(translate("Kunde inte läsa adminöversikten.", "Could not load admin overview."));
    } finally {
      setAdminOverviewLoading(false);
    }
  }, [authFetchJson, token, translate]);

  return {
    adminOverviewLoading, adminOverviewError, adminOverview, loadAdminOverview,
    adminActivityLoading, adminActivityError, adminActivityRows, adminActivityGeoSummary, loadAdminActivity,
    adminCostLoading, adminCostError, adminCostData, loadAdminCost,
  };
}
