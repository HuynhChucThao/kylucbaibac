import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import {
  CustomGameDefinition,
  DEFAULT_PENALTY_RULES,
  GameType,
  HighlightMode,
  PenaltyRule,
  Player,
  PlayerCount,
  RankPointsConfig,
  Round,
  RoundEntry,
  RoundEvent,
  SavedGameSession,
  SavedSetupPreferences,
  SavedTableSetup,
  WinCondition,
} from '../types/game';

const SETUP_STORAGE_KEY = 'tienlen_default_setup_v1';
const SAVED_SETUPS_STORAGE_KEY = 'tienlen_saved_setups_v1';
const IN_PROGRESS_GAMES_KEY = 'tienlen_in_progress_games_v1';
const GAME_HISTORY_KEY = 'tienlen_game_history_v1';
const CUSTOM_GAMES_KEY = 'tienlen_custom_games_v1';

interface GameState {
  selectedGame: GameType | null;
  showSettings: boolean;
  showHistory: boolean;
  viewingHistory: boolean;
  toastMessage: string | null;
  savedSetup: SavedSetupPreferences | null;
  savedSetups: SavedTableSetup[];
  customGames: CustomGameDefinition[];
  savedInProgressGames: SavedGameSession[];
  gameHistory: SavedGameSession[];
  sessionId: string | null;
  activeGameType: GameType;
  winCondition: WinCondition;
  highlightMode: HighlightMode;
  playerCount: PlayerCount;
  rankPoints: RankPointsConfig;
  penaltyRules: PenaltyRule[];
  targetScore: number | null;
  preventNegativeScore: boolean;
  showRoundDelta: boolean;
  isFinished: boolean;
  reviewingBoard: boolean;
  winnerId: string | null;
  players: Player[];
  rounds: Round[];
  selectGame: (game: GameType) => void;
  openSettings: () => void;
  closeSettings: () => void;
  openHistory: () => void;
  closeHistory: () => void;
  showToast: (message: string) => void;
  clearToast: () => void;
  goHome: () => void;
  loadSavedSetup: () => Promise<void>;
  saveSetupPreferences: (prefs: SavedSetupPreferences) => Promise<void>;
  saveTableSetup: (
    setup: Omit<SavedTableSetup, 'id' | 'updatedAt'> & { id?: string },
  ) => Promise<SavedTableSetup>;
  deleteTableSetup: (id: string) => Promise<void>;
  addCustomGame: (
    game: Omit<CustomGameDefinition, 'id' | 'createdAt'>,
  ) => Promise<CustomGameDefinition>;
  deleteCustomGame: (id: string) => Promise<void>;
  saveAndExitGame: () => Promise<void>;
  resumeSavedGame: (id: string) => void;
  deleteSavedGame: (id: string) => Promise<void>;
  saveCurrentGameToHistory: () => Promise<void>;
  openHistoryGame: (id: string) => void;
  exitHistoryGameView: () => void;
  deleteHistoryGame: (id: string) => Promise<void>;
  startGame: (
    playerCount: PlayerCount,
    playerNames: string[],
    rankPoints: RankPointsConfig,
    targetScore: number | null,
    penaltyRules: PenaltyRule[],
    preventNegativeScore?: boolean,
    showRoundDelta?: boolean,
    gameType?: GameType,
    winCondition?: WinCondition,
    highlightMode?: HighlightMode,
  ) => void;
  recordRound: (rankedPlayerIds: string[], events?: RoundEvent[]) => void;
  recordDirectRound: (
    pointsByPlayer: Record<string, number>,
    events?: RoundEvent[],
  ) => void;
  updateRound: (
    roundId: string,
    rankedPlayerIds: string[],
    events?: RoundEvent[],
  ) => void;
  updateDirectRound: (
    roundId: string,
    pointsByPlayer: Record<string, number>,
    events?: RoundEvent[],
  ) => void;
  deleteRound: (roundId: string) => void;
  undoLastRound: () => void;
  finishGame: () => void;
  openBoardReview: () => void;
  closeBoardReview: () => void;
  continuePlaying: () => void;
  resetGame: () => void;
}

