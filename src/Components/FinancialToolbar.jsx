"use client";

// Keep chart controls inside the available panel width, including beside the sidebar.
import { useTranslate } from "@/context/LocaleContext";
import s from "./Dashboard.module.css";

function Options({ label, options, value, onChange }) {
  return (
    <div className={s.segment} role="group" aria-label={label}>
      {options.map((option) => (
        <button key={option.value} aria-pressed={option.value === value} onClick={() => onChange(option.value)}>
          {option.label}
        </button>
      ))}
    </div>
  );
}

export default function FinancialToolbar({ metrics, metric, ranges, range, modes, mode, profit }) {
  const t = useTranslate();
  const label = t("Välj mätvärde", "Choose metric");
  const [selected, select] = metric;
  const separateControls = selected === "cash" || selected === "regulated";
  return (
    <div className={s.financialTools}>
      <Options label={label} options={metrics} value={selected} onChange={select} />
      <select aria-label={label} value={selected} onChange={(event) => select(event.target.value)}>
        {metrics.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {!separateControls && (
        <div className={s.periods}>
          {profit && <small>{profit}</small>}
          <Options label={t("Tidsperiod", "Time range")} options={ranges} value={range[0]} onChange={range[1]} />
          {selected !== "dividend" && (
            <Options label={t("Intervall", "Interval")} options={modes} value={mode[0]} onChange={mode[1]} />
          )}
        </div>
      )}
    </div>
  );
}
