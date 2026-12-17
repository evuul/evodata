"use client";

// Share the local colour preference between the public page and dashboard.
import { useEffect, useState } from "react";
import { FiMoon, FiSun } from "react-icons/fi";
import { useTranslate } from "@/context/LocaleContext";
import { readStoredString, writeStoredString } from "@/lib/clientStorage";
import styles from "./Dashboard.module.css";

const key = "evotracker_theme";

export function useDashboardTheme() {
  const [name, setName] = useState("slate");
  useEffect(() => {
    if (readStoredString(key) === "graphite") setName("graphite");
  }, []);
  return {
    name,
    toggle() {
      const next = name === "slate" ? "graphite" : "slate";
      setName(next);
      writeStoredString(key, next);
    },
  };
}

export function ThemeButton({ theme }) {
  const t = useTranslate();
  const slate = theme.name === "slate";
  const label = slate ? t("Byt till grafit", "Switch to graphite") : t("Byt till skifferblå", "Switch to slate blue");
  return (
    <button className={styles.themeButton} aria-label={label} title={label} onClick={theme.toggle}>
      {slate ? <FiMoon /> : <FiSun />}
    </button>
  );
}
