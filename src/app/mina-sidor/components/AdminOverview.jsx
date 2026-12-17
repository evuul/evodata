// Displays collection health and comparisons between lobby sources.

import { Stack, Box, Typography, Button } from "@mui/material";
import { statusColors } from "@/Components/MinaSidor/styles";

export default function AdminOverview({
    translate, loadAdminOverview, adminOverviewLoading, adminOverviewError,
    adminOverview, locale,
  }) {
    return (
        <Stack spacing={1.4} sx={{ width: "100%", maxWidth: 1180 }}>
            <Box sx={{ display: "flex", justifyContent: "space-between", gap: 1, alignItems: "center" }}>
                <Typography sx={{ color: "#f8fafc", fontWeight: 850, fontSize: "1.1rem" }}>
                    {translate("Systemöversikt", "System overview")}
                </Typography>
                <Button size="small" variant="outlined" onClick={loadAdminOverview} disabled={adminOverviewLoading} sx={{ textTransform: "none" }}>
                    {adminOverviewLoading ? translate("Laddar...", "Loading...") : translate("Uppdatera", "Refresh")}
                </Button>
            </Box>
            {adminOverviewError ? <Typography sx={{ color: statusColors.warning }}>{adminOverviewError}</Typography> : null}
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr 1fr", md: "repeat(4, 1fr)" }, gap: 1 }}>
                {[
                    [translate("Prenumeranter", "Subscribers"), adminOverview?.totals?.subscribers ?? "—", "#a78bfa"],
                    [translate("Founders", "Founders"), adminOverview?.totals?.founders ?? "—", "#fbbf24"],
                    [translate("Öppna supportärenden", "Open support tickets"), adminOverview?.totals?.openTickets ?? "—", "#fb7185"],
                    [translate("ATH-notiser", "ATH alerts"), adminOverview?.alerts ? adminOverview.alerts.lobbyAth + adminOverview.alerts.gameAth : "—", "#34d399"],
                ].map(([label, value, color]) => (
                    <Box key={label} sx={{ p: 1.35, borderRadius: "12px", background: "rgba(15,23,42,0.35)", border: "1px solid rgba(148,163,184,0.14)" }}>
                        <Typography sx={{ color, fontSize: "0.7rem", fontWeight: 800, textTransform: "uppercase" }}>{label}</Typography>
                        <Typography sx={{ color: "#f8fafc", fontSize: "1.25rem", fontWeight: 900 }}>{value}</Typography>
                    </Box>
                ))}
            </Box>
            <Box
                sx={{
                    p: 1.4,
                    borderRadius: "12px",
                    border: "1px solid rgba(56,189,248,0.24)",
                    background: "rgba(15,23,42,0.35)",
                    display: "grid",
                    gridTemplateColumns: { xs: "1fr 1fr", sm: "1.4fr repeat(3, 1fr)" },
                    gap: 1.2,
                    alignItems: "center",
                }}
            >
                <Box sx={{ gridColumn: { xs: "1 / -1", sm: "auto" } }}>
                    <Typography sx={{ color: "#38bdf8", fontSize: "0.7rem", fontWeight: 850, textTransform: "uppercase", letterSpacing: 0.7 }}>
                        {translate("Extended lobby", "Extended lobby")}
                    </Typography>
                    <Typography sx={{ color: "rgba(226,232,240,0.62)", fontSize: "0.72rem", mt: 0.3 }}>
                        {translate(
                            "Fyller endast spel som fastnat i primärkällan och kan uppdatera deras ATH.",
                            "Fills only games stuck in the primary feed and can update their ATH."
                        )}
                    </Typography>
                    <Typography sx={{ color: "rgba(148,163,184,0.78)", fontSize: "0.7rem", mt: 0.45 }}>
                        {adminOverview?.unibetPilot?.latestSuccess?.collectedAt
                            ? translate("Senaste data ", "Latest data ") + new Date(adminOverview.unibetPilot.latestSuccess.collectedAt).toLocaleString(locale === "en" ? "en-GB" : "sv-SE")
                            : translate("Väntar på första datapunkten", "Waiting for the first data point")}
                    </Typography>
                </Box>
                {[
                    [
                        translate("Lyckade körningar", "Successful runs"),
                        adminOverview?.unibetPilot?.successRate == null
                            ? "—"
                            : `${Math.round(adminOverview.unibetPilot.successRate * 100)}%`,
                    ],
                    [
                        translate("Evolution-spel", "Evolution games"),
                        adminOverview?.unibetPilot?.latestSuccess?.gameCount ?? "—",
                    ],
                    [
                        translate("Separat total", "Separate total"),
                        Number.isFinite(Number(adminOverview?.unibetPilot?.latestSuccess?.totalPlayers))
                            ? Number(adminOverview.unibetPilot.latestSuccess.totalPlayers).toLocaleString(locale === "sv" ? "sv-SE" : "en-US")
                            : "—",
                    ],
                ].map(([label, value]) => (
                    <Box key={label}>
                        <Typography sx={{ color: "rgba(148,163,184,0.7)", fontSize: "0.66rem", fontWeight: 750, textTransform: "uppercase" }}>
                            {label}
                        </Typography>
                        <Typography sx={{ color: "#f8fafc", fontWeight: 850, fontSize: "1rem", mt: 0.2 }}>
                            {value}
                        </Typography>
                    </Box>
                ))}
                <Box
                    sx={{
                        gridColumn: "1 / -1",
                        pt: 1,
                        borderTop: "1px solid rgba(148,163,184,0.12)",
                        display: "flex",
                        flexWrap: "wrap",
                        gap: { xs: 1.3, sm: 2.4 },
                    }}
                >
                    {[
                        [translate("Matchande spel", "Matching games"), adminOverview?.unibetComparison?.matchedGames ?? "—"],
                        [
                            translate("Primär, matchande", "Primary, matched"),
                            adminOverview?.unibetComparison?.available
                                ? Number(adminOverview.unibetComparison.primaryTotal).toLocaleString(locale === "sv" ? "sv-SE" : "en-US")
                                : "—",
                        ],
                        [
                            translate("Extended, matchande", "Extended, matched"),
                            adminOverview?.unibetComparison?.available
                                ? Number(adminOverview.unibetComparison.pilotTotal).toLocaleString(locale === "sv" ? "sv-SE" : "en-US")
                                : "—",
                        ],
                        [
                            translate("Skillnad", "Difference"),
                            adminOverview?.unibetComparison?.available
                                ? `${adminOverview.unibetComparison.difference >= 0 ? "+" : ""}${Number(adminOverview.unibetComparison.difference).toLocaleString(locale === "sv" ? "sv-SE" : "en-US")} (${adminOverview.unibetComparison.differencePct >= 0 ? "+" : ""}${Number(adminOverview.unibetComparison.differencePct).toFixed(1)}%)`
                                : "—",
                        ],
                        [translate("Fyllda fastnade", "Recovered stuck"), adminOverview?.unibetComparison?.recoveredGames ?? "—"],
                    ].map(([label, value]) => (
                        <Typography key={label} sx={{ color: "rgba(203,213,225,0.78)", fontSize: "0.7rem" }}>
                            <Box component="span" sx={{ color: "rgba(148,163,184,0.7)", textTransform: "uppercase", fontWeight: 800, mr: 0.65 }}>{label}</Box>
                            <Box component="span" sx={{ color: "#e2e8f0", fontWeight: 850 }}>{value}</Box>
                        </Typography>
                    ))}
                </Box>
            </Box>
        </Stack>
    );
}
