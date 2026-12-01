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
  SavedSetupPreferences,
} from '../types/game';

const SETUP_STORAGE_KEY = 'tienlen_default_setup_v1';

interface GameState {
  selectedGame: GameType | null;
  showSettings: boolean;
  savedSetup: SavedSetupPreferences | null;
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
  goHome: () => void;
  loadSavedSetup: () => Promise<void>;
  saveSetupPreferences: (prefs: SavedSetupPreferences) => Promise<void>;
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
      const next = (scoreMap.get(e.playerId) ?? 0) + e.totalDelta;
      scoreMap.set(e.playerId, preventNegativeScore ? Math.max(0, next) : next);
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
  savedSetup: null,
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

  openSettings: () => set({ showSettings: true }),

  closeSettings: () => set({ showSettings: false }),

  goHome: () =>
    set({
      selectedGame: null,
      showSettings: false,
      sessionId: null,
      isFinished: false,
      winnerId: null,
      players: [],
      rounds: [],
    }),

  loadSavedSetup: async () => {
    try {
      const raw = await AsyncStorage.getItem(SETUP_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SavedSetupPreferences;
        set({ savedSetup: parsed });
      }
    } catch {
      // Ignore storage read errors
    }
  },

  saveSetupPreferences: async (prefs) => {
    set({ savedSetup: prefs });
    try {
      await AsyncStorage.setItem(SETUP_STORAGE_KEY, JSON.stringify(prefs));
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
      winnerId: null,
      players: [],
      rounds: [],
    });
  },
}));
