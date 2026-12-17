// Shows recent Redis usage by hour and endpoint.

import { Stack, Button, Typography, Box } from "@mui/material";
import { statusColors } from "@/Components/MinaSidor/styles";

export default function AdminCost({
    loadAdminCost, adminCostLoading, translate, adminCostError, adminCostData,
  }) {
    return (
        <Stack spacing={1} sx={{ width: "100%", maxWidth: 980, pt: 1 }}>
            <Button
                variant="outlined"
                onClick={loadAdminCost}
                disabled={adminCostLoading}
                sx={{
                    alignSelf: "center",
                    textTransform: "none",
                    borderColor: "rgba(14,165,233,0.45)",
                    color: "#bae6fd",
                    "&:hover": {
                        borderColor: "rgba(14,165,233,0.75)",
                        backgroundColor: "rgba(14,165,233,0.08)",
                    },
                }}
            >
                {adminCostLoading
                    ? translate("Laddar kostnadsdata...", "Loading cost data...")
                    : translate("Ladda om kostnadsdata", "Refresh cost data")}
            </Button>

            {adminCostError ? (
                <Typography sx={{ color: statusColors.warning, textAlign: "center" }}>
                    {adminCostError}
                </Typography>
            ) : null}

            {adminCostData?.totals ? (
                <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" justifyContent="center">
                    <Typography sx={{ color: "#f8fafc", fontWeight: 800 }}>
                        {translate("Request 72h", "Requests 72h")}: {Number(adminCostData?.totals?.totalRequests || 0)}
                    </Typography>
                    <Typography sx={{ color: "rgba(226,232,240,0.85)", fontWeight: 700 }}>
                        {translate("Cron request", "Cron requests")}: {Number(adminCostData?.totals?.cronRequests || 0)}
                    </Typography>
                    <Typography sx={{ color: "rgba(187,247,208,0.95)", fontWeight: 700 }}>
                        {translate("Sparade samples", "Saved samples")}: {Number(adminCostData?.totals?.sampleWrites || 0)}
                    </Typography>
                    <Typography sx={{ color: "rgba(191,219,254,0.95)", fontWeight: 700 }}>
                        {translate("Undvikna sample-writes", "Avoided sample writes")}: {Number(adminCostData?.totals?.sampleWriteAvoided || 0)}
                    </Typography>
                    <Typography sx={{ color: "rgba(226,232,240,0.75)", fontWeight: 700 }}>
                        {translate("Hourly-jämförelse anrop", "Hourly comparison calls")}: {Number(adminCostData?.totals?.includeHourlyRequests || 0)}
                    </Typography>
                    <Typography sx={{ color: "rgba(191,219,254,0.95)", fontWeight: 700 }}>
                        {translate("Upstash reads", "Upstash reads")}: {Number(adminCostData?.totals?.upstashReads || 0)}
                    </Typography>
                    <Typography sx={{ color: "rgba(251,191,36,0.95)", fontWeight: 700 }}>
                        {translate("Upstash writes", "Upstash writes")}: {Number(adminCostData?.totals?.upstashWrites || 0)}
                    </Typography>
                </Stack>
            ) : null}

            {Array.isArray(adminCostData?.hours) && adminCostData.hours.length ? (
                <Box
                    sx={{
                        border: "1px solid rgba(148,163,184,0.18)",
                        borderRadius: "14px",
                        background: "rgba(15,23,42,0.42)",
                        p: { xs: 1.4, sm: 2 },
                    }}
                >
                    <Typography sx={{ color: "#e2e8f0", fontWeight: 800, mb: 1.3 }}>
                        {translate("Upstash-anrop per timme", "Upstash requests per hour")}
                    </Typography>
                    <Box sx={{ height: 150, display: "flex", alignItems: "end", gap: { xs: 0.35, sm: 0.7 }, overflow: "hidden" }}>
                        {adminCostData.hours.slice(-24).map((row) => {
                            const max = Math.max(...adminCostData.hours.slice(-24).map((item) => Number(item.upstashRequests || 0)), 1);
                            const total = Number(row.upstashRequests || 0);
                            const height = Math.max(4, (total / max) * 100);
                            return (
                                <Box key={row.hour} sx={{ flex: 1, minWidth: 4, height: "100%", display: "flex", alignItems: "end" }} title={`${row.hour}: ${total}`}>
                                    <Box sx={{ width: "100%", height: `${height}%`, minHeight: 4, borderRadius: "4px 4px 1px 1px", background: "linear-gradient(180deg, #38bdf8, #2563eb)" }} />
                                </Box>
                            );
                        })}
                    </Box>
                    <Typography sx={{ color: "rgba(148,163,184,0.65)", fontSize: "0.72rem", mt: 0.8 }}>
                        {translate("Senaste 24 timmar med registrerad trafik. Håll muspekaren över staplarna för detaljer.", "Latest 24 hours with recorded traffic. Hover bars for details.")}
                    </Typography>
                </Box>
            ) : null}

            {Array.isArray(adminCostData?.endpoints) && adminCostData.endpoints.length ? (
                <Stack spacing={0.8}>
                    <Typography sx={{ color: "rgba(226,232,240,0.82)", textAlign: "center", fontWeight: 800 }}>
                        {translate("Top endpoints (72h)", "Top endpoints (72h)")}
                    </Typography>
                    {adminCostData.endpoints.slice(0, 6).map((row) => (
                        <Box
                            key={row.endpoint}
                            sx={{
                                border: "1px solid rgba(148,163,184,0.22)",
                                borderRadius: "12px",
                                background: "rgba(15,23,42,0.45)",
                                px: 1.4,
                                py: 1.05,
                                display: "flex",
                                justifyContent: "space-between",
                                gap: 1,
                            }}
                        >
                            <Typography sx={{ color: "#e2e8f0", fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" }}>
                                {row.endpoint}
                            </Typography>
                            <Typography sx={{ color: "#f8fafc", fontWeight: 800 }}>
                                {Number(row.requests || 0)}
                            </Typography>
                        </Box>
                    ))}
                </Stack>
            ) : null}

            {Array.isArray(adminCostData?.notes) && adminCostData.notes.length ? (
                <Stack spacing={0.4}>
                    {adminCostData.notes.map((note, idx) => (
                        <Typography key={`${idx}-${note}`} sx={{ color: "rgba(226,232,240,0.6)", textAlign: "center", fontSize: "0.82rem" }}>
                            {note}
                        </Typography>
                    ))}
                </Stack>
            ) : null}
        </Stack>
    );
}
