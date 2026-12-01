import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import {
  DEFAULT_PENALTY_RULES,
  GameType,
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
} from '../types/game';

const SETUP_STORAGE_KEY = 'tienlen_default_setup_v1';
const SAVED_SETUPS_STORAGE_KEY = 'tienlen_saved_setups_v1';
const IN_PROGRESS_GAMES_KEY = 'tienlen_in_progress_games_v1';
const GAME_HISTORY_KEY = 'tienlen_game_history_v1';

interface GameState {
  selectedGame: GameType | null;
  showSettings: boolean;
  showHistory: boolean;
  viewingHistory: boolean;
  savedSetup: SavedSetupPreferences | null;
  savedSetups: SavedTableSetup[];
  savedInProgressGames: SavedGameSession[];
  gameHistory: SavedGameSession[];
  sessionId: string | null;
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
  goHome: () => void;
  loadSavedSetup: () => Promise<void>;
  saveSetupPreferences: (prefs: SavedSetupPreferences) => Promise<void>;
  saveTableSetup: (
    setup: Omit<SavedTableSetup, 'id' | 'updatedAt'> & { id?: string },
  ) => Promise<SavedTableSetup>;
  deleteTableSetup: (id: string) => Promise<void>;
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
  ) => void;
  recordRound: (rankedPlayerIds: string[], events?: RoundEvent[]) => void;
  updateRound: (
    roundId: string,
    rankedPlayerIds: string[],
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

function findTopPlayerId(players: Player[]): string | null {
  if (players.length === 0) return null;
  return players.reduce((best, cur) =>
    cur.currentScore > best.currentScore ? cur : best,
  ).id;
}

function buildRoundEntries(
  rankedPlayerIds: string[],
  players: Player[],
  rankPoints: RankPointsConfig,
  events: RoundEvent[],
): RoundEntry[] {
  const bonusMap = new Map<string, number>();
  const preLastPlayerId =
    rankedPlayerIds.length >= 2
      ? rankedPlayerIds[rankedPlayerIds.length - 2]
      : rankedPlayerIds[0];

  const hasAllLoseToiTrang = events.some(
    (ev) => ev.mode === 'toi_trang_all_lose',
  );
  const allLoseWinnerId = events.find(
    (ev) => ev.mode === 'toi_trang_all_lose',
  )?.toPlayerId;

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

function recalculateBoardState(
  players: Player[],
  rounds: Round[],
  targetScore: number | null,
  preventNegativeScore: boolean,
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
    winnerId: reachedTarget ? findTopPlayerId(updatedPlayers) : null,
  };
}

export const useGameStore = create<GameState>((set, get) => ({
  selectedGame: null,
  showSettings: false,
  showHistory: false,
  viewingHistory: false,
  savedSetup: null,
  savedSetups: [],
  savedInProgressGames: [],
  gameHistory: [],
  sessionId: null,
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
      const [rawList, rawSingle, rawInProgress, rawHistory] = await Promise.all([
        AsyncStorage.getItem(SAVED_SETUPS_STORAGE_KEY),
        AsyncStorage.getItem(SETUP_STORAGE_KEY),
        AsyncStorage.getItem(IN_PROGRESS_GAMES_KEY),
        AsyncStorage.getItem(GAME_HISTORY_KEY),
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

      set({
        savedSetups,
        savedSetup,
        savedInProgressGames: Array.isArray(savedInProgressGames)
          ? savedInProgressGames
          : [],
        gameHistory: Array.isArray(gameHistory) ? gameHistory : [],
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

  startGame: (
    playerCount,
    playerNames,
    rankPoints,
    targetScore,
    penaltyRules,
    preventNegativeScore = false,
    showRoundDelta = false,
  ) => {
    const players: Player[] = playerNames.map((name, idx) => ({
      id: `p-${idx + 1}`,
      displayName: name.trim() || `Người chơi ${idx + 1}`,
      seatOrder: idx,
      currentScore: 0,
    }));

    set({
      sessionId: `local-${Date.now()}`,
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
      players,
      rounds,
      rankPoints,
      targetScore,
      preventNegativeScore,
      isFinished,
    } = get();
    if (isFinished) return;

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

    set(
      recalculateBoardState(
        players,
        [...rounds, newRound],
        targetScore,
        preventNegativeScore,
      ),
    );
  },

  updateRound: (roundId, rankedPlayerIds, events = []) => {
    const { players, rounds, rankPoints, targetScore, preventNegativeScore } =
      get();
    const updatedRounds = rounds.map((r) => {
      if (r.id !== roundId) return r;
      return {
        ...r,
        entries: buildRoundEntries(rankedPlayerIds, players, rankPoints, events),
        events,
      };
    });

    set(
      recalculateBoardState(
        players,
        updatedRounds,
        targetScore,
        preventNegativeScore,
      ),
    );
  },

  deleteRound: (roundId) => {
    const { players, rounds, targetScore, preventNegativeScore } = get();
    const filtered = rounds
      .filter((r) => r.id !== roundId)
      .map((r, idx) => ({ ...r, roundNumber: idx + 1 }));

    set(
      recalculateBoardState(
        players,
        filtered,
        targetScore,
        preventNegativeScore,
      ),
    );
  },

  undoLastRound: () => {
    const { players, rounds, targetScore, preventNegativeScore } = get();
    if (rounds.length === 0) return;

    const restRounds = rounds.slice(0, -1);
    set(
      recalculateBoardState(
        players,
        restRounds,
        targetScore,
        preventNegativeScore,
      ),
    );
  },

  finishGame: () => {
    const { players } = get();
    set({
      isFinished: true,
      reviewingBoard: false,
      winnerId: findTopPlayerId(players),
    });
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
    set({
      selectedGame: 'tien_len',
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
      playerCount: s.playerCount,
      rankPoints: s.rankPoints,
      penaltyRules: s.penaltyRules,
      targetScore: s.targetScore,
      preventNegativeScore: s.preventNegativeScore,
      showRoundDelta: s.showRoundDelta,
      players: s.players,
      rounds: s.rounds,
      isFinished: true,
      winnerId: s.winnerId ?? findTopPlayerId(s.players),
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
    set({
      selectedGame: 'tien_len',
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
