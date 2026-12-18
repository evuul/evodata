"use client";

// Renders the authenticated portfolio dashboard and coordinates its feature sections.

import { useDashboardTheme } from "@/Components/ui/DashboardTheme";
import styles from "@/Components/Dashboard.module.css";
import { canViewExtendedLobby } from "@/lib/subscriberAccess";
import { Suspense, useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { Box, CircularProgress, Divider, Stack, Typography } from "@mui/material";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useLocale, useTranslate } from "@/context/LocaleContext";
import { useStockPriceContext } from "@/context/StockPriceContext";
import { useFxRateContext } from "@/context/FxRateContext";
import { usePlayersLive } from "@/context/PlayersLiveContext";
import MinaSidorHeader from "@/Components/MinaSidor/MinaSidorHeader";
import PortfolioHeroCard from "@/Components/MinaSidor/PortfolioHeroCard";
import ReturnBreakdownCard from "@/Components/MinaSidor/ReturnBreakdownCard";
import TraderPnlRow from "@/Components/MinaSidor/TraderPnlRow";
import OwnershipCards from "@/Components/MinaSidor/OwnershipCards";
import MinaSidorSectionNav from "@/Components/MinaSidor/MinaSidorSectionNav";
import UpcomingCalendarHighlights from "@/Components/MinaSidor/UpcomingCalendarHighlights";
import SupportCallout from "@/Components/SupportCallout";
import PremiumStatusCard from "@/Components/MinaSidor/PremiumStatusCard";
import DeferredSection from "@/Components/DeferredSection";
import { sectionDivider, sectionHeader, sectionRule, statusColors } from "@/Components/MinaSidor/styles";

import dividendData from "@/app/data/dividendData.json";
import financialCalendarEvents from "@/app/data/financialCalendar";
import { getStockholmTodayYmd } from "@/lib/livePlayersControlPanel";

import { usePortfolioData } from "@/app/mina-sidor/hooks/usePortfolioData";
import { usePortfolioActions } from "@/app/mina-sidor/hooks/usePortfolioActions";
import { useHoldingsForm } from "./hooks/useHoldingsForm";
import { useAdminTools } from "@/app/mina-sidor/hooks/useAdminTools";
import { useMinaSidorInbox } from "@/app/mina-sidor/hooks/useMinaSidorInbox";
import { useAccountSettings } from "./hooks/useAccountSettings";
import { buildMinaSidorViewHref, normalizeMinaSidorView } from "@/lib/minaSidorNavigation";

const SectionLoader = () => <Box sx={{ minHeight: 220 }} />;
const DividendCenterCard = dynamic(() => import("@/Components/MinaSidor/DividendCenterCard"), { loading: SectionLoader });
const PortfolioTimelineCard = dynamic(() => import("@/Components/MinaSidor/PortfolioTimelineCard"), { loading: SectionLoader });
const BuyImpactSimulatorCard = dynamic(() => import("@/Components/MinaSidor/BuyImpactSimulatorCard"), { loading: SectionLoader });
const HoldingsHistoryChart = dynamic(() => import("@/Components/MinaSidor/HoldingsHistoryChart"), { loading: SectionLoader });
const TransactionManagerDialog = dynamic(() => import("@/Components/MinaSidor/TransactionManagerDialog"));
const ValuationSignalCard = dynamic(() => import("@/Components/MinaSidor/ValuationSignalCard"), { loading: SectionLoader });
const ManageHoldingsModal = dynamic(() => import("@/Components/MinaSidor/ManageHoldingsModal"));
const SupportModal = dynamic(() => import("@/Components/MinaSidor/SupportModal"));
const AdminPanel = dynamic(() => import("@/app/mina-sidor/components/AdminPanel").then((module) => module.AdminPanel));
const AdminDialogs = dynamic(() => import("@/app/mina-sidor/components/AdminDialogs").then((module) => module.AdminDialogs));
const AccountSettingsDialog = dynamic(() =>
  import("@/app/mina-sidor/components/AccountSettingsDialog").then((module) => module.AccountSettingsDialog)
);
const AdminSupportInboxDialog = dynamic(() =>
  import("@/app/mina-sidor/components/AdminSupportInboxDialog").then((module) => module.AdminSupportInboxDialog)
);
const NotificationCenterCard = dynamic(() => import("@/app/mina-sidor/components/NotificationCenterCard"));
const ExtendedLobbyPanel = dynamic(() => import("@/Components/ExtendedLobbyPanel"), { loading: SectionLoader });

