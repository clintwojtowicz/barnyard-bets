import { getRoundHoleOrder } from '../../data/raccoonCreekCourse';
import { getPlayerNetScore, getRelativeHandicaps } from '../handicap';
import {
  GameConfig,
  GameStanding,
  GameSubSection,
  HoleGameResult,
  Player,
  RoundState,
} from '../../types/golf';

export type MatchPlayFormat = 'nassau' | 'overall_only';
export type AutoPressTarget = 'nine' | 'overall' | 'both';
export type PressScope = 'front' | 'back' | 'overall';

export interface ManualPress {
  id: string;
  matchKey: string;
  scope: PressScope;
  startHole: number;
  stake: number;
}

export interface MatchPlaySettings {
  format: MatchPlayFormat;
  frontStake: number;
  backStake: number;
  overallStake: number;
  autoPressEnabled: boolean;
  autoPressTarget: AutoPressTarget;
  individualMode: 'round_robin' | 'custom';
  customPairings: [string, string][];
  breakTiesWithSecondBall: boolean;
}

export interface MatchSide {
  label: string;
  shortLabel: string;
  playerIds: string[];
}

export interface MatchDefinition {
  key: string;
  sideA: MatchSide;
  sideB: MatchSide;
}

export interface SubMatchResult {
  id: string;
  matchKey: string;
  scope: PressScope;
  kind: 'base' | 'auto_press' | 'manual_press';
  label: string;
  holeSequence: number[];
  startHole: number;
  endHole: number;
  stake: number;
  margin: number; // >0 = Side A up, <0 = Side B up, 0 = AS
  holesPlayed: number;
  holesRemaining: number;
  closedOnHole: number | null;
  lastPlayedHole: number | null;
  isSettled: boolean;
  statusText: string;
  winnerSide: 'A' | 'B' | 'tie' | 'pending';
  payoutPerPlayer: number; // positive = Side A wins from Side B, negative = Side B wins from Side A
  attributionHole: number | null;
}

export interface EvaluatedMatchup {
  match: MatchDefinition;
  holeOutcomes: Record<
    number,
    {
      winner: 'A' | 'B' | 'tie' | 'pending';
      usedSecondBall: boolean;
      sideAScoreText: string;
      sideBScoreText: string;
    }
  >;
  subMatches: SubMatchResult[];
  netByPlayer: Record<string, number>;
}

export function getMatchPlaySettings(game: GameConfig): MatchPlaySettings {
  const s = (game.settings ?? {}) as Partial<MatchPlaySettings>;
  const fallbackStake = game.baseStake > 0 ? game.baseStake : 10;
  return {
    format: s.format === 'overall_only' ? 'overall_only' : 'nassau',
    frontStake:
      typeof s.frontStake === 'number' && s.frontStake >= 0
        ? s.frontStake
        : fallbackStake,
    backStake:
      typeof s.backStake === 'number' && s.backStake >= 0
        ? s.backStake
        : fallbackStake,
    overallStake:
      typeof s.overallStake === 'number' && s.overallStake >= 0
        ? s.overallStake
        : fallbackStake,
    autoPressEnabled: Boolean(s.autoPressEnabled),
    autoPressTarget:
      s.autoPressTarget === 'overall' || s.autoPressTarget === 'both'
        ? s.autoPressTarget
        : 'nine',
    individualMode:
      s.individualMode === 'custom' ? 'custom' : 'round_robin',
    customPairings: Array.isArray(s.customPairings)
      ? s.customPairings.filter(
          (pair): pair is [string, string] =>
            Array.isArray(pair) &&
            pair.length === 2 &&
            typeof pair[0] === 'string' &&
            typeof pair[1] === 'string'
        )
      : [],
    breakTiesWithSecondBall: Boolean(s.breakTiesWithSecondBall),
  };
}

export function getManualPressesForHole(
  round: RoundState,
  gameId: string,
  holeNumber: number
): ManualPress[] {
  const raw = round.holeEvents?.[holeNumber]?.[gameId];
  if (!raw || typeof raw !== 'object') return [];
  const list = raw.manualPresses;
  if (!Array.isArray(list)) return [];
  return list.filter(
    (item): item is ManualPress =>
      Boolean(item) &&
      typeof item === 'object' &&
      typeof (item as ManualPress).id === 'string' &&
      typeof (item as ManualPress).matchKey === 'string' &&
      typeof (item as ManualPress).startHole === 'number'
  );
}

