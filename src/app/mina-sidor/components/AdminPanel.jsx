// Coordinates dashboard tabs and keeps user search state across tab changes.

import { useState } from "react";
import { Stack, Box, Typography, ToggleButtonGroup, ToggleButton } from "@mui/material";
import AdminOverview from "./AdminOverview";
import AdminTools from "./AdminTools";
import AdminActivity from "./AdminActivity";
import AdminUsers from "./AdminUsers";
import AdminMessageDialog from "./AdminMessageDialog";
import AdminSupport from "./AdminSupport";
import AdminCost from "./AdminCost";

export function AdminPanel({
    adminPanel, setAdminPanel,
    adminOverviewLoading,
    adminOverviewError,
    adminOverview,
    loadAdminOverview,
    translate, locale,
    // Actions
    handleAdminMailTest,
    handleAdminMailPreview,
    handleAdminAthPreview,
    handleAdminLobbyAthTest,
    handleAdminAthSendNow,
    handleAdminDailyAvgPreview,
    handleAdminDailyAvgSendNow,
    handleHourlyCampaignPreview,
    handleHourlyCampaignSend,
    loadAdminActivity,
    loadAdminUsers,
    loadAdminSupport,
    createDemoSupportTicket,
    openAdminSupportTicket,
    saveAlertsSettings,
    loadAdminCost,
    // State
    mailTestLoading,
    lobbyAthTestLoading,
    mailTestMessage,
    previewLoading,
    hourlyCampaignLoading,
    hourlyCampaignPreview,
    adminActivityLoading,
    adminActivityError,
    adminActivityRows,
    adminActivityGeoSummary,
    adminUsersLoading,
    adminUsersError,
    adminUsersRows,
    adminUsersTotal,
    adminPmDialogOpen,
    setAdminPmDialogOpen,
    adminPmRecipient,
    adminPmToEmail,
    setAdminPmToEmail,
    adminPmSubject,
    setAdminPmSubject,
    adminPmMessage,
    setAdminPmMessage,
    adminPmSending,
    adminPmStatus,
    openAdminPmDialog,
    sendAdminPm,
    applyAdminDonationTemplate,
    adminSupportLoading,
    adminSupportError,
    adminSupportRows,
    adminCostLoading,
    adminCostError,
    adminCostData,
    alertsSettingsLoading,
    alertsSettingsError,
    alertsTestOnlyAdmin,
    alertsAthEnabled,
    alertsDailyAvgEnabled,
    profileIdentity,
    user
}) {
    const [adminUserEmailFilter, setAdminUserEmailFilter] = useState("");

    const summaryCards = [
        {
            label: translate("Användare", "Users"),
            value: adminOverview?.totals?.users ?? (adminUsersTotal || adminUsersRows.length || "—"),
            detail: adminUsersRows.length ? translate("Registererade konton", "Registered accounts") : translate("Öppna fliken för att läsa in", "Open the tab to load"),
            color: "#a78bfa",
        },
        {
            label: translate("Aktiva nu", "Active now"),
            value: adminOverview?.totals?.activeUsers ?? (adminActivityRows.length || "—"),
            detail: adminActivityRows.length ? translate("Senaste aktivitet", "Recent activity") : translate("Öppna fliken för att läsa in", "Open the tab to load"),
            color: "#34d399",
        },
        {
            label: translate("Upstash reads", "Upstash reads"),
            value: adminOverview?.cost?.totals?.upstashReads ?? adminCostData?.totals?.upstashReads ?? "—",
            detail: translate("Senaste 72 timmarna", "Last 72 hours"),
            color: "#38bdf8",
        },
        {
            label: translate("Upstash writes", "Upstash writes"),
            value: adminOverview?.cost?.totals?.upstashWrites ?? adminCostData?.totals?.upstashWrites ?? "—",
            detail: translate("Skrivningar att hålla nere", "Writes to keep low"),
            color: "#fbbf24",
        },
    ];

    return (
        <Stack spacing={2} alignItems="center" sx={{ width: "100%" }}>
            <Box
                sx={{
                    width: "100%",
                    maxWidth: 1180,
                    display: "grid",
                    gridTemplateColumns: { xs: "1fr 1fr", md: "repeat(4, 1fr)" },
                    gap: 1,
                }}
            >
                {summaryCards.map((card) => (
                    <Box
                        key={card.label}
                        sx={{
                            p: { xs: 1.2, sm: 1.5 },
                            borderRadius: "14px",
                            border: "1px solid rgba(148,163,184,0.18)",
                            background: "rgba(15,23,42,0.5)",
                            minWidth: 0,
                        }}
                    >
                        <Typography sx={{ color: card.color, fontSize: "0.68rem", fontWeight: 800, letterSpacing: 1, textTransform: "uppercase" }}>
                            {card.label}
                        </Typography>
                        <Typography sx={{ color: "#f8fafc", fontWeight: 900, fontSize: { xs: "1.2rem", sm: "1.45rem" }, lineHeight: 1.2, mt: 0.35 }}>
                            {typeof card.value === "number" ? card.value.toLocaleString(locale === "sv" ? "sv-SE" : "en-US") : card.value}
                        </Typography>
                        <Typography sx={{ color: "rgba(226,232,240,0.58)", fontSize: "0.72rem", mt: 0.4 }}>
                            {card.detail}
                        </Typography>
                    </Box>
                ))}
            </Box>
            {adminPanel === "overview" ? (
                <AdminOverview
                    translate={translate}
                    loadAdminOverview={loadAdminOverview}
                    adminOverviewLoading={adminOverviewLoading}
                    adminOverviewError={adminOverviewError}
                    adminOverview={adminOverview}
                    locale={locale}
                />

            ) : null}
            <ToggleButtonGroup
                value={adminPanel}
                exclusive
                onChange={(_, value) => value && setAdminPanel(value)}
                size="small"
                sx={{
                    backgroundColor: "rgba(148,163,184,0.12)",
                    borderRadius: "999px",
                    p: 0.5,
                }}
            >
                <ToggleButton
                    value="overview"
                    sx={{ textTransform: "none", border: 0, borderRadius: "999px!important", px: 1.4, color: "rgba(226,232,240,0.8)", "&.Mui-selected": { color: "#f8fafc", backgroundColor: "rgba(56,189,248,0.25)" } }}
                >
                    {translate("Översikt", "Overview")}
                </ToggleButton>
                <ToggleButton
                    value="tools"
                    sx={{
                        textTransform: "none",
                        border: 0,
                        borderRadius: "999px!important",
                        px: 1.4,
                        color: "rgba(226,232,240,0.8)",
                        "&.Mui-selected": { color: "#f8fafc", backgroundColor: "rgba(56,189,248,0.25)" },
                    }}
                >
                    {translate("Verktyg", "Tools")}
                </ToggleButton>
                <ToggleButton
                    value="activity"
                    sx={{
                        textTransform: "none",
                        border: 0,
                        borderRadius: "999px!important",
                        px: 1.4,
                        color: "rgba(226,232,240,0.8)",
                        "&.Mui-selected": { color: "#f8fafc", backgroundColor: "rgba(34,197,94,0.25)" },
                    }}
                >
                    {translate("Aktivitet", "Activity")}
                </ToggleButton>
                <ToggleButton
                    value="users"
                    sx={{
                        textTransform: "none",
                        border: 0,
                        borderRadius: "999px!important",
                        px: 1.4,
                        color: "rgba(226,232,240,0.8)",
                        "&.Mui-selected": { color: "#f8fafc", backgroundColor: "rgba(167,139,250,0.28)" },
                    }}
                >
                    {translate("Användare", "Users")}
                </ToggleButton>
                <ToggleButton
                    value="cost"
                    sx={{
                        textTransform: "none",
                        border: 0,
                        borderRadius: "999px!important",
                        px: 1.4,
                        color: "rgba(226,232,240,0.8)",
                        "&.Mui-selected": { color: "#f8fafc", backgroundColor: "rgba(14,165,233,0.28)" },
                    }}
                >
                    {translate("Kostnad", "Cost")}
                </ToggleButton>
                <ToggleButton
                    value="support"
                    sx={{
                        textTransform: "none",
                        border: 0,
                        borderRadius: "999px!important",
                        px: 1.4,
                        color: "rgba(226,232,240,0.8)",
                        "&.Mui-selected": { color: "#f8fafc", backgroundColor: "rgba(245,158,11,0.22)" },
                    }}
                >
                    {translate("Support", "Support")}
                </ToggleButton>
            </ToggleButtonGroup>

            {adminPanel === "tools" ? (
                <AdminTools
                    mailTestLoading={mailTestLoading}
                    lobbyAthTestLoading={lobbyAthTestLoading}
                    hourlyCampaignLoading={hourlyCampaignLoading}
                    hourlyCampaignPreview={hourlyCampaignPreview}
                    translate={translate}
                    locale={locale}
                    alertsSettingsError={alertsSettingsError}
                    alertsTestOnlyAdmin={alertsTestOnlyAdmin}
                    saveAlertsSettings={saveAlertsSettings}
                    alertsAthEnabled={alertsAthEnabled}
                    alertsDailyAvgEnabled={alertsDailyAvgEnabled}
                    alertsSettingsLoading={alertsSettingsLoading}
                    handleAdminMailTest={handleAdminMailTest}
                    profileIdentity={profileIdentity}
                    user={user}
                    handleAdminMailPreview={handleAdminMailPreview}
                    previewLoading={previewLoading}
                    handleAdminAthPreview={handleAdminAthPreview}
                    handleAdminLobbyAthTest={handleAdminLobbyAthTest}
                    handleAdminAthSendNow={handleAdminAthSendNow}
                    handleAdminDailyAvgPreview={handleAdminDailyAvgPreview}
                    handleAdminDailyAvgSendNow={handleAdminDailyAvgSendNow}
                    handleHourlyCampaignPreview={handleHourlyCampaignPreview}
                    handleHourlyCampaignSend={handleHourlyCampaignSend}
                />

            ) : null}

            {mailTestMessage ? (
                <Typography sx={{ color: "rgba(226,232,240,0.78)", textAlign: "center" }}>
                    {mailTestMessage}
                </Typography>
            ) : null}

            {adminPanel === "activity" ? (
                <AdminActivity
                    loadAdminActivity={loadAdminActivity}
                    adminActivityLoading={adminActivityLoading}
                    translate={translate}
                    adminActivityError={adminActivityError}
                    adminActivityGeoSummary={adminActivityGeoSummary}
                    adminActivityRows={adminActivityRows}
                    locale={locale}
                />

            ) : null}

            {adminPanel === "users" ? (
                <AdminUsers
                    adminUserEmailFilter={adminUserEmailFilter}
                    adminUsersRows={adminUsersRows}
                    translate={translate}
                    adminUsersTotal={adminUsersTotal}
                    loadAdminUsers={loadAdminUsers}
                    adminUsersLoading={adminUsersLoading}
                    setAdminUserEmailFilter={setAdminUserEmailFilter}
                    openAdminPmDialog={openAdminPmDialog}
                    adminUsersError={adminUsersError}
                    locale={locale}
                />

            ) : null}

            <AdminMessageDialog
                adminPmDialogOpen={adminPmDialogOpen}
                setAdminPmDialogOpen={setAdminPmDialogOpen}
                translate={translate}
                adminPmRecipient={adminPmRecipient}
                adminPmToEmail={adminPmToEmail}
                setAdminPmToEmail={setAdminPmToEmail}
                adminPmSubject={adminPmSubject}
                setAdminPmSubject={setAdminPmSubject}
                adminPmMessage={adminPmMessage}
                setAdminPmMessage={setAdminPmMessage}
                adminPmStatus={adminPmStatus}
                applyAdminDonationTemplate={applyAdminDonationTemplate}
                sendAdminPm={sendAdminPm}
                adminPmSending={adminPmSending}
            />

            {adminPanel === "support" ? (
                <AdminSupport
                    loadAdminSupport={loadAdminSupport}
                    adminSupportLoading={adminSupportLoading}
                    translate={translate}
                    createDemoSupportTicket={createDemoSupportTicket}
                    adminSupportError={adminSupportError}
                    adminSupportRows={adminSupportRows}
                    locale={locale}
                    openAdminSupportTicket={openAdminSupportTicket}
                />

            ) : null}

            {adminPanel === "cost" ? (
                <AdminCost
                    loadAdminCost={loadAdminCost}
                    adminCostLoading={adminCostLoading}
                    translate={translate}
                    adminCostError={adminCostError}
                    adminCostData={adminCostData}
                />

            ) : null}
        </Stack>
    );
}
