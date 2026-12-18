"use client";

// Dashboard summaries share the same live values and shortcuts as the detail views.
import GameLabel from "./GameLabel";
import { FiArrowUpRight } from "react-icons/fi";
import DashboardGames from "./DashboardGames";
import { buybackMetrics } from "@/lib/dashboardOverview";
import { buildDataStatus } from "@/lib/dataStatus";
import DataStatusLine from "./DataStatusLine";
import DashboardTrend from "./DashboardTrend";
import DashboardCard from "./ui/DashboardCard";
import s from "./Dashboard.module.css";

function Section({ title, action, onClick, children }) {
  return (
    <DashboardCard
      title={title}
      actions={
        <button onClick={onClick}>
          {action}
          <FiArrowUpRight />
        </button>
      }
    >
      {children}
    </DashboardCard>
  );
}

function Buybacks({ model }) {
  const { translate: t, locale, buybackSummary: summary, handlePanelChange: go } = model;
  const { shares, average, percent } = buybackMetrics(summary);
  const status = buildDataStatus({
    type: "reported",
    source: "MFN",
    observedAt: summary?.updatedAt,
    fallback: !summary || summary.fallback,
    stale: Boolean(summary?.syncError),
  });
  return (
    <Section
      title={t("Återköp", "Buybacks")}
      action={t("Se detaljer", "Details")}
      onClick={(e) => go(e, "buybacks")}
    >
      <div className={s.line}>
        <small>{t("Utnyttjat mandat", "Mandate used")}</small>
        <strong className={s.gold}>
          {percent === null ? "—" : percent.toLocaleString(locale, { maximumFractionDigits: 1 }) + " %"}
        </strong>
      </div>
      {percent !== null && (
        <progress
          aria-label={t("Utnyttjat mandat", "Mandate used")}
          value={Math.min(100, percent)}
          max="100"
        />
      )}
      <div className={s.row}>
        {t("Återköpta aktier", "Shares repurchased")}
        <b>{shares?.toLocaleString(locale) ?? "—"}</b>
      </div>
      <div className={s.row}>
        {t("Snittkurs", "Average price")}
        <b>
          {average === null ? "—" : average.toLocaleString(locale, { maximumFractionDigits: 2 }) + " SEK"}
        </b>
      </div>
      {Number.isFinite(summary?.weeklyBuybackEstimate?.estimatedShares) && (
        <small>
          {t("Veckoestimat", "Weekly estimate")} · ≈{" "}
          {Math.round(summary.weeklyBuybackEstimate.estimatedShares).toLocaleString(locale)}{" "}
          {t("aktier", "shares")}
        </small>
      )}
      <DataStatusLine status={status} locale={locale} translate={t} />
    </Section>
  );
}

function Metrics({ model: m }) {
  const { translate: t, handlePanelChange: go } = m;
  return (
    <div className={s.metrics}>
      <button onClick={(e) => go(e, "live")}>
        <small>{t("Spelare", "Players")}</small>
        <strong>{m.playersValue?.toLocaleString(m.locale) ?? "—"}</strong>
        <small>{m.lobbyAthLabel}</small>
      </button>
      <button onClick={(e) => go(e, "fairvalue")}>
        <small>{t("Aktiekurs", "Share price")} · EVO</small>
        <strong>{m.loadingPrice ? "—" : m.priceDisplay}</strong>
        <small style={{ color: m.changeColor }}>{m.changeDisplay}</small>
        <small>{[m.marketStatus, m.stockUpdatedLabel].filter(Boolean).join(" · ")}</small>
      </button>
      <button onClick={(e) => go(e, "financial")}>
        <small>{t("Börsvärde", "Market cap")}</small>
        <strong>{m.fmtCap(m.marketCap)}</strong>
        <small>{[m.ytdLabel, m.gainsLossLabel].filter(Boolean).join(" · ")}</small>
      </button>
    </div>
  );
}

export default function LiveHeaderOverviewSection({ model: m }) {
  const { translate: t, locale, handlePanelChange: go, today } = m;
  const games = m.top3.filter((game) => Number.isFinite(game.players));
  const all = t("Visa alla", "View all");
  return (
    <>
      <div className={s.line}>
        <h1>{t("Översikt", "Overview")}</h1>
        {m.playersUpdatedLabel && (
          <small>
            {t("Lobby uppdaterad", "Lobby updated")} · {m.playersUpdatedLabel}
          </small>
        )}
      </div>
      <Metrics model={m} />
      <div className={s.pair}>
        <Section
          title={t("Mest spelade just nu", "Most played now")}
          action={all}
          onClick={(e) => go(e, "live")}
        >
          <div className={s.line}>
            <small>{t("Spel", "Game")}</small>
            <small>{t("Spelare", "Players")}</small>
          </div>
          {games.map((game, i) => (
            <div className={s.row} key={game.id}>
              <span className={s.rank}>{i + 1}</span>
              <GameLabel id={game.id}>{game.label}</GameLabel>
              <b>{game.players.toLocaleString(locale)}</b>
            </div>
          ))}
          {!games.length && (
            <p>{m.loadingPlayers ? t("Laddar…", "Loading…") : t("Spelardata saknas", "No player data")}</p>
          )}
          {m.stuckLiveGamesCount > 0 && (
            <small>
              {t("Exkluderade spel med låsta värden", "Excluded frozen games")} · {m.stuckLiveGamesCount}
            </small>
          )}
          {m.maintenanceWarningLabel && <small>{m.maintenanceWarningLabel}</small>}
          {m.hourlyComparisonMeta && <small>{m.hourlyComparisonMeta.text}</small>}
        </Section>
        <Buybacks model={m} />
      </div>
      <DashboardTrend today={today} />
      <DashboardGames games={m.rankedRows} locale={locale} loading={m.loadingPlayers} />
    </>
  );
}
