// Filters registered accounts and summarizes notification preferences.

import { useMemo } from "react";
import { Stack, Typography, Button, TextField, Box } from "@mui/material";
import { statusColors } from "@/Components/MinaSidor/styles";
import CheckCircleRounded from "@mui/icons-material/CheckCircleRounded";

export default function AdminUsers({
    adminUserEmailFilter, adminUsersRows, translate, adminUsersTotal, loadAdminUsers,
    adminUsersLoading, setAdminUserEmailFilter, openAdminPmDialog, adminUsersError,
    locale,
  }) {
    const normalizedUserEmailFilter = String(adminUserEmailFilter || "").trim().toLowerCase();
    const filteredAdminUsers = useMemo(() => {
        if (!normalizedUserEmailFilter) return adminUsersRows;
        return adminUsersRows.filter((row) =>
            String(row?.email || "").toLowerCase().includes(normalizedUserEmailFilter)
        );
    }, [adminUsersRows, normalizedUserEmailFilter]);
    const exactEmailMatch = useMemo(
        () =>
            adminUsersRows.find(
                (row) => String(row?.email || "").toLowerCase() === normalizedUserEmailFilter
            ) || null,
        [adminUsersRows, normalizedUserEmailFilter]
    );
    const athOnCount = adminUsersRows.filter((row) => Boolean(row?.athEmailEnabled)).length;
    const athOffCount = adminUsersRows.length - athOnCount;
    const dailyAvgOnCount = adminUsersRows.filter((row) => Boolean(row?.dailyAvgEmailEnabled)).length;
    const dailyAvgOffCount = adminUsersRows.length - dailyAvgOnCount;

    return (
        <Stack spacing={1} sx={{ width: "100%", maxWidth: 980, pt: 1 }}>
            <Stack direction="row" spacing={1} alignItems="center" justifyContent="center" flexWrap="wrap">
                <Typography sx={{ color: "#f8fafc", fontWeight: 700 }}>
                    {translate("Totalt registrerade", "Total registered")}: {adminUsersTotal}
                </Typography>
                <Button
                    variant="outlined"
                    onClick={loadAdminUsers}
                    disabled={adminUsersLoading}
                    sx={{
                        textTransform: "none",
                        borderColor: "rgba(148,163,184,0.35)",
                        color: "#e2e8f0",
                        "&:hover": {
                            borderColor: "rgba(148,163,184,0.55)",
                            backgroundColor: "rgba(148,163,184,0.08)",
                        },
                    }}
                >
                    {adminUsersLoading
                        ? translate("Laddar användare...", "Loading users...")
                        : translate("Ladda om användare", "Refresh users")}
                </Button>
            </Stack>

            <Stack direction="row" spacing={1} justifyContent="center" flexWrap="wrap">
                <Typography sx={{ color: "rgba(226,232,240,0.78)", fontSize: "0.9rem", fontWeight: 700 }}>
                    {translate(
                        `ATH På/Av: ${athOnCount}/${athOffCount}`,
                        `ATH On/Off: ${athOnCount}/${athOffCount}`
                    )}
                </Typography>
                <Typography sx={{ color: "rgba(226,232,240,0.78)", fontSize: "0.9rem", fontWeight: 700 }}>
                    {translate(
                        `Daily AVG På/Av: ${dailyAvgOnCount}/${dailyAvgOffCount}`,
                        `Daily AVG On/Off: ${dailyAvgOnCount}/${dailyAvgOffCount}`
                    )}
                </Typography>
            </Stack>
            <Stack
                direction={{ xs: "column", md: "row" }}
                spacing={1}
                justifyContent="center"
                alignItems={{ xs: "stretch", md: "center" }}
            >
                <TextField
                    placeholder={translate("Sök e-post...", "Search email...")}
                    value={adminUserEmailFilter}
                    onChange={(event) => setAdminUserEmailFilter(event.target.value)}
                    size="small"
                    sx={{
                        minWidth: { xs: "100%", md: 320 },
                        "& .MuiOutlinedInput-root": {
                            backgroundColor: "rgba(2,6,23,0.2)",
                            color: "#f8fafc",
                            borderRadius: "10px",
                            "& fieldset": { borderColor: "rgba(148,163,184,0.25)" },
                            "&:hover fieldset": { borderColor: "rgba(148,163,184,0.4)" },
                            "&.Mui-focused fieldset": { borderColor: "rgba(56,189,248,0.55)" },
                        },
                    }}
                />
                <Button
                    variant="outlined"
                    onClick={() =>
                        openAdminPmDialog?.(
                            exactEmailMatch || {
                                email: normalizedUserEmailFilter,
                                firstName: "",
                                lastName: "",
                            }
                        )
                    }
                    disabled={!normalizedUserEmailFilter || !normalizedUserEmailFilter.includes("@")}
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
                    {translate("Skicka meddelande till sökt adress", "Send message to searched address")}
                </Button>
            </Stack>

            {adminUsersError ? (
                <Typography sx={{ color: statusColors.warning, textAlign: "center" }}>
                    {adminUsersError}
                </Typography>
            ) : null}

            {filteredAdminUsers.length ? (
                <Stack spacing={1}>
                    {filteredAdminUsers.map((row) => {
                        const name = [row?.firstName, row?.lastName].filter(Boolean).join(" ").trim();
                        const email = String(row?.email || "").trim();
                        const identity = name || email || "unknown";
                        const statusLabel = row?.isActive
                            ? translate("Aktiv nu", "Active now")
                            : translate("Inaktiv", "Inactive");
                        const whenLabel = row?.lastSeenAt
                            ? new Date(row.lastSeenAt).toLocaleString(locale === "en" ? "en-GB" : "sv-SE")
                            : translate("Aldrig", "Never");
                        const athLabel = row?.athEmailEnabled
                            ? translate("ATH: På", "ATH: On")
                            : translate("ATH: Av", "ATH: Off");
                        const dailyAvgLabel = row?.dailyAvgEmailEnabled
                            ? translate("Daily AVG: På", "Daily AVG: On")
                            : translate("Daily AVG: Av", "Daily AVG: Off");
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
                                <Stack spacing={0.25}>
                                    <Typography sx={{ color: "rgba(226,232,240,0.75)" }}>
                                        {translate("Senast online", "Last online")}: {whenLabel}
                                    </Typography>
                                    <Typography sx={{ color: "rgba(226,232,240,0.7)", fontSize: "0.82rem" }}>
                                        {athLabel}
                                        {" • "}
                                        {dailyAvgLabel}
                                    </Typography>
                                    <Typography sx={{ color: "rgba(226,232,240,0.7)", fontSize: "0.82rem" }}>
                                        {translate("PM olästa", "Unread PM")}: {Number(row?.pmUnreadCount || 0)}
                                    </Typography>
                                    {email ? (
                                        <Button
                                            size="small"
                                            variant="outlined"
                                            onClick={() => openAdminPmDialog?.(row)}
                                            sx={{
                                                mt: 0.4,
                                                alignSelf: "flex-start",
                                                textTransform: "none",
                                                borderColor: "rgba(56,189,248,0.45)",
                                                color: "#bae6fd",
                                                "&:hover": {
                                                    borderColor: "rgba(56,189,248,0.7)",
                                                    backgroundColor: "rgba(56,189,248,0.1)",
                                                },
                                            }}
                                        >
                                            {translate("Skicka meddelande", "Send message")}
                                        </Button>
                                    ) : null}
                                </Stack>
                            </Box>
                        );
                    })}
                </Stack>
            ) : !adminUsersLoading ? (
                <Typography sx={{ color: "rgba(226,232,240,0.7)", textAlign: "center" }}>
                    {normalizedUserEmailFilter
                        ? translate("Ingen användare matchar e-postsökningen.", "No users match the email search.")
                        : translate("Inga användare ännu.", "No users yet.")}
                </Typography>
            ) : null}
        </Stack>
    );
}
