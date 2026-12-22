import {
  getHole,
  getHolePlayIndex,
  getPreviousPlayedHole,
  getRoundHoleOrder,
} from '../../data/raccoonCreekCourse';
import { getPlayerNetScore, getRelativeHandicaps } from '../handicap';
import {
  GameConfig,
  GameStanding,
  HoleGameResult,
  Player,
  RoundState,
} from '../../types/golf';

export interface BankerSettings {
  /** Personal default starting bet ($) per player, keyed by playerId */
  playerBaseBets?: Record<string, number>;
}

export interface BankerHoleEvent {
  bankerId?: string;
  bankerPressed?: boolean; // 2x Double Back on Par 4/5, 3x Triple Back on Par 3
  playerPressedIds?: string[]; // 2x Double on Par 4/5, 3x Triple on Par 3
  declinedIds?: string[]; // On Holes 17 & 18, players who declined the Banker option
  /** Optional per-challenger starting bet override ($) on this hole */
  playerBetOverrides?: Record<string, number>;
  /** Legacy hole-level override fallback (kept for backward compatibility) */
  startingBetOverride?: number;
}

export interface TrailingPriorityEntry {
  playerId: string;
  playerName: string;
  netBeforeHole: number;
  declined: boolean;
}

export interface BankerHoleContext {
  holeNumber: number;
  playIndex: number; // 0..17 in round play order
  prevHoleNumber: number | null;
  isOpeningHole: boolean;
  isTrailingHole: boolean; // 17th or 18th hole played
  par: number;
  pressMultiplierValue: 2 | 3; // 2x Double on Par 4/5, 3x Triple on Par 3
  prevHoleLowScore: number | null;
  prevHoleLowScorerIds: string[];
  trailingPriority: TrailingPriorityEntry[];
  resolvedBankerId: string | null;
  autoSelectedFromPrevHole: boolean;
  needsSelectionPrompt: boolean;
  promptReason:
    | 'hole_1'
    | 'tied_prev_hole'
    | 'trailing_priority'
    | 'prev_unscored'
    | null;
  event: BankerHoleEvent;
}

export interface BankerMatchupResult {
  challengerId: string;
  challengerName: string;
  challengerColor: string;
  defaultBaseBet: number;
  startingBet: number;
  isBetOverridden: boolean;
  bankerScore: number | null;
  challengerScore: number | null;
  playerPressed: boolean;
  bankerPressed: boolean;
  playerMult: number;
  bankerMult: number;
  scoreBonusMult: number; // 1 = par+, 2 = birdie, 3 = eagle+
  scoreBonusLabel: string | null;
  effectiveStake: number;
  outcome: 'banker' | 'challenger' | 'tie' | 'pending';
  bankerDelta: number;
  challengerDelta: number;
}

export function getBankerSettings(game: GameConfig): BankerSettings {
  const raw = (game.settings ?? {}) as Partial<BankerSettings>;
  const playerBaseBets: Record<string, number> = {};
  if (raw.playerBaseBets && typeof raw.playerBaseBets === 'object') {
    for (const [pid, val] of Object.entries(raw.playerBaseBets)) {
      if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
        playerBaseBets[pid] = val;
      }
    }
  }
  return { playerBaseBets };
}

export function getPlayerBankerBaseBet(
  game: GameConfig,
  playerId: string
): number {
  const settings = getBankerSettings(game);
  const custom = settings.playerBaseBets?.[playerId];
  if (custom !== undefined && custom > 0) return custom;
  return game.baseStake > 0 ? game.baseStake : 2;
}

export function getBankerHoleEvent(
  round: RoundState,
  gameId: string,
  holeNumber: number
): BankerHoleEvent {
  const raw = round.holeEvents?.[holeNumber]?.[gameId];
  if (!raw || typeof raw !== 'object') return {};

  const playerBetOverrides: Record<string, number> = {};
  if (raw.playerBetOverrides && typeof raw.playerBetOverrides === 'object') {
    for (const [pid, val] of Object.entries(
      raw.playerBetOverrides as Record<string, unknown>
    )) {
      if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
        playerBetOverrides[pid] = val;
      }
    }
  }

  return {
    bankerId: typeof raw.bankerId === 'string' ? raw.bankerId : undefined,
    bankerPressed: Boolean(raw.bankerPressed),
    playerPressedIds: Array.isArray(raw.playerPressedIds)
      ? raw.playerPressedIds.filter((x): x is string => typeof x === 'string')
      : [],
    declinedIds: Array.isArray(raw.declinedIds)
      ? raw.declinedIds.filter((x): x is string => typeof x === 'string')
      : [],
    playerBetOverrides,
    startingBetOverride:
      typeof raw.startingBetOverride === 'number' &&
      Number.isFinite(raw.startingBetOverride) &&
      raw.startingBetOverride > 0
        ? raw.startingBetOverride
        : undefined,
  };
}