function findWinnerId(
  players: Player[],
  winCondition: WinCondition = 'highest_score',
): string | null {
  if (players.length === 0) return null;
  return players.reduce((best, cur) =>
    winCondition === 'lowest_score'
      ? cur.currentScore < best.currentScore
        ? cur
        : best
      : cur.currentScore > best.currentScore
        ? cur
        : best,
  ).id;
}

function computeBonusMap(
  players: Player[],
  events: RoundEvent[],
  preLastPlayerId?: string,
): Map<string, number> {
  const bonusMap = new Map<string, number>();

  for (const ev of events) {
    if (ev.mode === 'toi_trang' || ev.mode === 'toi_trang_all_lose') {
      const winnerId = ev.toPlayerId ?? ev.fromPlayerId;
      const pts = Math.abs(ev.points);
      if (winnerId) {
        for (const p of players) {
          const delta = p.id === winnerId ? pts : -pts;
          bonusMap.set(p.id, (bonusMap.get(p.id) ?? 0) + delta);
        }
      }
    } else if (ev.mode === 'rotten') {
      const pts = Math.abs(ev.points);
      if (ev.fromPlayerId) {
        bonusMap.set(
          ev.fromPlayerId,
          (bonusMap.get(ev.fromPlayerId) ?? 0) - pts,
        );
      }
      if (preLastPlayerId) {
        bonusMap.set(
          preLastPlayerId,
          (bonusMap.get(preLastPlayerId) ?? 0) + pts,
        );
      }
    } else if (ev.mode === 'transfer') {
      if (ev.toPlayerId) {
        bonusMap.set(
          ev.toPlayerId,
          (bonusMap.get(ev.toPlayerId) ?? 0) + Math.abs(ev.points),
        );
      }
      if (ev.fromPlayerId) {
        bonusMap.set(
          ev.fromPlayerId,
          (bonusMap.get(ev.fromPlayerId) ?? 0) - Math.abs(ev.points),
        );
      }
    } else if (ev.fromPlayerId) {
      bonusMap.set(
        ev.fromPlayerId,
        (bonusMap.get(ev.fromPlayerId) ?? 0) + ev.points,
      );
    }
  }

  return bonusMap;
}

function buildRoundEntries(
  rankedPlayerIds: string[],
  players: Player[],
  rankPoints: RankPointsConfig,
  events: RoundEvent[],
): RoundEntry[] {
  const preLastPlayerId =
    rankedPlayerIds.length >= 2
      ? rankedPlayerIds[rankedPlayerIds.length - 2]
      : rankedPlayerIds[0];
  const bonusMap = computeBonusMap(players, events, preLastPlayerId);

  const hasAllLoseToiTrang = events.some(
    (ev) => ev.mode === 'toi_trang_all_lose',
  );
  const allLoseWinnerId = events.find(
    (ev) => ev.mode === 'toi_trang_all_lose',
  )?.toPlayerId;

  return rankedPlayerIds.map((playerId, idx) => {
    const rank =
      hasAllLoseToiTrang && allLoseWinnerId
        ? playerId === allLoseWinnerId
          ? 1
          : players.length
        : idx + 1;
    const rPts = rankPoints[rank] ?? 0;
    const bPts = bonusMap.get(playerId) ?? 0;
    return {
      playerId,
      rank,
      rankPoints: rPts,
      bonusPoints: bPts,
      totalDelta: rPts + bPts,
    };
  });
}

