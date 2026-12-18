"use client";

// Standard heading and action area for overview cards.
import { useId } from "react";
import styles from "../Dashboard.module.css";

export default function DashboardCard({ as: Element = "article", title, actions, children }) {
  const titleId = useId();
  return (
    <Element className={styles.card} aria-labelledby={titleId}>
      <div className={styles.line}>
        <h2 id={titleId}>{title}</h2>
        {actions}
      </div>
      {children}
    </Element>
  );
}
