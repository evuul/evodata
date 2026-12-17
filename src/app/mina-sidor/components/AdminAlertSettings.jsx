// Edits alert delivery modes and enabled notifications.

import { Stack, Typography, ToggleButtonGroup, ToggleButton } from "@mui/material";
import { statusColors } from "@/Components/MinaSidor/styles";

export default function AdminAlertSettings({
    translate, alertsSettingsError, alertsTestOnlyAdmin, saveAlertsSettings,
    alertsAthEnabled, alertsDailyAvgEnabled, alertsSettingsLoading,
  }) {
    return (
        <Stack spacing={0.8} sx={{ width: "100%", maxWidth: 980 }}>
            <Typography sx={{ color: "rgba(226,232,240,0.78)", textAlign: "center", fontWeight: 800 }}>
                {translate("Alert-inställningar", "Alert settings")}
            </Typography>
            {alertsSettingsError ? (
                <Typography sx={{ color: statusColors.warning, textAlign: "center" }}>
                    {alertsSettingsError}
                </Typography>
            ) : null}
            <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" sx={{ justifyContent: "center" }}>
                <ToggleButtonGroup
                    exclusive
                    size="small"
                    value={alertsTestOnlyAdmin ? "admin" : "live"}
                    onChange={(_, value) => {
                        if (!value) return;
                        saveAlertsSettings({ testOnlyAdmin: value === "admin" });
                    }}
                    sx={{
                        backgroundColor: "rgba(15,23,42,0.45)",
                        borderRadius: "999px",
                        p: 0.3,
                    }}
                >
                    <ToggleButton
                        value="admin"
                        sx={{
                            textTransform: "none",
                            border: 0,
                            borderRadius: "999px!important",
                            px: 1.4,
                            color: "rgba(226,232,240,0.8)",
                            "&.Mui-selected": { color: "#bbf7d0", backgroundColor: "rgba(34,197,94,0.22)" },
                        }}
                    >
                        {translate("Test: endast admin", "Test: admin only")}
                    </ToggleButton>
                    <ToggleButton
                        value="live"
                        sx={{
                            textTransform: "none",
                            border: 0,
                            borderRadius: "999px!important",
                            px: 1.4,
                            color: "rgba(226,232,240,0.8)",
                            "&.Mui-selected": { color: "#f8fafc", backgroundColor: "rgba(148,163,184,0.18)" },
                        }}
                    >
                        {translate("Live utskick", "Live sending")}
                    </ToggleButton>
                </ToggleButtonGroup>

                <ToggleButtonGroup
                    exclusive
                    size="small"
                    value={alertsAthEnabled ? "on" : "off"}
                    onChange={(_, value) => value && saveAlertsSettings({ athEnabled: value === "on" })}
                    sx={{
                        backgroundColor: "rgba(15,23,42,0.45)",
                        borderRadius: "999px",
                        p: 0.3,
                    }}
                >
                    <ToggleButton
                        value="on"
                        sx={{
                            textTransform: "none",
                            border: 0,
                            borderRadius: "999px!important",
                            px: 1.4,
                            color: "rgba(226,232,240,0.8)",
                            "&.Mui-selected": { color: "#fde68a", backgroundColor: "rgba(245,158,11,0.18)" },
                        }}
                    >
                        {translate("ATH: På", "ATH: On")}
                    </ToggleButton>
                    <ToggleButton
                        value="off"
                        sx={{
                            textTransform: "none",
                            border: 0,
                            borderRadius: "999px!important",
                            px: 1.4,
                            color: "rgba(226,232,240,0.8)",
                            "&.Mui-selected": { color: "#f8fafc", backgroundColor: "rgba(148,163,184,0.18)" },
                        }}
                    >
                        {translate("ATH: Av", "ATH: Off")}
                    </ToggleButton>
                </ToggleButtonGroup>

                <ToggleButtonGroup
                    exclusive
                    size="small"
                    value={alertsDailyAvgEnabled ? "on" : "off"}
                    onChange={(_, value) => value && saveAlertsSettings({ dailyAvgEnabled: value === "on" })}
                    sx={{
                        backgroundColor: "rgba(15,23,42,0.45)",
                        borderRadius: "999px",
                        p: 0.3,
                    }}
                >
                    <ToggleButton
                        value="on"
                        sx={{
                            textTransform: "none",
                            border: 0,
                            borderRadius: "999px!important",
                            px: 1.4,
                            color: "rgba(226,232,240,0.8)",
                            "&.Mui-selected": { color: "#bfdbfe", backgroundColor: "rgba(59,130,246,0.18)" },
                        }}
                    >
                        {translate("Daily AVG: På", "Daily AVG: On")}
                    </ToggleButton>
                    <ToggleButton
                        value="off"
                        sx={{
                            textTransform: "none",
                            border: 0,
                            borderRadius: "999px!important",
                            px: 1.4,
                            color: "rgba(226,232,240,0.8)",
                            "&.Mui-selected": { color: "#f8fafc", backgroundColor: "rgba(148,163,184,0.18)" },
                        }}
                    >
                        {translate("Daily AVG: Av", "Daily AVG: Off")}
                    </ToggleButton>
                </ToggleButtonGroup>
            </Stack>
            {alertsSettingsLoading ? (
                <Typography sx={{ color: "rgba(226,232,240,0.6)", textAlign: "center" }}>
                    {translate("Laddar...", "Loading...")}
                </Typography>
            ) : null}
        </Stack>
    );
}
