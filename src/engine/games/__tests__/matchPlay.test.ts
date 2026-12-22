import {
  evaluateMatchPlay,
  evaluateMatchPlayMatchups,
  makePairKey,
} from '../matchPlay';
import {
  makeGame,
  makePlayers,
  makeRound,
  sum,
  unbalancedHoles,
} from '../../../test/fixtures';

describe('Match Play (Individual & 2 vs 2)', () => {
  it('does not settle money while a 9 or 18-hole match is still in progress', () => {
    const players = makePlayers(2);
    const game = makeGame('match_play_individual', players, {
      baseStake: 10,
      settings: {
        format: 'nassau',
        frontStake: 10,
        backStake: 10,
        overallStake: 10,
        autoPressEnabled: false,
      },
    });
    const round = makeRound(players, [game], {
      scores: { p1: { 1: 3 }, p2: { 1: 4 } },
    });

    const standing = evaluateMatchPlay(round, game);
    expect(standing.netMoneyByPlayer).toEqual({ p1: 0, p2: 0 });
    expect(standing.subSections?.[0].items[0].status).toBe('Clint 1 UP');
    expect(standing.subSections?.[0].items[0].detail).toBe('In progress');
    expect(unbalancedHoles(standing)).toEqual([]);
  });

  it('settles Front 9 on early 3&2 close-out while keeping Overall 18 open', () => {
    const players = makePlayers(2);
    const game = makeGame('match_play_individual', players, {
      baseStake: 10,
      settings: {
        format: 'nassau',
        frontStake: 10,
        backStake: 10,
        overallStake: 15,
        autoPressEnabled: false,
      },
    });
    const round = makeRound(players, [game], {
      scores: {
        p1: { 1: 3, 2: 4, 3: 3, 4: 3, 5: 4, 6: 4, 7: 4 },
        p2: { 1: 4, 2: 5, 3: 4, 4: 3, 5: 4, 6: 4, 7: 4 },
      },
    });

    const standing = evaluateMatchPlay(round, game);
    expect(standing.netMoneyByPlayer).toEqual({ p1: 10, p2: -10 });
    expect(standing.subSections?.[0].items[0].status).toBe('Clint 3&2');
    expect(standing.subSections?.[0].items[2].detail).toBe('In progress');
    expect(standing.holeResults[6].moneyDeltaByPlayer).toEqual({ p1: 10, p2: -10 });
    expect(unbalancedHoles(standing)).toEqual([]);
  });

  it('triggers Auto-Press at 2 down on 9-hole matches and evaluates manual presses', () => {
    const players = makePlayers(2);
    const pairKey = makePairKey('p1', 'p2');
    const game = makeGame('match_play_individual', players, {
      baseStake: 10,
      settings: {
        format: 'nassau',
        frontStake: 10,
        backStake: 10,
        overallStake: 10,
        autoPressEnabled: true,
        autoPressTarget: 'nine',
      },
    });
    // p1 wins H1 & H2 -> 2 UP -> Auto Press starts H3-9!
    // p2 wins H3, H4, H5, H6 -> Front is now p2 2 UP (H6), Auto Press (H3-9) is p2 4 UP (4&3 closed on H6!)
    // H7-9 all tied -> Front closes p2 2 UP on H8 (2&1)!
    const round = makeRound(players, [game], {
      scores: {
        p1: { 1: 3, 2: 4, 3: 5, 4: 4, 5: 5, 6: 5, 7: 4, 8: 3, 9: 5 },
        p2: { 1: 4, 2: 5, 3: 4, 4: 3, 5: 4, 6: 4, 7: 4, 8: 3, 9: 5 },
      },
      holeEvents: {
        5: {
          game_match_play_individual: {
            manualPresses: [
              { id: 'mp1', matchKey: pairKey, scope: 'front', startHole: 5, stake: 5 },
            ],
          },
        },
      },
    });

    const standing = evaluateMatchPlay(round, game);
    // Front 9: p2 wins ($10), Front Auto Press (H3-9): p2 wins 4&3 ($10),
    // Front Auto Press #2 (H5-9, triggered when Auto Press #1 hit 2-down on H4): p2 wins 2&1 ($10),
    // Manual Press (H5-9): p2 wins 2&1 ($5) => p2 +$35! (Overall 18 still open thru 9)
    expect(standing.netMoneyByPlayer.p2).toBe(35);
    expect(standing.netMoneyByPlayer.p1).toBe(-35);
    expect(unbalancedHoles(standing)).toEqual([]);
  });

  it('supports Round Robin vs Custom 1v1 pairings', () => {
    const players = makePlayers(4);
    const rrGame = makeGame('match_play_individual', players, {
      settings: { individualMode: 'round_robin' },
    });
    const customGame = makeGame('match_play_individual', players, {
      settings: {
        individualMode: 'custom',
        customPairings: [
          ['p1', 'p2'],
          ['p3', 'p4'],
        ],
      },
    });
    const round = makeRound(players, [rrGame, customGame]);
    expect(evaluateMatchPlayMatchups(round, rrGame)).toHaveLength(6); // C(4,2) = 6
    expect(evaluateMatchPlayMatchups(round, customGame)).toHaveLength(2);
  });

  it('supports 2 vs 2 Best Ball and optional 2nd-ball tiebreaker', () => {
    const players = makePlayers(4);
    const baseSettings = {
      format: 'overall_only' as const,
      overallStake: 10,
      autoPressEnabled: false,
    };
    const teams = { teamA: ['p1', 'p2'], teamB: ['p3', 'p4'] };
    const noTiebreak = makeGame('match_play_2v2', players, {
      teams,
      settings: { ...baseSettings, breakTiesWithSecondBall: false },
    });
    const withTiebreak = makeGame('match_play_2v2', players, {
      teams,
      settings: { ...baseSettings, breakTiesWithSecondBall: true },
    });

    // H1: Team A shoots (4, 5), Team B shoots (4, 6)
    const round = makeRound(players, [noTiebreak, withTiebreak], {
      scores: { p1: { 1: 4 }, p2: { 1: 5 }, p3: { 1: 4 }, p4: { 1: 6 } },
    });

    const outNo = evaluateMatchPlayMatchups(round, noTiebreak)[0].holeOutcomes[1];
    const outYes = evaluateMatchPlayMatchups(round, withTiebreak)[0].holeOutcomes[1];
    expect(outNo.winner).toBe('tie');
    expect(outYes.winner).toBe('A');
    expect(outYes.usedSecondBall).toBe(true);
  });

  it('handles Back 9 starting hole sequence for Overall 18', () => {
    const players = makePlayers(2);
    const game = makeGame('match_play_individual', players, {
      settings: { format: 'nassau', frontStake: 10, backStake: 10, overallStake: 10 },
    });
    const round = makeRound(players, [game], { startingHole: 10 });
    const [ev] = evaluateMatchPlayMatchups(round, game);
    const overall = ev.subMatches.find((s) => s.scope === 'overall')!;
    expect(overall.startHole).toBe(10);
    expect(overall.endHole).toBe(9);
    expect(overall.holeSequence[0]).toBe(10);
    expect(overall.holeSequence[17]).toBe(9);
    expect(sum(Object.values(ev.netByPlayer))).toBe(0);
  });
});
