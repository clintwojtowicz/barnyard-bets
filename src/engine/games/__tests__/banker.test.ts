import {
  computeBankerHoleMatchups,
  evaluateBanker,
  getBankerHoleContext,
  getPlayerBankerBaseBet,
} from '../banker';
import {
  makeGame,
  makePlayers,
  makeRound,
  sum,
  unbalancedHoles,
} from '../../../test/fixtures';

describe('Banker game engine', () => {
  const players = makePlayers(4);

  it('prompts for Hole 1 Banker selection until chosen', () => {
    const game = makeGame('banker', players);
    const round = makeRound(players, [game]);
    const ctx = getBankerHoleContext(round, game, 1);
    expect(ctx.isOpeningHole).toBe(true);
    expect(ctx.needsSelectionPrompt).toBe(true);
    expect(ctx.promptReason).toBe('hole_1');
    expect(ctx.resolvedBankerId).toBeNull();
  });

  it('auto-selects solo low scorer on previous hole and prompts on ties', () => {
    const game = makeGame('banker', players);
    const round = makeRound(players, [game], {
      scores: {
        // Hole 1: p2 solo low (3) -> p2 auto Banker on Hole 2
        // Hole 2: p1 & p3 tied low (4) -> prompt on Hole 3
        p1: { 1: 4, 2: 4 },
        p2: { 1: 3, 2: 5 },
        p3: { 1: 5, 2: 4 },
        p4: { 1: 5, 2: 6 },
      },
      holeEvents: { 1: { game_banker: { bankerId: 'p1' } } },
    });

    const ctx2 = getBankerHoleContext(round, game, 2);
    expect(ctx2.resolvedBankerId).toBe('p2');
    expect(ctx2.autoSelectedFromPrevHole).toBe(true);

    const ctx3 = getBankerHoleContext(round, game, 3);
    expect(ctx3.resolvedBankerId).toBeNull();
    expect(ctx3.promptReason).toBe('tied_prev_hole');
    expect(ctx3.prevHoleLowScorerIds).toEqual(['p1', 'p3']);
  });

  it('computes Par 4/5 Double (2x), Banker Double Back (2x), Birdie (2x) and Eagle (3x)', () => {
    const game = makeGame('banker', players, { baseStake: 2 });
    const round = makeRound(players, [game], {
      scores: {
        // Hole 1 (Par 4): p1 (Banker) birdie 3, p2 par 4 (doubled), p3 birdie 3 (push), p4 par 4
        // Hole 2 (Par 5): p2 (manual Banker) par 5, p1 eagle 3 (3x), p3 par 5, p4 bogey 6
        p1: { 1: 3, 2: 3 },
        p2: { 1: 4, 2: 5 },
        p3: { 1: 3, 2: 5 },
        p4: { 1: 4, 2: 6 },
      },
      holeEvents: {
        1: {
          game_banker: {
            bankerId: 'p1',
            bankerPressed: true,
            playerPressedIds: ['p2'],
          },
        },
        2: { game_banker: { bankerId: 'p2' } },
      },
    });

    // H1: p1 vs p2 = $2 * 2(p2) * 2(banker) * 2(birdie) = +$16; vs p3 = $0; vs p4 = $2 * 2(banker) * 2(birdie) = +$8
    const h1 = computeBankerHoleMatchups(round, game, 1);
    expect(h1.moneyDeltaByPlayer).toEqual({ p1: 24, p2: -16, p3: 0, p4: -8 });
    expect(sum(Object.values(h1.moneyDeltaByPlayer))).toBe(0);

    // H2: p2(5) vs p1(3 eagle -> 3x = -$6); vs p3(5 -> 0); vs p4(6 -> +$2) => p2 -$4
    const h2 = computeBankerHoleMatchups(round, game, 2);
    expect(h2.moneyDeltaByPlayer).toEqual({ p1: 6, p2: -4, p3: 0, p4: -2 });
    expect(sum(Object.values(h2.moneyDeltaByPlayer))).toBe(0);

    const standing = evaluateBanker(round, game);
    expect(standing.netMoneyByPlayer).toEqual({ p1: 30, p2: -20, p3: 0, p4: -10 });
    expect(unbalancedHoles(standing)).toEqual([]);
  });

  it('uses Triple (3x) on Par 3 holes for both players and Banker', () => {
    const game = makeGame('banker', players, { baseStake: 2 });
    const round = makeRound(players, [game], {
      scores: {
        // Hole 4 is Par 3: p1 (Banker) makes 3, p2 makes birdie 2 (tripled + banker tripled back!)
        p1: { 4: 3 },
        p2: { 4: 2 },
        p3: { 4: 3 },
        p4: { 4: 4 },
      },
      holeEvents: {
        4: {
          game_banker: {
            bankerId: 'p1',
            bankerPressed: true,
            playerPressedIds: ['p2'],
          },
        },
      },
    });

    // p1 vs p2: $2 * 3(p2) * 3(banker) * 2(birdie) = $36 to p2
    // p1 vs p3: push $0
    // p1 vs p4: $2 * 3(banker) = $6 to p1
    const h4 = computeBankerHoleMatchups(round, game, 4);
    expect(h4.moneyDeltaByPlayer).toEqual({ p1: -30, p2: 36, p3: 0, p4: -6 });
    expect(sum(Object.values(h4.moneyDeltaByPlayer))).toBe(0);
  });

  it('supports per-player base bets and per-hole challenger bet overrides', () => {
    const game = makeGame('banker', players, {
      baseStake: 2,
      settings: { playerBaseBets: { p1: 2, p2: 3, p3: 1, p4: 5 } },
    });
    expect(getPlayerBankerBaseBet(game, 'p2')).toBe(3);
    expect(getPlayerBankerBaseBet(game, 'p4')).toBe(5);

    const round = makeRound(players, [game], {
      scores: {
        p1: { 1: 4 },
        p2: { 1: 5 },
        p3: { 1: 5 },
        p4: { 1: 3 }, // birdie 2x
      },
      holeEvents: {
        1: {
          game_banker: {
            bankerId: 'p1',
            playerBetOverrides: { p3: 4 }, // Dave overrides his $1 base to $4
          },
        },
      },
    });

    // p1 beats p2 ($3), beats p3 ($4 override), loses to p4 birdie ($5 * 2 = $10) => p1 = -3
    const h1 = computeBankerHoleMatchups(round, game, 1);
    expect(h1.moneyDeltaByPlayer).toEqual({ p1: -3, p2: -3, p3: -4, p4: 10 });
    expect(sum(Object.values(h1.moneyDeltaByPlayer))).toBe(0);
  });

  it('ranks players down-most first on Holes 17 & 18 (and 17th/18th played on Hole 10 start)', () => {
    const game = makeGame('banker', players, { baseStake: 5 });
    const round = makeRound(players, [game], {
      scores: { p1: { 1: 3 }, p2: { 1: 5 }, p3: { 1: 4 }, p4: { 1: 4 } },
      holeEvents: {
        1: { game_banker: { bankerId: 'p1', playerPressedIds: ['p2'] } },
        17: { game_banker: { declinedIds: ['p2'] } },
      },
    });

    // H1: p1(birdie 2x) beats p2(doubled -> -$20), p3(-$10), p4(-$10) => p1 +$40
    const ctx17 = getBankerHoleContext(round, game, 17);
    expect(ctx17.isTrailingHole).toBe(true);
    expect(ctx17.promptReason).toBe('trailing_priority');
    expect(ctx17.trailingPriority.map((t) => t.playerId)).toEqual([
      'p2',
      'p3',
      'p4',
      'p1',
    ]);
    expect(ctx17.trailingPriority[0].declined).toBe(true);
    expect(ctx17.trailingPriority[0].netBeforeHole).toBe(-20);

    // Back-9 start: Hole 10 is opening, Hole 8 is 17th played (trailing), Hole 1 follows Hole 18
    const backRound = makeRound(players, [game], {
      startingHole: 10,
      scores: { p1: { 18: 3 }, p2: { 18: 4 }, p3: { 18: 4 }, p4: { 18: 4 } },
    });
    expect(getBankerHoleContext(backRound, game, 10).isOpeningHole).toBe(true);
    expect(getBankerHoleContext(backRound, game, 1).resolvedBankerId).toBe('p1');
    expect(getBankerHoleContext(backRound, game, 8).isTrailingHole).toBe(true);
  });

  it('applies relative handicap strokes when Net mode is enabled', () => {
    const hcpPlayers = makePlayers(2, [0, 1]); // p2 gets 1 stroke on Hole 3 (HCP 1)
    const game = makeGame('banker', hcpPlayers, {
      baseStake: 5,
      useHandicaps: true,
    });
    const round = makeRound(hcpPlayers, [game], {
      scores: { p1: { 3: 4 }, p2: { 3: 4 } }, // Hole 3 Par 4 HCP 1 -> p2 nets 3 (net birdie 2x!)
      holeEvents: { 3: { game_banker: { bankerId: 'p1' } } },
    });
    const h3 = computeBankerHoleMatchups(round, game, 3);
    expect(h3.moneyDeltaByPlayer).toEqual({ p1: -10, p2: 10 });
  });
});
