import { RACCOON_CREEK_COURSE } from '../data/raccoonCreekCourse';
import { Player, RoundState } from '../types/golf';

/**
 * Returns how many handicap strokes a player receives on a given hole
 * using the hole's stroke index (1 = hardest, 18 = easiest).
 *
 * Supports handicaps above 18 (e.g., 20 gets 2 strokes on HCP 1 & 2, 1 on 3-18)
 * and plus handicaps (< 0, gives strokes back on easiest holes).
 */
export function getStrokesOnHole(
  playingHandicap: number,
  holeHandicapIndex: number
): number {
  const hcp = Math.round(playingHandicap);
  if (hcp === 0) return 0;

  if (hcp > 0) {
    const fullCycles = Math.floor(hcp / 18);
    const remainder = hcp % 18;
    return fullCycles + (holeHandicapIndex <= remainder ? 1 : 0);
  }

  // Plus handicap (rare, e.g. -2 gives 1 stroke back on HCP 17 & 18)
  const abs = Math.abs(hcp);
  const fullCycles = Math.floor(abs / 18);
  const remainder = abs % 18;
  const threshold = 19 - remainder;
  const giveBack = fullCycles + (holeHandicapIndex >= threshold ? 1 : 0);
  return giveBack === 0 ? 0 : -giveBack;
}

/**
 * Computes relative ("off the low man") playing handicaps for a set of players.
 * Many betting games play off the lowest handicap in the group; individual games
 * can choose full course handicap or relative handicap once rules are finalized.
 */
export function getRelativeHandicaps(
  players: Player[]
): Record<string, number> {
  if (players.length === 0) return {};
  const minHcp = Math.min(...players.map((p) => p.handicap));
  const result: Record<string, number> = {};
  for (const p of players) {
    result[p.id] = Math.max(0, p.handicap - minHcp);
  }
  return result;
}

export function getPlayerNetScore(
  gross: number | null,
  playingHandicap: number,
  holeNumber: number
): number | null {
  if (gross === null) return null;
  const hole = RACCOON_CREEK_COURSE.holes[holeNumber - 1];
  const strokes = getStrokesOnHole(playingHandicap, hole.handicap);
  return gross - strokes;
}

export interface PlayerRoundTotals {
  holesPlayed: number;
  grossOut: number;
  grossIn: number;
  grossTotal: number;
  netOut: number;
  netIn: number;
  netTotal: number;
  parPlayed: number;
  grossToPar: number;
  netToPar: number;
}

export function getPlayerRoundTotals(
  round: RoundState,
  player: Player
): PlayerRoundTotals {
  const playerScores = round.scores[player.id] ?? {};
  let holesPlayed = 0;
  let grossOut = 0;
  let grossIn = 0;
  let netOut = 0;
  let netIn = 0;
  let parPlayed = 0;

  for (const hole of RACCOON_CREEK_COURSE.holes) {
    const gross = playerScores[hole.number] ?? null;
    if (gross === null) continue;
    holesPlayed += 1;
    parPlayed += hole.par;
    const strokes = getStrokesOnHole(player.handicap, hole.handicap);
    const net = gross - strokes;
    if (hole.number <= 9) {
      grossOut += gross;
      netOut += net;
    } else {
      grossIn += gross;
      netIn += net;
    }
  }

  const grossTotal = grossOut + grossIn;
  const netTotal = netOut + netIn;

  return {
    holesPlayed,
    grossOut,
    grossIn,
    grossTotal,
    netOut,
    netIn,
    netTotal,
    parPlayed,
    grossToPar: grossTotal - parPlayed,
    netToPar: netTotal - parPlayed,
  };
}
