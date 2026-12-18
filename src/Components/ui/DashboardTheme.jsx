"use client";

// Share the local colour preference between the public page and dashboard.
import { useState, useSyncExternalStore } from "react";
import { FiMoon, FiSun } from "react-icons/fi";
import { useTranslate } from "@/context/LocaleContext";
import { readStoredString, writeStoredString } from "@/lib/clientStorage";
import styles from "../Dashboard.module.css";

const key = "evotracker_theme";

const defaultTheme = () => "graphite";
const storedTheme = () => (readStoredString(key) === "slate" ? "slate" : defaultTheme());

function subscribe(onChange) {
  window.addEventListener("storage", onChange);
  window.addEventListener("evotracker-theme-change", onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener("evotracker-theme-change", onChange);
  };
}

export function useDashboardTheme() {
  const stored = useSyncExternalStore(subscribe, storedTheme, defaultTheme);
  const [temporary, setTemporary] = useState(null);
  const name = temporary ?? stored;
  return {
    name,
    toggle() {
      const next = name === "slate" ? "graphite" : "slate";
      if (writeStoredString(key, next)) {
        setTemporary(null);
        window.dispatchEvent(new Event("evotracker-theme-change"));
      } else {
        setTemporary(next);
      }
    },
  };
}

export function ThemeButton({ theme }) {
  const t = useTranslate();
  const slate = theme.name === "slate";
  const label = slate
    ? t("Byt till grafit", "Switch to graphite")
    : t("Byt till skifferblå", "Switch to slate blue");
  return (
    <button className={styles.themeButton} aria-label={label} title={label} onClick={theme.toggle}>
      {slate ? <FiMoon /> : <FiSun />}
    </button>
  );
}
