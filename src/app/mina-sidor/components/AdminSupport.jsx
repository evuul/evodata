// Lists and opens support tickets for administrators.

import { Stack, Button, Typography, Box } from "@mui/material";
import { statusColors } from "@/Components/MinaSidor/styles";

export default function AdminSupport({
    loadAdminSupport, adminSupportLoading, translate, createDemoSupportTicket,
    adminSupportError, adminSupportRows, locale, openAdminSupportTicket,
  }) {
    return (
        <Stack spacing={1} sx={{ width: "100%", maxWidth: 980, pt: 1 }}>
            <Stack direction="row" spacing={1} alignItems="center" justifyContent="center" flexWrap="wrap">
                <Button
                    variant="outlined"
                    onClick={loadAdminSupport}
                    disabled={adminSupportLoading}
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
                    {adminSupportLoading
                        ? translate("Laddar support...", "Loading support...")
                        : translate("Ladda om support", "Refresh support")}
                </Button>
                <Button
                    variant="outlined"
                    onClick={() => createDemoSupportTicket("open")}
                    disabled={adminSupportLoading}
                    sx={{
                        textTransform: "none",
                        borderColor: "rgba(245,158,11,0.35)",
                        color: "#fde68a",
                        "&:hover": {
                            borderColor: "rgba(245,158,11,0.6)",
                            backgroundColor: "rgba(245,158,11,0.08)",
                        },
                    }}
                >
                    {translate("Skapa demo (öppen)", "Create demo (open)")}
                </Button>
                <Button
                    variant="outlined"
                    onClick={() => createDemoSupportTicket("answered")}
                    disabled={adminSupportLoading}
                    sx={{
                        textTransform: "none",
                        borderColor: "rgba(34,197,94,0.35)",
                        color: "#bbf7d0",
                        "&:hover": {
                            borderColor: "rgba(34,197,94,0.6)",
                            backgroundColor: "rgba(34,197,94,0.08)",
                        },
                    }}
                >
                    {translate("Skapa demo (besvarad)", "Create demo (answered)")}
                </Button>
            </Stack>

            {adminSupportError ? (
                <Typography sx={{ color: statusColors.warning, textAlign: "center" }}>
                    {adminSupportError}
                </Typography>
            ) : null}

            {adminSupportRows.length ? (
                <Stack spacing={1}>
                    {adminSupportRows.map((row) => {
                        const name = [row?.firstName, row?.lastName].filter(Boolean).join(" ").trim();
                        const email = String(row?.email || "").trim();
                        const identity = name || (email ? email.split("@")[0] : "") || "unknown";
                        const whenLabel = row?.updatedAt
                            ? new Date(row.updatedAt).toLocaleString(locale === "en" ? "en-GB" : "sv-SE")
                            : "—";
                        const statusColor =
                            row?.status === "answered"
                                ? "#86efac"
                                : row?.status === "closed"
                                    ? "rgba(226,232,240,0.7)"
                                    : "#fde68a";
                        const statusLabel =
                            row?.status === "answered"
                                ? translate("Besvarad", "Answered")
                                : row?.status === "closed"
                                    ? translate("Stängd", "Closed")
                                    : translate("Öppen", "Open");
                        return (
                            <Button
                                key={row?.id}
                                variant="outlined"
                                onClick={() => openAdminSupportTicket(row?.id)}
                                sx={{
                                    textTransform: "none",
                                    justifyContent: "space-between",
                                    borderColor: "rgba(148,163,184,0.22)",
                                    color: "#e2e8f0",
                                    borderRadius: "12px",
                                    py: 1.1,
                                    px: 1.4,
                                    "&:hover": { borderColor: "rgba(148,163,184,0.38)", backgroundColor: "rgba(148,163,184,0.06)" },
                                }}
                            >
                                <Box sx={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 0.2, minWidth: 0 }}>
                                    <Typography sx={{ color: "#f8fafc", fontWeight: 900 }}>
                                        {row?.subject || translate("Support ticket", "Support ticket")}
                                    </Typography>
                                    <Typography sx={{ color: "rgba(226,232,240,0.65)", fontSize: "0.82rem" }}>
                                        {identity}
                                        {" • "}
                                        {translate("Uppdaterad", "Updated")}: {whenLabel}
                                    </Typography>
                                </Box>
                                <Typography sx={{ fontWeight: 900, color: statusColor }}>{statusLabel}</Typography>
                            </Button>
                        );
                    })}
                </Stack>
            ) : !adminSupportLoading ? (
                <Typography sx={{ color: "rgba(226,232,240,0.7)", textAlign: "center" }}>
                    {translate("Inga support tickets ännu.", "No support tickets yet.")}
                </Typography>
            ) : null}
        </Stack>
    );
}
