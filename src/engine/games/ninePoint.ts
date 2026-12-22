import { getHole, getRoundHoleOrder } from '../../data/raccoonCreekCourse';
import { getPlayerNetScore, getRelativeHandicaps } from '../handicap';
import {
  GameConfig,
  GameStanding,
  HoleGameResult,
  Player,
  RoundState,
} from '../../types/golf';

export interface NinePointHoleBreakdown {
  holeNumber: number;
  par: number;
  complete: boolean;
  isSweepByTwo: boolean;
  bonusMult: 1 | 2 | 3; // 2x Birdie, 3x Eagle+
  bonusLabel: string | null;
  basePointsByPlayer: Record<string, number>;
  pointsByPlayer: Record<string, number>; // after birdie/eagle multiplier
  moneyDeltaByPlayer: Record<string, number>;
  scoresByPlayer: Record<string, number | null>;
  summary: string;
}

function getEffectiveScore(
  round: RoundState,
  game: GameConfig,
  player: Player,
  holeNumber: number,
  relativeHcps: Record<string, number>
): number | null {
  const gross = round.scores[player.id]?.[holeNumber] ?? null;
  if (gross === null) return null;
  if (!game.useHandicaps) return gross;
  const playingHcp = relativeHcps[player.id] ?? player.handicap;
  return getPlayerNetScore(gross, playingHcp, holeNumber);
}

export function formatPointValue(pointValue: number): string {
  const rounded = Math.round(pointValue * 100) / 100;
  if (rounded > 0 && rounded < 1) {
    const cents = Math.round(rounded * 100);
    return `${cents}¢/pt`;
  }
  const str = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
  return `$${str}/pt`;
}

export function computeNinePointHole(
  round: RoundState,
  game: GameConfig,
  holeNumber: number
): NinePointHoleBreakdown {
  const hole = getHole(holeNumber);
  const participants = round.players
    .filter((p) => game.participantIds.includes(p.id))
    .slice(0, 3);
  const relativeHcps = getRelativeHandicaps(participants);

  const basePointsByPlayer: Record<string, number> = {};
  const pointsByPlayer: Record<string, number> = {};
  const moneyDeltaByPlayer: Record<string, number> = {};
  const scoresByPlayer: Record<string, number | null> = {};

  for (const p of round.players) {
    moneyDeltaByPlayer[p.id] = 0;
  }
  for (const p of participants) {
    basePointsByPlayer[p.id] = 0;
    pointsByPlayer[p.id] = 0;
    scoresByPlayer[p.id] = getEffectiveScore(
      round,
      game,
      p,
      holeNumber,
      relativeHcps
    );
  }

  const scored = participants
    .map((p) => ({ player: p, score: scoresByPlayer[p.id] }))
    .filter(
      (entry): entry is { player: Player; score: number } =>
        entry.score !== null
    );

  if (participants.length !== 3 || scored.length !== 3) {
    return {
      holeNumber,
      par: hole.par,
      complete: false,
      isSweepByTwo: false,
      bonusMult: 1,
      bonusLabel: null,
      basePointsByPlayer,
      pointsByPlayer,
      moneyDeltaByPlayer,
      scoresByPlayer,
      summary: 'Waiting for all 3 scores',
    };
  }

  // Sort ascending (lowest score first)
  const sorted = [...scored].sort((a, b) => a.score - b.score);
  const [first, second, third] = sorted;

  let isSweepByTwo = false;
  let splitLabel = '';

  if (second.score - first.score >= 2) {
    // One player beats both others by 2+ strokes -> takes all 9 points!
    isSweepByTwo = true;
    basePointsByPlayer[first.player.id] = 9;
    basePointsByPlayer[second.player.id] = 0;
    basePointsByPlayer[third.player.id] = 0;
    splitLabel = `9-0-0 Sweep (${first.player.name.split(' ')[0]})`;
  } else if (
    first.score === second.score &&
    second.score === third.score
  ) {
    // 3-way tie -> 3-3-3
    basePointsByPlayer[first.player.id] = 3;
    basePointsByPlayer[second.player.id] = 3;
    basePointsByPlayer[third.player.id] = 3;
    splitLabel = '3-3-3 Tie';
  } else if (first.score === second.score && second.score < third.score) {
    // 2-way tie for 1st -> 4-4-1
    basePointsByPlayer[first.player.id] = 4;
    basePointsByPlayer[second.player.id] = 4;
    basePointsByPlayer[third.player.id] = 1;
    splitLabel = '4-4-1';
  } else if (first.score < second.score && second.score === third.score) {
    // Solo 1st, 2-way tie for 2nd -> 5-2-2
    basePointsByPlayer[first.player.id] = 5;
    basePointsByPlayer[second.player.id] = 2;
    basePointsByPlayer[third.player.id] = 2;
    splitLabel = '5-2-2';
  } else {
    // All 3 distinct -> 5-3-1
    basePointsByPlayer[first.player.id] = 5;
    basePointsByPlayer[second.player.id] = 3;
    basePointsByPlayer[third.player.id] = 1;
    splitLabel = '5-3-1';
  }

  // Birdies double (2x), Eagles or better triple (3x) based on lowest score on hole
  let bonusMult: 1 | 2 | 3 = 1;
  let bonusLabel: string | null = null;
  const lowDiff = first.score - hole.par;
  if (lowDiff <= -2) {
    bonusMult = 3;
    bonusLabel = 'Eagle 3×';
  } else if (lowDiff === -1) {
    bonusMult = 2;
    bonusLabel = 'Birdie 2×';
  }

  let totalPointsOnHole = 0;
  for (const p of participants) {
    const pts = basePointsByPlayer[p.id] * bonusMult;
    pointsByPlayer[p.id] = pts;
    totalPointsOnHole += pts;
  }

  // Pairwise point-difference money calculation (guaranteed zero-sum)
  // For player i against the other 2 players j & k:
  // net_i = ((pts_i - pts_j) + (pts_i - pts_k)) * pointValue = (3 * pts_i - totalPointsOnHole) * pointValue
  const pointValue = Math.max(0, game.baseStake);
  for (const p of participants) {
    const pointDiffSum = 3 * pointsByPlayer[p.id] - totalPointsOnHole;
    moneyDeltaByPlayer[p.id] = Math.round(pointDiffSum * pointValue * 100) / 100;
  }

  const ptsDetail = sorted
    .map((e) => `${e.player.name.split(' ')[0]} ${pointsByPlayer[e.player.id]}`)
    .join(', ');
  const bonusTag = bonusLabel ? ` • ${bonusLabel}` : '';

  return {
    holeNumber,
    par: hole.par,
    complete: true,
    isSweepByTwo,
    bonusMult,
    bonusLabel,
    basePointsByPlayer,
    pointsByPlayer,
    moneyDeltaByPlayer,
    scoresByPlayer,
    summary: `${splitLabel}${bonusTag} (${ptsDetail} pts)`,
  };
}

