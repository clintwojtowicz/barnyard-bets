import { getHole, getRoundHoleOrder } from '../../data/raccoonCreekCourse';
import { getPlayerNetScore, getRelativeHandicaps } from '../handicap';
import {
  GameConfig,
  GameStanding,
  GameSubSection,
  HoleGameResult,
  Player,
  RoundState,
} from '../../types/golf';

export type VegasPayoutMode = 'per_player' | 'per_team';

export interface VegasSettings {
  payoutMode: VegasPayoutMode;
  doubleBirdieBonusTen: boolean; // If a team makes 2 birdies (or eagle), flip opponent + add 10
}

export interface VegasHoleBreakdown {
  holeNumber: number;
  par: number;
  complete: boolean;
  teamALabel: string;
  teamBLabel: string;
  teamAIds: string[];
  teamBIds: string[];
  teamAScores: number[];
  teamBScores: number[];
  teamABirdies: number; // strokes under par count (1 for birdie, 2 for eagle)
  teamBBirdies: number;
  teamARaw: number | null;
  teamBRaw: number | null;
  teamAFinal: number | null;
  teamBFinal: number | null;
  teamAFlipped: boolean;
  teamBFlipped: boolean;
  teamAAddedTen: boolean;
  teamBAddedTen: boolean;
  pointDiff: number; // >0 means Team A won points, <0 means Team B won points
  moneyDeltaByPlayer: Record<string, number>;
  summary: string;
}

export function getVegasSettings(game: GameConfig): VegasSettings {
  const s = (game.settings ?? {}) as Partial<VegasSettings>;
  return {
    payoutMode: s.payoutMode === 'per_team' ? 'per_team' : 'per_player',
    doubleBirdieBonusTen:
      typeof s.doubleBirdieBonusTen === 'boolean'
        ? s.doubleBirdieBonusTen
        : true,
  };
}

export function formatVegasPointValue(pointValue: number): string {
  const rounded = Math.round(pointValue * 100) / 100;
  if (rounded > 0 && rounded < 1) {
    return `${Math.round(rounded * 100)}¢/pt`;
  }
  const str = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
  return `$${str}/pt`;
}

/**
 * Forms a team's Vegas number from two hole scores:
 * - Standard (both < 10): lowest digit first (e.g. 4 & 5 -> 45); if flipped, highest first (54).
 * - Double-digit score (>= 10): higher score goes in front (e.g. 10 & 4 -> 104)
 *   so a 10 isn't rewarded with 50 over a 5 & 6 (56).
 */
