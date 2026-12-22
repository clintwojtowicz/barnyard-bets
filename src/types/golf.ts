export type TeeColor = 'black' | 'blue' | 'white' | 'red';

export interface TeeInfo {
  id: TeeColor;
  label: string;
  colorHex: string;
  textHex: string;
  rating: number;
  slope: number;
  totalYardage: number;
}

export interface CourseHole {
  number: number; // 1-18
  par: 3 | 4 | 5;
  handicap: number; // 1-18 stroke index
  yardages: Record<TeeColor, number>;
  note?: string;
}

export interface Course {
  id: string;
  name: string;
  shortName: string;
  location: string;
  address: string;
  parTotal: number;
  parOut: number;
  parIn: number;
  tees: Record<TeeColor, TeeInfo>;
  holes: CourseHole[];
}

export interface Player {
  id: string;
  name: string;
  handicap: number; // Course handicap (integer, 0-54)
  tee: TeeColor;
  color: string;
}

export type GameType =
  | 'banker'
  | 'match_play_individual'
  | 'match_play_2v2'
  | 'nine_point'
  | 'pig_and_wolf'
  | 'vegas';

export interface GameMetadata {
  type: GameType;
  name: string;
  shortName: string;
  tagline: string;
  minPlayers: number;
  maxPlayers: number;
  iconName: string;
  rulesConfigured: boolean;
  defaultBaseStake: number;
  stakeLabel: string;
}

export interface MatchTeams {
  teamA: string[]; // player IDs
  teamB: string[]; // player IDs
}

export interface GameConfig {
  id: string;
  type: GameType;
  enabled: boolean;
  baseStake: number; // dollar amount (base unit)
  participantIds: string[]; // defaults to all players
  useHandicaps: boolean;
  teams?: MatchTeams; // used for 2v2 Match Play
  /** Extensible per-game rules bag (populated once user provides exact rules) */
  settings: Record<string, unknown>;
}

/**
 * Per-hole event metadata keyed by holeNumber (1..18), then by gameConfig.id.
 * Will hold hole-specific decisions once game rules are finalized
 * (e.g., who is Banker/Wolf, doubles/presses, partner pick or Pig call, etc.).
 */
export type HoleEventsMap = Record<number, Record<string, Record<string, unknown>>>;

/**
 * Gross strokes keyed by playerId -> holeNumber (1..18) -> strokes or null.
 */
export type ScoresMap = Record<string, Record<number, number | null>>;

export interface RoundState {
  id: string;
  courseId: string;
  createdAt: string;
  updatedAt: string;
  dateLabel: string;
  players: Player[];
  games: GameConfig[];
  scores: ScoresMap;
  holeEvents: HoleEventsMap;
  startingHole?: number; // 1..18 (defaults to 1; commonly 1 or 10)
  currentHole: number; // 1..18
  status: 'in_progress' | 'completed';
  archived?: boolean; // When true, hidden from Home screen Recent Rounds
}

export interface GamePlayerRow {
  playerId: string;
  playerName: string;
  pointsOrStatus: string; // e.g., "2 UP", "18 pts", "Pending rules"
  netMoney: number;
}

export interface HoleGameResult {
  holeNumber: number;
  summary: string;
  moneyDeltaByPlayer: Record<string, number>;
}

export interface GameSubSectionItem {
  label: string; // e.g., "Front 9 ($5)", "Auto Press H4–9 ($5)"
  status: string; // e.g., "Clint 2 UP", "AS", "Team A 3&2"
  detail?: string;
}

export interface GameSubSection {
  id: string;
  heading: string; // e.g., "Clint vs Mike" or "Clint & Mike vs Dave & Sam"
  items: GameSubSectionItem[];
}

export interface GameStanding {
  gameId: string;
  gameType: GameType;
  title: string;
  subtitle: string;
  holesScored: number;
  statusHeadline: string;
  rulesConfigured: boolean;
  rows: GamePlayerRow[];
  subSections?: GameSubSection[];
  holeResults: HoleGameResult[];
  netMoneyByPlayer: Record<string, number>;
}

export interface SettlementTransfer {
  fromPlayerId: string;
  fromPlayerName: string;
  toPlayerId: string;
  toPlayerName: string;
  amount: number;
}

export interface RoundEvaluation {
  gameStandings: GameStanding[];
  totalNetByPlayer: Record<string, number>;
  settlements: SettlementTransfer[];
  holesCompletedCount: number;
}
