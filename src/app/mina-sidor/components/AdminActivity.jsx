// Lists current sessions and their geographic summary.

import { Stack, Button, Typography, Box } from "@mui/material";
import { statusColors } from "@/Components/MinaSidor/styles";
import CheckCircleRounded from "@mui/icons-material/CheckCircleRounded";

export default function AdminActivity({
    loadAdminActivity, adminActivityLoading, translate, adminActivityError,
    adminActivityGeoSummary, adminActivityRows, locale,
  }) {
    return (
        <Stack spacing={1} sx={{ width: "100%", maxWidth: 980, pt: 1 }}>
            <Button
                variant="outlined"
                onClick={loadAdminActivity}
                disabled={adminActivityLoading}
                sx={{
                    alignSelf: "center",
                    textTransform: "none",
                    borderColor: "rgba(148,163,184,0.35)",
                    color: "#e2e8f0",
                    "&:hover": {
                        borderColor: "rgba(148,163,184,0.55)",
                        backgroundColor: "rgba(148,163,184,0.08)",
                    },
                }}
            >
                {adminActivityLoading
                    ? translate("Laddar aktivitet...", "Loading activity...")
                    : translate("Ladda om aktivitet", "Refresh activity")}
            </Button>

            {adminActivityError ? (
                <Typography sx={{ color: statusColors.warning, textAlign: "center" }}>
                    {adminActivityError}
                </Typography>
            ) : null}

            {adminActivityGeoSummary ? (
                <Stack direction="row" spacing={1.5} justifyContent="center" flexWrap="wrap">
                    <Typography sx={{ color: "rgba(226,232,240,0.8)", fontSize: "0.9rem", fontWeight: 700 }}>
                        {translate(
                            `SE: ${Number(adminActivityGeoSummary?.seActive || 0)}`,
                            `SE: ${Number(adminActivityGeoSummary?.seActive || 0)}`
                        )}
                    </Typography>
                    <Typography sx={{ color: "rgba(226,232,240,0.8)", fontSize: "0.9rem", fontWeight: 700 }}>
                        {translate(
                            `Utländska IP: ${Number(adminActivityGeoSummary?.foreignActive || 0)}`,
                            `Foreign IPs: ${Number(adminActivityGeoSummary?.foreignActive || 0)}`
                        )}
                    </Typography>
                    <Typography sx={{ color: "rgba(226,232,240,0.8)", fontSize: "0.9rem", fontWeight: 700 }}>
                        {translate(
                            `Okänt land: ${Number(adminActivityGeoSummary?.unknownCountryActive || 0)}`,
                            `Unknown country: ${Number(adminActivityGeoSummary?.unknownCountryActive || 0)}`
                        )}
                    </Typography>
                    {Array.isArray(adminActivityGeoSummary?.byCountry) && adminActivityGeoSummary.byCountry.length ? (
                        <Typography sx={{ color: "rgba(226,232,240,0.7)", fontSize: "0.85rem" }}>
                            {translate(
                                `Toppländer: ${adminActivityGeoSummary.byCountry
                                    .slice(0, 5)
                                    .map((row) => `${row.country}:${row.count}`)
                                    .join(" · ")}`,
                                `Top countries: ${adminActivityGeoSummary.byCountry
                                    .slice(0, 5)
                                    .map((row) => `${row.country}:${row.count}`)
                                    .join(" · ")}`
                            )}
                        </Typography>
                    ) : null}
                </Stack>
            ) : null}

            {adminActivityRows.length ? (
                <Stack spacing={1}>
                    {adminActivityRows.map((row) => {
                        const name = [row?.firstName, row?.lastName].filter(Boolean).join(" ").trim();
                        const email = String(row?.email || "").trim();
                        const identity = name || email || "unknown";
                        const statusLabel = row?.isActive
                            ? translate("Aktiv nu", "Active now")
                            : translate("Inaktiv", "Inactive");
                        const whenLabel = row?.lastSeenAt
                            ? new Date(row.lastSeenAt).toLocaleString(locale === "en" ? "en-GB" : "sv-SE")
                            : "—";
                        const locationLabel = row?.lastPanel
                            ? `${row?.lastPath || "/"} · ${row.lastPanel}`
                            : row?.lastPath || "—";
                        return (
                            <Box
                                key={row?.email || identity}
                                sx={{
                                    border: "1px solid rgba(148,163,184,0.22)",
                                    borderRadius: "12px",
                                    background: "rgba(15,23,42,0.45)",
                                    px: 1.4,
                                    py: 1.1,
                                    display: "grid",
                                    gridTemplateColumns: { xs: "1fr", md: "2fr 1fr 2fr" },
                                    gap: 1,
                                }}
                            >
                                <Box sx={{ display: "flex", flexDirection: "column", gap: 0.25, minWidth: 0 }}>
                                    <Typography
                                        sx={{
                                            color: "#f8fafc",
                                            fontWeight: 800,
                                            overflow: "hidden",
                                            textOverflow: "ellipsis",
                                            whiteSpace: "nowrap",
                                        }}
                                    >
                                        <Stack direction="row" spacing={0.8} alignItems="center" sx={{ minWidth: 0 }}>
                                            <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                                {identity}
                                            </Box>
                                            {row?.hasHoldings ? (
                                                <CheckCircleRounded sx={{ fontSize: 18, color: "#34d399", flexShrink: 0 }} />
                                            ) : null}
                                        </Stack>
                                    </Typography>
                                    {email ? (
                                        <Typography
                                            sx={{
                                                color: "rgba(226,232,240,0.65)",
                                                fontSize: "0.82rem",
                                                overflow: "hidden",
                                                textOverflow: "ellipsis",
                                                whiteSpace: "nowrap",
                                            }}
                                        >
                                            {email}
                                        </Typography>
                                    ) : null}
                                </Box>
                                <Typography
                                    sx={{
                                        color: row?.isActive ? "#86efac" : "rgba(226,232,240,0.7)",
                                        fontWeight: 600,
                                    }}
                                >
                                    {statusLabel}
                                </Typography>
                                <Typography sx={{ color: "rgba(226,232,240,0.75)" }}>
                                    {translate("Senast", "Last")}: {whenLabel}
                                    {" • "}
                                    {translate("Vy", "View")}: {locationLabel}
                                    {" • "}
                                    {translate("Land", "Country")}: {row?.country || "??"}
                                    {" • "}
                                    {translate("IP", "IP")}: {row?.ipMasked || "—"}
                                </Typography>
                            </Box>
                        );
                    })}
                </Stack>
            ) : !adminActivityLoading ? (
                <Typography sx={{ color: "rgba(226,232,240,0.7)", textAlign: "center" }}>
                    {translate("Ingen aktivitet ännu.", "No activity yet.")}
                </Typography>
            ) : null}
        </Stack>
    );
}
