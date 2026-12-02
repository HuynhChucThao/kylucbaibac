import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  CustomGameDefinition,
  SavedGameSession,
  SavedSetupPreferences,
  SavedTableSetup,
} from '../types/game';

const SETUP_STORAGE_KEY = 'tienlen_default_setup_v1';
const SAVED_SETUPS_STORAGE_KEY = 'tienlen_saved_setups_v1';
const IN_PROGRESS_GAMES_KEY = 'tienlen_in_progress_games_v1';
const GAME_HISTORY_KEY = 'tienlen_game_history_v1';
const CUSTOM_GAMES_KEY = 'tienlen_custom_games_v1';
const SOUND_PREF_KEY = 'tienlen_sound_enabled_v1';

export interface PersistedAppData {
  savedSetups: SavedTableSetup[];
  savedSetup: SavedSetupPreferences | null;
  savedInProgressGames: SavedGameSession[];
  gameHistory: SavedGameSession[];
  customGames: CustomGameDefinition[];
  soundEnabled: boolean;
}

async function safeSetJson(key: string, value: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage write errors
  }
}

export async function loadPersistedAppData(): Promise<PersistedAppData | null> {
  try {
    const [
      rawList,
      rawSingle,
      rawInProgress,
      rawHistory,
      rawCustomGames,
      rawSoundPref,
    ] = await Promise.all([
      AsyncStorage.getItem(SAVED_SETUPS_STORAGE_KEY),
      AsyncStorage.getItem(SETUP_STORAGE_KEY),
      AsyncStorage.getItem(IN_PROGRESS_GAMES_KEY),
      AsyncStorage.getItem(GAME_HISTORY_KEY),
      AsyncStorage.getItem(CUSTOM_GAMES_KEY),
      AsyncStorage.getItem(SOUND_PREF_KEY),
    ]);

    let savedSetups: SavedTableSetup[] = [];
    let savedSetup: SavedSetupPreferences | null = null;

    if (rawList) {
      const parsedList = JSON.parse(rawList) as SavedTableSetup[];
      if (Array.isArray(parsedList)) {
        savedSetups = parsedList;
        savedSetup = parsedList[0] ?? null;
      }
    } else if (rawSingle) {
      const parsed = JSON.parse(rawSingle) as SavedSetupPreferences;
      const migrated: SavedTableSetup = {
        ...parsed,
        id: 'setup-default',
        name: `Bàn ${parsed.playerCount} người`,
        updatedAt: new Date().toISOString(),
      };
      savedSetups = [migrated];
      savedSetup = parsed;
      await safeSetJson(SAVED_SETUPS_STORAGE_KEY, savedSetups);
    }

    const parsedInProgress = rawInProgress
      ? (JSON.parse(rawInProgress) as SavedGameSession[])
      : [];
    const parsedHistory = rawHistory
      ? (JSON.parse(rawHistory) as SavedGameSession[])
      : [];
    const parsedCustomGames = rawCustomGames
      ? (JSON.parse(rawCustomGames) as CustomGameDefinition[])
      : [];

    return {
      savedSetups,
      savedSetup,
      savedInProgressGames: Array.isArray(parsedInProgress)
        ? parsedInProgress
        : [],
      gameHistory: Array.isArray(parsedHistory) ? parsedHistory : [],
      customGames: Array.isArray(parsedCustomGames) ? parsedCustomGames : [],
      soundEnabled: rawSoundPref === null ? true : rawSoundPref !== 'false',
    };
  } catch {
    return null;
  }
}

export function persistDefaultSetup(prefs: SavedSetupPreferences): Promise<void> {
  return safeSetJson(SETUP_STORAGE_KEY, prefs);
}

export async function clearDefaultSetup(): Promise<void> {
  try {
    await AsyncStorage.removeItem(SETUP_STORAGE_KEY);
  } catch {
    // Ignore storage write errors
  }
}

export function persistSavedSetups(list: SavedTableSetup[]): Promise<void> {
  return safeSetJson(SAVED_SETUPS_STORAGE_KEY, list);
}

export function persistInProgressGames(
  games: SavedGameSession[],
): Promise<void> {
  return safeSetJson(IN_PROGRESS_GAMES_KEY, games);
}

export function persistGameHistory(games: SavedGameSession[]): Promise<void> {
  return safeSetJson(GAME_HISTORY_KEY, games);
}

export function persistCustomGames(
  games: CustomGameDefinition[],
): Promise<void> {
  return safeSetJson(CUSTOM_GAMES_KEY, games);
}

export async function persistSoundEnabled(enabled: boolean): Promise<void> {
  try {
    await AsyncStorage.setItem(SOUND_PREF_KEY, String(enabled));
  } catch {
    // Ignore storage write errors
  }
}
