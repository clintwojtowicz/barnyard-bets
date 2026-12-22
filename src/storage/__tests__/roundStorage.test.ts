import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  archiveRound,
  loadActiveRound,
  loadRoundHistory,
  loadSavedPlayers,
  saveActiveRound,
  savePlayersRoster,
  setRoundArchived,
} from '../roundStorage';
import { makePlayers, makeRound } from '../../test/fixtures';

describe('roundStorage', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('saves, loads, and clears active round', async () => {
    expect(await loadActiveRound()).toBeNull();
    const players = makePlayers(2);
    const round = makeRound(players, []);
    await saveActiveRound(round);
    expect((await loadActiveRound())?.id).toBe(round.id);

    await saveActiveRound(null);
    expect(await loadActiveRound()).toBeNull();
  });

  it('archives completed rounds into history and clears active round', async () => {
    const players = makePlayers(2);
    const round = makeRound(players, []);
    await saveActiveRound(round);

    const history = await archiveRound(round);
    expect(history).toHaveLength(1);
    expect(history[0].status).toBe('completed');
    expect(history[0].archived).toBe(false);
    expect(await loadActiveRound()).toBeNull();
    expect((await loadRoundHistory())[0].id).toBe(round.id);

    const hidden = await setRoundArchived(round.id, true);
    expect(hidden[0].archived).toBe(true);
    expect((await loadRoundHistory())[0].archived).toBe(true);

    const restored = await setRoundArchived(round.id, false);
    expect(restored[0].archived).toBe(false);
  });

  it('persists saved players roster', async () => {
    const players = makePlayers(3);
    await savePlayersRoster(players);
    const loaded = await loadSavedPlayers();
    expect(loaded.map((p) => p.name)).toEqual(['Clint', 'Mike', 'Dave']);
  });
});
