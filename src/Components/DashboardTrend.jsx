"use client";

// Show daily lobby observations without bridging gaps in the feed.
import { useState, useEffect } from "react";
import { AreaChart, Area, XAxis, YAxis, ResponsiveContainer, Tooltip, CartesianGrid } from "recharts";
import { fetchOverviewShared } from "@/lib/csOverviewClient";
import { normalizeLobbyTrendRows } from "@/lib/lobbyTrendEstimates";
import { dailyWindow } from "@/lib/dashboardOverview";
import { useTranslate } from "@/context/LocaleContext";
import DashboardCard from "./ui/DashboardCard";
import s from "./Dashboard.module.css";

export default function DashboardTrend({ today }) {
  const t = useTranslate();
  const [days, setDays] = useState(30);
  const [rows, setRows] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    fetchOverviewShared(90)
      .then((payload) => {
        if (!cancelled) setRows(normalizeLobbyTrendRows(payload));
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [today, attempt]);
  const points = dailyWindow(rows ?? [], days, today);
  const available = points.filter((row) => row.avgPlayers !== null);
  const title = t("Spelare i lobbyn", "Lobby players");
  return (
    <DashboardCard
      title={title}
      actions={
        <div className={s.segment}>
          {[7, 30, 90].map((n) => (
            <button key={n} aria-pressed={days === n} onClick={() => setDays(n)}>
              {n} d
            </button>
          ))}
        </div>
      }
    >
      <small>
        {t("Dagsgenomsnitt", "Daily average")} · {available.length}/{days} {t("dagar", "days")}
      </small>
      {failed ? (
        <button
          onClick={() => {
            setFailed(false);
            setAttempt((a) => a + 1);
          }}
        >
          {t("Historik saknas. Försök igen", "History unavailable. Retry")}
        </button>
      ) : !available.length ? (
        <p>
          {!rows ? t("Laddar…", "Loading…") : t("Ingen historik för perioden", "No history for this period")}
        </p>
      ) : (
        <ResponsiveContainer width="100%" height={210}>
          <AreaChart data={points} margin={{ top: 16, right: 22, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="lobby-fill" x1="0" x2="0" y1="0" y2="1">
                <stop stopColor="var(--sky)" stopOpacity={0.28} />
                <stop offset="1" stopColor="var(--sky)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="var(--edge)" />
            <XAxis
              dataKey="date"
              tickFormatter={(date) => date.slice(5)}
              tick={{ fill: "var(--sub)", fontSize: 12 }}
              minTickGap={20}
            />
            <YAxis width={53} tick={{ fill: "var(--sub)", fontSize: 12 }} />
            <Tooltip
              contentStyle={{ background: "var(--chrome)", border: "none" }}
              formatter={(value, _, item) => [
                Math.round(value).toLocaleString(),
                item.payload.estimated
                  ? t("Estimat", "Estimate")
                  : item.payload.partial
                    ? t("Ofullständigt", "Partial")
                    : title,
              ]}
            />
            <Area
              dataKey="avgPlayers"
              stroke="var(--sky)"
              strokeWidth={2}
              fill="url(#lobby-fill)"
              dot={{ r: 2, fill: "var(--sky)" }}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      )}
      {available.some((row) => row.estimated || row.partial) && (
        <small>
          {t("Innehåller uppskattade eller ofullständiga dagar.", "Includes estimated or partial days.")}
        </small>
      )}
    </DashboardCard>
  );
}