export function getAllManualPresses(
  round: RoundState,
  gameId: string
): ManualPress[] {
  const all: ManualPress[] = [];
  for (let h = 1; h <= 18; h += 1) {
    all.push(...getManualPressesForHole(round, gameId, h));
  }
  return all;
}

export function getAllPossiblePairs(players: Player[]): [Player, Player][] {
  const pairs: [Player, Player][] = [];
  for (let i = 0; i < players.length; i += 1) {
    for (let j = i + 1; j < players.length; j += 1) {
      pairs.push([players[i], players[j]]);
    }
  }
  return pairs;
}

export function makePairKey(idA: string, idB: string): string {
  return idA < idB ? `${idA}__${idB}` : `${idB}__${idA}`;
}

export function getMatchDefinitions(
  round: RoundState,
  game: GameConfig
): MatchDefinition[] {
  const participants = round.players.filter((p) =>
    game.participantIds.includes(p.id)
  );
  const byId = new Map(participants.map((p) => [p.id, p]));

  if (game.type === 'match_play_2v2') {
    const teamAIds = (game.teams?.teamA ?? []).filter((id) => byId.has(id));
    const teamBIds = (game.teams?.teamB ?? []).filter((id) => byId.has(id));
    if (teamAIds.length !== 2 || teamBIds.length !== 2) {
      if (participants.length < 4) return [];
      const a0 = participants[0];
      const a1 = participants[1];
      const b0 = participants[2];
      const b1 = participants[3];
      return [
        {
          key: '2v2',
          sideA: {
            label: `${a0.name} & ${a1.name}`,
            shortLabel: `${a0.name.split(' ')[0]}/${a1.name.split(' ')[0]}`,
            playerIds: [a0.id, a1.id],
          },
          sideB: {
            label: `${b0.name} & ${b1.name}`,
            shortLabel: `${b0.name.split(' ')[0]}/${b1.name.split(' ')[0]}`,
            playerIds: [b0.id, b1.id],
          },
        },
      ];
    }

    const aPlayers = teamAIds.map((id) => byId.get(id)!);
    const bPlayers = teamBIds.map((id) => byId.get(id)!);
    return [
      {
        key: '2v2',
        sideA: {
          label: `${aPlayers[0].name} & ${aPlayers[1].name}`,
          shortLabel: `${aPlayers[0].name.split(' ')[0]}/${aPlayers[1].name.split(' ')[0]}`,
          playerIds: teamAIds,
        },
        sideB: {
          label: `${bPlayers[0].name} & ${bPlayers[1].name}`,
          shortLabel: `${bPlayers[0].name.split(' ')[0]}/${bPlayers[1].name.split(' ')[0]}`,
          playerIds: teamBIds,
        },
      },
    ];
  }

  // Individual Match Play
  const settings = getMatchPlaySettings(game);
  if (settings.individualMode === 'custom') {
    const seen = new Set<string>();
    const defs: MatchDefinition[] = [];
    for (const [idA, idB] of settings.customPairings) {
      const pA = byId.get(idA);
      const pB = byId.get(idB);
      if (!pA || !pB || pA.id === pB.id) continue;
      const key = makePairKey(pA.id, pB.id);
      if (seen.has(key)) continue;
      seen.add(key);
      defs.push({
        key,
        sideA: {
          label: pA.name,
          shortLabel: pA.name.split(' ')[0],
          playerIds: [pA.id],
        },
        sideB: {
          label: pB.name,
          shortLabel: pB.name.split(' ')[0],
          playerIds: [pB.id],
        },
      });
    }
    return defs;
  }

  // Round Robin: every pair of participants
  return getAllPossiblePairs(participants).map(([pA, pB]) => ({
    key: makePairKey(pA.id, pB.id),
    sideA: {
      label: pA.name,
      shortLabel: pA.name.split(' ')[0],
      playerIds: [pA.id],
    },
    sideB: {
      label: pB.name,
      shortLabel: pB.name.split(' ')[0],
      playerIds: [pB.id],
    },
  }));
}

