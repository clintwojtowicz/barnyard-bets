import { getHole, getRoundHoleOrder } from '../../data/raccoonCreekCourse';
import { getPlayerNetScore, getRelativeHandicaps } from '../handicap';
import {
  GameConfig,
  GameStanding,
  HoleGameResult,
  Player,
  RoundState,
} from '../../types/golf';

export type PigWolfMode = 'partner' | 'lone_wolf' | 'pig';

export interface PigWolfSettings {
  /** Number of rotation holes before trailing player becomes Wolf (default 15 for 3/5p, 16 for 4p) */
  rotationHolesBeforeTrailing: number;
  /** Optional custom Wolf rotation order (player IDs) */
  wolfOrder?: string[];
}

export interface PigWolfHoleEvent {
  wolfId?: string; // Override or trailing-tie selection
  mode?: PigWolfMode;
  partnerId?: string; // Chosen partner (in 'partner' mode, or the player who called 'pig')
  betOverride?: number; // Custom bet for THIS hole only
  newDefaultBetFromHere?: number; // New running default bet starting from THIS hole forward
}

export interface PigWolfHoleResult {
  holeNumber: number;
  par: number;
  isTrailingWolfHole: boolean;
  resolvedWolfId: string | null;
  autoSelectedWolf: boolean;
  needsWolfSelection: boolean;
  tiedTrailingIds: string[];
  runningDefaultBet: number;
  holeStartingBet: number;
  isBetOverridden: boolean;
  isNewDefaultHere: boolean;
  event: PigWolfHoleEvent;
  mode: PigWolfMode | null;
  teamAIds: string[]; // Wolf (+ Partner) OR Solo Wolf OR Solo Pig
  teamBIds: string[]; // The rest of the group
  teamALabel: string;
  teamBLabel: string;
  soloMult: 1 | 2; // 2x if Lone Wolf or Pig
  scoreBonusMult: 1 | 2 | 3; // 2x Birdie, 3x Eagle+
  scoreBonusLabel: string | null;
  effectiveUnitBet: number; // holeStartingBet * soloMult * scoreBonusMult
  potTotal: number; // max(|A|, |B|) * effectiveUnitBet
  teamAWinPerPlayer: number;
  teamBWinPerPlayer: number;
  winner: 'A' | 'B' | 'tie' | 'pending';
  moneyDeltaByPlayer: Record<string, number>;
  summary: string;
}

export function getDefaultRotationHoles(playerCount: number): number {
  return playerCount === 4 ? 16 : 15;
}

export function getPigWolfSettings(
  game: GameConfig,
  playerCount: number
): PigWolfSettings {
  const s = (game.settings ?? {}) as Partial<PigWolfSettings>;
  const defaultRot = getDefaultRotationHoles(playerCount);
  const rot =
    typeof s.rotationHolesBeforeTrailing === 'number' &&
    s.rotationHolesBeforeTrailing >= 0 &&
    s.rotationHolesBeforeTrailing <= 18
      ? Math.round(s.rotationHolesBeforeTrailing)
      : defaultRot;
  return {
    rotationHolesBeforeTrailing: rot,
    wolfOrder: Array.isArray(s.wolfOrder)
      ? s.wolfOrder.filter((x): x is string => typeof x === 'string')
      : undefined,
  };
}

