// Coordinates the active admin section and its refresh schedule.

import { useState, useEffect, useCallback } from "react";
import { fetchAuthJson } from "@/lib/clientApi";
import { useAdminMail } from "./useAdminMail";
import { useAdminUsers } from "./useAdminUsers";
import { useAdminSupport } from "./useAdminSupport";
import { useAdminReports } from "./useAdminReports";
import { useAdminAlerts } from "./useAdminAlerts";

const REPORT_INTERVAL = 5 * 60_000;
const SUPPORT_INTERVAL = 60 * 60_000;

function usePanelRefresh(active, load, interval = REPORT_INTERVAL, visibleOnly = false) {
  useEffect(() => {
    if (!active) return;
    const refresh = () => {
      if (!visibleOnly || document.visibilityState !== "hidden") load();
    };
    refresh();
    const id = interval ? setInterval(refresh, interval) : null;
    if (visibleOnly) document.addEventListener("visibilitychange", refresh);
    return () => {
      if (id !== null) clearInterval(id);
      if (visibleOnly) document.removeEventListener("visibilitychange", refresh);
    };
  }, [active, load, interval, visibleOnly]);
}

export function useAdminTools({ token, identity, effectiveIsAdmin, translate }) {
  const [adminPanel, setAdminPanel] = useState("overview");
  const authFetchJson = useCallback((input, init = {}) => fetchAuthJson(token, input, init), [token]);
  const context = { token, authFetchJson, translate };
  const reports = useAdminReports(context);
  const users = useAdminUsers(context);
  const mail = useAdminMail(context);
  const support = useAdminSupport({ ...context, identity });
  const { loadAlertsSettings, ...alerts } = useAdminAlerts(context);
  const active = effectiveIsAdmin && token ? adminPanel : null;

  usePanelRefresh(active === "overview", reports.loadAdminOverview);
  usePanelRefresh(active === "activity", reports.loadAdminActivity);
  usePanelRefresh(active === "users", users.loadAdminUsers);
  usePanelRefresh(active === "cost", reports.loadAdminCost);
  usePanelRefresh(active === "support", support.loadAdminSupport, SUPPORT_INTERVAL, true);
  usePanelRefresh(active === "tools", loadAlertsSettings, null);

  return { adminPanel, setAdminPanel, ...reports, ...users, ...mail, ...support, ...alerts };
}
