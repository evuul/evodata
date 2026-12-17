// Shares game identifiers and request targets across player endpoints.

import { GAMES as GAME_CONFIG } from "@/config/games";
import { LOBBY_KEY_MAP, lobbyKeyFor } from "@/lib/csLobbyGameKeys";

const GAME_ENTRIES = GAME_CONFIG.filter((game) => Boolean(game?.apiSlug));

export const ALLOWED_SLUGS = Array.from(new Set(GAME_ENTRIES.map((game) => game.apiSlug)));

export { SERIES_SLUGS, CRAZY_TIME_A_RESET_ISO, CRAZY_TIME_A_RESET_MS } from "@/config/lobbySeries";

export const CRON_TARGETS = (() => {
  const seen = new Set();
  const targets = [];
  for (const game of GAME_ENTRIES) {
    const slug = game.apiSlug;
    if (!slug) continue;
    const variant = game.apiVariant === "a" ? "a" : "default";
    const key = `${slug}:${variant}`;
    if (seen.has(key)) continue;
    seen.add(key);
    targets.push({ slug, variant });
  }
  return targets;
})();

export { LOBBY_KEY_MAP, lobbyKeyFor };
