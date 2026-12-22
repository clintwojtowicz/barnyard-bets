import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import App from '../../App';

describe('Barnyard Bets App Integration Tests', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('renders The Roosters Home screen with all 6 house games and launches a Hole 10 Banker round', async () => {
    const screen = await render(<App />);

    // Home screen renders after AsyncStorage hydration
    expect(await screen.findByText('Barnyard Bets')).toBeTruthy();
    expect(screen.getByText('THE ROOSTERS • RACCOON CREEK GC')).toBeTruthy();
    expect(screen.getByText('Banker')).toBeTruthy();
    expect(screen.getByText('Vegas (2 vs 2)')).toBeTruthy();

    // Navigate to Round Setup
    await fireEvent.press(screen.getByTestId('start-new-round'));
    expect(screen.getByText('🐓 New Roosters Round')).toBeTruthy();

    // Verify default handicaps are 0
    expect(screen.getByTestId('player-hcp-input-0').props.value).toBe('0');
    expect(screen.getByTestId('player-hcp-input-1').props.value).toBe('0');

    // Rename players & select Hole 10 starting hole
    await fireEvent.changeText(screen.getByTestId('player-name-input-0'), 'Clint');
    await fireEvent.changeText(screen.getByTestId('player-name-input-1'), 'John');
    await fireEvent.changeText(screen.getByTestId('player-name-input-2'), 'Joe');
    await fireEvent.changeText(screen.getByTestId('player-name-input-3'), 'Peyton');
    await fireEvent.press(screen.getByTestId('start-hole-10'));

    expect(screen.getByText('Tee Off on Hole 10')).toBeTruthy();

    // Tee off -> lands on Hole 10 (Par 4)
    await fireEvent.press(screen.getByTestId('tee-off'));
    expect((await screen.findAllByText('Hole 10')).length).toBeGreaterThan(0);

    // Pick Clint (p1) as Hole 10 Banker, toggle Banker Double Back & John (p2) Double
    await fireEvent.press(screen.getByTestId('banker-pick-p1'));
    await fireEvent.press(screen.getByTestId('banker-press'));
    await fireEvent.press(screen.getByTestId('banker-player-press-p2'));

    // Clint makes Birdie (tap minus once on default Par 4 -> 3); leave others untouched on default Par
    await fireEvent.press(screen.getByTestId('score-minus-p1'));

    // Tap Next Hole -> commits Par 4 for John, Joe, Peyton and advances to Hole 11
    await fireEvent.press(screen.getByTestId('next-hole'));
    expect((await screen.findAllByText('Hole 11')).length).toBeGreaterThan(0);

    // Verify Scorecard tab displays
    await fireEvent.press(screen.getByTestId('tab-scorecard'));
    expect(await screen.findByText('The Roosters Scorecard')).toBeTruthy();

    // Verify Standings ("The Roost & $") calculates exact Banker payouts
    // Clint (Banker, birdie 3, doubled 2x) vs John (4, doubled 2x) = +$16; vs Joe (4) = +$8; vs Peyton (4) = +$8 => Clint +$32
    await fireEvent.press(screen.getByTestId('tab-standings'));
    expect(await screen.findByText('Who’s Crowing?')).toBeTruthy();
    expect(screen.getByText('🐓 Cock of the Walk')).toBeTruthy();
    expect(screen.getAllByText('+$32').length).toBeGreaterThan(0);
    expect(screen.getAllByText('-$16').length).toBeGreaterThan(0);

    // Open Banker Hole-by-Hole Audit and verify zero-sum badge
    await fireEvent.press(screen.getByText('Hole-by-Hole Audit (1 holes)'));
    expect(await screen.findByText('All Holes Sum $0')).toBeTruthy();
  });

  it('keeps Match Play money at $0 until a 9 or 18-hole match closes', async () => {
    const screen = await render(<App />);
    expect(await screen.findByText('Barnyard Bets')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('start-new-round'));

    // Turn off Banker, turn on Individual Match Play
    await fireEvent(screen.getByTestId('game-toggle-banker'), 'valueChange', false);
    await fireEvent(
      screen.getByTestId('game-toggle-match_play_individual'),
      'valueChange',
      true
    );

    await fireEvent.press(screen.getByTestId('tee-off'));
    expect((await screen.findAllByText('Hole 1')).length).toBeGreaterThan(0);

    // Player 1 makes Birdie (3) while others stay Par (4) on Hole 1 -> click Next to commit
    await fireEvent.press(screen.getByTestId('score-minus-p1'));
    await fireEvent.press(screen.getByTestId('next-hole'));

    await waitFor(() => {
      expect(screen.getAllByText('Hole 2').length).toBeGreaterThan(0);
    });

    // Check Standings: everyone should still be $0 since no 9 or 18-hole match has closed yet
    await fireEvent.press(screen.getByTestId('tab-standings'));
    expect(await screen.findByText('Everyone is square ($0 owed).')).toBeTruthy();
    expect(screen.getAllByText('In progress').length).toBeGreaterThan(0);
  });

  it('archives a completed round so it no longer shows under Recent Rounds on Home and allows restoring it', async () => {
    const { archiveRound } = require('../storage/roundStorage');
    const { makeGame, makePlayers, makeRound } = require('../test/fixtures');
    const players = makePlayers(2);
    const completed = makeRound(players, [makeGame('banker', players)], {
      scores: { p1: { 1: 4 }, p2: { 1: 5 } },
    });
    await archiveRound(completed);

    const screen = await render(<App />);
    expect(await screen.findByText('Recent Rounds')).toBeTruthy();

    // Archive it from the Home screen
    await fireEvent.press(screen.getByTestId(`archive-round-${completed.id}`));

    await waitFor(() => {
      expect(screen.queryByText('Recent Rounds')).toBeNull();
      expect(screen.getByText('Archived Rounds (1)')).toBeTruthy();
    });

    // Expand Archived Rounds drawer and restore it
    await fireEvent.press(screen.getByTestId('toggle-archived-rounds'));
    await fireEvent.press(screen.getByTestId(`restore-round-${completed.id}`));

    await waitFor(() => {
      expect(screen.getByText('Recent Rounds')).toBeTruthy();
    });
  });

  it('archives an active 18/18 round directly from the Home screen card', async () => {
    const { saveActiveRound } = require('../storage/roundStorage');
    const {
      fillScores,
      makeGame,
      makePlayers,
      makeRound,
    } = require('../test/fixtures');
    const players = makePlayers(2);
    const fullRound = makeRound(players, [makeGame('banker', players)], {
      scores: fillScores(players, () => 4),
    });
    await saveActiveRound(fullRound);

    const screen = await render(<App />);
    expect(await screen.findByText('ROUND COMPLETE')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('archive-active-round'));
    await fireEvent.press(screen.getByTestId('confirm-archive-active-round'));

    await waitFor(() => {
      expect(screen.queryByText('ROUND COMPLETE')).toBeNull();
      expect(screen.getByText('Archived Rounds (1)')).toBeTruthy();
    });
  });
});
