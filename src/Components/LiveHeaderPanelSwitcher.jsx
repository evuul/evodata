"use client";

// Desktop navigation and mobile shortcuts share the same panel definitions.
import { useState } from "react";
import { Drawer } from "@mui/material";
import {
  FiGrid,
  FiRadio,
  FiLayers,
  FiStar,
  FiBarChart2,
  FiTrendingUp,
  FiCalendar,
  FiFileText,
  FiRepeat,
  FiTrendingDown,
  FiClock,
  FiHelpCircle,
  FiTarget,
  FiMenu,
  FiX,
} from "react-icons/fi";
import DashboardFavorites from "./DashboardFavorites";
import s from "./Dashboard.module.css";

const icons = {
  overview: FiGrid,
  live: FiRadio,
  extended: FiLayers,
  releases: FiStar,
  financial: FiBarChart2,
  calendar: FiCalendar,
  gameshow: FiTrendingUp,
  report: FiFileText,
  fairvalue: FiTarget,
  buybacks: FiRepeat,
  short: FiTrendingDown,
  money: FiClock,
  faq: FiHelpCircle,
};

export default function LiveHeaderPanelSwitcher({ model, themeName, children }) {
  const { activePanel, panelGroups, panelOptions, handlePanelChange, translate: t } = model;
  const [open, setOpen] = useState(false);
  const home = { value: "overview", label: t("Översikt", "Overview") };
  const group = panelGroups.find((g) => g.options.some((o) => o.value === activePanel));
  const select = (e, value) => {
    setOpen(false);
    handlePanelChange(e, value);
  };
  function item({ value, label }, current = activePanel === value) {
    const Icon = icons[value];
    return (
      <button key={value} aria-current={current ? "page" : undefined} onClick={(e) => select(e, value)}>
        <Icon />
        {label}
      </button>
    );
  }
  const navigation = (
    <>
      {item(home)}
      {panelGroups.map((g) => (
        <div key={g.id}>
          <div className={s.group}>{g.label}</div>
          {g.options.map((o) => item(o))}
        </div>
      ))}
    </>
  );
  const labels = [t("Lobby", "Lobby"), t("Finans", "Finance"), t("Aktien", "Stock")];
  const menu = t("Huvudnavigation", "Main navigation");
  return (
    <div className={s.shell}>
      <nav className={s.sidebar} aria-label={menu}>
        {navigation}
      </nav>
      <div className={s.content}>
        {activePanel === "overview" ? (
          children
        ) : (
          <>
            <div className={s.detailHeader}>
              <h1 className={group?.options.length > 1 ? s.groupTitle : undefined}>
                {panelOptions.find((o) => o.value === activePanel)?.label}
              </h1>
              {group?.options.length > 1 && (
                <select
                  className={s.mobilePanel}
                  aria-label={group.label}
                  value={activePanel}
                  onChange={(event) => select(event, event.target.value)}
                >
                  {group.options.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              )}
              <DashboardFavorites activePanel={activePanel} panelGroups={panelGroups} onPanelChange={select} />
            </div>
            <div className={s.detail} data-panel={activePanel}>
              {children}
            </div>
          </>
        )}
      </div>
      <nav className={s.bottom} aria-label={menu}>
        {item(home)}
        {panelGroups.slice(0, 3).map((g, i) => item({ ...g.options[0], label: labels[i] }, group === g))}
        <button aria-expanded={open} onClick={() => setOpen(true)}>
          <FiMenu />
          {t("Mer", "More")}
        </button>
      </nav>
      <Drawer anchor="bottom" open={open} onClose={() => setOpen(false)}>
        <nav data-theme={themeName} className={s.drawer} aria-label={t("Alla vyer", "All views")}>
          <button onClick={() => setOpen(false)}>
            <FiX />
            {t("Stäng", "Close")}
          </button>
          {navigation}
        </nav>
      </Drawer>
    </div>
  );
}
