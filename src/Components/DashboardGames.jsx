"use client";

// Only display the configured regular lobby. Expanding never requests another feed.
import GameLabel from "./GameLabel";
import { useId, useState } from "react";
import { FiChevronDown, FiChevronUp } from "react-icons/fi";
import { useTranslate } from "@/context/LocaleContext";
import { INITIAL_VISIBLE_LIVE } from "@/lib/liveHeaderPlayers";
import DashboardCard from "./ui/DashboardCard";
import s from "./Dashboard.module.css";

export default function DashboardGames({ games, locale, loading }) {
  const t = useTranslate();
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  const visible = expanded ? games : games.slice(0, INITIAL_VISIBLE_LIVE);
  const canExpand = games.length > INITIAL_VISIBLE_LIVE;
  return (
    <DashboardCard
      as="section"
      title={t("Livespel", "Live games")}
      actions={
        <small>
          {visible.length} {t("av", "of")} {games.length} · {t("Spelare", "Players")}
        </small>
      }
    >
      <ol
        className={s.gameList}
        id={id + "-list"}
        style={{ "--games-per-column": Math.max(1, Math.ceil(visible.length / 2)) }}
      >
        {visible.map((game, i) => (
          <li key={game.id}>
            <span className={s.rank} aria-hidden="true">
              {i + 1}
            </span>
            <GameLabel id={game.id}>{game.label}</GameLabel>
            {game.players != null ? (
              <b>{game.players.toLocaleString(locale)}</b>
            ) : (
              <small>
                {game.stuck
                  ? t("Låst värde", "Frozen")
                  : game.stale
                    ? t("Äldre data", "Stale")
                    : loading
                      ? "…"
                      : t("Saknas", "Unavailable")}
              </small>
            )}
          </li>
        ))}
      </ol>
      {canExpand && (
        <button
          className={s.expand}
          aria-expanded={expanded}
          aria-controls={id + "-list"}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? <FiChevronUp /> : <FiChevronDown />}
          {expanded ? t("Visa färre", "Show less") : t("Visa alla livespel", "Show all live games")}
        </button>
      )}
    </DashboardCard>
  );
}
