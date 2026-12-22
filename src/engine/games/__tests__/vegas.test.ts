import {
  buildVegasNumber,
  computeVegasHole,
  evaluateVegas,
} from '../vegas';
import {
  makeGame,
  makePlayers,
  makeRound,
  sum,
  unbalancedHoles,
} from '../../../test/fixtures';

describe('Vegas (2 vs 2) engine', () => {
  const players = makePlayers(4);
  const teams = { teamA: ['p1', 'p2'], teamB: ['p3', 'p4'] };

  it('pairs numbers low-first, flips high-first, and puts 10+ scores in front', () => {
    expect(buildVegasNumber(5, 4, false)).toBe(45);
    expect(buildVegasNumber(5, 4, true)).toBe(54);
    expect(buildVegasNumber(4, 10, false)).toBe(104);
    expect(buildVegasNumber(4, 10, true)).toBe(104);
  });

  it('flips on 1 birdie, flips +10 on 2 birdies, and cancels when both teams birdie', () => {
    const game = makeGame('vegas', players, {
      baseStake: 0.5,
      teams,
      settings: { payoutMode: 'per_player', doubleBirdieBonusTen: true },
    });
    const round = makeRound(players, [game], {
      scores: {
        // H1 (Par 4): A(4,5)=45 vs B(4,6)=46 -> +1 pt
        // H2 (Par 5): A(4,5)=45 (1 birdie) vs B(5,6) flipped=65 -> +20 pts
        // H3 (Par 4): A(3,3)=33 (2 birdies) vs B(4,5) flipped 54+10=64 -> +31 pts
        // H4 (Par 3): A(2,4)=24 (1 birdie) vs B(2,3)=23 (1 birdie) -> flips cancel! -1 pt
        p1: { 1: 4, 2: 4, 3: 3, 4: 2 },
        p2: { 1: 5, 2: 5, 3: 3, 4: 4 },
        p3: { 1: 4, 2: 5, 3: 4, 4: 2 },
        p4: { 1: 6, 2: 6, 3: 5, 4: 3 },
      },
    });

    expect(computeVegasHole(round, game, 1).pointDiff).toBe(1);
    const h2 = computeVegasHole(round, game, 2);
    expect(h2.teamBFlipped).toBe(true);
    expect(h2.teamBFinal).toBe(65);
    expect(h2.pointDiff).toBe(20);

    const h3 = computeVegasHole(round, game, 3);
    expect(h3.teamBFlipped).toBe(true);
    expect(h3.teamBAddedTen).toBe(true);
    expect(h3.teamBFinal).toBe(64);
    expect(h3.pointDiff).toBe(31);

    const h4 = computeVegasHole(round, game, 4);
    expect(h4.teamAFlipped).toBe(false);
    expect(h4.teamBFlipped).toBe(false);
    expect(h4.pointDiff).toBe(-1);

    const standing = evaluateVegas(round, game);
    // Net +51 pts * $0.50 per player = +$25.50 each for Team A
    expect(standing.netMoneyByPlayer).toEqual({
      p1: 25.5,
      p2: 25.5,
      p3: -25.5,
      p4: -25.5,
    });
    expect(unbalancedHoles(standing)).toEqual([]);
  });

  it('splits payouts 50/50 in per_team mode and supports Net mode', () => {
    const hcpPlayers = makePlayers(4, [0, 1, 0, 0]); // p2 gets 1 stroke on Hole 3 (HCP 1)
    const netSplitGame = makeGame('vegas', hcpPlayers, {
      baseStake: 0.5,
      useHandicaps: true,
      teams,
      settings: { payoutMode: 'per_team', doubleBirdieBonusTen: true },
    });
    const round = makeRound(hcpPlayers, [netSplitGame], {
      scores: { p1: { 3: 4 }, p2: { 3: 4 }, p3: { 3: 4 }, p4: { 3: 5 } },
    });
    // Net: A(4, 3 birdie) = 34 vs B(4, 5) flipped = 54 -> +20 pts * $0.50 = $10 team total -> $5/player
    const h3 = computeVegasHole(round, netSplitGame, 3);
    expect(h3.moneyDeltaByPlayer).toEqual({ p1: 5, p2: 5, p3: -5, p4: -5 });
    expect(sum(Object.values(h3.moneyDeltaByPlayer))).toBe(0);
  });
});
