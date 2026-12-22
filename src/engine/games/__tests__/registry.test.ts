import {
  createDefaultGameConfig,
  evaluateRound,
  GAME_CATALOG,
  isGameEligibleForPlayerCount,
} from '../registry';
import { makePlayers, makeRound, sum } from '../../../test/fixtures';

describe('Game registry and unified round evaluation', () => {
  it('registers all 6 games as configured and Gross by default', () => {
    expect(GAME_CATALOG.map((g) => g.type)).toEqual([
      'banker',
      'match_play_individual',
      'match_play_2v2',
      'nine_point',
      'pig_and_wolf',
      'vegas',
    ]);
    const players = makePlayers(4);
    for (const meta of GAME_CATALOG) {
      expect(meta.rulesConfigured).toBe(true);
      const cfg = createDefaultGameConfig(meta.type, players);
      expect(cfg.useHandicaps).toBe(false);
    }
  });

  it('validates player-count eligibility per game', () => {
    expect(isGameEligibleForPlayerCount('nine_point', 3)).toBe(true);
    expect(isGameEligibleForPlayerCount('nine_point', 4)).toBe(false);
    expect(isGameEligibleForPlayerCount('match_play_2v2', 4)).toBe(true);
    expect(isGameEligibleForPlayerCount('match_play_2v2', 3)).toBe(false);
    expect(isGameEligibleForPlayerCount('vegas', 4)).toBe(true);
    expect(isGameEligibleForPlayerCount('vegas', 5)).toBe(false);
    expect(isGameEligibleForPlayerCount('pig_and_wolf', 3)).toBe(true);
    expect(isGameEligibleForPlayerCount('pig_and_wolf', 5)).toBe(true);
    expect(isGameEligibleForPlayerCount('pig_and_wolf', 2)).toBe(false);
    expect(isGameEligibleForPlayerCount('banker', 2)).toBe(true);
    expect(isGameEligibleForPlayerCount('banker', 5)).toBe(true);
  });

  it('aggregates multiple stacked games into a zero-sum net ledger and settlements', () => {
    const players = makePlayers(4);
    const banker = createDefaultGameConfig('banker', players, true);
    const vegas = createDefaultGameConfig('vegas', players, true);
    const round = makeRound(players, [banker, vegas], {
      scores: {
        // Hole 1 (Par 4): p1(3 birdie), p2(4), p3(4), p4(5)
        p1: { 1: 3 },
        p2: { 1: 4 },
        p3: { 1: 4 },
        p4: { 1: 5 },
      },
      holeEvents: { 1: { game_banker: { bankerId: 'p1' } } },
    });

    const evalRes = evaluateRound(round);
    expect(evalRes.holesCompletedCount).toBe(1);
    expect(evalRes.gameStandings).toHaveLength(2);
    expect(sum(Object.values(evalRes.totalNetByPlayer))).toBe(0);
    expect(evalRes.settlements.length).toBeGreaterThan(0);

    // Banker: p1(birdie 2x) beats p2,p3,p4 at $2*2=$4 each -> p1 +12, others -4
    // Vegas ($0.25/pt, per_player): A(3,4)=34 vs B(4,5) flipped=54 -> +20 pts -> +$5 each for p1/p2, -$5 for p3/p4
    expect(evalRes.totalNetByPlayer).toEqual({
      p1: 17,
      p2: 1,
      p3: -9,
      p4: -9,
    });
  });
});
