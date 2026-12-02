import { persistInProgressGames } from '../../services/gameStorage';
import { DEFAULT_PENALTY_RULES, Player, Round } from '../../types/game';
import {
  buildDirectRoundEntries,
  buildRoundEntries,
  findWinnerId,
  recalculateBoardState,
} from '../../utils/scoreEngine';
import { GameSliceCreator, GameplaySlice, GameState } from '../storeTypes';

function applyRoundsUpdate(
  state: GameState,
  nextRounds: Round[],
  set: (partial: Partial<GameState>) => void,
) {
  const nextBoard = recalculateBoardState(
    state.players,
    nextRounds,
    state.targetScore,
    state.preventNegativeScore,
    state.winCondition,
  );
  if (nextBoard.isFinished && state.sessionId) {
    const nextInProgress = state.savedInProgressGames.filter(
      (g) => g.id !== state.sessionId,
    );
    set({ ...nextBoard, savedInProgressGames: nextInProgress });
    void persistInProgressGames(nextInProgress);
    return;
  }
  set(nextBoard);
}

export const createGameplaySlice: GameSliceCreator<GameplaySlice> = (
  set,
  get,
) => ({
  showSettings: false,
  showHistory: false,
  toastMessage: null,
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
    const s = get();
    if (s.isFinished || s.viewingHistory) return;

    const nextNumber = s.rounds.length + 1;
    const newRound: Round = {
      id: `r-${nextNumber}-${Date.now()}`,
      roundNumber: nextNumber,
      entries: buildRoundEntries(
        rankedPlayerIds,
        s.players,
        s.rankPoints,
        events,
      ),
      events,
      createdAt: new Date().toISOString(),
    };
    applyRoundsUpdate(s, [...s.rounds, newRound], set);
  },

  recordDirectRound: (pointsByPlayer, events = []) => {
    const s = get();
    if (s.isFinished || s.viewingHistory) return;

    const nextNumber = s.rounds.length + 1;
    const newRound: Round = {
      id: `r-${nextNumber}-${Date.now()}`,
      roundNumber: nextNumber,
      entries: buildDirectRoundEntries(
        s.players,
        pointsByPlayer,
        events,
        s.highlightMode,
      ),
      events,
      directPointsByPlayer: { ...pointsByPlayer },
      createdAt: new Date().toISOString(),
    };
    applyRoundsUpdate(s, [...s.rounds, newRound], set);
  },

  updateRound: (roundId, rankedPlayerIds, events = []) => {
    const s = get();
    if (s.viewingHistory) return;
    const updatedRounds = s.rounds.map((r) =>
      r.id === roundId
        ? {
            ...r,
            entries: buildRoundEntries(
              rankedPlayerIds,
              s.players,
              s.rankPoints,
              events,
            ),
            events,
          }
        : r,
    );
    applyRoundsUpdate(s, updatedRounds, set);
  },

  updateDirectRound: (roundId, pointsByPlayer, events = []) => {
    const s = get();
    if (s.viewingHistory) return;
    const updatedRounds = s.rounds.map((r) =>
      r.id === roundId
        ? {
            ...r,
            entries: buildDirectRoundEntries(
              s.players,
              pointsByPlayer,
              events,
              s.highlightMode,
            ),
            events,
            directPointsByPlayer: { ...pointsByPlayer },
          }
        : r,
    );
    applyRoundsUpdate(s, updatedRounds, set);
  },

  deleteRound: (roundId) => {
    const s = get();
    if (s.viewingHistory) return;
    const filtered = s.rounds
      .filter((r) => r.id !== roundId)
      .map((r, idx) => ({ ...r, roundNumber: idx + 1 }));

    set(
      recalculateBoardState(
        s.players,
        filtered,
        s.targetScore,
        s.preventNegativeScore,
        s.winCondition,
      ),
    );
  },

  undoLastRound: () => {
    const s = get();
    if (s.viewingHistory || s.rounds.length === 0) return;
    set(
      recalculateBoardState(
        s.players,
        s.rounds.slice(0, -1),
        s.targetScore,
        s.preventNegativeScore,
        s.winCondition,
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
      void persistInProgressGames(nextInProgress);
    }
  },

  openBoardReview: () => set({ reviewingBoard: true }),
  closeBoardReview: () => set({ reviewingBoard: false }),

  continuePlaying: () =>
    set({
      isFinished: false,
      reviewingBoard: false,
      winnerId: null,
      targetScore: null,
    }),

  resetGame: () =>
    set({
      sessionId: null,
      isFinished: false,
      reviewingBoard: false,
      viewingHistory: false,
      winnerId: null,
      players: [],
      rounds: [],
    }),
});
