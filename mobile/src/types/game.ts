export type GameType = 'tien_len';

export type PlayerCount = 2 | 3 | 4;

export type RankPointsConfig = Record<number, number>;

export type PenaltyMode =
  | 'transfer'
  | 'solo'
  | 'rotten'
  | 'toi_trang'
  | 'toi_trang_all_lose';

export type TargetOption = 'unlimited' | '50' | '100' | 'custom';

export interface PenaltyRule {
  id: string;
  label: string;
  /** For 'transfer': positive amount transferred from loser to winner. For 'solo': signed delta applied to target player (e.g. -2 or +4). */
  points: number;
  mode: PenaltyMode;
  enabled: boolean;
  isCustom?: boolean;
}

export interface SavedSetupPreferences {
  playerCount: PlayerCount;
  playerNames: string[];
  rankPoints: RankPointsConfig;
  targetOption: TargetOption;
  customTarget: string;
  penaltyRules: PenaltyRule[];
  preventNegativeScore?: boolean;
  showRoundDelta?: boolean;
}

export interface SavedTableSetup extends SavedSetupPreferences {
  id: string;
  name: string;
  updatedAt: string;
}

export interface SavedGameSession {
  id: string;
  name: string;
  playerCount: PlayerCount;
  rankPoints: RankPointsConfig;
  penaltyRules: PenaltyRule[];
  targetScore: number | null;
  preventNegativeScore: boolean;
  showRoundDelta: boolean;
  players: Player[];
  rounds: Round[];
  isFinished: boolean;
  winnerId: string | null;
  savedAt: string;
}

export interface RoundEvent {
  id: string;
  ruleId: string;
  label: string;
  mode: PenaltyMode;
  points: number;
  fromPlayerId?: string;
  toPlayerId?: string;
}

export interface Player {
  id: string;
  displayName: string;
  seatOrder: number;
  currentScore: number;
}

export interface RoundEntry {
  playerId: string;
  rank: number;
  rankPoints: number;
  bonusPoints: number;
  totalDelta: number;
}

export interface Round {
  id: string;
  roundNumber: number;
  entries: RoundEntry[];
  events: RoundEvent[];
  createdAt: string;
}

export const DEFAULT_RANK_POINTS: Record<PlayerCount, RankPointsConfig> = {
  2: { 1: 1, 2: -1 },
  3: { 1: 2, 2: 0, 3: -2 },
  4: { 1: 2, 2: 1, 3: -1, 4: -2 },
};

export const DEFAULT_PENALTY_RULES: PenaltyRule[] = [
  { id: 'chop-black-2', label: 'Chặt heo đen', points: 2, mode: 'transfer', enabled: true },
  { id: 'chop-red-2', label: 'Chặt heo đỏ', points: 4, mode: 'transfer', enabled: true },
  { id: 'rotten-black-2', label: 'Thối heo đen', points: 3, mode: 'rotten', enabled: true },
  { id: 'rotten-red-2', label: 'Thối heo đỏ', points: 3, mode: 'rotten', enabled: true },
  { id: 'cong', label: 'Cóng', points: -4, mode: 'solo', enabled: false },
  { id: 'toi-trang', label: 'Tới trắng', points: 3, mode: 'toi_trang', enabled: true },
];

export const RANK_LABELS: Record<number, string> = {
  1: 'Nhất',
  2: 'Nhì',
  3: 'Ba',
  4: 'Bét',
};
