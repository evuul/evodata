"use client";

// Renders account controls and the shared live market summary on Mina Sidor.

import { ThemeButton } from "@/Components/ui/DashboardTheme";
import { useState } from "react";
import NextLink from "next/link";
import {
  Box,
  Button,
  Link,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
  IconButton,
  Menu,
  MenuItem,
} from "@mui/material";
import Switch from "@mui/material/Switch";
import NotificationsRoundedIcon from "@mui/icons-material/NotificationsRounded";
import SettingsRoundedIcon from "@mui/icons-material/SettingsRounded";
import { LOCALE_OPTIONS, useLocale } from "@/context/LocaleContext";
import { liveDot } from "./styles";
import { formatPercent, formatSek } from "./utils";
import FounderAchievementBadge from "./FounderAchievementBadge";

const PlayerAlertToggle = ({ label, description, checked, disabled, onChange, activeColor }) => (
  <MenuItem disableRipple sx={{ "&:hover": { backgroundColor: "transparent" }, cursor: "default", py: 0.8 }}>
    <Stack
      direction="row"
      spacing={1.5}
      alignItems="center"
      justifyContent="space-between"
      sx={{ width: "100%", minWidth: 0, whiteSpace: "normal" }}
    >
      <Box>
        <Typography sx={{ fontSize: "0.86rem", fontWeight: 700 }}>{label}</Typography>
        <Typography sx={{ color: "var(--sub)", fontSize: "0.72rem", mt: 0.15 }}>{description}</Typography>
      </Box>
      <Switch
        size="small"
        checked={Boolean(checked)}
        disabled={Boolean(disabled)}
        onChange={(event) => onChange?.(Boolean(event.target.checked))}
        slotProps={{ input: { "aria-label": label } }}
        sx={{
          "& .MuiSwitch-thumb": { backgroundColor: "#f8fafc" },
          "& .MuiSwitch-track": { backgroundColor: "rgba(148,163,184,0.25)" },
          "& .Mui-checked + .MuiSwitch-track": {
            backgroundColor: `${activeColor}!important`,
          },
        }}
      />
    </Stack>
  </MenuItem>
);