function buildDirectRoundEntries(
  players: Player[],
  pointsByPlayer: Record<string, number>,
  events: RoundEvent[],
  highlightMode: HighlightMode = 'highest_green_lowest_red',
): RoundEntry[] {
  const bonusMap = computeBonusMap(players, events);
  const raw = players.map((p) => {
    const rPts = pointsByPlayer[p.id] ?? 0;
    const bPts = bonusMap.get(p.id) ?? 0;
    return { playerId: p.id, rankPoints: rPts, bonusPoints: bPts, totalDelta: rPts + bPts };
  });

  const totals = raw.map((e) => e.totalDelta);
  const maxTotal = totals.length > 0 ? Math.max(...totals) : 0;
  const minTotal = totals.length > 0 ? Math.min(...totals) : 0;
  const hasSpread = maxTotal > minTotal;
  const greenScore =
    highlightMode === 'lowest_green_highest_red' ? minTotal : maxTotal;
  const redScore =
    highlightMode === 'lowest_green_highest_red' ? maxTotal : minTotal;

  return raw.map((e) => ({
    ...e,
    rank: !hasSpread
      ? 0
      : e.totalDelta === greenScore
        ? 1
        : e.totalDelta === redScore
          ? players.length
          : 2,
  }));
}

function recalculateBoardState(
  players: Player[],
  rounds: Round[],
  targetScore: number | null,
  preventNegativeScore: boolean,
  winCondition: WinCondition = 'highest_score',
) {
  const scoreMap = new Map<string, number>();
  for (const r of rounds) {
    for (const e of r.entries) {
      const curr = scoreMap.get(e.playerId) ?? 0;
      const next = curr + e.totalDelta;
      scoreMap.set(
        e.playerId,
        preventNegativeScore && next < 0 ? curr : next,
      );
    }
  }

  const updatedPlayers = players.map((p) => ({
    ...p,
    currentScore: scoreMap.get(p.id) ?? 0,
  }));

  const topScore =
    updatedPlayers.length > 0
      ? Math.max(...updatedPlayers.map((p) => p.currentScore))
      : 0;
  const reachedTarget =
    rounds.length > 0 && targetScore !== null && topScore >= targetScore;

  return {
    players: updatedPlayers,
    rounds,
    isFinished: reachedTarget,
    winnerId: reachedTarget ? findWinnerId(updatedPlayers, winCondition) : null,
  };
}

