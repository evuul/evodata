"use client";

// Keep dashboard navigation in sync with links and browser history.

import { useCallback, useEffect, useMemo, useState } from "react";

export function useLiveHeaderNavigation({ translate }) {
  const panelGroups = useMemo(
    () => [
      {
        id: "business",
        label: translate("Verksamheten", "Business"),
        options: [
          { value: "live", label: translate("Gameshows", "Gameshows") },
          { value: "extended", label: translate("Extended lobby", "Extended lobby") },
          { value: "releases", label: translate("Spelsläpp", "Game releases") },
        ],
      },
      {
        id: "financial",
        label: translate("Finansiellt", "Financials"),
        options: [
          { value: "financial", label: translate("Finansiell översikt", "Financial overview") },
          { value: "calendar", label: translate("Kalender", "Calendar") },
          { value: "gameshow", label: translate("Omsättningsprognos", "Revenue forecast") },
          { value: "report", label: translate("Rapportanalys", "Report analysis") },
        ],
      },
      {
        id: "share",
        label: translate("Aktien", "The share"),
        options: [
          { value: "fairvalue", label: translate("Modellvärde", "Model value") },
          { value: "buybacks", label: translate("Återköp", "Buybacks") },
          { value: "short", label: translate("Blankning", "Short interest") },
        ],
      },
      {
        id: "tools",
        label: translate("Verktyg", "Tools"),
        options: [{ value: "money", label: translate("Simulerad vinsttakt", "Simulated profit pace") }],
      },
      {
        id: "help",
        label: translate("Hjälp", "Help"),
        options: [{ value: "faq", label: translate("Metodik & FAQ", "Methodology & FAQ") }],
      },
    ],
    [translate],
  );
  const panelOptions = useMemo(() => panelGroups.flatMap((group) => group.options), [panelGroups]);

  const valid = useCallback((value) => panelOptions.some((option) => option.value === value), [panelOptions]);
  const readPanel = useCallback(() => {
    const value = new URLSearchParams(window.location.search).get("panel");
    return valid(value) ? value : "overview";
  }, [valid]);
  const [activePanel, setActivePanel] = useState(readPanel);

  useEffect(() => {
    const restore = () => setActivePanel(readPanel());
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, [readPanel]);

  const handlePanelChange = useCallback(
    (_, value) => {
      if (value !== "overview" && !valid(value)) return;
      if (activePanel !== value) {
        const url = new URL(window.location.href);
        if (value === "overview") url.searchParams.delete("panel");
        else url.searchParams.set("panel", value);
        window.history.pushState(null, "", url);
        setActivePanel(value);
      }
      window.scrollTo(0, 0);
    },
    [activePanel, valid],
  );

  return { activePanel, panelGroups, panelOptions, handlePanelChange };
}
