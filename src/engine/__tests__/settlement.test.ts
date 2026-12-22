import { computeSettlements } from '../settlement';
import { makePlayers, sum } from '../../test/fixtures';

describe('computeSettlements', () => {
  const players = makePlayers(4);

  it('returns no transfers when everyone is even', () => {
    expect(computeSettlements(players, { p1: 0, p2: 0, p3: 0, p4: 0 })).toEqual([]);
  });

  it('pays a single creditor from a single debtor', () => {
    const t = computeSettlements(players, { p1: 10, p2: -10, p3: 0, p4: 0 });
    expect(t).toEqual([
      expect.objectContaining({ fromPlayerId: 'p2', toPlayerId: 'p1', amount: 10 }),
    ]);
  });

  it('settles every balance with minimal transfers', () => {
    const net = { p1: 25.5, p2: -12.25, p3: -20, p4: 6.75 };
    const t = computeSettlements(players, net);
    expect(t.length).toBeLessThanOrEqual(3);

    const after: Record<string, number> = { ...net };
    for (const tr of t) {
      after[tr.fromPlayerId] += tr.amount;
      after[tr.toPlayerId] -= tr.amount;
    }
    for (const v of Object.values(after)) expect(Math.abs(v)).toBeLessThan(0.01);
    expect(sum(t.map((x) => x.amount))).toBe(32.25);
  });

  it('uses player names in transfers', () => {
    const [tr] = computeSettlements(players, { p1: 5, p2: -5, p3: 0, p4: 0 });
    expect(tr.fromPlayerName).toBe('Mike');
    expect(tr.toPlayerName).toBe('Clint');
  });
});