export function buildVegasNumber(
  s1: number,
  s2: number,
  flipped: boolean
): number {
  const low = Math.min(s1, s2);
  const high = Math.max(s1, s2);

  if (high >= 10) {
    return Number(`${high}${low}`);
  }
  return flipped ? high * 10 + low : low * 10 + high;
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

function resolveVegasTeams(round: RoundState, game: GameConfig) {
  const participants = round.players.filter((p) =>
    game.participantIds.includes(p.id)
  );
  const byId = new Map(participants.map((p) => [p.id, p]));
  const rawA = (game.teams?.teamA ?? []).filter((id) => byId.has(id));
  const rawB = (game.teams?.teamB ?? []).filter((id) => byId.has(id));

  if (rawA.length === 2 && rawB.length === 2) {
    const aPlayers = rawA.map((id) => byId.get(id)!);
    const bPlayers = rawB.map((id) => byId.get(id)!);
    return {
      teamAIds: rawA,
      teamBIds: rawB,
      teamALabel: `${aPlayers[0].name.split(' ')[0]}/${aPlayers[1].name.split(' ')[0]}`,
      teamBLabel: `${bPlayers[0].name.split(' ')[0]}/${bPlayers[1].name.split(' ')[0]}`,
      teamAFull: `${aPlayers[0].name} & ${aPlayers[1].name}`,
      teamBFull: `${bPlayers[0].name} & ${bPlayers[1].name}`,
      players: [...aPlayers, ...bPlayers],
    };
  }

  if (participants.length >= 4) {
    const [a0, a1, b0, b1] = participants;
    return {
      teamAIds: [a0.id, a1.id],
      teamBIds: [b0.id, b1.id],
      teamALabel: `${a0.name.split(' ')[0]}/${a1.name.split(' ')[0]}`,
      teamBLabel: `${b0.name.split(' ')[0]}/${b1.name.split(' ')[0]}`,
      teamAFull: `${a0.name} & ${a1.name}`,
      teamBFull: `${b0.name} & ${b1.name}`,
      players: [a0, a1, b0, b1],
    };
  }

  return null;
}

export function computeVegasHole(
  round: RoundState,
  game: GameConfig,
  holeNumber: number
): VegasHoleBreakdown {
  const hole = getHole(holeNumber);
  const settings = getVegasSettings(game);
  const teams = resolveVegasTeams(round, game);

  const moneyDeltaByPlayer: Record<string, number> = {};
  for (const p of round.players) moneyDeltaByPlayer[p.id] = 0;

  if (!teams) {
    return {
      holeNumber,
      par: hole.par,
      complete: false,
      teamALabel: 'Team A',
      teamBLabel: 'Team B',
      teamAIds: [],
      teamBIds: [],
      teamAScores: [],
      teamBScores: [],
      teamABirdies: 0,
      teamBBirdies: 0,
      teamARaw: null,
      teamBRaw: null,
      teamAFinal: null,
      teamBFinal: null,
      teamAFlipped: false,
      teamBFlipped: false,
      teamAAddedTen: false,
      teamBAddedTen: false,
      pointDiff: 0,
      moneyDeltaByPlayer,
      summary: 'Requires 4 players',
    };
  }

  const relativeHcps = getRelativeHandicaps(teams.players);
  const byId = new Map(teams.players.map((p) => [p.id, p]));

  const teamAScores: number[] = [];
  const teamBScores: number[] = [];

  for (const pid of teams.teamAIds) {
    const s = getEffectiveScore(round, game, byId.get(pid)!, holeNumber, relativeHcps);
    if (s !== null) teamAScores.push(s);
  }
  for (const pid of teams.teamBIds) {
    const s = getEffectiveScore(round, game, byId.get(pid)!, holeNumber, relativeHcps);
    if (s !== null) teamBScores.push(s);
  }

  if (teamAScores.length !== 2 || teamBScores.length !== 2) {
    return {
      holeNumber,
      par: hole.par,
      complete: false,
      teamALabel: teams.teamALabel,
      teamBLabel: teams.teamBLabel,
      teamAIds: teams.teamAIds,
      teamBIds: teams.teamBIds,
      teamAScores,
      teamBScores,
      teamABirdies: 0,
      teamBBirdies: 0,
      teamARaw: null,
      teamBRaw: null,
      teamAFinal: null,
      teamBFinal: null,
      teamAFlipped: false,
      teamBFlipped: false,
      teamAAddedTen: false,
      teamBAddedTen: false,
      pointDiff: 0,
      moneyDeltaByPlayer,
      summary: 'Waiting for all 4 scores',
    };
  }

  // Count under-par achievements (birdie = 1, eagle = 2, etc.)
  const teamABirdies = teamAScores.reduce(
    (sum, sc) => sum + Math.max(0, hole.par - sc),
    0
  );
  const teamBBirdies = teamBScores.reduce(
    (sum, sc) => sum + Math.max(0, hole.par - sc),
    0
  );

  // Net birdie advantage: if both teams make 1 birdie, flips cancel out
  const netBirdieAdvantage = teamABirdies - teamBBirdies;

  const teamBFlipped = netBirdieAdvantage >= 1;
  const teamAFlipped = netBirdieAdvantage <= -1;
  const teamBAddedTen =
    settings.doubleBirdieBonusTen && netBirdieAdvantage >= 2;
  const teamAAddedTen =
    settings.doubleBirdieBonusTen && netBirdieAdvantage <= -2;

  const teamARaw = buildVegasNumber(teamAScores[0], teamAScores[1], false);
  const teamBRaw = buildVegasNumber(teamBScores[0], teamBScores[1], false);

  const teamAFinal =
    buildVegasNumber(teamAScores[0], teamAScores[1], teamAFlipped) +
    (teamAAddedTen ? 10 : 0);
  const teamBFinal =
    buildVegasNumber(teamBScores[0], teamBScores[1], teamBFlipped) +
    (teamBAddedTen ? 10 : 0);

  // Lower Vegas score wins the difference (pointDiff > 0 means Team A wins)
  const pointDiff = teamBFinal - teamAFinal;

  const pointValue = Math.max(0, game.baseStake);
  const perPlayerMultiplier = settings.payoutMode === 'per_team' ? 0.5 : 1;
  const deltaPerPlayer =
    Math.round(pointDiff * pointValue * perPlayerMultiplier * 100) / 100;

  for (const pid of teams.teamAIds) {
    moneyDeltaByPlayer[pid] = deltaPerPlayer;
  }
  for (const pid of teams.teamBIds) {
    moneyDeltaByPlayer[pid] = -deltaPerPlayer;
  }

  const aNote = teamAFlipped
    ? teamAAddedTen
      ? ' (Flip+10)'
      : ' (Flip)'
    : '';
  const bNote = teamBFlipped
    ? teamBAddedTen
      ? ' (Flip+10)'
      : ' (Flip)'
    : '';

  const winText =
    pointDiff > 0
      ? `${teams.teamALabel} +${pointDiff} pts`
      : pointDiff < 0
      ? `${teams.teamBLabel} +${Math.abs(pointDiff)} pts`
      : 'Push (0 pts)';

  return {
    holeNumber,
    par: hole.par,
    complete: true,
    teamALabel: teams.teamALabel,
    teamBLabel: teams.teamBLabel,
    teamAIds: teams.teamAIds,
    teamBIds: teams.teamBIds,
    teamAScores,
    teamBScores,
    teamABirdies,
    teamBBirdies,
    teamARaw,
    teamBRaw,
    teamAFinal,
    teamBFinal,
    teamAFlipped,
    teamBFlipped,
    teamAAddedTen,
    teamBAddedTen,
    pointDiff,
    moneyDeltaByPlayer,
    summary: `${teams.teamALabel} ${teamAFinal}${aNote} vs ${teams.teamBLabel} ${teamBFinal}${bNote} • ${winText}`,
  };
}

export function evaluateVegas(
  round: RoundState,
  game: GameConfig
): GameStanding {
  const settings = getVegasSettings(game);
  const teams = resolveVegasTeams(round, game);

  const netMoneyByPlayer: Record<string, number> = {};
  for (const p of round.players) netMoneyByPlayer[p.id] = 0;

  let netPointsForTeamA = 0;
  let holesScored = 0;
  const holeResults: HoleGameResult[] = [];

  for (const h of getRoundHoleOrder(round.startingHole)) {
    const b = computeVegasHole(round, game, h);
    if (!b.complete) continue;
    holesScored += 1;
    netPointsForTeamA += b.pointDiff;

    for (const [pid, delta] of Object.entries(b.moneyDeltaByPlayer)) {
      netMoneyByPlayer[pid] =
        Math.round(((netMoneyByPlayer[pid] ?? 0) + delta) * 100) / 100;
    }

    holeResults.push({
      holeNumber: h,
      summary: b.summary,
      moneyDeltaByPlayer: b.moneyDeltaByPlayer,
    });
  }

  const participants = teams?.players ?? [];
  const sortedByMoney = [...participants].sort(
    (a, b) => (netMoneyByPlayer[b.id] ?? 0) - (netMoneyByPlayer[a.id] ?? 0)
  );

  let statusHeadline = 'Ready on Hole 1 • Enter all 4 scores';
  if (teams && holesScored > 0) {
    if (netPointsForTeamA > 0) {
      statusHeadline = `${teams.teamALabel} leads by +${netPointsForTeamA} pts thru ${holesScored}`;
    } else if (netPointsForTeamA < 0) {
      statusHeadline = `${teams.teamBLabel} leads by +${Math.abs(
        netPointsForTeamA
      )} pts thru ${holesScored}`;
    } else {
      statusHeadline = `All square (0 pts) thru ${holesScored}`;
    }
  }

  const subSections: GameSubSection[] = teams
    ? [
        {
          id: 'vegas_matchup',
          heading: `${teams.teamAFull} vs ${teams.teamBFull}`,
          items: [
            {
              label: 'Net Vegas Points',
              status:
                netPointsForTeamA === 0
                  ? 'Even (0 pts)'
                  : netPointsForTeamA > 0
                  ? `${teams.teamALabel} +${netPointsForTeamA} pts`
                  : `${teams.teamBLabel} +${Math.abs(netPointsForTeamA)} pts`,
              detail:
                settings.payoutMode === 'per_team'
                  ? 'Split / team'
                  : 'Per player',
            },
          ],
        },
      ]
    : [];

  return {
    gameId: game.id,
    gameType: game.type,
    title: 'Vegas (2 vs 2)',
    subtitle: `${formatVegasPointValue(game.baseStake)} (${
      settings.payoutMode === 'per_team' ? 'split/team' : 'per player'
    }) • ${game.useHandicaps ? 'Net' : 'Gross'} • Birdie Flip${
      settings.doubleBirdieBonusTen ? ' / 2-Birdie +10' : ''
    }`,
    holesScored,
    statusHeadline,
    rulesConfigured: true,
    rows: sortedByMoney.map((p) => {
      const isA = teams?.teamAIds.includes(p.id) ?? false;
      const teamPts = isA ? netPointsForTeamA : -netPointsForTeamA;
      return {
        playerId: p.id,
        playerName: p.name,
        pointsOrStatus:
          teamPts === 0
            ? '0 pts'
            : teamPts > 0
            ? `+${teamPts} pts`
            : `${teamPts} pts`,
        netMoney: netMoneyByPlayer[p.id] ?? 0,
      };
    }),
    subSections,
    holeResults,
    netMoneyByPlayer,
  };
}
