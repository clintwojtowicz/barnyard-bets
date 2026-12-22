import AsyncStorage from '@react-native-async-storage/async-storage';
import { Player, RoundState } from '../types/golf';

const ACTIVE_ROUND_KEY = '@raccoon_creek_active_round_v1';
const ROUND_HISTORY_KEY = '@raccoon_creek_round_history_v1';
const SAVED_PLAYERS_KEY = '@raccoon_creek_saved_players_v1';

export async function loadActiveRound(): Promise<RoundState | null> {
  try {
    const raw = await AsyncStorage.getItem(ACTIVE_ROUND_KEY);
    return raw ? (JSON.parse(raw) as RoundState) : null;
  } catch {
    return null;
  }
}

export async function saveActiveRound(round: RoundState | null): Promise<void> {
  try {
    if (!round) {
      await AsyncStorage.removeItem(ACTIVE_ROUND_KEY);
      return;
    }
    await AsyncStorage.setItem(ACTIVE_ROUND_KEY, JSON.stringify(round));
  } catch {
    // Non-fatal storage error
  }
}

export async function loadRoundHistory(): Promise<RoundState[]> {
  try {
    const raw = await AsyncStorage.getItem(ROUND_HISTORY_KEY);
    return raw ? (JSON.parse(raw) as RoundState[]) : [];
  } catch {
    return [];
  }
}

export async function archiveRound(
  round: RoundState,
  hideFromHome = false
): Promise<RoundState[]> {
  const completed: RoundState = {
    ...round,
    status: 'completed',
    archived: hideFromHome,
    updatedAt: new Date().toISOString(),
  };
  const existing = await loadRoundHistory();
  const next = [completed, ...existing.filter((r) => r.id !== completed.id)].slice(0, 50);
  try {
    await AsyncStorage.setItem(ROUND_HISTORY_KEY, JSON.stringify(next));
    await AsyncStorage.removeItem(ACTIVE_ROUND_KEY);
  } catch {
    // Non-fatal
  }
  return next;
}

export async function setRoundArchived(
  roundId: string,
  archived: boolean
): Promise<RoundState[]> {
  const existing = await loadRoundHistory();
  const next = existing.map((r) =>
    r.id === roundId
      ? { ...r, archived, updatedAt: new Date().toISOString() }
      : r
  );
  try {
    await AsyncStorage.setItem(ROUND_HISTORY_KEY, JSON.stringify(next));
  } catch {
    // Non-fatal
  }
  return next;
}

export async function loadSavedPlayers(): Promise<Player[]> {
  try {
    const raw = await AsyncStorage.getItem(SAVED_PLAYERS_KEY);
    return raw ? (JSON.parse(raw) as Player[]) : [];
  } catch {
    return [];
  }
}

export async function savePlayersRoster(players: Player[]): Promise<void> {
  try {
    await AsyncStorage.setItem(SAVED_PLAYERS_KEY, JSON.stringify(players));
  } catch {
    // Non-fatal
  }
}
