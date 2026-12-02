import {
  clearDefaultSetup,
  loadPersistedAppData,
  persistCustomGames,
  persistDefaultSetup,
  persistInProgressGames,
  persistSavedSetups,
  persistSoundEnabled,
} from '../../services/gameStorage';
import {
  preloadSounds,
  setSoundPlaybackEnabled,
} from '../../services/soundFeedback';
import { CustomGameDefinition, SavedTableSetup } from '../../types/game';
import { GameSliceCreator, SetupSlice } from '../storeTypes';

export const createSetupSlice: GameSliceCreator<SetupSlice> = (set, get) => ({
  selectedGame: null,
  soundEnabled: true,
  savedSetup: null,
  savedSetups: [],
  customGames: [],

  selectGame: (game) => set({ selectedGame: game, showSettings: false }),

  loadSavedSetup: async () => {
    preloadSounds();
    const data = await loadPersistedAppData();
    if (!data) return;
    setSoundPlaybackEnabled(data.soundEnabled);
    set({
      savedSetups: data.savedSetups,
      savedSetup: data.savedSetup,
      savedInProgressGames: data.savedInProgressGames,
      gameHistory: data.gameHistory,
      customGames: data.customGames,
      soundEnabled: data.soundEnabled,
    });
  },

  setSoundEnabled: async (enabled) => {
    setSoundPlaybackEnabled(enabled);
    set({ soundEnabled: enabled });
    await persistSoundEnabled(enabled);
  },

  saveSetupPreferences: async (prefs) => {
    const current = get().savedSetups;
    const updatedList: SavedTableSetup[] =
      current.length > 0
        ? [
            {
              ...current[0],
              ...prefs,
              updatedAt: new Date().toISOString(),
            },
            ...current.slice(1),
          ]
        : [
            {
              ...prefs,
              id: `setup-${Date.now()}`,
              name: `Bàn ${prefs.playerCount} người`,
              updatedAt: new Date().toISOString(),
            },
          ];
    set({ savedSetup: prefs, savedSetups: updatedList });
    await Promise.all([
      persistDefaultSetup(prefs),
      persistSavedSetups(updatedList),
    ]);
  },

  saveTableSetup: async (setup) => {
    const now = new Date().toISOString();
    const existing = get().savedSetups;
    const targetId = setup.id;
    let savedItem: SavedTableSetup;
    let nextList: SavedTableSetup[];

    if (targetId && existing.some((item) => item.id === targetId)) {
      savedItem = {
        ...setup,
        id: targetId,
        updatedAt: now,
      };
      nextList = existing.map((item) =>
        item.id === targetId ? savedItem : item,
      );
    } else {
      savedItem = {
        ...setup,
        id: `setup-${Date.now()}`,
        updatedAt: now,
      };
      nextList = [savedItem, ...existing];
    }

    set({
      savedSetups: nextList,
      savedSetup: nextList[0] ?? null,
    });
    await persistSavedSetups(nextList);
    if (nextList[0]) {
      await persistDefaultSetup(nextList[0]);
    }
    return savedItem;
  },

  deleteTableSetup: async (id) => {
    const nextList = get().savedSetups.filter((item) => item.id !== id);
    set({
      savedSetups: nextList,
      savedSetup: nextList[0] ?? null,
    });
    await persistSavedSetups(nextList);
    if (nextList[0]) {
      await persistDefaultSetup(nextList[0]);
    } else {
      await clearDefaultSetup();
    }
  },

  addCustomGame: async (game) => {
    const newGame: CustomGameDefinition = {
      ...game,
      id: `game-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    const nextList = [...get().customGames, newGame];
    set({ customGames: nextList });
    await persistCustomGames(nextList);
    return newGame;
  },

  deleteCustomGame: async (id) => {
    const s = get();
    const nextGames = s.customGames.filter((g) => g.id !== id);
    const nextSetups = s.savedSetups.filter((st) => st.gameType !== id);
    const nextInProgress = s.savedInProgressGames.filter(
      (g) => g.gameType !== id,
    );
    set({
      customGames: nextGames,
      savedSetups: nextSetups,
      savedSetup: nextSetups[0] ?? null,
      savedInProgressGames: nextInProgress,
    });
    await Promise.all([
      persistCustomGames(nextGames),
      persistSavedSetups(nextSetups),
      persistInProgressGames(nextInProgress),
    ]);
  },
});
