import {
  getHole,
  getHolePlayIndex,
  getNineYardage,
  getPreviousPlayedHole,
  getRoundHoleOrder,
  RACCOON_CREEK_COURSE,
} from '../raccoonCreekCourse';

describe('Raccoon Creek course data', () => {
  it('has 18 holes totalling par 72 (36 out / 36 in)', () => {
    const holes = RACCOON_CREEK_COURSE.holes;
    expect(holes).toHaveLength(18);
    expect(holes.reduce((s, h) => s + h.par, 0)).toBe(72);
    expect(holes.slice(0, 9).reduce((s, h) => s + h.par, 0)).toBe(36);
    expect(holes.slice(9).reduce((s, h) => s + h.par, 0)).toBe(36);
  });

  it('uses each stroke index 1-18 exactly once', () => {
    const indexes = RACCOON_CREEK_COURSE.holes.map((h) => h.handicap).sort((a, b) => a - b);
    expect(indexes).toEqual(Array.from({ length: 18 }, (_, i) => i + 1));
  });

  it('nine yardages add up to tee totals', () => {
    for (const tee of ['black', 'blue', 'white'] as const) {
      expect(getNineYardage(tee, 'front') + getNineYardage(tee, 'back')).toBe(
        RACCOON_CREEK_COURSE.tees[tee].totalYardage
      );
    }
  });

  it('getHole returns the hole by number', () => {
    expect(getHole(3).handicap).toBe(1);
    expect(getHole(18).number).toBe(18);
  });
});

describe('round hole order', () => {
  it('defaults to 1..18', () => {
    expect(getRoundHoleOrder()).toEqual(Array.from({ length: 18 }, (_, i) => i + 1));
  });

  it('wraps for a back-nine start', () => {
    const order = getRoundHoleOrder(10);
    expect(order.slice(0, 3)).toEqual([10, 11, 12]);
    expect(order[8]).toBe(18);
    expect(order[9]).toBe(1);
    expect(order[17]).toBe(9);
  });

  it('clamps invalid starting holes', () => {
    expect(getRoundHoleOrder(0)[0]).toBe(1);
    expect(getRoundHoleOrder(99)[0]).toBe(18);
  });

  it('computes play index and previous hole', () => {
    expect(getHolePlayIndex(10, 10)).toBe(0);
    expect(getHolePlayIndex(1, 10)).toBe(9);
    expect(getPreviousPlayedHole(10, 10)).toBeNull();
    expect(getPreviousPlayedHole(1, 10)).toBe(18);
    expect(getPreviousPlayedHole(5, 1)).toBe(4);
  });
});
