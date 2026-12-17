// Renders email previews and administrator delivery controls.

import { Stack, Typography, Button } from "@mui/material";
import FounderAchievementBadge from "@/Components/MinaSidor/FounderAchievementBadge";
import { FOUNDER_PROGRAM } from "@/config/founderProgram";
import AdminAlertSettings from "./AdminAlertSettings";

export default function AdminTools({
    mailTestLoading, lobbyAthTestLoading, hourlyCampaignLoading, hourlyCampaignPreview,
    translate, locale, alertsSettingsError, alertsTestOnlyAdmin, saveAlertsSettings,
    alertsAthEnabled, alertsDailyAvgEnabled, alertsSettingsLoading,
    handleAdminMailTest, profileIdentity, user, handleAdminMailPreview, previewLoading,
    handleAdminAthPreview, handleAdminLobbyAthTest, handleAdminAthSendNow,
    handleAdminDailyAvgPreview, handleAdminDailyAvgSendNow,
    handleHourlyCampaignPreview, handleHourlyCampaignSend,
  }) {
    const mailActionLoading = Boolean(mailTestLoading || lobbyAthTestLoading || hourlyCampaignLoading);
    const hourlyCampaignRemaining = Number(hourlyCampaignPreview?.remainingRecipients) || 0;

    return (
        <Stack spacing={1.2} sx={{ width: "100%", alignItems: "center" }}>
            <Stack spacing={0.7} sx={{ width: "100%", maxWidth: 980, alignItems: "center" }}>
                <Typography sx={{ color: "rgba(226,232,240,0.78)", textAlign: "center", fontWeight: 800 }}>
                    {translate("Förhandsvisning av Founder-utmärkelse", "Founder achievement preview")}
                </Typography>
                <Typography sx={{ color: "rgba(148,163,184,0.68)", textAlign: "center", fontSize: "0.76rem" }}>
                    {translate(
                        "Detta är endast en adminförhandsvisning och ger inte ditt konto Founder-status.",
                        "This is an admin-only preview and does not give your account Founder status."
                    )}
                </Typography>
                <FounderAchievementBadge
                    locale={locale}
                    translate={translate}
                    founderSince={FOUNDER_PROGRAM.launchedAt}
                    founderPublic={false}
                    founderVisibilitySaving
                />
            </Stack>
            <AdminAlertSettings
                translate={translate}
                alertsSettingsError={alertsSettingsError}
                alertsTestOnlyAdmin={alertsTestOnlyAdmin}
                saveAlertsSettings={saveAlertsSettings}
                alertsAthEnabled={alertsAthEnabled}
                alertsDailyAvgEnabled={alertsDailyAvgEnabled}
                alertsSettingsLoading={alertsSettingsLoading}
            />

            <Stack direction="row" spacing={1} flexWrap="wrap" justifyContent="center">
                <Button
                    variant="outlined"
                    onClick={() => handleAdminMailTest(profileIdentity, user?.email)}
                    disabled={mailActionLoading}
                    sx={{
                        textTransform: "none",
                        borderColor: "rgba(255,255,255,0.75)",
                        color: "#ffffff",
                        "&:hover": {
                            borderColor: "#ffffff",
                            backgroundColor: "rgba(255,255,255,0.08)",
                        },
                        "&.Mui-disabled": {
                            opacity: 1,
                            borderColor: "rgba(255,255,255,0.42)",
                            color: "rgba(255,255,255,0.72)",
                            backgroundColor: "rgba(255,255,255,0.06)",
                        },
                    }}
                >
                    {mailTestLoading
                        ? translate("Skickar testmail...", "Sending test email...")
                        : translate("Skicka testmail", "Send test email")}
                </Button>
                <Button
                    variant="outlined"
                    onClick={() => handleAdminMailPreview("welcome")}
                    disabled={previewLoading}
                    sx={{
                        textTransform: "none",
                        borderColor: "rgba(34,197,94,0.45)",
                        color: "#bbf7d0",
                        "&:hover": {
                            borderColor: "rgba(34,197,94,0.75)",
                            backgroundColor: "rgba(34,197,94,0.1)",
                        },
                    }}
                >
                    {translate("Preview welcome", "Preview welcome")}
                </Button>
                <Button
                    variant="outlined"
                    onClick={() => handleAdminMailPreview("reset")}
                    disabled={previewLoading}
                    sx={{
                        textTransform: "none",
                        borderColor: "rgba(167,139,250,0.45)",
                        color: "#ddd6fe",
                        "&:hover": {
                            borderColor: "rgba(167,139,250,0.75)",
                            backgroundColor: "rgba(167,139,250,0.1)",
                        },
                    }}
                >
                    {translate("Preview reset", "Preview reset")}
                </Button>
                <Button
                    variant="outlined"
                    onClick={handleAdminAthPreview}
                    disabled={previewLoading}
                    sx={{
                        textTransform: "none",
                        borderColor: "rgba(245,158,11,0.45)",
                        color: "#fde68a",
                        "&:hover": {
                            borderColor: "rgba(245,158,11,0.75)",
                            backgroundColor: "rgba(245,158,11,0.08)",
                        },
                    }}
                >
                    {translate("Preview ATH", "Preview ATH")}
                </Button>
                <Button
                    variant="outlined"
                    onClick={handleAdminLobbyAthTest}
                    disabled={mailActionLoading}
                    sx={{
                        textTransform: "none",
                        borderColor: "rgba(192,132,252,0.55)",
                        color: "#e9d5ff",
                        "&:hover": {
                            borderColor: "rgba(192,132,252,0.85)",
                            backgroundColor: "rgba(168,85,247,0.1)",
                        },
                    }}
                >
                    {lobbyAthTestLoading
                        ? translate("Skickar lobby-test...", "Sending lobby test...")
                        : translate("Skicka test: lobby-ATH", "Send test: lobby ATH")}
                </Button>
                <Button
                    variant="outlined"
                    onClick={handleAdminAthSendNow}
                    disabled={mailActionLoading}
                    sx={{
                        textTransform: "none",
                        borderColor: "rgba(251,191,36,0.5)",
                        color: "#fcd34d",
                        "&:hover": {
                            borderColor: "rgba(251,191,36,0.8)",
                            backgroundColor: "rgba(251,191,36,0.08)",
                        },
                    }}
                >
                    {mailTestLoading
                        ? translate("Skickar ATH...", "Sending ATH...")
                        : translate("Skicka ATH nu", "Send ATH now")}
                </Button>
                <Button
                    variant="outlined"
                    onClick={handleAdminDailyAvgPreview}
                    disabled={previewLoading}
                    sx={{
                        textTransform: "none",
                        borderColor: "rgba(96,165,250,0.45)",
                        color: "#bfdbfe",
                        "&:hover": {
                            borderColor: "rgba(96,165,250,0.75)",
                            backgroundColor: "rgba(96,165,250,0.08)",
                        },
                    }}
                >
                    {translate("Preview daily AVG", "Preview daily AVG")}
                </Button>
                <Button
                    variant="outlined"
                    onClick={handleAdminDailyAvgSendNow}
                    disabled={mailActionLoading}
                    sx={{
                        textTransform: "none",
                        borderColor: "rgba(14,165,233,0.5)",
                        color: "#7dd3fc",
                        "&:hover": {
                            borderColor: "rgba(14,165,233,0.8)",
                            backgroundColor: "rgba(14,165,233,0.1)",
                        },
                    }}
                >
                    {mailTestLoading
                        ? translate("Skickar daily AVG...", "Sending daily AVG...")
                        : translate("Skicka daily AVG nu", "Send daily AVG now")}
                </Button>
                <Button
                    variant="outlined"
                    onClick={handleHourlyCampaignPreview}
                    disabled={hourlyCampaignLoading || previewLoading}
                    sx={{
                        textTransform: "none",
                        borderColor: "rgba(45,212,191,0.5)",
                        color: "#99f6e4",
                        "&:hover": {
                            borderColor: "rgba(45,212,191,0.8)",
                            backgroundColor: "rgba(45,212,191,0.08)",
                        },
                    }}
                >
                    {hourlyCampaignLoading
                        ? translate("Laddar Hourly-mejl...", "Loading Hourly email...")
                        : translate("Preview: Hourly Premium", "Preview: Hourly Premium")}
                </Button>
                <Button
                    variant="outlined"
                    onClick={handleHourlyCampaignSend}
                    disabled={mailActionLoading || hourlyCampaignRemaining <= 0}
                    sx={{
                        textTransform: "none",
                        borderColor: "rgba(20,184,166,0.7)",
                        color: "#5eead4",
                        "&:hover": {
                            borderColor: "rgba(45,212,191,0.95)",
                            backgroundColor: "rgba(20,184,166,0.12)",
                        },
                    }}
                >
                    {translate(
                        `Skicka Hourly till ${hourlyCampaignRemaining || "…"}`,
                        `Send Hourly to ${hourlyCampaignRemaining || "…"}`
                    )}
                </Button>
            </Stack>
        </Stack>
    );
}
