// Resolves game metadata by either slug or internal identifier.

import { GAMES as GAME_CONFIG } from "@/config/games";

export const SLUG_TO_GAME = (() => {
  const map = new Map();
  (GAME_CONFIG || []).forEach((game) => {
    if (game?.slug) map.set(game.slug, game);
    if (game?.id) map.set(game.id, game);
  });
  return map;
})();
