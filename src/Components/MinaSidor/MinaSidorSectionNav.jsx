"use client";

// Provides responsive navigation between the main Mina sidor sections.

import styles from "../Dashboard.module.css";

const USER_ITEMS = [
  { value: "oversikt", sv: "Översikt", en: "Overview" },
  { value: "transaktioner", sv: "Transaktioner", en: "Transactions" },
  { value: "utdelning", sv: "Utdelning", en: "Dividends" },
  { value: "agande", sv: "Ägande", en: "Ownership" },
  { value: "verktyg", sv: "Verktyg", en: "Tools" },
];

export default function MinaSidorSectionNav({ activeView, isAdmin, hasExtendedAccess, onChange, translate }) {
  const items = [
    ...USER_ITEMS,
    ...(hasExtendedAccess ? [{ value: "extended", sv: "Extended lobby", en: "Extended lobby" }] : []),
    ...(isAdmin ? [{ value: "admin", sv: "Admin", en: "Admin" }] : []),
  ];

  const label = translate("Sektioner på Mina sidor", "My pages sections");
  return (
    <nav className={styles.accountNav} aria-label={label}>
      {items.map(({ value, sv, en }) => (
        <button key={value} aria-current={value === activeView ? "page" : undefined} onClick={() => onChange(value)}>
          {translate(sv, en)}
        </button>
      ))}
      <select aria-label={label} value={activeView} onChange={(event) => onChange(event.target.value)}>
        {items.map(({ value, sv, en }) => (
          <option key={value} value={value}>
            {translate(sv, en)}
          </option>
        ))}
      </select>
    </nav>
  );
}