export const useGameStore = create<GameState>((set, get) => ({
  selectedGame: null,
  showSettings: false,
  showHistory: false,
  viewingHistory: false,
  toastMessage: null,
  savedSetup: null,
  savedSetups: [],
  customGames: [],
  savedInProgressGames: [],
  gameHistory: [],
  sessionId: null,
  activeGameType: 'tien_len',
  winCondition: 'highest_score',
  highlightMode: 'highest_green_lowest_red',
  playerCount: 4,
  rankPoints: { 1: 2, 2: 1, 3: -1, 4: -2 },
  penaltyRules: DEFAULT_PENALTY_RULES,
  targetScore: null,
  preventNegativeScore: false,
  showRoundDelta: false,
  isFinished: false,
  reviewingBoard: false,
  winnerId: null,
  players: [],
  rounds: [],

  selectGame: (game) => set({ selectedGame: game, showSettings: false }),

  openSettings: () => set({ showSettings: true, showHistory: false }),

  closeSettings: () => set({ showSettings: false }),

  openHistory: () => set({ showHistory: true, showSettings: false }),

  closeHistory: () => set({ showHistory: false }),

  showToast: (message) => set({ toastMessage: message }),

  clearToast: () => set({ toastMessage: null }),

  goHome: () =>
    set({
      selectedGame: null,
      showSettings: false,
      showHistory: false,
      viewingHistory: false,
      sessionId: null,
      isFinished: false,
      reviewingBoard: false,
      winnerId: null,
      players: [],
      rounds: [],
    }),

  loadSavedSetup: async () => {
    try {
      const [rawList, rawSingle, rawInProgress, rawHistory, rawCustomGames] =
        await Promise.all([
          AsyncStorage.getItem(SAVED_SETUPS_STORAGE_KEY),
          AsyncStorage.getItem(SETUP_STORAGE_KEY),
          AsyncStorage.getItem(IN_PROGRESS_GAMES_KEY),
          AsyncStorage.getItem(GAME_HISTORY_KEY),
          AsyncStorage.getItem(CUSTOM_GAMES_KEY),
        ]);

      let savedSetups: SavedTableSetup[] = [];
      let savedSetup: SavedSetupPreferences | null = null;

      if (rawList) {
        const parsedList = JSON.parse(rawList) as SavedTableSetup[];
        if (Array.isArray(parsedList)) {
          savedSetups = parsedList;
          savedSetup = parsedList[0] ?? null;
        }
      } else if (rawSingle) {
        const parsed = JSON.parse(rawSingle) as SavedSetupPreferences;
        const migrated: SavedTableSetup = {
          ...parsed,
          id: 'setup-default',
          name: `Bàn ${parsed.playerCount} người`,
          updatedAt: new Date().toISOString(),
        };
        savedSetups = [migrated];
        savedSetup = parsed;
        await AsyncStorage.setItem(
          SAVED_SETUPS_STORAGE_KEY,
          JSON.stringify(savedSetups),
        );
      }

      const savedInProgressGames = rawInProgress
        ? ((JSON.parse(rawInProgress) as SavedGameSession[]) ?? [])
        : [];
      const gameHistory = rawHistory
        ? ((JSON.parse(rawHistory) as SavedGameSession[]) ?? [])
        : [];
      const customGames = rawCustomGames
        ? ((JSON.parse(rawCustomGames) as CustomGameDefinition[]) ?? [])
        : [];

      set({
        savedSetups,
        savedSetup,
        savedInProgressGames: Array.isArray(savedInProgressGames)
          ? savedInProgressGames
          : [],
        gameHistory: Array.isArray(gameHistory) ? gameHistory : [],
        customGames: Array.isArray(customGames) ? customGames : [],
      });
    } catch {
      // Ignore storage read errors
    }
  },

  saveSetupPreferences: async (prefs) => {
    const current = get().savedSetups;
    const updatedList: SavedTableSetup[] =
      current.length > 0
        ? [
            {
              ...current[0],
              ...prefs,
              updatedAt: new Date().toISOString(),
            },
            ...current.slice(1),
          ]
        : [
            {
              ...prefs,
              id: `setup-${Date.now()}`,
              name: `Bàn ${prefs.playerCount} người`,
              updatedAt: new Date().toISOString(),
            },
          ];
    set({ savedSetup: prefs, savedSetups: updatedList });
    try {
      await AsyncStorage.setItem(SETUP_STORAGE_KEY, JSON.stringify(prefs));
      await AsyncStorage.setItem(
        SAVED_SETUPS_STORAGE_KEY,
        JSON.stringify(updatedList),
      );
    } catch {
      // Ignore storage write errors
    }
  },

  saveTableSetup: async (setup) => {
    const now = new Date().toISOString();
    const existing = get().savedSetups;
    const targetId = setup.id;
    let savedItem: SavedTableSetup;
    let nextList: SavedTableSetup[];

    if (targetId && existing.some((item) => item.id === targetId)) {
      savedItem = {
        ...setup,
        id: targetId,
        updatedAt: now,
      };
      nextList = existing.map((item) =>
        item.id === targetId ? savedItem : item,
      );
    } else {
      savedItem = {
        ...setup,
        id: `setup-${Date.now()}`,
        updatedAt: now,
      };
      nextList = [savedItem, ...existing];
    }

    set({
      savedSetups: nextList,
      savedSetup: nextList[0] ?? null,
    });
    try {
      await AsyncStorage.setItem(
        SAVED_SETUPS_STORAGE_KEY,
        JSON.stringify(nextList),
      );
      if (nextList[0]) {
        await AsyncStorage.setItem(
          SETUP_STORAGE_KEY,
          JSON.stringify(nextList[0]),
        );
      }
    } catch {
      // Ignore storage write errors
    }
    return savedItem;
  },

  deleteTableSetup: async (id) => {
    const nextList = get().savedSetups.filter((item) => item.id !== id);
    set({
      savedSetups: nextList,
      savedSetup: nextList[0] ?? null,
    });
    try {
      await AsyncStorage.setItem(
        SAVED_SETUPS_STORAGE_KEY,
        JSON.stringify(nextList),
      );
      if (nextList[0]) {
        await AsyncStorage.setItem(
          SETUP_STORAGE_KEY,
          JSON.stringify(nextList[0]),
        );
      } else {
        await AsyncStorage.removeItem(SETUP_STORAGE_KEY);
      }
    } catch {
      // Ignore storage write errors
    }
  },

  addCustomGame: async (game) => {
    const newGame: CustomGameDefinition = {
      ...game,
      id: `game-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    const nextList = [...get().customGames, newGame];
    set({ customGames: nextList });
    try {
      await AsyncStorage.setItem(CUSTOM_GAMES_KEY, JSON.stringify(nextList));
    } catch {
      // Ignore storage write errors
    }
    return newGame;
  },

  deleteCustomGame: async (id) => {
    const s = get();
    const nextGames = s.customGames.filter((g) => g.id !== id);
    const nextSetups = s.savedSetups.filter((st) => st.gameType !== id);
    const nextInProgress = s.savedInProgressGames.filter(
      (g) => g.gameType !== id,
    );
    set({
      customGames: nextGames,
      savedSetups: nextSetups,
      savedSetup: nextSetups[0] ?? null,
      savedInProgressGames: nextInProgress,
    });
    try {
      await Promise.all([
        AsyncStorage.setItem(CUSTOM_GAMES_KEY, JSON.stringify(nextGames)),
        AsyncStorage.setItem(
          SAVED_SETUPS_STORAGE_KEY,
          JSON.stringify(nextSetups),
        ),
        AsyncStorage.setItem(
          IN_PROGRESS_GAMES_KEY,
          JSON.stringify(nextInProgress),
        ),
      ]);
    } catch {
      // Ignore storage write errors
    }
  },

  startGame: (
    playerCount,
    playerNames,
    rankPoints,
    targetScore,
    penaltyRules,
    preventNegativeScore = false,
    showRoundDelta = false,
    gameType,
    winCondition,
    highlightMode,
  ) => {
    const resolvedType = gameType ?? get().selectedGame ?? 'tien_len';
    const customDef = get().customGames.find((g) => g.id === resolvedType);
    const resolvedWin =
      winCondition ?? customDef?.winCondition ?? 'highest_score';
    const resolvedHighlight =
      highlightMode ?? customDef?.highlightMode ?? 'highest_green_lowest_red';

    const players: Player[] = playerNames.map((name, idx) => ({
      id: `p-${idx + 1}`,
      displayName: name.trim() || `Người chơi ${idx + 1}`,
      seatOrder: idx,
      currentScore: 0,
    }));

    set({
      sessionId: `local-${Date.now()}`,
      activeGameType: resolvedType,
      winCondition: resolvedWin,
      highlightMode: resolvedHighlight,
      playerCount,
      rankPoints,
      penaltyRules,
      targetScore,
      preventNegativeScore,
      showRoundDelta,
      isFinished: false,
      reviewingBoard: false,
      winnerId: null,
      players,
      rounds: [],
    });
  },

  recordRound: (rankedPlayerIds, events = []) => {
    const {
      sessionId,
      players,
      rounds,
      rankPoints,
      targetScore,
      preventNegativeScore,
      winCondition,
      savedInProgressGames,
      isFinished,
      viewingHistory,
    } = get();
    if (isFinished || viewingHistory) return;

    const nextNumber = rounds.length + 1;
    const entries = buildRoundEntries(
      rankedPlayerIds,
      players,
      rankPoints,
      events,
    );

    const newRound: Round = {
      id: `r-${nextNumber}-${Date.now()}`,
      roundNumber: nextNumber,
      entries,
      events,
      createdAt: new Date().toISOString(),
    };

    const nextState = recalculateBoardState(
      players,
      [...rounds, newRound],
      targetScore,
      preventNegativeScore,
      winCondition,
    );
    if (nextState.isFinished && sessionId) {
      const nextInProgress = savedInProgressGames.filter(
        (g) => g.id !== sessionId,
      );
      set({ ...nextState, savedInProgressGames: nextInProgress });
      AsyncStorage.setItem(
        IN_PROGRESS_GAMES_KEY,
        JSON.stringify(nextInProgress),
      ).catch(() => {});
      return;
    }
    set(nextState);
  },

  recordDirectRound: (pointsByPlayer, events = []) => {
    const {
      sessionId,
      players,
      rounds,
      targetScore,
      preventNegativeScore,
      winCondition,
      highlightMode,
      savedInProgressGames,
      isFinished,
      viewingHistory,
    } = get();
    if (isFinished || viewingHistory) return;

    const nextNumber = rounds.length + 1;
    const entries = buildDirectRoundEntries(
      players,
      pointsByPlayer,
      events,
      highlightMode,
    );
    const newRound: Round = {
      id: `r-${nextNumber}-${Date.now()}`,
      roundNumber: nextNumber,
      entries,
      events,
      directPointsByPlayer: { ...pointsByPlayer },
      createdAt: new Date().toISOString(),
    };

    const nextState = recalculateBoardState(
      players,
      [...rounds, newRound],
      targetScore,
      preventNegativeScore,
      winCondition,
    );
    if (nextState.isFinished && sessionId) {
      const nextInProgress = savedInProgressGames.filter(
        (g) => g.id !== sessionId,
      );
      set({ ...nextState, savedInProgressGames: nextInProgress });
      AsyncStorage.setItem(
        IN_PROGRESS_GAMES_KEY,
        JSON.stringify(nextInProgress),
      ).catch(() => {});
      return;
    }
    set(nextState);
  },

  updateRound: (roundId, rankedPlayerIds, events = []) => {
    const {
      sessionId,
      players,
      rounds,
      rankPoints,
      targetScore,
      preventNegativeScore,
      winCondition,
      savedInProgressGames,
      viewingHistory,
    } = get();
    if (viewingHistory) return;
    const updatedRounds = rounds.map((r) => {
      if (r.id !== roundId) return r;
      return {
        ...r,
        entries: buildRoundEntries(rankedPlayerIds, players, rankPoints, events),
        events,
      };
    });

    const nextState = recalculateBoardState(
      players,
      updatedRounds,
      targetScore,
      preventNegativeScore,
      winCondition,
    );
    if (nextState.isFinished && sessionId) {
      const nextInProgress = savedInProgressGames.filter(
        (g) => g.id !== sessionId,
      );
      set({ ...nextState, savedInProgressGames: nextInProgress });
      AsyncStorage.setItem(
        IN_PROGRESS_GAMES_KEY,
        JSON.stringify(nextInProgress),
      ).catch(() => {});
      return;
    }
    set(nextState);
  },

  updateDirectRound: (roundId, pointsByPlayer, events = []) => {
    const {
      sessionId,
      players,
      rounds,
      targetScore,
      preventNegativeScore,
      winCondition,
      highlightMode,
      savedInProgressGames,
      viewingHistory,
    } = get();
    if (viewingHistory) return;
    const updatedRounds = rounds.map((r) => {
      if (r.id !== roundId) return r;
      return {
        ...r,
        entries: buildDirectRoundEntries(
          players,
          pointsByPlayer,
          events,
          highlightMode,
        ),
        events,
        directPointsByPlayer: { ...pointsByPlayer },
      };
    });

    const nextState = recalculateBoardState(
      players,
      updatedRounds,
      targetScore,
      preventNegativeScore,
      winCondition,
    );
    if (nextState.isFinished && sessionId) {
      const nextInProgress = savedInProgressGames.filter(
        (g) => g.id !== sessionId,
      );
      set({ ...nextState, savedInProgressGames: nextInProgress });
      AsyncStorage.setItem(
        IN_PROGRESS_GAMES_KEY,
        JSON.stringify(nextInProgress),
      ).catch(() => {});
      return;
    }
    set(nextState);
  },

  deleteRound: (roundId) => {
    const {
      players,
      rounds,
      targetScore,
      preventNegativeScore,
      winCondition,
      viewingHistory,
    } = get();
    if (viewingHistory) return;
    const filtered = rounds
      .filter((r) => r.id !== roundId)
      .map((r, idx) => ({ ...r, roundNumber: idx + 1 }));

    set(
      recalculateBoardState(
        players,
        filtered,
        targetScore,
        preventNegativeScore,
        winCondition,
      ),
    );
  },

  undoLastRound: () => {
    const {
      players,
      rounds,
      targetScore,
      preventNegativeScore,
      winCondition,
      viewingHistory,
    } = get();
    if (viewingHistory || rounds.length === 0) return;

    const restRounds = rounds.slice(0, -1);
    set(
      recalculateBoardState(
        players,
        restRounds,
        targetScore,
        preventNegativeScore,
        winCondition,
      ),
    );
  },

  finishGame: () => {
    const { sessionId, players, winCondition, savedInProgressGames } = get();
    const nextInProgress = sessionId
      ? savedInProgressGames.filter((g) => g.id !== sessionId)
      : savedInProgressGames;
    set({
      isFinished: true,
      reviewingBoard: false,
      winnerId: findWinnerId(players, winCondition),
      savedInProgressGames: nextInProgress,
    });
    if (sessionId) {
      AsyncStorage.setItem(
        IN_PROGRESS_GAMES_KEY,
        JSON.stringify(nextInProgress),
      ).catch(() => {});
    }
  },

  openBoardReview: () => set({ reviewingBoard: true }),

  closeBoardReview: () => set({ reviewingBoard: false }),

  continuePlaying: () => {
    set({
      isFinished: false,
      reviewingBoard: false,
      winnerId: null,
      targetScore: null,
    });
  },

  resetGame: () => {
    set({
      sessionId: null,
      isFinished: false,
      reviewingBoard: false,
      viewingHistory: false,
      winnerId: null,
      players: [],
      rounds: [],
    });
  },

  saveAndExitGame: async () => {
    const s = get();
    if (!s.sessionId) return;
    const snapshot: SavedGameSession = {
      id: s.sessionId,
      name: `Bàn ${s.playerCount} người • ${s.players.map((p) => p.displayName).join(', ')}`,
      gameType: s.activeGameType,
      winCondition: s.winCondition,
      highlightMode: s.highlightMode,
      playerCount: s.playerCount,
      rankPoints: s.rankPoints,
      penaltyRules: s.penaltyRules,
      targetScore: s.targetScore,
      preventNegativeScore: s.preventNegativeScore,
      showRoundDelta: s.showRoundDelta,
      players: s.players,
      rounds: s.rounds,
      isFinished: false,
      winnerId: null,
      savedAt: new Date().toISOString(),
    };
    const nextList = [
      snapshot,
      ...s.savedInProgressGames.filter((g) => g.id !== snapshot.id),
    ];
    set({
      savedInProgressGames: nextList,
      selectedGame: null,
      showHistory: false,
      viewingHistory: false,
      sessionId: null,
      isFinished: false,
      reviewingBoard: false,
      winnerId: null,
      players: [],
      rounds: [],
    });
    try {
      await AsyncStorage.setItem(
        IN_PROGRESS_GAMES_KEY,
        JSON.stringify(nextList),
      );
    } catch {
      // Ignore storage write errors
    }
  },

  resumeSavedGame: (id) => {
    const found = get().savedInProgressGames.find((g) => g.id === id);
    if (!found) return;
    const gType = found.gameType ?? 'tien_len';
    set({
      selectedGame: gType,
      activeGameType: gType,
      winCondition: found.winCondition ?? 'highest_score',
      highlightMode: found.highlightMode ?? 'highest_green_lowest_red',
      showSettings: false,
      showHistory: false,
      viewingHistory: false,
      sessionId: found.id,
      playerCount: found.playerCount,
      rankPoints: found.rankPoints,
      penaltyRules: found.penaltyRules,
      targetScore: found.targetScore,
      preventNegativeScore: found.preventNegativeScore,
      showRoundDelta: found.showRoundDelta,
      players: found.players,
      rounds: found.rounds,
      isFinished: false,
      reviewingBoard: false,
      winnerId: null,
    });
  },

  deleteSavedGame: async (id) => {
    const nextList = get().savedInProgressGames.filter((g) => g.id !== id);
    set({ savedInProgressGames: nextList });
    try {
      await AsyncStorage.setItem(
        IN_PROGRESS_GAMES_KEY,
        JSON.stringify(nextList),
      );
    } catch {
      // Ignore storage write errors
    }
  },

  saveCurrentGameToHistory: async () => {
    const s = get();
    if (!s.sessionId) return;
    const snapshot: SavedGameSession = {
      id: s.sessionId,
      name: `Bàn ${s.playerCount} người • ${s.players.map((p) => p.displayName).join(', ')}`,
      gameType: s.activeGameType,
      winCondition: s.winCondition,
      highlightMode: s.highlightMode,
      playerCount: s.playerCount,
      rankPoints: s.rankPoints,
      penaltyRules: s.penaltyRules,
      targetScore: s.targetScore,
      preventNegativeScore: s.preventNegativeScore,
      showRoundDelta: s.showRoundDelta,
      players: s.players,
      rounds: s.rounds,
      isFinished: true,
      winnerId: s.winnerId ?? findWinnerId(s.players, s.winCondition),
      savedAt: new Date().toISOString(),
    };
    const nextHistory = [
      snapshot,
      ...s.gameHistory.filter((g) => g.id !== snapshot.id),
    ];
    const nextInProgress = s.savedInProgressGames.filter(
      (g) => g.id !== snapshot.id,
    );
    set({
      gameHistory: nextHistory,
      savedInProgressGames: nextInProgress,
    });
    try {
      await Promise.all([
        AsyncStorage.setItem(GAME_HISTORY_KEY, JSON.stringify(nextHistory)),
        AsyncStorage.setItem(
          IN_PROGRESS_GAMES_KEY,
          JSON.stringify(nextInProgress),
        ),
      ]);
    } catch {
      // Ignore storage write errors
    }
  },

  openHistoryGame: (id) => {
    const found = get().gameHistory.find((g) => g.id === id);
    if (!found) return;
    const gType = found.gameType ?? 'tien_len';
    set({
      selectedGame: gType,
      activeGameType: gType,
      winCondition: found.winCondition ?? 'highest_score',
      highlightMode: found.highlightMode ?? 'highest_green_lowest_red',
      showSettings: false,
      showHistory: false,
      viewingHistory: true,
      sessionId: found.id,
      playerCount: found.playerCount,
      rankPoints: found.rankPoints,
      penaltyRules: found.penaltyRules,
      targetScore: found.targetScore,
      preventNegativeScore: found.preventNegativeScore,
      showRoundDelta: found.showRoundDelta,
      players: found.players,
      rounds: found.rounds,
      isFinished: true,
      reviewingBoard: false,
      winnerId: found.winnerId,
    });
  },

  exitHistoryGameView: () => {
    set({
      selectedGame: null,
      showHistory: true,
      viewingHistory: false,
      sessionId: null,
      isFinished: false,
      reviewingBoard: false,
      winnerId: null,
      players: [],
      rounds: [],
    });
  },

  deleteHistoryGame: async (id) => {
    const nextHistory = get().gameHistory.filter((g) => g.id !== id);
    set({ gameHistory: nextHistory });
    try {
      await AsyncStorage.setItem(GAME_HISTORY_KEY, JSON.stringify(nextHistory));
    } catch {
      // Ignore storage write errors
    }
  },
}));
