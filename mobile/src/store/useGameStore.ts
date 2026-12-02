import { create } from 'zustand';
import { createGameplaySlice } from './slices/gameplaySlice';
import { createSessionSlice } from './slices/sessionSlice';
import { createSetupSlice } from './slices/setupSlice';
import { GameState } from './storeTypes';

export type { GameState } from './storeTypes';

export const useGameStore = create<GameState>()((...args) => ({
  ...createSetupSlice(...args),
  ...createGameplaySlice(...args),
  ...createSessionSlice(...args),
}));
