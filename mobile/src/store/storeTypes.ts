import { StateCreator } from 'zustand';
import {
  CustomGameDefinition,
  GameType,
  HighlightMode,
  PenaltyRule,
  Player,
  PlayerCount,
  RankPointsConfig,
  Round,
  RoundEvent,
  SavedGameSession,
  SavedSetupPreferences,
  SavedTableSetup,
  WinCondition,
} from '../types/game';

export interface SetupSlice {
  selectedGame: GameType | null;
  soundEnabled: boolean;
  savedSetup: SavedSetupPreferences | null;
  savedSetups: SavedTableSetup[];
  customGames: CustomGameDefinition[];
  selectGame: (game: GameType) => void;
  loadSavedSetup: () => Promise<void>;
  setSoundEnabled: (enabled: boolean) => Promise<void>;
  saveSetupPreferences: (prefs: SavedSetupPreferences) => Promise<void>;
  saveTableSetup: (
    setup: Omit<SavedTableSetup, 'id' | 'updatedAt'> & { id?: string },
  ) => Promise<SavedTableSetup>;
  deleteTableSetup: (id: string) => Promise<void>;
  addCustomGame: (
    game: Omit<CustomGameDefinition, 'id' | 'createdAt'>,
  ) => Promise<CustomGameDefinition>;
  deleteCustomGame: (id: string) => Promise<void>;
}

export interface GameplaySlice {
  showSettings: boolean;
  showHistory: boolean;
  toastMessage: string | null;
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
  openSettings: () => void;
  closeSettings: () => void;
  openHistory: () => void;
  closeHistory: () => void;
  showToast: (message: string) => void;
  clearToast: () => void;
  goHome: () => void;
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

export interface SessionSlice {
  viewingHistory: boolean;
  savedInProgressGames: SavedGameSession[];
  gameHistory: SavedGameSession[];
  sessionId: string | null;
  saveAndExitGame: () => Promise<void>;
  resumeSavedGame: (id: string) => void;
  deleteSavedGame: (id: string) => Promise<void>;
  saveCurrentGameToHistory: () => Promise<void>;
  openHistoryGame: (id: string) => void;
  exitHistoryGameView: () => void;
  deleteHistoryGame: (id: string) => Promise<void>;
}

export type GameState = SetupSlice & GameplaySlice & SessionSlice;

export type GameSliceCreator<T> = StateCreator<GameState, [], [], T>;
