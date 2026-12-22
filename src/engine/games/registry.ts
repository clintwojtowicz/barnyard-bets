import {
  GameConfig,
  GameMetadata,
  GameStanding,
  GameType,
  Player,
  RoundEvaluation,
  RoundState,
} from '../../types/golf';
import { computeSettlements } from '../settlement';
import { evaluateBanker } from './banker';
import { evaluateMatchPlay } from './matchPlay';
import { evaluateNinePoint } from './ninePoint';
import {
  evaluatePigAndWolf,
  getDefaultRotationHoles,
} from './pigAndWolf';
import { evaluateVegas } from './vegas';

export type GameEvaluator = (
  round: RoundState,
  game: GameConfig
) => GameStanding;

export const GAME_CATALOG: GameMetadata[] = [
  {
    type: 'banker',
    name: 'Banker',
    shortName: 'Banker',
    tagline: '1v1 vs Banker • Par 4/5 Double (2×), Par 3 Triple (3×), Birdie 2×, Eagle 3×.',
    minPlayers: 2,
    maxPlayers: 5,
    iconName: 'cash-outline',
    rulesConfigured: true,
    defaultBaseStake: 2,
    stakeLabel: 'Base bet ($)',
  },
  {
    type: 'match_play_individual',
    name: 'Match Play (Individual)',
    shortName: '1v1 Match',
    tagline: 'Nassau (Front/Back/Overall) or Overall 18 • Round-robin or custom 1v1 • Auto & manual presses.',
    minPlayers: 2,
    maxPlayers: 5,
    iconName: 'trophy-outline',
    rulesConfigured: true,
    defaultBaseStake: 10,
    stakeLabel: 'Match stake ($)',
  },
  {
    type: 'match_play_2v2',
    name: 'Match Play (2 vs 2)',
    shortName: '2v2 Match',
    tagline: 'Best Ball Nassau or Overall 18 • Optional 2nd-ball tiebreaker • Auto & manual presses.',
    minPlayers: 4,
    maxPlayers: 4,
    iconName: 'people-outline',
    rulesConfigured: true,
    defaultBaseStake: 10,
    stakeLabel: 'Stake per player ($)',
  },
  {
    type: 'nine_point',
    name: '9-Point',
    shortName: '9-Point',
    tagline: '3-player 5-3-1 splits • Beat field by 2+ = all 9 pts • Birdie 2×, Eagle 3× • Dollars or cents/pt.',
    minPlayers: 3,
    maxPlayers: 3,
    iconName: 'grid-outline',
    rulesConfigured: true,
    defaultBaseStake: 1,
    stakeLabel: 'Value per point ($)',
  },
  {
    type: 'pig_and_wolf',
    name: 'Pig & Wolf',
    shortName: 'Pig & Wolf',
    tagline: '3–5 players • Lone Wolf & Pig 2× • Birdie 2×, Eagle 3× • Uneven teams split pot fairly.',
    minPlayers: 3,
    maxPlayers: 5,
    iconName: 'paw-outline',
    rulesConfigured: true,
    defaultBaseStake: 2,
    stakeLabel: 'Starting bet ($)',
  },
  {
    type: 'vegas',
    name: 'Vegas (2 vs 2)',
    shortName: 'Vegas',
    tagline: '2v2 combined team numbers • Birdie flips opponent • Double birdie flips +10 • Per player or split.',
    minPlayers: 4,
    maxPlayers: 4,
    iconName: 'dice-outline',
    rulesConfigured: true,
    defaultBaseStake: 0.25,
    stakeLabel: 'Value per point ($)',
  },
];

export function getGameMetadata(type: GameType): GameMetadata {
  const found = GAME_CATALOG.find((g) => g.type === type);
  if (!found) {
    throw new Error(`Unknown game type: ${type}`);
  }
  return found;
}

export function isGameEligibleForPlayerCount(
  type: GameType,
  playerCount: number
): boolean {
  const meta = getGameMetadata(type);
  return playerCount >= meta.minPlayers && playerCount <= meta.maxPlayers;
}

export function createDefaultGameConfig(
  type: GameType,
  players: Player[],
  enabled = false
): GameConfig {
  const meta = getGameMetadata(type);
  const participantIds = players.map((p) => p.id);
  const teams =
    (type === 'match_play_2v2' || type === 'vegas') && players.length >= 4
      ? {
          teamA: [players[0].id, players[1].id],
          teamB: [players[2].id, players[3].id],
        }
      : undefined;

  const defaultSettings: Record<string, unknown> =
    type === 'match_play_individual' || type === 'match_play_2v2'
      ? {
          format: 'nassau',
          frontStake: meta.defaultBaseStake,
          backStake: meta.defaultBaseStake,
          overallStake: meta.defaultBaseStake,
          autoPressEnabled: false,
          autoPressTarget: 'nine',
          individualMode: 'round_robin',
          customPairings: [],
          breakTiesWithSecondBall: false,
        }
      : type === 'pig_and_wolf'
      ? {
          rotationHolesBeforeTrailing: getDefaultRotationHoles(players.length),
        }
      : type === 'vegas'
      ? {
          payoutMode: 'per_player',
          doubleBirdieBonusTen: true,
        }
      : {};

  return {
    id: `game_${type}`,
    type,
    enabled,
    baseStake: meta.defaultBaseStake,
    participantIds,
    useHandicaps: false,
    teams,
    settings: defaultSettings,
  };
}

const EVALUATORS: Record<GameType, GameEvaluator> = {
  banker: evaluateBanker,
  match_play_individual: evaluateMatchPlay,
  match_play_2v2: evaluateMatchPlay,
  nine_point: evaluateNinePoint,
  pig_and_wolf: evaluatePigAndWolf,
  vegas: evaluateVegas,
};

export function evaluateRound(round: RoundState): RoundEvaluation {
  const activeGames = round.games.filter((g) => g.enabled);
  const gameStandings: GameStanding[] = activeGames.map((game) =>
    EVALUATORS[game.type](round, game)
  );

  const totalNetByPlayer: Record<string, number> = {};
  for (const player of round.players) {
    totalNetByPlayer[player.id] = 0;
  }

  for (const standing of gameStandings) {
    for (const [playerId, net] of Object.entries(standing.netMoneyByPlayer)) {
      totalNetByPlayer[playerId] =
        Math.round(((totalNetByPlayer[playerId] ?? 0) + net) * 100) / 100;
    }
  }

  const settlements = computeSettlements(round.players, totalNetByPlayer);

  let holesCompletedCount = 0;
  for (let hole = 1; hole <= 18; hole += 1) {
    const complete =
      round.players.length > 0 &&
      round.players.every(
        (p) => round.scores[p.id]?.[hole] !== null && round.scores[p.id]?.[hole] !== undefined
      );
    if (complete) holesCompletedCount += 1;
  }

  return {
    gameStandings,
    totalNetByPlayer,
    settlements,
    holesCompletedCount,
  };
}
