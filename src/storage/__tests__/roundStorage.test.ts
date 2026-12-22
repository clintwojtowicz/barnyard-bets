import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  archiveRound,
  loadActiveRound,
  loadRoundHistory,
  loadSavedPlayers,
  saveActiveRound,
  savePlayersRoster,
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
    expect(await loadActiveRound()).toBeNull();
    expect((await loadRoundHistory())[0].id).toBe(round.id);
  });

  it('persists saved players roster', async () => {
    const players = makePlayers(3);
    await savePlayersRoster(players);
    const loaded = await loadSavedPlayers();
    expect(loaded.map((p) => p.name)).toEqual(['Clint', 'Mike', 'Dave']);
  });
});
