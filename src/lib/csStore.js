// Public entry point for casino-score storage and lobby calculations.

export {
  getKv,
} from "./csConnection.js";

export {
  MAX_REASONABLE_PLAYERS,
  normalizePlayers,
  dailyAverages,
} from "./csMeasurements.js";

export {
  getOverviewSnapshot,
  setOverviewSnapshot,
  getMonthlyLobbyActivitySnapshot,
  setMonthlyLobbyActivitySnapshot,
  getDailySnapshot,
  setDailySnapshot,
  getLatestPlayersSnapshot,
  setLatestPlayersSnapshot,
  getGameAthSnapshot,
  setGameAthSnapshot,
  updateGameAthSnapshot,
} from "./csSnapshots.js";

export {
  selectHigherLobbyPeak,
  getGlobalLobbyAth,
  setGlobalLobbyAth,
  getDailyLobbyPeak,
  maybeUpdateDailyLobbyPeak,
} from "./csPeaks.js";

export {
  getDailyAggregates,
  getCachedDailyAggregates,
  rebuildDailyAggregates,
} from "./csDailyAggregates.js";

export {
  LOBBY_TOTAL_SERIES_ID,
  seriesReadLimit,
  lobbyTotalReadLimit,
  getAllSamples,
  getSeriesBulk,
  saveSample,
  saveLobbyTotalSample,
  getLobbyTotalSeries,
  getLatestLobbyTotalSample,
  getSeries,
  getLatestSample,
} from "./csSeries.js";

export {
  bucketLabelFromTs,
  computeBaselineFromSeries,
  getBaselineSnapshot,
  setBaselineSnapshot,
  getOrBuildBaseline,
} from "./csBaseline.js";

export {
  shouldPersistLobbySnapshot,
} from "./csIngestion.js";