function getEffectiveScoreForGame(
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

function computeRunningNetBeforeHole(
  round: RoundState,
  game: GameConfig,
  targetHoleNumber: number
): Record<string, number> {
  const net: Record<string, number> = {};
  for (const p of round.players) {
    net[p.id] = 0;
  }
  const holeOrder = getRoundHoleOrder(round.startingHole);
  for (const h of holeOrder) {
    if (h === targetHoleNumber) break;
    const { moneyDeltaByPlayer } = computeBankerHoleMatchups(
      round,
      game,
      h,
      net
    );
    for (const [pid, delta] of Object.entries(moneyDeltaByPlayer)) {
      net[pid] = Math.round(((net[pid] ?? 0) + delta) * 100) / 100;
    }
  }
  return net;
}

/**
 * Determines who should be Banker on `holeNumber`:
 * - Hole 1: user selects (tee flip) or randomly assigns
 * - Holes 2-16: first person in with the lowest score on hole N-1
 *   - Solo low scorer -> auto-selected (can always be changed to any player)
 *   - Tied low scorers -> prompts user to pick who holed out first
 * - Holes 17-18: player down the most gets first option to be Banker;
 *   if they decline, option moves to 2nd most down, and so on.
 */
export function getBankerHoleContext(
  round: RoundState,
  game: GameConfig,
  holeNumber: number,
  priorNetByPlayer?: Record<string, number>
): BankerHoleContext {
  const hole = getHole(holeNumber);
  const playIndex = getHolePlayIndex(holeNumber, round.startingHole);
  const prevHoleNumber = getPreviousPlayedHole(holeNumber, round.startingHole);
  const isOpeningHole = playIndex === 0;
  const isTrailingHole = playIndex >= 16; // 17th & 18th holes played
  const pressMultiplierValue: 2 | 3 = hole.par === 3 ? 3 : 2;
  const event = getBankerHoleEvent(round, game.id, holeNumber);
  const participants = round.players.filter((p) =>
    game.participantIds.includes(p.id)
  );
  const relativeHcps = getRelativeHandicaps(participants);

  const validManual =
    event.bankerId && participants.some((p) => p.id === event.bankerId)
      ? event.bankerId
      : null;

  if (isOpeningHole) {
    return {
      holeNumber,
      playIndex,
      prevHoleNumber: null,
      isOpeningHole: true,
      isTrailingHole: false,
      par: hole.par,
      pressMultiplierValue,
      prevHoleLowScore: null,
      prevHoleLowScorerIds: [],
      trailingPriority: [],
      resolvedBankerId: validManual,
      autoSelectedFromPrevHole: false,
      needsSelectionPrompt: validManual === null,
      promptReason: validManual === null ? 'hole_1' : null,
      event,
    };
  }

  if (isTrailingHole) {
    const netBefore =
      priorNetByPlayer ?? computeRunningNetBeforeHole(round, game, holeNumber);
    const declinedSet = new Set(event.declinedIds ?? []);

    const trailingPriority: TrailingPriorityEntry[] = [...participants]
      .sort((a, b) => (netBefore[a.id] ?? 0) - (netBefore[b.id] ?? 0))
      .map((p) => ({
        playerId: p.id,
        playerName: p.name,
        netBeforeHole: netBefore[p.id] ?? 0,
        declined: declinedSet.has(p.id),
      }));

    return {
      holeNumber,
      playIndex,
      prevHoleNumber,
      isOpeningHole: false,
      isTrailingHole: true,
      par: hole.par,
      pressMultiplierValue,
      prevHoleLowScore: null,
      prevHoleLowScorerIds: [],
      trailingPriority,
      resolvedBankerId: validManual,
      autoSelectedFromPrevHole: false,
      needsSelectionPrompt: validManual === null,
      promptReason: validManual === null ? 'trailing_priority' : null,
      event,
    };
  }

  const prevHole = prevHoleNumber!;
  const prevScores: { playerId: string; score: number }[] = [];
  for (const p of participants) {
    const s = getEffectiveScoreForGame(round, game, p, prevHole, relativeHcps);
    if (s !== null) {
      prevScores.push({ playerId: p.id, score: s });
    }
  }

  const allPrevScored =
    participants.length > 0 && prevScores.length === participants.length;

  let prevHoleLowScore: number | null = null;
  let prevHoleLowScorerIds: string[] = [];

  if (allPrevScored) {
    prevHoleLowScore = Math.min(...prevScores.map((x) => x.score));
    prevHoleLowScorerIds = prevScores
      .filter((x) => x.score === prevHoleLowScore)
      .map((x) => x.playerId);
  }

  if (validManual) {
    return {
      holeNumber,
      playIndex,
      prevHoleNumber,
      isOpeningHole: false,
      isTrailingHole: false,
      par: hole.par,
      pressMultiplierValue,
      prevHoleLowScore,
      prevHoleLowScorerIds,
      trailingPriority: [],
      resolvedBankerId: validManual,
      autoSelectedFromPrevHole: false,
      needsSelectionPrompt: false,
      promptReason: null,
      event,
    };
  }

  if (allPrevScored && prevHoleLowScorerIds.length === 1) {
    return {
      holeNumber,
      playIndex,
      prevHoleNumber,
      isOpeningHole: false,
      isTrailingHole: false,
      par: hole.par,
      pressMultiplierValue,
      prevHoleLowScore,
      prevHoleLowScorerIds,
      trailingPriority: [],
      resolvedBankerId: prevHoleLowScorerIds[0],
      autoSelectedFromPrevHole: true,
      needsSelectionPrompt: false,
      promptReason: null,
      event,
    };
  }

  if (allPrevScored && prevHoleLowScorerIds.length > 1) {
    return {
      holeNumber,
      playIndex,
      prevHoleNumber,
      isOpeningHole: false,
      isTrailingHole: false,
      par: hole.par,
      pressMultiplierValue,
      prevHoleLowScore,
      prevHoleLowScorerIds,
      trailingPriority: [],
      resolvedBankerId: null,
      autoSelectedFromPrevHole: false,
      needsSelectionPrompt: true,
      promptReason: 'tied_prev_hole',
      event,
    };
  }

  return {
    holeNumber,
    playIndex,
    prevHoleNumber,
    isOpeningHole: false,
    isTrailingHole: false,
    par: hole.par,
    pressMultiplierValue,
    prevHoleLowScore: null,
    prevHoleLowScorerIds: [],
    trailingPriority: [],
    resolvedBankerId: null,
    autoSelectedFromPrevHole: false,
    needsSelectionPrompt: true,
    promptReason: 'prev_unscored',
    event,
  };
}

function getScoreBonus(
  winningScore: number,
  par: number
): { mult: number; label: string | null } {
  const diff = winningScore - par;
  if (diff <= -2) {
    return { mult: 3, label: 'Eagle (3×)' };
  }
  if (diff === -1) {
    return { mult: 2, label: 'Birdie (2×)' };
  }
  return { mult: 1, label: null };
}

export function computeBankerHoleMatchups(
  round: RoundState,
  game: GameConfig,
  holeNumber: number,
  priorNetByPlayer?: Record<string, number>
): {
  context: BankerHoleContext;
  matchups: BankerMatchupResult[];
  bankerNetOnHole: number;
  moneyDeltaByPlayer: Record<string, number>;
} {
  const context = getBankerHoleContext(
    round,
    game,
    holeNumber,
    priorNetByPlayer
  );
  const participants = round.players.filter((p) =>
    game.participantIds.includes(p.id)
  );
  const relativeHcps = getRelativeHandicaps(participants);

  const moneyDeltaByPlayer: Record<string, number> = {};
  for (const p of round.players) {
    moneyDeltaByPlayer[p.id] = 0;
  }

  if (!context.resolvedBankerId) {
    return {
      context,
      matchups: [],
      bankerNetOnHole: 0,
      moneyDeltaByPlayer,
    };
  }

  const banker = participants.find((p) => p.id === context.resolvedBankerId);
  if (!banker) {
    return {
      context,
      matchups: [],
      bankerNetOnHole: 0,
      moneyDeltaByPlayer,
    };
  }

  const bankerScore = getEffectiveScoreForGame(
    round,
    game,
    banker,
    holeNumber,
    relativeHcps
  );
  const bankerPressed = Boolean(context.event.bankerPressed);
  const bankerMult = bankerPressed ? context.pressMultiplierValue : 1;
  const pressedSet = new Set(context.event.playerPressedIds ?? []);

  const matchups: BankerMatchupResult[] = [];
  let bankerNetOnHole = 0;

  for (const challenger of participants) {
    if (challenger.id === banker.id) continue;

    const defaultBaseBet = getPlayerBankerBaseBet(game, challenger.id);
    const perPlayerOverride =
      context.event.playerBetOverrides?.[challenger.id];
    const resolvedOverride =
      perPlayerOverride !== undefined
        ? perPlayerOverride
        : context.event.startingBetOverride;
    const startingBet =
      resolvedOverride !== undefined && resolvedOverride > 0
        ? resolvedOverride
        : defaultBaseBet;
    const isBetOverridden =
      perPlayerOverride !== undefined &&
      Math.abs(perPlayerOverride - defaultBaseBet) > 0.001;

    const challengerScore = getEffectiveScoreForGame(
      round,
      game,
      challenger,
      holeNumber,
      relativeHcps
    );
    const playerPressed = pressedSet.has(challenger.id);
    const playerMult = playerPressed ? context.pressMultiplierValue : 1;

    let outcome: BankerMatchupResult['outcome'] = 'pending';
    let scoreBonusMult = 1;
    let scoreBonusLabel: string | null = null;
    let bankerDelta = 0;
    let challengerDelta = 0;

    if (bankerScore !== null && challengerScore !== null) {
      if (bankerScore < challengerScore) {
        outcome = 'banker';
        const bonus = getScoreBonus(bankerScore, context.par);
        scoreBonusMult = bonus.mult;
        scoreBonusLabel = bonus.label;
        const wager =
          Math.round(
            startingBet * playerMult * bankerMult * scoreBonusMult * 100
          ) / 100;
        bankerDelta = wager;
        challengerDelta = -wager;
      } else if (challengerScore < bankerScore) {
        outcome = 'challenger';
        const bonus = getScoreBonus(challengerScore, context.par);
        scoreBonusMult = bonus.mult;
        scoreBonusLabel = bonus.label;
        const wager =
          Math.round(
            startingBet * playerMult * bankerMult * scoreBonusMult * 100
          ) / 100;
        bankerDelta = -wager;
        challengerDelta = wager;
      } else {
        outcome = 'tie';
      }
    }

    const effectiveStake =
      Math.round(
        startingBet * playerMult * bankerMult * scoreBonusMult * 100
      ) / 100;

    bankerNetOnHole = Math.round((bankerNetOnHole + bankerDelta) * 100) / 100;
    moneyDeltaByPlayer[banker.id] =
      Math.round((moneyDeltaByPlayer[banker.id] + bankerDelta) * 100) / 100;
    moneyDeltaByPlayer[challenger.id] =
      Math.round((moneyDeltaByPlayer[challenger.id] + challengerDelta) * 100) /
      100;

    matchups.push({
      challengerId: challenger.id,
      challengerName: challenger.name,
      challengerColor: challenger.color,
      defaultBaseBet,
      startingBet,
      isBetOverridden,
      bankerScore,
      challengerScore,
      playerPressed,
      bankerPressed,
      playerMult,
      bankerMult,
      scoreBonusMult,
      scoreBonusLabel,
      effectiveStake,
      outcome,
      bankerDelta,
      challengerDelta,
    });
  }

  return {
    context,
    matchups,
    bankerNetOnHole,
    moneyDeltaByPlayer,
  };
}

export function evaluateBanker(
  round: RoundState,
  game: GameConfig
): GameStanding {
  const participants = round.players.filter((p) =>
    game.participantIds.includes(p.id)
  );
  const netMoneyByPlayer: Record<string, number> = {};
  const recordByPlayer: Record<
    string,
    { wins: number; losses: number; ties: number; timesBanker: number }
  > = {};

  for (const p of round.players) {
    netMoneyByPlayer[p.id] = 0;
  }
  for (const p of participants) {
    recordByPlayer[p.id] = { wins: 0, losses: 0, ties: 0, timesBanker: 0 };
  }

  const holeResults: HoleGameResult[] = [];
  let holesScored = 0;

  const holeOrder = getRoundHoleOrder(round.startingHole);
  for (const holeNum of holeOrder) {
    const priorSnapshot = { ...netMoneyByPlayer };
    const { context, matchups, bankerNetOnHole, moneyDeltaByPlayer } =
      computeBankerHoleMatchups(round, game, holeNum, priorSnapshot);

    if (!context.resolvedBankerId) continue;

    const completedMatchups = matchups.filter((m) => m.outcome !== 'pending');
    if (completedMatchups.length === 0) continue;

    if (completedMatchups.length === matchups.length) {
      holesScored += 1;
    }

    const bankerId = context.resolvedBankerId;
    const bankerName =
      participants.find((p) => p.id === bankerId)?.name ?? 'Banker';
    if (recordByPlayer[bankerId]) {
      recordByPlayer[bankerId].timesBanker += 1;
    }

    for (const m of completedMatchups) {
      if (m.outcome === 'banker') {
        recordByPlayer[bankerId].wins += 1;
        recordByPlayer[m.challengerId].losses += 1;
      } else if (m.outcome === 'challenger') {
        recordByPlayer[bankerId].losses += 1;
        recordByPlayer[m.challengerId].wins += 1;
      } else if (m.outcome === 'tie') {
        recordByPlayer[bankerId].ties += 1;
        recordByPlayer[m.challengerId].ties += 1;
      }
    }

    for (const [pid, delta] of Object.entries(moneyDeltaByPlayer)) {
      netMoneyByPlayer[pid] =
        Math.round(((netMoneyByPlayer[pid] ?? 0) + delta) * 100) / 100;
    }

    const matchupNotes = completedMatchups.map((m) => {
      const oppName = m.challengerName.split(' ')[0];
      if (m.outcome === 'tie') return `vs ${oppName}: Push`;
      const parts = [`$${m.startingBet}`];
      if (m.playerPressed) parts.push(`${m.playerMult}× ${oppName}`);
      if (m.bankerPressed) parts.push(`${m.bankerMult}× Banker`);
      if (m.scoreBonusLabel) parts.push(m.scoreBonusLabel);
      const winnerLabel =
        m.outcome === 'banker'
          ? `${bankerName.split(' ')[0]} +$${m.bankerDelta}`
          : `${oppName} +$${m.challengerDelta}`;
      return `vs ${oppName} (${parts.join(' × ')} → ${winnerLabel})`;
    });
    const netLabel =
      bankerNetOnHole > 0
        ? `+$${bankerNetOnHole}`
        : bankerNetOnHole < 0
        ? `-$${Math.abs(bankerNetOnHole)}`
        : '$0';

    holeResults.push({
      holeNumber: holeNum,
      summary: `${bankerName} Banker (${netLabel}) — ${matchupNotes.join('; ')}`,
      moneyDeltaByPlayer,
    });
  }

  const sortedByMoney = [...participants].sort(
    (a, b) => (netMoneyByPlayer[b.id] ?? 0) - (netMoneyByPlayer[a.id] ?? 0)
  );
  const leader = sortedByMoney[0];
  const leaderNet = leader ? netMoneyByPlayer[leader.id] ?? 0 : 0;

  const startHole = round.startingHole ?? 1;
  let statusHeadline = `Pick Hole ${startHole} Banker to start action`;
  if (holesScored > 0) {
    statusHeadline =
      leader && leaderNet > 0
        ? `${leader.name} leads (+$${leaderNet}) thru ${holesScored}`
        : `All square thru ${holesScored} hole${holesScored === 1 ? '' : 's'}`;
  } else {
    const openCtx = getBankerHoleContext(round, game, startHole);
    if (openCtx.resolvedBankerId) {
      const bName =
        participants.find((p) => p.id === openCtx.resolvedBankerId)?.name ??
        'Banker';
      statusHeadline = `${bName} is Banker on Hole ${startHole} • Enter scores`;
    }
  }

  const baseBetsSummary = participants
    .map((p) => `${p.name.split(' ')[0]} $${getPlayerBankerBaseBet(game, p.id)}`)
    .join(', ');

  return {
    gameId: game.id,
    gameType: game.type,
    title: 'Banker',
    subtitle: `${game.useHandicaps ? 'Net' : 'Gross'} • Base: ${baseBetsSummary}`,
    holesScored,
    statusHeadline,
    rulesConfigured: true,
    rows: sortedByMoney.map((p) => {
      const rec = recordByPlayer[p.id];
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
