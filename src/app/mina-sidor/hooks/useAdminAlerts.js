// Loads and updates administrator alert preferences.

import { useCallback, useState } from "react";

export function useAdminAlerts({ token, authFetchJson, translate }) {
  const [alertsSettingsLoading, setAlertsSettingsLoading] = useState(false);
  const [alertsSettingsError, setAlertsSettingsError] = useState("");
  const [alertsTestOnlyAdmin, setAlertsTestOnlyAdmin] = useState(false);
  const [alertsAthEnabled, setAlertsAthEnabled] = useState(true);
  const [alertsDailyAvgEnabled, setAlertsDailyAvgEnabled] = useState(true);

  const requestSettings = useCallback(async (next) => {
    if (!token) return;
    const saving = next !== undefined;
    try {
      setAlertsSettingsLoading(true);
      setAlertsSettingsError("");
      const options = saving ? {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(next),
      } : { method: "GET", cache: "no-store" };
      const payload = await authFetchJson("/api/admin/alerts-settings", options);
      setAlertsTestOnlyAdmin(Boolean(payload?.settings?.testOnlyAdmin));
      setAlertsAthEnabled(Boolean(payload?.settings?.athEnabled));
      setAlertsDailyAvgEnabled(Boolean(payload?.settings?.dailyAvgEnabled));
    } catch {
      setAlertsSettingsError(saving
        ? translate("Kunde inte spara inställningar.", "Could not save settings.")
        : translate("Kunde inte läsa inställningar.", "Could not load settings."));
    } finally {
      setAlertsSettingsLoading(false);
    }
  }, [authFetchJson, token, translate]);

  const loadAlertsSettings = useCallback(() => requestSettings(), [requestSettings]);

  return {
    loadAlertsSettings,
    alertsSettingsLoading, alertsSettingsError, alertsTestOnlyAdmin,
    alertsAthEnabled, alertsDailyAvgEnabled, saveAlertsSettings: requestSettings,
  };
}
