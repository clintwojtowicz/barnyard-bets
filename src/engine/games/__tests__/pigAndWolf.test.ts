import {
  computeAllPigWolfHoles,
  evaluatePigAndWolf,
  getDefaultRotationHoles,
} from '../pigAndWolf';
import {
  makeGame,
  makePlayers,
  makeRound,
  sum,
  unbalancedHoles,
} from '../../../test/fixtures';

describe('Pig & Wolf engine', () => {
  it('defaults rotation holes to 15 for 3/5 players and 16 for 4 players', () => {
    expect(getDefaultRotationHoles(3)).toBe(15);
    expect(getDefaultRotationHoles(4)).toBe(16);
    expect(getDefaultRotationHoles(5)).toBe(15);
  });

  it('pays uneven 5-player teams fairly (2v3 at $2 -> $3 ea for 2p team, $2 ea for 3p team)', () => {
    const players = makePlayers(5);
    const game = makeGame('pig_and_wolf', players, {
      baseStake: 2,
      settings: { rotationHolesBeforeTrailing: 15 },
    });
    const round = makeRound(players, [game], {
      scores: {
        // H1 (Par 4): Wolf p1 + p2 (2p) beat p3/p4/p5 (3p) -> +$3 ea vs -$2 ea
        // H2 (Par 5): Wolf p2 + p3 (2p) lose to p1/p4/p5 (3p) -> -$3 ea vs +$2 ea
        p1: { 1: 4, 2: 5 },
        p2: { 1: 5, 2: 6 },
        p3: { 1: 5, 2: 6 },
        p4: { 1: 5, 2: 5 },
        p5: { 1: 5, 2: 6 },
      },
      holeEvents: {
        1: { game_pig_and_wolf: { mode: 'partner', partnerId: 'p2' } },
        2: { game_pig_and_wolf: { mode: 'partner', partnerId: 'p3' } },
      },
    });

    const holes = computeAllPigWolfHoles(round, game);
    expect(holes[0].moneyDeltaByPlayer).toEqual({ p1: 3, p2: 3, p3: -2, p4: -2, p5: -2 });
    expect(holes[1].moneyDeltaByPlayer).toEqual({ p1: 2, p2: -3, p3: -3, p4: 2, p5: 2 });

    const standing = evaluatePigAndWolf(round, game);
    expect(unbalancedHoles(standing)).toEqual([]);
    expect(sum(Object.values(standing.netMoneyByPlayer))).toBe(0);
  });

  it('doubles on Lone Wolf and Pig, applies Birdie 2x / Eagle 3x, and pushes ties with no carryover', () => {
    const players = makePlayers(4);
    const game = makeGame('pig_and_wolf', players, {
      baseStake: 2,
      settings: { rotationHolesBeforeTrailing: 16 },
    });
    const round = makeRound(players, [game], {
      scores: {
        // H1 (Par 4): p1 Lone Wolf (2x) makes birdie 3 (2x) -> unit $8, pot 3*$8=$24 -> p1 +$24, others -$8
        // H2 (Par 5): p2 picks p3, p3 calls PIG (2x) and makes eagle 3 (3x) -> unit $12, pot $36 -> p3 +$36, others -$12
        // H3 (Par 4): p3 Lone Wolf ties at 4 -> $0 all, no carryover to H4!
        // H4 (Par 3): p4 partners p1, normal $2 bet -> wins +$2 each
        p1: { 1: 3, 2: 5, 3: 4, 4: 3 },
        p2: { 1: 4, 2: 5, 3: 4, 4: 4 },
        p3: { 1: 4, 2: 3, 3: 4, 4: 4 },
        p4: { 1: 5, 2: 5, 3: 5, 4: 3 },
      },
      holeEvents: {
        1: { game_pig_and_wolf: { mode: 'lone_wolf' } },
        2: { game_pig_and_wolf: { mode: 'pig', partnerId: 'p3' } },
        3: { game_pig_and_wolf: { mode: 'lone_wolf' } },
        4: { game_pig_and_wolf: { mode: 'partner', partnerId: 'p1' } },
      },
    });

    const holes = computeAllPigWolfHoles(round, game);
    expect(holes[0].moneyDeltaByPlayer).toEqual({ p1: 24, p2: -8, p3: -8, p4: -8 });
    expect(holes[1].moneyDeltaByPlayer).toEqual({ p1: -12, p2: -12, p3: 36, p4: -12 });
    expect(holes[2].moneyDeltaByPlayer).toEqual({ p1: 0, p2: 0, p3: 0, p4: 0 });
    expect(holes[3].moneyDeltaByPlayer).toEqual({ p1: 2, p2: -2, p3: -2, p4: 2 });

    const standing = evaluatePigAndWolf(round, game);
    expect(unbalancedHoles(standing)).toEqual([]);
  });

  it('supports single-hole bet overrides vs new default going forward and trailing Wolf threshold', () => {
    const players = makePlayers(3);
    const game = makeGame('pig_and_wolf', players, {
      baseStake: 2,
      settings: { rotationHolesBeforeTrailing: 15 },
    });
    const round = makeRound(players, [game], {
      scores: {
        p1: { 1: 4, 2: 5, 3: 4 },
        p2: { 1: 4, 2: 5, 3: 5 },
        p3: { 1: 5, 2: 4, 3: 5 },
      },
      holeEvents: {
        1: { game_pig_and_wolf: { mode: 'partner', partnerId: 'p2', betOverride: 5 } }, // $5 H1 only
        2: { game_pig_and_wolf: { mode: 'partner', partnerId: 'p1', newDefaultBetFromHere: 3 } }, // $3 H2-18
        3: { game_pig_and_wolf: { mode: 'partner', partnerId: 'p2' } }, // inherits $3
      },
    });

    const holes = computeAllPigWolfHoles(round, game);
    expect(holes[0].holeStartingBet).toBe(5);
    expect(holes[1].holeStartingBet).toBe(3);
    expect(holes[2].holeStartingBet).toBe(3);
    expect(holes[15].isTrailingWolfHole).toBe(true);
    // H1 (Par 4): p1/p2 beat p3 ($5 -> p1 +5, p2 +5, p3 -10)
    // H2 (Par 5): p3 (solo vs p1/p2) wins with birdie 4 (2x -> $6 unit -> p3 +12, p1 -6, p2 -6)
    // H3 (Par 4): p1 (solo vs p3/p2) wins ($3 -> p1 +6, p2 -3, p3 -3)
    // Totals: p1 = +5, p2 = -4 (most down!), p3 = -1
    expect(holes[15].resolvedWolfId).toBe('p2');
  });
});
