import {
  getPlayerNetScore,
  getPlayerRoundTotals,
  getRelativeHandicaps,
  getStrokesOnHole,
} from '../handicap';
import { makePlayers, makeRound } from '../../test/fixtures';

describe('getStrokesOnHole', () => {
  it('gives no strokes to a scratch player', () => {
    expect(getStrokesOnHole(0, 1)).toBe(0);
  });

  it('allocates strokes on the hardest holes first', () => {
    expect(getStrokesOnHole(4, 1)).toBe(1);
    expect(getStrokesOnHole(4, 4)).toBe(1);
    expect(getStrokesOnHole(4, 5)).toBe(0);
  });

  it('handles handicaps above 18', () => {
    expect(getStrokesOnHole(20, 1)).toBe(2);
    expect(getStrokesOnHole(20, 2)).toBe(2);
    expect(getStrokesOnHole(20, 3)).toBe(1);
    expect(getStrokesOnHole(36, 18)).toBe(2);
  });

  it('gives strokes back on the easiest holes for plus handicaps', () => {
    expect(getStrokesOnHole(-2, 18)).toBe(-1);
    expect(getStrokesOnHole(-2, 17)).toBe(-1);
    expect(getStrokesOnHole(-2, 16)).toBe(0);
  });
});

describe('getRelativeHandicaps', () => {
  it('plays off the low handicap', () => {
    const players = makePlayers(3, [8, 12, 20]);
    expect(getRelativeHandicaps(players)).toEqual({ p1: 0, p2: 4, p3: 12 });
  });

  it('returns empty for no players', () => {
    expect(getRelativeHandicaps([])).toEqual({});
  });
});

describe('getPlayerNetScore', () => {
  it('subtracts strokes on the hole', () => {
    // Hole 3 is stroke index 1
    expect(getPlayerNetScore(5, 1, 3)).toBe(4);
    // Hole 14 is stroke index 18
    expect(getPlayerNetScore(5, 1, 14)).toBe(5);
  });

  it('returns null for unscored holes', () => {
    expect(getPlayerNetScore(null, 10, 1)).toBeNull();
  });
});

describe('getPlayerRoundTotals', () => {
  it('sums gross, net and to-par across nines', () => {
    const players = makePlayers(1, [18]);
    const round = makeRound(players, [], {
      scores: { p1: { 1: 5, 2: 6, 10: 5 } },
    });
    const totals = getPlayerRoundTotals(round, players[0]);
    expect(totals.holesPlayed).toBe(3);
    expect(totals.grossOut).toBe(11);
    expect(totals.grossIn).toBe(5);
    expect(totals.grossTotal).toBe(16);
    // 18 handicap gets one stroke per hole
    expect(totals.netTotal).toBe(13);
    // par for holes 1,2,10 = 4+5+4 = 13
    expect(totals.grossToPar).toBe(3);
    expect(totals.netToPar).toBe(0);
  });
});
