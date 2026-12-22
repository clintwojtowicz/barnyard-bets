import {
  computeNinePointHole,
  evaluateNinePoint,
  formatPointValue,
} from '../ninePoint';
import {
  makeGame,
  makePlayers,
  makeRound,
  sum,
  unbalancedHoles,
} from '../../../test/fixtures';

describe('9-Point (3 players) engine', () => {
  const players = makePlayers(3);

  it('awards standard splits (5-3-1, 4-4-1, 5-2-2, 3-3-3) and 9-0-0 sweep on 2+ stroke win', () => {
    const game = makeGame('nine_point', players, { baseStake: 1 });
    const round = makeRound(players, [game], {
      scores: {
        // H1 (Par 4): 4, 5, 6 -> 5-3-1
        // H2 (Par 5): 5, 5, 6 -> 4-4-1
        // H3 (Par 4): 4, 5, 5 -> 5-2-2
        // H4 (Par 3): 3, 3, 3 -> 3-3-3
        // H5 (Par 4): 4, 6, 7 -> 9-0-0 sweep!
        p1: { 1: 4, 2: 5, 3: 4, 4: 3, 5: 4 },
        p2: { 1: 5, 2: 5, 3: 5, 4: 3, 5: 6 },
        p3: { 1: 6, 2: 6, 3: 5, 4: 3, 5: 7 },
      },
    });

    expect(computeNinePointHole(round, game, 1).pointsByPlayer).toEqual({ p1: 5, p2: 3, p3: 1 });
    expect(computeNinePointHole(round, game, 2).pointsByPlayer).toEqual({ p1: 4, p2: 4, p3: 1 });
    expect(computeNinePointHole(round, game, 3).pointsByPlayer).toEqual({ p1: 5, p2: 2, p3: 2 });
    expect(computeNinePointHole(round, game, 4).pointsByPlayer).toEqual({ p1: 3, p2: 3, p3: 3 });

    const h5 = computeNinePointHole(round, game, 5);
    expect(h5.isSweepByTwo).toBe(true);
    expect(h5.pointsByPlayer).toEqual({ p1: 9, p2: 0, p3: 0 });
    // p1 beats p2 by 9 (+$9) and p3 by 9 (+$9) => +$18; p2 -$9; p3 -$9
    expect(h5.moneyDeltaByPlayer).toEqual({ p1: 18, p2: -9, p3: -9 });
  });

  it('doubles for birdie, triples for eagle, and supports cents per point with zero-sum', () => {
    const game = makeGame('nine_point', players, { baseStake: 0.25 });
    const round = makeRound(players, [game], {
      scores: {
        // H1 (Par 4): 3, 3, 4 -> Birdie 2x on 4-4-1 = 8-8-2
        // H2 (Par 5): 3, 5, 6 -> Eagle 3x + 2-stroke sweep = 27-0-0
        p1: { 1: 3, 2: 3 },
        p2: { 1: 3, 2: 5 },
        p3: { 1: 4, 2: 6 },
      },
    });

    const h1 = computeNinePointHole(round, game, 1);
    expect(h1.bonusMult).toBe(2);
    expect(h1.pointsByPlayer).toEqual({ p1: 8, p2: 8, p3: 2 });
    expect(h1.moneyDeltaByPlayer).toEqual({ p1: 1.5, p2: 1.5, p3: -3 });

    const h2 = computeNinePointHole(round, game, 2);
    expect(h2.bonusMult).toBe(3);
    expect(h2.pointsByPlayer).toEqual({ p1: 27, p2: 0, p3: 0 });
    expect(h2.moneyDeltaByPlayer).toEqual({ p1: 13.5, p2: -6.75, p3: -6.75 });

    const standing = evaluateNinePoint(round, game);
    expect(standing.netMoneyByPlayer).toEqual({ p1: 15, p2: -5.25, p3: -9.75 });
    expect(sum(Object.values(standing.netMoneyByPlayer))).toBe(0);
    expect(unbalancedHoles(standing)).toEqual([]);
  });

  it('formats cents and dollar point values cleanly', () => {
    expect(formatPointValue(0.25)).toBe('25¢/pt');
    expect(formatPointValue(0.5)).toBe('50¢/pt');
    expect(formatPointValue(1)).toBe('$1/pt');
    expect(formatPointValue(1.5)).toBe('$1.50/pt');
  });
});