export function evaluateNinePoint(
  round: RoundState,
  game: GameConfig
): GameStanding {
  const participants = round.players
    .filter((p) => game.participantIds.includes(p.id))
    .slice(0, 3);

  const totalPointsByPlayer: Record<string, number> = {};
  const netMoneyByPlayer: Record<string, number> = {};

  for (const p of round.players) {
    netMoneyByPlayer[p.id] = 0;
  }
  for (const p of participants) {
    totalPointsByPlayer[p.id] = 0;
  }

  const holeResults: HoleGameResult[] = [];
  let holesScored = 0;

  for (const h of getRoundHoleOrder(round.startingHole)) {
    const breakdown = computeNinePointHole(round, game, h);
    if (!breakdown.complete) continue;

    holesScored += 1;
    for (const p of participants) {
      totalPointsByPlayer[p.id] += breakdown.pointsByPlayer[p.id] ?? 0;
      netMoneyByPlayer[p.id] =
        Math.round(
          ((netMoneyByPlayer[p.id] ?? 0) +
            (breakdown.moneyDeltaByPlayer[p.id] ?? 0)) *
            100
        ) / 100;
    }

    holeResults.push({
      holeNumber: h,
      summary: breakdown.summary,
      moneyDeltaByPlayer: breakdown.moneyDeltaByPlayer,
    });
  }

  const sortedByPoints = [...participants].sort(
    (a, b) => (totalPointsByPlayer[b.id] ?? 0) - (totalPointsByPlayer[a.id] ?? 0)
  );
  const leader = sortedByPoints[0];
  const leaderPts = leader ? totalPointsByPlayer[leader.id] ?? 0 : 0;
  const secondPts = sortedByPoints[1]
    ? totalPointsByPlayer[sortedByPoints[1].id] ?? 0
    : 0;

  let statusHeadline = 'Ready on Hole 1 • Enter all 3 scores';
  if (holesScored > 0 && leader) {
    statusHeadline =
      leaderPts > secondPts
        ? `${leader.name} leads (${leaderPts} pts) thru ${holesScored}`
        : `Tied at ${leaderPts} pts thru ${holesScored}`;
  }

  return {
    gameId: game.id,
    gameType: game.type,
    title: '9-Point',
    subtitle: `${formatPointValue(game.baseStake)} • ${
      game.useHandicaps ? 'Net' : 'Gross'
    } • Sweep 2+ = 9 pts • Birdie 2× / Eagle 3×`,
    holesScored,
    statusHeadline,
    rulesConfigured: true,
    rows: sortedByPoints.map((p) => ({
      playerId: p.id,
      playerName: p.name,
      pointsOrStatus: `${totalPointsByPlayer[p.id] ?? 0} pts`,
      netMoney: netMoneyByPlayer[p.id] ?? 0,
    })),
    holeResults,
    netMoneyByPlayer,
  };
}