export default function MinaSidorHeader({
  theme,
  translate,
  totalLivePlayers,
  livePlayersMeta,
  onOpenSettings,
  onOpenSupport,
  supportIndicator,
  lobbyAthEmailEnabled,
  gameAthEmailEnabled,
  dailyAvgEmailEnabled,
  notificationsSaving,
  onToggleLobbyAthEmail,
  onToggleGameAthEmail,
  onToggleDailyAvgEmail,
  isAdminView,
  onPreviewUserSupportNotice,
  onPreviewAdminSupportNotice,
  greetingName,
  isFounder,
  founderSince,
  founderPublic,
  founderVisibilitySaving,
  onToggleFounderVisibility,
  currentPrice,
  todaysChangePercent,
  isTraderMode,
  onToggleTraderMode,
  hourlyComparison,
}) {
  const { locale, setLocale } = useLocale();
  const todayColor = Number.isFinite(todaysChangePercent) && todaysChangePercent < 0 ? "#fecaca" : "#bbf7d0";

  // Notification Menu State
  const [notifAnchorEl, setNotifAnchorEl] = useState(null);
  const openNotif = Boolean(notifAnchorEl);
  const handleNotifClick = (event) => setNotifAnchorEl(event.currentTarget);
  const handleNotifClose = () => setNotifAnchorEl(null);
  const hourlyChip = (() => {
    if (!isAdminView) return null;
    const baseline = hourlyComparison?.baselineAvg;
    const comparableLiveTotal = hourlyComparison?.currentTotal;
    const samples = hourlyComparison?.samples;
    const hour = String(hourlyComparison?.hour || "").trim();
    if (
      !Number.isFinite(comparableLiveTotal) ||
      !Number.isFinite(baseline) ||
      baseline <= 0 ||
      !Number.isFinite(samples) ||
      samples <= 0 ||
      !hour
    ) {
      return null;
    }
    const delta = ((comparableLiveTotal - baseline) / baseline) * 100;
    const sign = delta > 0 ? "+" : "";
    return {
      label: translate(
        `${hour}:00 · ${hourlyComparison.comparableGames} spel · ${hourlyComparison.requestedDays}d snitt ${sign}${delta.toFixed(1)}%`,
        `${hour}:00 · ${hourlyComparison.comparableGames} games · ${hourlyComparison.requestedDays}d avg ${sign}${delta.toFixed(1)}%`,
      ),
      color: delta > 0 ? "#86efac" : delta < 0 ? "#fecaca" : "rgba(226,232,240,0.85)",
      title: translate(
        `Bas ${Math.round(baseline).toLocaleString("sv-SE")} spelare`,
        `Base ${Math.round(baseline).toLocaleString("sv-SE")} players`,
      ),
    };
  })();
  const livePlayersUpdatedLabel = (() => {
    if (!livePlayersMeta?.updatedAt) return null;
    const date = new Date(livePlayersMeta.updatedAt);
    if (!Number.isFinite(date.getTime())) return null;
    return date.toLocaleTimeString(locale === "en" ? "en-GB" : "sv-SE", {
      hour: "2-digit",
      minute: "2-digit",
    });
  })();

  return (
    <Box sx={{ width: "100%" }}>
      {/* Top Row: Back to Start + Language Selector */}
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          mb: 1.5,
          flexWrap: "wrap",
        }}
      >
        <Link
          component={NextLink}
          href="/"
          underline="none"
          sx={{
            color: "var(--sky)",
            fontSize: "0.9rem",
            fontWeight: 700,
            display: "inline-flex",
            alignItems: "center",
            gap: 0.8,
            transition: "all 140ms ease",
            "&:hover": { color: "#e0f2fe", transform: "translateX(-2px)" },
          }}
        >
          <Box component="span" sx={{ display: "inline-flex", fontSize: "1.1rem" }}>
            ←
          </Box>
          EvoTracker
        </Link>

        <Stack direction="row" spacing={0.25} alignItems="center">
          <ThemeButton theme={theme} />
          <IconButton
            onClick={onOpenSettings}
            aria-label={translate("Öppna inställningar", "Open settings")}
            size="small"
            sx={{
              color: "var(--sub)",
              "&:hover": { color: "#fff", backgroundColor: "rgba(255,255,255,0.05)" },
            }}
          >
            <SettingsRoundedIcon fontSize="small" />
          </IconButton>

          {/* Notification Menu Button (Mobile & Desktop) */}
          <IconButton
            onClick={handleNotifClick}
            aria-label={translate("Öppna notiser", "Open notifications")}
            size="small"
            sx={{
              color: "var(--sub)",
              "&:hover": { color: "#fff", backgroundColor: "rgba(255,255,255,0.05)" },
            }}
          >
            <NotificationsRoundedIcon fontSize="small" />
          </IconButton>

          <Menu
            anchorEl={notifAnchorEl}
            open={openNotif}
            onClose={handleNotifClose}
            MenuListProps={{
              "aria-labelledby": "notifications-button",
            }}
            PaperProps={{
              sx: {
                backgroundColor: "var(--panel)",
                width: 360,
                "& .MuiMenuItem-root": { whiteSpace: "normal" },
                border: "1px solid rgba(148,163,184,0.15)",
                color: "#e2e8f0",
                mt: 1,
              },
            }}
          >
            <MenuItem disableRipple sx={{ "&:hover": { backgroundColor: "transparent" }, cursor: "default", pb: 0.7 }}>
              <Box>
                <Typography sx={{ color: "#f8fafc", fontSize: "0.9rem", fontWeight: 800 }}>
                  {translate("Spelarbevakningar", "Player alerts")}
                </Typography>
                <Typography sx={{ color: "var(--sub)", fontSize: "0.72rem", mt: 0.15 }}>
                  {translate("Skickas som e-postnotiser", "Delivered as email notifications")}
                </Typography>
              </Box>
            </MenuItem>
            <PlayerAlertToggle
              label={translate("Nytt lobby-ATH", "New lobby ATH")}
              description={translate(
                "När totalt antal live-spelare slår rekord",
                "When total live players reach a record",
              )}
              checked={lobbyAthEmailEnabled}
              disabled={notificationsSaving}
              onChange={onToggleLobbyAthEmail}
              activeColor="rgba(34,197,94,0.4)"
            />
            <PlayerAlertToggle
              label={translate("Nytt ATH för ett spel", "New game ATH")}
              description={translate("När ett enskilt spel slår rekord", "When an individual game reaches a record")}
              checked={gameAthEmailEnabled}
              disabled={notificationsSaving}
              onChange={onToggleGameAthEmail}
              activeColor="rgba(168,85,247,0.4)"
            />
            <PlayerAlertToggle
              label={translate("Daily AVG", "Daily AVG")}
              description={translate("Gårdagens genomsnitt och förändring", "Yesterday's average and change")}
              checked={dailyAvgEmailEnabled}
              disabled={notificationsSaving}
              onChange={onToggleDailyAvgEmail}
              activeColor="rgba(59,130,246,0.4)"
            />

            <MenuItem
              disableRipple
              sx={{
                "&:hover": { backgroundColor: "transparent" },
                cursor: "default",
                pt: 1.5,
                borderTop: "1px solid rgba(148,163,184,0.15)",
              }}
            >
              <Stack
                direction="row"
                spacing={1}
                alignItems="center"
                justifyContent="space-between"
                sx={{ width: "100%" }}
              >
                <Typography sx={{ fontSize: "0.85rem", fontWeight: 600 }}>
                  {translate("Trader vy (P/L)", "Trader view (P/L)")}
                </Typography>
                <Switch
                  size="small"
                  slotProps={{ input: { "aria-label": translate("Trader vy (P/L)", "Trader view (P/L)") } }}
                  checked={Boolean(isTraderMode)}
                  onChange={(event) => onToggleTraderMode?.(Boolean(event.target.checked))}
                  sx={{
                    "& .MuiSwitch-thumb": { backgroundColor: "#f8fafc" },
                    "& .MuiSwitch-track": { backgroundColor: "rgba(148,163,184,0.25)" },
                    "& .Mui-checked + .MuiSwitch-track": { backgroundColor: "rgba(16,185,129,0.35)!important" },
                  }}
                />
              </Stack>
            </MenuItem>

            {isAdminView ? (
              <MenuItem
                disableRipple
                sx={{
                  "&:hover": { backgroundColor: "transparent" },
                  cursor: "default",
                  pt: 1.3,
                  borderTop: "1px solid rgba(148,163,184,0.15)",
                }}
              >
                <Stack spacing={0.9} sx={{ width: "100%" }}>
                  <Typography sx={{ fontSize: "0.8rem", fontWeight: 700, color: "var(--sub)" }}>
                    {translate("Preview notiser", "Preview notifications")}
                  </Typography>
                  <Stack direction="row" spacing={0.8} flexWrap="wrap">
                    <Button
                      size="small"
                      variant="outlined"
                      onClick={() => onPreviewUserSupportNotice?.()}
                      sx={{
                        textTransform: "none",
                        color: "#e2e8f0",
                        borderColor: "rgba(148,163,184,0.4)",
                        fontSize: "0.75rem",
                        py: 0.2,
                        px: 1,
                      }}
                    >
                      {translate("Som användare", "As user")}
                    </Button>
                    <Button
                      size="small"
                      variant="outlined"
                      onClick={() => onPreviewAdminSupportNotice?.()}
                      sx={{
                        textTransform: "none",
                        color: "#e2e8f0",
                        borderColor: "rgba(148,163,184,0.4)",
                        fontSize: "0.75rem",
                        py: 0.2,
                        px: 1,
                      }}
                    >
                      {translate("Som admin", "As admin")}
                    </Button>
                  </Stack>
                </Stack>
              </MenuItem>
            ) : null}
          </Menu>

          <ToggleButtonGroup
            exclusive
            size="small"
            value={locale}
            onChange={(_, value) => value && setLocale(value)}
            sx={{
              backgroundColor: "var(--inset)",
              borderRadius: "999px",
              p: 0.3,
            }}
          >
            {LOCALE_OPTIONS.map((option) => (
              <ToggleButton
                key={option.value}
                value={option.value}
                sx={{
                  textTransform: "none",
                  border: 0,
                  borderRadius: "999px!important",
                  color: "var(--sub)",
                  fontSize: "0.75rem",
                  minHeight: 28,
                  px: 1.1,
                  "&.Mui-selected": {
                    color: "#0f172a",
                    backgroundColor: "#f8fafc",
                    fontWeight: 700,
                  },
                }}
              >
                {option.label}
              </ToggleButton>
            ))}
          </ToggleButtonGroup>
        </Stack>
      </Box>

      <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1} flexWrap="wrap">
        <Stack direction="row" alignItems="center" gap={1.5} flexWrap="wrap">
          <Typography component="h1" sx={{ fontWeight: 800, fontSize: { xs: 22, md: 28 }, letterSpacing: "-0.035em" }}>
            {translate("Min sida", "My account")}
          </Typography>
          <Stack direction="row" spacing={0.8} alignItems="center" flexWrap="wrap" useFlexGap>
            {greetingName ? (
              <Box
                sx={{
                  display: "inline-flex",
                  alignItems: "center",
                  px: 0,
                  py: 0,
                  width: "fit-content",
                }}
              >
                <Typography sx={{ color: "#dbeafe", fontWeight: 700, fontSize: { xs: "0.9rem", md: "0.95rem" } }}>
                  {greetingName}
                </Typography>
              </Box>
            ) : null}
            {isFounder ? (
              <FounderAchievementBadge
                locale={locale}
                translate={translate}
                founderSince={founderSince}
                founderPublic={founderPublic}
                founderVisibilitySaving={founderVisibilitySaving}
                onToggleFounderVisibility={onToggleFounderVisibility}
              />
            ) : isAdminView ? (
              <FounderAchievementBadge locale={locale} translate={translate} variant="admin" />
            ) : null}
          </Stack>
        </Stack>
        <Button
          variant="outlined"
          onClick={onOpenSupport}
          sx={{
            py: 0.5,
            px: 2,
            textTransform: "none",
            fontWeight: 700,
            color: "#e2e8f0",
            borderColor: "rgba(148,163,184,0.35)",
            position: "relative",
            "&:hover": {
              borderColor: "rgba(148,163,184,0.6)",
              backgroundColor: "rgba(148,163,184,0.08)",
            },
          }}
        >
          {translate("Support", "Support")}
          {supportIndicator ? (
            <Box
              component="span"
              sx={{
                ml: 1,
                width: 8,
                height: 8,
                borderRadius: "999px",
                backgroundColor: supportIndicator === "reply" ? "#34d399" : "#fde68a",
                boxShadow:
                  supportIndicator === "reply" ? "0 0 12px rgba(34,197,94,0.35)" : "0 0 12px rgba(245,158,11,0.25)",
                display: "inline-block",
              }}
            />
          ) : null}
        </Button>
      </Stack>
      <Stack
        direction="row"
        alignItems="center"
        flexWrap="wrap"
        useFlexGap
        gap={1.5}
        sx={{
          mt: 1.5,
          px: 1.5,
          py: 1,
          borderRadius: "12px",
          background: "var(--panel)",
          border: "1px solid var(--edge)",
          fontSize: 14,
        }}
      >
        <Stack direction="row" alignItems="center" spacing={1}>
          <Box sx={liveDot} />
          <span>{translate("Livespelare", "Live players")}</span>
          <strong>{totalLivePlayers?.toLocaleString(locale === "sv" ? "sv-SE" : "en-GB") ?? "–"}</strong>
        </Stack>
        <span>
          EVO <strong>{formatSek(currentPrice)}</strong>
        </span>
        {Number.isFinite(todaysChangePercent) && (
          <strong style={{ color: todayColor }}>{formatPercent(todaysChangePercent)}</strong>
        )}
        {hourlyChip && (
          <span title={hourlyChip.title} style={{ color: hourlyChip.color }}>
            {hourlyChip.label}
          </span>
        )}
        <Typography variant="caption" sx={{ color: "var(--sub)", ml: "auto" }}>
          {[
            livePlayersUpdatedLabel
              ? translate(`Uppdaterad ${livePlayersUpdatedLabel}`, `Updated ${livePlayersUpdatedLabel}`)
              : null,
            livePlayersMeta?.excludedGamesCount > 0
              ? translate(
                  `${livePlayersMeta.excludedGamesCount} fastnade spel exkluderade`,
                  `${livePlayersMeta.excludedGamesCount} stuck games excluded`,
                )
              : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </Typography>
      </Stack>
    </Box>
  );
}
