"use client";

// Persistent market shortcuts and account actions for the dashboard.
import Link from "next/link";
import { Menu, MenuItem } from "@mui/material";
import { FiCalendar, FiHeart, FiTrendingUp, FiAward } from "react-icons/fi";
import { LOCALE_OPTIONS } from "@/context/LocaleContext";
import { ThemeButton } from "@/Components/ui/DashboardTheme";
import { usePresence } from "@/context/PresenceContext";
import s from "./Dashboard.module.css";

export default function LiveHeaderTopBar({ model, theme }) {
  const {
    translate: t,
    locale,
    setLocale,
    handlePanelChange: go,
    nextCalendarEventChip: event,
    shortLabel,
    userNameLabel,
    accountBadge,
    userMenuAnchor,
    setUserMenuAnchor,
    handleLogout,
    supportUrl,
    showDonationNudge,
    handleDismissDonationNudge,
    donationNudgeUrl,
    donationNudgeText,
    donationNudgeClickLabel,
  } = model;
  const count = usePresence();
  const close = () => setUserMenuAnchor(null);
  const support = t("Stötta sidan", "Contribute");
  return (
    <>
      <header className={s.header}>
        <div className={s.identity}>
          <button className={s.brand} onClick={(e) => go(e, "overview")}>
            <FiTrendingUp />
            EvoTracker
          </button>
          {count !== null && (
            <span
              className={s.online}
              role="status"
              aria-label={`${count} online`}
              title={t("Aktiva webbläsare de senaste 75 sekunderna", "Active browsers in the last 75 seconds")}
            >
              {count}<span> online</span>
            </span>
          )}
        </div>
        <div className={s.pills}>
          <button onClick={(e) => go(e, "short")}>{shortLabel}</button>
          <button onClick={(e) => go(e, "calendar")} title={event?.title}>
            <FiCalendar />
            {event ? (
              <>
                <span>{event.label}</span>
                <span className={s.mobileEvent}>{event.mobileLabel}</span>
              </>
            ) : (
              t("Kalender", "Calendar")
            )}
          </button>
          <Link href="/founders" aria-label="Founders" className={s.gold}>
            <FiAward />
            <span>Founders</span>
          </Link>
          <a href={supportUrl} aria-label={support} target="_blank" rel="noopener noreferrer" className={s.sea}>
            <FiHeart />
            <span>{support}</span>
          </a>
        </div>
        <div className={s.actions}>
          <ThemeButton theme={theme} />
          <div className={s.segment}>
            {LOCALE_OPTIONS.map(({ value, label }) => (
              <button key={value} aria-pressed={locale === value} onClick={() => setLocale(value)}>
                {label}
              </button>
            ))}
          </div>
          <button
            className={s.avatar}
            aria-label={t("Kontomeny", "Account menu")}
            aria-haspopup="menu"
            aria-expanded={Boolean(userMenuAnchor)}
            onClick={(e) => setUserMenuAnchor(e.currentTarget)}
          >
            {userNameLabel?.slice(0, 2).toUpperCase() || "E"}
          </button>
          <Menu anchorEl={userMenuAnchor} open={Boolean(userMenuAnchor)} onClose={close}>
            <MenuItem component={Link} href="/mina-sidor" onClick={close}>
              {t("Min sida", "My page")} {accountBadge?.label}
            </MenuItem>
            <MenuItem
              onClick={() => {
                close();
                handleLogout();
              }}
            >
              {t("Logga ut", "Sign out")}
            </MenuItem>
          </Menu>
        </div>
      </header>
      {showDonationNudge && (
        <div className={s.nudge}>
          <a href={donationNudgeUrl} target="_blank" rel="noopener noreferrer">
            {donationNudgeText} {donationNudgeClickLabel}
          </a>
          <button onClick={handleDismissDonationNudge}>{t("Stäng", "Close")}</button>
        </div>
      )}
    </>
  );
}
