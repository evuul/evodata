"use client";

// Top-level live dashboard header and navigation for the casino score views.

import React from "react";
import dynamic from "next/dynamic";
import { Box, CircularProgress } from "@mui/material";
import styles from "./Dashboard.module.css";
import { useDashboardTheme } from "@/Components/ui/DashboardTheme";
import LiveHeaderTopBar from "./LiveHeaderTopBar";
import LiveHeaderOverviewSection from "./LiveHeaderOverviewSection";
import LiveHeaderPanelSwitcher from "./LiveHeaderPanelSwitcher";
import LiveHeaderPanelContent from "./LiveHeaderPanelContent";
import useDashboardPanelData from "./useDashboardPanelData";
import { useLiveHeaderModel } from "./useLiveHeaderModel";

const PanelLoader = () => (
  <Box
    sx={{
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      height: 280,
      width: "100%",
    }}
  >
    <CircularProgress size={28} sx={{ color: "#38bdf8" }} />
  </Box>
);

const LiveAiFairValuePanel = dynamic(() => import("./LiveAiFairValue"), { ssr: false, loading: PanelLoader });
const FinancialOverviewPanel = dynamic(() => import("./FinancialOverviewCard"), { ssr: false, loading: PanelLoader });
const GameshowEarningsPanel = dynamic(() => import("./LiveShowIntelligence"), { ssr: false, loading: PanelLoader });
const ShortIntelligencePanel = dynamic(() => import("./short-interest/ShortInterest"), { ssr: false, loading: PanelLoader });
const LivePlayersControlPanel = dynamic(() => import("./LivePlayersControlPanel"), { ssr: false, loading: PanelLoader });
const LiveMoneyCounterPanel = dynamic(() => import("./LiveMoneyCounter"), { ssr: false, loading: PanelLoader });
const LiveStockBuyBackInfoPanel = dynamic(() => import("./LiveStockBuyBackInfo"), { ssr: false, loading: PanelLoader });
const ReportViewPanel = dynamic(() => import("./ReportView"), { ssr: false, loading: PanelLoader });
const FaqPanel = dynamic(() => import("./FaqPanel"), { ssr: false, loading: PanelLoader });
const CashPositionPanel = dynamic(() => import("./CashPositionCard"), { ssr: false, loading: PanelLoader });
const CapitalAllocationPanel = dynamic(() => import("./CapitalAllocationCard"), { ssr: false, loading: PanelLoader });
const FinancialCalendarPanel = dynamic(() => import("./FinancialCalendarPanel"), { ssr: false, loading: PanelLoader });
const GameReleasesPanel = dynamic(() => import("./GameReleasesPanel"), { ssr: false, loading: PanelLoader });
const ExtendedLobbyPanel = dynamic(() => import("./ExtendedLobbyPanel"), { ssr: false, loading: PanelLoader });

export default function LiveHeader() {
  const model = useLiveHeaderModel();
  const theme = useDashboardTheme();
  const { activePanel, translate, cashView, setCashView } = model;
  const {
    data: panelData,
    loading: panelDataLoading,
    error: panelDataError,
    retry: retryPanelData,
  } = useDashboardPanelData({ activePanel, cashView });

  const panelContent = (
    <LiveHeaderPanelContent
      activePanel={activePanel}
      translate={translate}
      financialReports={panelData.financialReports}
      averagePlayersData={panelData.averagePlayersData}
      dividendData={panelData.dividendData}
      buybackData={panelData.buybackData}
      sharesData={panelData.sharesData}
      dataLoading={panelDataLoading}
      dataError={panelDataError}
      onRetryData={retryPanelData}
      cashView={cashView}
      setCashView={setCashView}
      panels={{
        LivePlayersControlPanel,
        FinancialOverviewPanel,
        CashPositionPanel,
        LiveAiFairValuePanel,
        GameshowEarningsPanel,
        ReportViewPanel,
        FaqPanel,
        LiveMoneyCounterPanel,
        LiveStockBuyBackInfoPanel,
        ShortIntelligencePanel,
        CapitalAllocationPanel,
        FinancialCalendarPanel,
        GameReleasesPanel,
        ExtendedLobbyPanel,
      }}
    />
  );
  return (
    <div className={styles.dashboard} data-theme={theme.name}>
      <LiveHeaderTopBar model={model} theme={theme} />
      <LiveHeaderPanelSwitcher model={model} themeName={theme.name}>
        {activePanel === "overview" ? <LiveHeaderOverviewSection model={model} /> : panelContent}
      </LiveHeaderPanelSwitcher>
    </div>
  );
}
