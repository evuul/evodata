"use client";

// Keep the new-game marker separate from names used for search, rankings and exports.
import { isNewGame } from "@/lib/newGame";
import { getStockholmTodayYmd } from "@/lib/livePlayersControlPanel";
import s from "./Dashboard.module.css";

export default function GameLabel({ id, children }) {
  return (
    <span>
      {children}
      {isNewGame(id, getStockholmTodayYmd()) && <span className={s.newGame}>New</span>}
    </span>
  );
}