const contentWrapSx = { width: "100%", maxWidth: 1280, mx: "auto" };

const SectionHeading = ({ children }) => (
  <Box sx={contentWrapSx}>
    <Box sx={{ ...sectionHeader, justifyContent: "center" }}>
      <Box sx={sectionRule} />
      {children}
      <Box sx={sectionRule} />
    </Box>
  </Box>
);

const PageFallback = () => (
  <Box
    sx={{
      minHeight: "100vh",
      display: "grid",
      placeItems: "center",
      background: "var(--bg, #172b42)",
    }}
  >
    <CircularProgress size={30} sx={{ color: "#7dd3fc" }} />
  </Box>
);

export default function MinaSidorPage() {
  return (
    <Suspense fallback={<PageFallback />}>
      <MinaSidorContent />
    </Suspense>
  );
}

function MinaSidorContent() {
  const { initialized, user } = useAuth();
  if (!initialized) return <PageFallback />;
  return <AccountDashboard key={user?.email || "guest"} />;
}

function AccountDashboard() {
  const theme = useDashboardTheme();
  const translate = useTranslate();
  const { locale } = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const shouldLoadBuybacks = searchParams.get("vy") === "agande";
  const { token, isAuthenticated, user, changePassword, logout } = useAuth();
  const { stockPrice } = useStockPriceContext();
  const { rate: fxRate } = useFxRateContext();
  const {
    data: playersLive,
    lobbyStats,
    GAMES: playerGames,
    lastUpdated: playersLastUpdated,
  } = usePlayersLive();

  // --- Portfolio Data Hook ---
  const {
    profile, setProfile,
    loading, setLoading,
    error, setError,
    profileIdentity, setProfileIdentity,
    effectiveIsAdmin,
    isSubscriber,
    isFounder,
    founderSince,
    founderPublic, setFounderPublic,
    lobbyAthEmailEnabled, setLobbyAthEmailEnabled,
    gameAthEmailEnabled, setGameAthEmailEnabled,
    dailyAvgEmailEnabled, setDailyAvgEmailEnabled,
    dividendsReceived, setDividendsReceived,
    dividendInputMode, setDividendInputMode,
    isTraderMode, setIsTraderMode,

    currentPrice,
    upcomingDividend,
    lastDividend,
    totalValue,
    totalCost,
    todaysChangePercent,
    todaysHoldingChangeSek,
    estimatedDividendsFromDate,
    estimatedDividendsFromTransactions,
    dividendsReceivedSafe,
    totalReturnWithDividends,
    totalReturnPctWithDividends,
    traderPnl,
    breakEvenDisplay,
    breakEvenPaidBack,
    buybackSummary,
    buybackMandateSummary,
    greetingName,
    totalLivePlayers,
    livePlayersMeta,
  } = usePortfolioData({
    user,
    stockPrice,
    playersLive,
    playerGames,
    playersLastUpdated,
    fxRate,
    loadBuybacks: shouldLoadBuybacks,
  });

  // --- Portfolio Actions Hook ---
  const {
    handleBuy,
    handleSell,
    handleSet,
    handleImportTransactions,
    handleUpdateTransaction,
    handleDeleteTransaction,
  } = usePortfolioActions({ token, user, profile, setProfile, setLoading, setError, translate });

  // --- Admin Tools Hook ---
  const inboxIdentity = profileIdentity?.email || user?.email || "";
  const adminTools = useAdminTools({ token, identity: inboxIdentity, effectiveIsAdmin, translate });

  // --- Local State ---
  const [ownershipView, setOwnershipView] = useState("after");
  const [transactionsOpen, setTransactionsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const supportRequested = isAuthenticated && searchParams.get("support") === "1";
  const [supportOpen, setSupportOpen] = useState(supportRequested && !effectiveIsAdmin);
  const [adminSupportInboxOpen, setAdminSupportInboxOpen] = useState(supportRequested && effectiveIsAdmin);

  const holdings = useHoldingsForm({
    profile, email: user?.email, handleBuy, handleSell, handleSet, handleImportTransactions,
    setDividendsReceived, setDividendInputMode,
  });

  const {
    onTraderModeChange, savePlayerAlertPreference, notificationsSaving,
    saveFounderVisibility, founderVisibilitySaving, handleSaveProfileSettings,
    handleChangePasswordSettings, handleDeleteAccount,
  } = useAccountSettings({
    token, email: user?.email, changePassword, logout, router, translate, setError,
    setProfileIdentity, setIsTraderMode, isFounder, founderPublic, setFounderPublic,
  });

  const {
    supportIndicator,
    privateMessages,
    privateMessagesLoading,
    privateMessagesError,
    privateMessagesUnread,
    loadSupportIndicator,
    markPrivateMessagesRead,
    dismissPrivateMessages,
  } = useMinaSidorInbox({
    token,
    identity: inboxIdentity,
    isAuthenticated,
    effectiveIsAdmin,
    translate,
  });

  const triggerSupportPreview = useCallback((type) => {
    if (typeof window === "undefined") return;
    window.dispatchEvent(
      new CustomEvent("evodata.support.notify.preview", {
        detail: { type },
      })
    );
  }, []);

  const handleOpenSupport = useCallback(() => {
    if (effectiveIsAdmin) setAdminSupportInboxOpen(true);
    else setSupportOpen(true);
  }, [effectiveIsAdmin]);

  const { loadAdminSupport } = adminTools;
  useEffect(() => {
    if (adminSupportInboxOpen && effectiveIsAdmin) loadAdminSupport();
  }, [adminSupportInboxOpen, effectiveIsAdmin, loadAdminSupport]);

  const handleOpenPrivateMessages = useCallback(async () => {
    await markPrivateMessagesRead();
  }, [markPrivateMessagesRead]);

  const handleDeletePrivateMessages = useCallback(async () => {
    await dismissPrivateMessages();
  }, [dismissPrivateMessages]);

  const hasExtendedLobbyAccess = canViewExtendedLobby(user);
  const activeView = normalizeMinaSidorView(searchParams.get("vy"), {
    isAdmin: effectiveIsAdmin,
    hasExtendedAccess: hasExtendedLobbyAccess,
  });
  const handleViewChange = useCallback((view) => {
    const href = buildMinaSidorViewHref({
      pathname,
      search: searchParams.toString(),
      view,
      isAdmin: effectiveIsAdmin,
      hasExtendedAccess: hasExtendedLobbyAccess,
    });
    router.push(href, { scroll: false });
    if (typeof window !== "undefined") {
      window.requestAnimationFrame(() => {
        document.getElementById("mina-sidor-view-content")?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
  }, [effectiveIsAdmin, hasExtendedLobbyAccess, pathname, router, searchParams]);

  const dashboardTodayYmd = getStockholmTodayYmd();

  return (
    <Box className={styles.account} data-account="" data-theme={theme.name}>
      <Box sx={{ px: { xs: 1.5, sm: 3, md: 4 }, py: { xs: 1.25, md: 2 } }}>
        <Stack spacing={{ xs: 1.5, md: 2 }} alignItems="center">
          <Box sx={contentWrapSx}>
            <MinaSidorHeader
              theme={theme}
              translate={translate}
              totalLivePlayers={totalLivePlayers}
              livePlayersMeta={livePlayersMeta}
              onOpenSettings={() => setSettingsOpen(true)}
              onOpenSupport={handleOpenSupport}
              supportIndicator={supportIndicator}
              lobbyAthEmailEnabled={lobbyAthEmailEnabled}
              gameAthEmailEnabled={gameAthEmailEnabled}
              dailyAvgEmailEnabled={dailyAvgEmailEnabled}
              notificationsSaving={notificationsSaving}
              onToggleLobbyAthEmail={(next) =>
                savePlayerAlertPreference("lobbyAthEmail", setLobbyAthEmailEnabled, next, lobbyAthEmailEnabled)}
              onToggleGameAthEmail={(next) =>
                savePlayerAlertPreference("gameAthEmail", setGameAthEmailEnabled, next, gameAthEmailEnabled)}
              onToggleDailyAvgEmail={(next) =>
                savePlayerAlertPreference("dailyAvgEmail", setDailyAvgEmailEnabled, next, dailyAvgEmailEnabled)}
              isAdminView={effectiveIsAdmin}
              onPreviewUserSupportNotice={() => triggerSupportPreview("user")}
              onPreviewAdminSupportNotice={() => triggerSupportPreview("admin")}
              greetingName={greetingName}
              isFounder={isFounder}
              founderSince={founderSince}
              founderPublic={founderPublic}
              founderVisibilitySaving={founderVisibilitySaving}
              onToggleFounderVisibility={saveFounderVisibility}
              currentPrice={currentPrice}
              todaysChangePercent={todaysChangePercent}
              isTraderMode={isTraderMode}
              onToggleTraderMode={onTraderModeChange}
              hourlyComparison={lobbyStats?.hourlyComparison ?? null}
            />

            {privateMessagesLoading ? (
              <Typography sx={{ color: "rgba(226,232,240,0.7)", mt: 1 }}>
                {translate("Laddar notiser...", "Loading notifications...")}
              </Typography>
            ) : null}
            {privateMessages.length ? (
              <NotificationCenterCard
                privateMessages={privateMessages}
                unreadCount={privateMessagesUnread}
                locale={locale}
                translate={translate}
                onMarkRead={handleOpenPrivateMessages}
                onDelete={handleDeletePrivateMessages}
              />
            ) : null}
            {privateMessagesError ? (
              <Typography sx={{ color: statusColors.warning, mt: 1 }}>
                {privateMessagesError}
              </Typography>
            ) : null}

          </Box>

            <MinaSidorSectionNav
              activeView={activeView}
              isAdmin={effectiveIsAdmin}
              hasExtendedAccess={hasExtendedLobbyAccess}
              onChange={handleViewChange}
              translate={translate}
            />

          {error ? <Typography sx={{ color: statusColors.warning, fontWeight: 600 }}>{error}</Typography> : null}

          <Box id="mina-sidor-view-content" data-view={activeView} sx={{ ...contentWrapSx, scrollMarginTop: "92px" }}>
            {activeView === "oversikt" ? (
              <Stack spacing={{ xs: 1.5, md: 2 }}>
                <PortfolioHeroCard
                  translate={translate}
                  totalValue={totalValue}
                  totalCost={totalCost}
                  totalReturn={totalReturnWithDividends}
                  totalReturnPct={totalReturnPctWithDividends}
                  todaysHoldingChangeSek={todaysHoldingChangeSek}
                  todaysChangePercent={todaysChangePercent}
                  shares={profile.shares}
                  avgCost={profile.avgCost}
                  currentPrice={currentPrice}
                  dividendsReceived={dividendsReceivedSafe}
                  onManage={holdings.openDialog}
                />
                <SectionHeading>{translate("Din avkastning", "Your return")}</SectionHeading>
                <ReturnBreakdownCard
                  translate={translate}
                  totalCost={totalCost}
                  totalValue={totalValue}
                  dividendsReceived={dividendsReceivedSafe}
                />
                <UpcomingCalendarHighlights events={financialCalendarEvents} todayYmd={dashboardTodayYmd} locale={locale} translate={translate} />
                <PremiumStatusCard user={user} locale={locale} translate={translate} />
                {isTraderMode ? <TraderPnlRow translate={translate} pnl={traderPnl} /> : null}
              </Stack>
            ) : null}

            {activeView === "transaktioner" ? (
              <Stack spacing={{ xs: 1.5, md: 2 }}>
                <SectionHeading>{translate("Transaktioner & historik", "Transactions & history")}</SectionHeading>
                <DeferredSection minHeight={280}>
                  <PortfolioTimelineCard
                    translate={translate}
                    locale={locale}
                    profile={profile}
                    historicalDividends={
                      Array.isArray(dividendData?.historicalDividends) ? dividendData.historicalDividends : []
                    }
                    todayYmd={dashboardTodayYmd}
                    onManage={holdings.openDialog}
                    onManageTransactions={() => setTransactionsOpen(true)}
                  />
                </DeferredSection>
                <DeferredSection minHeight={360}>
                  <HoldingsHistoryChart
                    translate={translate}
                    profile={profile}
                    historicalDividends={
                      Array.isArray(dividendData?.historicalDividends) ? dividendData.historicalDividends : []
                    }
                  />
                </DeferredSection>
              </Stack>
            ) : null}

            {activeView === "utdelning" ? (
              <Stack spacing={{ xs: 1.5, md: 2 }}>
                <SectionHeading>{translate("Utdelning", "Dividends")}</SectionHeading>
                <DeferredSection minHeight={320}>
                  <DividendCenterCard
                    translate={translate}
                    shares={profile.shares}
                    avgCost={profile.avgCost}
                    currentPrice={currentPrice}
                    fxRate={fxRate}
                    dividendsReceived={dividendsReceivedSafe}
                    upcomingDividend={upcomingDividend}
                    lastDividend={lastDividend}
                  />
                </DeferredSection>
              </Stack>
            ) : null}

            {activeView === "agande" ? (
              <Stack spacing={{ xs: 1.5, md: 2 }}>
                <SectionHeading>{translate("Återköp & ditt ägande", "Buybacks & your ownership")}</SectionHeading>
                <OwnershipCards
                  translate={translate}
                  buybackSummary={buybackSummary}
                  buybackMandateSummary={buybackMandateSummary}
                  profileShares={profile.shares}
                  ownershipView={ownershipView}
                  onChangeView={setOwnershipView}
                />
              </Stack>
            ) : null}

            {activeView === "verktyg" ? (
              <Stack spacing={{ xs: 1.5, md: 2 }}>
                <SectionHeading>{translate("Köpsimulator", "Purchase simulator")}</SectionHeading>
                <DeferredSection minHeight={300}>
                  <BuyImpactSimulatorCard
                    translate={translate}
                    profile={profile}
                    currentPrice={currentPrice}
                    upcomingDividend={upcomingDividend}
                    lastDividend={lastDividend}
                  />
                </DeferredSection>
                <SectionHeading>{translate("Värderingssignal", "Valuation signal")}</SectionHeading>
                <DeferredSection minHeight={320}>
                  <ValuationSignalCard
                    translate={translate}
                    currentPrice={currentPrice}
                    isUnlocked={Boolean(effectiveIsAdmin || isSubscriber)}
                  />
                </DeferredSection>
              </Stack>
            ) : null}

            {activeView === "extended" && hasExtendedLobbyAccess ? (
              <Stack spacing={{ xs: 1.5, md: 2 }}>
                <SectionHeading>{translate("Extended lobby", "Extended lobby")}</SectionHeading>
                <ExtendedLobbyPanel embedded />
              </Stack>
            ) : null}

            {activeView === "admin" && effectiveIsAdmin ? (
              <Stack spacing={{ xs: 1.5, md: 2 }}>
                <SectionHeading>{translate("Admin", "Admin")}</SectionHeading>
                <PremiumStatusCard user={user} locale={locale} translate={translate} preview />
                <AdminPanel
                  translate={translate}
                  locale={locale}
                  {...adminTools}
                  profileIdentity={profileIdentity}
                  user={user}
                />
              </Stack>
            ) : null}

            {activeView !== "admin" ? <SupportCallout placement="mina_sidor" /> : null}
          </Box>

          <Divider sx={sectionDivider} />
        </Stack>
      </Box>

      {holdings.fields.open ? <ManageHoldingsModal
        {...holdings.fields}
        translate={translate}
        currentShares={profile.shares}
        currentAvgCost={profile.avgCost}
        dividendsReceived={dividendsReceived}
        breakEvenDisplay={breakEvenDisplay}
        breakEvenPaidBack={breakEvenPaidBack}
        estimatedDividendsFromDate={
          Number.isFinite(dividendsReceivedSafe) && dividendInputMode === "acquisition"
            ? dividendsReceivedSafe
            : Number.isFinite(estimatedDividendsFromTransactions)
            ? estimatedDividendsFromTransactions
            : estimatedDividendsFromDate
        }
        dividendInputMode={dividendInputMode}
        loading={loading}
      /> : null}

      {transactionsOpen ? <TransactionManagerDialog
        open={transactionsOpen}
        onClose={() => setTransactionsOpen(false)}
        translate={translate}
        profile={profile}
        loading={loading}
        onUpdate={handleUpdateTransaction}
        onDelete={handleDeleteTransaction}
      /> : null}

      {supportOpen ? <SupportModal
        open={supportOpen}
        onClose={() => {
          setSupportOpen(false);
          loadSupportIndicator();
        }}
        translate={translate}
        token={token}
        identity={inboxIdentity}
      /> : null}

      {effectiveIsAdmin && adminSupportInboxOpen ? <AdminSupportInboxDialog
        open={adminSupportInboxOpen}
        onClose={() => setAdminSupportInboxOpen(false)}
        translate={translate}
        locale={locale}
        loading={adminTools.adminSupportLoading}
        error={adminTools.adminSupportError}
        rows={adminTools.adminSupportRows}
        onRefresh={adminTools.loadAdminSupport}
        onOpenTicket={(id) => adminTools.openAdminSupportTicket?.(id)}
      /> : null}

      {effectiveIsAdmin && (adminTools.previewOpen || adminTools.adminSupportDialogOpen) ? <AdminDialogs
        {...adminTools}
        translate={translate}
      /> : null}

      {settingsOpen ? <AccountSettingsDialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        translate={translate}
        email={profileIdentity?.email || user?.email || ""}
        firstName={profileIdentity?.firstName || user?.firstName || ""}
        lastName={profileIdentity?.lastName || user?.lastName || ""}
        onSaveProfile={handleSaveProfileSettings}
        onChangePassword={handleChangePasswordSettings}
        onDeleteAccount={handleDeleteAccount}
      /> : null}
    </Box>
  );
}
