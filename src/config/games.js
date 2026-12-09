// src/config/games.js

/**
 * Gemensam källsanning för alla spel.
 * id = unikt nyckelvärde för visning/graf/lagring (kan innehålla ":a")
 * apiSlug = slug för /api/casinoscores/players/[slug]
 * apiVariant = "a" endast för Crazy Time A (övriga saknar variant)
 */
const ALL_GAMES = [
  { id: "crazy-time", label: "Crazy Time", apiSlug: "crazy-time" },
  { id: "crazy-time:a", label: "Crazy Time A", apiSlug: "crazy-time", apiVariant: "a" },
  { id: "monopoly-live", label: "Monopoly Live", apiSlug: "monopoly-live" },
  { id: "monopoly-big-baller", label: "Big Baller", apiSlug: "monopoly-big-baller" },
  { id: "funky-time", label: "Funky Time", apiSlug: "funky-time" },
  { id: "lightning-roulette", label: "Lightning Roulette", apiSlug: "lightning-roulette" },
  { id: "lightning-baccarat", label: "Lightning Baccarat", apiSlug: "lightning-baccarat" },
  { id: "xxxtreme-lightning-roulette", label: "XXXtreme Lightning Roulette", apiSlug: "xxxtreme-lightning-roulette" },
  { id: "immersive-roulette", label: "Immersive Roulette", apiSlug: "immersive-roulette" },
  { id: "monopoly-roulette", label: "Monopoly Roulette", apiSlug: "monopoly-roulette" },
  // Tillfälligt inaktiverad: har visat 0 länge och ska inte trackas just nu.
  { id: "cash-or-crash-live", label: "Cash or Crash", apiSlug: "cash-or-crash-live", enabled: false },
  { id: "lightning-storm", label: "Lightning Storm", apiSlug: "lightning-storm" },
  { id: "red-door-roulette", label: "Red Door Roulette", apiSlug: "red-door-roulette" },
  { id: "crazy-balls", label: "Crazy Balls", apiSlug: "crazy-balls" },
  { id: "fan-tan-live", label: "Fan Tan", apiSlug: "fan-tan-live" },
  { id: "mega-ball", label: "Mega Ball", apiSlug: "mega-ball" },
  { id: "dream-catcher", label: "Dream Catcher", apiSlug: "dream-catcher" },
  { id: "dead-or-alive-saloon", label: "Dead or Alive Saloon", apiSlug: "dead-or-alive-saloon" },
  { id: "lightning-dice", label: "Lightning Dice", apiSlug: "lightning-dice" },
  { id: "auto-roulette", label: "Auto Roulette", apiSlug: "auto-roulette" },
  // Retired from active tracking: the primary source has remained frozen.
  { id: "lightning-bac-bo", label: "Lightning Bac Bo", apiSlug: "lightning-bac-bo", enabled: false },
  { id: "bac-bo", label: "Bac Bo", apiSlug: "bac-bo" },
  { id: "super-andar-bahar", label: "Super Andar Bahar", apiSlug: "super-andar-bahar" },
  { id: "speed-baccarat-a", label: "Speed Baccarat A", apiSlug: "speed-baccarat-a" },
  { id: "super-sic-bo", label: "Super Sic Bo", apiSlug: "super-sic-bo" },
  { id: "fortune-roulette", label: "Fortune Roulette", apiSlug: "fortune-roulette" },
  { id: "ice-fishing", label: "Ice Fishing", apiSlug: "ice-fishing" },
  { id: "extra-chili-epic-spins", label: "Extra Chilli Epic Spins", apiSlug: "extra-chili-epic-spins" },
  // Retired from active tracking: the primary source has remained frozen.
  { id: "gold-bar-roulette", label: "Gold Bar Roulette", apiSlug: "gold-bar-roulette", enabled: false },
  { id: "gold-vault-roulette", label: "Gold Vault Roulette", apiSlug: "gold-vault-roulette" },
  { id: "mega-roulette", label: "Mega Roulette", apiSlug: "mega-roulette" },
  { id: "craps-live", label: "Craps Live", apiSlug: "craps-live" },
  // Retired from active tracking: the primary source has remained frozen.
  { id: "video-poker", label: "Video Poker", apiSlug: "video-poker", enabled: false },
  { id: "marble-race", label: "Marble Race", apiSlug: "marble-race" },
  { id: "war-live", label: "War Live", apiSlug: "war-live" },
  { id: "fireball-roulette", label: "Fireball Roulette", apiSlug: "fireball-roulette" },
  { id: "super-color-game", label: "Super Color Game", apiSlug: "super-color-game" },
  // Retired from active tracking: the primary source has remained frozen.
  { id: "cs-roulette", label: "CS Roulette", apiSlug: "cs-roulette", enabled: false },
  // These games are collected from the separately persisted Unibet Extended Lobby feed.
  { id: "no-commission-baccarat", label: "No Commission Baccarat", source: "unibet", unibetId: "no-commission-baccarat" },
  { id: "dragon-tiger", label: "Dragon Tiger", source: "unibet", unibetId: "dragon-tiger" },
  { id: "turkce-lightning-rulet", label: "Türkçe Lightning Rulet", source: "unibet", unibetId: "turkce-lightning-rulet" },
  { id: "speed-auto-roulette", label: "Speed Auto Roulette", source: "unibet", unibetId: "speed-auto-roulette" },
  { id: "disco-balls", label: "Disco Balls", source: "unibet", unibetId: "disco-balls", dailyTrackingFrom: "2026-09-10" },
  { id: "game-night", label: "Game Night", source: "unibet", unibetId: "game-night", dailyTrackingFrom: "2026-12-10" },
];

