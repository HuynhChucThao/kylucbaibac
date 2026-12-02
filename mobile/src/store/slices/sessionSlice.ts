import {
  persistGameHistory,
  persistInProgressGames,
} from '../../services/gameStorage';
import { SavedGameSession } from '../../types/game';
import { findWinnerId } from '../../utils/scoreEngine';
import { GameSliceCreator, GameState, SessionSlice } from '../storeTypes';

function buildSessionSnapshot(
  s: GameState,
  isFinished: boolean,
): SavedGameSession | null {
  if (!s.sessionId) return null;
  return {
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
    isFinished,
    winnerId: isFinished
      ? (s.winnerId ?? findWinnerId(s.players, s.winCondition))
      : null,
    savedAt: new Date().toISOString(),
  };
}

export const createSessionSlice: GameSliceCreator<SessionSlice> = (
  set,
  get,
) => ({
  viewingHistory: false,
  savedInProgressGames: [],
  gameHistory: [],
  sessionId: null,

  saveAndExitGame: async () => {
    const s = get();
    const snapshot = buildSessionSnapshot(s, false);
    if (!snapshot) return;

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
    await persistInProgressGames(nextList);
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
    await persistInProgressGames(nextList);
  },

  saveCurrentGameToHistory: async () => {
    const s = get();
    const snapshot = buildSessionSnapshot(s, true);
    if (!snapshot) return;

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
    await Promise.all([
      persistGameHistory(nextHistory),
      persistInProgressGames(nextInProgress),
    ]);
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

  exitHistoryGameView: () =>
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
    }),

  deleteHistoryGame: async (id) => {
    const nextHistory = get().gameHistory.filter((g) => g.id !== id);
    set({ gameHistory: nextHistory });
    await persistGameHistory(nextHistory);
  },
});
