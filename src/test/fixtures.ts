import {
  GameConfig,
  GameStanding,
  GameType,
  Player,
  RoundState,
  ScoresMap,
} from '../types/golf';

const COLORS = ['#1B4332', '#7C4A2D', '#2F5D6B', '#B07D1A', '#6B3A5E'];
const NAMES = ['Clint', 'Mike', 'Dave', 'Sam', 'Alex'];

export function makePlayers(count: number, handicaps: number[] = []): Player[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `p${i + 1}`,
    name: NAMES[i] ?? `Player ${i + 1}`,
    handicap: handicaps[i] ?? 0,
    tee: 'blue' as const,
    color: COLORS[i % COLORS.length],
  }));
}

export function makeGame(
  type: GameType,
  players: Player[],
  overrides: Partial<GameConfig> = {}
): GameConfig {
  return {
    id: `game_${type}`,
    type,
    enabled: true,
    baseStake: 2,
    participantIds: players.map((p) => p.id),
    useHandicaps: false,
    settings: {},
    ...overrides,
  };
}

/**
 * Builds scores from a compact map: { p1: { 1: 4, 2: 5 }, ... }.
 * Unlisted holes are null.
 */
export function makeScores(
  players: Player[],
  partial: Record<string, Record<number, number>> = {}
): ScoresMap {
  const scores: ScoresMap = {};
  for (const p of players) {
    scores[p.id] = {};
    for (let h = 1; h <= 18; h += 1) {
      scores[p.id][h] = partial[p.id]?.[h] ?? null;
    }
  }
  return scores;
}

export function makeRound(
  players: Player[],
  games: GameConfig[],
  opts: {
    scores?: Record<string, Record<number, number>>;
    holeEvents?: RoundState['holeEvents'];
    startingHole?: number;
  } = {}
): RoundState {
  const start = opts.startingHole ?? 1;
  return {
    id: 'round_test',
    courseId: 'raccoon-creek-littleton',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    dateLabel: 'Test Round',
    players,
    games,
    scores: makeScores(players, opts.scores),
    holeEvents: opts.holeEvents ?? {},
    startingHole: start,
    currentHole: start,
    status: 'in_progress',
  };
}

/** Fills every hole for every player with the given score map function. */
export function fillScores(
  players: Player[],
  fn: (playerId: string, hole: number) => number
): Record<string, Record<number, number>> {
  const out: Record<string, Record<number, number>> = {};
  for (const p of players) {
    out[p.id] = {};
    for (let h = 1; h <= 18; h += 1) out[p.id][h] = fn(p.id, h);
  }
  return out;
}

export function sum(values: number[]): number {
  return Math.round(values.reduce((a, b) => a + b, 0) * 100) / 100;
}

/** Asserts helper: returns list of holes whose deltas don't sum to zero. */
export function unbalancedHoles(standing: GameStanding): number[] {
  return standing.holeResults
    .filter((hr) => Math.abs(sum(Object.values(hr.moneyDeltaByPlayer))) > 0.005)
    .map((hr) => hr.holeNumber);
}