export const GAMES = ALL_GAMES.filter((game) => game?.enabled !== false);
export const PRIMARY_TRACKED_GAMES = GAMES.filter((game) => game?.source !== "unibet");
export const UNIBET_TRACKED_GAMES = GAMES.filter((game) => game?.source === "unibet");
export const isUnibetTrackedGame = (game) => game?.source === "unibet";
export const FORECAST_GAME_IDS = new Set(
  GAMES.filter((game) => game?.forecastEligible !== false).map((game) => game.id)
);

/**
 * Delad färgpalett (används i header, listor, grafer)
 */
export const COLORS = {
  "crazy-time": "#C21807", // Rubinröd
  "crazy-time:a": "#26A69A", // Teal (A-varianten)
  "monopoly-live": "#66BB6A",
  "monopoly-big-baller": "#00e676",
  "funky-time": "#BA68C8",
  "lightning-roulette": "#29B6F6",
  "lightning-baccarat": "#8E44AD",
  "xxxtreme-lightning-roulette": "#FF7043",
  "immersive-roulette": "#9CCC65",
  "monopoly-roulette": "#FBC02D",
  "cash-or-crash-live": "#D4A017",
  "lightning-storm": "#1976D2", // Stark blå
  "red-door-roulette": "#EC407A",
  "crazy-balls": "#E57373", // Ljusare röd
  "fan-tan-live": "#5C6BC0",
  "mega-ball": "#00897B",
  "dream-catcher": "#FFB74D",
  "dead-or-alive-saloon": "#8D6E63",
  "lightning-dice": "#FFD54F",
  "auto-roulette": "#26C6DA",
  "lightning-bac-bo": "#C62828",
  "bac-bo": "#FF8A65",
  "super-andar-bahar": "#F06292",
  "speed-baccarat-a": "#4DB6AC",
  "super-sic-bo": "#D81B60",
  "fortune-roulette": "#6D4C41",
  "ice-fishing": "#AB47BC",
  "extra-chili-epic-spins": "#FF8F00",
  "gold-bar-roulette": "#D4AF37",
  "gold-vault-roulette": "#B8860B",
  "mega-roulette": "#00ACC1",
  "craps-live": "#6D4C41",
  "video-poker": "#546E7A",
  "marble-race": "#7E57C2",
  "war-live": "#EF5350",
  "fireball-roulette": "#F4511E",
  "super-color-game": "#26A69A",
  "cs-roulette": "#78909C",
  "no-commission-baccarat": "#0EA5E9",
  "dragon-tiger": "#F97316",
  "turkce-lightning-rulet": "#EAB308",
  "speed-auto-roulette": "#38BDF8",
  "disco-balls": "#E879F9",
  "game-night": "#A3E635",
};

/** Hur många som räknas som “Top N” i listor/header */
export const TOP_N = 3;

/** Hjälpfunktion om du vill slå upp färg tryggt */
export const getGameColor = (id) => COLORS[id] || "#ffffff";