export function getPigWolfHoleEvent(
  round: RoundState,
  gameId: string,
  holeNumber: number
): PigWolfHoleEvent {
  const raw = round.holeEvents?.[holeNumber]?.[gameId];
  if (!raw || typeof raw !== 'object') return {};
  const mode =
    raw.mode === 'partner' || raw.mode === 'lone_wolf' || raw.mode === 'pig'
      ? raw.mode
      : undefined;
  return {
    wolfId: typeof raw.wolfId === 'string' ? raw.wolfId : undefined,
    mode,
    partnerId: typeof raw.partnerId === 'string' ? raw.partnerId : undefined,
    betOverride:
      typeof raw.betOverride === 'number' &&
      Number.isFinite(raw.betOverride) &&
      raw.betOverride > 0
        ? raw.betOverride
        : undefined,
    newDefaultBetFromHere:
      typeof raw.newDefaultBetFromHere === 'number' &&
      Number.isFinite(raw.newDefaultBetFromHere) &&
      raw.newDefaultBetFromHere > 0
        ? raw.newDefaultBetFromHere
        : undefined,
  };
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

function getOrderedParticipants(round: RoundState, game: GameConfig): Player[] {
  const participants = round.players.filter((p) =>
    game.participantIds.includes(p.id)
  );
  const settings = getPigWolfSettings(game, participants.length);
  if (!settings.wolfOrder || settings.wolfOrder.length === 0) {
    return participants;
  }
  const byId = new Map(participants.map((p) => [p.id, p]));
  const ordered: Player[] = [];
  const seen = new Set<string>();
  for (const id of settings.wolfOrder) {
    const p = byId.get(id);
    if (p && !seen.has(id)) {
      ordered.push(p);
      seen.add(id);
    }
  }
  for (const p of participants) {
    if (!seen.has(p.id)) ordered.push(p);
  }
  return ordered;
}

/**
 * Computes all 18 holes of Pig & Wolf sequentially so running default bets
 * and trailing-player Wolf eligibility stay 100% accurate at every hole.
 */
export function computeAllPigWolfHoles(
  round: RoundState,
  game: GameConfig
): PigWolfHoleResult[] {
  const ordered = getOrderedParticipants(round, game);
  const settings = getPigWolfSettings(game, ordered.length);
  const relativeHcps = getRelativeHandicaps(ordered);
  const nameById = new Map(ordered.map((p) => [p.id, p.name]));
  const shortName = (id: string) => (nameById.get(id) ?? 'Player').split(' ')[0];

  const runningNet: Record<string, number> = {};
  for (const p of round.players) runningNet[p.id] = 0;

  let runningDefaultBet = game.baseStake > 0 ? game.baseStake : 2;
  const results: PigWolfHoleResult[] = [];
  const holeOrder = getRoundHoleOrder(round.startingHole);

  for (let playIdx = 0; playIdx < holeOrder.length; playIdx += 1) {
    const holeNum = holeOrder[playIdx];
    const hole = getHole(holeNum);
    const event = getPigWolfHoleEvent(round, game.id, holeNum);

    const isNewDefaultHere = event.newDefaultBetFromHere !== undefined;
    if (isNewDefaultHere) {
      runningDefaultBet = event.newDefaultBetFromHere!;
    }
    const isBetOverridden = event.betOverride !== undefined;
    const holeStartingBet = isBetOverridden
      ? event.betOverride!
      : runningDefaultBet;

    const isTrailingWolfHole = playIdx >= settings.rotationHolesBeforeTrailing;
    const validManualWolf =
      event.wolfId && ordered.some((p) => p.id === event.wolfId)
        ? event.wolfId
        : null;

    let resolvedWolfId: string | null = null;
    let autoSelectedWolf = false;
    let needsWolfSelection = false;
    let tiedTrailingIds: string[] = [];

    if (validManualWolf) {
      resolvedWolfId = validManualWolf;
    } else if (ordered.length > 0) {
      if (!isTrailingWolfHole) {
        // Equal rotation through ordered players in actual play order
        resolvedWolfId = ordered[playIdx % ordered.length].id;
        autoSelectedWolf = true;
      } else {
        // Trailing player (lowest running net $) gets to be Wolf
        const minNet = Math.min(...ordered.map((p) => runningNet[p.id] ?? 0));
        tiedTrailingIds = ordered
          .filter((p) => Math.abs((runningNet[p.id] ?? 0) - minNet) < 0.005)
          .map((p) => p.id);

        if (tiedTrailingIds.length === 1) {
          resolvedWolfId = tiedTrailingIds[0];
          autoSelectedWolf = true;
        } else {
          // Tied for most down -> prompt user to pick Wolf
          needsWolfSelection = true;
        }
      }
    }

    const mode: PigWolfMode | null = event.mode ?? null;
    const validPartnerId =
      event.partnerId &&
      event.partnerId !== resolvedWolfId &&
      ordered.some((p) => p.id === event.partnerId)
        ? event.partnerId
        : null;

    let teamAIds: string[] = [];
    let teamBIds: string[] = [];
    let teamALabel = '';
    let teamBLabel = '';
    let soloMult: 1 | 2 = 1;

    if (resolvedWolfId && mode) {
      if (mode === 'lone_wolf') {
        soloMult = 2;
        teamAIds = [resolvedWolfId];
        teamBIds = ordered
          .filter((p) => p.id !== resolvedWolfId)
          .map((p) => p.id);
        teamALabel = `${shortName(resolvedWolfId)} (Lone Wolf)`;
        teamBLabel = teamBIds.map(shortName).join('/');
      } else if (mode === 'pig' && validPartnerId) {
        soloMult = 2;
        teamAIds = [validPartnerId];
        teamBIds = ordered
          .filter((p) => p.id !== validPartnerId)
          .map((p) => p.id);
        teamALabel = `${shortName(validPartnerId)} (PIG)`;
        teamBLabel = teamBIds.map(shortName).join('/');
      } else if (mode === 'partner' && validPartnerId) {
        soloMult = 1;
        teamAIds = [resolvedWolfId, validPartnerId];
        teamBIds = ordered
          .filter((p) => p.id !== resolvedWolfId && p.id !== validPartnerId)
          .map((p) => p.id);
        teamALabel = `${shortName(resolvedWolfId)} & ${shortName(validPartnerId)}`;
        teamBLabel = teamBIds.map(shortName).join('/');
      }
    }

    const moneyDeltaByPlayer: Record<string, number> = {};
    for (const p of round.players) moneyDeltaByPlayer[p.id] = 0;

    let winner: PigWolfHoleResult['winner'] = 'pending';
    let scoreBonusMult: 1 | 2 | 3 = 1;
    let scoreBonusLabel: string | null = null;

    const teamsReady = teamAIds.length > 0 && teamBIds.length > 0;
    const largerTeamSize = teamsReady
      ? Math.max(teamAIds.length, teamBIds.length)
      : 0;

    if (teamsReady) {
      const scoresA: number[] = [];
      const scoresB: number[] = [];

      for (const pid of teamAIds) {
        const pl = ordered.find((p) => p.id === pid);
        if (!pl) continue;
        const sc = getEffectiveScore(round, game, pl, holeNum, relativeHcps);
        if (sc !== null) scoresA.push(sc);
      }
      for (const pid of teamBIds) {
        const pl = ordered.find((p) => p.id === pid);
        if (!pl) continue;
        const sc = getEffectiveScore(round, game, pl, holeNum, relativeHcps);
        if (sc !== null) scoresB.push(sc);
      }

      if (
        scoresA.length === teamAIds.length &&
        scoresB.length === teamBIds.length
      ) {
        const bestA = Math.min(...scoresA);
        const bestB = Math.min(...scoresB);

        if (bestA < bestB) {
          winner = 'A';
          const diff = bestA - hole.par;
          if (diff <= -2) {
            scoreBonusMult = 3;
            scoreBonusLabel = 'Eagle 3×';
          } else if (diff === -1) {
            scoreBonusMult = 2;
            scoreBonusLabel = 'Birdie 2×';
          }
        } else if (bestB < bestA) {
          winner = 'B';
          const diff = bestB - hole.par;
          if (diff <= -2) {
            scoreBonusMult = 3;
            scoreBonusLabel = 'Eagle 3×';
          } else if (diff === -1) {
            scoreBonusMult = 2;
            scoreBonusLabel = 'Birdie 2×';
          }
        } else {
          winner = 'tie';
        }
      }
    }

    const effectiveUnitBet =
      Math.round(holeStartingBet * soloMult * scoreBonusMult * 100) / 100;
    // Pot = max(|TeamA|, |TeamB|) * effectiveUnitBet
    // Larger team pays/wins effectiveUnitBet each; smaller team splits the full pot evenly!
    // Example (5 players, 2v3, $2 bet): Pot = 3 * $2 = $6 -> 2-player team wins/loses $3 each, 3-player team wins/loses $2 each!
    const potTotal = Math.round(largerTeamSize * effectiveUnitBet * 100) / 100;
    const teamAWinPerPlayer =
      teamAIds.length > 0
        ? Math.round((potTotal / teamAIds.length) * 100) / 100
        : 0;
    const teamBWinPerPlayer =
      teamBIds.length > 0
        ? Math.round((potTotal / teamBIds.length) * 100) / 100
        : 0;

    if (winner === 'A') {
      for (const pid of teamAIds) moneyDeltaByPlayer[pid] = teamAWinPerPlayer;
      for (const pid of teamBIds) moneyDeltaByPlayer[pid] = -teamBWinPerPlayer;
    } else if (winner === 'B') {
      for (const pid of teamBIds) moneyDeltaByPlayer[pid] = teamBWinPerPlayer;
      for (const pid of teamAIds) moneyDeltaByPlayer[pid] = -teamAWinPerPlayer;
    }

    // Update running net for trailing-player Wolf calculation on later holes
    for (const [pid, delta] of Object.entries(moneyDeltaByPlayer)) {
      runningNet[pid] = Math.round(((runningNet[pid] ?? 0) + delta) * 100) / 100;
    }

    let summary = 'Pending Wolf/partner selection';
    if (teamsReady) {
      const bonusTag = scoreBonusLabel ? ` • ${scoreBonusLabel}` : '';
      const soloTag =
        mode === 'lone_wolf'
          ? ' • Lone Wolf 2×'
          : mode === 'pig'
          ? ' • PIG 2×'
          : '';
      if (winner === 'pending') {
        summary = `${teamALabel} vs ${teamBLabel} (Pot $${potTotal})${soloTag}`;
      } else if (winner === 'tie') {
        summary = `${teamALabel} vs ${teamBLabel}: Tied ($0, no carryover)`;
      } else if (winner === 'A') {
        summary = `${teamALabel} won (+$${teamAWinPerPlayer} ea)${soloTag}${bonusTag}`;
      } else {
        summary = `${teamBLabel} won (+$${teamBWinPerPlayer} ea)${soloTag}${bonusTag}`;
      }
    }

    results.push({
      holeNumber: holeNum,
      par: hole.par,
      isTrailingWolfHole,
      resolvedWolfId,
      autoSelectedWolf,
      needsWolfSelection,
      tiedTrailingIds,
      runningDefaultBet,
      holeStartingBet,
      isBetOverridden,
      isNewDefaultHere,
      event,
      mode,
      teamAIds,
      teamBIds,
      teamALabel,
      teamBLabel,
      soloMult,
      scoreBonusMult,
      scoreBonusLabel,
      effectiveUnitBet,
      potTotal,
      teamAWinPerPlayer,
      teamBWinPerPlayer,
      winner,
      moneyDeltaByPlayer,
      summary,
    });
  }

  return results;
}

export function evaluatePigAndWolf(
  round: RoundState,
  game: GameConfig
): GameStanding {
  const ordered = getOrderedParticipants(round, game);
  const settings = getPigWolfSettings(game, ordered.length);
  const allHoles = computeAllPigWolfHoles(round, game);

  const netMoneyByPlayer: Record<string, number> = {};
  const recordByPlayer: Record<
    string,
    { wins: number; losses: number; ties: number }
  > = {};

  for (const p of round.players) netMoneyByPlayer[p.id] = 0;
  for (const p of ordered) {
    recordByPlayer[p.id] = { wins: 0, losses: 0, ties: 0 };
  }

  const holeResults: HoleGameResult[] = [];
  let holesScored = 0;

  for (const h of allHoles) {
    if (h.winner === 'pending') continue;
    holesScored += 1;

    for (const [pid, delta] of Object.entries(h.moneyDeltaByPlayer)) {
      netMoneyByPlayer[pid] =
        Math.round(((netMoneyByPlayer[pid] ?? 0) + delta) * 100) / 100;
    }

    if (h.winner === 'tie') {
      for (const pid of [...h.teamAIds, ...h.teamBIds]) {
        if (recordByPlayer[pid]) recordByPlayer[pid].ties += 1;
      }
    } else {
      const winners = h.winner === 'A' ? h.teamAIds : h.teamBIds;
      const losers = h.winner === 'A' ? h.teamBIds : h.teamAIds;
      for (const pid of winners) {
        if (recordByPlayer[pid]) recordByPlayer[pid].wins += 1;
      }
      for (const pid of losers) {
        if (recordByPlayer[pid]) recordByPlayer[pid].losses += 1;
      }
    }

    holeResults.push({
      holeNumber: h.holeNumber,
      summary: h.summary,
      moneyDeltaByPlayer: h.moneyDeltaByPlayer,
    });
  }

  const sortedByMoney = [...ordered].sort(
    (a, b) => (netMoneyByPlayer[b.id] ?? 0) - (netMoneyByPlayer[a.id] ?? 0)
  );
  const leader = sortedByMoney[0];
  const leaderNet = leader ? netMoneyByPlayer[leader.id] ?? 0 : 0;

  const startHole = round.startingHole ?? 1;
  let statusHeadline = `Pick Wolf partner or Lone Wolf on Hole ${startHole}`;
  if (holesScored > 0) {
    statusHeadline =
      leader && leaderNet > 0
        ? `${leader.name} leads (+$${leaderNet}) thru ${holesScored}`
        : `All square thru ${holesScored} hole${holesScored === 1 ? '' : 's'}`;
  }

  const trailingNote =
    settings.rotationHolesBeforeTrailing < 18
      ? `Trailing Wolf H${settings.rotationHolesBeforeTrailing + 1}–18`
      : 'Rotation all 18';

  return {
    gameId: game.id,
    gameType: game.type,
    title: 'Pig & Wolf',
    subtitle: `$${game.baseStake} base • ${
      game.useHandicaps ? 'Net' : 'Gross'
    } • ${trailingNote} • Pig/Lone 2×`,
    holesScored,
    statusHeadline,
    rulesConfigured: true,
    rows: sortedByMoney.map((p) => {
      const rec = recordByPlayer[p.id] ?? { wins: 0, losses: 0, ties: 0 };
      return {
        playerId: p.id,
        playerName: p.name,
        pointsOrStatus: `${rec.wins}W-${rec.losses}L${
          rec.ties > 0 ? `-${rec.ties}T` : ''
        }`,
        netMoney: netMoneyByPlayer[p.id] ?? 0,
      };
    }),
    holeResults,
    netMoneyByPlayer,
  };
}