function getEffectiveHoleScore(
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

function formatSubMatchStatus(
  sideAShort: string,
  sideBShort: string,
  margin: number,
  holesPlayed: number,
  holesRemaining: number,
  closedOnHole: number | null
): string {
  if (holesPlayed === 0) return 'Not started';
  if (margin === 0) {
    return holesRemaining === 0 ? 'Halved (AS)' : 'AS';
  }
  const leader = margin > 0 ? sideAShort : sideBShort;
  const up = Math.abs(margin);

  if (closedOnHole !== null) {
    if (holesRemaining > 0) {
      return `${leader} ${up}&${holesRemaining}`;
    }
    return `${leader} ${up} UP (Final)`;
  }

  if (holesRemaining === 0) {
    return `${leader} ${up} UP (Final)`;
  }
  if (up === holesRemaining) {
    return `${leader} ${up} UP (Dormie)`;
  }
  return `${leader} ${up} UP`;
}

function evaluateSingleSubMatch(
  params: {
    id: string;
    matchKey: string;
    scope: PressScope;
    kind: 'base' | 'auto_press' | 'manual_press';
    label: string;
    holeSequence: number[];
    stake: number;
    sideAShort: string;
    sideBShort: string;
    allowAutoPress: boolean;
  },
  holeOutcomes: Record<number, { winner: 'A' | 'B' | 'tie' | 'pending' }>,
  autoPressCounter: { count: number }
): SubMatchResult[] {
  const results: SubMatchResult[] = [];
  const seq = params.holeSequence;
  if (seq.length === 0) return results;

  const startHole = seq[0];
  const endHole = seq[seq.length - 1];
  let margin = 0;
  let holesPlayed = 0;
  let lastPlayedHole: number | null = null;
  let closedOnHole: number | null = null;
  let closedAtIdx: number | null = null;
  let autoPressTriggerIdx: number | null = null;

  const totalHolesInSegment = seq.length;

  for (let idx = 0; idx < seq.length; idx += 1) {
    const h = seq[idx];
    const outcome = holeOutcomes[h]?.winner ?? 'pending';
    if (outcome === 'pending') continue;

    holesPlayed += 1;
    lastPlayedHole = h;

    if (outcome === 'A') margin += 1;
    else if (outcome === 'B') margin -= 1;

    const remainingAfterH = seq.length - 1 - idx;

    // Trigger auto-press when first reaching 2 down with at least 1 hole left
    if (
      params.allowAutoPress &&
      autoPressTriggerIdx === null &&
      Math.abs(margin) >= 2 &&
      remainingAfterH > 0
    ) {
      autoPressTriggerIdx = idx;
    }

    // Detect mathematical close-out
    if (Math.abs(margin) > remainingAfterH) {
      closedOnHole = h;
      closedAtIdx = idx;
      break;
    }
  }

  const holesRemaining =
    closedAtIdx !== null
      ? seq.length - 1 - closedAtIdx
      : totalHolesInSegment - holesPlayed;

  const statusText = formatSubMatchStatus(
    params.sideAShort,
    params.sideBShort,
    margin,
    holesPlayed,
    holesRemaining,
    closedOnHole
  );

  const isSettled =
    closedOnHole !== null ||
    (holesPlayed === totalHolesInSegment && holesRemaining === 0);

  let winnerSide: SubMatchResult['winnerSide'] = 'pending';
  let payoutPerPlayer = 0;
  if (holesPlayed > 0) {
    if (margin > 0) {
      winnerSide = 'A';
      payoutPerPlayer = isSettled ? params.stake : 0;
    } else if (margin < 0) {
      winnerSide = 'B';
      payoutPerPlayer = isSettled ? -params.stake : 0;
    } else {
      winnerSide = 'tie';
      payoutPerPlayer = 0;
    }
  }

  results.push({
    id: params.id,
    matchKey: params.matchKey,
    scope: params.scope,
    kind: params.kind,
    label: params.label,
    holeSequence: seq,
    startHole,
    endHole,
    stake: params.stake,
    margin,
    holesPlayed,
    holesRemaining,
    closedOnHole,
    lastPlayedHole,
    isSettled,
    statusText,
    winnerSide,
    payoutPerPlayer,
    attributionHole: isSettled ? closedOnHole ?? lastPlayedHole : null,
  });

  // Cascade auto-press starting on the very next hole in the sequence
  if (autoPressTriggerIdx !== null && autoPressTriggerIdx < seq.length - 1) {
    autoPressCounter.count += 1;
    const childSeq = seq.slice(autoPressTriggerIdx + 1);
    const scopeName =
      params.scope === 'front'
        ? 'Front'
        : params.scope === 'back'
        ? 'Back'
        : 'Overall';
    const childResults = evaluateSingleSubMatch(
      {
        ...params,
        id: `${params.id}_auto_${autoPressCounter.count}`,
        kind: 'auto_press',
        label: `${scopeName} Auto Press (H${childSeq[0]}–${childSeq[childSeq.length - 1]})`,
        holeSequence: childSeq,
      },
      holeOutcomes,
      autoPressCounter
    );
    results.push(...childResults);
  }

  return results;
}

export function evaluateMatchPlayMatchups(
  round: RoundState,
  game: GameConfig
): EvaluatedMatchup[] {
  const settings = getMatchPlaySettings(game);
  const matches = getMatchDefinitions(round, game);
  const allManualPresses = getAllManualPresses(round, game.id);
  const playersById = new Map(round.players.map((p) => [p.id, p]));

  const evaluated: EvaluatedMatchup[] = [];

  for (const match of matches) {
    const matchPlayerIds = [
      ...match.sideA.playerIds,
      ...match.sideB.playerIds,
    ];
    const matchPlayers = matchPlayerIds
      .map((id) => playersById.get(id))
      .filter((p): p is Player => Boolean(p));
    const relativeHcps = getRelativeHandicaps(matchPlayers);

    // Compute hole-by-hole winner for this matchup
    const holeOutcomes: EvaluatedMatchup['holeOutcomes'] = {};

    for (let h = 1; h <= 18; h += 1) {
      const aScores: number[] = [];
      const bScores: number[] = [];

      for (const pid of match.sideA.playerIds) {
        const pl = playersById.get(pid);
        if (!pl) continue;
        const sc = getEffectiveHoleScore(round, game, pl, h, relativeHcps);
        if (sc !== null) aScores.push(sc);
      }
      for (const pid of match.sideB.playerIds) {
        const pl = playersById.get(pid);
        if (!pl) continue;
        const sc = getEffectiveHoleScore(round, game, pl, h, relativeHcps);
        if (sc !== null) bScores.push(sc);
      }

      if (
        aScores.length !== match.sideA.playerIds.length ||
        bScores.length !== match.sideB.playerIds.length
      ) {
        holeOutcomes[h] = {
          winner: 'pending',
          usedSecondBall: false,
          sideAScoreText: '–',
          sideBScoreText: '–',
        };
        continue;
      }

      aScores.sort((x, y) => x - y);
      bScores.sort((x, y) => x - y);

      let winner: 'A' | 'B' | 'tie' = 'tie';
      let usedSecondBall = false;

      if (aScores[0] < bScores[0]) {
        winner = 'A';
      } else if (bScores[0] < aScores[0]) {
        winner = 'B';
      } else if (
        game.type === 'match_play_2v2' &&
        settings.breakTiesWithSecondBall &&
        aScores.length >= 2 &&
        bScores.length >= 2
      ) {
        if (aScores[1] < bScores[1]) {
          winner = 'A';
          usedSecondBall = true;
        } else if (bScores[1] < aScores[1]) {
          winner = 'B';
          usedSecondBall = true;
        }
      }

      holeOutcomes[h] = {
        winner,
        usedSecondBall,
        sideAScoreText: aScores.join('/'),
        sideBScoreText: bScores.join('/'),
      };
    }

    const subMatches: SubMatchResult[] = [];
    const allowNineAuto =
      settings.autoPressEnabled &&
      (settings.autoPressTarget === 'nine' ||
        settings.autoPressTarget === 'both');
    const allowOverallAuto =
      settings.autoPressEnabled &&
      (settings.autoPressTarget === 'overall' ||
        settings.autoPressTarget === 'both');

    const roundOrder = getRoundHoleOrder(round.startingHole);
    const frontSeq = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    const backSeq = [10, 11, 12, 13, 14, 15, 16, 17, 18];

    if (settings.format === 'nassau') {
      subMatches.push(
        ...evaluateSingleSubMatch(
          {
            id: `${match.key}_front`,
            matchKey: match.key,
            scope: 'front',
            kind: 'base',
            label: 'Front 9',
            holeSequence: frontSeq,
            stake: settings.frontStake,
            sideAShort: match.sideA.shortLabel,
            sideBShort: match.sideB.shortLabel,
            allowAutoPress: allowNineAuto,
          },
          holeOutcomes,
          { count: 0 }
        )
      );

      subMatches.push(
        ...evaluateSingleSubMatch(
          {
            id: `${match.key}_back`,
            matchKey: match.key,
            scope: 'back',
            kind: 'base',
            label: 'Back 9',
            holeSequence: backSeq,
            stake: settings.backStake,
            sideAShort: match.sideA.shortLabel,
            sideBShort: match.sideB.shortLabel,
            allowAutoPress: allowNineAuto,
          },
          holeOutcomes,
          { count: 0 }
        )
      );
    }

    // Overall 18 follows the actual round play order (e.g. 10..18 then 1..9)
    subMatches.push(
      ...evaluateSingleSubMatch(
        {
          id: `${match.key}_overall`,
          matchKey: match.key,
          scope: 'overall',
          kind: 'base',
          label: 'Overall 18',
          holeSequence: roundOrder,
          stake: settings.overallStake,
          sideAShort: match.sideA.shortLabel,
          sideBShort: match.sideB.shortLabel,
          allowAutoPress: allowOverallAuto,
        },
        holeOutcomes,
        { count: 0 }
      )
    );

    // Add Manual Presses for this matchup
    const manualForMatch = allManualPresses.filter(
      (mp) => mp.matchKey === match.key
    );
    manualForMatch.forEach((mp, idx) => {
      const baseSeq =
        mp.scope === 'front'
          ? frontSeq
          : mp.scope === 'back'
          ? backSeq
          : roundOrder;
      const startIdx = baseSeq.indexOf(mp.startHole);
      if (startIdx < 0) return;
      const pressSeq = baseSeq.slice(startIdx);
      const scopeName =
        mp.scope === 'front'
          ? 'Front'
          : mp.scope === 'back'
          ? 'Back'
          : 'Overall';
      subMatches.push(
        ...evaluateSingleSubMatch(
          {
            id: mp.id,
            matchKey: match.key,
            scope: mp.scope,
            kind: 'manual_press',
            label: `${scopeName} Press #${idx + 1} (H${pressSeq[0]}–${pressSeq[pressSeq.length - 1]})`,
            holeSequence: pressSeq,
            stake: mp.stake,
            sideAShort: match.sideA.shortLabel,
            sideBShort: match.sideB.shortLabel,
            allowAutoPress:
              mp.scope === 'overall' ? allowOverallAuto : allowNineAuto,
          },
          holeOutcomes,
          { count: 0 }
        )
      );
    });

    const netByPlayer: Record<string, number> = {};
    for (const pid of matchPlayerIds) netByPlayer[pid] = 0;

    for (const sm of subMatches) {
      if (sm.payoutPerPlayer === 0) continue;
      for (const pid of match.sideA.playerIds) {
        netByPlayer[pid] =
          Math.round((netByPlayer[pid] + sm.payoutPerPlayer) * 100) / 100;
      }
      for (const pid of match.sideB.playerIds) {
        netByPlayer[pid] =
          Math.round((netByPlayer[pid] - sm.payoutPerPlayer) * 100) / 100;
      }
    }

    evaluated.push({
      match,
      holeOutcomes,
      subMatches,
      netByPlayer,
    });
  }

  return evaluated;
}

export function evaluateMatchPlay(
  round: RoundState,
  game: GameConfig
): GameStanding {
  const settings = getMatchPlaySettings(game);
  const participants = round.players.filter((p) =>
    game.participantIds.includes(p.id)
  );
  const matchups = evaluateMatchPlayMatchups(round, game);

  const netMoneyByPlayer: Record<string, number> = {};
  for (const p of round.players) netMoneyByPlayer[p.id] = 0;

  const betsWonByPlayer: Record<string, { won: number; lost: number; tied: number }> =
    {};
  for (const p of participants) {
    betsWonByPlayer[p.id] = { won: 0, lost: 0, tied: 0 };
  }

  // Track hole-by-hole zero-sum audit entries (attributing each bet to its deciding/latest hole)
  const auditByHole = new Map<
    number,
    { deltas: Record<string, number>; notes: string[] }
  >();

  const ensureHoleEntry = (holeNum: number) => {
    let entry = auditByHole.get(holeNum);
    if (!entry) {
      const deltas: Record<string, number> = {};
      for (const p of round.players) deltas[p.id] = 0;
      entry = { deltas, notes: [] };
      auditByHole.set(holeNum, entry);
    }
    return entry;
  };

  let maxHolesScored = 0;

  for (const ev of matchups) {
    for (const [pid, amount] of Object.entries(ev.netByPlayer)) {
      netMoneyByPlayer[pid] =
        Math.round(((netMoneyByPlayer[pid] ?? 0) + amount) * 100) / 100;
    }

    let matchHolesScored = 0;
    for (let h = 1; h <= 18; h += 1) {
      if (ev.holeOutcomes[h]?.winner !== 'pending') {
        matchHolesScored += 1;
        // Ensure scored holes appear in the audit table even when no bet settles on that hole ($0)
        ensureHoleEntry(h);
      }
    }
    if (matchHolesScored > maxHolesScored) {
      maxHolesScored = matchHolesScored;
    }

    for (const sm of ev.subMatches) {
      if (!sm.isSettled) continue;

      if (sm.winnerSide === 'A') {
        for (const pid of ev.match.sideA.playerIds) betsWonByPlayer[pid].won += 1;
        for (const pid of ev.match.sideB.playerIds) betsWonByPlayer[pid].lost += 1;
      } else if (sm.winnerSide === 'B') {
        for (const pid of ev.match.sideB.playerIds) betsWonByPlayer[pid].won += 1;
        for (const pid of ev.match.sideA.playerIds) betsWonByPlayer[pid].lost += 1;
      } else if (sm.winnerSide === 'tie') {
        for (const pid of [
          ...ev.match.sideA.playerIds,
          ...ev.match.sideB.playerIds,
        ]) {
          betsWonByPlayer[pid].tied += 1;
        }
      }

      if (sm.attributionHole !== null && sm.payoutPerPlayer !== 0) {
        const entry = ensureHoleEntry(sm.attributionHole);
        for (const pid of ev.match.sideA.playerIds) {
          entry.deltas[pid] =
            Math.round((entry.deltas[pid] + sm.payoutPerPlayer) * 100) / 100;
        }
        for (const pid of ev.match.sideB.playerIds) {
          entry.deltas[pid] =
            Math.round((entry.deltas[pid] - sm.payoutPerPlayer) * 100) / 100;
        }
        entry.notes.push(
          `${ev.match.sideA.shortLabel} vs ${ev.match.sideB.shortLabel} • ${sm.label} ($${sm.stake}) closed: ${sm.statusText}`
        );
      }
    }
  }

  const holeOrder = getRoundHoleOrder(round.startingHole);
  const holeResults: HoleGameResult[] = holeOrder
    .filter((h) => auditByHole.has(h))
    .map((holeNumber) => {
      const data = auditByHole.get(holeNumber)!;
      // If no bet settled/led on this hole, show hole winners briefly
      let summary = data.notes.join(' | ');
      if (!summary) {
        const holeSummaries = matchups
          .map((ev) => {
            const out = ev.holeOutcomes[holeNumber];
            if (!out || out.winner === 'pending') return null;
            if (out.winner === 'tie') {
              return `${ev.match.sideA.shortLabel} vs ${ev.match.sideB.shortLabel}: Halved`;
            }
            const winnerName =
              out.winner === 'A'
                ? ev.match.sideA.shortLabel
                : ev.match.sideB.shortLabel;
            const secondTag = out.usedSecondBall ? ' (2nd ball)' : '';
            return `${winnerName} won hole${secondTag}`;
          })
          .filter(Boolean);
        summary = holeSummaries.join(' | ') || 'Scored';
      }

      return {
        holeNumber,
        summary,
        moneyDeltaByPlayer: data.deltas,
      };
    });

  const subSections: GameSubSection[] = matchups.map((ev) => ({
    id: ev.match.key,
    heading: `${ev.match.sideA.label} vs ${ev.match.sideB.label}`,
    items: ev.subMatches.map((sm) => ({
      label: `${sm.label} ($${sm.stake})`,
      status: sm.statusText,
      detail: !sm.isSettled
        ? sm.holesPlayed === 0
          ? 'Open'
          : 'In progress'
        : sm.payoutPerPlayer === 0
        ? '$0'
        : sm.payoutPerPlayer > 0
        ? `${ev.match.sideA.shortLabel} +$${sm.payoutPerPlayer}`
        : `${ev.match.sideB.shortLabel} +$${Math.abs(sm.payoutPerPlayer)}`,
    })),
  }));

  const sortedByMoney = [...participants].sort(
    (a, b) => (netMoneyByPlayer[b.id] ?? 0) - (netMoneyByPlayer[a.id] ?? 0)
  );
  const leader = sortedByMoney[0];
  const leaderNet = leader ? netMoneyByPlayer[leader.id] ?? 0 : 0;

  let statusHeadline =
    matchups.length === 0
      ? 'No matchups selected'
      : 'Ready on Hole 1 • Enter scores';

  if (matchups.length === 1 && maxHolesScored > 0) {
    const overall = matchups[0].subMatches.find((s) => s.scope === 'overall' && s.kind === 'base');
    statusHeadline = overall
      ? `Overall: ${overall.statusText} • Thru ${maxHolesScored}`
      : `Thru ${maxHolesScored} holes`;
  } else if (maxHolesScored > 0) {
    statusHeadline =
      leader && leaderNet > 0
        ? `${leader.name} leads (+$${leaderNet} settled) across ${matchups.length} matches`
        : `${matchups.length} matches in progress thru ${maxHolesScored}`;
  }

  const stakeSummary =
    settings.format === 'nassau'
      ? `$${settings.frontStake}/$${settings.backStake}/$${settings.overallStake} Nassau`
      : `$${settings.overallStake} Overall 18`;
  const pressSummary = settings.autoPressEnabled
    ? ` • Auto 2-Dn (${settings.autoPressTarget})`
    : '';
  const secondBallTag =
    game.type === 'match_play_2v2' && settings.breakTiesWithSecondBall
      ? ' • 2nd ball ties'
      : '';

  return {
    gameId: game.id,
    gameType: game.type,
    title:
      game.type === 'match_play_2v2'
        ? 'Match Play (2 vs 2)'
        : 'Match Play (Individual)',
    subtitle: `${stakeSummary} • ${
      game.useHandicaps ? 'Net' : 'Gross'
    }${secondBallTag}${pressSummary}`,
    holesScored: maxHolesScored,
    statusHeadline,
    rulesConfigured: true,
    rows: sortedByMoney.map((p) => {
      const rec = betsWonByPlayer[p.id] ?? { won: 0, lost: 0, tied: 0 };
      const totalSettled = rec.won + rec.lost + rec.tied;
      return {
        playerId: p.id,
        playerName: p.name,
        pointsOrStatus:
          totalSettled === 0
            ? 'In progress'
            : `${rec.won}W-${rec.lost}L${
                rec.tied > 0 ? `-${rec.tied}T` : ''
              } closed`,
        netMoney: netMoneyByPlayer[p.id] ?? 0,
      };
    }),
    subSections,
    holeResults,
    netMoneyByPlayer,
  };
}
