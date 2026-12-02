import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import type { AudioPlayer } from 'expo-audio';

export type SoundEffectType =
  | 'tap'
  | 'confirm'
  | 'penalty'
  | 'toi_trang'
  | 'undo'
  | 'win';

const SOUND_ASSETS: Record<SoundEffectType, number> = {
  tap: require('../../assets/sounds/tap.wav'),
  confirm: require('../../assets/sounds/confirm.wav'),
  penalty: require('../../assets/sounds/penalty.wav'),
  toi_trang: require('../../assets/sounds/toi_trang.wav'),
  undo: require('../../assets/sounds/undo.wav'),
  win: require('../../assets/sounds/win.wav'),
};

const players: Partial<Record<SoundEffectType, AudioPlayer>> = {};
let audioModeInitialized = false;
let soundPlaybackEnabled = true;

export function setSoundPlaybackEnabled(enabled: boolean): void {
  soundPlaybackEnabled = enabled;
}

async function ensureAudioMode(): Promise<void> {
  if (audioModeInitialized) return;
  audioModeInitialized = true;
  try {
    await setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: false,
      interruptionMode: 'mixWithOthers',
    });
  } catch {
    // Ignore on unsupported environments (e.g. SSR/restricted web)
  }
}

function getOrCreatePlayer(type: SoundEffectType): AudioPlayer | null {
  if (players[type]) return players[type]!;
  try {
    const player = createAudioPlayer(SOUND_ASSETS[type]);
    players[type] = player;
    return player;
  } catch {
    return null;
  }
}

export function preloadSounds(): void {
  void ensureAudioMode();
  (Object.keys(SOUND_ASSETS) as SoundEffectType[]).forEach((type) => {
    getOrCreatePlayer(type);
  });
}

export function playSound(
  type: SoundEffectType,
  options?: { enabled?: boolean; force?: boolean },
): void {
  const isEnabled = options?.enabled ?? soundPlaybackEnabled;
  if (!options?.force && !isEnabled) return;
  void (async () => {
    try {
      await ensureAudioMode();
      const player = getOrCreatePlayer(type);
      if (!player) return;
      await player.seekTo(0);
      player.play();
    } catch {
      // Never block UI on audio playback failure
    }
  })();
}
