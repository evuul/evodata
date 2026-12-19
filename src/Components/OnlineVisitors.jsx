"use client";

// Show the owner a live browser breakdown or explain why it is unavailable.
import { useId, useState } from "react";
import { ClickAwayListener } from "@mui/material";
import { useAuth } from "@/context/AuthContext";
import { useTranslate } from "@/context/LocaleContext";
import { usePresence } from "@/context/PresenceContext";
import s from "./Dashboard.module.css";

export default function OnlineVisitors() {
  const { user } = useAuth();
  const totals = usePresence();
  const t = useTranslate();
  const [open, setOpen] = useState(false);
  const id = useId();
  if (!user?.canViewPresence) return null;

  const label = totals ? `${totals.count} online` : t("Besökare online", "Visitors online");

  return (
    <ClickAwayListener onClickAway={() => setOpen(false)}>
      <div className={s.visitors} onKeyDown={(event) => {
        if (event.key === "Escape") setOpen(false);
      }}>
        <button
          type="button"
          className={s.online}
          data-active={Boolean(totals)}
          aria-label={label}
          aria-expanded={open}
          aria-controls={open ? id : undefined}
          onClick={() => setOpen(!open)}
        >
          {totals?.count ?? (totals === undefined ? "…" : "–")}
          <span>online</span>
        </button>
        {open && (
          <section id={id} className={s.visitorDetails} aria-label={t("Besökare online", "Visitors online")}>
            <strong>{t("Besökare online", "Visitors online")}</strong>
            {totals ? (
              <>
                <dl>
                  <dt>{t("Inloggade", "Signed in")}</dt><dd>{totals.authenticated}</dd>
                  <dt>{t("Gäster", "Guests")}</dt><dd>{totals.guests}</dd>
                </dl>
                <p>{t("Aktiva webbläsare de senaste 75 sekunderna, inklusive din.", "Active browsers in the last 75 seconds, including yours.")}</p>
              </>
            ) : (
              <p>{totals === undefined ? t("Hämtar antal…", "Loading…") : t("Kunde inte hämta antalet. Försöker igen inom 30 sekunder.", "Count unavailable. Retrying within 30 seconds.")}</p>
            )}
          </section>
        )}
      </div>
    </ClickAwayListener>
  );
}
